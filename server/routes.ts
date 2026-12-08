import express, { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const WELCOME_VOICE_CACHE = new Map<string, Buffer>();
const VOICE_CACHE_DIR = path.resolve(process.cwd(), 'data', 'voice_cache');

export const router = express.Router();

// Helper for simple session tokens
const ADMIN_TOKENS = new Map<string, { id: number; username: string; role: string; expiresAt: number }>();

function generateToken(): string {
  return 'token_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
}

function adminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Acceso no autorizado: Debe iniciar sesión en el panel' });
  }
  const token = authHeader.substring(7);
  const session = ADMIN_TOKENS.get(token);
  if (!session || session.expiresAt < Date.now()) {
    ADMIN_TOKENS.delete(token);
    return res.status(401).json({ error: 'Sesión expirada o inválida. Por favor reingrese.' });
  }
  (req as any).adminUser = session;
  next();
}

function logAudit(performedBy: string, action: string, targetType: string, targetId: string | null, details: any) {
  try {
    db.prepare(`
      INSERT INTO audit_logs (performed_by, user_action, target_type, target_id, details)
      VALUES (?, ?, ?, ?, ?)
    `).run(performedBy, action, targetType, targetId, typeof details === 'string' ? details : JSON.stringify(details));
  } catch (err) {
    console.error('Error logging audit:', err);
  }
}

// ----------------------------------------------------
// PUBLIC PATIENT ENDPOINTS
// ----------------------------------------------------

