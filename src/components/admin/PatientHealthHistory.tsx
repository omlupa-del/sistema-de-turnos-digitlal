import React, { useState } from 'react';
import { 
  FileText, Search, Shield, Lock, AlertTriangle, CheckCircle2, User, 
  Calendar, Stethoscope, HeartPulse, Pill, Activity, Phone, Clock, 
  Printer, ArrowLeft, Plus, Edit3, Eye, ShieldAlert, History, X
} from 'lucide-react';
import { api } from '../../api.ts';
import { PatientSearchResult, PatientFullRecord, AdminUser } from '../../types.ts';

interface PatientHealthHistoryProps {
  currentUser: AdminUser;
  onNotice: (msg: string, type?: 'success' | 'error') => void;
}

export const PatientHealthHistory: React.FC<PatientHealthHistoryProps> = ({ currentUser, onNotice }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Selected patient for access authorization gate
  const [selectedPatientForGate, setSelectedPatientForGate] = useState<PatientSearchResult | null>(null);
  const [accessReason, setAccessReason] = useState('Atención médica programada en consultorio');
  const [customReason, setCustomReason] = useState('');
  const [consentVerified, setConsentVerified] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);

  // Active full record view
  const [activeRecord, setActiveRecord] = useState<PatientFullRecord | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'summary' | 'appointments' | 'notes' | 'access_logs'>('summary');

  // Edit health background modal
  const [editHealthModalOpen, setEditHealthModalOpen] = useState(false);
  const [healthForm, setHealthForm] = useState({
    blood_type: '',
    allergies: '',
    chronic_conditions: '',
    current_medication: '',
    surgical_history: '',
    family_history: '',
    emergency_contact_name: '',
    emergency_contact_phone: ''
  });
  const [savingHealth, setSavingHealth] = useState(false);

  // New clinical note modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteForm, setNoteForm] = useState({
    reason_for_visit: '',
    diagnosis: '',
    treatment_plan: '',
    clinical_notes: '',
    specialty_name: 'Clínica Médica'
  });
  const [savingNote, setSavingNote] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      onNotice('Ingrese al menos 2 caracteres para buscar (DNI o Apellido)', 'error');
      return;
    }
    setSearching(true);
    setHasSearched(true);
    try {
      const results = await api.searchPatients(searchQuery.trim());
      setSearchResults(results);
    } catch (err: any) {
      onNotice('Error al buscar pacientes: ' + err.message, 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleOpenGate = (patient: PatientSearchResult) => {
    setSelectedPatientForGate(patient);
    setAccessReason('Atención médica programada en consultorio');
    setCustomReason('');
    setConsentVerified(false);
  };

  const handleAuthorizeAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForGate) return;

    if (!consentVerified) {
      onNotice('Debe tildar la declaración jurada de confidencialidad y secreto médico', 'error');
      return;
    }

    const finalReason = accessReason === 'Otro motivo debidamente justificado' ? customReason.trim() : accessReason;
    if (!finalReason) {
      onNotice('Especifique el motivo de la consulta al legajo de salud', 'error');
      return;
    }

    setAuthorizing(true);
    try {
      const fullRecord = await api.accessPatientHealthRecord(selectedPatientForGate.id, {
        access_reason: finalReason,
        consent_verified: true
      });
      setActiveRecord(fullRecord);
      setSelectedPatientForGate(null);
      onNotice('Acceso a historia clínica autorizado bajo registro inalterable de auditoría.');
    } catch (err: any) {
      onNotice(err.message || 'Error al autorizar acceso', 'error');
    } finally {
      setAuthorizing(false);
    }
  };

  const handleOpenEditHealth = () => {
    if (!activeRecord) return;
    const hr = activeRecord.health_record || {};
    setHealthForm({
      blood_type: hr.blood_type || '',
      allergies: hr.allergies || '',
      chronic_conditions: hr.chronic_conditions || '',
      current_medication: hr.current_medication || '',
      surgical_history: hr.surgical_history || '',
      family_history: hr.family_history || '',
      emergency_contact_name: hr.emergency_contact_name || '',
      emergency_contact_phone: hr.emergency_contact_phone || ''
    });
    setEditHealthModalOpen(true);
  };

  const handleSaveHealthForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord) return;
    setSavingHealth(true);
    try {
      const res = await api.updatePatientHealthRecord(activeRecord.patient.id, healthForm);
      setActiveRecord({
        ...activeRecord,
        health_record: res.health_record
      });
      setEditHealthModalOpen(false);
      onNotice('Antecedentes de salud actualizados con éxito.');
    } catch (err: any) {
      onNotice('Error al actualizar antecedentes: ' + err.message, 'error');
    } finally {
      setSavingHealth(false);
    }
  };

  const handleSaveClinicalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord) return;
    if (!noteForm.clinical_notes.trim()) {
      onNotice('La evolución clínica no puede estar vacía', 'error');
      return;
    }
    setSavingNote(true);
    try {
      const res = await api.addClinicalNote(activeRecord.patient.id, {
        ...noteForm,
        author_license: `Dr/a. ${currentUser.full_name}`
      });
      setActiveRecord({
        ...activeRecord,
        clinical_notes: [res.note, ...activeRecord.clinical_notes]
      });
      setNoteModalOpen(false);
      setNoteForm({
        reason_for_visit: '',
        diagnosis: '',
        treatment_plan: '',
        clinical_notes: '',
        specialty_name: 'Clínica Médica'
      });
      onNotice('Evolución médica registrada en el historial del paciente.');
    } catch (err: any) {
      onNotice('Error al registrar evolución: ' + err.message, 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const formatDateSpanish = (dateStr: string) => {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-AR', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-sm border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-wider text-emerald-400 uppercase block">
              Marco Legal: Ley 26.529 de Historia Clínica · Ley 25.326 de Protección de Datos
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Historial Asistencial y Antecedentes de Salud
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Módulo clínico hospitalario para consulta de turnos, antecedentes patológicos, medicación crónica y registro de evoluciones bajo secreto médico profesional.
            </p>
          </div>

          <div className="bg-slate-800 p-3 rounded-xl border border-slate-700 text-xs text-slate-300">
            <span className="text-slate-400 block text-[11px]">Profesional Autorizado:</span>
            <span className="font-bold text-white block">{currentUser.full_name}</span>
            <span className="text-[10px] text-slate-400">Rol asistencial: {currentUser.role}</span>
          </div>
        </div>
      </div>

      {/* If No Record is Active, Show Search Box and Results */}
      {!activeRecord && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h4 className="font-extrabold text-base text-slate-900 mb-2 flex items-center gap-2">
              <Search className="w-5 h-5 text-indigo-600" />
              Búsqueda de Paciente en Base Hospitalaria
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Ingrese el DNI (sin puntos) o el apellido del paciente para localizar su legajo de salud y turnos:
            </p>

            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Ej. 33987654 o Pérez..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-slate-50 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={searching}
                className="px-6 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-sm rounded-xl transition shadow flex items-center justify-center gap-2 shrink-0"
              >
                {searching ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Buscar Paciente</span>
              </button>
            </form>
          </div>

          {/* Search Results */}
          {hasSearched && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex justify-between items-center">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                  Pacientes Coincidentes ({searchResults.length})
                </h5>
                <span className="text-[11px] text-slate-500">
                  Para acceder a los antecedentes de salud se requerirá declarar el motivo de consulta
                </span>
              </div>

              {searchResults.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No se encontraron pacientes registrados con el término &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {searchResults.map(p => (
                    <div key={p.id} className="p-4 hover:bg-slate-50/80 transition flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900 text-base">
                            {p.last_name}, {p.first_name}
                          </span>
                          <span className="bg-indigo-100 text-indigo-900 font-mono font-bold text-xs px-2 py-0.5 rounded">
                            DNI: {p.dni}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {p.phone}
                          </span>
                          <span>
                            Cobertura: <strong className="text-slate-800">{p.insurance_name || 'Hospital Público'}</strong>
                          </span>
                          <span className="text-emerald-700 font-semibold">
                            Total de turnos: {p.total_appointments} ({p.active_appointments} activos)
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleOpenGate(p)}
                        className="w-full sm:w-auto px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <Shield className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Ver Antecedentes y Turnos</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE CONFIDENTIAL PATIENT RECORD VIEW */}
      {activeRecord && (
        <div className="space-y-6">
          {/* Top Return and Print Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <button
              onClick={() => setActiveRecord(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 font-bold text-xs text-slate-700 transition shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Cerrar Legajo / Volver a Búsqueda</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenEditHealth()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs transition shadow-sm"
              >
                <Edit3 className="w-4 h-4 text-indigo-600" />
                <span>Actualizar Antecedentes de Salud</span>
              </button>

              <button
                onClick={() => setNoteModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva Evolución Médica</span>
              </button>

              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs transition shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Ficha</span>
              </button>
            </div>
          </div>

          {/* Legal Confidentiality Active Session Strip */}
          <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-emerald-700 shrink-0" />
              <div>
                <span className="font-extrabold uppercase text-emerald-950 block">
                  Acceso Clínico Confidencial Registrado en Auditoría:
                </span>
                <span className="text-slate-600">
                  Usuario autorizante: <strong className="text-slate-900">{activeRecord.authorized_session.accessed_by}</strong> | Motivo declarado: <strong className="text-slate-900">{activeRecord.authorized_session.access_reason}</strong>
                </span>
              </div>
            </div>

            <span className="bg-emerald-200 text-emerald-900 font-mono text-[10px] font-bold px-2 py-1 rounded">
              {new Date(activeRecord.authorized_session.timestamp).toLocaleTimeString('es-AR')} hs
            </span>
          </div>

          {/* Patient Header Card */}
          <div className="bg-white rounded-2xl p-6 border-2 border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4 mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-wider text-slate-400 block">
                  Ficha de Salud Hospitalaria
                </span>
                <h2 className="text-2xl font-black text-slate-900">
                  {activeRecord.patient.last_name}, {activeRecord.patient.first_name}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs mt-1">
                  <span className="font-mono font-black text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    DNI: {activeRecord.patient.dni}
                  </span>
                  <span className="text-slate-600">
                    Teléfono: <strong>{activeRecord.patient.phone}</strong>
                  </span>
                  <span className="text-slate-600">
                    Cobertura: <strong>{activeRecord.patient.insurance_name || 'Hospital Público'}</strong> {activeRecord.patient.insurance_number ? `(Nº ${activeRecord.patient.insurance_number})` : ''}
                  </span>
                </div>
              </div>

              {/* Blood type and critical alert pill */}
              <div className="flex items-center gap-3">
                <div className="bg-rose-50 border-2 border-rose-300 rounded-xl px-4 py-2 text-center">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                    Grupo y Factor
                  </span>
                  <span className="block text-xl font-black text-rose-900 font-mono">
                    {activeRecord.health_record.blood_type || 'Sin registrar'}
                  </span>
                </div>
              </div>
            </div>

            {/* Critical Allergy Warning Banner (Patient Safety) */}
            {activeRecord.health_record.allergies ? (
              <div className="bg-rose-100/80 border-2 border-rose-400 rounded-xl p-3.5 text-xs text-rose-950 flex items-start gap-2.5 mb-4">
                <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="uppercase font-black text-rose-900 block tracking-wide">
                    ⚠️ ALERTA MÉDICA — ALERGIAS CONOCIDAS:
                  </strong>
                  <p className="font-bold text-sm text-rose-900 mt-0.5">
                    {activeRecord.health_record.allergies}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-500 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>No se han registrado alergias farmacológicas específicas.</span>
              </div>
            )}

            {/* Sub Tabs */}
            <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs font-bold">
              {[
                { id: 'summary', label: 'Antecedentes de Salud', icon: HeartPulse },
                { id: 'appointments', label: `Historial de Turnos (${activeRecord.appointments.length})`, icon: Calendar },
                { id: 'notes', label: `Evoluciones Médicas (${activeRecord.clinical_notes.length})`, icon: FileText },
                { id: 'access_logs', label: 'Registro de Accesos (Ley 25.326)', icon: History },
              ].map(t => {
                const Icon = t.icon;
                const isCur = activeSubTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveSubTab(t.id as any)}
                    className={`pb-3 px-3 flex items-center gap-1.5 transition border-b-2 whitespace-nowrap ${
                      isCur
                        ? 'border-indigo-600 text-indigo-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TAB CONTENT: SUMMARY / ANTECEDENTES */}
          {activeSubTab === 'summary' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Chronic conditions */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Activity className="w-4 h-4" />
                  <span>Patologías y Enfermedades Crónicas</span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 min-h-24 leading-relaxed">
                  {activeRecord.health_record.chronic_conditions ? (
                    <p className="font-medium whitespace-pre-wrap">{activeRecord.health_record.chronic_conditions}</p>
                  ) : (
                    <span className="text-slate-400 italic">Sin antecedentes de enfermedades crónicas registrados.</span>
                  )}
                </div>
              </div>

              {/* Habitual medication */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Pill className="w-4 h-4" />
                  <span>Medicación Habitual y Posología</span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 min-h-24 leading-relaxed">
                  {activeRecord.health_record.current_medication ? (
                    <p className="font-medium whitespace-pre-wrap">{activeRecord.health_record.current_medication}</p>
                  ) : (
                    <span className="text-slate-400 italic">No registra medicación continua.</span>
                  )}
                </div>
              </div>

              {/* Surgical history */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Stethoscope className="w-4 h-4" />
                  <span>Antecedentes Quirúrgicos e Intervenciones</span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 min-h-24 leading-relaxed">
                  {activeRecord.health_record.surgical_history ? (
                    <p className="font-medium whitespace-pre-wrap">{activeRecord.health_record.surgical_history}</p>
                  ) : (
                    <span className="text-slate-400 italic">Sin cirugías previas reportadas.</span>
                  )}
                </div>
              </div>

              {/* Family history & Emergency contact */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
                  <Phone className="w-4 h-4" />
                  <span>Contacto de Emergencia y Familiares</span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 min-h-24 space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[11px] font-semibold">Contacto en Urgencias:</span>
                    <span className="font-bold text-slate-900">
                      {activeRecord.health_record.emergency_contact_name || 'No especificado'}
                    </span>
                    {activeRecord.health_record.emergency_contact_phone && (
                      <span className="block font-mono text-emerald-800 font-bold">
                        Tel: {activeRecord.health_record.emergency_contact_phone}
                      </span>
                    )}
                  </div>
                  {activeRecord.health_record.family_history && (
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-slate-500 block text-[11px] font-semibold">Antecedentes Familiares:</span>
                      <p className="text-slate-700">{activeRecord.health_record.family_history}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: APPOINTMENTS HISTORY */}
          {activeSubTab === 'appointments' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-700">
                  Historial de Turnos Asignados en el Hospital Eva Perón
                </h4>
                <span className="text-xs text-slate-500">
                  Total: {activeRecord.appointments.length} turnos
                </span>
              </div>

              {activeRecord.appointments.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No registra solicitudes de turnos previas.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-white uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Fecha</th>
                        <th className="p-3">Turno #</th>
                        <th className="p-3">Código</th>
                        <th className="p-3">Especialista</th>
                        <th className="p-3">Especialidad</th>
                        <th className="p-3">Consultorio</th>
                        <th className="p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeRecord.appointments.map(a => (
                        <tr key={a.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900 capitalize">
                            {formatDateSpanish(a.appointment_date)}
                          </td>
                          <td className="p-3 font-black text-slate-900">
                            Nº {a.turn_number}
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-700">
                            {a.ticket_code}
                          </td>
                          <td className="p-3 font-medium text-slate-800">
                            Dr. {a.doctor_last}, {a.doctor_first}
                          </td>
                          <td className="p-3 text-emerald-700 font-semibold">
                            {a.specialty_name}
                          </td>
                          <td className="p-3 text-slate-600">
                            {a.consultorio || 'Consultorios'}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              a.status === 'confirmed'
                                ? 'bg-sky-100 text-sky-800'
                                : a.status === 'attended'
                                ? 'bg-emerald-100 text-emerald-800'
                                : a.status === 'absent'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {a.status === 'confirmed' ? 'Confirmado' : a.status === 'attended' ? 'Asistió' : a.status === 'absent' ? 'Ausente' : 'Cancelado'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: CLINICAL NOTES / EVOLUCIONES */}
          {activeSubTab === 'notes' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Evoluciones y Consultas Médicas Asentadas
                </h4>
                <button
                  onClick={() => setNoteModalOpen(true)}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Evolución</span>
                </button>
              </div>

              {activeRecord.clinical_notes.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 text-xs">
                  Aún no se han asentado evoluciones clínicas para este paciente en el sistema.
                  Haga clic en &ldquo;Agregar Evolución&rdquo; para registrar la atención de hoy.
                </div>
              ) : (
                activeRecord.clinical_notes.map(note => (
                  <div key={note.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-2.5">
                      <div>
                        <span className="text-xs font-black text-slate-900">
                          {note.author_name} ({note.author_license || 'Médico de Planta'})
                        </span>
                        <span className="text-[11px] text-emerald-700 font-semibold block">
                          Servicio: {note.specialty_name || 'Consulta Médica'}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {note.created_at}
                      </span>
                    </div>

                    {note.reason_for_visit && (
                      <p className="text-xs text-slate-600">
                        <strong>Motivo de consulta:</strong> {note.reason_for_visit}
                      </p>
                    )}

                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
                      {note.clinical_notes}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                      {note.diagnosis && (
                        <div className="bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200">
                          <strong className="text-emerald-900 block text-[11px] uppercase">Diagnóstico Clínico:</strong>
                          <span className="font-semibold text-slate-800">{note.diagnosis}</span>
                        </div>
                      )}
                      {note.treatment_plan && (
                        <div className="bg-sky-50/70 p-2.5 rounded-lg border border-sky-200">
                          <strong className="text-sky-900 block text-[11px] uppercase">Plan Terapéutico / Indicaciones:</strong>
                          <span className="font-semibold text-slate-800">{note.treatment_plan}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB CONTENT: ACCESS LOGS (LEY 25.326 TRANSPARENCY) */}
          {activeSubTab === 'access_logs' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200">
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-700">
                  Registro Inalterable de Accesos al Legajo de Salud (Ley 25.326 y Ley 26.529)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Auditoría obligatoria de cada consulta realizada a la historia clínica del paciente, con usuario, rol y fundamentación asistencial.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900 text-white uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Fecha y Hora</th>
                      <th className="p-3">Profesional / Usuario</th>
                      <th className="p-3">Rol</th>
                      <th className="p-3">Motivo Fundado Declarado</th>
                      <th className="p-3">Consentimiento</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[11px]">
                    {activeRecord.access_logs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="p-3 text-slate-500">{log.accessed_at}</td>
                        <td className="p-3 font-bold text-slate-900">{log.accessed_by}</td>
                        <td className="p-3 text-indigo-700">{log.user_role}</td>
                        <td className="p-3 text-slate-700 font-sans">{log.access_reason}</td>
                        <td className="p-3 text-emerald-700 font-bold">Constatado</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONFIDENTIALITY GATE MODAL (PREVIA AUTORIZACIÓN OBLIGATORIA) */}
      {selectedPatientForGate && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border-2 border-slate-300 relative animate-in fade-in zoom-in-95">
            <button
              onClick={() => setSelectedPatientForGate(null)}
              className="absolute right-4 top-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 bg-indigo-100 text-indigo-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Lock className="w-7 h-7" />
            </div>

            <h4 className="text-xl font-black text-slate-900 text-center tracking-tight">
              Protocolo de Acceso a Datos de Salud
            </h4>
            <p className="text-xs text-slate-500 text-center mt-1">
              Ley Nacional 26.529 de Derechos del Paciente & Ley 25.326 de Protección de Datos
            </p>

            {/* Target Patient Badge */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 my-4 text-xs">
              <span className="text-slate-500 block text-[11px] font-semibold">Legajo solicitado:</span>
              <span className="text-base font-black text-slate-900 block">
                {selectedPatientForGate.last_name}, {selectedPatientForGate.first_name}
              </span>
              <span className="font-mono text-indigo-800 font-bold text-xs">
                DNI: {selectedPatientForGate.dni}
              </span>
            </div>

            <form onSubmit={handleAuthorizeAccess} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Motivo de la consulta asistencial *
                </label>
                <select
                  value={accessReason}
                  onChange={e => setAccessReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  <option value="Atención médica programada en consultorio">Atención médica programada en consultorio</option>
                  <option value="Urgencia médica / Guardia">Urgencia médica / Guardia</option>
                  <option value="Revisión de antecedentes para prescripción o interconsulta">Revisión de antecedentes para prescripción o interconsulta</option>
                  <option value="Auditoría médica hospitalaria autorizada">Auditoría médica hospitalaria autorizada</option>
                  <option value="Gestión administrativa con consentimiento expreso del paciente">Gestión administrativa con consentimiento expreso del paciente</option>
                  <option value="Otro motivo debidamente justificado">Otro motivo debidamente justificado...</option>
                </select>
              </div>

              {accessReason === 'Otro motivo debidamente justificado' && (
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Especifique la justificación médica *
                  </label>
                  <input
                    type="text"
                    required
                    value={customReason}
                    onChange={e => setCustomReason(e.target.value)}
                    placeholder="Fundamentación..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              )}

              {/* Sworn confidentiality declaration */}
              <div className="bg-amber-50 border-2 border-amber-300 p-3.5 rounded-xl text-amber-950">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentVerified}
                    onChange={e => setConsentVerified(e.target.checked)}
                    className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4 shrink-0"
                  />
                  <span className="text-[11px] leading-relaxed font-semibold">
                    Declaro bajo juramento que actúo bajo el secreto profesional médico (Art. 156 Código Penal) y cuento con la debida justificación asistencial para acceder a la ficha de salud de este paciente.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedPatientForGate(null)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={authorizing || !consentVerified}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white font-black rounded-xl transition shadow flex items-center gap-1.5"
                >
                  {authorizing ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <Shield className="w-4 h-4" />
                  )}
                  <span>Autorizar y Abrir Legajo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT HEALTH BACKGROUND MODAL */}
      {editHealthModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="bg-slate-900 text-white p-5 flex justify-between items-center border-b-2 border-indigo-500">
              <h3 className="text-base font-black">
                Actualizar Antecedentes de Salud
              </h3>
              <button onClick={() => setEditHealthModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveHealthForm} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Grupo Sanguíneo y Factor Rh
                  </label>
                  <select
                    value={healthForm.blood_type}
                    onChange={e => setHealthForm({ ...healthForm, blood_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="">Seleccione grupo...</option>
                    <option value="0+ (Cero Positivo)">0+ (Cero Positivo)</option>
                    <option value="0- (Cero Negativo)">0- (Cero Negativo)</option>
                    <option value="A+ (A Positivo)">A+ (A Positivo)</option>
                    <option value="A- (A Negativo)">A- (A Negativo)</option>
                    <option value="B+ (B Positivo)">B+ (B Positivo)</option>
                    <option value="B- (B Negativo)">B- (B Negativo)</option>
                    <option value="AB+ (AB Positivo)">AB+ (AB Positivo)</option>
                    <option value="AB- (AB Negativo)">AB- (AB Negativo)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-rose-700 uppercase mb-1">
                    Alergias Conocidas (Fármacos / Alimentos)
                  </label>
                  <input
                    type="text"
                    value={healthForm.allergies}
                    onChange={e => setHealthForm({ ...healthForm, allergies: e.target.value })}
                    placeholder="Ej. Penicilina, Dipirona, AINES, Látex"
                    className="w-full px-3 py-2 border border-rose-300 rounded-xl bg-rose-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Enfermedades y Patologías Crónicas
                </label>
                <textarea
                  rows={2}
                  value={healthForm.chronic_conditions}
                  onChange={e => setHealthForm({ ...healthForm, chronic_conditions: e.target.value })}
                  placeholder="Ej. Hipertensión arterial esencial, Diabetes Mellitus Tipo 2, Asma bronquial..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Medicación Habitual Continua
                </label>
                <textarea
                  rows={2}
                  value={healthForm.current_medication}
                  onChange={e => setHealthForm({ ...healthForm, current_medication: e.target.value })}
                  placeholder="Ej. Enalapril 10mg/día, Levotiroxina 50mcg en ayunas, Metformina 850mg c/12hs..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Antecedentes Quirúrgicos y Traumatológicos
                </label>
                <input
                  type="text"
                  value={healthForm.surgical_history}
                  onChange={e => setHealthForm({ ...healthForm, surgical_history: e.target.value })}
                  placeholder="Ej. Apendicectomía (2015), Colecistectomía laparoscópica (2021)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Contacto de Emergencia (Nombre)
                  </label>
                  <input
                    type="text"
                    value={healthForm.emergency_contact_name}
                    onChange={e => setHealthForm({ ...healthForm, emergency_contact_name: e.target.value })}
                    placeholder="Ej. Marta Gómez (Cónyuge)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Teléfono de Emergencia
                  </label>
                  <input
                    type="tel"
                    value={healthForm.emergency_contact_phone}
                    onChange={e => setHealthForm({ ...healthForm, emergency_contact_phone: e.target.value })}
                    placeholder="Ej. 2932 451122"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditHealthModalOpen(false)}
                  className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-xl font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingHealth}
                  className="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow"
                >
                  {savingHealth ? 'Guardando...' : 'Guardar Antecedentes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW CLINICAL EVOLUTION NOTE MODAL */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="bg-slate-900 text-white p-5 flex justify-between items-center border-b-2 border-emerald-500">
              <h3 className="text-base font-black">
                Registrar Evolución / Consulta Médica
              </h3>
              <button onClick={() => setNoteModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveClinicalNote} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Servicio / Especialidad
                  </label>
                  <input
                    type="text"
                    required
                    value={noteForm.specialty_name}
                    onChange={e => setNoteForm({ ...noteForm, specialty_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase mb-1">
                    Motivo de Consulta
                  </label>
                  <input
                    type="text"
                    value={noteForm.reason_for_visit}
                    onChange={e => setNoteForm({ ...noteForm, reason_for_visit: e.target.value })}
                    placeholder="Ej. Control de tensión arterial, dolor articular..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Evolución Clínica y Examen Físico *
                </label>
                <textarea
                  required
                  rows={4}
                  value={noteForm.clinical_notes}
                  onChange={e => setNoteForm({ ...noteForm, clinical_notes: e.target.value })}
                  placeholder="Detallar signos vitales, estado general, hallazgos semiológicos y conducta adoptada..."
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-sans"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Diagnóstico Presuntivo o Definitivo
                </label>
                <input
                  type="text"
                  value={noteForm.diagnosis}
                  onChange={e => setNoteForm({ ...noteForm, diagnosis: e.target.value })}
                  placeholder="Ej. Hipertensión arterial compensada / Lumbociatalgia derecha"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Plan Terapéutico, Indicaciones y Próximo Control
                </label>
                <textarea
                  rows={2}
                  value={noteForm.treatment_plan}
                  onChange={e => setNoteForm({ ...noteForm, treatment_plan: e.target.value })}
                  placeholder="Ej. Mantener medicación habitual, solicitar laboratorio con perfil lipídico, control en 30 días..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-xl font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow"
                >
                  {savingNote ? 'Registrando...' : 'Asentar Evolución'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
