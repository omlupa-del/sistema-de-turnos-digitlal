import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, User, Calendar as CalendarIcon, Clock, CheckCircle2, 
  AlertCircle, AlertTriangle, ArrowRight, ArrowLeft, Search, MapPin, 
  ShieldCheck, Info, ChevronRight, X, Play, FileText, LayoutGrid, ListFilter,
  Camera, Sparkles
} from 'lucide-react';
import { api } from '../api.ts';
import { Specialty, Doctor, DayAvailability, DoctorAvailabilityResponse } from '../types.ts';
import { ReceiptView } from './ReceiptView.tsx';
import { SpecialtyCollapsibleSelector } from './SpecialtyCollapsibleSelector.tsx';
import { DniScannerModal } from './DniScannerModal.tsx';
import { HospitalDoorFacade } from './HospitalDoorFacade.tsx';
import { formatDniDisplay } from '../utils/dniParser.ts';
import { 
  getSpecialtyMeta, 
  normalizeSearchText, 
  matchesSearchText, 
  getSpecialtyKeywords 
} from '../utils/specialtyHelpers.ts';

interface BookingWizardProps {
  onLookupClick: () => void;
  textSize: 'normal' | 'large' | 'xl';
  onOpenPresentation?: () => void;
  onOpenFlyer?: () => void;
  onFinishBookingVisit?: () => void;
  autoOpenDoor?: boolean;
}