// List active specialties
router.get('/specialties', (_req, res) => {
  try {
    const list = db.prepare(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM doctors d WHERE d.specialty_id = s.id AND d.status = 'active') as active_doctors_count
      FROM specialties s 
      WHERE s.active = 1 
      ORDER BY s.name ASC
    `).all();
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener especialidades', details: err.message });
  }
});

// List doctors by specialty or all active
router.get('/doctors', (req, res) => {
  try {
    const specialtyId = req.query.specialty_id;
    let query = `
      SELECT d.*, s.name as specialty_name 
      FROM doctors d
      JOIN specialties s ON d.specialty_id = s.id
      WHERE d.status = 'active'
    `;
    const params: any[] = [];
    if (specialtyId) {
      query += ` AND d.specialty_id = ?`;
      params.push(specialtyId);
    }
    query += ` ORDER BY d.last_name, d.first_name ASC`;

    const doctors = db.prepare(query).all(...params) as any[];

    // Attach schedules for each doctor
    const scheduleStmt = db.prepare(`
      SELECT day_of_week, start_time, end_time, room 
      FROM doctor_schedules 
      WHERE doctor_id = ? AND active = 1 
      ORDER BY day_of_week ASC
    `);

    const result = doctors.map(doc => ({
      ...doc,
      schedules: scheduleStmt.all(doc.id)
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener profesionales', details: err.message });
  }
});

// Calculate availability for a doctor in a given month or range
router.get('/doctors/:id/availability', (req, res) => {
  try {
    const doctorId = Number(req.params.id);
    const doctor = db.prepare(`
      SELECT d.*, s.name as specialty_name 
      FROM doctors d 
      JOIN specialties s ON d.specialty_id = s.id 
      WHERE d.id = ?
    `).get(doctorId) as any;

    if (!doctor) {
      return res.status(404).json({ error: 'Profesional no encontrado' });
    }

    if (doctor.status !== 'active') {
      return res.json({
        doctor,
        is_suspended: true,
        status_message: 'La agenda de este profesional se encuentra suspendida temporalmente.',
        days: [],
        upcoming_available: []
      });
    }

    // Schedules
    const schedules = db.prepare(`
      SELECT day_of_week, start_time, end_time, room 
      FROM doctor_schedules 
      WHERE doctor_id = ? AND active = 1
    `).all(doctorId) as any[];

    const activeDaysSet = new Map<number, any>();
    schedules.forEach(s => activeDaysSet.set(s.day_of_week, s));

    // Date blocks affecting this doctor or all hospital
    const blocks = db.prepare(`
      SELECT start_date, end_date, reason 
      FROM date_blocks 
      WHERE doctor_id IS NULL OR doctor_id = ?
    `).all(doctorId) as any[];

    // Quota overrides
    const overrides = db.prepare(`
      SELECT date, custom_quota, reason 
      FROM daily_quota_overrides 
      WHERE doctor_id = ?
    `).all(doctorId) as any[];
    const overrideMap = new Map<string, number>();
    overrides.forEach(o => overrideMap.set(o.date, o.custom_quota));

    // Calculate next 45 days
    const today = new Date();
    // Normalize to Argentina/local date YYYY-MM-DD
    const daysResult: any[] = [];
    const upcomingAvailable: any[] = [];

    const countStmt = db.prepare(`
      SELECT COUNT(*) as count 
      FROM appointments 
      WHERE doctor_id = ? AND appointment_date = ? AND status != 'cancelled'
    `);

    for (let i = 0; i < 45; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const dayOfWeek = d.getDay(); // 0=Domingo, 1=Lunes, ... 6=Sabado

      const schedule = activeDaysSet.get(dayOfWeek);
      const isWorkDay = !!schedule;

      // Check block
      const block = blocks.find(b => dateStr >= b.start_date && dateStr <= b.end_date);
      const isBlocked = !!block;
      const blockReason = block ? block.reason : null;

      // Max quota (default is doctor's max_daily_quota, which defaults to 20)
      const maxQuota = overrideMap.has(dateStr) ? overrideMap.get(dateStr)! : doctor.max_daily_quota;

      // Count existing active turnos
      let occupiedCount = 0;
      if (isWorkDay && !isBlocked) {
        const countRes = countStmt.get(doctorId, dateStr) as { count: number };
        occupiedCount = countRes.count;
      }

      const availableCount = Math.max(0, maxQuota - occupiedCount);
      const isExhausted = isWorkDay && !isBlocked && occupiedCount >= maxQuota;
      const isAvailable = isWorkDay && !isBlocked && availableCount > 0;

      let timeSlots: Array<{ time: string; is_available: boolean }> = [];
      if (isWorkDay && !isBlocked) {
        const bookedSlots = db.prepare(`
          SELECT time_slot FROM appointments 
          WHERE doctor_id = ? AND appointment_date = ? AND status != 'cancelled' AND time_slot IS NOT NULL
        `).all(doctorId, dateStr).map((r: any) => r.time_slot);

        const startParts = (schedule?.start_time || '08:00').split(':').map(Number);
        let startMinutes = startParts[0] * 60 + (startParts[1] || 0);

        for (let sIdx = 0; sIdx < maxQuota; sIdx++) {
          const slotMinutes = startMinutes + sIdx * 20;
          const hh = String(Math.floor(slotMinutes / 60) % 24).padStart(2, '0');
          const mm = String(slotMinutes % 60).padStart(2, '0');
          const timeStr = `${hh}:${mm}`;
          timeSlots.push({
            time: timeStr,
            is_available: !bookedSlots.includes(timeStr) && (availableCount > 0)
          });
        }
      }

      const dayObj = {
        date: dateStr,
        day_of_week: dayOfWeek,
        is_work_day: isWorkDay,
        is_blocked: isBlocked,
        block_reason: blockReason,
        max_quota: maxQuota,
        occupied_count: occupiedCount,
        available_count: availableCount,
        is_exhausted: isExhausted,
        is_available: isAvailable,
        time_slots: timeSlots,
        schedule: schedule ? { start_time: schedule.start_time, end_time: schedule.end_time, room: schedule.room } : null
      };

      daysResult.push(dayObj);

      if (isAvailable && upcomingAvailable.length < 5) {
        upcomingAvailable.push(dayObj);
      }
    }

    res.json({
      doctor,
      is_suspended: false,
      days: daysResult,
      upcoming_available: upcomingAvailable
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al verificar disponibilidad', details: err.message });
  }
});

// Book appointment - ATOMIC TRANSACTION WITH CONCURRENCY PROTECTION
router.post('/appointments/book', (req, res) => {
  const { doctor_id, appointment_date, time_slot, first_name, last_name, dni, phone, email, insurance_name, insurance_number, notes } = req.body;

  if (!doctor_id || !appointment_date || !first_name || !last_name || !dni || !phone) {
    return res.status(400).json({ error: 'Faltan campos obligatorios: Médico, Fecha, Nombre, Apellido, DNI y Teléfono son requeridos.' });
  }

  const cleanDni = String(dni).trim().replace(/[.\s-]/g, '');
  if (!cleanDni || cleanDni.length < 6 || cleanDni.length > 9) {
    return res.status(400).json({ error: 'DNI inválido. Ingrese entre 6 y 9 dígitos sin puntos.' });
  }

  try {
    const bookTransaction = db.transaction(() => {
      // 1. Verify doctor
      const doctor = db.prepare(`
        SELECT d.*, s.name as specialty_name 
        FROM doctors d 
        JOIN specialties s ON d.specialty_id = s.id 
        WHERE d.id = ?
      `).get(doctor_id) as any;

      if (!doctor) {
        throw new Error('El especialista seleccionado no existe.');
      }
      if (doctor.status !== 'active') {
        throw new Error('La agenda del profesional seleccionado se encuentra suspendida temporalmente.');
      }

      // 2. Verify schedule for that day of week
      const dateParts = appointment_date.split('-');
      const targetDate = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
      const dayOfWeek = targetDate.getDay();

      const schedule = db.prepare(`
        SELECT * FROM doctor_schedules 
        WHERE doctor_id = ? AND day_of_week = ? AND active = 1
      `).get(doctor_id, dayOfWeek) as any;

      if (!schedule) {
        throw new Error('El profesional no atiende en el día de la semana seleccionado.');
      }

      // 3. Verify date block
      const block = db.prepare(`
        SELECT reason FROM date_blocks 
        WHERE (doctor_id IS NULL OR doctor_id = ?) 
          AND ? >= start_date AND ? <= end_date
      `).get(doctor_id, appointment_date, appointment_date) as any;

      if (block) {
        throw new Error(`La fecha ${appointment_date} está bloqueada por el hospital: ${block.reason}`);
      }

      // 4. Calculate effective max quota
      const override = db.prepare(`
        SELECT custom_quota FROM daily_quota_overrides 
        WHERE doctor_id = ? AND date = ?
      `).get(doctor_id, appointment_date) as any;

      const effectiveQuota = override ? override.custom_quota : doctor.max_daily_quota;

      // 5. Check current occupied slots
      const currentCountRow = db.prepare(`
        SELECT COUNT(*) as count 
        FROM appointments 
        WHERE doctor_id = ? AND appointment_date = ? AND status != 'cancelled'
      `).get(doctor_id, appointment_date) as { count: number };

      const currentCount = currentCountRow.count;

      if (currentCount >= effectiveQuota) {
        throw new Error('Se han agotado los turnos disponibles para este especialista durante el día de hoy');
      }

      // 5b. Verify specific time slot if supplied
      if (time_slot) {
        const slotTaken = db.prepare(`
          SELECT id FROM appointments 
          WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ? AND status != 'cancelled'
        `).get(doctor_id, appointment_date, time_slot);
        if (slotTaken) {
          throw new Error(`El turno de las ${time_slot} hs ya ha sido reservado. Por favor seleccione otro horario disponible.`);
        }
      }

      // 6. Patient record: find or create
      let patient = db.prepare('SELECT * FROM patients WHERE dni = ?').get(cleanDni) as any;
      if (patient) {
        // Update contact details
        db.prepare(`
          UPDATE patients 
          SET first_name = ?, last_name = ?, phone = ?, email = ?, insurance_name = ?, insurance_number = ?, notes = ?
          WHERE id = ?
        `).run(first_name.trim(), last_name.trim(), phone.trim(), email ? email.trim() : null, insurance_name || 'Sin obra social', insurance_number || null, notes || null, patient.id);
      } else {
        const insRes = db.prepare(`
          INSERT INTO patients (dni, first_name, last_name, phone, email, insurance_name, insurance_number, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(cleanDni, first_name.trim(), last_name.trim(), phone.trim(), email ? email.trim() : null, insurance_name || 'Sin obra social', insurance_number || null, notes || null);
        patient = { id: insRes.lastInsertRowid };
      }

      // 7. Check if patient already has a confirmed appointment with this doctor on this date
      const existingAppt = db.prepare(`
        SELECT id, ticket_code 
        FROM appointments 
        WHERE doctor_id = ? AND patient_id = ? AND appointment_date = ? AND status != 'cancelled'
      `).get(doctor_id, patient.id, appointment_date) as any;

      if (existingAppt) {
        throw new Error(`Ya posee un turno registrado (${existingAppt.ticket_code}) para este especialista en esta fecha.`);
      }

      // 8. Assign turn number (1..20)
      const assignedTurnNumber = currentCount + 1;

      // 9. Generate ticket code: HEP-YYYYMMDD-DOCTOR-NUM
      const codeSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const ticketCode = `HEP-${appointment_date.replace(/-/g, '')}-${doctor.id}${assignedTurnNumber}-${codeSuffix}`;

      // 10. Insert appointment with time_slot
      const apptRes = db.prepare(`
        INSERT INTO appointments (ticket_code, turn_number, doctor_id, patient_id, appointment_date, time_slot, status)
        VALUES (?, ?, ?, ?, ?, ?, 'confirmed')
      `).run(ticketCode, assignedTurnNumber, doctor_id, patient.id, appointment_date, time_slot || null);

      logAudit('Sistema / Paciente Web', 'appointment_created', 'appointment', ticketCode, {
        doctor: `${doctor.first_name} ${doctor.last_name}`,
        turn_number: assignedTurnNumber,
        time_slot: time_slot || null,
        date: appointment_date,
        dni: cleanDni
      });

      return {
        id: apptRes.lastInsertRowid,
        ticket_code: ticketCode,
        turn_number: assignedTurnNumber,
        total_quota: effectiveQuota,
        appointment_date,
        time_slot: time_slot || `${schedule.start_time} hs`,
        doctor: {
          id: doctor.id,
          name: `Dr. ${doctor.first_name} ${doctor.last_name}`,
          specialty: doctor.specialty_name,
          license: doctor.license_number,
          consultorio: schedule.room || doctor.consultorio,
          schedule_time: `${schedule.start_time} a ${schedule.end_time}`,
          patient_instructions: doctor.patient_instructions
        },
        patient: {
          name: `${first_name.trim()} ${last_name.trim()}`,
          dni: cleanDni,
          phone: phone.trim(),
          insurance: insurance_name || 'Sin obra social'
        }
      };
    });

    const appointment = bookTransaction();
    res.status(201).json({
      success: true,
      message: 'Turno confirmado con éxito',
      appointment
    });
  } catch (err: any) {
    console.error('Error booking appointment:', err);
    res.status(400).json({ error: err.message || 'No se pudo reservar el turno' });
  }
});

