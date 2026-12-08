import React, { useEffect, useState } from 'react';
import { MapPin, Sparkles } from 'lucide-react';
import atriumBg from '../assets/images/eva_peron_futuristic_atrium_1796746215366.jpg';

interface HospitalDoorFacadeProps {
  variant?: 'desktop' | 'mobile';
  autoOpenReady?: boolean;
}

export const HospitalDoorFacade: React.FC<HospitalDoorFacadeProps> = ({
  variant = 'desktop',
  autoOpenReady = true
}) => {
  const [doorOpen, setDoorOpen] = useState(false);
  const [atriumError, setAtriumError] = useState(false);
  const [facadeError, setFacadeError] = useState(false);

  const isMobile = variant === 'mobile';

  // Doors glide open automatically once the portal entrance completes
  useEffect(() => {
    if (!autoOpenReady) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDoorOpen(true);
      return;
    }

    const t = window.setTimeout(() => {
      setDoorOpen(true);
    }, 350);

    return () => window.clearTimeout(t);
  }, [autoOpenReady]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-slate-950 select-none ${
        isMobile ? 'min-h-60' : 'min-h-80 lg:min-h-full'
      }`}
      style={{ perspective: '1200px' }}
    >
      {/* INTERIOR LAYER: Custom Futuristic Hospital Eva Perón Atrium */}
      <div
        className="absolute inset-0 transition-all duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)] bg-[radial-gradient(circle_at_50%_35%,#0ea5e9_0%,#0f172a_55%,#020617_100%)]"
        style={{
          transform: doorOpen ? 'scale(1)' : 'scale(1.12)',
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
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/55" />
      </div>

      {/* EXTERIOR LAYER: Authentic Hospital Municipal Eva Perón Entrance Photo */}
      <div
        className="absolute inset-0 transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950"
        style={{
          transform: doorOpen ? 'scale(1.26)' : 'scale(1)',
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

      {/* ARCHITECTURAL 3D SLIDING DOUBLE GLASS DOORS */}
      <div className="absolute inset-0 z-10 flex pointer-events-none">
        {doorOpen && (
          <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-28 z-20 flex items-center justify-center">
            <div className="w-full h-full bg-gradient-to-r from-transparent via-sky-100/70 to-transparent blur-lg animate-threshold-burst" />
          </div>
        )}

        {/* Left 3D Glass Sliding Door */}
        <div
          className="relative w-1/2 h-full overflow-hidden border-r border-sky-200/70 bg-gradient-to-r from-slate-950/45 via-sky-900/20 to-sky-400/20 backdrop-blur-[2px] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-end pr-3"
          style={{
            transformOrigin: 'left center',
            transform: doorOpen ? 'translateX(-106%) rotateY(14deg)' : 'translateX(0%) rotateY(0deg)'
          }}
        >
          <div className="w-1.5 h-16 rounded-full bg-gradient-to-b from-white via-sky-200 to-white/70 shadow-[0_0_14px_rgba(186,230,253,0.75)]" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20 w-12 h-12 rounded-full bg-slate-950/90 border border-sky-300/75 backdrop-blur-md flex items-center justify-center shadow-[0_0_26px_rgba(56,189,248,0.5)] text-sky-200 font-bold text-lg">
            +
          </div>
        </div>

        {/* Right 3D Glass Sliding Door */}
        <div
          className="relative w-1/2 h-full overflow-hidden border-l border-sky-200/70 bg-gradient-to-l from-slate-950/45 via-sky-900/20 to-sky-400/20 backdrop-blur-[2px] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-start pl-3"
          style={{
            transformOrigin: 'right center',
            transform: doorOpen ? 'translateX(106%) rotateY(-14deg)' : 'translateX(0%) rotateY(0deg)'
          }}
        >
          <div
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 w-12 h-12 rounded-full bg-slate-950/90 border border-sky-300/75 backdrop-blur-md flex items-center justify-center shadow-[0_0_26px_rgba(56,189,248,0.5)] text-sky-200 font-bold text-lg"
            style={{ clipPath: 'inset(0 0 0 50%)' }}
          >
            +
          </div>
          <div className="w-1.5 h-16 rounded-full bg-gradient-to-b from-white via-sky-200 to-white/70 shadow-[0_0_14px_rgba(186,230,253,0.75)]" />
        </div>
      </div>

      {/* CLEAN ARCHITECTURAL INTERIOR BADGE REVEALED INSIDE */}
      <div
        className={`absolute inset-0 z-20 pointer-events-none flex flex-col justify-center items-center text-center px-5 transition-all duration-700 ${
          doorOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="max-w-sm rounded-2xl bg-slate-950/75 backdrop-blur-xl border border-white/20 p-4 sm:p-5 shadow-2xl space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-sky-300 text-[11px] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hospital Municipal Eva Perón</span>
          </div>
          <h3 className="font-display font-bold text-white text-base sm:text-xl leading-snug">
            Bienvenido a una nueva era de cuidado médico
          </h3>
          {!isMobile && (
            <p className="text-xs text-slate-200 leading-relaxed">
              Atención pública inteligente, ágil y humana en Calle Uriburu 650.
            </p>
          )}
        </div>
      </div>

      {/* QUIET INSTITUTIONAL LOCATION FOOTER (DESKTOP ONLY) */}
      {!isMobile && (
        <div className="absolute inset-x-0 bottom-4 z-30 px-5 pointer-events-none">
          <div className="text-white text-xs space-y-0.5">
            <span className="font-extrabold block text-sm text-white tracking-wide">
              HOSPITAL MUNICIPAL &ldquo;EVA PERÓN&rdquo;
            </span>
            <span className="text-slate-300 text-[11px] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Calle Uriburu 650 — Punta Alta
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
