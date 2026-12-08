import React, { useEffect, useState } from 'react';
import { CheckCircle2, Printer, Calendar, Clock, MapPin, User, FileText, AlertTriangle, ArrowLeft, Copy, Check, Download, Share2, FileDown, LogOut } from 'lucide-react';
import { api } from '../api.ts';
import { downloadReceiptImage, downloadReceiptHtml, getWhatsAppShareUrl, copyAppointmentSummary } from '../utils/receiptDownload.ts';
import { generateStyledHospitalQr } from '../utils/qrStyler.ts';

interface ReceiptViewProps {
  appointment: any;
  onNewBooking: () => void;
  onCancelled?: () => void;
  onFinishVisit?: () => void;
}

export const ReceiptView: React.FC<ReceiptViewProps> = ({
  appointment,
  onNewBooking,
  onCancelled,
  onFinishVisit
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [downloadImageSuccess, setDownloadImageSuccess] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelSuccessMessage, setCancelSuccessMessage] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const ticketCode = appointment.ticket_code;
  const turnNumber = appointment.turn_number;
  const totalQuota = appointment.total_quota || 20;

  useEffect(() => {
    if (ticketCode) {
      const verifyUrl = `${window.location.origin}?lookup=${ticketCode}`;
      generateStyledHospitalQr(verifyUrl, {
        theme: 'hospital_navy',
        moduleStyle: 'rounded',
        centerBadge: 'hospital_cross',
        width: 320
      })
        .then(res => setQrUrl(res))
        .catch(() => {
          api.getQrCode(verifyUrl).then(res => setQrUrl(res.qr)).catch(console.error);
        });
    }
  }, [ticketCode]);

  const handleCopyCode = async () => {
    await copyAppointmentSummary(appointment);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadPng = async () => {
    setDownloadingImage(true);
    try {
      const ok = await downloadReceiptImage(appointment);
      if (ok) {
        setDownloadImageSuccess(true);
        setTimeout(() => setDownloadImageSuccess(false), 3000);
      }
    } finally {
      setDownloadingImage(false);
    }
  };

  const handleDownloadDoc = async () => {
    setDownloadingHtml(true);
    try {
      await downloadReceiptHtml(appointment);
    } finally {
      setDownloadingHtml(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      handleDownloadDoc();
    }
  };

  const handleConfirmCancel = async () => {
    const dni = appointment.patient?.dni || appointment.dni;
    if (!dni) {
      setCancelError('No se pudo verificar el DNI para la anulación.');
      return;
    }
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await api.cancelAppointment(ticketCode, dni, cancelReason || 'Cancelado por el paciente desde el comprobante');
      setCancelSuccessMessage(res.message);
      setIsCancelModalOpen(false);
      if (onCancelled) onCancelled();
    } catch (err: any) {
      setCancelError(err.message || 'Error al cancelar turno');
    } finally {
      setCancelling(false);
    }
  };

  const formatDateSpanish = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-AR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (cancelSuccessMessage) {
    return (
      <div className="max-w-2xl mx-auto my-8 bg-white p-8 rounded-2xl border border-slate-200 text-center shadow-xs">
        <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-700 border border-amber-200">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Turno Cancelado Exitosamente</h2>
        <p className="text-slate-600 text-xs sm:text-sm mb-6 leading-relaxed">{cancelSuccessMessage}</p>
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left text-xs text-slate-600 mb-6">
          <span className="font-bold text-slate-900 block mb-0.5">Identificador de Turno: {ticketCode}</span>
          <p>El cupo ha sido reintegrado a la agenda del profesional para que otro paciente pueda disponer de la consulta médica.</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onNewBooking}
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition cursor-pointer"
          >
            Solicitar un nuevo turno
          </button>
          {onFinishVisit && (
            <button
              onClick={onFinishVisit}
              className="px-6 py-2.5 bg-sky-700 hover:bg-sky-600 text-white font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Finalizar y Salir</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const doctorName = appointment.doctor?.name || `Dr. ${appointment.doctor_first || ''} ${appointment.doctor_last || ''}`;
  const specialtyName = appointment.doctor?.specialty || appointment.specialty_name || '';
  const licenseNumber = appointment.doctor?.license || appointment.license_number || '';
  const consultorio = appointment.doctor?.consultorio || appointment.consultorio || 'Consultorios Externos';
  const scheduleTime = appointment.doctor?.schedule_time || `${appointment.start_time || '08:00'} a ${appointment.end_time || '12:00'} hs`;
  const instructions = appointment.doctor?.patient_instructions || appointment.patient_instructions || 'Presentarse 15 minutos antes con DNI y carnet de obra social si posee.';
  const patientName = appointment.patient?.name || `${appointment.patient_first || ''} ${appointment.patient_last || ''}`;
  const patientDni = appointment.patient?.dni || appointment.dni || '';
  const patientPhone = appointment.patient?.phone || appointment.phone || '';
  const patientInsurance = appointment.patient?.insurance || appointment.insurance_name || 'Hospital Público';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Action Banner (No print) */}
      <div className="no-print bg-slate-900 text-white rounded-2xl p-6 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm border border-slate-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block mb-0.5">
            Turno Registrado en Base Hospitalaria
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Comprobante de Consulta Médica
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Conserve este comprobante en su dispositivo o imprímalo para presentar en Mesa de Entradas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Download Image (PNG) */}
          <button
            onClick={handleDownloadPng}
            disabled={downloadingImage}
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5 active:scale-95"
            title="Descargar imagen en alta resolución lista para guardar o enviar"
          >
            {downloadingImage ? (
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : downloadImageSuccess ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{downloadingImage ? 'Generando...' : downloadImageSuccess ? '¡Descargado!' : 'Descargar Imagen (PNG)'}</span>
          </button>

          {/* Download HTML/PDF Document */}
          <button
            onClick={handleDownloadDoc}
            disabled={downloadingHtml}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5"
            title="Descargar documento oficial para imprimir o guardar como PDF"
          >
            <FileDown className="w-3.5 h-3.5 text-emerald-400" />
            <span>Documento (PDF/HTML)</span>
          </button>

          {/* WhatsApp Share */}
          <a
            href={getWhatsAppShareUrl(appointment)}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5"
            title="Compartir comprobante por WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>

          {/* Copy Summary */}
          <button
            onClick={handleCopyCode}
            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
            title="Copiar datos del turno al portapapeles"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>

          {/* Print */}
          <button
            onClick={handlePrint}
            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5"
            title="Imprimir directamente desde el navegador"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Return & Finish bar */}
      <div className="no-print mb-4 flex flex-wrap justify-between items-center gap-3">
        <button
          onClick={onNewBooking}
          className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Solicitar otro turno</span>
        </button>

        {onFinishVisit && (
          <button
            onClick={onFinishVisit}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Finalizar Gestión y Salir</span>
          </button>
        )}
      </div>

      {/* OFFICIAL PRINTABLE VOUCHER / COMPROBANTE OFICIAL */}
      <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden print:border-black print:rounded-none print:shadow-none">
        {/* Institutional Header */}
        <div className="bg-slate-900 text-white p-6 border-b-2 border-emerald-600 print:bg-white print:text-black print:border-b-2 print:border-black">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <span className="text-xs uppercase font-bold tracking-wider text-slate-400 print:text-slate-600 block">
                Municipalidad de Coronel Rosales · Secretaría de Salud
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white print:text-black mt-0.5">
                Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;
              </h1>
              <span className="text-xs text-slate-300 print:text-slate-600 block mt-0.5">
                Comprobante Oficial de Turno Asistencial Programado
              </span>
            </div>

            {/* Turn Number Block (Monospace tabular) */}
            <div className="border border-slate-700 bg-slate-800 print:border-black print:bg-white rounded-xl px-5 py-2.5 text-center shrink-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 print:text-black">
                Orden de Atención
              </span>
              <span className="block text-2xl font-black text-white print:text-black font-mono tabular-nums">
                TURNO Nº {turnNumber}
              </span>
              <span className="block text-[10px] text-slate-400 print:text-slate-600 font-mono">
                (Cupo {turnNumber} de {totalQuota} diarios)
              </span>
            </div>
          </div>
        </div>

        {/* Verification Strip */}
        <div className="bg-slate-50 px-6 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 print:bg-white print:border-black">
          <div>
            <span className="font-semibold text-slate-500">Código Único: </span>
            <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 print:border-black">
              {ticketCode}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span>Estado: <strong className="text-emerald-700 print:text-black uppercase">Confirmado en Sistema</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Emisión: <span className="font-mono">{new Date().toLocaleDateString('es-AR')}</span></span>
          </div>
        </div>

        {/* Ticket Body Grid */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            {/* Consultation Schedule */}
            <div className="bg-slate-50 border border-slate-200 print:border-black print:bg-white rounded-xl p-4">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-slate-700 shrink-0 mt-0.5 print:hidden" />
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
                    Fecha y Horario de Consulta
                  </span>
                  <p className="text-base sm:text-lg font-bold text-slate-900 capitalize">
                    {formatDateSpanish(appointment.appointment_date)}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 mt-1 font-medium">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400 print:hidden" />
                      Franja: {scheduleTime}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 print:hidden" />
                      Lugar: {consultorio}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Specialist Information */}
            <div className="border border-slate-200 print:border-black rounded-xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
                Profesional y Servicio Asistencial
              </span>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {doctorName}
              </p>
              <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap gap-3">
                <span>Especialidad: <strong>{specialtyName}</strong></span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>Matrícula Profesional: <strong className="font-mono">{licenseNumber}</strong></span>
              </div>
            </div>

            {/* Patient Information */}
            <div className="border border-slate-200 print:border-black rounded-xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
                Filiación del Paciente
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Nombre y Apellido:</span>
                  <span className="font-bold text-slate-900">{patientName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">DNI:</span>
                  <span className="font-bold text-slate-900 font-mono">{patientDni}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Teléfono de Contacto:</span>
                  <span className="font-medium text-slate-800">{patientPhone}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Cobertura Médica:</span>
                  <span className="font-medium text-slate-800">{patientInsurance}</span>
                </div>
              </div>
            </div>

            {/* Patient Instructions */}
            <div className="bg-slate-50 border border-slate-200 print:border-black print:bg-white rounded-xl p-4 text-xs text-slate-700">
              <span className="font-bold text-slate-900 block mb-1">
                Instrucciones Médicas Preparatorias:
              </span>
              <p className="leading-relaxed text-slate-700">{instructions}</p>
              <p className="mt-2 text-[11px] text-slate-500">
                * Concurrir a Mesa de Entradas con 15 minutos de anticipación acreditando DNI y carnet de cobertura física o digital.
              </p>
            </div>
          </div>

          {/* Verification QR and Official Seal Area */}
          <div className="flex flex-col items-center justify-between bg-slate-50 print:bg-white border border-slate-200 print:border-black rounded-xl p-5 text-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">
                Validación Digital
              </span>
              {qrUrl ? (
                <div className="bg-white p-2.5 rounded-xl border border-slate-200 print:border-black inline-block shadow-xs">
                  <img src={qrUrl} alt="QR Comprobante" className="w-32 h-32 mx-auto" />
                </div>
              ) : (
                <div className="w-32 h-32 bg-slate-200 animate-pulse rounded-xl mx-auto"></div>
              )}
              <span className="text-[11px] text-slate-500 block mt-2">
                Escaneo directo para verificación en admisión hospitalaria.
              </span>
            </div>

            {/* Printed Institutional Seal Field */}
            <div className="w-full pt-4 border-t border-slate-200 print:border-black mt-4 text-[10px] text-slate-500 space-y-1">
              <p className="font-bold text-slate-700 uppercase">Hospital Eva Perón · Calle Uriburu 650, Punta Alta</p>
              <p>Mesa de Entradas: (02932) 421222 · Guardia 24 hs: Línea 107</p>
              <div className="hidden print:block pt-8 border-t border-dashed border-slate-400 mt-6">
                <span>Firma y Sello de Admisión / Triage</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions for the patient (no print) */}
        <div className="no-print bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            ¿No podrá asistir a la consulta? Cancele anticipadamente para liberar el cupo.
          </span>
          <button
            onClick={() => setIsCancelModalOpen(true)}
            className="text-rose-700 hover:text-rose-900 font-bold hover:underline"
          >
            Cancelar este turno
          </button>
        </div>
      </div>

      {/* Cancellation Modal */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              ¿Desea cancelar este turno médico?
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Al confirmar, el cupo quedará inmediatamente disponible en la agenda del especialista para otro paciente del hospital.
            </p>

            {cancelError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 p-2.5 rounded-lg text-xs mb-3">
                {cancelError}
              </div>
            )}

            <div className="mb-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Motivo de cancelación (opcional):
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Ej. Imposibilidad horaria, superposición de turnos..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                disabled={cancelling}
                className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold"
              >
                Regresar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs transition"
              >
                {cancelling ? 'Cancelando...' : 'Confirmar Cancelación'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
