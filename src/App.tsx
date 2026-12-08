import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.tsx';
import { BookingWizard } from './components/BookingWizard.tsx';
import { MyTurnosModal } from './components/MyTurnosModal.tsx';
import { QrModal } from './components/QrModal.tsx';
import { AdminLogin } from './components/admin/AdminLogin.tsx';
import { AdminPanel } from './components/admin/AdminPanel.tsx';
import { MobileApp } from './components/mobile/MobileApp.tsx';
import { HospitalPresentationModal } from './components/HospitalPresentationModal.tsx';
import { OfficialScheduleFlyerModal } from './components/OfficialScheduleFlyerModal.tsx';
import { DoctorConsultorioStandalone } from './components/DoctorConsultorioStandalone.tsx';
import { HospitalFuturisticEntrance } from './components/HospitalFuturisticEntrance.tsx';
import { api, authStorage } from './api.ts';
import { AdminUser } from './types.ts';
import { Building2, Phone, MapPin, Clock, ShieldCheck, HeartPulse, QrCode, Smartphone, Monitor, Play, Calendar, Stethoscope } from 'lucide-react';

export default function App() {
  const [currentView, setCurrentView] = useState<'booking' | 'lookup' | 'admin' | 'specialist_consultorio'>('booking');
  const [textSize, setTextSize] = useState<'normal' | 'large' | 'xl'>('normal');

  // Mobile mode: checks if mobile screen or toggled by user
  const [isMobileMode, setIsMobileMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('mobile') === '1') return true;
      if (urlParams.has('admin') || urlParams.has('consultorio') || urlParams.has('medico')) return false;
      return window.innerWidth < 768;
    }
    return false;
  });

  // Modals
  const [isLookupModalOpen, setIsLookupModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isPresentationOpen, setIsPresentationOpen] = useState(false);
  const [isFlyerOpen, setIsFlyerOpen] = useState(false);
  const [showPresenterToolbar, setShowPresenterToolbar] = useState(false);
  const [doorOverlay, setDoorOverlay] = useState<{
    open: boolean;
    mode: 'enter' | 'exit';
    exitReason?: 'booking' | 'lookup';
  }>(() => {
    if (typeof window === 'undefined') return { open: false, mode: 'enter' };
    const p = new URLSearchParams(window.location.search);
    if (p.has('admin') || p.has('consultorio') || p.has('especialista') || p.has('medico') || p.has('lookup')) {
      return { open: false, mode: 'enter' };
    }
    return { open: true, mode: 'enter' };
  });

  const handleCompleteDoorCeremony = () => {
    setDoorOverlay(prev => ({ ...prev, open: false }));
  };

  const triggerFarewell = (reason: 'booking' | 'lookup') => {
    setDoorOverlay({ open: true, mode: 'exit', exitReason: reason });
  };

  // Admin user state
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    // Check if admin token exists
    const token = authStorage.getToken();
    if (token) {
      api.adminMe()
        .then(user => setAdminUser(user))
        .catch(() => authStorage.clearToken());
    }

    // Check URL parameters for direct ticket lookup or admin login
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('lookup')) {
      setIsLookupModalOpen(true);
    }
    if (urlParams.has('admin')) {
      setIsAdminLoginOpen(true);
    }
    if (urlParams.has('presentacion') || urlParams.has('video')) {
      setIsPresentationOpen(true);
    }
    if (urlParams.has('flyer') || urlParams.has('cronograma')) {
      setIsFlyerOpen(true);
    }
    if (urlParams.has('consultorio') || urlParams.has('especialista') || urlParams.has('medico')) {
      setCurrentView('specialist_consultorio');
    }
    if (urlParams.has('qr') || urlParams.has('afiche')) {
      setIsQrModalOpen(true);
    }

    // Discreet keyboard shortcut for hospital staff (Ctrl+Shift+A)
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        setIsAdminLoginOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Auto-detect resize if user hasn't explicitly set it
    const handleResize = () => {
      const p = new URLSearchParams(window.location.search);
      if (!p.has('mobile') && !p.has('desktop')) {
        if (window.innerWidth < 768 && !isMobileMode) {
          setIsMobileMode(true);
        }
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleAdminLoginSuccess = (user: AdminUser) => {
    setAdminUser(user);
    setCurrentView('admin');
    setIsMobileMode(false);
  };

  const handleAdminLogout = () => {
    api.adminLogout().finally(() => {
      setAdminUser(null);
      setCurrentView('booking');
    });
  };

  return (
    <div className={`min-h-screen flex flex-col bg-slate-100 font-sans selection:bg-sky-500 selection:text-white ${
      textSize === 'xl' ? 'text-lg' : textSize === 'large' ? 'text-base' : 'text-sm'
    }`}>
      {/* Institutional Desktop Header (Hidden on standalone mobile view unless in admin) */}
      {!isMobileMode || currentView === 'admin' ? (
        <Header
          onGoHome={() => {
            setCurrentView('booking');
            setIsMobileMode(false);
          }}
          onOpenLookup={() => setIsLookupModalOpen(true)}
          onOpenQr={() => setIsQrModalOpen(true)}
          onOpenAdmin={() => {
            if (adminUser) {
              setCurrentView(currentView === 'admin' ? 'booking' : 'admin');
            } else {
              setIsAdminLoginOpen(true);
            }
          }}
          onOpenConsultorio={() => {
            setCurrentView('specialist_consultorio');
            setIsMobileMode(false);
          }}
          onToggleMobileMode={() => setIsMobileMode(!isMobileMode)}
          isMobileMode={isMobileMode}
          isAdminLoggedIn={!!adminUser}
          textSize={textSize}
          setTextSize={setTextSize}
          currentView={currentView}
          onOpenPresentation={() => setIsPresentationOpen(true)}
          onOpenFlyer={() => setIsFlyerOpen(true)}
        />
      ) : null}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {currentView === 'specialist_consultorio' ? (
          <DoctorConsultorioStandalone
            onBackToPatientView={() => setCurrentView('booking')}
            onOpenMobileDemo={() => {
              setIsMobileMode(true);
              setCurrentView('booking');
            }}
            onOpenQrGenerator={() => setIsQrModalOpen(true)}
          />
        ) : currentView === 'admin' && adminUser ? (
          <AdminPanel
            user={adminUser}
            onLogout={handleAdminLogout}
            onReturnToPublic={() => {
              setCurrentView('booking');
            }}
            onOpenQr={() => setIsQrModalOpen(true)}
          />
        ) : isMobileMode ? (
          /* Mobile App Experience matching Flujo de turnos médicos en azul.png */
          <div className="flex-1 py-0 md:py-6 flex items-center justify-center">
            <MobileApp
              onOpenDesktopPortal={() => setIsMobileMode(false)}
              onOpenAdmin={() => {
                if (adminUser) setCurrentView('admin');
                else setIsAdminLoginOpen(true);
              }}
              onOpenConsultorio={() => {
                setCurrentView('specialist_consultorio');
                setIsMobileMode(false);
              }}
              onOpenQrModal={() => setIsQrModalOpen(true)}
              initialLookupOpen={currentView === 'lookup'}
              onOpenPresentation={() => setIsPresentationOpen(true)}
              onOpenFlyer={() => setIsFlyerOpen(true)}
              onFinishVisit={triggerFarewell}
              autoOpenDoor={!doorOverlay.open}
            />
          </div>
        ) : (
          /* Full Institutional Desktop Portal */
          <BookingWizard
            onLookupClick={() => setIsLookupModalOpen(true)}
            textSize={textSize}
            onOpenPresentation={() => setIsPresentationOpen(true)}
            onOpenFlyer={() => setIsFlyerOpen(true)}
            onFinishBookingVisit={() => triggerFarewell('booking')}
            autoOpenDoor={!doorOverlay.open}
          />
        )}
      </main>

      {/* Modals */}
      <HospitalFuturisticEntrance
        isOpen={doorOverlay.open}
        mode={doorOverlay.mode}
        exitReason={doorOverlay.exitReason}
        onComplete={handleCompleteDoorCeremony}
      />
      <MyTurnosModal
        isOpen={isLookupModalOpen}
        onClose={() => setIsLookupModalOpen(false)}
        onFinishConsultation={() => triggerFarewell('lookup')}
      />

      <QrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
      />

      <AdminLogin
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={handleAdminLoginSuccess}
      />

      <HospitalPresentationModal
        isOpen={isPresentationOpen}
        onClose={() => setIsPresentationOpen(false)}
        onLaunchMobileDemo={() => {
          setIsMobileMode(true);
          setCurrentView('booking');
        }}
        onLaunchDesktopDemo={() => {
          setIsMobileMode(false);
          setCurrentView('booking');
        }}
        onOpenFlyer={() => {
          setIsFlyerOpen(true);
        }}
      />

      <OfficialScheduleFlyerModal
        isOpen={isFlyerOpen}
        onClose={() => setIsFlyerOpen(false)}
      />

      {/* Institutional Footer (Visible on desktop mode) */}
      {(!isMobileMode || currentView === 'admin') && (
        <footer className="no-print bg-slate-950 text-slate-400 border-t border-slate-900 text-xs py-10 mt-12">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Col 1: Identity */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Building2 className="w-5 h-5 text-sky-500" />
                <span>HOSPITAL EVA PERÓN</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;. Institución pública de salud del Partido de Coronel Rosales, Provincia de Buenos Aires.
              </p>
              <div className="text-[11px] text-slate-500 flex items-center gap-2">
                <span>Gestión de Salud Pública Municipal</span>
              </div>
            </div>

            {/* Col 2: Contact & Location */}
            <div className="space-y-2">
              <h4 className="font-bold uppercase text-slate-200 text-xs tracking-wide">
                Ubicación y Atención
              </h4>
              <p className="flex items-start gap-1.5 text-xs text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span>Calle Uriburu 650<br />Punta Alta (B8109), Bs. As.</span>
              </p>
              <p className="flex items-center gap-1.5 text-xs text-slate-300 pt-1">
                <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Conmutador: (02932) 421222</span>
              </p>
              <p className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>Guardia Médica 24 hs: Línea 107</span>
              </p>
            </div>

            {/* Col 3: Quota Policy & Patient Rights */}
            <div className="space-y-2">
              <h4 className="font-bold uppercase text-slate-200 text-xs tracking-wide">
                Marco Normativo Asistencial
              </h4>
              <ul className="space-y-1.5 text-[11px] text-slate-400 leading-relaxed">
                <li>· Cupo regulado de 20 turnos diarios por profesional médico.</li>
                <li>· Cierre automático al completarse el vigésimo turno de la jornada.</li>
                <li>· Reintegro inmediato de cupo en cancelaciones voluntarias.</li>
                <li>· Ley Nacional 26.529 de Derechos del Paciente e Historia Clínica.</li>
              </ul>
            </div>

            {/* Col 4: Quick Links & Mobile */}
            <div className="space-y-3">
              <h4 className="font-bold uppercase text-slate-200 text-xs tracking-wide">
                Servicios Digitales
              </h4>
              <div className="space-y-2">
                <button
                  onClick={() => setIsMobileMode(true)}
                  className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-800 rounded-lg text-sky-400 hover:text-sky-300 transition flex items-center gap-2 text-xs font-semibold"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Abrir App para Celulares (Flujo Azul)</span>
                </button>
                <button
                  onClick={() => setIsLookupModalOpen(true)}
                  className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition block text-xs"
                >
                  Consultar o Cancelar Mi Turno
                </button>
                <button
                  onClick={() => {
                    setCurrentView('specialist_consultorio');
                    setIsMobileMode(false);
                  }}
                  className="w-full text-left px-3 py-2 bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-800/60 rounded-lg text-indigo-300 hover:text-white transition flex items-center gap-2 text-xs font-bold"
                >
                  <Stethoscope className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Consultorio del Especialista (La Otra Cara)</span>
                </button>
                <button
                  onClick={() => setIsQrModalOpen(true)}
                  className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition flex items-center gap-2 text-xs"
                >
                  <QrCode className="w-3.5 h-3.5 text-slate-400" />
                  <span>Generador Oficial de QR y Afiches</span>
                </button>
                <button
                  onClick={() => setIsPresentationOpen(true)}
                  className="w-full text-left px-3 py-2 bg-sky-950/80 hover:bg-sky-900 border border-sky-800/60 rounded-lg text-sky-300 hover:text-white transition flex items-center gap-2 text-xs font-bold"
                >
                  <Play className="w-3.5 h-3.5 text-sky-400 fill-current" />
                  <span>Presentación / Video Explicativo</span>
                </button>
                <button
                  onClick={() => setIsFlyerOpen(true)}
                  className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition flex items-center gap-2 text-xs"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Afiche Oficial (33 Especialidades)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom copyright and legal */}
          <div className="max-w-7xl mx-auto px-6 mt-8 pt-6 border-t border-slate-900 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-slate-500">
            <p>
              © {new Date().getFullYear()} Municipalidad de Coronel Rosales · Hospital Municipal de Agudos Dr. Eva Perón (Calle Uriburu 650).
            </p>
            <div className="flex items-center gap-2">
              <span>Protección de Datos Sanitarios: Ley 25.326 y Secreto Médico.</span>
              <button
                onClick={() => {
                  if (adminUser) setCurrentView('admin');
                  else setIsAdminLoginOpen(true);
                }}
                className="text-slate-600 hover:text-slate-400 transition text-[11px]"
                title="Acceso reservado a personal médico y administrativo (Ctrl+Shift+A)"
              >
                · Acceso institucional
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
