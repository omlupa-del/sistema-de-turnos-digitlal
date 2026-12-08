import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, Clock, User, Phone, Mail, ChevronRight, 
  ArrowLeft, Check, CheckCircle2, AlertCircle, AlertTriangle, Search, 
  FileText, Download, Home, Heart, Stethoscope, Baby, Shield, Eye, 
  Bone, Sparkles, Activity, Menu, X, Smartphone, Play, MapPin,
  Share2, FileDown, Copy, WifiOff, Wifi, History, XCircle, ShieldCheck,
  Camera
} from 'lucide-react';
import { api } from '../../api.ts';
import { Specialty, Doctor, DayAvailability, DoctorAvailabilityResponse, Appointment } from '../../types.ts';
import { SpecialtyCollapsibleSelector } from '../SpecialtyCollapsibleSelector.tsx';
import { DniScannerModal } from '../DniScannerModal.tsx';
import { HospitalDoorFacade } from '../HospitalDoorFacade.tsx';
import { formatDniDisplay } from '../../utils/dniParser.ts';
import { 
  downloadReceiptImage, 
  downloadReceiptHtml, 
  getWhatsAppShareUrl, 
  copyAppointmentSummary 
} from '../../utils/receiptDownload.ts';

interface MobileAppProps {
  onOpenDesktopPortal?: () => void;
  onOpenAdmin?: () => void;
  initialLookupOpen?: boolean;
  onOpenPresentation?: () => void;
  onOpenFlyer?: () => void;
  onOpenConsultorio?: () => void;
  onOpenQrModal?: () => void;
  onFinishVisit?: (reason: 'booking' | 'lookup') => void;
  autoOpenDoor?: boolean;
}

