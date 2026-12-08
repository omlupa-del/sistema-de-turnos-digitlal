import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'hospital_eva_peron.db');
export const db = new Database(DB_PATH);

// Configure SQLite for high performance and concurrency protection
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS specialties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      specialty_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      license_number TEXT NOT NULL UNIQUE, -- Matrícula Provincial / Nacional
      consultorio TEXT,
      max_daily_quota INTEGER NOT NULL DEFAULT 20,
      status TEXT NOT NULL DEFAULT 'active', -- 'active', 'full', 'suspended'
      patient_instructions TEXT,
      phone TEXT,
      email TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE CASCADE
    );

    -- Días y horarios de atención por doctor (0=Domingo, 1=Lunes, 2=Martes, 3=Miércoles, 4=Jueves, 5=Viernes, 6=Sábado)
    CREATE TABLE IF NOT EXISTS doctor_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL, -- 1=Lunes ... 6=Sábado
      start_time TEXT NOT NULL, -- '08:00'
      end_time TEXT NOT NULL,   -- '12:00'
      room TEXT,
      active INTEGER DEFAULT 1,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    -- Bloqueos de agenda (feriados, licencias médicas, asuetos, mantenimiento)
    CREATE TABLE IF NOT EXISTS date_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER, -- NULL = Bloqueo para todo el hospital, o ID específico de médico
      start_date TEXT NOT NULL, -- 'YYYY-MM-DD'
      end_date TEXT NOT NULL,   -- 'YYYY-MM-DD'
      reason TEXT NOT NULL,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    -- Sobrescritura de cupo para fechas específicas (opcional si un día atiende más o menos)
    CREATE TABLE IF NOT EXISTS daily_quota_overrides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      date TEXT NOT NULL, -- 'YYYY-MM-DD'
      custom_quota INTEGER NOT NULL,
      reason TEXT,
      UNIQUE(doctor_id, date),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    -- Pacientes
    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dni TEXT NOT NULL UNIQUE,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      insurance_name TEXT, -- 'PAMI', 'IOMA', 'Sin cobertura', etc.
      insurance_number TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Turnos
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT NOT NULL UNIQUE, -- 'HEP-2026-XXXX'
      turn_number INTEGER NOT NULL, -- 1 a 20 dentro del día para ese doctor
      doctor_id INTEGER NOT NULL,
      patient_id INTEGER NOT NULL,
      appointment_date TEXT NOT NULL, -- 'YYYY-MM-DD'
      time_slot TEXT, -- '08:20 hs'
      status TEXT NOT NULL DEFAULT 'confirmed', -- 'confirmed', 'attended', 'absent', 'cancelled'
      cancellation_reason TEXT,
      cancelled_at DATETIME,
      cancelled_by TEXT, -- 'patient' o 'admin'
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT
    );

    -- Índice para contar turnos rápidamente y asegurar unicidad
    CREATE INDEX IF NOT EXISTS idx_appointments_lookup 
    ON appointments(doctor_id, appointment_date, status);
  `);

  try {
    db.exec("ALTER TABLE appointments ADD COLUMN time_slot TEXT;");
  } catch (_) {}

  db.exec(`

    -- Usuarios administradores
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin', -- 'superadmin', 'admin', 'operator'
      is_active INTEGER DEFAULT 1,
      last_login DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Auditoría / Historial de modificaciones
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_action TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      target_type TEXT NOT NULL, -- 'doctor', 'appointment', 'schedule', 'block', 'specialty'
      target_id TEXT,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Configuración general
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT
    );

    -- Antecedentes de Salud del Paciente (Ley 26.529 de Historia Clínica)
    CREATE TABLE IF NOT EXISTS patient_health_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL UNIQUE,
      blood_type TEXT, -- Grupo y Factor: 0+, A+, B+, AB+, 0-, A-, B-, AB-
      allergies TEXT, -- Alergias farmacológicas o alimentarias
      chronic_conditions TEXT, -- Hipertensión, Diabetes, Asma, etc.
      current_medication TEXT, -- Medicación habitual
      surgical_history TEXT, -- Cirugías previas
      family_history TEXT, -- Antecedentes familiares relevantes
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      updated_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    -- Evoluciones clínicas y notas médicas de atención
    CREATE TABLE IF NOT EXISTS clinical_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      doctor_id INTEGER,
      appointment_id INTEGER,
      author_name TEXT NOT NULL,
      author_license TEXT,
      specialty_name TEXT,
      reason_for_visit TEXT,
      clinical_notes TEXT NOT NULL,
      diagnosis TEXT,
      treatment_plan TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    -- Registro inalterable de accesos a la historia clínica (Ley 25.326 y 26.529 de Confidencialidad)
    CREATE TABLE IF NOT EXISTS patient_access_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      patient_dni TEXT NOT NULL,
      accessed_by TEXT NOT NULL,
      user_role TEXT NOT NULL,
      access_reason TEXT NOT NULL,
      patient_consent_verified INTEGER DEFAULT 1,
      accessed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );
  `);

  // Create default admin user if not exists
  const adminCheck = db.prepare('SELECT id FROM admin_users WHERE username = ?').get('admin');
  if (!adminCheck) {
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync('hospital2026', salt);
    db.prepare(`
      INSERT INTO admin_users (username, password_hash, full_name, role)
      VALUES (?, ?, ?, ?)
    `).run('admin', hash, 'Administrador Hospital Eva Perón', 'superadmin');
    console.log('[DB] Usuario administrador inicial creado: admin / hospital2026');
  }

  // Seed all official specialties from the Hospital Eva Perón flyer
  const officialFlyerSpecialties = [
    // LUNES
    { name: 'Cirugía General', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Consultas prequirúrgicas y evaluación quirúrgica general.' },
    { name: 'Cirugía Mastológica', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Patología mamaria y seguimiento oncomastológico.' },
    { name: 'Reumatología', desc: 'Día de solicitud: Lunes y Martes (7.30 a 12 hs). Patologías articulares, autoinmunes y dolor crónico.' },
    { name: 'Clínica Médica', desc: 'Día de solicitud: Lunes a Viernes (7.30 a 12 hs). Atención médica integral de adultos y derivación.' },
    { name: 'Oftalmología (Infantil - Adultos)', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Control de agudeza visual y patologías oculares pediátricas y de adultos.' },
    { name: 'Gastroenterología Consultas', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Enfermedades digestivas, hepáticas y del tracto gastrointestinal.' },
    { name: 'Diabetología', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Control metabólico integral, diabetes y educación diabetológica.' },
    { name: 'Otorrinolaringología', desc: 'Día de solicitud: Lunes (7.30 a 12 hs). Diagnóstico y tratamiento de oído, nariz, garganta y cuerdas vocales.' },
    
    // MARTES
    { name: 'Endocrinología', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Trastornos hormonales, tiroides, hipófisis y suprarrenales.' },
    { name: 'Asma Infantil (Neumonología)', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Diagnóstico, tratamiento y seguimiento del asma y patologías respiratorias pediátricas.' },
    { name: 'Pediatría', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Atención de salud integral para bebés, niñas, niños y adolescentes.' },
    { name: 'Psiquiatría', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Salud mental, evaluación clínica y seguimiento psicofarmacológico.' },
    { name: 'Oncología', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Diagnóstico, tratamiento y acompañamiento oncológico interdisciplinario.' },
    { name: 'Coloproctología (Cirugía)', desc: 'Día de solicitud: Martes (7.30 a 12 hs). Patología de colon, recto, ano y pesquisa preventiva.' },
    
    // MIÉRCOLES
    { name: 'Traumatología (Infantil - Adultos)', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Lesiones óseas, articulares, fracturas y ortopedia en niños y adultos.' },
    { name: 'Flebología', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Diagnóstico y tratamiento de várices y trastornos venosos periféricos.' },
    { name: 'Neurología Adultos', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Cefaleas, epilepsia, trastornos cognitivos y del movimiento.' },
    { name: 'Otoemisiones (Bebés) y Audiometrías', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Pesquisa auditiva neonatal obligatoria y audiometrías clínicas.' },
    { name: 'Ecocardiograma (Infantil - Adultos)', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Ultrasonido cardíaco Doppler y evaluación estructural cardiovascular.' },
    { name: 'Ergometrías', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Pruebas de esfuerzo y aptitud cardiovascular computarizada.' },
    { name: 'Cardiología', desc: 'Día de solicitud: Miércoles (7.30 a 12 hs). Prevención, diagnóstico y tratamiento de enfermedades cardiovasculares.' },
    
    // JUEVES
    { name: 'Psicología Trámites', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Evaluaciones psicológicas, informes periciales, aptos y trámites institucionales.' },
    { name: 'Nutrición', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Planes alimentarios, soporte nutricional y abordaje de sobrepeso y patologías crónicas.' },
    { name: 'Neumonología Adultos', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Asma, EPOC, tabaquismo y pruebas de función pulmonar.' },
    { name: 'Dermatología', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Diagnóstico y tratamiento de afecciones de la piel, lunares y lesiones cutáneas.' },
    { name: 'Urología', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Vías urinarias masculinas y femeninas, próstata y litiasis renal.' },
    { name: 'Odontología', desc: 'Día de solicitud: Jueves (7.30 a 12 hs). Salud bucal, extracciones, profilaxis y operatoria dental general.' },
    
    // VIERNES
    { name: 'Ginecología', desc: 'Día de solicitud: Viernes (7.30 a 12 hs). Salud reproductiva, controles periódicos, ecoginecología y anticoncepción.' },
    { name: 'PAP (Papanicolau)', desc: 'Día de solicitud: Viernes (7.30 a 12 hs). Toma de muestra de Papanicolau y colposcopía para detección temprana.' },
    { name: 'Obstetricia', desc: 'Día de solicitud: Viernes (7.30 a 12 hs). Control del embarazo, monitoreo fetal y atención integral prenatal.' },
    
    // SERVICIOS DE DIAGNÓSTICO (Lunes a Viernes)
    { name: 'Ecografías', desc: 'Lunes a Viernes de 7.30 a 12 hs. Ecografía abdominal, ginecológica, renal, tiroidea y partes blandas.' },
    { name: 'Mamografías', desc: 'Lunes a Viernes de 8 a 12 hs. Mamografía digital de alta resolución diagnóstica y preventiva.' },
    { name: 'Radiología', desc: 'Lunes a Viernes de 8 a 20 hs. Radiología digital directa y estudios radiográficos contrastados.' },
    { name: 'EEG (Electroencefalograma)', desc: 'Lunes a Viernes de 8 a 13 hs (en Servicio Social). Registro de actividad eléctrica cerebral computarizada.' }
  ];

  const insertSpec = db.prepare('INSERT OR IGNORE INTO specialties (name, description) VALUES (?, ?)');
  const updateSpecDesc = db.prepare('UPDATE specialties SET description = ? WHERE name = ?');
  
  for (const spec of officialFlyerSpecialties) {
    insertSpec.run(spec.name, spec.desc);
    updateSpecDesc.run(spec.desc, spec.name);
  }
  console.log(`[DB] ${officialFlyerSpecialties.length} especialidades oficiales del cronograma hospitalario sincronizadas.`);

  // Seed sample real-like hospital doctors if none exist yet
  const countDoctors = db.prepare('SELECT COUNT(*) as c FROM doctors').get() as { c: number };
  if (countDoctors.c === 0) {
    const specs = db.prepare('SELECT id, name FROM specialties').all() as { id: number; name: string }[];
    const specMap: Record<string, number> = {};
    specs.forEach(s => { specMap[s.name] = s.id; });

    const insertDoc = db.prepare(`
      INSERT INTO doctors (specialty_id, first_name, last_name, license_number, consultorio, max_daily_quota, status, patient_instructions, phone)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSched = db.prepare(`
      INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room)
      VALUES (?, ?, ?, ?, ?)
    `);

    const initialDoctors = [
      {
        spec: 'Clínica Médica',
        first: 'María Elena',
        last: 'García',
        mat: 'MP-48219',
        room: 'Consultorio 1 - Ala Central',
        quota: 20,
        instructions: 'Presentarse con DNI, carnet de obra social y últimos estudios de laboratorio si los posee. Asistir 15 minutos antes.',
        days: [1, 2, 3, 4, 5], // Lunes a Viernes
        start: '08:00',
        end: '12:00'
      },
      {
        spec: 'Clínica Médica',
        first: 'Carlos Alberto',
        last: 'Rossi',
        mat: 'MP-39145',
        room: 'Consultorio 2 - Ala Central',
        quota: 20,
        instructions: 'Presentarse con estudios previos. En caso de control de medicación crónica, concurrir con las recetas anteriores.',
        days: [1, 3, 5], // Lunes, Miércoles, Viernes
        start: '13:00',
        end: '17:00'
      },
      {
        spec: 'Pediatría',
        first: 'Laura Inés',
        last: 'Martínez',
        mat: 'MP-52904',
        room: 'Consultorio 5 - Pediatría',
        quota: 20,
        instructions: 'Traer libreta sanitaria de vacunación infantil y DNI del menor y acompañante responsable.',
        days: [1, 2, 4, 5], // Lun, Mar, Jue, Vie
        start: '08:30',
        end: '12:30'
      },
      {
        spec: 'Cardiología',
        first: 'Esteban',
        last: 'Fernández Bravo',
        mat: 'MP-41298',
        room: 'Consultorio 8 - Cardiología',
        quota: 20,
        instructions: 'Traer electrocardiogramas previos o estudios de ergometría/ecocardiograma recientes.',
        days: [2, 4], // Martes y Jueves
        start: '09:00',
        end: '13:00'
      },
      {
        spec: 'Traumatología y Ortopedia',
        first: 'Gonzalo',
        last: 'Benítez',
        mat: 'MP-36780',
        room: 'Consultorio 4 - Traumatología',
        quota: 20,
        instructions: 'Concurrir con radiografías, resonancias o tomografías en formato físico o digital.',
        days: [1, 3, 5], // Lunes, Miércoles, Viernes
        start: '08:00',
        end: '12:00'
      },
      {
        spec: 'Ginecología y Obstetricia',
        first: 'Mariana',
        last: 'Sánchez Navarro',
        mat: 'MP-47812',
        room: 'Consultorio 6 - Maternidad',
        quota: 20,
        instructions: 'Traer carnet de control prenatal o estudios ginecológicos previos (PAP, colpo, ecografías).',
        days: [2, 3, 5],
        start: '08:30',
        end: '12:30'
      },
      {
        spec: 'Odontología',
        first: 'Diego',
        last: 'Valenzuela',
        mat: 'MP-31890',
        room: 'Consultorio Odontológico',
        quota: 20,
        instructions: 'Higiene bucal previa al ingreso. Traer cepillo dental si es control pediátrico.',
        days: [1, 2, 3, 4, 5],
        start: '08:00',
        end: '12:00'
      }
    ];

    for (const doc of initialDoctors) {
      const specId = specMap[doc.spec];
      if (specId) {
        const res = insertDoc.run(
          specId,
          doc.first,
          doc.last,
          doc.mat,
          doc.room,
          doc.quota,
          'active',
          doc.instructions,
          '2932-421222'
        );
        const docId = res.lastInsertRowid;
        for (const day of doc.days) {
          insertSched.run(docId, day, doc.start, doc.end, doc.room);
        }
      }
    }
    console.log('[DB] Profesionales de ejemplo inicializados.');
  }

  // Ensure every official specialty from the flyer has active specialists and schedules
  try {
    const allSpecialties = db.prepare('SELECT id, name FROM specialties').all() as { id: number; name: string }[];
    const checkDoc = db.prepare('SELECT COUNT(*) as c FROM doctors WHERE specialty_id = ?');
    const insertOneDoc = db.prepare(`
      INSERT INTO doctors (specialty_id, first_name, last_name, license_number, consultorio, max_daily_quota, status, patient_instructions, phone)
      VALUES (?, ?, ?, ?, ?, 20, 'active', ?, '2932-421222')
    `);
    const insertOneSched = db.prepare(`
      INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, room)
      VALUES (?, ?, '07:30', '12:00', ?)
    `);

    // Doctor names mapped for authentic representation
    const sampleNames: Record<string, { first: string; last: string; room: string; days: number[] }> = {
      'Cirugía General': { first: 'Natalia', last: 'Ríos', room: 'Consultorio 7 - Cirugía', days: [1, 3] },
      'Cirugía Mastológica': { first: 'Fernando', last: 'Soria', room: 'Consultorio 7 - Mastología', days: [1] },
      'Reumatología': { first: 'Claudia', last: 'Mendoza', room: 'Consultorio 3 - Reumatología', days: [1, 2] },
      'Oftalmología (Infantil - Adultos)': { first: 'Silvina', last: 'Paz', room: 'Consultorio de Oftalmología', days: [1, 4] },
      'Gastroenterología Consultas': { first: 'Javier', last: 'Arismendi', room: 'Consultorio 9 - Gastroenterología', days: [1] },
      'Diabetología': { first: 'Patricia', last: 'Albarracín', room: 'Consultorio 3 - Diabetología', days: [1] },
      'Otorrinolaringología': { first: 'Martín', last: 'Del Valle', room: 'Consultorio 11 - ORL', days: [1, 3] },
      'Endocrinología': { first: 'Marcela', last: 'Vignolo', room: 'Consultorio 3 - Endocrinología', days: [2] },
      'Asma Infantil (Neumonología)': { first: 'Hernán', last: 'Castelli', room: 'Consultorio 5 - Neumopediatría', days: [2] },
      'Psiquiatría': { first: 'Ignacio', last: 'Roldán', room: 'Consultorio de Salud Mental', days: [2, 4] },
      'Oncología': { first: 'Fabiana', last: 'Pereyra', room: 'Consultorio 10 - Oncología', days: [2] },
      'Coloproctología (Cirugía)': { first: 'Guillermo', last: 'Suárez', room: 'Consultorio 7 - Proctología', days: [2] },
      'Traumatología (Infantil - Adultos)': { first: 'Gonzalo', last: 'Benítez', room: 'Consultorio 4 - Traumatología', days: [1, 3, 5] },
      'Flebología': { first: 'Analía', last: 'Ferreyra', room: 'Consultorio 4 - Flebología', days: [3] },
      'Neurología Adultos': { first: 'Roberto', last: 'Carrizo', room: 'Consultorio 8 - Neurología', days: [3] },
      'Otoemisiones (Bebés) y Audiometrías': { first: 'Florencia', last: 'Beltrán', room: 'Servicio de Fonoaudiología', days: [3] },
      'Ecocardiograma (Infantil - Adultos)': { first: 'Marcelo', last: 'Domínguez', room: 'Sala de Ecocardiografía', days: [3, 5] },
      'Ergometrías': { first: 'Pablo', last: 'Villegas', room: 'Sala de Pruebas Ergométricas', days: [3] },
      'Psicología Trámites': { first: 'Mariana', last: 'Costa', room: 'Consultorio de Psicología', days: [4] },
      'Nutrición': { first: 'Camila', last: 'Navarro', room: 'Consultorio 12 - Nutrición', days: [4] },
      'Neumonología Adultos': { first: 'Alberto', last: 'Quintana', room: 'Consultorio 9 - Neumonología', days: [4] },
      'Dermatología': { first: 'Andrea', last: 'Luján', room: 'Consultorio 10 - Dermatología', days: [4] },
      'Urología': { first: 'Daniel', last: 'Fontana', room: 'Consultorio 7 - Urología', days: [4] },
      'Ginecología': { first: 'Mariana', last: 'Sánchez Navarro', room: 'Consultorio 6 - Maternidad', days: [5] },
      'PAP (Papanicolau)': { first: 'Romina', last: 'Godoy', room: 'Consultorio 6 - Maternidad', days: [5] },
      'Obstetricia': { first: 'Mariana', last: 'Sánchez Navarro', room: 'Consultorio 6 - Maternidad', days: [5] },
      'Ecografías': { first: 'Paula', last: 'Echeverría', room: 'Sala de Ecografía General', days: [1, 2, 3, 4, 5] },
      'Mamografías': { first: 'Cecilia', last: 'Aguirre', room: 'Sala de Mamografía Digital', days: [1, 2, 3, 4, 5] },
      'Radiología': { first: 'Ricardo', last: 'Morales', room: 'Servicio de Rayos X', days: [1, 2, 3, 4, 5] },
      'EEG (Electroencefalograma)': { first: 'Matías', last: 'Heredia', room: 'Servicio Social - Sala EEG', days: [1, 2, 3, 4, 5] }
    };

    for (const s of allSpecialties) {
      const hasDoc = (checkDoc.get(s.id) as { c: number }).c > 0;
      if (!hasDoc) {
        const info = sampleNames[s.name] || {
          first: 'Médico/a de Planta',
          last: s.name,
          room: 'Consultorios Externos',
          days: [1, 2, 3, 4, 5]
        };
        const matNum = 40000 + (s.id * 419) % 20000;
        const res = insertOneDoc.run(
          s.id,
          info.first,
          info.last,
          `MP-${matNum}`,
          info.room,
          'Presentarse en Mesa de Entradas 15 minutos antes con DNI y carnet de cobertura si posee. Horario de atención: 7:30 a 12:00 hs.'
        );
        const docId = res.lastInsertRowid;
        for (const d of info.days) {
          insertOneSched.run(docId, d, info.room);
        }
      }
    }
    console.log('[DB] Médicos y agendas asignados para todas las especialidades del volante hospitalario.');
  } catch (err) {
    console.error('Error auto-assigning doctors:', err);
  }

  // Seed sample patient clinical data and past visits if not exists
  try {
    let patient1 = db.prepare("SELECT id, dni FROM patients WHERE dni = '33987654'").get() as any;
    if (!patient1) {
      const pRes = db.prepare(`
        INSERT INTO patients (dni, first_name, last_name, phone, email, insurance_name, insurance_number)
        VALUES ('33987654', 'Roberto Carlos', 'Gómez', '2932-441199', 'roberto.gomez@gmail.com', 'IOMA', '2938472910')
      `).run();
      patient1 = { id: pRes.lastInsertRowid, dni: '33987654' };
    }

    if (patient1) {
      const hasHealthRecord = db.prepare('SELECT id FROM patient_health_records WHERE patient_id = ?').get(patient1.id);
      if (!hasHealthRecord) {
        db.prepare(`
          INSERT INTO patient_health_records (
            patient_id, blood_type, allergies, chronic_conditions, current_medication, 
            surgical_history, family_history, emergency_contact_name, emergency_contact_phone, updated_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          patient1.id,
          '0+ (Cero Positivo)',
          'Penicilina G, Amoxicilina (Reacción alérgica dérmica)',
          'Hipertensión arterial esencial (diagnóstico 2019), Hipercolesterolemia leve',
          'Losartán 50 mg/día (en ayunas), Atorvastatina 10 mg/noche',
          'Apendicectomía convencional (2012)',
          'Padre con antecedentes de infarto agudo de miocardio a los 64 años',
          'Marta Elena Gómez (Cónyuge)',
          '2932-441199',
          'Dr. María Elena García'
        );
      }

      // Check if past attended appointments exist for this patient
      const attendedCount = (db.prepare("SELECT COUNT(*) as c FROM appointments WHERE patient_id = ? AND status = 'attended'").get(patient1.id) as any).c;
      if (attendedCount === 0) {
        // 1. Past attended appointment 1
        const appt1Res = db.prepare(`
          INSERT INTO appointments (
            ticket_code, turn_number, doctor_id, patient_id, appointment_date, time_slot, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'attended', '2026-01-14 08:00:00')
        `).run('HEP-20260114-004-G8M1', 4, 1, patient1.id, '2026-01-14', '08:40 hs');

        // Clinical note for appointment 1
        db.prepare(`
          INSERT INTO clinical_notes (
            patient_id, doctor_id, appointment_id, author_name, author_license, specialty_name,
            reason_for_visit, clinical_notes, diagnosis, treatment_plan, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-01-14 09:05:00')
        `).run(
          patient1.id,
          1,
          appt1Res.lastInsertRowid,
          'Dr. María Elena García',
          'MP-48219',
          'Clínica Médica',
          'Control de tensión arterial y renovación de prescripción',
          'Paciente de 41 años, concurre a control programado. Asintomático cardiovascular, refiere buena tolerancia al tratamiento antihipertensivo. Examen físico: TA 128/82 mmHg, FC 74 lpm regular, peso 78 kg. Auscultación cardíaca R1-R2 en 4 focos sin soplos. Murmullo vesicular bilateral conservado.',
          'Hipertensión arterial esencial controlada (CIE-10: I10)',
          'Continuar con Losartán 50mg/día. Medidas higiénico-dietéticas (disminución de sodio en alimentos, caminata 30 min diarios). Solicito lipidograma y glucemia.'
        );

        // 2. Past attended appointment 2 (Cardiology)
        const cardioDoc = db.prepare(`
          SELECT d.id FROM doctors d 
          JOIN specialties s ON d.specialty_id = s.id 
          WHERE s.name LIKE '%Cardio%' LIMIT 1
        `).get() as any;
        const cardioDocId = cardioDoc ? cardioDoc.id : 1;

        const appt2Res = db.prepare(`
          INSERT INTO appointments (
            ticket_code, turn_number, doctor_id, patient_id, appointment_date, time_slot, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'attended', '2025-11-20 09:10:00')
        `).run('HEP-20251120-007-K4L2', 7, cardioDocId, patient1.id, '2025-11-20', '09:20 hs');

        db.prepare(`
          INSERT INTO clinical_notes (
            patient_id, doctor_id, appointment_id, author_name, author_license, specialty_name,
            reason_for_visit, clinical_notes, diagnosis, treatment_plan, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2025-11-20 09:50:00')
        `).run(
          patient1.id,
          cardioDocId,
          appt2Res.lastInsertRowid,
          'Dr. Esteban Fernández Bravo',
          'MP-41298',
          'Cardiología',
          'Evaluación cardiovascular preventiva y aptitud física',
          'Examen cardiovascular completo. ECG de 12 derivaciones en ritmo sinusal, eje eléctrico normal, sin signos de hipertrofia ventricular ni bloqueos de conducción.',
          'Control cardiovascular normal (CIE-10: Z00.0)',
          'Apto para actividad física moderada aeróbica. Mantener peso saludable y control preventivo anual.'
        );

        // 3. One upcoming confirmed appointment for next week
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + 7);
        const nextDateStr = nextDate.toISOString().split('T')[0];

        db.prepare(`
          INSERT INTO appointments (
            ticket_code, turn_number, doctor_id, patient_id, appointment_date, time_slot, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', CURRENT_TIMESTAMP)
        `).run('HEP-2026-F981-P02', 3, 1, patient1.id, nextDateStr, '08:40 hs');

        console.log('[DB] Turnos históricos pasados y futuros inicializados para paciente DNI 33987654.');
      }
    }
  } catch (err) {
    console.error('Error seeding patient clinical data:', err);
  }
}