// Quick Patient Lookup by DNI for auto-completing booking forms and admission
router.get('/patients/by-dni/:dni', (req, res) => {
  try {
    const rawDni = req.params.dni;
    const cleanDni = String(rawDni).trim().replace(/[.\s-]/g, '');
    if (!cleanDni || cleanDni.length < 6 || cleanDni.length > 9) {
      return res.status(400).json({ error: 'DNI inválido' });
    }

    const patient = db.prepare(`
      SELECT id, dni, first_name, last_name, phone, email, insurance_name, insurance_number, notes
      FROM patients
      WHERE dni = ?
    `).get(cleanDni) as any;

    if (!patient) {
      return res.json({ exists: false });
    }

    res.json({
      exists: true,
      patient: {
        id: patient.id,
        dni: patient.dni,
        firstName: patient.first_name,
        lastName: patient.last_name,
        phone: patient.phone || '',
        email: patient.email || '',
        insuranceName: patient.insurance_name || 'Hospital Público (Sin cobertura)',
        insuranceNumber: patient.insurance_number || '',
        notes: patient.notes || ''
      }
    });
  } catch (err: any) {
    console.error('Error looking up patient by DNI:', err);
    res.status(500).json({ error: 'Error interno en la búsqueda del paciente' });
  }
});

// Patient Self-service Lookup
router.get('/appointments/lookup', (req, res) => {
  try {
    const { ticket, dni } = req.query;
    if (!ticket && !dni) {
      return res.status(400).json({ error: 'Debe ingresar su código de turno o su DNI' });
    }

    let targetDni: string | null = null;
    let targetTicket: string | null = ticket ? String(ticket).trim().toUpperCase() : null;

    if (dni) {
      targetDni = String(dni).trim().replace(/[.\s-]/g, '');
    } else if (targetTicket) {
      // Find patient DNI from ticket so patient can view their entire visit history
      const found = db.prepare(`
        SELECT p.dni FROM appointments a
        JOIN patients p ON a.patient_id = p.id
        WHERE a.ticket_code = ?
      `).get(targetTicket) as any;
      if (found && found.dni) {
        targetDni = found.dni;
      }
    }

    let query = `
      SELECT a.*, 
        d.first_name as doctor_first, d.last_name as doctor_last, d.license_number, d.consultorio, d.patient_instructions,
        s.name as specialty_name,
        p.first_name as patient_first, p.last_name as patient_last, p.dni, p.phone, p.insurance_name,
        cn.diagnosis as clinical_diagnosis,
        cn.treatment_plan as clinical_treatment_plan,
        cn.reason_for_visit as clinical_reason
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN specialties s ON d.specialty_id = s.id
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN clinical_notes cn ON cn.appointment_id = a.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (targetDni) {
      query += ` AND p.dni = ?`;
      params.push(targetDni);
    } else if (targetTicket) {
      query += ` AND a.ticket_code = ?`;
      params.push(targetTicket);
    }

    query += ` ORDER BY a.appointment_date DESC, a.turn_number ASC LIMIT 50`;

    const appointments = db.prepare(query).all(...params) as any[];

    if (!appointments.length) {
      return res.status(404).json({ error: 'No se encontraron turnos con los datos ingresados.' });
    }

    res.json(appointments);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al buscar comprobante', details: err.message });
  }
});

// Patient Self-service Cancel
router.post('/appointments/cancel', (req, res) => {
  try {
    const { ticket_code, dni, reason } = req.body;
    if (!ticket_code || !dni) {
      return res.status(400).json({ error: 'Se requiere código de turno y DNI para verificar la cancelación.' });
    }

    const cleanDni = String(dni).trim().replace(/[.\s-]/g, '');
    const cleanTicket = String(ticket_code).trim().toUpperCase();

    const appt = db.prepare(`
      SELECT a.*, p.dni, d.first_name, d.last_name 
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctors d ON a.doctor_id = d.id
      WHERE a.ticket_code = ? AND p.dni = ?
    `).get(cleanTicket, cleanDni) as any;

    if (!appt) {
      return res.status(404).json({ error: 'Turno no encontrado o el DNI no coincide.' });
    }

    if (appt.status === 'cancelled') {
      return res.status(400).json({ error: 'Este turno ya se encuentra cancelado.' });
    }

    // Cancel appointment and free quota
    db.prepare(`
      UPDATE appointments 
      SET status = 'cancelled', cancellation_reason = ?, cancelled_at = CURRENT_TIMESTAMP, cancelled_by = 'patient'
      WHERE id = ?
    `).run(reason || 'Cancelado por el paciente desde el portal web', appt.id);

    logAudit(`Paciente DNI ${cleanDni}`, 'appointment_cancelled', 'appointment', cleanTicket, {
      reason: reason || 'Cancelado por el paciente'
    });

    res.json({
      success: true,
      message: 'Su turno ha sido cancelado exitosamente. El cupo ha sido liberado para la comunidad.'
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al cancelar turno', details: err.message });
  }
});

// Generate QR code for mobile access or ticket verification
router.get('/qr', async (req, res) => {
  try {
    const text = (req.query.text as string) || (req.headers.referer || 'https://hospital-eva-peron.gob.ar/turnos');
    const theme = (req.query.theme as string) || 'navy';
    
    let darkColor = '#0C4A6E'; // Official Hospital Eva Perón Navy
    if (theme === 'emerald') darkColor = '#064E3B';
    else if (theme === 'bicolor') darkColor = '#004B87';
    else if (theme === 'night') darkColor = '#0F172A';

    const qrDataUrl = await QRCode.toDataURL(text, {
      margin: 1,
      errorCorrectionLevel: 'H',
      color: {
        dark: darkColor,
        light: '#FFFFFF'
      },
      width: 400
    });
    res.json({ qr: qrDataUrl });
  } catch (err: any) {
    res.status(500).json({ error: 'Error generating QR code', details: err.message });
  }
});

// ----------------------------------------------------
// ADMIN AUTHENTICATION
// ----------------------------------------------------

router.post('/admin/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Ingrese usuario y contraseña' });
    }

    const user = db.prepare('SELECT * FROM admin_users WHERE username = ? AND is_active = 1').get(username) as any;
    if (!user) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    const matches = bcrypt.compareSync(password, user.password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    const token = generateToken();
    const expiresAt = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
    ADMIN_TOKENS.set(token, {
      id: user.id,
      username: user.username,
      role: user.role,
      expiresAt
    });

    db.prepare('UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    logAudit(user.username, 'admin_login', 'admin_users', String(user.id), 'Inicio de sesión en panel');

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error en inicio de sesión', details: err.message });
  }
});

router.get('/admin/me', adminAuth, (req, res) => {
  const session = (req as any).adminUser;
  const user = db.prepare('SELECT id, username, full_name, role, last_login FROM admin_users WHERE id = ?').get(session.id);
  res.json(user);
});

router.post('/admin/logout', adminAuth, (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    ADMIN_TOKENS.delete(token);
  }
  res.json({ success: true });
});

// Change admin password
router.post('/admin/users/password', adminAuth, (req, res) => {
  try {
    const session = (req as any).adminUser;
    const { current_password, new_password } = req.body;

    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(session.id) as any;
    if (!bcrypt.compareSync(current_password, user.password_hash)) {
      return res.status(400).json({ error: 'La contraseña actual no es correcta' });
    }

    const salt = bcrypt.genSaltSync(10);
    const newHash = bcrypt.hashSync(new_password, salt);
    db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(newHash, session.id);

    logAudit(session.username, 'password_change', 'admin_users', String(session.id), 'Cambio de contraseña exitoso');
    res.json({ success: true, message: 'Contraseña actualizada correctamente' });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al cambiar contraseña', details: err.message });
  }
});

// ----------------------------------------------------
// ADMIN DASHBOARD & STATS
// ----------------------------------------------------

router.get('/admin/dashboard', adminAuth, (_req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const todayStats = db.prepare(`
      SELECT 
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_today,
        COUNT(CASE WHEN status = 'waiting' THEN 1 END) as waiting_today,
        COUNT(CASE WHEN status = 'attended' THEN 1 END) as attended_today,
        COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_today,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_today,
        COUNT(*) as total_today
      FROM appointments 
      WHERE appointment_date = ?
    `).get(today) as any;

    const totalDoctors = db.prepare("SELECT COUNT(*) as c FROM doctors WHERE status = 'active'").get() as any;
    const totalSpecialties = db.prepare("SELECT COUNT(*) as c FROM specialties WHERE active = 1").get() as any;
    const activeBlocks = db.prepare(`
      SELECT COUNT(*) as c FROM date_blocks WHERE ? >= start_date AND ? <= end_date
    `).get(today, today) as any;

    // Doctor occupancy for today
    const doctorsToday = db.prepare(`
      SELECT d.id, d.first_name, d.last_name, d.license_number, d.max_daily_quota, d.consultorio,
             s.name as specialty_name,
             (SELECT COUNT(*) FROM appointments a WHERE a.doctor_id = d.id AND a.appointment_date = ? AND a.status != 'cancelled') as booked_count,
             (SELECT custom_quota FROM daily_quota_overrides o WHERE o.doctor_id = d.id AND o.date = ?) as custom_quota
      FROM doctors d
      JOIN specialties s ON d.specialty_id = s.id
      WHERE d.status = 'active'
      ORDER BY s.name, d.last_name ASC
    `).all(today, today) as any[];

    const doctorsWithQuota = doctorsToday.map(d => {
      const quota = d.custom_quota || d.max_daily_quota;
      return {
        ...d,
        effective_quota: quota,
        available: Math.max(0, quota - d.booked_count),
        is_full: d.booked_count >= quota
      };
    });

    res.json({
      today,
      stats: {
        confirmed_today: todayStats.confirmed_today || 0,
        attended_today: todayStats.attended_today || 0,
        absent_today: todayStats.absent_today || 0,
        cancelled_today: todayStats.cancelled_today || 0,
        total_active_doctors: totalDoctors.c,
        total_specialties: totalSpecialties.c,
        active_blocks_today: activeBlocks.c
      },
      doctors_today: doctorsWithQuota
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al cargar métricas del panel', details: err.message });
  }
});

// ----------------------------------------------------
// ADMIN APPOINTMENT MANAGEMENT
// ----------------------------------------------------

router.get('/admin/appointments', adminAuth, (req, res) => {
  try {
    const { date, doctor_id, specialty_id, status, search } = req.query;

    let query = `
      SELECT a.*, 
        d.first_name as doctor_first, d.last_name as doctor_last, d.license_number, d.consultorio,
        s.name as specialty_name,
        p.first_name as patient_first, p.last_name as patient_last, p.dni, p.phone, p.email, p.insurance_name
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN specialties s ON d.specialty_id = s.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (date) {
      query += ` AND a.appointment_date = ?`;
      params.push(date);
    }
    if (doctor_id) {
      query += ` AND a.doctor_id = ?`;
      params.push(doctor_id);
    }
    if (specialty_id) {
      query += ` AND d.specialty_id = ?`;
      params.push(specialty_id);
    }
    if (status) {
      query += ` AND a.status = ?`;
      params.push(status);
    }
    if (search) {
      const term = `%${String(search).trim()}%`;
      query += ` AND (p.dni LIKE ? OR p.last_name LIKE ? OR p.first_name LIKE ? OR a.ticket_code LIKE ?)`;
      params.push(term, term, term, term);
    }

    query += ` ORDER BY a.appointment_date DESC, a.turn_number ASC LIMIT 200`;

    const list = db.prepare(query).all(...params);
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al listar turnos', details: err.message });
  }
});