export const MobileApp: React.FC<MobileAppProps> = ({ 
  onOpenDesktopPortal, 
  onOpenAdmin,
  initialLookupOpen = false,
  onOpenPresentation,
  onOpenFlyer,
  onOpenConsultorio,
  onOpenQrModal,
  onFinishVisit,
  autoOpenDoor = true
}) => {
  // Mobile views:
  // 'welcome' | 'specialty' | 'doctor' | 'date_time' | 'patient_form' | 'summary' | 'confirmed' | 'exhausted' | 'lookup'
  const [mobileStep, setMobileStep] = useState<string>('welcome');

  // Specialties & doctors
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState<Specialty | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [availability, setAvailability] = useState<DoctorAvailabilityResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('08:20');

  // Calendar navigation month/year
  const [calMonth, setCalMonth] = useState<Date>(new Date());

  // Patient form
  const [fullName, setFullName] = useState('');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [insurance, setInsurance] = useState('Hospital Público');
  const [termsAccepted, setTermsAccepted] = useState(true);

  // Confirmed appointment
  const [confirmedAppt, setConfirmedAppt] = useState<any | null>(null);

  // Search filter
  const [specialtySearch, setSpecialtySearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Patient lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<Appointment[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const [mobileLookupTab, setMobileLookupTab] = useState<'upcoming' | 'history'>('upcoming');
  const [mobileExpandedNoteId, setMobileExpandedNoteId] = useState<number | null>(null);

  // Receipt download & share states
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [downloadImageSuccess, setDownloadImageSuccess] = useState(false);
  const [downloadingDoc, setDownloadingDoc] = useState(false);
  const [copiedAppt, setCopiedAppt] = useState(false);

  // Connectivity detection (Mobile data / Wi-Fi)
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Camera DNI Scanner state for mobile form
  const [mobileDniScannerOpen, setMobileDniScannerOpen] = useState(false);
  const [mobileDniScannedNotice, setMobileDniScannedNotice] = useState(false);

  const handleMobileDniDetected = (data: {
    dni: string;
    firstName: string;
    lastName: string;
    phone?: string;
    email?: string;
    insuranceName?: string;
  }) => {
    const constructedName = `${data.firstName} ${data.lastName}`.trim();
    if (constructedName) setFullName(constructedName);
    if (data.dni) setDni(data.dni);
    if (data.phone) setPhone(data.phone);
    if (data.email) setEmail(data.email);
    if (data.insuranceName) setInsurance(data.insuranceName);
    setMobileDniScannedNotice(true);
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleDownloadReceipt = async (apptToDownload?: any) => {
    const target = apptToDownload || confirmedAppt;
    if (!target) return;
    setDownloadingImage(true);
    try {
      const ok = await downloadReceiptImage(target);
      if (ok) {
        setDownloadImageSuccess(true);
        setTimeout(() => setDownloadImageSuccess(false), 3000);
      }
    } finally {
      setDownloadingImage(false);
    }
  };

  const handleDownloadDoc = async (apptToDownload?: any) => {
    const target = apptToDownload || confirmedAppt;
    if (!target) return;
    setDownloadingDoc(true);
    try {
      await downloadReceiptHtml(target);
    } finally {
      setDownloadingDoc(false);
    }
  };

  const handleCopySummary = async (apptToCopy?: any) => {
    const target = apptToCopy || confirmedAppt;
    if (!target) return;
    await copyAppointmentSummary(target);
    setCopiedAppt(true);
    setTimeout(() => setCopiedAppt(false), 2500);
  };

  useEffect(() => {
    loadSpecialties();
    if (initialLookupOpen) {
      setMobileStep('lookup');
    }
  }, [initialLookupOpen]);

  const loadSpecialties = async () => {
    try {
      const data = await api.getSpecialties();
      setSpecialties(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleStartBooking = () => {
    setMobileStep('specialty');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSpecialty = async (spec: Specialty) => {
    setSelectedSpecialty(spec);
    setSelectedDoctor(null);
    setSelectedDate('');
    setError(null);
    setLoading(true);
    try {
      const docs = await api.getDoctors(spec.id);
      setDoctors(docs);
      setMobileStep('doctor');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setError('Error al cargar médicos: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDoctor = async (doc: Doctor) => {
    setSelectedDoctor(doc);
    setSelectedDate('');
    setError(null);
    setLoading(true);
    try {
      const avail = await api.getDoctorAvailability(doc.id);
      setAvailability(avail);
      
      // Auto-select first available date if any and sync calendar month
      if (avail.upcoming_available.length > 0) {
        const firstDate = avail.upcoming_available[0].date;
        setSelectedDate(firstDate);
        const [y, m] = firstDate.split('-').map(Number);
        setCalMonth(new Date(y, m - 1, 1));

        if (avail.upcoming_available[0].time_slots && avail.upcoming_available[0].time_slots.length > 0) {
          const firstAvailSlot = avail.upcoming_available[0].time_slots.find((s: any) => s.is_available);
          if (firstAvailSlot) {
            setSelectedTimeSlot(firstAvailSlot.time);
          }
        }
      }
      setMobileStep('date_time');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setError('Error al consultar agenda médica: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePickDateCell = (dateStr: string, isExhausted: boolean, isBlocked: boolean, isWorkDay: boolean) => {
    if (!isWorkDay || isBlocked) return;
    if (isExhausted) {
      setSelectedDate(dateStr);
      setMobileStep('exhausted');
      return;
    }
    setSelectedDate(dateStr);

    // Sync selected time slot to first available slot for this newly picked date
    const dayData = availability?.days.find(d => d.date === dateStr);
    if (dayData && dayData.time_slots && dayData.time_slots.length > 0) {
      const firstAvail = dayData.time_slots.find(s => s.is_available);
      if (firstAvail) {
        setSelectedTimeSlot(firstAvail.time);
      }
    }
  };

  const handleProceedToPatientForm = () => {
    if (!selectedDate) {
      setError('Por favor seleccioná una fecha disponible en el calendario');
      return;
    }
    setError(null);
    setMobileStep('patient_form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedToSummary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Ingresá tu nombre y apellido');
      return;
    }
    const cleanDni = dni.replace(/[.\s-]/g, '');
    if (cleanDni.length < 6 || cleanDni.length > 9) {
      setError('Ingresá un DNI válido (entre 6 y 9 números)');
      return;
    }
    if (!phone.trim()) {
      setError('Ingresá un teléfono de contacto');
      return;
    }
    if (!termsAccepted) {
      setError('Debés aceptar los términos y condiciones');
      return;
    }
    setError(null);
    setMobileStep('summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalConfirm = async () => {
    if (!selectedDoctor || !selectedDate) return;
    if (!navigator.onLine) {
      setError('Estás sin conexión a internet. Para confirmar el turno conectate a una red Wi-Fi o solicitá tu turno en Mesa de Entradas (Calle Uriburu).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const parts = fullName.trim().split(' ');
      const firstName = parts[0] || fullName.trim();
      const lastName = parts.slice(1).join(' ') || ' ';
      const cleanDni = dni.replace(/[.\s-]/g, '');

      const res = await api.bookAppointment({
        doctor_id: selectedDoctor.id,
        appointment_date: selectedDate,
        first_name: firstName,
        last_name: lastName,
        dni: cleanDni,
        phone: phone.trim(),
        email: email.trim() || undefined,
        insurance_name: insurance || 'Hospital Público',
        notes: `Turno solicitado vía App Celular (${selectedTimeSlot} hs)`
      });

      setConfirmedAppt(res.appointment);
      setMobileStep('confirmed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      if (err.message && err.message.includes('agotado')) {
        setMobileStep('exhausted');
      } else {
        setError(err.message || 'No se pudo confirmar el turno');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetToHome = () => {
    setMobileStep('welcome');
    setSelectedSpecialty(null);
    setSelectedDoctor(null);
    setSelectedDate('');
    setSelectedTimeSlot('08:20');
    setConfirmedAppt(null);
    setError(null);
  };

  const handleSearchMyTurnos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    setCancelNotice(null);
    try {
      const clean = lookupQuery.trim().replace(/[.\s-]/g, '');
      const isDni = /^\d+$/.test(clean);
      const results = isDni 
        ? await api.lookupAppointments({ dni: clean })
        : await api.lookupAppointments({ ticket: lookupQuery.trim().toUpperCase() });
      setLookupResults(results);

      const todayStr = new Date().toISOString().split('T')[0];
      const upcoming = results.filter(a => (a.status === 'confirmed' || a.status === 'waiting') && a.appointment_date >= todayStr);
      const past = results.filter(a => a.status === 'attended' || a.status === 'absent' || a.status === 'cancelled' || a.appointment_date < todayStr);

      if (upcoming.length === 0 && past.length > 0) {
        setMobileLookupTab('history');
      } else {
        setMobileLookupTab('upcoming');
      }
    } catch (err: any) {
      setLookupResults([]);
      setCancelNotice(err.message || 'No se encontraron turnos con los datos ingresados');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCancelTurno = async (ticketCode: string, patientDni: string) => {
    if (!confirm(`¿Estás seguro de cancelar el turno ${ticketCode}? El cupo se liberará para otro vecino.`)) return;
    try {
      await api.cancelAppointment(ticketCode, patientDni, 'Cancelado por el paciente desde el celular');
      setCancelNotice('Turno cancelado exitosamente. El cupo fue reintegrado.');
      setLookupResults(prev => prev.map(a => a.ticket_code === ticketCode ? { ...a, status: 'cancelled' } : a));
    } catch (err: any) {
      alert(err.message || 'Error al cancelar');
    }
  };

  const getSpecialtyIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('clínica') || n.includes('clinica')) return Stethoscope;
    if (n.includes('pediatr')) return Baby;
    if (n.includes('cardio')) return Heart;
    if (n.includes('derma')) return Sparkles;
    if (n.includes('ginec') || n.includes('obstetr')) return User;
    if (n.includes('trauma')) return Bone;
    if (n.includes('oftal')) return Eye;
    if (n.includes('otorrino')) return Activity;
    return Stethoscope;
  };

  const formatDateSpanish = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-AR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  // Generate calendar days for current month view
  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = calMonth.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

  // Time slots for mobile selection matching reference
  const timeSlots = [
    '08:00', '08:20', '08:40', '09:00',
    '09:20', '09:40', '10:00', '10:20',
    '10:40', '11:00', '11:20', '11:40'
  ];

  return (
    <div className="w-full max-w-md mx-auto bg-slate-50 min-h-screen text-slate-800 flex flex-col font-sans shadow-2xl relative selection:bg-sky-500 selection:text-white border-x border-slate-200">
      
      {/* MOBILE TOP BAR (Except on welcome screen where header is integrated) */}
      {mobileStep !== 'welcome' && (
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs">
          <button
            onClick={() => {
              if (mobileStep === 'specialty') setMobileStep('welcome');
              else if (mobileStep === 'doctor') setMobileStep('specialty');
              else if (mobileStep === 'date_time') setMobileStep('doctor');
              else if (mobileStep === 'patient_form') setMobileStep('date_time');
              else if (mobileStep === 'summary') setMobileStep('patient_form');
              else if (mobileStep === 'exhausted') setMobileStep('date_time');
              else if (mobileStep === 'lookup') {
                const hadResults = lookupResults.length > 0;
                setMobileStep('welcome');
                if (hadResults) onFinishVisit?.('lookup');
              }
              else setMobileStep('welcome');
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition active:scale-95"
            aria-label="Volver atrás"
          >
            <ArrowLeft className="w-5 h-5 text-sky-900" />
          </button>

          {/* Hospital Logo & Brand Mark */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center shadow-xs">
              <div className="relative flex items-center justify-center">
                <span className="font-black text-xs tracking-tighter">HEP</span>
              </div>
            </div>
            <div className="leading-tight">
              <span className="text-xs font-black tracking-tight text-sky-950 block">
                Hospital Eva Perón
              </span>
              <span className="text-[10px] text-slate-500 font-medium block">
                Punta Alta
              </span>
            </div>
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition active:scale-95"
            aria-label="Menú"
          >
            <Menu className="w-5 h-5 text-sky-900" />
          </button>
        </header>
      )}

      {/* Offline Alert Banner (No mobile data / No Wi-Fi) */}
      {!isOnline && (
        <div className="bg-amber-600 text-white px-3.5 py-2 text-[11px] font-bold flex items-center justify-between shadow-xs sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-200" />
            <span>Sin datos móviles. Conectate al Wi-Fi del Hospital o pedí tu turno en Mesa de Entradas (Calle Uriburu).</span>
          </div>
        </div>
      )}

      {/* Slide-out Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end animate-in fade-in">
          <div className="w-72 bg-white h-full p-5 shadow-2xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-sky-700 text-white flex items-center justify-center font-bold text-xs">
                    +
                  </div>
                  <span className="font-bold text-sm text-sky-950">Hospital Eva Perón</span>
                </div>
                <button onClick={() => setMenuOpen(false)} className="p-1 rounded text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 text-xs font-semibold">
                <button
                  onClick={() => { setMobileStep('welcome'); setMenuOpen(false); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-sky-50 text-sky-900 flex items-center gap-2"
                >
                  <Home className="w-4 h-4 text-sky-600" />
                  <span>Inicio</span>
                </button>
                <button
                  onClick={() => { setMobileStep('specialty'); setMenuOpen(false); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-sky-50 text-sky-900 flex items-center gap-2"
                >
                  <CalendarIcon className="w-4 h-4 text-sky-600" />
                  <span>Solicitar turno nuevo</span>
                </button>
                <button
                  onClick={() => { setMobileStep('lookup'); setMenuOpen(false); }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-sky-50 text-sky-900 flex items-center gap-2"
                >
                  <Search className="w-4 h-4 text-sky-600" />
                  <span>Consultar o cancelar mis turnos</span>
                </button>

                {onOpenFlyer && (
                  <button
                    onClick={() => { setMenuOpen(false); onOpenFlyer(); }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-sky-50 text-sky-900 flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-sky-600" />
                    <span>Cronograma oficial de especialidades</span>
                  </button>
                )}
              </div>

              {/* Informational Contacts for Patients */}
              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-1">
                  Guardia y Emergencias
                </span>
                <a
                  href="tel:107"
                  className="w-full text-left px-3 py-2 rounded-xl bg-rose-50 text-rose-800 hover:bg-rose-100 flex items-center gap-2 font-bold transition"
                >
                  <Phone className="w-4 h-4 text-rose-600" />
                  <span>Guardia Médica 107 (24 hs)</span>
                </a>
                <a
                  href="tel:02932421222"
                  className="w-full text-left px-3 py-2 rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 flex items-center gap-2 font-medium transition"
                >
                  <Phone className="w-4 h-4 text-slate-500" />
                  <span>Conmutador: (02932) 421222</span>
                </a>
                <div className="px-1 text-[11px] text-slate-500 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>Calle Uriburu 650, Punta Alta</span>
                </div>
              </div>
            </div>

            {/* Bottom Footer */}
            <div className="pt-3 border-t border-slate-100">
              <div className="text-[11px] text-slate-500 text-center leading-relaxed">
                <span className="font-bold text-slate-800 block">Hospital Municipal «Dr. Eva Perón»</span>
                <span>Calle Uriburu 650 · Punta Alta</span>
                <span className="block text-[10px] text-slate-400 mt-0.5">Municipalidad de Coronel Rosales</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP PROGRESS INDICATOR (For steps 1 to 4) */}
      {['specialty', 'doctor', 'date_time', 'patient_form', 'summary'].includes(mobileStep) && (
        <div className="bg-white px-4 pt-3 pb-2 border-b border-slate-100">
          <div className="flex items-center justify-between max-w-xs mx-auto relative">
            {/* Connecting Bar */}
            <div className="absolute top-3 left-4 right-4 h-0.5 bg-slate-200 -z-0"></div>
            
            {[
              { id: 'specialty', num: 1, label: 'Especialidad', activeAt: ['specialty', 'doctor', 'date_time', 'patient_form', 'summary'] },
              { id: 'doctor', num: 2, label: 'Médico', activeAt: ['doctor', 'date_time', 'patient_form', 'summary'] },
              { id: 'date_time', num: 3, label: 'Fecha', activeAt: ['date_time', 'patient_form', 'summary'] },
              { id: 'patient_form', num: 4, label: 'Confirmación', activeAt: ['patient_form', 'summary'] },
            ].map(step => {
              const isCurrent = (
                (step.id === 'specialty' && mobileStep === 'specialty') ||
                (step.id === 'doctor' && mobileStep === 'doctor') ||
                (step.id === 'date_time' && mobileStep === 'date_time') ||
                (step.id === 'patient_form' && (mobileStep === 'patient_form' || mobileStep === 'summary'))
              );
              const isPassed = step.activeAt.includes(mobileStep);

              return (
                <div key={step.id} className="flex flex-col items-center z-10">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-xs ${
                    isCurrent
                      ? 'bg-sky-600 text-white ring-4 ring-sky-100'
                      : isPassed
                      ? 'bg-sky-900 text-white'
                      : 'bg-white text-slate-400 border border-slate-200'
                  }`}>
                    {step.num}
                  </div>
                  <span className={`text-[10px] mt-1 font-medium ${
                    isCurrent ? 'text-sky-900 font-bold' : isPassed ? 'text-slate-700' : 'text-slate-400'
                  }`}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ERROR ALERT */}
      {error && (
        <div className="mx-4 mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-700">✕</button>
        </div>
      )}

      {/* =========================================================================
          SCREEN 1: WELCOME / BIENVENIDA MÓVIL (Matches Screen 1 of image)
          ========================================================================= */}
      {mobileStep === 'welcome' && (
        <div className="flex-1 flex flex-col justify-between bg-white">
          <div>
            {/* Top Logo & Slogan Header */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center font-black text-sm shadow-xs">
                  <div className="w-4 h-4 border-2 border-white rounded-xs flex items-center justify-center">
                    <span className="text-[10px] leading-none">+</span>
                  </div>
                </div>
                <div>
                  <h1 className="text-sm font-black text-sky-950 leading-tight">
                    Hospital Eva Perón
                  </h1>
                  <span className="text-[10px] text-slate-500 font-semibold block">
                    Punta Alta
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-serif italic text-sky-800 tracking-tight block">
                  Tu salud es nuestra prioridad
                </span>
              </div>
            </div>

            {/* Interactive Hospital Entrance Photo with Smart Sliding Doors */}
            <div className="relative overflow-hidden w-full h-60 bg-sky-950">
              <HospitalDoorFacade
                variant="mobile"
                autoOpenReady={autoOpenDoor}
              />
              {/* Organic wave mask at bottom of photo */}
              <div className="absolute inset-x-0 bottom-0 z-30 pointer-events-none">
                <svg viewBox="0 0 500 80" preserveAspectRatio="none" className="w-full h-11 text-[#0052cc] fill-current">
                  <path d="M0,30 C150,70 350,0 500,40 L500,80 L0,80 Z"></path>
                </svg>
              </div>
            </div>

            {/* Blue Main Content Area */}
            <div className="bg-[#0052cc] text-white px-6 pt-2 pb-8 rounded-b-3xl shadow-md">
              <h2 className="text-2xl font-black tracking-tight leading-snug">
                Bienvenido al sistema de turnos médicos
              </h2>
              <p className="text-xs text-sky-100 mt-2 leading-relaxed font-normal">
                En el Hospital Eva Perón de Punta Alta podés solicitar tu turno de forma rápida, sencilla y segura.
              </p>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                <button
                  onClick={handleStartBooking}
                  className="w-full py-3.5 px-4 bg-white hover:bg-sky-50 text-[#0052cc] font-black rounded-2xl text-sm transition shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.98]"
                >
                  <CalendarIcon className="w-5 h-5 text-[#0052cc]" />
                  <span>Solicitar turno</span>
                </button>

                <button
                  onClick={() => setMobileStep('lookup')}
                  className="w-full py-3 px-4 bg-transparent hover:bg-white/10 text-white font-bold rounded-2xl text-xs sm:text-sm border-2 border-white/80 transition flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <Search className="w-4 h-4 text-white" />
                  <span>Consultar mis turnos</span>
                </button>
              </div>

              {/* 20 slots quota notice */}
              <div className="mt-6 flex items-start gap-2 text-[11px] text-sky-100/90 leading-tight bg-white/10 p-3 rounded-xl border border-white/20">
                <div className="w-4 h-4 rounded-full border border-sky-200 text-sky-200 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                  i
                </div>
                <span>
                  <strong>Atención:</strong> Cada especialista cuenta con un máximo de 20 turnos por día.
                </span>
              </div>

              {/* Pitch Video & Official Flyer Triggers */}
              {(onOpenPresentation || onOpenFlyer) && (
                <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-center gap-2">
                  {onOpenPresentation && (
                    <button
                      type="button"
                      onClick={onOpenPresentation}
                      className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold flex items-center gap-1.5 transition"
                    >
                      <Play className="w-3 h-3 fill-current text-sky-200" />
                      <span>Video Explicativo</span>
                    </button>
                  )}
                  {onOpenFlyer && (
                    <button
                      type="button"
                      onClick={onOpenFlyer}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-100 text-[11px] font-medium flex items-center gap-1.5 transition"
                    >
                      <CalendarIcon className="w-3 h-3 text-sky-200" />
                      <span>Ver Afiche</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Patient Location and Contact Info (No Admin Button) */}
          <div className="p-4 text-center text-xs text-slate-500 space-y-1">
            <p className="font-bold text-slate-800 text-[11px]">
              Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;
            </p>
            <p className="text-[10px] text-slate-500">
              Calle Uriburu 650 · Punta Alta, Partido de Coronel Rosales
            </p>
            <p className="text-[10px] text-sky-800 font-semibold pt-1">
              Guardia 24 hs: Línea 107 · Conmutador: (02932) 421222
            </p>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 2: SELECCIONÁ LA ESPECIALIDAD MÉDICA (Matches Screen 2 of image)
          ========================================================================= */}
      {mobileStep === 'specialty' && (
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Seleccioná la especialidad médica
                </h2>
                <span className="text-[10px] font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded-full">
                  34 especialidades
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Buscá directamente por nombre o desplegá con la flecha para filtrar por día oficial de atención.
              </p>
            </div>

            {/* Collapsible Specialty Dropdown with Direct Real-time Search */}
            <SpecialtyCollapsibleSelector
              specialties={specialties}
              selectedSpecialty={selectedSpecialty}
              onSelectSpecialty={(spec) => handleSelectSpecialty(spec)}
              variant="mobile"
              defaultOpen={!selectedSpecialty}
            />

            {/* Quota reminder notice */}
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
              <span className="font-bold text-amber-700 mt-0.5">ℹ</span>
              <p className="leading-snug">
                Cada especialista cuenta con un cupo máximo de <strong className="text-amber-950 font-bold">20 turnos diarios</strong> según normativa asistencial del hospital.
              </p>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={() => setMobileStep('welcome')}
              className="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition text-center"
            >
              Volver
            </button>
            <button
              disabled={!selectedSpecialty}
              onClick={() => selectedSpecialty && handleSelectSpecialty(selectedSpecialty)}
              className="py-2.5 px-4 rounded-xl bg-[#0052cc] hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-xs transition text-center flex items-center justify-center gap-1"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 3: SELECCIONÁ EL MÉDICO (Matches Screen 3 of image)
          ========================================================================= */}
      {mobileStep === 'doctor' && (
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Seleccioná el médico
              </h2>
            </div>

            {/* Selected Specialty Banner Pill */}
            {selectedSpecialty && (
              <div className="bg-sky-50 border border-sky-200 p-3 rounded-2xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-200 text-sky-800 flex items-center justify-center">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                    Especialidad seleccionada:
                  </span>
                  <span className="text-xs font-black text-sky-950">
                    {selectedSpecialty.name}
                  </span>
                </div>
              </div>
            )}

            {/* Doctors List */}
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Cargando profesionales...</div>
            ) : doctors.length === 0 ? (
              <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
                No hay profesionales con agenda activa en este momento.
              </div>
            ) : (
              <div className="space-y-3">
                {doctors.map(doc => {
                  const isSelected = selectedDoctor?.id === doc.id;

                  return (
                    <button
                      key={doc.id}
                      onClick={() => handleSelectDoctor(doc)}
                      className={`w-full p-4 rounded-2xl border text-left transition flex items-start justify-between gap-3 ${
                        isSelected
                          ? 'bg-sky-50/80 border-sky-500 ring-2 ring-sky-200'
                          : 'bg-white border-slate-200 hover:border-sky-300'
                      } shadow-xs active:scale-[0.99]`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                          <User className="w-5 h-5 text-slate-500" />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-xs sm:text-sm text-slate-900 block">
                              Dr. {doc.first_name} {doc.last_name}
                            </span>
                            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              Disponible
                            </span>
                          </div>

                          <span className="text-[11px] text-slate-500 block font-mono">
                            M.P. {doc.license_number}
                          </span>

                          {doc.schedules && doc.schedules.length > 0 ? (
                            <div className="text-[11px] text-slate-600 space-y-0.5 pt-1">
                              <div className="flex items-center gap-1">
                                <CalendarIcon className="w-3 h-3 text-sky-700 shrink-0" />
                                <span className="font-semibold text-slate-800">
                                  {doc.schedules.map(s => {
                                    const dayNames = ['Domingos', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados'];
                                    return dayNames[s.day_of_week];
                                  }).join(', ')}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{doc.schedules[0].start_time} a {doc.schedules[0].end_time} hs</span>
                              </div>
                              {doc.consultorio && (
                                <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium pt-0.5">
                                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{doc.consultorio}</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-600 space-y-0.5 pt-1">
                              <div className="flex items-center gap-1">
                                <CalendarIcon className="w-3 h-3 text-slate-400" />
                                <span>Atención programada</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Radio button indicator */}
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 ${
                        isSelected ? 'border-sky-600 bg-sky-600' : 'border-slate-300'
                      }`}>
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white"></div>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Bar */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={() => setMobileStep('specialty')}
              className="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition text-center"
            >
              Volver
            </button>
            <button
              disabled={!selectedDoctor}
              onClick={() => selectedDoctor && handleSelectDoctor(selectedDoctor)}
              className="py-2.5 px-4 rounded-xl bg-[#0052cc] hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-xs transition text-center flex items-center justify-center gap-1"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 4: ELEGÍ LA FECHA DEL TURNO (Matches Screen 4 of image)
          ========================================================================= */}
      {mobileStep === 'date_time' && (
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Elegí la fecha del turno
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-bold">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                  </span>
                  <span>Cupos en Tiempo Real</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Disponibilidad verificada en vivo con la agenda de Consultorios Externos.
              </p>
            </div>

            {/* Quick Available Dates Pills for Instant Tap */}
            {availability?.upcoming_available && availability.upcoming_available.length > 0 && (
              <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Próximas fechas con cupos disponibles:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availability.upcoming_available.map(day => (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => {
                        const [y, m] = day.date.split('-').map(Number);
                        setCalMonth(new Date(y, m - 1, 1));
                        handlePickDateCell(day.date, day.is_exhausted, day.is_blocked, day.is_work_day);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        selectedDate === day.date
                          ? 'bg-emerald-700 text-white shadow-xs ring-2 ring-emerald-300'
                          : 'bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-100'
                      }`}
                    >
                      <span className="capitalize">{formatDateSpanish(day.date)}</span>
                      <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.2 rounded text-[10px] font-mono">
                        {day.available_count} cupos
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Interactive Month Picker Card */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              {/* Month Navigation */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <button
                  onClick={() => setCalMonth(new Date(year, month - 1, 1))}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  ◀
                </button>
                <span className="font-bold text-xs sm:text-sm capitalize text-slate-900">
                  {monthName}
                </span>
                <button
                  onClick={() => setCalMonth(new Date(year, month + 1, 1))}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  ▶
                </button>
              </div>

              {/* Day Headers (Lu Ma Mi Ju Vi Sá Do) */}
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 py-2">
                <span>Lu</span>
                <span>Ma</span>
                <span>Mi</span>
                <span>Ju</span>
                <span>Vi</span>
                <span>Sá</span>
                <span>Do</span>
              </div>

              {/* Calendar Day Grid */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold">
                {/* Empty padding for first day offset (adjusted so Monday is 0) */}
                {Array.from({ length: (firstDay + 6) % 7 }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-8"></div>
                ))}

                {/* Days of month */}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const isSelected = selectedDate === dateStr;

                  // Find in availability data
                  const availInfo = availability?.days.find(d => d.date === dateStr);
                  const isWorkDay = availInfo ? availInfo.is_work_day : false;
                  const isBlocked = availInfo?.is_blocked ?? false;
                  const isExhausted = availInfo?.is_exhausted ?? false;

                  return (
                    <button
                      key={dateStr}
                      disabled={!isWorkDay || isBlocked}
                      onClick={() => handlePickDateCell(dateStr, isExhausted, isBlocked, isWorkDay)}
                      className={`h-8 rounded-full flex items-center justify-center transition text-xs font-bold ${
                        isSelected
                          ? 'bg-[#0052cc] text-white shadow-sm ring-2 ring-sky-300'
                          : isExhausted
                          ? 'bg-rose-100 text-rose-800'
                          : isBlocked
                          ? 'text-slate-300'
                          : !isWorkDay
                          ? 'text-slate-300'
                          : 'text-slate-800 hover:bg-sky-50'
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Turnos disponibles para la fecha seleccionada */}
            {selectedDate && (
              <div className="space-y-2">
                <span className="text-xs font-black text-slate-900 block">
                  Turnos disponibles para el {formatDateSpanish(selectedDate)}:
                </span>

                <div className="grid grid-cols-4 gap-2">
                  {(() => {
                    const activeDayObj = availability?.days.find(d => d.date === selectedDate);
                    const dynamicSlots = (activeDayObj?.time_slots && activeDayObj.time_slots.length > 0)
                      ? activeDayObj.time_slots.map(s => s.time)
                      : timeSlots;

                    return dynamicSlots.map(time => {
                      const isPicked = selectedTimeSlot === time;
                      const slotObj = activeDayObj?.time_slots?.find(s => s.time === time);
                      const isSlotAvailable = slotObj ? slotObj.is_available : true;

                      return (
                        <button
                          key={time}
                          disabled={!isSlotAvailable}
                          onClick={() => setSelectedTimeSlot(time)}
                          className={`py-2 rounded-xl text-xs font-bold transition border ${
                            !isSlotAvailable
                              ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed opacity-60'
                              : isPicked
                              ? 'bg-sky-600 border-sky-600 text-white shadow-xs ring-1 ring-sky-300'
                              : 'bg-white border-sky-300 text-sky-800 hover:bg-sky-50'
                          }`}
                        >
                          {time}
                        </button>
                      );
                    });
                  })()}
                </div>

                <div className="mt-3 flex items-start gap-1.5 text-[11px] text-slate-500 bg-sky-50 p-2.5 rounded-xl border border-sky-100">
                  <div className="w-3.5 h-3.5 rounded-full border border-sky-600 text-sky-600 flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                    i
                  </div>
                  <span>Cada especialista cuenta con un máximo de 20 turnos por día.</span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Bar */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={() => setMobileStep('doctor')}
              className="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition text-center"
            >
              Volver
            </button>
            <button
              disabled={!selectedDate}
              onClick={handleProceedToPatientForm}
              className="py-2.5 px-4 rounded-xl bg-[#0052cc] hover:bg-sky-700 disabled:opacity-40 text-white font-bold text-xs transition text-center flex items-center justify-center gap-1"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 5: COMPLETÁ TUS DATOS (Matches Screen 5 of image)
          ========================================================================= */}
      {mobileStep === 'patient_form' && (
        <form onSubmit={handleProceedToSummary} className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Completá tus datos
              </h2>
              <span className="text-[10px] font-bold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-full border border-sky-200">
                Paso 4 de 5
              </span>
            </div>

            {/* Quick DNI Camera Scanner Banner */}
            <div className="bg-gradient-to-r from-sky-50 via-emerald-50/40 to-slate-50 border border-sky-200 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-black text-slate-900 block leading-tight">
                    Escanear DNI con Cámara
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Completá tu nombre y DNI al instante
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileDniScannerOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition shrink-0"
              >
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span>Escanear</span>
              </button>
            </div>

            {/* Scanned Feedback Notification */}
            {mobileDniScannedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-start justify-between gap-2 text-xs text-emerald-950 animate-in fade-in">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-bold block text-emerald-900 text-xs">¡DNI validado con éxito!</span>
                    <span className="text-emerald-800 text-[11px]">
                      {fullName} · DNI {formatDniDisplay(dni)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDniScannedNotice(false)}
                  className="text-emerald-600 hover:text-emerald-800 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-3">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre y apellido *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Ej: Juan Pérez"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                  />
                </div>
              </div>

              {/* DNI */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    DNI *
                  </label>
                  {dni.length >= 7 && (
                    <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Validado en tiempo real</span>
                    </span>
                  )}
                </div>
                <div className="relative">
                  <CalendarIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    maxLength={9}
                    value={dni}
                    onChange={e => setDni(e.target.value.replace(/\D/g, ''))}
                    placeholder="Ej: 12345678"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Teléfono de contacto *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Ej: 291 1234567"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email (opcional)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Ej: correo@ejemplo.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                  />
                </div>
              </div>

              {/* Insurance */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Obra Social / Cobertura
                </label>
                <select
                  value={insurance}
                  onChange={e => setInsurance(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                >
                  <option value="Hospital Público">Hospital Público (Sin cobertura)</option>
                  <option value="PAMI">PAMI</option>
                  <option value="IOMA">IOMA</option>
                  <option value="OSECAC">OSECAC</option>
                  <option value="OSDE">OSDE</option>
                  <option value="Swiss Medical">Swiss Medical</option>
                  <option value="Otra">Otra cobertura</option>
                </select>
              </div>

              {/* Terms Checkbox */}
              <label className="flex items-start gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={e => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 rounded text-sky-600 focus:ring-sky-500"
                />
                <span className="text-[11px] text-slate-600 leading-snug">
                  Acepto los términos y condiciones y la política de privacidad.
                </span>
              </label>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 mt-6">
            <button
              type="button"
              onClick={() => setMobileStep('date_time')}
              className="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition text-center"
            >
              Volver
            </button>
            <button
              type="submit"
              className="py-2.5 px-4 rounded-xl bg-[#0052cc] hover:bg-sky-700 text-white font-bold text-xs transition text-center flex items-center justify-center gap-1.5 shadow-sm"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Solicitar turno</span>
            </button>
          </div>
        </form>
      )}

      {/* =========================================================================
          SCREEN 6: RESUMEN DE TU TURNO (Matches Screen 6 of image)
          ========================================================================= */}
      {mobileStep === 'summary' && selectedDoctor && (
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Resumen de tu turno
              </h2>
            </div>

            {/* Summary Card with Icons */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3.5">
              {/* Specialty */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Especialidad
                  </span>
                  <span className="text-xs font-black text-slate-900">
                    {selectedSpecialty?.name}
                  </span>
                </div>
              </div>

              {/* Doctor */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Médico
                  </span>
                  <span className="text-xs font-black text-slate-900">
                    Dr. {selectedDoctor.first_name} {selectedDoctor.last_name}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono block">
                    M.P. {selectedDoctor.license_number}
                  </span>
                </div>
              </div>

              {/* Date */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Fecha
                  </span>
                  <span className="text-xs font-black text-slate-900 capitalize">
                    {formatDateSpanish(selectedDate)}
                  </span>
                </div>
              </div>

              {/* Time */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Horario
                  </span>
                  <span className="text-xs font-black text-slate-900 font-mono">
                    {selectedTimeSlot} hs
                  </span>
                </div>
              </div>

              {/* Patient */}
              <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">
                    Paciente
                  </span>
                  <span className="text-xs font-black text-slate-900">
                    {fullName}
                  </span>
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <span>DNI: <strong className="text-slate-700 font-mono">{dni}</strong></span>
                    <span className="block">Tel: {phone}</span>
                    <span>Cobertura: {insurance}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Info notice */}
            <div className="bg-sky-50 border border-sky-200 p-3 rounded-2xl flex items-start gap-2.5 text-xs text-sky-900 leading-relaxed">
              <div className="w-4 h-4 rounded-full border border-sky-600 text-sky-700 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                i
              </div>
              <span>
                Tu turno será reservado y recibirás la confirmación en pantalla y podrás descargar tu comprobante oficial.
              </span>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={() => setMobileStep('patient_form')}
              className="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition text-center"
            >
              Volver
            </button>
            <button
              disabled={loading}
              onClick={handleFinalConfirm}
              className="py-2.5 px-4 rounded-xl bg-[#0052cc] hover:bg-sky-700 text-white font-bold text-xs transition text-center flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98]"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Confirmar turno</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 7: ¡TURNO CONFIRMADO! (Matches Screen 7 of image)
          ========================================================================= */}
      {mobileStep === 'confirmed' && confirmedAppt && (
        <div className="flex-1 p-5 flex flex-col justify-between text-center bg-white">
          <div className="space-y-4">
            {/* Big Green Circle with Checkmark */}
            <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
              <Check className="w-9 h-9 stroke-[3]" />
            </div>

            <div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                ¡Turno confirmado!
              </h2>
              <p className="text-xs text-emerald-700 font-bold mt-1">
                Tu turno ha sido asignado correctamente.
              </p>
            </div>

            {/* Confirmation Card */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-2.5 shadow-xs">
              <div className="flex items-center gap-2.5">
                <CalendarIcon className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Fecha</span>
                  <span className="font-bold text-slate-900 capitalize">
                    {formatDateSpanish(confirmedAppt.appointment_date)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Horario</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {selectedTimeSlot} hs
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <User className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Médico</span>
                  <span className="font-bold text-slate-900">
                    {confirmedAppt.doctor?.name}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Stethoscope className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">Especialidad</span>
                  <span className="font-bold text-slate-900">
                    {confirmedAppt.doctor?.specialty}
                  </span>
                </div>
              </div>

              {/* Big prominent turn number box */}
              <div className="bg-emerald-50 border-2 border-emerald-400 rounded-xl p-3 text-center mt-3">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block tracking-wide">
                  Nº de turno
                </span>
                <span className="text-2xl font-black text-emerald-950 font-mono tracking-tight">
                  T-{String(confirmedAppt.turn_number).padStart(3, '0')}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                  Código: {confirmedAppt.ticket_code}
                </span>
              </div>
            </div>

            {/* Buttons & Download Actions */}
            <div className="space-y-2.5 pt-2">
              {/* Main Download Button (Generates PNG Image to gallery/files) */}
              <button
                onClick={() => handleDownloadReceipt(confirmedAppt)}
                disabled={downloadingImage}
                className="w-full py-3.5 bg-[#0052cc] hover:bg-sky-700 text-white font-black rounded-2xl text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                {downloadingImage ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : downloadImageSuccess ? (
                  <Check className="w-4 h-4 text-emerald-300 stroke-[3]" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {downloadingImage
                    ? 'Generando imagen del comprobante...'
                    : downloadImageSuccess
                    ? '¡Comprobante Guardado con Éxito!'
                    : 'Descargar comprobante (Imagen PNG)'}
                </span>
              </button>

              {/* Secondary Actions: WhatsApp & PDF Document */}
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={getWhatsAppShareUrl(confirmedAppt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
                  title="Compartir comprobante por WhatsApp"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>

                <button
                  onClick={() => handleDownloadDoc(confirmedAppt)}
                  disabled={downloadingDoc}
                  className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
                  title="Descargar documento oficial para imprimir o guardar como PDF"
                >
                  <FileDown className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{downloadingDoc ? 'Descargando...' : 'Guardar PDF'}</span>
                </button>
              </div>

              {/* Copy data button */}
              <button
                onClick={() => handleCopySummary(confirmedAppt)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[11px] transition flex items-center justify-center gap-1.5 border border-slate-200"
              >
                {copiedAppt ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                <span>{copiedAppt ? '¡Datos del turno copiados!' : 'Copiar datos del turno'}</span>
              </button>

              <div className="bg-sky-50 border border-sky-100 rounded-xl p-2.5 text-[11px] text-sky-800 text-left">
                ℹ️ <strong>Presentación:</strong> Guardá este comprobante en tu teléfono y mostralo en Mesa de Entradas (Calle Uriburu) al ingresar al Hospital.
              </div>

              <button
                onClick={() => {
                  handleResetToHome();
                  onFinishVisit?.('booking');
                }}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalizar y salir</span>
              </button>
            </div>
          </div>

          <div className="text-center pt-4 text-[11px] text-slate-500 flex items-center justify-center gap-1">
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-current" />
            <span>Gracias por confiar en nuestro hospital.</span>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN 8: CUPO AGOTADO (Matches Screen 8 of image)
          ========================================================================= */}
      {mobileStep === 'exhausted' && (
        <div className="flex-1 p-6 flex flex-col justify-between text-center bg-white">
          <div className="space-y-5 my-auto">
            {/* Doctor with calendar illustration and red cross */}
            <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
              <div className="w-24 h-24 rounded-full bg-sky-100 border-2 border-sky-200 flex items-center justify-center text-sky-600">
                <Stethoscope className="w-12 h-12" />
              </div>
              <div className="absolute top-1 right-1 w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center font-black text-sm shadow-md border-2 border-white">
                ✕
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
                Se han agotado los turnos disponibles para este especialista durante el día de hoy.
              </h2>
              <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                Podés consultar otras fechas habilitadas o elegir otro médico de la misma especialidad.
              </p>
            </div>

            {/* Buttons */}
            <div className="space-y-2.5 pt-4 max-w-xs mx-auto">
              <button
                onClick={() => setMobileStep('date_time')}
                className="w-full py-3 bg-[#0052cc] hover:bg-sky-700 text-white font-bold rounded-2xl text-xs sm:text-sm shadow-md transition"
              >
                Ver otras fechas
              </button>

              <button
                onClick={() => setMobileStep('doctor')}
                className="w-full py-3 bg-white hover:bg-slate-50 text-sky-800 font-bold rounded-2xl text-xs sm:text-sm border-2 border-sky-400 transition"
              >
                Volver a la lista de médicos
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex items-center justify-center gap-2">
            <div className="w-6 h-6 rounded bg-sky-700 text-white flex items-center justify-center font-bold text-xs">
              +
            </div>
            <div className="text-left leading-none">
              <span className="text-[11px] font-black text-sky-950 block">Hospital Eva Perón</span>
              <span className="text-[9px] text-slate-400">Punta Alta</span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          CONSULTAR O CANCELAR MIS TURNOS MÓVIL
          ========================================================================= */}
      {mobileStep === 'lookup' && (
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <History className="w-5 h-5 text-sky-600" />
                <span>Mis Turnos e Historial</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ingresá tu DNI o código oficial para ver tus turnos y atenciones previas:
              </p>
            </div>

            <form onSubmit={handleSearchMyTurnos} className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={lookupQuery}
                  onChange={e => setLookupQuery(e.target.value)}
                  placeholder="DNI (ej: 33987654) o código HEP-..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
                />
              </div>

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full py-2.5 bg-[#0052cc] hover:bg-sky-700 text-white font-bold rounded-xl text-xs shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {lookupLoading ? 'Buscando...' : 'Buscar mis turnos e historial'}
              </button>
            </form>

            {cancelNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                {cancelNotice}
              </div>
            )}

            {/* Results Area */}
            {lookupResults.length > 0 && (
              <div className="space-y-3 pt-1">
                {/* Patient Summary Header */}
                <div className="bg-sky-50/70 p-3 rounded-xl border border-sky-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-sky-800 block">Paciente:</span>
                    <strong className="text-slate-900">
                      {lookupResults[0].patient_last}, {lookupResults[0].patient_first}
                    </strong>
                    <span className="text-slate-500 text-[11px] ml-1.5 font-mono">
                      (DNI: {lookupResults[0].dni})
                    </span>
                  </div>
                  <span className="bg-sky-200/60 text-sky-900 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {lookupResults.length} {lookupResults.length === 1 ? 'registro' : 'registros'}
                  </span>
                </div>

                {/* Tabs */}
                {(() => {
                  const todayStr = new Date().toISOString().split('T')[0];
                  const upcoming = lookupResults.filter(
                    a => (a.status === 'confirmed' || a.status === 'waiting') && a.appointment_date >= todayStr
                  );
                  const past = lookupResults.filter(
                    a => a.status === 'attended' || a.status === 'absent' || a.status === 'cancelled' || a.appointment_date < todayStr
                  );

                  return (
                    <>
                      <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setMobileLookupTab('upcoming')}
                          className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            mobileLookupTab === 'upcoming'
                              ? 'bg-white text-sky-800 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <CalendarIcon className="w-3.5 h-3.5" />
                          <span>Próximos</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                            mobileLookupTab === 'upcoming' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {upcoming.length}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setMobileLookupTab('history')}
                          className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            mobileLookupTab === 'history'
                              ? 'bg-white text-sky-800 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Historial</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                            mobileLookupTab === 'history' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {past.length}
                          </span>
                        </button>
                      </div>

                      {/* TAB 1: Upcoming Turnos */}
                      {mobileLookupTab === 'upcoming' && (
                        <div className="space-y-3">
                          {upcoming.length === 0 ? (
                            <div className="text-center py-6 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                              <CalendarIcon className="w-7 h-7 text-slate-300 mx-auto" />
                              <p className="text-xs font-semibold text-slate-700">No tenés turnos futuros pendientes.</p>
                              {past.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setMobileLookupTab('history')}
                                  className="text-xs font-bold text-sky-700 underline cursor-pointer"
                                >
                                  Ver historial de {past.length} visitas anteriores
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setMobileStep('specialty');
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="w-full py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow-xs transition mt-2 cursor-pointer"
                              >
                                Solicitar nuevo turno
                              </button>
                            </div>
                          ) : (
                            upcoming.map(a => (
                              <div key={a.id} className="bg-white p-4 rounded-2xl border-2 border-emerald-300 shadow-xs space-y-2.5">
                                <div className="flex justify-between items-start gap-2">
                                  <div>
                                    <span className="text-[10px] font-mono text-slate-400 block">Comprobante: {a.ticket_code}</span>
                                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                                      Dr. {a.doctor_last}, {a.doctor_first}
                                    </h4>
                                    <span className="text-xs text-sky-700 font-semibold">{a.specialty_name}</span>
                                  </div>

                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                                    Confirmado
                                  </span>
                                </div>

                                <div className="text-xs text-slate-600 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100 space-y-1">
                                  <p className="font-semibold text-slate-800">
                                    <strong>Fecha:</strong> {formatDateSpanish(a.appointment_date)}
                                  </p>
                                  <p><strong>Horario:</strong> {a.time_slot || '08:00 hs'}</p>
                                  <p><strong>Lugar:</strong> {a.consultorio || 'Consultorio Hospitalario'}</p>
                                  <p><strong>Turno:</strong> Nº {a.turn_number} de 20</p>
                                </div>

                                <div className="space-y-2 pt-1">
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadReceipt(a)}
                                      className="py-2 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Descargar PNG</span>
                                    </button>

                                    <a
                                      href={getWhatsAppShareUrl(a)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                                    >
                                      <Share2 className="w-3.5 h-3.5" />
                                      <span>WhatsApp</span>
                                    </a>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleCancelTurno(a.ticket_code, a.dni || '')}
                                    className="w-full py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl font-bold text-[11px] transition border border-rose-200 cursor-pointer"
                                  >
                                    Cancelar este turno (Liberar cupo)
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {/* TAB 2: Past Visits History */}
                      {mobileLookupTab === 'history' && (
                        <div className="space-y-3">
                          {past.length === 0 ? (
                            <div className="text-center py-6 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-1">
                              <History className="w-7 h-7 text-slate-300 mx-auto" />
                              <p className="text-xs font-semibold text-slate-700">No hay atenciones anteriores registradas.</p>
                              <p className="text-[11px] text-slate-500">
                                Una vez que completes tus consultas con los especialistas, figurarán aquí tus evoluciones médicas y constancias.
                              </p>
                            </div>
                          ) : (
                            past.map(a => {
                              const isAttended = a.status === 'attended';
                              const isAbsent = a.status === 'absent';
                              const isCancelled = a.status === 'cancelled';
                              const hasClinicalDetails = Boolean(a.clinical_diagnosis || a.clinical_treatment_plan || a.clinical_reason);
                              const isExpanded = mobileExpandedNoteId === a.id;

                              return (
                                <div 
                                  key={a.id} 
                                  className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                                    isAttended
                                      ? 'bg-white border-sky-200 shadow-2xs'
                                      : isAbsent
                                      ? 'bg-amber-50/60 border-amber-200'
                                      : 'bg-slate-50 border-slate-200 opacity-80'
                                  }`}
                                >
                                  <div className="flex justify-between items-start gap-2">
                                    <div>
                                      <span className="text-[10px] font-mono text-slate-400 block">
                                        Comprobante: {a.ticket_code}
                                      </span>
                                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                                        Dr. {a.doctor_last}, {a.doctor_first}
                                      </h4>
                                      <span className="text-xs text-sky-700 font-semibold">{a.specialty_name}</span>
                                    </div>

                                    {/* Status Badge */}
                                    {isAttended && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 shrink-0">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Atendido
                                      </span>
                                    )}
                                    {isAbsent && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 shrink-0">
                                        <Clock className="w-3 h-3" />
                                        Ausente
                                      </span>
                                    )}
                                    {isCancelled && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1 shrink-0">
                                        <XCircle className="w-3 h-3" />
                                        Cancelado
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1">
                                    <p><strong>Fecha de atención:</strong> {formatDateSpanish(a.appointment_date)} {a.time_slot ? `(${a.time_slot})` : ''}</p>
                                    <p><strong>Ubicación:</strong> {a.consultorio || 'Consultorios Externos'}</p>
                                    <p><strong>Turno asignado:</strong> Nº {a.turn_number}</p>
                                  </div>

                                  {/* Cancellation reason if applicable */}
                                  {isCancelled && a.cancellation_reason && (
                                    <div className="text-[11px] text-rose-800 bg-rose-50 p-2 rounded-lg border border-rose-200">
                                      <strong>Motivo de cancelación:</strong> {a.cancellation_reason}
                                    </div>
                                  )}

                                  {/* Clinical Evolution / Medical Summary */}
                                  {hasClinicalDetails && (
                                    <div className="bg-[#F0F7FF] border border-[#CDE1FF] rounded-xl p-2.5 space-y-1.5">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-1 text-xs font-bold text-[#003B73]">
                                          <Stethoscope className="w-3.5 h-3.5 text-[#005CB9]" />
                                          <span>Resumen de Atención Médica:</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setMobileExpandedNoteId(isExpanded ? null : a.id)}
                                          className="text-[11px] font-bold text-sky-700 underline cursor-pointer"
                                        >
                                          {isExpanded ? 'Ocultar' : 'Ver detalle'}
                                        </button>
                                      </div>

                                      {a.clinical_reason && (
                                        <p className="text-[11px] text-slate-700">
                                          <strong>Motivo:</strong> {a.clinical_reason}
                                        </p>
                                      )}

                                      {a.clinical_diagnosis && (
                                        <p className="text-[11px] text-slate-800">
                                          <strong>Diagnóstico:</strong>{' '}
                                          <span className="font-semibold text-sky-950">
                                            {a.clinical_diagnosis}
                                          </span>
                                        </p>
                                      )}

                                      {isExpanded && a.clinical_treatment_plan && (
                                        <div className="pt-2 border-t border-sky-200/60 text-[11px] text-slate-700 space-y-1">
                                          <strong className="text-slate-900 block flex items-center gap-1">
                                            <FileText className="w-3 h-3 text-[#005CB9]" />
                                            Indicaciones y Tratamiento:
                                          </strong>
                                          <p className="bg-white p-2 rounded-lg border border-sky-200 leading-relaxed text-slate-800">
                                            {a.clinical_treatment_plan}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Actions */}
                                  <div className="flex gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadReceipt(a)}
                                      className="flex-1 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Constancia PNG</span>
                                    </button>

                                    <a
                                      href={getWhatsAppShareUrl(a)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 border border-emerald-200 cursor-pointer"
                                    >
                                      <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Compartir</span>
                                    </a>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 mt-6">
            <button
              type="button"
              onClick={() => {
                const hadResults = lookupResults.length > 0;
                setMobileStep('welcome');
                if (hadResults) onFinishVisit?.('lookup');
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition text-center cursor-pointer"
            >
              {lookupResults.length > 0 ? 'Finalizar consulta y salir' : 'Volver al inicio'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile DNI Camera Scanner Modal */}
      <DniScannerModal
        isOpen={mobileDniScannerOpen}
        onClose={() => setMobileDniScannerOpen(false)}
        onDniDetected={handleMobileDniDetected}
        title="Escanear DNI — Hospital Eva Perón"
        subtitle="Apunte la cámara al código de barras o QR de su DNI"
      />
    </div>
  );
};
