import React, { useState, useEffect } from 'react';
import { 
  Users, Calendar, Clock, Shield, Plus, Edit2, Trash2, CheckCircle2, 
  XCircle, AlertTriangle, Search, Download, Printer, Lock, Ban, 
  FileText, History, BarChart3, RefreshCw, Stethoscope, ChevronRight, Settings, Check, HeartPulse, QrCode, Camera
} from 'lucide-react';
import { api, authStorage } from '../../api.ts';
import { AdminUser, Doctor, Specialty, Appointment, DateBlock, AuditLog } from '../../types.ts';
import { PatientHealthHistory } from './PatientHealthHistory.tsx';
import { SpecialistConsultorioView } from './SpecialistConsultorioView.tsx';
import { PatientMedicalRecordModal } from './PatientMedicalRecordModal.tsx';
import { DniScannerModal } from '../DniScannerModal.tsx';
import { formatDniDisplay } from '../../utils/dniParser.ts';

interface AdminPanelProps {
  user: AdminUser;
  onLogout: () => void;
  onReturnToPublic: () => void;
  onOpenQr?: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ user, onLogout, onReturnToPublic, onOpenQr }) => {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'specialist_consultorio' | 'appointments' | 'clinical_history' | 'doctors' | 'specialties' | 'blocks' | 'overrides' | 'audit' | 'security'>('dashboard');

  // Fast Ficha Médica modal from any table
  const [selectedApptForFicha, setSelectedApptForFicha] = useState<Appointment | null>(null);
  const [isFichaModalOpen, setIsFichaModalOpen] = useState(false);

  // Dashboard stats
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  // Appointments management
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [apptFilterDate, setApptFilterDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [apptFilterDoctor, setApptFilterDoctor] = useState<string>('');
  const [apptFilterSpecialty, setApptFilterSpecialty] = useState<string>('');
  const [apptFilterStatus, setApptFilterStatus] = useState<string>('');
  const [apptSearch, setApptSearch] = useState<string>('');
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [adminDniScannerOpen, setAdminDniScannerOpen] = useState(false);

  // Doctors
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [specialtiesList, setSpecialtiesList] = useState<Specialty[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);

  // Doctor Form State
  const [docForm, setDocForm] = useState({
    specialty_id: 1,
    first_name: '',
    last_name: '',
    license_number: '',
    consultorio: '',
    max_daily_quota: 20,
    status: 'active' as 'active' | 'full' | 'suspended',
    patient_instructions: '',
    phone: '',
    email: '',
    // Days 1..6 (Lun..Sab)
    schedules: [
      { day_of_week: 1, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
      { day_of_week: 2, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
      { day_of_week: 3, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
      { day_of_week: 4, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
      { day_of_week: 5, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
      { day_of_week: 6, enabled: false, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' }
    ]
  });

  // Specialties
  const [newSpecName, setNewSpecName] = useState('');
  const [newSpecDesc, setNewSpecDesc] = useState('');

  // Blocks
  const [blocksList, setBlocksList] = useState<DateBlock[]>([]);
  const [blockForm, setBlockForm] = useState({
    doctor_id: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: ''
  });

  // Overrides
  const [overridesList, setOverridesList] = useState<any[]>([]);
  const [overrideForm, setOverrideForm] = useState({
    doctor_id: '',
    date: new Date().toISOString().split('T')[0],
    custom_quota: 20,
    reason: ''
  });

  // Audit
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Security / Password
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Generic notifications
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  useEffect(() => {
    loadDashboard();
    loadSpecialties();
    loadDoctors();
  }, []);

  useEffect(() => {
    if (activeTab === 'appointments') loadAppointments();
    if (activeTab === 'doctors') loadDoctors();
    if (activeTab === 'specialties') loadSpecialties();
    if (activeTab === 'blocks') loadBlocks();
    if (activeTab === 'overrides') loadOverrides();
    if (activeTab === 'audit') loadAudit();
  }, [activeTab]);

  // Real-Time auto-refresh polling every 5s for appointments and dashboard
  useEffect(() => {
    if (activeTab !== 'appointments' && activeTab !== 'dashboard') return;

    const intervalId = setInterval(() => {
      if (activeTab === 'appointments') {
        api.getAdminAppointments({
          date: apptFilterDate || undefined,
          doctor_id: apptFilterDoctor || undefined,
          specialty_id: apptFilterSpecialty || undefined,
          status: apptFilterStatus || undefined,
          search: apptSearch || undefined
        }).then(list => setAppointments(list)).catch(() => {});
      } else if (activeTab === 'dashboard') {
        api.getAdminDashboard().then(data => setDashboardData(data)).catch(() => {});
      }
    }, 5000);

    return () => clearInterval(intervalId);
  }, [activeTab, apptFilterDate, apptFilterDoctor, apptFilterSpecialty, apptFilterStatus, apptSearch]);

  const loadDashboard = async () => {
    setLoadingDashboard(true);
    try {
      const data = await api.getAdminDashboard();
      setDashboardData(data);
    } catch (err: any) {
      showNotice('Error al cargar métricas: ' + err.message, 'error');
    } finally {
      setLoadingDashboard(false);
    }
  };

  const loadAppointments = async () => {
    setLoadingAppts(true);
    try {
      const list = await api.getAdminAppointments({
        date: apptFilterDate || undefined,
        doctor_id: apptFilterDoctor || undefined,
        specialty_id: apptFilterSpecialty || undefined,
        status: apptFilterStatus || undefined,
        search: apptSearch || undefined
      });
      setAppointments(list);
    } catch (err: any) {
      showNotice('Error al cargar turnos: ' + err.message, 'error');
    } finally {
      setLoadingAppts(false);
    }
  };

  const loadDoctors = async () => {
    setLoadingDoctors(true);
    try {
      const list = await api.getAdminDoctors();
      setDoctorsList(list);
    } catch (err: any) {
      showNotice('Error al cargar médicos: ' + err.message, 'error');
    } finally {
      setLoadingDoctors(false);
    }
  };

  const loadSpecialties = async () => {
    try {
      const list = await api.getAdminSpecialties();
      setSpecialtiesList(list);
    } catch (err: any) {
      console.error(err);
    }
  };

  const loadBlocks = async () => {
    try {
      const list = await api.getBlocks();
      setBlocksList(list);
    } catch (err: any) {
      showNotice('Error al cargar bloqueos: ' + err.message, 'error');
    }
  };

  const loadOverrides = async () => {
    try {
      const list = await api.getOverrides();
      setOverridesList(list);
    } catch (err: any) {
      showNotice('Error al cargar cupos especiales: ' + err.message, 'error');
    }
  };

  const loadAudit = async () => {
    try {
      const list = await api.getAuditLogs();
      setAuditLogs(list);
    } catch (err: any) {
      showNotice('Error al cargar auditoría: ' + err.message, 'error');
    }
  };

  // Turno status update
  const handleUpdateApptStatus = async (id: number, status: string) => {
    try {
      let reason: string | undefined;
      if (status === 'cancelled') {
        reason = prompt('Ingrese el motivo de la cancelación del turno:') || 'Cancelado por administración hospitalaria';
      }
      await api.updateAppointmentStatus(id, status, reason);
      showNotice(`Turno actualizado a ${status}`);
      loadAppointments();
      loadDashboard();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Open doctor modal for create/edit
  const handleOpenDoctorModal = (doc?: Doctor) => {
    if (doc) {
      setEditingDoctor(doc);
      // Map existing schedules
      const baseScheds = [1, 2, 3, 4, 5, 6].map(day => {
        const found = doc.schedules?.find(s => s.day_of_week === day);
        return {
          day_of_week: day,
          enabled: !!found,
          start_time: found?.start_time || '08:00',
          end_time: found?.end_time || '12:00',
          room: found?.room || doc.consultorio || 'Consultorio 1'
        };
      });

      setDocForm({
        specialty_id: doc.specialty_id,
        first_name: doc.first_name,
        last_name: doc.last_name,
        license_number: doc.license_number,
        consultorio: doc.consultorio || '',
        max_daily_quota: doc.max_daily_quota || 20,
        status: doc.status || 'active',
        patient_instructions: doc.patient_instructions || '',
        phone: doc.phone || '',
        email: doc.email || '',
        schedules: baseScheds
      });
    } else {
      setEditingDoctor(null);
      setDocForm({
        specialty_id: specialtiesList[0]?.id || 1,
        first_name: '',
        last_name: '',
        license_number: '',
        consultorio: 'Consultorio 1',
        max_daily_quota: 20,
        status: 'active',
        patient_instructions: 'Presentarse con DNI y carnet de obra social si posee.',
        phone: '',
        email: '',
        schedules: [
          { day_of_week: 1, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
          { day_of_week: 2, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
          { day_of_week: 3, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
          { day_of_week: 4, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
          { day_of_week: 5, enabled: true, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' },
          { day_of_week: 6, enabled: false, start_time: '08:00', end_time: '12:00', room: 'Consultorio 1' }
        ]
      });
    }
    setDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeSchedules = docForm.schedules
        .filter(s => s.enabled)
        .map(s => ({
          day_of_week: s.day_of_week,
          start_time: s.start_time,
          end_time: s.end_time,
          room: s.room || docForm.consultorio
        }));

      const payload = {
        ...docForm,
        schedules: activeSchedules
      };

      if (editingDoctor) {
        await api.updateDoctor(editingDoctor.id, payload);
        showNotice('Profesional actualizado con éxito');
      } else {
        await api.createDoctor(payload);
        showNotice('Profesional creado con éxito');
      }
      setDoctorModalOpen(false);
      loadDoctors();
      loadDashboard();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  const handleDeleteDoctor = async (doc: Doctor) => {
    if (!confirm(`¿Está seguro de eliminar o suspender al Dr. ${doc.first_name} ${doc.last_name}? Si tiene turnos asociados, se suspenderá su agenda para preservar el historial.`)) return;
    try {
      const res = await api.deleteDoctor(doc.id);
      showNotice(res.message);
      loadDoctors();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  const handleToggleDoctorStatus = async (doc: Doctor) => {
    const newStatus = doc.status === 'active' ? 'suspended' : 'active';
    try {
      await api.toggleDoctorStatus(doc.id, newStatus);
      showNotice(`Agenda de Dr. ${doc.last_name} ${newStatus === 'active' ? 'habilitada' : 'suspendida'}`);
      loadDoctors();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Specialties create
  const handleCreateSpecialty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpecName.trim()) return;
    try {
      await api.createSpecialty({ name: newSpecName.trim(), description: newSpecDesc.trim() });
      setNewSpecName('');
      setNewSpecDesc('');
      showNotice('Especialidad creada con éxito');
      loadSpecialties();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Blocks create
  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockForm.reason.trim()) return;
    try {
      await api.createBlock({
        doctor_id: blockForm.doctor_id ? Number(blockForm.doctor_id) : null,
        start_date: blockForm.start_date,
        end_date: blockForm.end_date,
        reason: blockForm.reason.trim()
      });
      setBlockForm({ ...blockForm, reason: '' });
      showNotice('Bloqueo de agenda registrado');
      loadBlocks();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  const handleDeleteBlock = async (id: number) => {
    if (!confirm('¿Eliminar este bloqueo de agenda?')) return;
    try {
      await api.deleteBlock(id);
      showNotice('Bloqueo eliminado');
      loadBlocks();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Overrides create
  const handleCreateOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideForm.doctor_id) return;
    try {
      await api.createOverride({
        doctor_id: Number(overrideForm.doctor_id),
        date: overrideForm.date,
        custom_quota: Number(overrideForm.custom_quota),
        reason: overrideForm.reason.trim()
      });
      showNotice(`Cupo actualizado a ${overrideForm.custom_quota} turnos`);
      loadOverrides();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Password change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    try {
      await api.changePassword(pwdCurrent, pwdNew);
      setPwdMsg({ type: 'success', text: 'Contraseña cambiada con éxito' });
      setPwdCurrent('');
      setPwdNew('');
    } catch (err: any) {
      setPwdMsg({ type: 'error', text: err.message || 'Error al cambiar contraseña' });
    }
  };

  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* Admin Top Navigation */}
      <div className="bg-slate-900 text-white px-4 py-3 border-b-2 border-indigo-500 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400">
                Panel de Control Autorizado
              </span>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Hospital Municipal Eva Perón — Gestión de Agendas
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold" title="Sincronización en tiempo real activa">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>En Vivo (cada 5s)</span>
            </div>
            <span className="text-xs text-slate-300 hidden md:inline">
              Usuario: <strong className="text-white">{user.full_name}</strong> ({user.role})
            </span>
            {onOpenQr && (
              <button
                onClick={onOpenQr}
                className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 shadow-sm"
                title="Generar e imprimir el Código QR para que otros médicos y personal ingresen al sistema"
              >
                <QrCode className="w-3.5 h-3.5 text-indigo-200" />
                <span>QR Personal Hospital</span>
              </button>
            )}
            <button
              onClick={onReturnToPublic}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg transition"
            >
              Ver Portal Público
            </button>
            <button
              onClick={onLogout}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg transition shadow-sm"
            >
              Cerrar Sesión
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Menu */}
      <div className="bg-white border-b border-slate-200 px-4 shadow-xs sticky top-0 z-30 overflow-x-auto">
        <div className="max-w-7xl mx-auto flex gap-1 py-1">
          {[
            { id: 'dashboard', label: 'Tablero de Control', icon: BarChart3 },
            { id: 'specialist_consultorio', label: 'Consultorio & Ficha Médica', icon: Stethoscope },
            { id: 'appointments', label: 'Mesa de Entradas (Turnos)', icon: Calendar },
            { id: 'clinical_history', label: 'Historial & Antecedentes Clínicos', icon: FileText },
            { id: 'doctors', label: 'Médicos y Agendas', icon: Users },
            { id: 'specialties', label: 'Especialidades', icon: HeartPulse },
            { id: 'blocks', label: 'Bloqueos y Feriados', icon: Ban },
            { id: 'overrides', label: 'Cupos Especiales', icon: Settings },
            { id: 'audit', label: 'Historial de Cambios', icon: History },
            { id: 'security', label: 'Seguridad', icon: Lock },
          ].map(tab => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition whitespace-nowrap ${
                  isSelected
                    ? 'bg-indigo-50 text-indigo-800 border-2 border-indigo-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-2 border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Notification Toast */}
      {notice && (
        <div className="max-w-7xl mx-auto px-4 mt-4">
          <div className={`p-3.5 rounded-xl text-xs font-bold shadow-md flex items-center justify-between gap-3 ${
            notice.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}>
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="text-white/80 hover:text-white">✕</button>
          </div>
        </div>
      )}

      {/* Main Body */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                  Tablero de Gestión y Monitor de Cupos
                </h3>
                <p className="text-xs text-slate-500">
                  Estado en tiempo real de turnos y disponibilidad de especialistas para la jornada actual.
                </p>
              </div>
              <button
                onClick={loadDashboard}
                disabled={loadingDashboard}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 shadow-sm flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDashboard ? 'animate-spin' : ''}`} />
                <span>Actualizar Datos</span>
              </button>
            </div>

            {/* Quick Metrics */}
            {dashboardData?.stats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Turnos Confirmados Hoy
                  </span>
                  <span className="text-3xl font-black text-emerald-600 block mt-1">
                    {dashboardData.stats.confirmed_today}
                  </span>
                  <span className="text-[10px] text-slate-400">Pacientes agendados</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Asistencias Registradas
                  </span>
                  <span className="text-3xl font-black text-sky-600 block mt-1">
                    {dashboardData.stats.attended_today}
                  </span>
                  <span className="text-[10px] text-slate-400">Pacientes atendidos</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Ausencias / Cancelaciones
                  </span>
                  <span className="text-3xl font-black text-amber-600 block mt-1">
                    {dashboardData.stats.absent_today + dashboardData.stats.cancelled_today}
                  </span>
                  <span className="text-[10px] text-slate-400">{dashboardData.stats.cancelled_today} cancelados, {dashboardData.stats.absent_today} ausentes</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Especialistas Activos
                  </span>
                  <span className="text-3xl font-black text-indigo-600 block mt-1">
                    {dashboardData.stats.total_active_doctors}
                  </span>
                  <span className="text-[10px] text-slate-400">En {dashboardData.stats.total_specialties} especialidades</span>
                </div>
              </div>
            )}

            {/* Live Capacity Monitor (Doctor 20-slots capacity progress) */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" />
                  Monitor de Cupos del Día por Especialista (Límite: 20 turnos diarios)
                </h4>
                <span className="text-xs font-semibold text-slate-500">
                  Fecha: {dashboardData?.today}
                </span>
              </div>

              {dashboardData?.doctors_today ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dashboardData.doctors_today.map((doc: any) => {
                    const percent = Math.min(100, Math.round((doc.booked_count / doc.effective_quota) * 100));
                    return (
                      <div
                        key={doc.id}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          doc.is_full
                            ? 'bg-rose-50/60 border-rose-300'
                            : percent >= 75
                            ? 'bg-amber-50/60 border-amber-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h5 className="font-bold text-sm text-slate-900">
                              Dr. {doc.first_name} {doc.last_name}
                            </h5>
                            <p className="text-xs text-slate-500">
                              {doc.specialty_name} — {doc.consultorio || 'Consultorio externo'}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${
                            doc.is_full
                              ? 'bg-rose-200 text-rose-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {doc.is_full ? 'Agotado' : `${doc.available} disponibles`}
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden mt-3">
                          <div
                            className={`h-full transition-all duration-500 ${
                              doc.is_full ? 'bg-rose-600' : percent >= 75 ? 'bg-amber-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>

                        <div className="flex justify-between items-center text-[11px] text-slate-600 mt-2 font-medium">
                          <span>{doc.booked_count} turnos asignados</span>
                          <span>Cupo Máximo: {doc.effective_quota}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Cargando monitor...</p>
              )}
            </div>
          </div>
        )}

        {/* TAB: SPECIALIST CONSULTORIO & MEDICAL ROSTER WITH FICHA MEDICA */}
        {activeTab === 'specialist_consultorio' && (
          <SpecialistConsultorioView
            currentUser={user}
            specialties={specialtiesList}
            doctors={doctorsList}
            onNotice={showNotice}
          />
        )}

        {/* TAB 2: APPOINTMENTS MANAGEMENT */}
        {activeTab === 'appointments' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                  Control y Mesa de Entradas de Turnos
                </h3>
                <p className="text-xs text-slate-500">
                  Búsqueda, asistencia, ausencias y exportación para planillas de consultorio.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/api/admin/export?date=${apptFilterDate}&doctor_id=${apptFilterDoctor}&specialty_id=${apptFilterSpecialty}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar CSV / Excel</span>
                </a>

                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir Planilla</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Fecha de Atención:
                </label>
                <input
                  type="date"
                  value={apptFilterDate}
                  onChange={e => setApptFilterDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Especialidad:
                </label>
                <select
                  value={apptFilterSpecialty}
                  onChange={e => setApptFilterSpecialty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="">Todas las especialidades</option>
                  {specialtiesList.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Profesional:
                </label>
                <select
                  value={apptFilterDoctor}
                  onChange={e => setApptFilterDoctor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="">Todos los médicos</option>
                  {doctorsList.map(d => (
                    <option key={d.id} value={d.id}>Dr. {d.last_name}, {d.first_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Estado:
                </label>
                <select
                  value={apptFilterStatus}
                  onChange={e => setApptFilterStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="">Todos los estados</option>
                  <option value="confirmed">Confirmados</option>
                  <option value="attended">Asistió / Atendido</option>
                  <option value="absent">Ausente</option>
                  <option value="cancelled">Cancelado</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Búsqueda rápida:
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={apptSearch}
                      onChange={e => setApptSearch(e.target.value)}
                      placeholder="DNI, paciente o código..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminDniScannerOpen(true)}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer shadow-xs"
                    title="Escanear DNI con la cámara"
                  >
                    <Camera className="w-3.5 h-3.5 text-sky-400" />
                    <span className="hidden sm:inline">Escanear</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={loadAppointments}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Aplicar Filtros</span>
              </button>
            </div>

            {/* Appointments Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3">Turno #</th>
                      <th className="p-3">Código</th>
                      <th className="p-3">Paciente</th>
                      <th className="p-3">DNI / Contacto</th>
                      <th className="p-3">Especialista</th>
                      <th className="p-3">Consultorio</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3 text-right">Acciones de Mesa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {loadingAppts ? (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-slate-400">Cargando registros...</td>
                      </tr>
                    ) : appointments.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500">
                          No se encontraron turnos con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      appointments.map(a => (
                        <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-black text-slate-900">
                            Nº {a.turn_number}
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-700">
                            {a.ticket_code}
                          </td>
                          <td className="p-3">
                            <span className="font-bold text-slate-900 block">{a.patient_first} {a.patient_last}</span>
                            <span className="text-[10px] text-slate-500">{a.insurance_name || 'Hospital Público'}</span>
                          </td>
                          <td className="p-3">
                            <span className="font-mono font-bold text-slate-800 block">DNI: {a.dni}</span>
                            <span className="text-[10px] text-slate-500">{a.phone}</span>
                          </td>
                          <td className="p-3">
                            <span className="font-semibold text-slate-900 block">Dr. {a.doctor_last}, {a.doctor_first}</span>
                            <span className="text-[10px] text-emerald-700">{a.specialty_name}</span>
                          </td>
                          <td className="p-3 text-slate-600">
                            {a.consultorio || 'Consultorios'}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              a.status === 'confirmed'
                                ? 'bg-sky-100 text-sky-800'
                                : a.status === 'waiting'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold'
                                : a.status === 'attended'
                                ? 'bg-indigo-100 text-indigo-800'
                                : a.status === 'absent'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {a.status === 'confirmed' ? 'Confirmado' : a.status === 'waiting' ? 'En Sala' : a.status === 'attended' ? 'Asistió' : a.status === 'absent' ? 'Ausente' : 'Cancelado'}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1 flex-wrap">
                              <button
                                onClick={() => {
                                  setSelectedApptForFicha(a);
                                  setIsFichaModalOpen(true);
                                }}
                                title="Abrir Ficha Médica e Historia Clínica"
                                className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs"
                              >
                                <Stethoscope className="w-3 h-3" />
                                <span>Ficha</span>
                              </button>
                              {a.status === 'confirmed' && (
                                <button
                                  onClick={() => handleUpdateApptStatus(a.id, 'waiting')}
                                  title="Marcar paciente como presente en sala de espera"
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold"
                                >
                                  Llegó
                                </button>
                              )}
                              <button
                                onClick={() => handleUpdateApptStatus(a.id, 'attended')}
                                title="Marcar como atendido / asistió"
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[11px] font-bold"
                              >
                                Asistió
                              </button>
                              <button
                                onClick={() => handleUpdateApptStatus(a.id, 'absent')}
                                title="Marcar como ausente"
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded text-[11px] font-bold"
                              >
                                Ausente
                              </button>
                              <button
                                onClick={() => handleUpdateApptStatus(a.id, 'cancelled')}
                                title="Cancelar turno y liberar cupo"
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-bold"
                              >
                                Cancelar
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: PATIENT CLINICAL HISTORY & HEALTH BACKGROUND */}
        {activeTab === 'clinical_history' && (
          <PatientHealthHistory
            currentUser={user}
            onNotice={(msg, type) => showNotice(msg, type)}
          />
        )}

        {/* TAB 3: DOCTORS & SCHEDULES */}
        {activeTab === 'doctors' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                  Gestión de Especialistas y Agendas
                </h3>
                <p className="text-xs text-slate-500">
                  Configure los días de atención, horarios, consultorios y cupos diarios (20 por defecto) de cada profesional.
                </p>
              </div>
              <button
                onClick={() => handleOpenDoctorModal()}
                className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar Nuevo Profesional</span>
              </button>
            </div>

            {/* Doctors Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {doctorsList.map(doc => (
                <div
                  key={doc.id}
                  className={`bg-white rounded-2xl p-5 border-2 shadow-sm flex flex-col justify-between ${
                    doc.status === 'suspended' ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          {doc.specialty_name}
                        </span>
                        <h4 className="font-black text-lg text-slate-900 mt-1">
                          Dr. {doc.first_name} {doc.last_name}
                        </h4>
                        <p className="text-xs text-slate-500 font-mono">
                          Mat. {doc.license_number}
                        </p>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        doc.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {doc.status === 'active' ? 'Activo' : 'Suspendido'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5 text-xs text-slate-600 mt-3">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-500">Cupo diario:</span>
                        <span className="font-black text-slate-900">{doc.max_daily_quota} turnos/día</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-500">Consultorio:</span>
                        <span className="font-medium text-slate-800">{doc.consultorio || 'Consultorios'}</span>
                      </div>

                      {doc.schedules && doc.schedules.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-200">
                          <span className="font-bold text-slate-700 block mb-1">Días de atención:</span>
                          <div className="flex flex-wrap gap-1">
                            {doc.schedules.map((s, idx) => (
                              <span key={idx} className="bg-white px-1.5 py-0.5 rounded border border-slate-300 text-[10px]">
                                {dayNames[s.day_of_week]}: {s.start_time}-{s.end_time}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleToggleDoctorStatus(doc)}
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-lg transition ${
                        doc.status === 'active'
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {doc.status === 'active' ? 'Suspender Agenda' : 'Reactivar'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenDoctorModal(doc)}
                        className="p-1.5 text-slate-600 hover:text-indigo-700 hover:bg-slate-100 rounded-lg transition"
                        title="Editar profesional y horarios"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteDoctor(doc)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Eliminar o suspender"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: SPECIALTIES */}
        {activeTab === 'specialties' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                  Especialidades Médicas del Hospital
                </h3>
                <p className="text-xs text-slate-500">
                  Gestión de las áreas clínicas y servicios habilitados para la solicitud de turnos.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Create new specialty form */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h4 className="font-bold text-sm text-slate-900 mb-3 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-600" />
                  Nueva Especialidad
                </h4>
                <form onSubmit={handleCreateSpecialty} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Nombre de la especialidad *
                    </label>
                    <input
                      type="text"
                      required
                      value={newSpecName}
                      onChange={e => setNewSpecName(e.target.value)}
                      placeholder="Ej. Urología, Neurología"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Descripción breve para el paciente
                    </label>
                    <textarea
                      rows={3}
                      value={newSpecDesc}
                      onChange={e => setNewSpecDesc(e.target.value)}
                      placeholder="Diagnóstico y tratamiento de..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    Guardar Especialidad
                  </button>
                </form>
              </div>

              {/* Specialties List */}
              <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Especialidad</th>
                      <th className="p-3">Descripción</th>
                      <th className="p-3">Médicos Activos</th>
                      <th className="p-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {specialtiesList.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{s.name}</td>
                        <td className="p-3 text-slate-500 max-w-xs truncate">{s.description || '-'}</td>
                        <td className="p-3 font-semibold text-emerald-700">
                          {s.active_doctors || 0} profesionales
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            s.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {s.active ? 'Activa' : 'Inactiva'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: BLOCKS (HOLIDAYS & LEAVES) */}
        {activeTab === 'blocks' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                Bloqueo de Agendas (Feriados, Asuetos y Licencias)
              </h3>
              <p className="text-xs text-slate-500">
                Bloquee fechas completas para impedir reservas en feriados municipales/nacionales o por licencias médicas de especialistas.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Form */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h4 className="font-bold text-sm text-slate-900 mb-3 flex items-center gap-2">
                  <Ban className="w-4 h-4 text-rose-600" />
                  Nuevo Bloqueo
                </h4>
                <form onSubmit={handleCreateBlock} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Alcance del bloqueo
                    </label>
                    <select
                      value={blockForm.doctor_id}
                      onChange={e => setBlockForm({ ...blockForm, doctor_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="">Todo el Hospital (Feriado general / Asueto)</option>
                      {doctorsList.map(d => (
                        <option key={d.id} value={d.id}>Solo Dr. {d.last_name}, {d.first_name} ({d.specialty_name})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Fecha Inicio *
                    </label>
                    <input
                      type="date"
                      required
                      value={blockForm.start_date}
                      onChange={e => setBlockForm({ ...blockForm, start_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Fecha Fin *
                    </label>
                    <input
                      type="date"
                      required
                      value={blockForm.end_date}
                      onChange={e => setBlockForm({ ...blockForm, end_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Motivo visible para pacientes *
                    </label>
                    <input
                      type="text"
                      required
                      value={blockForm.reason}
                      onChange={e => setBlockForm({ ...blockForm, reason: e.target.value })}
                      placeholder="Ej. Feriado Nacional, Licencia médica, Congreso"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    Registrar Bloqueo de Agenda
                  </button>
                </form>
              </div>

              {/* List */}
              <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Alcance</th>
                      <th className="p-3">Fechas</th>
                      <th className="p-3">Motivo</th>
                      <th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {blocksList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-slate-500">No hay bloqueos activos</td>
                      </tr>
                    ) : (
                      blocksList.map(b => (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">
                            {b.doctor_id ? `Dr. ${b.last_name}, ${b.first_name}` : 'TODO EL HOSPITAL'}
                          </td>
                          <td className="p-3 font-mono text-slate-700">
                            {b.start_date === b.end_date ? b.start_date : `${b.start_date} al ${b.end_date}`}
                          </td>
                          <td className="p-3 text-slate-600 font-medium">{b.reason}</td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => handleDeleteBlock(b.id)}
                              className="text-rose-600 hover:text-rose-800 p-1"
                              title="Eliminar bloqueo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: OVERRIDES */}
        {activeTab === 'overrides' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                Ajuste de Cupos Especiales por Fecha
              </h3>
              <p className="text-xs text-slate-500">
                Permite configurar excepcionalmente una cantidad de turnos distinta a 20 para una fecha específica (por ejemplo, jornadas reducidas o refuerzos de atención).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h4 className="font-bold text-sm text-slate-900 mb-3">Nuevo Cupo Especial</h4>
                <form onSubmit={handleCreateOverride} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Profesional *
                    </label>
                    <select
                      required
                      value={overrideForm.doctor_id}
                      onChange={e => setOverrideForm({ ...overrideForm, doctor_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="">Seleccione profesional</option>
                      {doctorsList.map(d => (
                        <option key={d.id} value={d.id}>Dr. {d.last_name}, {d.first_name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Fecha *
                    </label>
                    <input
                      type="date"
                      required
                      value={overrideForm.date}
                      onChange={e => setOverrideForm({ ...overrideForm, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Cantidad de Cupos para este día *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={100}
                      value={overrideForm.custom_quota}
                      onChange={e => setOverrideForm({ ...overrideForm, custom_quota: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Motivo
                    </label>
                    <input
                      type="text"
                      value={overrideForm.reason}
                      onChange={e => setOverrideForm({ ...overrideForm, reason: e.target.value })}
                      placeholder="Ej. Jornada extendida de vacunación"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    Guardar Cupo Especial
                  </button>
                </form>
              </div>

              <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Profesional</th>
                      <th className="p-3">Fecha</th>
                      <th className="p-3">Cupo Asignado</th>
                      <th className="p-3">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {overridesList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-slate-500">No hay cupos especiales registrados</td>
                      </tr>
                    ) : (
                      overridesList.map(o => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">Dr. {o.last_name}, {o.first_name}</td>
                          <td className="p-3 font-mono text-slate-700">{o.date}</td>
                          <td className="p-3 font-black text-indigo-700">{o.custom_quota} turnos</td>
                          <td className="p-3 text-slate-500">{o.reason || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                Historial de Modificaciones y Auditoría
              </h3>
              <p className="text-xs text-slate-500">
                Registro inalterable de operaciones relevantes realizadas por usuarios del sistema y pacientes.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Fecha y Hora</th>
                      <th className="p-3">Usuario / Actor</th>
                      <th className="p-3">Acción</th>
                      <th className="p-3">Entidad</th>
                      <th className="p-3">Detalles</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                    {auditLogs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="p-3 text-slate-500 whitespace-nowrap">{log.created_at}</td>
                        <td className="p-3 font-bold text-slate-800">{log.performed_by}</td>
                        <td className="p-3 text-indigo-700 font-bold">{log.user_action}</td>
                        <td className="p-3 text-slate-600">{log.target_type} ({log.target_id || '-'})</td>
                        <td className="p-3 text-slate-700 max-w-md truncate">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: SECURITY */}
        {activeTab === 'security' && (
          <div className="max-w-md mx-auto bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h4 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-indigo-600" />
              Cambio de Contraseña de Administrador
            </h4>
            <p className="text-xs text-slate-500">
              Mantenga la cuenta del hospital protegida actualizando periódicamente la clave de acceso.
            </p>

            {pwdMsg && (
              <div className={`p-3 rounded-xl text-xs font-bold ${
                pwdMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-rose-50 text-rose-800 border border-rose-300'
              }`}>
                {pwdMsg.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Contraseña Actual *
                </label>
                <input
                  type="password"
                  required
                  value={pwdCurrent}
                  onChange={e => setPwdCurrent(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nueva Contraseña *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdNew}
                  onChange={e => setPwdNew(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                Actualizar Contraseña
              </button>
            </form>
          </div>
        )}
      </div>

      {/* DOCTOR CREATE / EDIT MODAL */}
      {doctorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="bg-slate-900 text-white p-5 flex justify-between items-center border-b-2 border-indigo-500">
              <h3 className="text-base font-black">
                {editingDoctor ? `Editar Profesional: Dr. ${editingDoctor.last_name}` : 'Nuevo Profesional Médico'}
              </h3>
              <button onClick={() => setDoctorModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveDoctor} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Nombre *</label>
                  <input
                    type="text"
                    required
                    value={docForm.first_name}
                    onChange={e => setDocForm({ ...docForm, first_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Apellido *</label>
                  <input
                    type="text"
                    required
                    value={docForm.last_name}
                    onChange={e => setDocForm({ ...docForm, last_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Especialidad *</label>
                  <select
                    value={docForm.specialty_id}
                    onChange={e => setDocForm({ ...docForm, specialty_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {specialtiesList.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Matrícula (Provincial o Nacional) *</label>
                  <input
                    type="text"
                    required
                    value={docForm.license_number}
                    onChange={e => setDocForm({ ...docForm, license_number: e.target.value })}
                    placeholder="Ej. MP-48219"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">Consultorio / Ala</label>
                  <input
                    type="text"
                    value={docForm.consultorio}
                    onChange={e => setDocForm({ ...docForm, consultorio: e.target.value })}
                    placeholder="Consultorio 1 - Ala Central"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Cupo Máximo Diario de Turnos (Predeterminado: 20) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={docForm.max_daily_quota}
                    onChange={e => setDocForm({ ...docForm, max_daily_quota: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Indicaciones para el Paciente
                </label>
                <textarea
                  rows={2}
                  value={docForm.patient_instructions}
                  onChange={e => setDocForm({ ...docForm, patient_instructions: e.target.value })}
                  placeholder="Ej. Presentarse con DNI, carnet y estudios de laboratorio previos..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Schedules Table */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                <span className="font-extrabold uppercase text-slate-700 block">Días y Horarios de Atención:</span>
                {docForm.schedules.map((s, idx) => (
                  <div key={s.day_of_week} className="flex items-center gap-3 bg-white p-2 rounded-lg border border-slate-200">
                    <label className="flex items-center gap-2 w-28 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={e => {
                          const copy = [...docForm.schedules];
                          copy[idx].enabled = e.target.checked;
                          setDocForm({ ...docForm, schedules: copy });
                        }}
                        className="rounded text-indigo-600"
                      />
                      {dayNames[s.day_of_week]}
                    </label>

                    {s.enabled ? (
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-slate-400">De:</span>
                        <input
                          type="time"
                          value={s.start_time}
                          onChange={e => {
                            const copy = [...docForm.schedules];
                            copy[idx].start_time = e.target.value;
                            setDocForm({ ...docForm, schedules: copy });
                          }}
                          className="px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                        <span className="text-slate-400">a:</span>
                        <input
                          type="time"
                          value={s.end_time}
                          onChange={e => {
                            const copy = [...docForm.schedules];
                            copy[idx].end_time = e.target.value;
                            setDocForm({ ...docForm, schedules: copy });
                          }}
                          className="px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">No atiende este día</span>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDoctorModalOpen(false)}
                  className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-xl font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow"
                >
                  Guardar Profesional
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct Ficha Médica Modal */}
      <PatientMedicalRecordModal
        isOpen={isFichaModalOpen}
        onClose={() => {
          setIsFichaModalOpen(false);
          setSelectedApptForFicha(null);
        }}
        appointment={selectedApptForFicha}
        currentUser={user}
        onAppointmentAttended={() => {
          loadAppointments();
          loadDashboard();
        }}
        onNotice={showNotice}
      />

      {/* DNI Camera Scanner Modal for Fast Admin Search */}
      <DniScannerModal
        isOpen={adminDniScannerOpen}
        onClose={() => setAdminDniScannerOpen(false)}
        onDniDetected={(data) => {
          setApptSearch(data.dni);
          showNotice(`DNI escaneado y filtrado: ${formatDniDisplay(data.dni)} (${data.firstName} ${data.lastName})`, 'success');
        }}
        title="Búsqueda Rápida: Escanear DNI"
        subtitle="Escanee el DNI del paciente para filtrar instantáneamente sus turnos registrados"
      />
    </div>
  );
};