// Update appointment status: 'attended', 'absent', 'cancelled'
router.patch('/admin/appointments/:id/status', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, cancellation_reason } = req.body;
    const session = (req as any).adminUser;

    if (!['confirmed', 'waiting', 'attended', 'absent', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Estado de turno inválido' });
    }

    const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as any;
    if (!appt) {
      return res.status(404).json({ error: 'Turno no encontrado' });
    }

    if (status === 'cancelled') {
      db.prepare(`
        UPDATE appointments 
        SET status = 'cancelled', cancellation_reason = ?, cancelled_at = CURRENT_TIMESTAMP, cancelled_by = 'admin'
        WHERE id = ?
      `).run(cancellation_reason || 'Cancelado por administración', id);
    } else {
      db.prepare(`
        UPDATE appointments 
        SET status = ?, cancellation_reason = NULL, cancelled_at = NULL, cancelled_by = NULL
        WHERE id = ?
      `).run(status, id);
    }

    logAudit(session.username, 'appointment_status_update', 'appointment', appt.ticket_code, {
      from: appt.status,
      to: status,
      reason: cancellation_reason
    });

    res.json({ success: true, message: `Turno actualizado a estado ${status}` });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al actualizar turno', details: err.message });
  }
});

// ----------------------------------------------------
// ADMIN DOCTORS & SPECIALTIES CRUD
// ----------------------------------------------------

