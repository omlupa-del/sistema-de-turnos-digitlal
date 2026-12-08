import React, { useState, useEffect } from 'react';
import { 
  X, Shield, FileText, AlertTriangle, CheckCircle2, HeartPulse, 
  Pill, Activity, Clock, Printer, Save, Stethoscope, User, Calendar, Edit3
} from 'lucide-react';
import { api } from '../../api.ts';
import { Appointment, AdminUser, PatientFullRecord } from '../../types.ts';

interface PatientMedicalRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment?: Appointment | null;
  patientId?: number | null;
  currentUser: AdminUser;
  onAppointmentAttended?: (appointmentId: number) => void;
  onNotice: (msg: string, type?: 'success' | 'error') => void;
}

export const PatientMedicalRecordModal: React.FC<PatientMedicalRecordModalProps> = ({
  isOpen,
  onClose,
  appointment,
  patientId,
  currentUser,
  onAppointmentAttended,
  onNotice
}) => {
  const [record, setRecord] = useState<PatientFullRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'evolution' | 'history' | 'background'>('evolution');

  // Consultation Note Form
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Background edit form
  const [isEditingBackground, setIsEditingBackground] = useState(false);
  const [backgroundForm, setBackgroundForm] = useState({
    blood_type: '',
    allergies: '',
    chronic_conditions: '',
    current_medication: '',
    surgical_history: '',
    family_history: '',
    emergency_contact_name: '',
    emergency_contact_phone: ''
  });
  const [savingBackground, setSavingBackground] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const pid = patientId || appointment?.patient_id;
      if (pid) {
        loadPatientRecord(pid);
      }
      setReasonForVisit(appointment ? `Consulta en ${appointment.specialty_name || 'Especialidades Médicas'}` : '');
      setClinicalNotes('');
      setDiagnosis('');
      setTreatmentPlan('');
      setIsEditingBackground(false);
    } else {
      setRecord(null);
    }
  }, [isOpen, appointment, patientId]);

  const loadPatientRecord = async (pid: number) => {
    setLoading(true);
    try {
      const data = await api.accessPatientHealthRecord(pid, {
        access_reason: `Atención médica en consultorio - ${appointment?.specialty_name || 'Hospital Eva Perón'}`,
        consent_verified: true
      });
      setRecord(data);
      if (data.health_record) {
        setBackgroundForm({
          blood_type: data.health_record.blood_type || '',
          allergies: data.health_record.allergies || '',
          chronic_conditions: data.health_record.chronic_conditions || '',
          current_medication: data.health_record.current_medication || '',
          surgical_history: data.health_record.surgical_history || '',
          family_history: data.health_record.family_history || '',
          emergency_contact_name: data.health_record.emergency_contact_name || '',
          emergency_contact_phone: data.health_record.emergency_contact_phone || ''
        });
      }
    } catch (err: any) {
      onNotice('Error al cargar la historia clínica: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEvolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient) return;
    if (!clinicalNotes.trim()) {
      onNotice('Debe redactar la evolución clínica de la consulta', 'error');
      return;
    }

    setSavingNote(true);
    try {
      await api.addClinicalNote(record.patient.id, {
        doctor_id: appointment?.doctor_id || null,
        appointment_id: appointment?.id || null,
        specialty_name: appointment?.specialty_name || 'Consulta Médica',
        reason_for_visit: reasonForVisit.trim(),
        clinical_notes: clinicalNotes.trim(),
        diagnosis: diagnosis.trim(),
        treatment_plan: treatmentPlan.trim(),
        author_license: `Dr/a. ${currentUser.full_name}`
      });

      // If associated with an appointment, mark as attended
      if (appointment) {
        await api.updateAppointmentStatus(appointment.id, 'attended');
        if (onAppointmentAttended) {
          onAppointmentAttended(appointment.id);
        }
      }

      onNotice('Evolución clínica guardada exitosamente y turno marcado como ATENDIDO');
      loadPatientRecord(record.patient.id);
      setActiveTab('history');
    } catch (err: any) {
      onNotice(err.message || 'Error al guardar la nota clínica', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveBackground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient) return;
    setSavingBackground(true);
    try {
      const res = await api.updatePatientHealthRecord(record.patient.id, backgroundForm);
      setRecord({
        ...record,
        health_record: res.health_record
      });
      setIsEditingBackground(false);
      onNotice('Antecedentes de salud actualizados correctamente');
    } catch (err: any) {
      onNotice(err.message || 'Error al actualizar antecedentes', 'error');
    } finally {
      setSavingBackground(false);
    }
  };

  if (!isOpen) return null;

  const patient = record?.patient;
  const hr = record?.health_record;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header Bar */}
        <div className="bg-slate-900 text-white px-5 py-4 border-b-2 border-indigo-500 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400">
                  Hospital Eva Perón · Ficha Médica e Historia Clínica Digital
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                  Ley 26.529
                </span>
              </div>
              <h3 className="text-lg font-black text-white">
                {patient ? `${patient.last_name}, ${patient.first_name}` : 'Cargando paciente...'}
                {patient && <span className="text-slate-400 font-mono font-normal text-sm ml-2">DNI: {patient.dni}</span>}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              title="Imprimir resumen clínico"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Patient Info Strip */}
        {patient && (
          <div className="bg-slate-50 border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between text-xs gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <span><strong>Teléfono:</strong> {patient.phone || 'No registrado'}</span>
              <span><strong>Cobertura:</strong> {patient.insurance_name || 'Hospital Público Municipal'}</span>
              {appointment && (
                <span className="text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                  Turno #{appointment.turn_number} · {appointment.ticket_code} ({appointment.time_slot || '08:00 hs'})
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-indigo-500" />
              <span>Médico Actuante: <strong>{currentUser.full_name}</strong></span>
            </div>
          </div>
        )}

        {/* Critical Health Alerts Banner (Allergies & Blood Type) */}
        {hr && (
          <div className="px-5 pt-3">
            <div className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              hr.allergies && hr.allergies.toLowerCase() !== 'ninguna' && hr.allergies.toLowerCase() !== 'no refiere'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  hr.allergies && hr.allergies.toLowerCase() !== 'ninguna' && hr.allergies.toLowerCase() !== 'no refiere'
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-emerald-600 text-white'
                }`}>
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider block">
                    {hr.allergies && hr.allergies.toLowerCase() !== 'ninguna' && hr.allergies.toLowerCase() !== 'no refiere'
                      ? '⚠️ ALERTA MÉDICA: ALERGIAS CONOCIDAS'
                      : 'ALERGIAS REGISTRADAS'}
                  </span>
                  <span className="font-extrabold text-xs sm:text-sm">
                    {hr.allergies || 'Sin alergias conocidas declaradas por el paciente'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-xl bg-white/80 border border-slate-300 shadow-xs">
                  🩸 Grupo: <strong>{hr.blood_type || 'No informado'}</strong>
                </span>
                {hr.chronic_conditions && (
                  <span className="px-2.5 py-1 rounded-xl bg-white/80 border border-slate-300 shadow-xs">
                    🩺 {hr.chronic_conditions}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Sub-Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 flex gap-2">
          <button
            onClick={() => setActiveTab('evolution')}
            className={`px-4 py-2 font-bold text-xs sm:text-sm rounded-t-xl transition flex items-center gap-2 border-b-2 ${
              activeTab === 'evolution'
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Consulta de Hoy (Evolución)</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 font-bold text-xs sm:text-sm rounded-t-xl transition flex items-center gap-2 border-b-2 ${
              activeTab === 'history'
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Historial Clínico Previo ({record?.clinical_notes?.length || 0})</span>
          </button>
          <button
            onClick={() => setActiveTab('background')}
            className={`px-4 py-2 font-bold text-xs sm:text-sm rounded-t-xl transition flex items-center gap-2 border-b-2 ${
              activeTab === 'background'
                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>Antecedentes Sanitarios Completos</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <span>Cargando expediente clínico...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: EVOLUCIÓN DE LA CONSULTA ACTUAL */}
              {activeTab === 'evolution' && (
                <form onSubmit={handleSaveEvolution} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-xs text-indigo-900 block">Registro de Acto Médico</span>
                      <span className="text-[11px] text-indigo-700">
                        {appointment?.specialty_name || 'Especialidad'} · Consultorio {appointment?.consultorio || '1'} · Fecha: {appointment?.appointment_date || new Date().toISOString().split('T')[0]}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-indigo-800">
                      Nº Turno: {appointment?.turn_number || '1'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Motivo de Consulta:
                    </label>
                    <input
                      type="text"
                      value={reasonForVisit}
                      onChange={e => setReasonForVisit(e.target.value)}
                      placeholder="Ej: Control evolutivo, dolor articular, renovación de recetas..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Evolución Clínica y Examen Físico: <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={clinicalNotes}
                      onChange={e => setClinicalNotes(e.target.value)}
                      placeholder="Anamnesis, signos vitales (TA, FC, Tº), examen semiológico y consideraciones médicas..."
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 outline-hidden font-sans"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Diagnóstico (CIE-10 o Clínico):
                      </label>
                      <input
                        type="text"
                        value={diagnosis}
                        onChange={e => setDiagnosis(e.target.value)}
                        placeholder="Ej: Hipertensión arterial esencial / Lumbalgia mecánica..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Indicaciones Farmacológicas / Recetas / Estudios:
                      </label>
                      <input
                        type="text"
                        value={treatmentPlan}
                        onChange={e => setTreatmentPlan(e.target.value)}
                        placeholder="Ej: Enalapril 10mg c/12hs, solicitar laboratorio completo..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500">
                      Al guardar, la información se incorpora inalterable a la historia clínica del Hospital Eva Perón.
                    </span>

                    <button
                      type="submit"
                      disabled={savingNote}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md hover:shadow-emerald-600/20 disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingNote ? 'Guardando...' : 'Guardar Evolución y Finalizar Consulta (Marcar Atendido)'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: HISTORIAL DE CONSULTAS ANTERIORES */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {record?.clinical_notes && record.clinical_notes.length > 0 ? (
                    record.clinical_notes.map((note) => (
                      <div key={note.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{note.specialty_name || 'Consulta Médica'}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{note.author_license || note.author_name}</span>
                          </div>
                          <span className="text-slate-500 font-mono text-[11px]">
                            {new Date(note.created_at).toLocaleString('es-AR')}
                          </span>
                        </div>

                        {note.reason_for_visit && (
                          <div className="text-xs">
                            <strong className="text-slate-700">Motivo:</strong>{' '}
                            <span className="text-slate-800">{note.reason_for_visit}</span>
                          </div>
                        )}

                        <div className="text-xs text-slate-800 whitespace-pre-wrap bg-slate-50 p-3 rounded-xl border border-slate-200">
                          {note.clinical_notes}
                        </div>

                        {(note.diagnosis || note.treatment_plan) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                            {note.diagnosis && (
                              <div className="p-2 rounded-lg bg-sky-50 border border-sky-100 text-sky-900">
                                <strong>Diagnóstico:</strong> {note.diagnosis}
                              </div>
                            )}
                            {note.treatment_plan && (
                              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-900">
                                <strong>Tratamiento:</strong> {note.treatment_plan}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="py-8 text-center text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <span>No hay notas clínicas anteriores registradas en este centro para el paciente.</span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ANTECEDENTES SANITARIOS */}
              {activeTab === 'background' && (
                <div className="space-y-4">
                  {!isEditingBackground ? (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h4 className="font-bold text-sm text-slate-900">Antecedentes Médicos y Patológicos</h4>
                        <button
                          onClick={() => setIsEditingBackground(true)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Actualizar Antecedentes</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Grupo y Factor Sanguíneo</span>
                          <span className="font-extrabold text-slate-900 text-sm">{hr?.blood_type || 'No especificado'}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Alergias a Fármacos o Sustancias</span>
                          <span className="font-extrabold text-slate-900 text-sm">{hr?.allergies || 'Ninguna referida'}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Patologías Crónicas</span>
                          <span className="text-slate-800">{hr?.chronic_conditions || 'Sin antecedentes crónicos registrados'}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Medicación Habitual</span>
                          <span className="text-slate-800">{hr?.current_medication || 'No toma medicación fija'}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Cirugías Previas</span>
                          <span className="text-slate-800">{hr?.surgical_history || 'No refiere intervenciones quirúrgicas'}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Antecedentes Familiares</span>
                          <span className="text-slate-800">{hr?.family_history || 'Sin datos de relevancia'}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveBackground} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 uppercase mb-1">Grupo Sanguíneo:</label>
                          <input
                            type="text"
                            value={backgroundForm.blood_type}
                            onChange={e => setBackgroundForm({ ...backgroundForm, blood_type: e.target.value })}
                            placeholder="Ej: 0+, A+, B-, etc."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 uppercase mb-1">Alergias:</label>
                          <input
                            type="text"
                            value={backgroundForm.allergies}
                            onChange={e => setBackgroundForm({ ...backgroundForm, allergies: e.target.value })}
                            placeholder="Ej: Penicilina, Iodo, Dipirona..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-700 uppercase mb-1">Enfermedades Crónicas:</label>
                          <input
                            type="text"
                            value={backgroundForm.chronic_conditions}
                            onChange={e => setBackgroundForm({ ...backgroundForm, chronic_conditions: e.target.value })}
                            placeholder="Ej: Hipertensión, Diabetes Tipo 2, Asma..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-700 uppercase mb-1">Medicación Actual:</label>
                          <input
                            type="text"
                            value={backgroundForm.current_medication}
                            onChange={e => setBackgroundForm({ ...backgroundForm, current_medication: e.target.value })}
                            placeholder="Ej: Losartán 50mg, Levotiroxina 75mcg..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 uppercase mb-1">Cirugías Previas:</label>
                          <input
                            type="text"
                            value={backgroundForm.surgical_history}
                            onChange={e => setBackgroundForm({ ...backgroundForm, surgical_history: e.target.value })}
                            placeholder="Ej: Apendicectomía 2018..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 uppercase mb-1">Antecedentes Familiares:</label>
                          <input
                            type="text"
                            value={backgroundForm.family_history}
                            onChange={e => setBackgroundForm({ ...backgroundForm, family_history: e.target.value })}
                            placeholder="Ej: Madre diabética, padre cardiopatía..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-3">
                        <button
                          type="button"
                          onClick={() => setIsEditingBackground(false)}
                          className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingBackground}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                        >
                          {savingBackground ? 'Guardando...' : 'Guardar Antecedentes'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500 text-[11px]">
            Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo; · Calle Uriburu 650, Punta Alta
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-300 hover:bg-slate-400 text-slate-800 rounded-xl font-bold transition"
          >
            Cerrar Ficha
          </button>
        </div>
      </div>
    </div>
  );
};