export const BookingWizard: React.FC<BookingWizardProps> = ({ 
  onLookupClick, 
  textSize,
  onOpenPresentation,
  onOpenFlyer,
  onFinishBookingVisit,
  autoOpenDoor = true
}) => {
  // Wizard steps: 1: Especialidad, 2: Profesional, 3: Fecha y Cupo, 4: Datos del Paciente, 5: Confirmado
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Data states
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState<Specialty | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [availabilityData, setAvailabilityData] = useState<DoctorAvailabilityResponse | null>(null);
  const [selectedDateObj, setSelectedDateObj] = useState<DayAvailability | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    dni: '',
    phone: '',
    email: '',
    insuranceName: 'Hospital Público (Sin cobertura)',
    insuranceNumber: '',
    notes: ''
  });

  // UI state
  const [searchSpecialty, setSearchSpecialty] = useState('');
  const [specialtyViewMode, setSpecialtyViewMode] = useState<'collapsible' | 'grid'>('collapsible');
  const [loading, setLoading] = useState<boolean>(false);
  const [bookingLoading, setBookingLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<any | null>(null);
  const [isDniScannerOpen, setIsDniScannerOpen] = useState<boolean>(false);
  const [dniScanSuccessBadge, setDniScanSuccessBadge] = useState<{ name: string; dni: string; insurance?: string } | null>(null);

  const handleDniDetected = (data: {
    dni: string;
    firstName: string;
    lastName: string;
    phone?: string;
    email?: string;
    insuranceName?: string;
    insuranceNumber?: string;
    notes?: string;
  }) => {
    setFormData(prev => ({
      ...prev,
      dni: data.dni,
      firstName: data.firstName || prev.firstName,
      lastName: data.lastName || prev.lastName,
      phone: data.phone || prev.phone,
      email: data.email || prev.email,
      insuranceName: data.insuranceName || prev.insuranceName,
      insuranceNumber: data.insuranceNumber || prev.insuranceNumber,
      notes: data.notes || prev.notes
    }));

    setDniScanSuccessBadge({
      name: `${data.firstName} ${data.lastName}`.trim(),
      dni: data.dni,
      insurance: data.insuranceName
    });
    setError(null);
  };

  // Load specialties on mount
  useEffect(() => {
    loadSpecialties();
  }, []);

  const loadSpecialties = async () => {
    setLoading(true);
    try {
      const data = await api.getSpecialties();
      setSpecialties(data);
    } catch (err: any) {
      setError('Error al conectar con la base del hospital: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSpecialty = async (spec: Specialty) => {
    setSelectedSpecialty(spec);
    setSelectedDoctor(null);
    setSelectedDateObj(null);
    setAvailabilityData(null);
    setError(null);
    setLoading(true);
    try {
      const docs = await api.getDoctors(spec.id);
      setDoctors(docs);
      if (docs.length === 1) {
        handleSelectDoctor(docs[0]);
      } else {
        setCurrentStep(2);
      }
    } catch (err: any) {
      setError('Error al recuperar especialistas: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDoctor = async (doc: Doctor) => {
    setSelectedDoctor(doc);
    setSelectedDateObj(null);
    setError(null);
    setLoading(true);
    try {
      const avail = await api.getDoctorAvailability(doc.id);
      setAvailabilityData(avail);
      if (avail.upcoming_available.length > 0) {
        setSelectedDateObj(avail.upcoming_available[0]);
      }
      setCurrentStep(3);
    } catch (err: any) {
      setError('Error al consultar agenda: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDate = (day: DayAvailability) => {
    if (!day.is_work_day || day.is_blocked || day.is_exhausted) {
      return;
    }
    setSelectedDateObj(day);
    setError(null);
  };

  const handleProceedToForm = () => {
    if (!selectedDateObj) {
      setError('Seleccione una fecha con cupos disponibles.');
      return;
    }
    setCurrentStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor || !selectedDateObj) return;

    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.dni.trim() || !formData.phone.trim()) {
      setError('Complete los campos obligatorios señalados con asterisco (*).');
      return;
    }

    const cleanDni = formData.dni.replace(/[.\s-]/g, '');
    if (cleanDni.length < 6 || cleanDni.length > 9) {
      setError('DNI inválido. Ingrese entre 6 y 9 dígitos numéricos.');
      return;
    }

    setBookingLoading(true);
    setError(null);
    try {
      const result = await api.bookAppointment({
        doctor_id: selectedDoctor.id,
        appointment_date: selectedDateObj.date,
        first_name: formData.firstName,
        last_name: formData.lastName,
        dni: cleanDni,
        phone: formData.phone,
        email: formData.email,
        insurance_name: formData.insuranceName,
        insurance_number: formData.insuranceNumber,
        notes: formData.notes
      });

      setConfirmedAppointment(result.appointment);
      setCurrentStep(5);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      if (err.message && err.message.includes('agotado')) {
        const avail = await api.getDoctorAvailability(selectedDoctor.id).catch(() => null);
        if (avail) setAvailabilityData(avail);
      }
      setError(err.message || 'No se pudo reservar el turno solicitado');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleReset = () => {
    setCurrentStep(1);
    setSelectedSpecialty(null);
    setSelectedDoctor(null);
    setSelectedDateObj(null);
    setAvailabilityData(null);
    setConfirmedAppointment(null);
    setError(null);
    setFormData({
      firstName: '',
      lastName: '',
      dni: '',
      phone: '',
      email: '',
      insuranceName: 'Hospital Público (Sin cobertura)',
      insuranceNumber: '',
      notes: ''
    });
  };

  const formatDateSpanish = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-AR', {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });
  };

  const filteredSpecialties = specialties.filter(s => {
    const q = normalizeSearchText(searchSpecialty);
    if (!q) return true;
    const meta = getSpecialtyMeta(s.name);
    const keywords = getSpecialtyKeywords(s.name);
    return (
      matchesSearchText(s.name, q) ||
      matchesSearchText(s.description, q) ||
      matchesSearchText(keywords, q) ||
      matchesSearchText(meta.scheduleText, q) ||
      matchesSearchText(meta.category, q)
    );
  });

  if (currentStep === 5 && confirmedAppointment) {
    return (
      <ReceiptView
        appointment={confirmedAppointment}
        onNewBooking={handleReset}
        onCancelled={() => handleReset()}
        onFinishVisit={() => {
          handleReset();
          onFinishBookingVisit?.();
        }}
      />
    );
  }

  return (
    <div className={`max-w-6xl mx-auto px-6 py-8 ${textSize === 'xl' ? 'text-lg' : textSize === 'large' ? 'text-base' : 'text-sm'}`}>
      {/* Institutional Hero Section with Authentic Hospital Facade */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm mb-8 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-3">
              <span>Partido de Coronel Rosales</span>
              <span aria-hidden="true">·</span>
              <span>Punta Alta, Buenos Aires</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-bold">Atención Pública Oficial</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;
            </h1>

            <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
              Sistema digital para la programación y reserva transparente de turnos médicos por especialista. 
              Garantiza equidad en el acceso ciudadano con cupos regulados en tiempo real.
            </p>

            {/* Pitch Presentation and Official Flyer Action Row */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {onOpenPresentation && (
                <button
                  type="button"
                  onClick={onOpenPresentation}
                  className="px-4 py-2.5 rounded-2xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition"
                >
                  <Play className="w-4 h-4 fill-current text-sky-200" />
                  <span>Ver Video Explicativo / Presentación</span>
                </button>
              )}

              {onOpenFlyer && (
                <button
                  type="button"
                  onClick={onOpenFlyer}
                  className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm flex items-center gap-2 border border-slate-300 transition"
                >
                  <CalendarIcon className="w-4 h-4 text-slate-600" />
                  <span>Cronograma Oficial de Turnos</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
            <div>
              <span className="font-bold text-slate-900 block mb-0.5">Norma Asistencial de Cupo:</span>
              <p className="leading-snug">
                Máximo de <strong className="text-slate-900 tabular-nums">20 turnos diarios</strong> por profesional médico para asegurar una consulta clínica exhaustiva.
              </p>
            </div>
            <div>
              <span className="font-bold text-slate-900 block mb-0.5">Cierre y Reasignación:</span>
              <p className="leading-snug">
                Al completarse el turno 20 se inhabilita la jornada y se ofrecen automáticamente las próximas fechas disponibles.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Hospital Facade with Automatic Smart Sliding Doors */}
        <div className="lg:col-span-5 relative min-h-80 lg:min-h-full bg-slate-950 overflow-hidden">
          <HospitalDoorFacade
            variant="desktop"
            autoOpenReady={autoOpenDoor}
          />
        </div>
      </div>

      {/* Step Navigation Bar */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200 mb-8 shadow-xs">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {[
            { step: 1, label: 'Especialidad', active: currentStep >= 1, current: currentStep === 1 },
            { step: 2, label: 'Especialista', active: currentStep >= 2, current: currentStep === 2 },
            { step: 3, label: 'Fecha y Cupo', active: currentStep >= 3, current: currentStep === 3 },
            { step: 4, label: 'Datos del Paciente', active: currentStep >= 4, current: currentStep === 4 },
            { step: 5, label: 'Comprobante', active: currentStep >= 5, current: currentStep === 5 },
          ].map(item => (
            <div 
              key={item.step} 
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                item.current
                  ? 'bg-slate-900 text-white'
                  : item.active
                  ? 'text-slate-800 bg-slate-100'
                  : 'text-slate-400'
              }`}
            >
              <span className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold ${
                item.current ? 'bg-emerald-500 text-white' : item.active ? 'bg-slate-300 text-slate-800' : 'bg-slate-200 text-slate-500'
              }`}>
                {item.step}
              </span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* System Warning Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-bold text-rose-900 text-xs sm:text-sm">Notificación Asistencial</h4>
            <p className="text-xs text-rose-800 mt-0.5">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STEP 1: SELECT SPECIALTY */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  01. Seleccione el Servicio o Especialidad Médica
                </h2>
                <span className="text-xs font-bold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-full border border-sky-200">
                  34 especialidades oficiales
                </span>
              </div>
              <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                Búsqueda directa instantánea o despliegue con flecha según los días del cronograma hospitalario.
              </p>
            </div>

            {/* View Mode Toggle Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSpecialtyViewMode(prev => prev === 'collapsible' ? 'grid' : 'collapsible')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 hover:bg-slate-100 text-slate-700 flex items-center gap-2 transition shadow-xs"
              >
                {specialtyViewMode === 'collapsible' ? (
                  <>
                    <LayoutGrid className="w-4 h-4 text-slate-600" />
                    <span>Ver en cuadrícula completa</span>
                  </>
                ) : (
                  <>
                    <ListFilter className="w-4 h-4 text-sky-700" />
                    <span>Vista desplegable con buscador</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-20 bg-slate-100 animate-pulse rounded-2xl"></div>
              <div className="h-64 bg-slate-50 animate-pulse rounded-2xl"></div>
            </div>
          ) : specialtyViewMode === 'collapsible' ? (
            /* COMPACT COLLAPSIBLE DROPDOWN WITH REAL-TIME SEARCH (User's requested feature) */
            <div className="max-w-3xl mx-auto space-y-4">
              <SpecialtyCollapsibleSelector
                specialties={specialties}
                selectedSpecialty={selectedSpecialty}
                onSelectSpecialty={(spec) => handleSelectSpecialty(spec)}
                variant="desktop"
                defaultOpen={true}
              />

              <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-2xl flex items-start gap-3 text-xs text-sky-950">
                <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Norma del Hospital Municipal Eva Perón:
                  </p>
                  <p className="text-slate-600">
                    Al seleccionar o tipear la especialidad, se desplegarán inmediatamente los médicos disponibles con sus cupos garantizados en tiempo real (hasta 20 turnos diarios).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* FULL GRID CATALOG VIEW */
            <div className="space-y-4">
              <div className="relative w-full max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchSpecialty}
                  onChange={e => setSearchSpecialty(e.target.value)}
                  placeholder="Buscar especialidad por nombre..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                />
              </div>

              {filteredSpecialties.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
                  <p className="text-slate-500 text-xs sm:text-sm">No se encontraron servicios que coincidan con la búsqueda.</p>
                  <button
                    onClick={() => setSearchSpecialty('')}
                    className="mt-3 px-4 py-1.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                  >
                    Restablecer lista completa
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSpecialties.map(spec => (
                    <button
                      key={spec.id}
                      onClick={() => handleSelectSpecialty(spec)}
                      className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-800 text-left transition-all shadow-xs hover:shadow-md flex flex-col justify-between group"
                    >
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-3 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                          <Stethoscope className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-base text-slate-900 group-hover:text-emerald-800 transition-colors">
                          {spec.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {spec.description || 'Atención programada por especialistas de planta hospitalaria.'}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="font-medium">
                          {spec.active_doctors_count ? `${spec.active_doctors_count} profesional${spec.active_doctors_count > 1 ? 'es' : ''}` : 'Planta médica activa'}
                        </span>
                        <span className="font-bold text-slate-800 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          Continuar <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: SELECT DOCTOR */}
      {currentStep === 2 && selectedSpecialty && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <button
                onClick={() => setCurrentStep(1)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Volver a Especialidades
              </button>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                02. Profesionales de {selectedSpecialty.name}
              </h2>
              <p className="text-slate-500 text-xs sm:text-sm">
                Seleccione el profesional para visualizar su agenda y cupos habilitados.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map(n => (
                <div key={n} className="h-40 bg-slate-100 animate-pulse rounded-2xl"></div>
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl p-8 text-center border border-slate-200">
              <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto mb-2" />
              <h3 className="font-bold text-slate-800 text-base">Sin disponibilidad momentánea</h3>
              <p className="text-slate-600 text-xs mt-1 max-w-md mx-auto">
                No hay profesionales de planta con agenda abierta en este momento para {selectedSpecialty.name}.
              </p>
              <button
                onClick={() => setCurrentStep(1)}
                className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
              >
                Elegir otra especialidad
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {doctors.map(doc => (
                <div
                  key={doc.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-slate-800 transition-all shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 font-bold border border-slate-200">
                          <User className="w-5 h-5 text-slate-700" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-slate-900">
                            Dr. {doc.first_name} {doc.last_name}
                          </h3>
                          <span className="text-xs text-slate-500 block">
                            Matrícula: {doc.license_number}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        Cupo: {doc.max_daily_quota} / día
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{doc.consultorio || 'Consultorios Externos'}</span>
                      </div>

                      {doc.schedules && doc.schedules.length > 0 && (
                        <div className="flex items-start gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold text-slate-700">Días de atención: </span>
                            {doc.schedules.map((s, idx) => {
                              const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
                              return (
                                <span key={idx} className="mr-2 inline-block bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[11px] font-mono">
                                  {dayNames[s.day_of_week]}: {s.start_time} - {s.end_time}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {doc.patient_instructions && (
                        <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-200">
                          &ldquo;{doc.patient_instructions}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleSelectDoctor(doc)}
                    className="mt-4 w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition shadow-sm flex items-center justify-center gap-2"
                  >
                    <span>Ver Fechas y Cupos Disponibles</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STEP 3: SELECT DATE & AVAILABILITY (THE 20-TURNO CAPACITY RULE) */}
      {currentStep === 3 && selectedDoctor && availabilityData && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <button
                onClick={() => setCurrentStep(2)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Volver a Especialistas
              </button>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                03. Disponibilidad de Fechas y Cupos Diarios
              </h2>
              <div className="text-xs text-slate-600 mt-0.5 flex items-center gap-2">
                <span>Especialista: <strong>Dr. {selectedDoctor.first_name} {selectedDoctor.last_name}</strong></span>
                <span aria-hidden="true">·</span>
                <span>{selectedDoctor.specialty_name}</span>
              </div>
            </div>

            <div className="bg-slate-100 border border-slate-200 px-3.5 py-2 rounded-xl text-xs text-slate-700 flex items-center gap-2">
              <Info className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                Límite de <strong className="tabular-nums">{selectedDoctor.max_daily_quota} turnos</strong> por jornada para garantizar calidad asistencial.
              </span>
            </div>
          </div>

          {/* Quick recommendations: Next available dates */}
          {availabilityData.upcoming_available.length > 0 && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-900 flex items-center gap-1.5 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Próximas fechas habilitadas con cupos disponibles:
              </span>
              <div className="flex flex-wrap gap-2">
                {availabilityData.upcoming_available.map(day => (
                  <button
                    key={day.date}
                    onClick={() => handleSelectDate(day)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                      selectedDateObj?.date === day.date
                        ? 'bg-emerald-800 text-white shadow-sm ring-2 ring-emerald-400'
                        : 'bg-white text-emerald-950 hover:bg-emerald-100 border border-emerald-300'
                    }`}
                  >
                    <span className="capitalize">{formatDateSpanish(day.date)}</span>
                    <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.2 rounded text-[11px] font-mono tabular-nums">
                      {day.available_count} cupos
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Availability Grid */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wide mb-3 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-slate-600" />
              Calendario de Fechas para Consulta:
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {availabilityData.days.slice(0, 30).map(day => {
                const isSelected = selectedDateObj?.date === day.date;

                // Case 1: Exhausted
                if (day.is_exhausted) {
                  return (
                    <div
                      key={day.date}
                      className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 text-slate-500 flex flex-col justify-between"
                      title="Se han agotado los turnos disponibles para este especialista durante el día de hoy"
                    >
                      <div>
                        <span className="text-xs font-bold text-slate-800 capitalize block">
                          {formatDateSpanish(day.date)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {day.date}
                        </span>
                      </div>
                      <div className="mt-2 pt-2 border-t border-rose-100">
                        <span className="text-[10px] font-bold text-rose-800 uppercase block">
                          Agotado ({day.max_quota}/{day.max_quota})
                        </span>
                        <span className="text-[10px] text-rose-700">Sin cupos</span>
                      </div>
                    </div>
                  );
                }

                // Case 2: Blocked
                if (day.is_blocked) {
                  return (
                    <div
                      key={day.date}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 flex flex-col justify-between"
                      title={`No disponible: ${day.block_reason || 'Fecha bloqueada'}`}
                    >
                      <div>
                        <span className="text-xs font-semibold text-slate-600 capitalize block">
                          {formatDateSpanish(day.date)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {day.date}
                        </span>
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-200 text-[10px] text-slate-500">
                        <span className="font-semibold block">{day.block_reason || 'Feriado / Asueto'}</span>
                      </div>
                    </div>
                  );
                }

                // Case 3: Doctor doesn't work this weekday
                if (!day.is_work_day) {
                  return (
                    <div
                      key={day.date}
                      className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 text-slate-300 hidden sm:flex flex-col justify-between"
                    >
                      <div>
                        <span className="text-xs text-slate-400 capitalize block">
                          {formatDateSpanish(day.date)}
                        </span>
                        <span className="text-[10px] text-slate-300 font-mono">
                          {day.date}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-2">Sin atención</span>
                    </div>
                  );
                }

                // Case 4: Available
                const isFewLeft = day.available_count <= 4;
                return (
                  <button
                    key={day.date}
                    onClick={() => handleSelectDate(day)}
                    className={`p-3 rounded-xl border text-left transition-all shadow-xs flex flex-col justify-between ${
                      isSelected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : isFewLeft
                        ? 'border-amber-300 bg-amber-50/40 hover:border-amber-500'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div>
                      <span className={`text-xs font-bold capitalize block ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {formatDateSpanish(day.date)}
                      </span>
                      <span className={`text-[10px] font-mono ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                        {day.date}
                      </span>
                      {day.schedule && (
                        <span className={`text-[10px] block mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {day.schedule.start_time} - {day.schedule.end_time}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono tabular-nums ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : isFewLeft
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-50 text-emerald-800'
                      }`}>
                        {day.available_count} cupos
                      </span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Reference Legend */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Referencias:</span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-500"></span>
                Cupos disponibles
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-500"></span>
                Últimos cupos
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-rose-500"></span>
                Agotado (20 turnos alcanzados)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-slate-300"></span>
                No laborable / Feriado
              </span>
            </div>
          </div>

          {/* Selected Date Confirmation Strip */}
          {selectedDateObj ? (
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-400 block font-medium">
                  Fecha seleccionada para la consulta médica:
                </span>
                <h3 className="text-xl font-bold capitalize text-white">
                  {formatDateSpanish(selectedDateObj.date)} ({selectedDateObj.date})
                </h3>
                <span className="text-xs text-emerald-400 font-medium mt-0.5 block font-mono tabular-nums">
                  Disponibles: {selectedDateObj.available_count} de {selectedDateObj.max_quota} turnos
                </span>
              </div>

              <button
                onClick={handleProceedToForm}
                className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 shrink-0"
              >
                <span>Completar Datos del Paciente</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="bg-slate-100 p-4 rounded-xl text-center text-xs text-slate-500">
              Seleccione una fecha disponible para continuar con la reserva.
            </div>
          )}
        </div>
      )}

      {/* STEP 4: PATIENT FORM */}
      {currentStep === 4 && selectedDoctor && selectedDateObj && (
        <div className="space-y-6">
          <button
            onClick={() => setCurrentStep(3)}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al Calendario
          </button>

          {/* Summary Strip */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xs border border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 block">
              Resumen de la Consulta Programada
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
              <div>
                <span className="text-slate-400 block text-xs">Especialidad:</span>
                <span className="font-bold">{selectedSpecialty?.name}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-xs">Especialista:</span>
                <span className="font-bold">Dr. {selectedDoctor.first_name} {selectedDoctor.last_name}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-xs">Fecha:</span>
                <span className="font-bold text-emerald-400 capitalize">
                  {formatDateSpanish(selectedDateObj.date)}
                </span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs">
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  04. Datos del Paciente
                </h2>
                <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                  Ingrese los datos de filiación del paciente para la emisión del comprobante oficial de turno.
                </p>
              </div>

              {/* Fast Camera DNI Scan Button */}
              <button
                type="button"
                onClick={() => setIsDniScannerOpen(true)}
                className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition border border-slate-700 group shrink-0"
              >
                <div className="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Camera className="w-3.5 h-3.5" />
                </div>
                <span>Escanear DNI con Cámara</span>
                <span className="text-[10px] font-extrabold uppercase tracking-wide bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full">
                  Auto-completar
                </span>
              </button>
            </div>

            {/* Feature Highlight Callout */}
            <div className="p-4 bg-gradient-to-r from-sky-50/80 via-emerald-50/40 to-slate-50 border border-sky-200/80 rounded-2xl mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                      Validación y Pre-Completado de Identidad
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 border border-sky-300">
                      Norma Hospital Eva Perón
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Utilice la cámara de su teléfono o computadora para leer el código de barras (PDF417) del DNI argentino y rellenar automáticamente la ficha médica.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDniScannerOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs transition flex items-center justify-center gap-1.5 border border-sky-300 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-700" />
                <span>Activar Escáner</span>
              </button>
            </div>

            {/* DNI Scan Success Feedback Banner */}
            {dniScanSuccessBadge && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl mb-6 flex items-start justify-between gap-3 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-950">
                    <span className="font-bold block text-sm text-emerald-900">
                      ¡DNI escaneado y validado en tiempo real!
                    </span>
                    <p className="text-emerald-800 mt-0.5">
                      Paciente: <strong className="text-emerald-950">{dniScanSuccessBadge.name}</strong> · DNI: <strong className="font-mono text-emerald-950">{formatDniDisplay(dniScanSuccessBadge.dni)}</strong>
                      {dniScanSuccessBadge.insurance && (
                        <span> · Cobertura: <strong className="text-emerald-950">{dniScanSuccessBadge.insurance}</strong></span>
                      )}
                    </p>
                    <span className="text-[11px] text-emerald-700 block mt-1">
                      Los campos del formulario se completaron automáticamente para acelerar la atención administrativa.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDniScanSuccessBadge(null)}
                  className="text-emerald-500 hover:text-emerald-800 p-1 rounded-lg"
                  title="Ocultar aviso"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitBooking} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Nombre(s) del Paciente *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="Ej. Juan Carlos"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Apellido(s) del Paciente *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="Ej. González"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    DNI del Paciente (Sin puntos) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={9}
                    value={formData.dni}
                    onChange={e => setFormData({ ...formData, dni: e.target.value.replace(/\D/g, '') })}
                    placeholder="Ej. 35123456"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Documento Nacional de Identidad para acreditación en Mesa de Entradas.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Teléfono Celular de Contacto *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="Ej. 2932 456789"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Para avisos o reprogramaciones hospitalarias.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Cobertura de Salud / Obra Social
                  </label>
                  <select
                    value={formData.insuranceName}
                    onChange={e => setFormData({ ...formData, insuranceName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  >
                    <option value="Hospital Público (Sin cobertura)">Hospital Público (Atención Gratuita / Sin cobertura)</option>
                    <option value="PAMI">PAMI</option>
                    <option value="IOMA">IOMA</option>
                    <option value="OSECAC">OSECAC</option>
                    <option value="OSDE">OSDE</option>
                    <option value="Swiss Medical">Swiss Medical</option>
                    <option value="PROFE / Incluir Salud">PROFE / Incluir Salud</option>
                    <option value="Otra Obra Social">Otra Obra Social / Prepaga</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Número de Afiliado (Opcional)
                  </label>
                  <input
                    type="text"
                    value={formData.insuranceNumber}
                    onChange={e => setFormData({ ...formData, insuranceNumber: e.target.value })}
                    placeholder="Opcional"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Motivo de la consulta o estudios previos (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Ej. Control periódico, renovación de recetas, dolor lumbar..."
                  className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-slate-800 focus:outline-none"
                ></textarea>
              </div>

              {/* Confidentiality note */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600 leading-relaxed">
                <strong>Protección de Datos Sanitarios:</strong> La información suministrada se resguarda bajo la Ley Nacional 25.326 y la normativa sanitaria del Hospital Municipal de Agudos Eva Perón.
              </div>

              <div className="pt-3 flex flex-col sm:flex-row items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={bookingLoading}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 transition"
                >
                  Volver al calendario
                </button>

                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="w-full sm:w-auto px-8 py-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2"
                >
                  {bookingLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Procesando reserva...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirmar y Obtener Comprobante Oficial</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DNI Camera Scanner Modal */}
      <DniScannerModal
        isOpen={isDniScannerOpen}
        onClose={() => setIsDniScannerOpen(false)}
        onDniDetected={handleDniDetected}
        title="Escanear DNI del Paciente — Hospital Eva Perón"
        subtitle="Alinee el código de barras (PDF417) del dorso del DNI o el código QR frente a la cámara"
      />
    </div>
  );
};