router.get('/admin/doctors', adminAuth, (_req, res) => {
  try {
    const doctors = db.prepare(`
      SELECT d.*, s.name as specialty_name 
      FROM doctors d
      JOIN specialties s ON d.specialty_id = s.id
      ORDER BY s.name, d.last_name, d.first_name ASC
    `).all() as any[];

    const schedStmt = db.prepare(`
      SELECT id, day_of_week, start_time, end_time, room 
      FROM doctor_schedules 
      WHERE doctor_id = ? AND active = 1
      ORDER BY day_of_week ASC
    `);

    const result = doctors.map(d => ({
      ...d,
      schedules: schedStmt.all(d.id)
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al obtener profesionales', details: err.message });
  }
});

router.post('/admin/doctors', adminAuth, (req, res) => {
  try {
    const session = (req as any).adminUser;
    const { specialty_id, first_name, last_name, license_number, consultorio, max_daily_quota, patient_instructions, phone, email, schedules } = req.body;

    if (!specialty_id || !first_name || !last_name || !license_number) {
      return res.status(400).json({ error: 'Especialidad, Nombre, Apellido y Matrícula son obligatorios' });
    }

    const quota = Number(max_daily_quota) || 20;

    const insertTx = db.transaction(() => {
      const docRes = db.prepare(`
        INSERT INTO doctors (specialty_id, first_name, last_name, license_number, consultorio, max_daily_quota, status, patient_instructions, phone, email)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
      `).run(specialty_id, first_name.trim(), last_name.trim(), license_number.trim(), consultorio || '', quota, patient_instructions || '', phone || '', email || '');

      const docId = docRes.lastInsertRowid;

      if (Array.isArray(schedules)) {
        const schedInsert = db.prepare(`
          INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const s of schedules) {
          if (s.day_of_week !== undefined && s.start_time && s.end_time) {
            schedInsert.run(docId, Number(s.day_of_week), s.start_time, s.end_time, s.room || consultorio || '');
          }
        }
      }

      logAudit(session.username, 'doctor_created', 'doctor', String(docId), {
        name: `${first_name} ${last_name}`,
        license: license_number,
        quota
      });

      return docId;
    });

    const docId = insertTx();
    res.status(201).json({ success: true, id: docId, message: 'Profesional agregado correctamente' });
  } catch (err: any) {
    res.status(400).json({ error: err.message.includes('UNIQUE') ? 'Ya existe un médico con esa matrícula' : err.message });
  }
});

router.put('/admin/doctors/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const session = (req as any).adminUser;
    const { specialty_id, first_name, last_name, license_number, consultorio, max_daily_quota, status, patient_instructions, phone, email, schedules } = req.body;

    const quota = Number(max_daily_quota) || 20;

    const updateTx = db.transaction(() => {
      db.prepare(`
        UPDATE doctors 
        SET specialty_id = ?, first_name = ?, last_name = ?, license_number = ?, consultorio = ?, max_daily_quota = ?, status = ?, patient_instructions = ?, phone = ?, email = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(specialty_id, first_name.trim(), last_name.trim(), license_number.trim(), consultorio || '', quota, status || 'active', patient_instructions || '', phone || '', email || '', id);

      // Re-save schedules if provided
      if (Array.isArray(schedules)) {
        db.prepare('DELETE FROM doctor_schedules WHERE doctor_id = ?').run(id);
        const schedInsert = db.prepare(`
          INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const s of schedules) {
          if (s.day_of_week !== undefined && s.start_time && s.end_time) {
            schedInsert.run(id, Number(s.day_of_week), s.start_time, s.end_time, s.room || consultorio || '');
          }
        }
      }

      logAudit(session.username, 'doctor_updated', 'doctor', String(id), {
        name: `${first_name} ${last_name}`,
        quota,
        status
      });
    });

    updateTx();
    res.json({ success: true, message: 'Profesional actualizado correctamente' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/admin/doctors/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const session = (req as any).adminUser;

    // Check if has appointments
    const countAppts = db.prepare('SELECT COUNT(*) as c FROM appointments WHERE doctor_id = ?').get(id) as any;
    if (countAppts.c > 0) {
      // Instead of hard delete, suspend the doctor to preserve health records history
      db.prepare("UPDATE doctors SET status = 'suspended' WHERE id = ?").run(id);
      logAudit(session.username, 'doctor_suspended_deletion_prevented', 'doctor', String(id), 'Suspendido por tener turnos registrados');
      return res.json({ success: true, message: 'El profesional tiene turnos en el historial. Se ha suspendido su agenda para preservar los registros médicos.' });
    }

    db.prepare('DELETE FROM doctor_schedules WHERE doctor_id = ?').run(id);
    db.prepare('DELETE FROM doctors WHERE id = ?').run(id);
    logAudit(session.username, 'doctor_deleted', 'doctor', String(id), 'Eliminación completa de profesional sin historial');

    res.json({ success: true, message: 'Profesional eliminado correctamente' });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar profesional', details: err.message });
  }
});

// Toggle status active/suspended
router.patch('/admin/doctors/:id/status', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const session = (req as any).adminUser;

    if (!['active', 'suspended', 'full'].includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    db.prepare('UPDATE doctors SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, id);
    logAudit(session.username, 'doctor_status_changed', 'doctor', String(id), { status });

    res.json({ success: true, message: `Estado actualizado a ${status}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Specialties CRUD
router.get('/admin/specialties', adminAuth, (_req, res) => {
  try {
    const list = db.prepare(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM doctors d WHERE d.specialty_id = s.id) as total_doctors,
        (SELECT COUNT(*) FROM doctors d WHERE d.specialty_id = s.id AND d.status = 'active') as active_doctors
      FROM specialties s 
      ORDER BY s.name ASC
    `).all();
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/specialties', adminAuth, (req, res) => {
  try {
    const { name, description } = req.body;
    const session = (req as any).adminUser;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'El nombre de la especialidad es obligatorio' });
    }

    const ins = db.prepare('INSERT INTO specialties (name, description, active) VALUES (?, ?, 1)').run(name.trim(), description || '');
    logAudit(session.username, 'specialty_created', 'specialty', String(ins.lastInsertRowid), { name });

    res.status(201).json({ success: true, id: ins.lastInsertRowid, message: 'Especialidad creada' });
  } catch (err: any) {
    res.status(400).json({ error: err.message.includes('UNIQUE') ? 'Ya existe una especialidad con ese nombre' : err.message });
  }
});

router.put('/admin/specialties/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, description, active } = req.body;
    const session = (req as any).adminUser;

    db.prepare('UPDATE specialties SET name = ?, description = ?, active = ? WHERE id = ?').run(name.trim(), description || '', active !== undefined ? (active ? 1 : 0) : 1, id);
    logAudit(session.username, 'specialty_updated', 'specialty', String(id), { name, active });

    res.json({ success: true, message: 'Especialidad actualizada' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// AGENDA BLOCKS (Holidays, Leaves, Maintenance)
// ----------------------------------------------------

router.get('/admin/blocks', adminAuth, (_req, res) => {
  try {
    const blocks = db.prepare(`
      SELECT b.*, 
        d.first_name, d.last_name, s.name as specialty_name
      FROM date_blocks b
      LEFT JOIN doctors d ON b.doctor_id = d.id
      LEFT JOIN specialties s ON d.specialty_id = s.id
      ORDER BY b.start_date DESC
    `).all();
    res.json(blocks);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/blocks', adminAuth, (req, res) => {
  try {
    const session = (req as any).adminUser;
    const { doctor_id, start_date, end_date, reason } = req.body;

    if (!start_date || !end_date || !reason) {
      return res.status(400).json({ error: 'Fecha inicio, Fecha fin y Motivo son requeridos' });
    }

    const ins = db.prepare(`
      INSERT INTO date_blocks (doctor_id, start_date, end_date, reason, created_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(doctor_id ? Number(doctor_id) : null, start_date, end_date, reason.trim(), session.username);

    logAudit(session.username, 'block_created', 'date_block', String(ins.lastInsertRowid), {
      doctor_id: doctor_id || 'Todo el Hospital',
      start_date,
      end_date,
      reason
    });

    res.status(201).json({ success: true, id: ins.lastInsertRowid, message: 'Bloqueo de agenda registrado con éxito' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/admin/blocks/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const session = (req as any).adminUser;

    db.prepare('DELETE FROM date_blocks WHERE id = ?').run(id);
    logAudit(session.username, 'block_deleted', 'date_block', String(id), 'Bloqueo eliminado');

    res.json({ success: true, message: 'Bloqueo eliminado' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// DAILY QUOTA OVERRIDES (Custom Quotas)
// ----------------------------------------------------

router.get('/admin/overrides', adminAuth, (req, res) => {
  try {
    const { doctor_id } = req.query;
    let query = `
      SELECT o.*, d.first_name, d.last_name, d.max_daily_quota as default_quota, s.name as specialty_name
      FROM daily_quota_overrides o
      JOIN doctors d ON o.doctor_id = d.id
      JOIN specialties s ON d.specialty_id = s.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (doctor_id) {
      query += ' AND o.doctor_id = ?';
      params.push(doctor_id);
    }
    query += ' ORDER BY o.date DESC LIMIT 50';

    const list = db.prepare(query).all(...params);
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/overrides', adminAuth, (req, res) => {
  try {
    const session = (req as any).adminUser;
    const { doctor_id, date, custom_quota, reason } = req.body;

    if (!doctor_id || !date || custom_quota === undefined) {
      return res.status(400).json({ error: 'Médico, Fecha y Cupo son obligatorios' });
    }

    const quotaNum = Number(custom_quota);
    if (quotaNum < 0 || quotaNum > 100) {
      return res.status(400).json({ error: 'El cupo debe estar entre 0 y 100' });
    }

    db.prepare(`
      INSERT INTO daily_quota_overrides (doctor_id, date, custom_quota, reason)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(doctor_id, date) DO UPDATE SET custom_quota = excluded.custom_quota, reason = excluded.reason
    `).run(Number(doctor_id), date, quotaNum, reason || 'Ajuste de cupo especial');

    logAudit(session.username, 'quota_override', 'daily_quota_override', `${doctor_id}_${date}`, {
      doctor_id,
      date,
      custom_quota: quotaNum,
      reason
    });

    res.json({ success: true, message: `Cupo para la fecha ${date} configurado a ${quotaNum} turnos` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// AUDIT LOG
// ----------------------------------------------------

router.get('/admin/audit', adminAuth, (_req, res) => {
  try {
    const logs = db.prepare(`
      SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150
    `).all();
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// EXPORT APPOINTMENTS (CSV / Print list)
// ----------------------------------------------------

router.get('/admin/export', adminAuth, (req, res) => {
  try {
    const { date, doctor_id, specialty_id } = req.query;

    let query = `
      SELECT 
        a.turn_number, a.ticket_code, a.appointment_date, a.status,
        s.name as specialty,
        d.last_name || ', ' || d.first_name as doctor,
        d.license_number as doctor_license,
        d.consultorio,
        p.last_name || ', ' || p.first_name as patient_name,
        p.dni as patient_dni,
        p.phone as patient_phone,
        p.insurance_name as patient_insurance,
        a.created_at
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN specialties s ON d.specialty_id = s.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (date) {
      query += ' AND a.appointment_date = ?';
      params.push(date);
    }
    if (doctor_id) {
      query += ' AND a.doctor_id = ?';
      params.push(doctor_id);
    }
    if (specialty_id) {
      query += ' AND d.specialty_id = ?';
      params.push(specialty_id);
    }

    query += ' ORDER BY a.appointment_date ASC, a.turn_number ASC';

    const rows = db.prepare(query).all(...params) as any[];

    // Generate CSV
    const headers = ['Turno #', 'Código', 'Fecha', 'Estado', 'Especialidad', 'Médico', 'Matrícula', 'Consultorio', 'Paciente', 'DNI', 'Teléfono', 'Obra Social / Cobertura', 'Fecha Solicitud'];
    const csvLines = [headers.join(';')];

    for (const r of rows) {
      csvLines.push([
        r.turn_number,
        r.ticket_code,
        r.appointment_date,
        r.status,
        `"${r.specialty}"`,
        `"${r.doctor}"`,
        r.doctor_license,
        `"${r.consultorio || ''}"`,
        `"${r.patient_name}"`,
        r.patient_dni,
        `"${r.patient_phone}"`,
        `"${r.patient_insurance || ''}"`,
        r.created_at
      ].join(';'));
    }

    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="turnos_hospital_eva_peron_${date || 'export'}.csv"`);
    res.send(csvContent);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al exportar datos', details: err.message });
  }
});

// ----------------------------------------------------
// PATIENT CLINICAL HISTORY & CONFIDENTIAL HEALTH RECORDS
// Conforme a Ley 25.326 (Protección de Datos) y Ley 26.529 (Derechos del Paciente e Historia Clínica)
// ----------------------------------------------------

// Search patients for clinical history lookup
router.get('/admin/patients/search', adminAuth, (req, res) => {
  try {
    const q = req.query.q ? String(req.query.q).trim() : '';
    if (!q || q.length < 2) {
      return res.json([]);
    }

    const cleanDni = q.replace(/[.\s-]/g, '');
    const normalize = (str: string) => (str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const qNorm = normalize(q);

    const allPatients = db.prepare(`
      SELECT p.*,
        (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id) as total_appointments,
        (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'confirmed') as active_appointments,
        (SELECT MAX(appointment_date) FROM appointments a WHERE a.patient_id = p.id) as last_appointment_date
      FROM patients p
      ORDER BY p.last_name, p.first_name ASC
    `).all() as any[];

    const matched = allPatients.filter(p => {
      const dniMatch = cleanDni && p.dni.includes(cleanDni);
      const lastMatch = normalize(p.last_name).includes(qNorm);
      const firstMatch = normalize(p.first_name).includes(qNorm);
      const fullMatch = normalize(`${p.first_name} ${p.last_name}`).includes(qNorm) || normalize(`${p.last_name} ${p.first_name}`).includes(qNorm);
      return dniMatch || lastMatch || firstMatch || fullMatch;
    }).slice(0, 30);

    res.json(matched);
  } catch (err: any) {
    res.status(500).json({ error: 'Error al buscar pacientes', details: err.message });
  }
});

// Consent Gate: Authorize and access patient health records
router.post('/admin/patients/:id/health-records/access', adminAuth, (req, res) => {
  try {
    const patientId = Number(req.params.id);
    const session = (req as any).adminUser;
    const { access_reason, consent_verified } = req.body;

    if (!access_reason || !access_reason.trim()) {
      return res.status(400).json({ error: 'Debe especificar el motivo fundado de acceso a los antecedentes de salud (Ley 26.529).' });
    }

    if (!consent_verified) {
      return res.status(400).json({ error: 'Debe constatar y declarar la autorización y consentimiento bajo secreto profesional médico.' });
    }

    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId) as any;
    if (!patient) {
      return res.status(404).json({ error: 'Paciente no encontrado' });
    }

    // Register access in the patient_access_logs table
    db.prepare(`
      INSERT INTO patient_access_logs (patient_id, patient_dni, accessed_by, user_role, access_reason, patient_consent_verified)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(patient.id, patient.dni, session.username, session.role, access_reason.trim());

    // Register in general audit trail
    logAudit(session.username, 'confidential_health_record_accessed', 'patient_health_records', String(patient.id), {
      dni: patient.dni,
      patient_name: `${patient.last_name}, ${patient.first_name}`,
      reason: access_reason.trim(),
      legal_framework: 'Ley 26.529 y Ley 25.326'
    });

    // Retrieve or initialize health record
    let healthRecord = db.prepare('SELECT * FROM patient_health_records WHERE patient_id = ?').get(patientId) as any;
    if (!healthRecord) {
      db.prepare(`
        INSERT INTO patient_health_records (patient_id, updated_by)
        VALUES (?, ?)
      `).run(patientId, session.username);
      healthRecord = db.prepare('SELECT * FROM patient_health_records WHERE patient_id = ?').get(patientId);
    }

    // Retrieve all appointments for this patient
    const appointmentsHistory = db.prepare(`
      SELECT a.*, 
        d.first_name as doctor_first, d.last_name as doctor_last, d.license_number, d.consultorio,
        s.name as specialty_name
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN specialties s ON d.specialty_id = s.id
      WHERE a.patient_id = ?
      ORDER BY a.appointment_date DESC, a.turn_number ASC
    `).all(patientId);

    // Retrieve clinical consultation notes
    const clinicalNotes = db.prepare(`
      SELECT * FROM clinical_notes 
      WHERE patient_id = ? 
      ORDER BY created_at DESC
    `).all(patientId);

    // Retrieve last 10 access logs for transparency
    const accessLogs = db.prepare(`
      SELECT * FROM patient_access_logs 
      WHERE patient_id = ? 
      ORDER BY accessed_at DESC 
      LIMIT 10
    `).all(patientId);

    res.json({
      patient,
      health_record: healthRecord,
      appointments: appointmentsHistory,
      clinical_notes: clinicalNotes,
      access_logs: accessLogs,
      authorized_session: {
        accessed_by: session.username,
        user_role: session.role,
        access_reason: access_reason.trim(),
        timestamp: new Date().toISOString()
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al autorizar y acceder a la ficha del paciente', details: err.message });
  }
});

// Update health background / antecedentes de salud
router.put('/admin/patients/:id/health-records', adminAuth, (req, res) => {
  try {
    const patientId = Number(req.params.id);
    const session = (req as any).adminUser;
    const { 
      blood_type, 
      allergies, 
      chronic_conditions, 
      current_medication, 
      surgical_history, 
      family_history, 
      emergency_contact_name, 
      emergency_contact_phone 
    } = req.body;

    const patient = db.prepare('SELECT id, dni, first_name, last_name FROM patients WHERE id = ?').get(patientId) as any;
    if (!patient) {
      return res.status(404).json({ error: 'Paciente no encontrado' });
    }

    db.prepare(`
      INSERT INTO patient_health_records (
        patient_id, blood_type, allergies, chronic_conditions, current_medication, 
        surgical_history, family_history, emergency_contact_name, emergency_contact_phone, updated_by, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(patient_id) DO UPDATE SET
        blood_type = excluded.blood_type,
        allergies = excluded.allergies,
        chronic_conditions = excluded.chronic_conditions,
        current_medication = excluded.current_medication,
        surgical_history = excluded.surgical_history,
        family_history = excluded.family_history,
        emergency_contact_name = excluded.emergency_contact_name,
        emergency_contact_phone = excluded.emergency_contact_phone,
        updated_by = excluded.updated_by,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      patientId,
      blood_type || null,
      allergies || null,
      chronic_conditions || null,
      current_medication || null,
      surgical_history || null,
      family_history || null,
      emergency_contact_name || null,
      emergency_contact_phone || null,
      session.username
    );

    logAudit(session.username, 'patient_health_record_updated', 'patient_health_records', String(patientId), {
      dni: patient.dni,
      patient: `${patient.last_name}, ${patient.first_name}`
    });

    const updated = db.prepare('SELECT * FROM patient_health_records WHERE patient_id = ?').get(patientId);
    res.json({ success: true, message: 'Antecedentes de salud actualizados correctamente', health_record: updated });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar antecedentes de salud', details: err.message });
  }
});

// Append clinical consultation note (evolución médica)
router.post('/admin/patients/:id/clinical-notes', adminAuth, (req, res) => {
  try {
    const patientId = Number(req.params.id);
    const session = (req as any).adminUser;
    const { doctor_id, appointment_id, specialty_name, reason_for_visit, clinical_notes, diagnosis, treatment_plan, author_license } = req.body;

    if (!clinical_notes || !clinical_notes.trim()) {
      return res.status(400).json({ error: 'La evolución o nota clínica no puede estar vacía' });
    }

    const patient = db.prepare('SELECT id, dni, first_name, last_name FROM patients WHERE id = ?').get(patientId) as any;
    if (!patient) {
      return res.status(404).json({ error: 'Paciente no encontrado' });
    }

    const ins = db.prepare(`
      INSERT INTO clinical_notes (
        patient_id, doctor_id, appointment_id, author_name, author_license, 
        specialty_name, reason_for_visit, clinical_notes, diagnosis, treatment_plan
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      patientId,
      doctor_id ? Number(doctor_id) : null,
      appointment_id ? Number(appointment_id) : null,
      session.full_name || session.username,
      author_license || 'Personal Médico Autorizado',
      specialty_name || 'Consulta Médica',
      reason_for_visit || '',
      clinical_notes.trim(),
      diagnosis || '',
      treatment_plan || ''
    );

    logAudit(session.username, 'clinical_note_appended', 'clinical_notes', String(ins.lastInsertRowid), {
      patient_dni: patient.dni,
      diagnosis: diagnosis || 'Sin diagnóstico codificado'
    });

    const createdNote = db.prepare('SELECT * FROM clinical_notes WHERE id = ?').get(ins.lastInsertRowid);
    res.status(201).json({ success: true, message: 'Evolución clínica registrada en la historia de salud', note: createdNote });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al registrar evolución médica', details: err.message });
  }
});

// ----------------------------------------------------
// WELCOME & FAREWELL VOICE (GEMINI 3.8 FLASH LITE TTS)
// ----------------------------------------------------
async function synthesizeHospitalVoice(
  cacheKey: string,
  spokenScript: string,
  style: string
): Promise<Buffer> {
  const cachedMem = WELCOME_VOICE_CACHE.get(cacheKey);
  if (cachedMem) return cachedMem;

  if (!fs.existsSync(VOICE_CACHE_DIR)) {
    fs.mkdirSync(VOICE_CACHE_DIR, { recursive: true });
  }
  const cacheFilePath = path.join(VOICE_CACHE_DIR, `${cacheKey}.wav`);
  if (fs.existsSync(cacheFilePath)) {
    const fileBuf = fs.readFileSync(cacheFilePath);
    WELCOME_VOICE_CACHE.set(cacheKey, fileBuf);
    return fileBuf;
  }

  if (!ttsAi) {
    throw new Error('TTS_NOT_CONFIGURED');
  }

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: spokenScript,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('TTS_EMPTY_RESPONSE');
  }

  const wavBuffer = Buffer.from(base64Audio, 'base64');
  WELCOME_VOICE_CACHE.set(cacheKey, wavBuffer);
  fs.writeFileSync(cacheFilePath, wavBuffer);
  return wavBuffer;
}

router.get('/welcome-voice', async (req: Request, res: Response) => {
  try {
    const periodParam = String(req.query.period || 'morning');
    const period: 'morning' | 'afternoon' | 'evening' =
      periodParam === 'afternoon' || periodParam === 'evening' ? periodParam : 'morning';

    const greeting =
      period === 'morning'
        ? '¡Buenos días!'
        : period === 'afternoon'
        ? '¡Buenas tardes!'
        : '¡Buenas noches!';

    const cacheKey = `welcome_${period}_v2`;
    const spokenScript = `${greeting} Bienvenido al Hospital Municipal Doctor Eva Perón de Punta Alta. Nuestras puertas se abren para recibirte en una nueva era de salud pública: más humana, inteligente y sin esperas.`;

    const wavBuffer = await synthesizeHospitalVoice(
      cacheKey,
      spokenScript,
      'Warm, inspiring, serene Argentine Spanish futuristic hospital concierge greeting with clear articulation and welcoming emotion'
    );

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(wavBuffer);
  } catch (err: any) {
    if (err?.message === 'TTS_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'Servicio de voz neuronal no configurado en este entorno',
      });
    }
    console.error('[Welcome Voice TTS Error]:', err?.message || err);
    return res.status(500).json({
      error: 'No se pudo sintetizar la voz de bienvenida',
      details: err?.message,
    });
  }
});

router.get('/farewell-voice', async (req: Request, res: Response) => {
  try {
    const typeParam = String(req.query.type || 'booking');
    const type: 'booking' | 'lookup' = typeParam === 'lookup' ? 'lookup' : 'booking';

    const cacheKey = `farewell_${type}_v1`;
    const spokenScript =
      type === 'lookup'
        ? 'Muchas gracias por consultar tus turnos en el Hospital Municipal Doctor Eva Perón de Punta Alta. Siempre estamos cerca para cuidar tu salud y la de tu familia. ¡Hasta pronto!'
        : 'Muchas gracias por gestionar tu turno en el Hospital Municipal Doctor Eva Perón de Punta Alta. Tu lugar ya quedó reservado. Te esperamos con la mejor atención médica. ¡Hasta pronto!';

    const wavBuffer = await synthesizeHospitalVoice(
      cacheKey,
      spokenScript,
      'Warm, grateful, reassuring Argentine Spanish futuristic hospital concierge farewell with gentle poise'
    );

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(wavBuffer);
  } catch (err: any) {
    if (err?.message === 'TTS_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'Servicio de voz neuronal no configurado en este entorno',
      });
    }
    console.error('[Farewell Voice TTS Error]:', err?.message || err);
    return res.status(500).json({
      error: 'No se pudo sintetizar la voz de despedida',
      details: err?.message,
    });
  }
});
