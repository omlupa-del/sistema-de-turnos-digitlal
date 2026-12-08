import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  DoorOpen,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import atriumBg from '../assets/images/futuristic_hospital_atrium_1796745364563.jpg';

interface HospitalFuturisticEntranceProps {
  isOpen: boolean;
  onEnterPortal: () => void;
  onOpenLookup: () => void;
  onDismiss: () => void;
}

type DoorStage = 'closed' | 'scanning' | 'opening' | 'welcomed';

function getGreetingByHour(): string {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 12) return 'Buenos días';
  if (hour >= 12 && hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export const HospitalFuturisticEntrance: React.FC<HospitalFuturisticEntranceProps> = ({
  isOpen,
  onEnterPortal,
  onOpenLookup,
  onDismiss
}) => {
  const [stage, setStage] = useState<DoorStage>('closed');
  const [cycleKey, setCycleKey] = useState(0);
  const [atriumError, setAtriumError] = useState(false);
  const [facadeError, setFacadeError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onDismiss]);

  useEffect(() => {
    if (!isOpen) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setStage('welcomed');
      return;
    }

    setStage('closed');
    const t1 = window.setTimeout(() => setStage('scanning'), 380);
    const t2 = window.setTimeout(() => setStage('opening'), 1450);
    const t3 = window.setTimeout(() => setStage('welcomed'), 2500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isOpen, cycleKey]);

  if (!isOpen) return null;

  const isDoorOpen = stage === 'opening' || stage === 'welcomed';
  const greeting = getGreetingByHour();

  const handleManualOpen = () => {
    if (stage === 'closed' || stage === 'scanning') {
      setStage('opening');
      window.setTimeout(() => setStage('welcomed'), 950);
    }
  };

  const handleReplay = () => {
    setCycleKey(k => k + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950 text-white overflow-y-auto overflow-x-hidden flex flex-col justify-between"
      role="dialog"
      aria-modal="true"
      aria-label="Portal de Bienvenida del Hospital Municipal Eva Perón"
    >
      {/* BACKGROUND LAYER 1: Futuristic Smart Hospital Atrium (revealed as doors open) */}
      <div
        className="fixed inset-0 transition-all duration-1000 ease-out bg-[radial-gradient(circle_at_50%_30%,#0ea5e9_0%,#0f172a_55%,#020617_100%)]"
        style={{
          transform: isDoorOpen ? 'scale(1)' : 'scale(1.06)',
          opacity: isDoorOpen ? 1 : 0.25
        }}
      >
        {!atriumError && (
          <img
            src={atriumBg}
            alt="Atrio médico futurista del Hospital Municipal Eva Perón"
            referrerPolicy="no-referrer"
            onError={() => setAtriumError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-slate-950/88" />
      </div>

      {/* BACKGROUND LAYER 2: Real Hospital Municipal Eva Peron Exterior Facade with Architectural Door Framing */}
      <div
        className="fixed inset-0 pointer-events-none transition-all duration-1000 ease-out flex items-center justify-center bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950"
        style={{
          transform: isDoorOpen ? 'scale(1.22)' : 'scale(1)',
          opacity: stage === 'welcomed' ? 0 : isDoorOpen ? 0.15 : 1
        }}
      >
        {!facadeError && (
          <img
            src="/assets/aistudio/image_a54b8403.png"
            alt="Fachada oficial del Hospital Municipal Eva Perón, Calle Uriburu 650"
            referrerPolicy="no-referrer"
            onError={() => setFacadeError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/70" />
      </div>

      {/* ARCHITECTURAL SLIDING DOUBLE GLASS DOORS */}
      <div
        className={`fixed inset-0 z-10 pointer-events-none flex items-center justify-center transition-opacity duration-700 ${
          stage === 'welcomed' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative w-full h-full max-w-5xl mx-auto flex overflow-hidden">
          {/* Top Sensor Lintel Beam */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 shadow-2xl">
            {stage === 'opening' ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : stage === 'scanning' ? (
              <ScanLine className="w-4 h-4 text-sky-400 shrink-0" />
            ) : (
              <DoorOpen className="w-4 h-4 text-sky-300 shrink-0" />
            )}
            <span className="text-xs font-medium tracking-wide text-slate-100 whitespace-nowrap">
              {stage === 'closed' && 'Acceso Principal · Hospital Municipal Eva Perón'}
              {stage === 'scanning' && 'Sensor de bienvenida activado · Abriendo acceso'}
              {stage === 'opening' && 'Acceso habilitado · Bienvenido'}
            </span>
          </div>

          {/* Left Sliding Smart Glass Door */}
          <div
            onClick={handleManualOpen}
            className="pointer-events-auto cursor-pointer relative w-1/2 h-full overflow-hidden border-r-2 border-sky-300/60 bg-gradient-to-r from-slate-900/55 via-sky-950/35 to-sky-900/40 backdrop-blur-[3px] shadow-[inset_-12px_0_32px_rgba(14,165,233,0.16)] flex items-center justify-end pr-6 sm:pr-10 transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: isDoorOpen ? 'translateX(-104%)' : 'translateX(0%)'
            }}
          >
            {!isDoorOpen && (
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-glass-sheen" />
            )}
            {/* Brushed Titanium Edge & Architectural Etched Stripes */}
            <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-slate-200/75 via-slate-400/40 to-transparent" />
            <div className="w-full max-w-[220px] space-y-3 opacity-35 mr-4 hidden sm:block">
              <div className="h-[1px] bg-gradient-to-l from-sky-300 to-transparent" />
              <div className="h-[1px] bg-gradient-to-l from-white/70 to-transparent" />
              <div className="h-[1px] bg-gradient-to-l from-sky-300 to-transparent" />
            </div>

            {/* Door Handle / Architectural Grip */}
            <div className="relative z-20 flex flex-col items-center gap-2">
              <div className="w-2 h-28 rounded-full bg-gradient-to-b from-slate-100 via-sky-200 to-slate-300 shadow-[0_0_20px_rgba(186,230,253,0.4)]" />
            </div>

            {/* Left Half of Central Seal */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-30 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-950/85 border border-sky-300/60 backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_0_40px_rgba(14,165,233,0.35)]">
              <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-300/40 flex items-center justify-center text-sky-200 font-bold text-xl">
                +
              </div>
              <span className="text-[10px] font-semibold tracking-wider text-sky-100 mt-1.5">
                HOSPITAL
              </span>
            </div>
          </div>

          {/* Right Sliding Smart Glass Door */}
          <div
            onClick={handleManualOpen}
            className="pointer-events-auto cursor-pointer relative w-1/2 h-full overflow-hidden border-l-2 border-sky-300/60 bg-gradient-to-l from-slate-900/55 via-sky-950/35 to-sky-900/40 backdrop-blur-[3px] shadow-[inset_12px_0_32px_rgba(14,165,233,0.16)] flex items-center justify-start pl-6 sm:pl-10 transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: isDoorOpen ? 'translateX(104%)' : 'translateX(0%)'
            }}
          >
            {!isDoorOpen && (
              <div className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-glass-sheen" />
            )}
            {/* Brushed Titanium Edge & Architectural Etched Stripes */}
            <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-slate-200/75 via-slate-400/40 to-transparent" />

            {/* Door Handle / Architectural Grip */}
            <div className="relative z-20 flex flex-col items-center gap-2">
              <div className="w-2 h-28 rounded-full bg-gradient-to-b from-slate-100 via-sky-200 to-slate-300 shadow-[0_0_20px_rgba(186,230,253,0.4)]" />
            </div>

            <div className="w-full max-w-[220px] space-y-3 opacity-35 ml-4 hidden sm:block">
              <div className="h-[1px] bg-gradient-to-r from-sky-300 to-transparent" />
              <div className="h-[1px] bg-gradient-to-r from-white/70 to-transparent" />
              <div className="h-[1px] bg-gradient-to-r from-sky-300 to-transparent" />
            </div>
          </div>

          {/* Optical Light Sweep Beam along Center Seam during 'scanning' */}
          {stage === 'scanning' && (
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1.5 z-40 overflow-hidden">
              <div className="w-full h-40 bg-gradient-to-b from-transparent via-sky-300 to-transparent shadow-[0_0_24px_rgba(56,189,248,0.95)] animate-sensor-sweep" />
            </div>
          )}

          {/* Prompt when closed */}
          {(stage === 'closed' || stage === 'scanning') && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
              <button
                type="button"
                onClick={handleManualOpen}
                className="px-6 py-3 rounded-2xl bg-white text-slate-950 font-bold text-sm shadow-2xl hover:bg-sky-50 transition-all flex items-center gap-2.5 cursor-pointer"
              >
                <DoorOpen className="w-4 h-4 text-sky-700" />
                <span>Abrir Puertas e Ingresar</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FOREGROUND TOP BAR (Always reachable) */}
      <div className="relative z-30 max-w-6xl w-full mx-auto px-6 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center font-bold text-sky-200">
            +
          </div>
          <div>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-white block">
              Hospital Municipal Dr. Eva Perón
            </span>
            <span className="text-xs text-slate-300 block">
              Punta Alta · Coronel Rosales
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {stage === 'welcomed' && (
            <button
              type="button"
              onClick={handleReplay}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
              title="Cerrar puertas y volver a abrir"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Repetir Apertura</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
          >
            <span>Ir directo al portal</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* FOREGROUND LAYER 3: FUTURISTIC NEXT-GEN PATIENT WELCOME CARD (revealed after doors open) */}
      <div className="relative z-20 max-w-4xl w-full mx-auto px-6 py-8 my-auto">
        <div
          className={`transition-all duration-700 ease-out ${
            stage === 'welcomed'
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-6 scale-95 pointer-events-none'
          }`}
        >
          <div className="rounded-3xl bg-slate-950/75 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(2,6,23,0.75)] p-7 sm:p-11 space-y-8">
            {/* Editorial Location & Greeting Line (Zero Pills) */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-sky-200 font-medium">
              <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
              <span>{greeting}, vecino y paciente</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300">Recepción Digital de Última Generación</span>
            </div>

            {/* Hero Futuristic Headline */}
            <div className="space-y-4">
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{
                  fontSize: 'clamp(1.85rem, 4vw, 3.25rem)',
                  textWrap: 'balance'
                }}
              >
                Bienvenido al Hospital del Futuro, pensado para cuidarte hoy.
              </h1>

              <p className="text-slate-200 text-sm sm:text-lg leading-relaxed max-w-2xl font-normal">
                Las puertas del <strong className="text-white font-semibold">Hospital Municipal &ldquo;Dr. Eva Perón&rdquo;</strong> se abren con una atención pública más humana, rápida y transparente. Sin esperas de madrugada: elegís tu especialidad, validás tu DNI con la cámara y llevás tu historia de turnos siempre con vos.
              </p>
            </div>

            {/* 3 Clean Architectural Capabilities (No Nested Cards-in-Cards, Hairline Dividers) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-white/15">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold">
                  <Calendar className="w-4 h-4" />
                  <span>01. Turnos en Tiempo Real</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Disponibilidad verificada al instante en 34 especialidades, con 20 cupos diarios garantizados por médico.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold">
                  <ScanLine className="w-4 h-4" />
                  <span>02. Validación por Cámara</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Escaneá tu DNI argentino en segundos para completar tus datos y obtené tu pase QR institucional.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>03. Atención Conectada</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Consultá tus próximos turnos, historial de atenciones previas y las indicaciones de tu especialista.
                </p>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onEnterPortal}
                className="px-7 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm sm:text-base transition-all shadow-[0_12px_30px_rgba(14,165,233,0.35)] flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <span>Ingresar y Solicitar Turno</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenLookup}
                className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-all border border-white/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4 text-sky-300" />
                <span>Consultar Mis Turnos</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* QUIET FOOTER */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-6 pb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Calle Uriburu 650 · Punta Alta, Partido de Coronel Rosales</span>
        <span>Guardia Médica 24 hs: Línea 107 · Conmutador: (02932) 421222</span>
      </div>
    </div>
  );
};
