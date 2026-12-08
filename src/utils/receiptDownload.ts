import QRCode from 'qrcode';
import { generateStyledHospitalQr } from './qrStyler.ts';

export interface NormalizedAppointment {
  ticketCode: string;
  turnNumber: number;
  totalQuota: number;
  appointmentDate: string;
  appointmentDateFormatted: string;
  timeSlot: string;
  doctorName: string;
  specialtyName: string;
  licenseNumber: string;
  consultorio: string;
  scheduleTime: string;
  instructions: string;
  patientName: string;
  patientDni: string;
  patientPhone: string;
  patientInsurance: string;
}

export function normalizeAppointmentData(appt: any): NormalizedAppointment {
  const ticketCode = appt.ticket_code || 'HEP-TURNO';
  const turnNumber = appt.turn_number || 1;
  const totalQuota = appt.total_quota || 20;

  // Doctor info
  const doctorName =
    appt.doctor?.name ||
    (appt.doctor_first ? `Dr. ${appt.doctor_first} ${appt.doctor_last || ''}`.trim() : 'Especialista Hospital Eva Perón');
  const specialtyName = appt.doctor?.specialty || appt.specialty_name || 'Consulta Médica';
  const licenseNumber = appt.doctor?.license || appt.license_number || 'Mat. Provincial H.E.P.';
  const consultorio = appt.doctor?.consultorio || appt.consultorio || appt.room || 'Consultorios Externos (Calle Uriburu)';
  const scheduleTime =
    appt.doctor?.schedule_time ||
    (appt.start_time ? `${appt.start_time} a ${appt.end_time || '12:00'} hs` : '07:30 a 12:00 hs');
  const instructions =
    appt.doctor?.patient_instructions ||
    appt.patient_instructions ||
    'Presentarse 15 minutos antes con DNI en Mesa de Entradas (Calle Uriburu).';

  // Patient info
  const patientName =
    appt.patient?.name ||
    (appt.patient_first ? `${appt.patient_first} ${appt.patient_last || ''}`.trim() : 'Paciente');
  const patientDni = appt.patient?.dni || appt.dni || 'Sin registrar';
  const patientPhone = appt.patient?.phone || appt.phone || '-';
  const patientInsurance = appt.patient?.insurance || appt.insurance_name || 'Hospital Público';

  // Date
  const rawDate = appt.appointment_date || new Date().toISOString().split('T')[0];
  let appointmentDateFormatted = rawDate;
  if (rawDate && rawDate.includes('-')) {
    const parts = rawDate.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      appointmentDateFormatted = d.toLocaleDateString('es-AR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
  }

  const timeSlot = appt.time_slot || '08:00 hs';

  return {
    ticketCode,
    turnNumber,
    totalQuota,
    appointmentDate: rawDate,
    appointmentDateFormatted,
    timeSlot,
    doctorName,
    specialtyName,
    licenseNumber,
    consultorio,
    scheduleTime,
    instructions,
    patientName,
    patientDni,
    patientPhone,
    patientInsurance
  };
}

/**
 * Generates an official high-resolution PNG receipt card using HTML5 Canvas.
 * Downloads directly to user's device without relying on window.print().
 */
export async function downloadReceiptImage(appointmentData: any): Promise<boolean> {
  try {
    const data = normalizeAppointmentData(appointmentData);

    // Generate Styled Hospital Eva Perón QR Code data URL with center medical cross
    const verifyUrl = `${window.location.origin}?lookup=${encodeURIComponent(data.ticketCode)}`;
    const qrDataUrl = await generateStyledHospitalQr(verifyUrl, {
      theme: 'hospital_navy',
      moduleStyle: 'rounded',
      centerBadge: 'hospital_cross',
      width: 280
    });

    const qrImg = new Image();
    await new Promise<void>((resolve, reject) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = reject;
      qrImg.src = qrDataUrl;
    });

    // Setup high-res canvas (retina scale 900x1280)
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo inicializar el lienzo para descargar el comprobante.');

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top Brand Header (Hospital Navy Blue)
    const headerGrad = ctx.createLinearGradient(0, 0, 900, 180);
    headerGrad.addColorStop(0, '#0a2540');
    headerGrad.addColorStop(1, '#0052cc');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, 900, 190);

    // Cyan accent line
    ctx.fillStyle = '#00c389';
    ctx.fillRect(0, 186, 900, 4);

    // Red Cross icon in rounded white square
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 40, 35, 60, 60, 12);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    // Cross vertical
    roundRect(ctx, 64, 45, 12, 40, 3);
    ctx.fill();
    // Cross horizontal
    roundRect(ctx, 50, 59, 40, 12, 3);
    ctx.fill();

    // Institutional text
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('MUNICIPALIDAD DE CORONEL ROSALES · SECRETARÍA DE SALUD', 120, 55);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('HOSPITAL MUNICIPAL «DR. EVA PERÓN»', 120, 85);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Comprobante Oficial de Turno Médico Programado', 120, 110);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Calle Uriburu s/n, Punta Alta · Tel: (02932) 421222 · Mesa de Entradas', 120, 132);

    // Green Highlight Box: Turn Number & Code
    ctx.fillStyle = '#ecfdf5';
    roundRect(ctx, 40, 215, 820, 125, 16);
    ctx.fill();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('ORDEN DE ATENCIÓN EN CONSULTORIO', 65, 248);

    ctx.fillStyle = '#064e3b';
    ctx.font = '900 46px "Courier New", monospace';
    const turnFormatted = `TURNO Nº T-${String(data.turnNumber).padStart(3, '0')}`;
    ctx.fillText(turnFormatted, 65, 300);

    ctx.fillStyle = '#047857';
    ctx.font = 'bold 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`(Cupo ${data.turnNumber} de ${data.totalQuota} diarios)`, 480, 275);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(`CÓDIGO ÚNICO: ${data.ticketCode}`, 480, 305);

    // Section 1: Appointment Details (Date, time, location)
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 40, 360, 820, 180, 16);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Section 1 title
    ctx.fillStyle = '#0052cc';
    ctx.font = '900 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('FECHA Y HORARIO DE ATENCIÓN MÉDICA', 65, 395);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px "Segoe UI", Roboto, sans-serif';
    const capDate = data.appointmentDateFormatted.charAt(0).toUpperCase() + data.appointmentDateFormatted.slice(1);
    ctx.fillText(capDate, 65, 435);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Horario asignado: ${data.timeSlot}`, 65, 470);
    ctx.font = '14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Franja de atención médica: ${data.scheduleTime}`, 65, 495);

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Lugar: ${data.consultorio}`, 65, 520);

    // Section 2: Specialist Info
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 40, 560, 820, 140, 16);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0052cc';
    ctx.font = '900 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PROFESIONAL Y ESPECIALIDAD ASIGNADA', 65, 595);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(data.doctorName, 65, 630);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 16px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Especialidad: ${data.specialtyName}`, 65, 660);
    ctx.font = '14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Matrícula profesional: ${data.licenseNumber}`, 65, 683);

    // Section 3: Patient Info
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 40, 720, 820, 140, 16);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0052cc';
    ctx.font = '900 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DATOS DEL PACIENTE TITULAR', 65, 755);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 20px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(data.patientName, 65, 790);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`DNI: ${data.patientDni}   ·   Teléfono: ${data.patientPhone}`, 65, 820);
    ctx.font = '14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Cobertura asistencial: ${data.patientInsurance}`, 65, 843);

    // Section 4: QR Code & Instructions
    ctx.fillStyle = '#f1f5f9';
    roundRect(ctx, 40, 880, 820, 270, 16);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw QR Code
    ctx.drawImage(qrImg, 65, 905, 210, 210);

    // QR instructions
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 16px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CÓDIGO QR DE VALIDACIÓN EN MESA DE ENTRADAS', 300, 930);

    ctx.fillStyle = '#334155';
    ctx.font = '14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('• Presente este código digital o impreso al ingresar por Calle Uriburu.', 300, 965);
    ctx.fillText('• Concurra con 15 minutos de anticipación con DNI original.', 300, 995);
    ctx.fillText('• Si posee obra social o prepaga, lleve el carnet correspondiente.', 300, 1025);
    ctx.fillText('• Para anular este turno, ingrese a la app con su DNI o código.', 300, 1055);

    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.fillText(`Verificación en línea: ${data.ticketCode}`, 300, 1095);

    // Footer
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 1180, 900, 100);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 12px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('HOSPITAL MUNICIPAL «DR. EVA PERÓN» · PUNTA ALTA · MUNICIPALIDAD DE CORONEL ROSALES', 45, 1215);

    const emissionText = `Emisión: ${new Date().toLocaleDateString('es-AR')} a las ${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })} hs · Validez oficial`;
    ctx.font = '11px "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(emissionText, 45, 1240);

    // Download trigger via Blob / DataURL
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const downloadLink = document.createElement('a');
    const safeName = `Comprobante-Turno-${data.ticketCode}-Hospital-Eva-Peron.png`;
    downloadLink.download = safeName;
    downloadLink.href = dataUrl;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    return true;
  } catch (err) {
    console.error('Error generating receipt image:', err);
    return false;
  }
}

