import React, { useState } from 'react';
import { 
  Search, X, Calendar, Clock, MapPin, AlertCircle, Trash2, Printer, 
  CheckCircle2, Download, History, FileText, Stethoscope, ChevronRight,
  ShieldCheck, XCircle, ArrowRight
} from 'lucide-react';
import { api } from '../api.ts';
import { Appointment } from '../types.ts';
import { ReceiptView } from './ReceiptView.tsx';
import { downloadReceiptImage } from '../utils/receiptDownload.ts';

interface MyTurnosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTurnoCancelled?: () => void;
  onFinishConsultation?: () => void;
}

export const MyTurnosModal: React.FC<MyTurnosModalProps> = ({ isOpen, onClose, onTurnoCancelled, onFinishConsultation }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchType, setSearchType] = useState<'dni' | 'ticket'>('dni');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Appointment[] | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [expandedNoteId, setExpandedNoteId] = useState<number | null>(null);

  // Cancellation modal state
  const [cancelModalAppt, setCancelModalAppt] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelSuccessMsg, setCancelSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCloseAfterConsultation = () => {
    const hadConsultedResults = Boolean(results && results.length > 0);
    setResults(null);
    setSelectedAppointment(null);
    setSearchTerm('');
    setError(null);
    setCancelSuccessMsg(null);
    onClose();
    if (hadConsultedResults) {
      onFinishConsultation?.();
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) {
      setError('Por favor ingrese un DNI o código de comprobante');
      return;
    }

    setLoading(true);
    setError(null);
    setSelectedAppointment(null);
    setCancelSuccessMsg(null);

    try {
      const cleanTerm = searchTerm.trim().replace(/[.\s-]/g, '');
      const data = await api.lookupAppointments({
        dni: searchType === 'dni' ? cleanTerm : undefined,
        ticket: searchType === 'ticket' ? searchTerm.trim() : undefined
      });
      setResults(data);

      // Auto-select tab: if there are no upcoming but there is history, default to history
      const upcoming = data.filter(a => (a.status === 'confirmed' || a.status === 'waiting') && a.appointment_date >= todayStr);
      const past = data.filter(a => a.status === 'attended' || a.status === 'absent' || a.status === 'cancelled' || a.appointment_date < todayStr);

      if (upcoming.length === 0 && past.length > 0) {
        setActiveTab('history');
      } else {
        setActiveTab('upcoming');
      }
    } catch (err: any) {
      setResults([]);
      setError(err.message || 'No se encontraron turnos con los datos ingresados.');
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteCancel = async () => {
    if (!cancelModalAppt) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await api.cancelAppointment(
        cancelModalAppt.ticket_code,
        cancelModalAppt.dni || '',
        cancelReason || 'Cancelado por el paciente desde el portal'
      );
      setCancelSuccessMsg(res.message);
      setCancelModalAppt(null);
      // Refresh list
      if (results) {
        setResults(results.map(r => r.id === cancelModalAppt.id ? { ...r, status: 'cancelled' } : r));
      }
      if (onTurnoCancelled) onTurnoCancelled();
    } catch (err: any) {
      setError(err.message || 'Error al cancelar turno');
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

  const upcomingAppts = (results || []).filter(
    a => (a.status === 'confirmed' || a.status === 'waiting') && a.appointment_date >= todayStr
  );

  const pastAppts = (results || []).filter(
    a => a.status === 'attended' || a.status === 'absent' || a.status === 'cancelled' || a.appointment_date < todayStr
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 my-auto">
        {/* Header */}
        <div className="bg-[#003B73] text-white p-5 flex items-center justify-between border-b-2 border-[#005CB9]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center border border-white/20">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">Mis Turnos e Historial de Atenciones</h3>
              <p className="text-xs text-sky-200">Hospital Municipal «Dr. Eva Perón» — Punta Alta</p>
            </div>
          </div>
          <button 
            onClick={handleCloseAfterConsultation} 
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* If an appointment is chosen to view voucher */}
          {selectedAppointment ? (
            <div>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="text-xs font-bold text-sky-700 hover:text-sky-900 mb-4 inline-flex items-center gap-1.5 bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-200 transition"
              >
                &larr; Volver al listado de turnos e historial
              </button>
              <ReceiptView
                appointment={selectedAppointment}
                onNewBooking={() => {
                  setSelectedAppointment(null);
                  onClose();
                }}
                onCancelled={() => {
                  setSelectedAppointment(null);
                  if (results) {
                    setResults(results.map(r => r.id === selectedAppointment.id ? { ...r, status: 'cancelled' } : r));
                  }
                  if (onTurnoCancelled) onTurnoCancelled();
                }}
              />
            </div>
          ) : (
            <>
              {/* Search Form */}
              <form onSubmit={handleSearch} className="bg-[#F0F7FF] p-4 rounded-2xl border border-[#D0E2FF]">
                <div className="flex items-center gap-4 mb-3 text-xs font-bold text-slate-700">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="searchType"
                      checked={searchType === 'dni'}
                      onChange={() => setSearchType('dni')}
                      className="text-[#005CB9] focus:ring-[#005CB9]"
                    />
                    Buscar por DNI del Paciente
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="searchType"
                      checked={searchType === 'ticket'}
                      onChange={() => setSearchType('ticket')}
                      className="text-[#005CB9] focus:ring-[#005CB9]"
                    />
                    Buscar por Código de Turno
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder={searchType === 'dni' ? 'Ingrese su número de DNI (sin puntos)... ej: 33987654' : 'Ej. HEP-20260114-004-G8M1'}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#005CB9] focus:outline-none bg-white font-mono"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 bg-[#005CB9] hover:bg-[#004B99] text-white font-bold rounded-xl text-sm transition shadow-sm flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>Consultar</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Tip de prueba: Podés consultar con DNI <strong>33987654</strong> para ver turnos activos y el historial de atenciones previas.
                </p>
              </form>

              {cancelSuccessMsg && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-4 rounded-xl text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{cancelSuccessMsg}</span>
                </div>
              )}

              {error && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 p-4 rounded-xl text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Results Area with Tabs */}
              {results && (
                <div className="space-y-4">
                  {/* Patient Info Header if found */}
                  {results.length > 0 && results[0].patient_first && (
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-extrabold tracking-wider">Historial del Paciente:</span>
                        <strong className="text-slate-900 text-sm">{results[0].patient_last}, {results[0].patient_first}</strong>
                        <span className="text-slate-600 ml-2 font-mono">(DNI: {results[0].dni})</span>
                      </div>
                      <span className="bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full font-bold text-[11px]">
                        {results.length} {results.length === 1 ? 'registro encontrado' : 'registros en total'}
                      </span>
                    </div>
                  )}

                  {/* Tabs: Próximos vs Historial */}
                  <div className="flex border-b border-slate-200 gap-2">
                    <button
                      onClick={() => setActiveTab('upcoming')}
                      className={`pb-3 px-4 text-xs font-bold transition flex items-center gap-2 border-b-2 cursor-pointer ${
                        activeTab === 'upcoming'
                          ? 'border-[#005CB9] text-[#005CB9]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Próximos Turnos</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                        activeTab === 'upcoming' ? 'bg-[#005CB9] text-white' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {upcomingAppts.length}
                      </span>
                    </button>

                    <button
                      onClick={() => setActiveTab('history')}
                      className={`pb-3 px-4 text-xs font-bold transition flex items-center gap-2 border-b-2 cursor-pointer ${
                        activeTab === 'history'
                          ? 'border-[#005CB9] text-[#005CB9]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <History className="w-4 h-4" />
                      <span>Historial de Atenciones</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                        activeTab === 'history' ? 'bg-[#005CB9] text-white' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {pastAppts.length}
                      </span>
                    </button>
                  </div>

                  {/* TAB 1: Upcoming Turnos */}
                  {activeTab === 'upcoming' && (
                    <div className="space-y-3">
                      {upcomingAppts.length === 0 ? (
                        <div className="text-center py-8 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-6 space-y-2">
                          <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="font-semibold text-slate-700">No tenés turnos futuros pendientes actualmente.</p>
                          <p className="text-slate-500 text-[11px]">
                            Si necesitás atenderte, podés solicitar un nuevo turno en el portal o consultar tu historial de atenciones previas en la pestaña contigua.
                          </p>
                          {pastAppts.length > 0 && (
                            <button
                              onClick={() => setActiveTab('history')}
                              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 transition"
                            >
                              <span>Ver {pastAppts.length} atenciones anteriores en el historial</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        upcomingAppts.map(appt => (
                          <div
                            key={appt.id}
                            className="p-4 rounded-2xl border-2 border-emerald-300 bg-white shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 transition hover:shadow-md"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-black bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                                  {appt.ticket_code}
                                </span>
                                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Confirmado
                                </span>
                                <span className="text-xs font-bold text-slate-700">
                                  Turno Nº {appt.turn_number}
                                </span>
                              </div>

                              <h5 className="font-black text-sm text-slate-900 capitalize">
                                {formatDateSpanish(appt.appointment_date)} — {appt.time_slot || 'Horario de mañana'}
                              </h5>

                              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="font-medium text-slate-800">
                                  Dr. {appt.doctor_first} {appt.doctor_last}
                                </span>
                                <span className="text-sky-700 font-bold bg-sky-50 px-2 py-0.5 rounded">
                                  {appt.specialty_name}
                                </span>
                                {appt.consultorio && (
                                  <span className="text-slate-500 flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    {appt.consultorio}
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-slate-500">
                                Paciente: {appt.patient_first} {appt.patient_last} • DNI: {appt.dni}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                              <button
                                onClick={() => downloadReceiptImage(appt)}
                                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                                title="Descargar comprobante oficial en imagen PNG"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Descargar PNG</span>
                              </button>

                              <button
                                onClick={() => setSelectedAppointment(appt)}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Ver Comprobante</span>
                              </button>

                              <button
                                onClick={() => setCancelModalAppt(appt)}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancelar</span>
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* TAB 2: Past Appointments History */}
                  {activeTab === 'history' && (
                    <div className="space-y-3">
                      <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-sky-900 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#005CB9] shrink-0" />
                        <span>
                          Historial clínico de atenciones hospitalarias registradas en el Hospital Eva Perón.
                        </span>
                      </div>

                      {pastAppts.length === 0 ? (
                        <div className="text-center py-8 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-6 space-y-1">
                          <History className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="font-semibold text-slate-700">No hay atenciones anteriores registradas para este paciente.</p>
                          <p className="text-slate-500 text-[11px]">
                            Una vez que asistas a tus consultas médicas, aquí figurará el historial completo de atenciones y evoluciones.
                          </p>
                        </div>
                      ) : (
                        pastAppts.map(appt => {
                          const isAttended = appt.status === 'attended';
                          const isAbsent = appt.status === 'absent';
                          const isCancelled = appt.status === 'cancelled';
                          const hasClinicalDetails = Boolean(appt.clinical_diagnosis || appt.clinical_treatment_plan || appt.clinical_reason);
                          const isExpanded = expandedNoteId === appt.id;

                          return (
                            <div
                              key={appt.id}
                              className={`p-4 rounded-2xl border-2 transition-all space-y-3 ${
                                isAttended
                                  ? 'bg-white border-sky-200 hover:border-sky-300 shadow-xs'
                                  : isAbsent
                                  ? 'bg-amber-50/50 border-amber-200'
                                  : 'bg-slate-50 border-slate-200 opacity-80'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                                      {appt.ticket_code}
                                    </span>

                                    {/* Status Badge */}
                                    {isAttended && (
                                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Atendido / Concluido
                                      </span>
                                    )}
                                    {isAbsent && (
                                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 border border-amber-200">
                                        <Clock className="w-3 h-3" />
                                        Ausente / No asistió
                                      </span>
                                    )}
                                    {isCancelled && (
                                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 flex items-center gap-1 border border-rose-200">
                                        <XCircle className="w-3 h-3" />
                                        Cancelado
                                      </span>
                                    )}

                                    <span className="text-xs text-slate-500 font-mono">
                                      Turno Nº {appt.turn_number}
                                    </span>
                                  </div>

                                  <h5 className="font-bold text-sm text-slate-900 capitalize">
                                    {formatDateSpanish(appt.appointment_date)} {appt.time_slot ? `• ${appt.time_slot}` : ''}
                                  </h5>

                                  <p className="text-xs text-slate-700">
                                    <span className="font-semibold">Dr. {appt.doctor_first} {appt.doctor_last}</span> — <span className="text-sky-700 font-bold">{appt.specialty_name}</span>
                                    {appt.consultorio && ` (${appt.consultorio})`}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                                  <button
                                    onClick={() => downloadReceiptImage(appt)}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                    title="Descargar constancia histórica de atención"
                                  >
                                    <Download className="w-3.5 h-3.5 text-slate-600" />
                                    <span>Constancia PNG</span>
                                  </button>

                                  <button
                                    onClick={() => setSelectedAppointment(appt)}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                                    <span>Ver Ficha</span>
                                  </button>
                                </div>
                              </div>

                              {/* Cancellation note if applicable */}
                              {isCancelled && appt.cancellation_reason && (
                                <div className="text-[11px] text-rose-800 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                                  <strong>Motivo de cancelación:</strong> {appt.cancellation_reason}
                                </div>
                              )}

                              {/* Clinical Note / Medical Evolution if available */}
                              {hasClinicalDetails && (
                                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#003B73]">
                                      <Stethoscope className="w-3.5 h-3.5 text-[#005CB9]" />
                                      <span>Resumen de Atención Médica:</span>
                                    </div>
                                    <button
                                      onClick={() => setExpandedNoteId(isExpanded ? null : appt.id)}
                                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 cursor-pointer"
                                    >
                                      {isExpanded ? 'Ocultar detalles' : 'Ver indicaciones completas'}
                                    </button>
                                  </div>

                                  {appt.clinical_reason && (
                                    <p className="text-xs text-slate-700">
                                      <strong className="text-slate-900">Motivo:</strong> {appt.clinical_reason}
                                    </p>
                                  )}

                                  {appt.clinical_diagnosis && (
                                    <p className="text-xs text-slate-800">
                                      <strong className="text-slate-900">Diagnóstico:</strong>{' '}
                                      <span className="bg-sky-50 px-2 py-0.5 rounded text-sky-900 font-semibold border border-sky-100">
                                        {appt.clinical_diagnosis}
                                      </span>
                                    </p>
                                  )}

                                  {isExpanded && appt.clinical_treatment_plan && (
                                    <div className="pt-2 border-t border-slate-200 text-xs text-slate-700 space-y-1">
                                      <strong className="text-slate-900 block flex items-center gap-1">
                                        <FileText className="w-3 h-3 text-[#005CB9]" />
                                        Plan de Tratamiento / Indicaciones:
                                      </strong>
                                      <p className="bg-white p-2.5 rounded-lg border border-slate-200 leading-relaxed text-slate-800">
                                        {appt.clinical_treatment_plan}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {results.length > 0 && (
                    <div className="pt-3 border-t border-slate-200 flex justify-end">
                      <button
                        type="button"
                        onClick={handleCloseAfterConsultation}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition inline-flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Finalizar Consulta y Salir</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Cancellation Sub-modal */}
        {cancelModalAppt && (
          <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-300">
              <h4 className="text-lg font-bold text-slate-900 mb-2">
                ¿Cancelar el turno {cancelModalAppt.ticket_code}?
              </h4>
              <p className="text-xs text-slate-600 mb-4">
                El cupo para el Dr. {cancelModalAppt.doctor_first} {cancelModalAppt.doctor_last} en la fecha {cancelModalAppt.appointment_date} será liberado para otro paciente del hospital.
              </p>

              <div className="mb-4">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Motivo de cancelación (opcional):
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  placeholder="Ej. Problemas de traslado, ya me atendí en guardia..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setCancelModalAppt(null)}
                  disabled={cancelling}
                  className="px-3 py-2 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Regresar
                </button>
                <button
                  onClick={handleExecuteCancel}
                  disabled={cancelling}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow transition cursor-pointer"
                >
                  {cancelling ? 'Procesando...' : 'Sí, Cancelar Turno'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
