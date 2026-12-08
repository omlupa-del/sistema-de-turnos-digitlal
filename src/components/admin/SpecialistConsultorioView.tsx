import React, { useState, useEffect, useRef } from 'react';
import { 
  Stethoscope, Calendar, Clock, Printer, UserCheck, AlertTriangle, 
  Search, RefreshCw, CheckCircle2, XCircle, FileText, Download, ShieldCheck, 
  Building2, Users, ChevronRight, Phone, Bell, Volume2, MessageSquare,
  Activity, VolumeX, Radio, Sparkles, Camera
} from 'lucide-react';
import { api } from '../../api.ts';
import { Doctor, Specialty, Appointment, AdminUser } from '../../types.ts';
import { PatientMedicalRecordModal } from './PatientMedicalRecordModal.tsx';
import { DniScannerModal } from '../DniScannerModal.tsx';
import { formatDniDisplay } from '../../utils/dniParser.ts';

interface SpecialistConsultorioViewProps {
  currentUser: AdminUser;
  specialties: Specialty[];
  doctors: Doctor[];
  onNotice: (msg: string, type?: 'success' | 'error') => void;
}

export const SpecialistConsultorioView: React.FC<SpecialistConsultorioViewProps> = ({
  currentUser,
  specialties,
  doctors,
  onNotice
}) => {
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  const [rosterAppointments, setRosterAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchDni, setSearchDni] = useState('');

  // Real-Time live synchronization states
  const [isRealtimeActive, setIsRealtimeActive] = useState<boolean>(true);
  const [soundAlertEnabled, setSoundAlertEnabled] = useState<boolean>(true);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [newPatientAlert, setNewPatientAlert] = useState<string | null>(null);
  const previousWaitingIdsRef = useRef<Set<number>>(new Set());

  // Medical Record Modal state
  const [selectedApptForRecord, setSelectedApptForRecord] = useState<Appointment | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);

  // Auto-select first specialty and first doctor
  useEffect(() => {
    if (specialties.length > 0 && !selectedSpecialtyId) {
      setSelectedSpecialtyId(String(specialties[0].id));
    }
  }, [specialties]);

  const filteredDoctors = doctors.filter(d => 
    !selectedSpecialtyId || String(d.specialty_id) === String(selectedSpecialtyId)
  );

  useEffect(() => {
    if (filteredDoctors.length > 0) {
      if (!selectedDoctorId || !filteredDoctors.some(d => String(d.id) === String(selectedDoctorId))) {
        setSelectedDoctorId(String(filteredDoctors[0].id));
      }
    } else {
      setSelectedDoctorId('');
    }
  }, [selectedSpecialtyId, doctors]);

  const activeDoctor = doctors.find(d => String(d.id) === String(selectedDoctorId));

  const loadRoster = async (isBackground = false) => {
    if (!selectedDoctorId) {
      setRosterAppointments([]);
      return;
    }
    if (!isBackground) setLoading(true);
    try {
      const list = await api.getAdminAppointments({
        date: selectedDate,
        doctor_id: selectedDoctorId
      });
      // Sort strictly by turn_number ascending
      list.sort((a, b) => a.turn_number - b.turn_number);

      // Check if any patient just arrived to the waiting room ('waiting')
      const currentWaiting = list.filter(a => a.status === 'waiting');
      if (isBackground && previousWaitingIdsRef.current.size > 0) {
        const newlyArrived = currentWaiting.find(a => !previousWaitingIdsRef.current.has(a.id));
        if (newlyArrived) {
          if (soundAlertEnabled) {
            playHospitalChime();
          }
          setNewPatientAlert(`🟢 ¡Paciente en Sala! ${newlyArrived.patient_last}, ${newlyArrived.patient_first} (Turno #${newlyArrived.turn_number})`);
          setTimeout(() => setNewPatientAlert(null), 5000);
        }
      }

      previousWaitingIdsRef.current = new Set(currentWaiting.map(a => a.id));
      setRosterAppointments(list);
      setLastSyncTime(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err: any) {
      if (!isBackground) {
        onNotice('Error al cargar la planilla de consultorio: ' + err.message, 'error');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDoctorId && selectedDate) {
      loadRoster(false);
    }
  }, [selectedDoctorId, selectedDate]);

  // Real-Time Polling Engine: syncs every 3.5 seconds automatically
  useEffect(() => {
    if (!isRealtimeActive || !selectedDoctorId || !selectedDate) return;

    const intervalId = setInterval(() => {
      loadRoster(true);
    }, 3500);

    return () => clearInterval(intervalId);
  }, [isRealtimeActive, selectedDoctorId, selectedDate, soundAlertEnabled]);

  const handleUpdateStatus = async (apptId: number, status: 'waiting' | 'attended' | 'absent' | 'confirmed') => {
    try {
      await api.updateAppointmentStatus(apptId, status);
      const label = status === 'waiting' 
        ? 'Paciente recepcionado en Sala de Espera' 
        : status === 'attended' 
        ? 'Consulta marcada como ATENDIDA' 
        : status === 'absent' 
        ? 'Paciente marcado como AUSENTE' 
        : 'Estado restablecido';
      onNotice(label);
      loadRoster();
    } catch (err: any) {
      onNotice(err.message || 'Error al actualizar estado', 'error');
    }
  };

  const [isReceptionScannerOpen, setIsReceptionScannerOpen] = useState(false);

  const handleQuickDniCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchDni.replace(/[.\s-]/g, '').trim();
    if (!clean) return;

    const match = rosterAppointments.find(a => a.dni && a.dni.replace(/[.\s-]/g, '').trim() === clean);
    if (match) {
      handleUpdateStatus(match.id, 'waiting');
      setSearchDni('');
      onNotice(`¡Paciente ${match.patient_last}, ${match.patient_first} (Turno #${match.turn_number}) recepcionado en sala!`);
    } else {
      onNotice(`No se encontró turno para el DNI ${clean} en la agenda de hoy de este profesional`, 'error');
    }
  };

  const handleDniDetectedInReception = (data: { dni: string; firstName: string; lastName: string }) => {
    const clean = data.dni.replace(/[.\s-]/g, '').trim();
    setSearchDni(clean);
    const match = rosterAppointments.find(a => a.dni && a.dni.replace(/[.\s-]/g, '').trim() === clean);
    if (match) {
      handleUpdateStatus(match.id, 'waiting');
      onNotice(`¡DNI Escaneado: Paciente ${match.patient_last}, ${match.patient_first} (Turno #${match.turn_number}) recepcionado y enviado a sala de espera!`, 'success');
    } else {
      onNotice(`DNI escaneado (${formatDniDisplay(clean)} - ${data.firstName} ${data.lastName}). El paciente no posee turno registrado para hoy con este especialista.`, 'error');
    }
  };

  const handleOpenFichaMedica = (appt: Appointment) => {
    setSelectedApptForRecord(appt);
    setIsRecordModalOpen(true);
  };

  const playHospitalChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Note 1: E5 (659.25 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.25, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.7);

      // Note 2: C5 (523.25 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(523.25, now + 0.3);
      gain2.gain.setValueAtTime(0.25, now + 0.3);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.3);
      osc2.stop(now + 1.1);
    } catch (e) {
      console.error('Audio chime error:', e);
    }
  };

  const handleCallPatient = (appt: Appointment) => {
    playHospitalChime();

    const doctorName = activeDoctor ? `${activeDoctor.first_name} ${activeDoctor.last_name}` : 'Especialista';
    const consultorioName = activeDoctor?.consultorio || 'Consultorios Externos (Calle Uriburu)';
    const cleanPhone = (appt.phone || '').replace(/\D/g, '');

    const message =
      `*🏥 HOSPITAL MUNICIPAL «DR. EVA PERÓN» - PUNTA ALTA*\n\n` +
      `Estimado/a *${appt.patient_first} ${appt.patient_last}*:\n` +
      `Su *Turno Nº T-${String(appt.turn_number).padStart(3, '0')}* ha sido llamado.\n\n` +
      `👉 *Por favor ingrese al ${consultorioName}*\n` +
      `👨‍⚕️ Profesional: *Dr. ${doctorName}*\n\n` +
      `_Calle Uriburu s/n, Hospital Municipal Eva Perón._`;

    if (cleanPhone) {
      let formattedPhone = cleanPhone;
      if (formattedPhone.startsWith('0')) formattedPhone = formattedPhone.substring(1);
      if (!formattedPhone.startsWith('54')) formattedPhone = '549' + formattedPhone;
      const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      onNotice(`🔔 Llamando a ${appt.patient_first} ${appt.patient_last}. Aviso enviado por WhatsApp a ${appt.phone}`);
    } else {
      onNotice(`🔔 Llamando al Turno Nº ${appt.turn_number} (${appt.patient_first} ${appt.patient_last}) a consultorio.`);
    }
  };

  // Stats for this doctor on this day
  const effectiveQuota = activeDoctor?.max_daily_quota || 20;
  const bookedCount = rosterAppointments.filter(a => a.status !== 'cancelled').length;
  const waitingCount = rosterAppointments.filter(a => a.status === 'waiting').length;
  const attendedCount = rosterAppointments.filter(a => a.status === 'attended').length;
  const pendingCount = rosterAppointments.filter(a => a.status === 'confirmed').length;
  const absentCount = rosterAppointments.filter(a => a.status === 'absent').length;

  return (
    <div className="space-y-6">
      {/* Top Banner & Selectors */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold mb-1">
              <Stethoscope className="w-3.5 h-3.5 text-indigo-600" />
              <span>Terminal del Especialista & Mesa de Consultorios</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Planilla Diaria de Pacientes con Ficha Médica
            </h3>
            <p className="text-xs text-slate-500">
              Gestión digital en tiempo real: asistencia en sala de espera, impresión de listado oficial y acceso a historia clínica.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Real-Time Sync Indicator */}
            <div 
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                isRealtimeActive 
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900' 
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
              title="Sincronización en tiempo real: actualiza la agenda automáticamente cada 3.5 segundos"
            >
              {isRealtimeActive ? (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
                </span>
              ) : (
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
              )}
              <span>
                {isRealtimeActive ? 'Sincronización en Vivo' : 'En Pausa'}
              </span>
              {lastSyncTime && (
                <span className="text-[10px] text-emerald-700 font-mono hidden sm:inline">
                  · {lastSyncTime}
                </span>
              )}
            </div>

            {/* Pause / Resume Button */}
            <button
              type="button"
              onClick={() => setIsRealtimeActive(!isRealtimeActive)}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
              title={isRealtimeActive ? 'Pausar sincronización en tiempo real' : 'Reanudar sincronización en tiempo real'}
            >
              {isRealtimeActive ? 'Pausar' : 'Reanudar'}
            </button>

            {/* Sound alert toggle */}
            <button
              type="button"
              onClick={() => setSoundAlertEnabled(!soundAlertEnabled)}
              className={`p-2 rounded-xl transition ${
                soundAlertEnabled 
                  ? 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-400'
              }`}
              title={soundAlertEnabled ? 'Alerta sonora de paciente en sala: ACTIVADA' : 'Alerta sonora: SILENCIADA'}
            >
              {soundAlertEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
              title="Imprimir planilla para consultorio"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Planilla Oficial</span>
            </button>
            <button
              onClick={() => loadRoster(false)}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
              title="Forzar actualización manual ahora"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Real-Time Patient Arrival Live Banner */}
        {newPatientAlert && (
          <div className="bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5 text-xs font-bold">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
              </span>
              <span>{newPatientAlert}</span>
            </div>
            <button
              onClick={() => setNewPatientAlert(null)}
              className="text-emerald-100 hover:text-white text-xs font-bold px-2 py-0.5"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filter / Selector Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
              1. Especialidad Médica:
            </label>
            <select
              value={selectedSpecialtyId}
              onChange={e => setSelectedSpecialtyId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
            >
              {specialties.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
              2. Médico Especialista:
            </label>
            <select
              value={selectedDoctorId}
              onChange={e => setSelectedDoctorId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
            >
              {filteredDoctors.map(d => (
                <option key={d.id} value={d.id}>
                  Dr/a. {d.last_name}, {d.first_name} ({d.consultorio || 'Consultorio externo'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
              3. Fecha de Atención:
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
            />
          </div>
        </div>
      </div>

      {/* Active Doctor Dashboard Cards */}
      {activeDoctor && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Doctor Details & Quota */}
          <div className="md:col-span-5 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h4 className="text-base font-black text-slate-900">
                    Dr/a. {activeDoctor.first_name} {activeDoctor.last_name}
                  </h4>
                  <span className="text-xs text-indigo-700 font-bold block">
                    {activeDoctor.specialty_name || 'Especialista'} · Matrícula: {activeDoctor.license_number}
                  </span>
                  <span className="text-xs text-slate-500">
                    {activeDoctor.consultorio || 'Consultorio Nº 1 (Planta Baja)'}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black uppercase">
                  Agenda Activa
                </span>
              </div>

              {/* Quota Progress */}
              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-600">Cupo diario cubierto:</span>
                  <span className="text-slate-900 font-mono">
                    {bookedCount} / {effectiveQuota} Turnos
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.round((bookedCount / effectiveQuota) * 100))}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{effectiveQuota - bookedCount} cupos libres para el día</span>
                  <span>Máx. 20 turnos / jornada</span>
                </div>
              </div>
            </div>

            {/* Quick DNI Check-in for Reception Staff */}
            <form onSubmit={handleQuickDniCheckIn} className="mt-4 pt-3 border-t border-slate-100">
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Admisión Rápida: Recepcionar por DNI
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchDni}
                    onChange={e => setSearchDni(e.target.value)}
                    placeholder="Ingresar DNI del paciente que llega..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsReceptionScannerOpen(true)}
                  className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs whitespace-nowrap cursor-pointer"
                  title="Escanear DNI con cámara para validar y recepcionar"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">Escanear</span>
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition whitespace-nowrap"
                >
                  Recepcionar
                </button>
              </div>
            </form>
          </div>

          {/* Real-time Status Counts */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-bold text-emerald-800 uppercase block">En Espera</span>
                <span className="text-3xl font-black text-emerald-700">{waitingCount}</span>
              </div>
              <span className="text-[10px] text-emerald-800 mt-2 font-medium">Presentes en sala</span>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-bold text-indigo-800 uppercase block">Atendidos</span>
                <span className="text-3xl font-black text-indigo-700">{attendedCount}</span>
              </div>
              <span className="text-[10px] text-indigo-800 mt-2 font-medium">Consultas finalizadas</span>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-bold text-sky-800 uppercase block">Confirmados</span>
                <span className="text-3xl font-black text-sky-700">{pendingCount}</span>
              </div>
              <span className="text-[10px] text-sky-800 mt-2 font-medium">Por llegar al hospital</span>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-bold text-amber-800 uppercase block">Ausentes</span>
                <span className="text-3xl font-black text-amber-700">{absentCount}</span>
              </div>
              <span className="text-[10px] text-amber-800 mt-2 font-medium">Sin presentación</span>
            </div>
          </div>
        </div>
      )}

      {/* Roster Table (Orden 1 al 20) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Printable Header (Visible only when printing) */}
        <div className="hidden print:block p-6 border-b-2 border-slate-800 space-y-2">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;</h2>
              <p className="text-xs text-slate-600 font-semibold">Calle Uriburu 650 · Punta Alta, Coronel Rosales</p>
            </div>
            <div className="text-right">
              <span className="text-sm font-black block">PLANILLA OFICIAL DE CONSULTORIO</span>
              <span className="text-xs font-mono font-bold">Fecha: {selectedDate}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 text-xs pt-2 border-t border-slate-300 font-bold">
            <span>Profesional: Dr/a. {activeDoctor?.last_name}, {activeDoctor?.first_name}</span>
            <span>Especialidad: {activeDoctor?.specialty_name}</span>
            <span>Consultorio: {activeDoctor?.consultorio || '1'} (Mat. {activeDoctor?.license_number})</span>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-slate-900 text-sm">
              Listado Ordenado de Pacientes para Atención
            </h4>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
              {rosterAppointments.length} turnos programados
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Haga clic en <strong>&ldquo;Abrir Ficha Médica&rdquo;</strong> para ver antecedentes y registrar la evolución clínica.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3.5 text-center w-14">Orden #</th>
                <th className="p-3.5">Horario / Código</th>
                <th className="p-3.5">Paciente</th>
                <th className="p-3.5">DNI y Teléfono</th>
                <th className="p-3.5">Cobertura / Obra Social</th>
                <th className="p-3.5">Estado en Hospital</th>
                <th className="p-3.5 text-right print:hidden">Acciones de Consultorio</th>
                <th className="p-3.5 hidden print:table-cell text-center">Firma Paciente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <span>Cargando planilla de pacientes...</span>
                  </td>
                </tr>
              ) : rosterAppointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No hay turnos registrados para este médico en la fecha {selectedDate}.
                  </td>
                </tr>
              ) : (
                rosterAppointments.map((appt) => (
                  <tr 
                    key={appt.id} 
                    className={`transition-colors ${
                      appt.status === 'waiting'
                        ? 'bg-emerald-50/60 font-medium'
                        : appt.status === 'attended'
                        ? 'bg-slate-50/70 text-slate-500'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Orden 1 a 20 */}
                    <td className="p-3.5 text-center font-black text-sm">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto ${
                        appt.status === 'waiting'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : appt.status === 'attended'
                          ? 'bg-slate-300 text-slate-700'
                          : 'bg-slate-100 text-slate-800'
                      }`}>
                        {appt.turn_number}
                      </span>
                    </td>

                    {/* Horario y Ticket */}
                    <td className="p-3.5">
                      <span className="font-extrabold text-slate-900 block">
                        {appt.time_slot || '08:00 hs'}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {appt.ticket_code}
                      </span>
                    </td>

                    {/* Paciente */}
                    <td className="p-3.5">
                      <span className="font-bold text-slate-900 block text-xs sm:text-sm">
                        {appt.patient_last}, {appt.patient_first}
                      </span>
                    </td>

                    {/* DNI y Teléfono */}
                    <td className="p-3.5">
                      <span className="font-mono font-bold text-slate-800 block">
                        DNI: {appt.dni}
                      </span>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{appt.phone || 'S/D'}</span>
                      </span>
                    </td>

                    {/* Cobertura */}
                    <td className="p-3.5 text-slate-700">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-semibold border border-slate-200">
                        {appt.insurance_name || 'Hospital Público'}
                      </span>
                    </td>

                    {/* Estado en Hospital */}
                    <td className="p-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                        appt.status === 'waiting'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pulse'
                          : appt.status === 'attended'
                          ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                          : appt.status === 'absent'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-sky-100 text-sky-800 border border-sky-200'
                      }`}>
                        {appt.status === 'waiting' && <UserCheck className="w-3 h-3" />}
                        {appt.status === 'waiting'
                          ? 'En Sala de Espera'
                          : appt.status === 'attended'
                          ? 'Atendido'
                          : appt.status === 'absent'
                          ? 'Ausente'
                          : 'Confirmado'}
                      </span>
                    </td>

                    {/* Acciones de Consultorio */}
                    <td className="p-3.5 text-right print:hidden">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {/* Primary Button: Open Medical Record */}
                        <button
                          onClick={() => handleOpenFichaMedica(appt)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm hover:shadow-indigo-600/20"
                          title="Abrir Ficha Médica y Cargar Evolución"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                          <span>Ficha Médica</span>
                        </button>

                        {/* Doctor Call Button: Sounds Hospital Chime + Sends WhatsApp to Patient's Phone */}
                        {appt.status === 'waiting' && (
                          <button
                            onClick={() => handleCallPatient(appt)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 animate-pulse"
                            title="Llamar al paciente: Emite timbre de consultorio y envía aviso a su celular por WhatsApp"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>Llamar al Celular</span>
                          </button>
                        )}

                        {/* Fast Reception Toggle */}
                        {appt.status === 'confirmed' && (
                          <>
                            <button
                              onClick={() => handleCallPatient(appt)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 rounded-xl text-xs font-semibold transition flex items-center gap-1"
                              title="Enviar aviso al celular por WhatsApp"
                            >
                              <Bell className="w-3.5 h-3.5 text-slate-400" />
                              <span>Avisar</span>
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(appt.id, 'waiting')}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-bold transition"
                              title="Confirmar presencia del paciente en sala"
                            >
                              Recepción (Llegó)
                            </button>
                          </>
                        )}

                        {appt.status === 'waiting' && (
                          <button
                            onClick={() => handleUpdateStatus(appt.id, 'attended')}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                            title="Marcar como atendido"
                          >
                            Finalizar
                          </button>
                        )}

                        {appt.status !== 'absent' && appt.status !== 'attended' && (
                          <button
                            onClick={() => handleUpdateStatus(appt.id, 'absent')}
                            className="px-2 py-1.5 text-amber-700 hover:bg-amber-50 rounded-xl text-xs font-bold transition"
                            title="Marcar como ausente"
                          >
                            Ausente
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Print line for physical sheet */}
                    <td className="p-3.5 hidden print:table-cell border-b border-slate-300 w-32">
                      &nbsp;
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
          <span>
            Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo; · Sistema Oficial de Agendas y Consultorios
          </span>
          <span className="font-semibold text-slate-700">
            {rosterAppointments.length} de {effectiveQuota} cupos utilizados
          </span>
        </div>
      </div>

      {/* Patient Medical Record & Consultation Evolution Modal */}
      <PatientMedicalRecordModal
        isOpen={isRecordModalOpen}
        onClose={() => {
          setIsRecordModalOpen(false);
          setSelectedApptForRecord(null);
        }}
        appointment={selectedApptForRecord}
        currentUser={currentUser}
        onAppointmentAttended={(_id) => {
          loadRoster();
        }}
        onNotice={onNotice}
      />

      {/* Reception DNI Camera Scanner Modal */}
      <DniScannerModal
        isOpen={isReceptionScannerOpen}
        onClose={() => setIsReceptionScannerOpen(false)}
        onDniDetected={handleDniDetectedInReception}
        title="Admisión Rápida: Escanear DNI del Paciente"
        subtitle="Escanee el DNI del paciente que se presenta en ventanilla para asignarlo a sala de espera"
      />
    </div>
  );
};
