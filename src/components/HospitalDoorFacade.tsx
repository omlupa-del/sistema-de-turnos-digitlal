import React, { useState } from 'react';
import { DoorOpen, Maximize2, RotateCcw, ShieldCheck, Sparkles, MapPin } from 'lucide-react';
import atriumBg from '../assets/images/futuristic_hospital_atrium_1796745364563.jpg';

interface HospitalDoorFacadeProps {
  variant?: 'desktop' | 'mobile';
  onOpenFullEntrance?: () => void;
}

export const HospitalDoorFacade: React.FC<HospitalDoorFacadeProps> = ({
  variant = 'desktop',
  onOpenFullEntrance
}) => {
  const [doorOpen, setDoorOpen] = useState(false);
  const [atriumError, setAtriumError] = useState(false);
  const [facadeError, setFacadeError] = useState(false);

  const isMobile = variant === 'mobile';

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-slate-950 select-none ${
        isMobile ? 'min-h-60' : 'min-h-80 lg:min-h-full'
      }`}
    >
      {/* INTERIOR LAYER: Futuristic Smart Hospital Atrium (revealed when doors slide open) */}
      <div
        className="absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] bg-[radial-gradient(circle_at_50%_35%,#0ea5e9_0%,#0f172a_55%,#020617_100%)]"
        style={{
          transform: doorOpen ? 'scale(1)' : 'scale(1.08)',
          opacity: doorOpen ? 1 : 0.25
        }}
      >
        {!atriumError && (
          <img
            src={atriumBg}
            alt="Recepción futurista del Hospital Municipal Eva Perón"
            referrerPolicy="no-referrer"
            onError={() => setAtriumError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/65" />
      </div>

      {/* EXTERIOR LAYER: Authentic Hospital Municipal Eva Perón Entrance Photo */}
      <div
        className="absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950"
        style={{
          transform: doorOpen ? 'scale(1.16)' : 'scale(1)',
          opacity: doorOpen ? 0 : 1
        }}
      >
        {!facadeError && (
          <img
            src="/assets/aistudio/image_a54b8403.png"
            alt="Fachada del Hospital Municipal Eva Perón en Calle Uriburu, Punta Alta"
            referrerPolicy="no-referrer"
            onError={() => setFacadeError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-slate-950/35" />
      </div>

      {/* ARCHITECTURAL SLIDING DOUBLE GLASS DOORS OVER THE ENTRANCE */}
      <div
        onClick={() => setDoorOpen(prev => !prev)}
        role="button"
        tabIndex={0}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setDoorOpen(prev => !prev);
          }
        }}
        aria-label={
          doorOpen
            ? 'Puerta del hospital abierta. Presione para cerrar.'
            : 'Puerta del hospital cerrada. Presione para abrir y ver mensaje de bienvenida.'
        }
        className="absolute inset-0 z-10 flex cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        {/* Subtle Optical Header Beam */}
        <div
          className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-xl backdrop-blur-md border text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-500 whitespace-nowrap ${
            doorOpen
              ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200'
              : 'bg-slate-950/80 border-sky-400/40 text-sky-100'
          }`}
        >
          {doorOpen ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <DoorOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          )}
          <span>{doorOpen ? 'Acceso Abierto · Bienvenido' : 'Acceso Inteligente · Toque la puerta'}</span>
        </div>

        {/* Left Glass Sliding Door */}
        <div
          className="relative w-1/2 h-full overflow-hidden border-r border-sky-300/60 bg-gradient-to-r from-slate-950/35 via-sky-900/15 to-sky-400/20 backdrop-blur-[1.5px] transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-end pr-3"
          style={{
            transform: doorOpen ? 'translateX(-104%)' : 'translateX(0%)'
          }}
        >
          {!doorOpen && (
            <div className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-glass-sheen" />
          )}
          <div className="w-1 h-16 rounded-full bg-gradient-to-b from-white via-sky-200 to-white/70 shadow-[0_0_12px_rgba(186,230,253,0.7)]" />
          {/* Central Door Seal (Left half anchor) */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20 w-12 h-12 rounded-full bg-slate-950/85 border border-sky-300/70 backdrop-blur-md flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.45)]">
            <DoorOpen className="w-5 h-5 text-sky-300" />
          </div>
        </div>

        {/* Right Glass Sliding Door */}
        <div
          className="relative w-1/2 h-full overflow-hidden border-l border-sky-300/60 bg-gradient-to-l from-slate-950/35 via-sky-900/15 to-sky-400/20 backdrop-blur-[1.5px] transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-start pl-3"
          style={{
            transform: doorOpen ? 'translateX(104%)' : 'translateX(0%)'
          }}
        >
          {!doorOpen && (
            <div className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-glass-sheen" />
          )}
          <div className="w-1 h-16 rounded-full bg-gradient-to-b from-white via-sky-200 to-white/70 shadow-[0_0_12px_rgba(186,230,253,0.7)]" />
        </div>
      </div>

      {/* FUTURISTIC WELCOME OVERLAY REVEALED INSIDE OPEN DOORS */}
      <div
        className={`absolute inset-0 z-20 pointer-events-none flex flex-col justify-center items-center text-center px-5 transition-all duration-700 ${
          doorOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="max-w-sm rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-white/20 p-4 sm:p-5 shadow-2xl space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-sky-300 text-[11px] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hospital del Futuro · Eva Perón</span>
          </div>
          <h3 className="font-display font-bold text-white text-base sm:text-xl leading-snug">
            Bienvenido a una nueva era de cuidado médico
          </h3>
          {!isMobile && (
            <p className="text-xs text-slate-200 leading-relaxed">
              Atención pública inteligente, ágil y humana en Calle Uriburu 650. Tus turnos e historial clínico conectados en un solo lugar.
            </p>
          )}
        </div>
      </div>

      {/* BOTTOM ACTION BAR (Door Controls + Location) */}
      <div
        className={`absolute inset-x-0 z-30 px-4 flex flex-wrap items-end justify-between gap-2 ${
          isMobile ? 'bottom-12 pb-1' : 'bottom-4'
        }`}
      >
        {!isMobile ? (
          <div className="text-white text-xs space-y-0.5 pointer-events-none">
            <span className="font-extrabold block text-sm text-white tracking-wide">
              HOSPITAL MUNICIPAL &ldquo;EVA PERÓN&rdquo;
            </span>
            <span className="text-slate-300 text-[11px] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Calle Uriburu 650 — Punta Alta
            </span>
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setDoorOpen(prev => !prev);
            }}
            className="px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white text-slate-950 font-bold text-xs shadow-lg transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {doorOpen ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-slate-700" />
                <span>Cerrar Puerta</span>
              </>
            ) : (
              <>
                <DoorOpen className="w-3.5 h-3.5 text-sky-700" />
                <span>Abrir Puerta</span>
              </>
            )}
          </button>

          {onOpenFullEntrance && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onOpenFullEntrance();
              }}
              className="px-3.5 py-2 rounded-xl bg-sky-600/95 hover:bg-sky-500 text-white font-bold text-xs shadow-lg border border-sky-400/40 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Ver portal de bienvenida futurista en pantalla completa"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Portal</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