/**
 * Generates and downloads a self-contained, print-ready HTML voucher
 * with embedded QR code that works on desktop, Android, and iOS.
 */
export async function downloadReceiptHtml(appointmentData: any): Promise<boolean> {
  try {
    const data = normalizeAppointmentData(appointmentData);
    const verifyUrl = `${window.location.origin}?lookup=${encodeURIComponent(data.ticketCode)}`;
    const qrDataUrl = await generateStyledHospitalQr(verifyUrl, {
      theme: 'hospital_navy',
      moduleStyle: 'rounded',
      centerBadge: 'hospital_cross',
      width: 220
    });

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Comprobante de Turno - ${data.ticketCode} - Hospital Eva Perón</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    @page { margin: 1cm; size: A4; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 20px; }
    .card { max-width: 680px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 2px solid #0052cc; box-shadow: 0 4px 12px rgba(0,0,0,0.08); overflow: hidden; }
    .header { background: #0052cc; color: #ffffff; padding: 24px; text-align: left; }
    .header h1 { margin: 4px 0 2px; font-size: 20px; font-weight: 800; }
    .header .sub { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #93c5fd; }
    .header .loc { font-size: 12px; color: #e2e8f0; margin-top: 4px; }
    .badge-box { background: #ecfdf5; border: 2px solid #10b981; border-radius: 12px; padding: 16px; margin: 20px 24px; text-align: center; }
    .badge-box .title { font-size: 11px; font-weight: bold; color: #065f46; text-transform: uppercase; letter-spacing: 0.5px; }
    .badge-box .turn { font-size: 32px; font-weight: 900; color: #064e3b; font-family: monospace; margin: 4px 0; }
    .badge-box .code { font-size: 13px; font-weight: bold; color: #0f172a; font-family: monospace; }
    .section { padding: 0 24px 16px; }
    .item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; margin-bottom: 12px; }
    .item .label { font-size: 11px; font-weight: bold; color: #0052cc; text-transform: uppercase; }
    .item .val { font-size: 15px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    .item .desc { font-size: 12px; color: #475569; margin-top: 2px; }
    .qr-section { display: flex; align-items: center; gap: 20px; background: #f1f5f9; border-radius: 12px; padding: 16px; margin: 0 24px 20px; border: 1px solid #cbd5e1; }
    .qr-section img { width: 140px; height: 140px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; padding: 4px; }
    .qr-text { font-size: 12px; line-height: 1.5; color: #334155; }
    .qr-text strong { color: #0f172a; }
    .footer { background: #f1f5f9; padding: 14px 24px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; }
    .btn-print { display: block; width: fit-content; margin: 20px auto 0; padding: 12px 28px; background: #0052cc; color: #fff; font-weight: bold; border-radius: 10px; text-decoration: none; border: none; cursor: pointer; }
    @media print {
      body { background: #fff; padding: 0; }
      .card { border: 1px solid #000; box-shadow: none; border-radius: 0; }
      .btn-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="sub">Municipalidad de Coronel Rosales · Secretaría de Salud</div>
      <h1>Hospital Municipal de Agudos «Dr. Eva Perón»</h1>
      <div class="loc">Calle Uriburu s/n, Punta Alta · Tel: (02932) 421222 · Mesa de Entradas</div>
    </div>

    <div class="badge-box">
      <div class="title">Orden de Atención Asignada</div>
      <div class="turn">TURNO Nº T-${String(data.turnNumber).padStart(3, '0')}</div>
      <div class="code">Código de Turno: ${data.ticketCode}</div>
    </div>

    <div class="section">
      <div class="item">
        <div class="label">Fecha y Horario de Consulta</div>
        <div class="val">${data.appointmentDateFormatted}</div>
        <div class="desc">Horario: <strong>${data.timeSlot}</strong> · Franja médica: ${data.scheduleTime}</div>
        <div class="desc">Lugar: <strong>${data.consultorio}</strong></div>
      </div>

      <div class="item">
        <div class="label">Especialidad y Profesional</div>
        <div class="val">${data.doctorName}</div>
        <div class="desc">Especialidad: <strong>${data.specialtyName}</strong> · Matrícula: ${data.licenseNumber}</div>
      </div>

      <div class="item">
        <div class="label">Datos del Paciente</div>
        <div class="val">${data.patientName}</div>
        <div class="desc">DNI: <strong>${data.patientDni}</strong> · Teléfono: ${data.patientPhone}</div>
        <div class="desc">Obra Social / Cobertura: ${data.patientInsurance}</div>
      </div>
    </div>

    <div class="qr-section">
      <img src="${qrDataUrl}" alt="Código QR del Turno" />
      <div class="qr-text">
        <strong>Presentación en Mesa de Entradas:</strong><br>
        • Presente este código QR en su celular o impreso al ingresar por Calle Uriburu.<br>
        • Concurra 15 minutos antes con su DNI.<br>
        • Válido como comprobante institucional de turno médico.
      </div>
    </div>

    <div class="footer">
      Hospital Municipal Dr. Eva Perón · Punta Alta · Coronel Rosales<br>
      Emisión: ${new Date().toLocaleDateString('es-AR')} ${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })} hs
    </div>
  </div>

  <button class="btn-print" onclick="window.print()">Imprimir / Guardar como PDF</button>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Comprobante-Turno-${data.ticketCode}-Hospital-Eva-Peron.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch (err) {
    console.error('Error generating HTML voucher:', err);
    return false;
  }
}

/**
 * Returns a pre-filled WhatsApp share link with all appointment details.
 */
export function getWhatsAppShareUrl(appointmentData: any): string {
  const data = normalizeAppointmentData(appointmentData);
  const text =
    `*COMPROBANTE DE TURNO - HOSPITAL EVA PERÓN*\n` +
    `*Punta Alta (Calle Uriburu)*\n\n` +
    `📌 *Turno:* Nº T-${String(data.turnNumber).padStart(3, '0')}\n` +
    `🔑 *Código:* ${data.ticketCode}\n` +
    `📅 *Fecha:* ${data.appointmentDateFormatted}\n` +
    `⏰ *Horario:* ${data.timeSlot}\n` +
    `👨‍⚕️ *Especialista:* ${data.doctorName}\n` +
    `🩺 *Especialidad:* ${data.specialtyName}\n` +
    `🏥 *Lugar:* ${data.consultorio}\n` +
    `👤 *Paciente:* ${data.patientName} (DNI ${data.patientDni})\n\n` +
    `_Presentarse 15 minutos antes en Mesa de Entradas con DNI original._`;

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Copies a formatted text summary of the appointment to the clipboard.
 */
export async function copyAppointmentSummary(appointmentData: any): Promise<boolean> {
  try {
    const data = normalizeAppointmentData(appointmentData);
    const text =
      `COMPROBANTE DE TURNO - HOSPITAL MUNICIPAL DR. EVA PERÓN\n` +
      `Turno Nº: T-${String(data.turnNumber).padStart(3, '0')}\n` +
      `Código: ${data.ticketCode}\n` +
      `Fecha: ${data.appointmentDateFormatted}\n` +
      `Horario: ${data.timeSlot}\n` +
      `Médico: ${data.doctorName}\n` +
      `Especialidad: ${data.specialtyName}\n` +
      `Lugar: ${data.consultorio}\n` +
      `Paciente: ${data.patientName} (DNI ${data.patientDni})\n` +
      `Calle Uriburu s/n, Punta Alta. Presentarse 15 min antes con DNI.`;
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Error copying appointment summary:', err);
    return false;
  }
}

// Canvas utility for rounded rectangles
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
