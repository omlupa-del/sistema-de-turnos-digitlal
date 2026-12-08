import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck, Sparkles, Volume2, X } from 'lucide-react';
import atriumBg from '../assets/images/eva_peron_futuristic_atrium_1796746215366.jpg';
import {
  ensureAudioUnlocked,
  FarewellReason,
  getDayPeriod,
  getFarewellCaptions,
  getGreetingPhrase,
  getWelcomeCaptions,
  playPortalArrivalSoundscape,
  playPortalClosingSoundscape,
  playPortalScanPulse,
  prefetchVoiceAudio,
  WelcomeVoicePlayer
} from '../utils/portalAudio.ts';

interface HospitalFuturisticEntranceProps {
  isOpen: boolean;
  mode: 'enter' | 'exit';
  exitReason?: FarewellReason;
  onComplete: () => void;
}

type CeremonyPhase =
  | 'facade_closed'
  | 'doors_opening'
  | 'inside_hospital'
  | 'doors_closing'
  | 'closed_hold';

export const HospitalFuturisticEntrance: React.FC<HospitalFuturisticEntranceProps> = ({
  isOpen,
  mode,
  exitReason = 'booking',
  onComplete
}) => {
  const [phase, setPhase] = useState<CeremonyPhase>(
    mode === 'enter' ? 'facade_closed' : 'inside_hospital'
  );
  const [fadingOut, setFadingOut] = useState(false);
  const [atriumError, setAtriumError] = useState(false);
  const [facadeError, setFacadeError] = useState(false);
  const [spectrum, setSpectrum] = useState<number[]>(() => new Array(16).fill(0.14));
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);

  const voicePlayerRef = useRef<WelcomeVoicePlayer | null>(null);
  if (!voicePlayerRef.current) {
    voicePlayerRef.current = new WelcomeVoicePlayer();
  }

  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const period = getDayPeriod();
  const greeting = getGreetingPhrase(period);
  const captions =
    mode === 'enter' ? getWelcomeCaptions(period) : getFarewellCaptions(exitReason);

  const finishCeremony = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    voicePlayerRef.current?.stop();
    setFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 450);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      voicePlayerRef.current?.stop();
      setIsSpeaking(false);
      setFadingOut(false);
      completedRef.current = false;
      return;
    }

    completedRef.current = false;
    setFadingOut(false);
    setCaptionIndex(0);
    setIsSpeaking(false);
    setSpectrum(new Array(16).fill(0.14));

    const timers: number[] = [];
    const cleanupFns: Array<() => void> = [];

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timers.push(id);
      return id;
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishCeremony();
      }
    };
    window.addEventListener('keydown', handleEscape);
    cleanupFns.push(() => window.removeEventListener('keydown', handleEscape));

    if (mode === 'enter') {
      // Quietly warm up neural WAV in memory right away
      prefetchVoiceAudio(`/api/welcome-voice?period=${period}`).catch(() => {});

      if (prefersReducedMotion) {
        setPhase('inside_hospital');
        schedule(() => finishCeremony(), 2800);
      } else {
        setPhase('facade_closed');

        let audioDone = false;
        let minDisplayDone = false;
        let voiceUnlockedViaGesture = false;

        const maybeFinishEnter = () => {
          if (audioDone && minDisplayDone) {
            schedule(() => finishCeremony(), 420);
          }
        };

        const runWelcomeVoice = (fromGesture: boolean) => {
          voicePlayerRef.current?.play(
            period,
            {
              onStart: () => {
                setIsSpeaking(true);
                setCaptionIndex(0);
              },
              onSpectrumUpdate: levels => setSpectrum(levels),
              onCaptionChange: idx => setCaptionIndex(idx),
              onEnd: () => {
                setIsSpeaking(false);
                audioDone = true;
                maybeFinishEnter();
              },
              onAutoplayBlocked: () => {
                // Keep visual welcome flowing smoothly with gentle caption cadence;
                // do NOT show "click to hear voice" buttons.
                setIsSpeaking(false);
                schedule(() => {
                  setCaptionIndex(prev => (prev + 1 < captions.length ? prev + 1 : prev));
                }, 2200);
                schedule(() => {
                  audioDone = true;
                  maybeFinishEnter();
                }, 4600);
              }
            },
            fromGesture
          );
        };

        // Silent gesture unlock: if browser blocked cold-start sound, first tap/key anywhere unlocks immediately
        const handleSilentUnlock = async () => {
          if (voiceUnlockedViaGesture || completedRef.current) return;
          voiceUnlockedViaGesture = true;
          const ok = await ensureAudioUnlocked();
          if (ok && !completedRef.current && !audioDone) {
            playPortalArrivalSoundscape().catch(() => {});
            runWelcomeVoice(true);
          }
        };
        window.addEventListener('pointerdown', handleSilentUnlock, { once: true });
        window.addEventListener('keydown', handleSilentUnlock, { once: true });
        cleanupFns.push(() => {
          window.removeEventListener('pointerdown', handleSilentUnlock);
          window.removeEventListener('keydown', handleSilentUnlock);
        });

        // Automatic sequence:
        // 0ms -> Real Hospital Municipal Eva Perón exterior with closed glass doors
        // 280ms -> Optical pulse + doors begin parting automatically
        // 1150ms -> Inside futuristic Hospital atrium + automatic spoken welcome
        schedule(() => {
          setPhase('doors_opening');
          playPortalScanPulse().catch(() => {});
          playPortalArrivalSoundscape().catch(() => {});
        }, 280);

        schedule(() => {
          setPhase('inside_hospital');
          runWelcomeVoice(false);
        }, 1150);

        schedule(() => {
          minDisplayDone = true;
          maybeFinishEnter();
        }, 4200);

        // Hard safety cap so entry always transitions smoothly into the app
        schedule(() => {
          finishCeremony();
        }, 12500);
      }
    } else {
      // EXIT CEREMONY: Thank-you & farewell voice + smooth hospital doors closing
      prefetchVoiceAudio(`/api/farewell-voice?type=${exitReason}`).catch(() => {});

      if (prefersReducedMotion) {
        setPhase('closed_hold');
        schedule(() => finishCeremony(), 2400);
      } else {
        setPhase('inside_hospital');

        let farewellSpeechDone = false;
        let doorAnimationDone = false;

        const maybeFinishExit = () => {
          if (farewellSpeechDone && doorAnimationDone) {
            schedule(() => finishCeremony(), 650);
          }
        };

        // Start farewell voice immediately (user just clicked inside app, so audio is unlocked!)
        ensureAudioUnlocked()
          .then(unlocked => {
            voicePlayerRef.current?.playFarewell(
              exitReason,
              {
                onStart: () => {
                  setIsSpeaking(true);
                  setCaptionIndex(0);
                },
                onSpectrumUpdate: levels => setSpectrum(levels),
                onCaptionChange: idx => setCaptionIndex(idx),
                onEnd: () => {
                  setIsSpeaking(false);
                  farewellSpeechDone = true;
                  maybeFinishExit();
                },
                onAutoplayBlocked: () => {
                  setIsSpeaking(false);
                  schedule(() => setCaptionIndex(1), 1900);
                  schedule(() => {
                    farewellSpeechDone = true;
                    maybeFinishExit();
                  }, 3800);
                }
              },
              unlocked
            );
          })
          .catch(() => {
            farewellSpeechDone = true;
            maybeFinishExit();
          });

        // Begin smoothly sliding hospital doors shut over the futuristic atrium while farewell speaks
        schedule(() => {
          setPhase('doors_closing');
          playPortalClosingSoundscape().catch(() => {});
        }, 2300);

        schedule(() => {
          setPhase('closed_hold');
          doorAnimationDone = true;
          maybeFinishExit();
        }, 3650);

        // Hard safety cap for exit
        schedule(() => {
          finishCeremony();
        }, 11500);
      }
    }

    return () => {
      timers.forEach(t => window.clearTimeout(t));
      cleanupFns.forEach(fn => fn());
      voicePlayerRef.current?.stop();
    };
  }, [isOpen, mode, exitReason, period, captions.length, finishCeremony]);

  if (!isOpen) return null;

  const isDoorsOpen = phase === 'doors_opening' || phase === 'inside_hospital';
  const showInteriorCard = phase === 'inside_hospital' || phase === 'doors_closing';
  const orbEnergy = spectrum.reduce((acc, v) => acc + v, 0) / spectrum.length;

  return (
    <div
      className={`fixed inset-0 z-50 bg-slate-950 text-white overflow-hidden flex flex-col justify-between transition-opacity duration-500 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'enter'
          ? 'Ingreso al Hospital Municipal Eva Perón'
          : 'Despedida del Hospital Municipal Eva Perón'
      }
    >
      {/* LAYER 1: Futurist Inside View of Hospital Eva Perón */}
      <div
        className="fixed inset-0 transition-all duration-[1250ms] ease-[cubic-bezier(0.22,1,0.36,1)] bg-[radial-gradient(circle_at_50%_30%,#0ea5e9_0%,#0f172a_55%,#020617_100%)]"
        style={{
          transform: isDoorsOpen ? 'scale(1)' : 'scale(1.12)',
          opacity: phase === 'facade_closed' || phase === 'closed_hold' ? 0.25 : 1,
          filter: phase === 'inside_hospital' ? 'brightness(0.88)' : 'brightness(1.02)'
        }}
      >
        {!atriumError && (
          <img
            src={atriumBg}
            alt="Interior futurista del Hospital Municipal Eva Perón"
            referrerPolicy="no-referrer"
            onError={() => setAtriumError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/35 to-slate-950/85" />
      </div>

      {/* LAYER 2: Real Hospital Municipal Eva Perón Exterior Facade */}
      <div
        className="fixed inset-0 pointer-events-none transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950"
        style={{
          transform:
            phase === 'inside_hospital'
              ? 'scale(1.42)'
              : phase === 'doors_opening'
              ? 'scale(1.24)'
              : phase === 'doors_closing'
              ? 'scale(1.06)'
              : 'scale(1)',
          opacity:
            phase === 'inside_hospital'
              ? 0
              : phase === 'doors_opening'
              ? 0.16
              : phase === 'doors_closing'
              ? 0.72
              : 1
        }}
      >
        {!facadeError && (
          <img
            src="/assets/aistudio/image_a54b8403.png"
            alt="Fachada del Hospital Municipal Eva Perón, Calle Uriburu 650"
            referrerPolicy="no-referrer"
            onError={() => setFacadeError(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/65" />
      </div>

      {/* LAYER 3: Architectural 3D Sliding Glass Doors (Always aligned with Hospital Entrance) */}
      <div
        className={`fixed inset-0 z-20 pointer-events-none flex items-center justify-center transition-opacity duration-500 ${
          phase === 'inside_hospital' ? 'opacity-0' : 'opacity-100'
        }`}
        style={{ perspective: '1400px' }}
      >
        <div className="relative w-full h-full max-w-6xl mx-auto flex overflow-hidden border-x border-white/15 shadow-[0_0_90px_rgba(2,6,23,0.9)]">
          {/* Volumetric Daylight Beam when opening */}
          {phase === 'doors_opening' && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-56 z-30 flex items-center justify-center">
              <div className="w-full h-full bg-gradient-to-r from-transparent via-sky-100/80 to-transparent blur-xl animate-threshold-burst" />
            </div>
          )}

          {/* Left Glass & Brushed Titanium Hospital Door */}
          <div
            className="relative w-1/2 h-full overflow-hidden border-r-2 border-sky-200/75 bg-gradient-to-r from-slate-950/60 via-sky-950/35 to-sky-900/30 backdrop-blur-[4px] shadow-[inset_-16px_0_40px_rgba(56,189,248,0.2)] flex items-center justify-end pr-6 sm:pr-12 transition-transform duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transformOrigin: 'left center',
              transform: isDoorsOpen
                ? 'translateX(-108%) rotateY(14deg)'
                : 'translateX(0%) rotateY(0deg)'
            }}
          >
            {!isDoorsOpen && (
              <div className="pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-glass-sheen" />
            )}

            <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-slate-200/80 via-slate-400/45 to-transparent" />

            <div className="w-full max-w-[260px] space-y-4 opacity-45 mr-6 hidden sm:block">
              <div className="h-[1px] bg-gradient-to-l from-sky-300 to-transparent" />
              <div className="h-[1px] bg-gradient-to-l from-white/80 to-transparent" />
              <div className="h-[1px] bg-gradient-to-l from-sky-300 to-transparent" />
              <div className="text-right text-[11px] font-display tracking-widest text-sky-200/85 pt-2">
                HOSPITAL MUNICIPAL
              </div>
            </div>

            <div className="w-2.5 h-32 rounded-full bg-gradient-to-b from-white via-sky-200 to-slate-300 shadow-[0_0_24px_rgba(125,211,252,0.65)]" />

            {/* Left Half of Medical Seal */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-30 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-950/90 border-2 border-sky-300/70 backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_0_50px_rgba(14,165,233,0.45)]">
              {(phase === 'doors_opening' || phase === 'doors_closing') && (
                <div className="absolute -inset-2 rounded-full border-2 border-transparent border-t-sky-300 border-r-emerald-300 animate-seal-spin" />
              )}
              <div className="w-11 h-11 rounded-xl bg-sky-500/25 border border-sky-300/50 flex items-center justify-center text-sky-100 font-bold text-2xl">
                +
              </div>
              <span className="text-[10px] font-semibold tracking-widest text-sky-100 mt-1.5">
                EVA PERÓN
              </span>
            </div>
          </div>

          {/* Right Glass & Brushed Titanium Hospital Door */}
          <div
            className="relative w-1/2 h-full overflow-hidden border-l-2 border-sky-200/75 bg-gradient-to-l from-slate-950/60 via-sky-950/35 to-sky-900/30 backdrop-blur-[4px] shadow-[inset_16px_0_40px_rgba(56,189,248,0.2)] flex items-center justify-start pl-6 sm:pl-12 transition-transform duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transformOrigin: 'right center',
              transform: isDoorsOpen
                ? 'translateX(108%) rotateY(-14deg)'
                : 'translateX(0%) rotateY(0deg)'
            }}
          >
            {!isDoorsOpen && (
              <div className="pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-glass-sheen" />
            )}

            <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-slate-200/80 via-slate-400/45 to-transparent" />

            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-950/90 border-2 border-sky-300/70 backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_0_50px_rgba(14,165,233,0.45)]"
              style={{ clipPath: 'inset(0 0 0 50%)' }}
            >
              <div className="w-11 h-11 rounded-xl bg-sky-500/25 border border-sky-300/50 flex items-center justify-center text-sky-100 font-bold text-2xl">
                +
              </div>
              <span className="text-[10px] font-semibold tracking-widest text-sky-100 mt-1.5">
                EVA PERÓN
              </span>
            </div>

            <div className="w-2.5 h-32 rounded-full bg-gradient-to-b from-white via-sky-200 to-slate-300 shadow-[0_0_24px_rgba(125,211,252,0.65)]" />

            <div className="w-full max-w-[260px] space-y-4 opacity-45 ml-6 hidden sm:block">
              <div className="h-[1px] bg-gradient-to-r from-sky-300 to-transparent" />
              <div className="h-[1px] bg-gradient-to-r from-white/80 to-transparent" />
              <div className="h-[1px] bg-gradient-to-r from-sky-300 to-transparent" />
              <div className="text-left text-[11px] font-display tracking-widest text-sky-200/85 pt-2">
                PUNTA ALTA · SALUD PÚBLICA
              </div>
            </div>
          </div>

          {phase === 'doors_opening' && (
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 z-40 overflow-hidden">
              <div className="w-full h-52 bg-gradient-to-b from-transparent via-sky-200 to-transparent shadow-[0_0_32px_rgba(56,189,248,1)] animate-sensor-sweep" />
            </div>
          )}
        </div>
      </div>

      {/* QUIET TOP IDENTITY & DISCREET CLOSE */}
      <div className="relative z-40 max-w-6xl w-full mx-auto px-6 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center font-bold text-sky-200 text-lg">
            +
          </div>
          <div>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-white block whitespace-nowrap">
              Hospital Municipal Dr. Eva Perón
            </span>
            <span className="text-xs text-slate-300 block">
              Punta Alta · Coronel Rosales
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={finishCeremony}
          className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 hover:text-white transition flex items-center justify-center backdrop-blur-md cursor-pointer"
          aria-label="Continuar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* CENTER HOLOGRAPHIC RECEPTION MESSAGE (Zero instructional prompts) */}
      <div className="relative z-10 max-w-3xl w-full mx-auto px-6 my-auto">
        {showInteriorCard && (
          <div
            className={`animate-welcome-rise rounded-3xl bg-slate-950/72 backdrop-blur-2xl border border-white/20 shadow-[0_32px_100px_rgba(2,6,23,0.85)] p-6 sm:p-10 space-y-6 transition-all duration-700 ${
              phase === 'doors_closing' ? 'opacity-40 scale-95' : 'opacity-100 scale-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-sky-200 font-medium">
              <div className="flex items-center gap-2">
                {mode === 'enter' ? (
                  <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span>
                  {mode === 'enter'
                    ? `${greeting} · Hospital Municipal Eva Perón`
                    : 'Gestión Finalizada · Muchas Gracias'}
                </span>
              </div>
              <span className="text-xs text-slate-300">Calle Uriburu 650</span>
            </div>

            {/* Holographic Voice Orb + Synced Subtitle */}
            <div className="rounded-2xl bg-slate-900/75 border border-sky-400/30 p-5 flex flex-col sm:flex-row items-center gap-5 shadow-[inset_0_0_40px_rgba(14,165,233,0.12)]">
              <div className="relative w-20 h-20 shrink-0 rounded-full flex items-center justify-center">
                <div
                  className="absolute inset-0 rounded-full border-2 border-sky-400/50 transition-transform duration-75"
                  style={{
                    transform: `scale(${1 + (isSpeaking ? orbEnergy * 0.28 : 0.06)})`,
                    opacity: isSpeaking ? 0.9 : 0.45
                  }}
                />
                <div
                  className={`absolute inset-1.5 rounded-full border border-dashed ${
                    mode === 'enter' ? 'border-emerald-300/60' : 'border-sky-300/60'
                  } ${isSpeaking ? 'animate-seal-spin' : ''}`}
                />
                <div
                  className={`relative w-12 h-12 rounded-full bg-gradient-to-br ${
                    mode === 'enter'
                      ? 'from-sky-300 via-sky-500 to-indigo-600'
                      : 'from-emerald-300 via-sky-500 to-blue-700'
                  } flex items-center justify-center shadow-[0_0_32px_rgba(56,189,248,0.8)] transition-transform duration-150`}
                  style={{
                    transform: `scale(${1 + (isSpeaking ? orbEnergy * 0.14 : 0)})`
                  }}
                >
                  <Volume2 className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                <div className="flex items-end justify-center sm:justify-end gap-1 h-4" aria-hidden="true">
                  {spectrum.map((level, i) => (
                    <div
                      key={i}
                      className="w-1 rounded-full bg-gradient-to-t from-sky-500 via-sky-300 to-emerald-300 transition-transform duration-75 origin-bottom"
                      style={{
                        height: '16px',
                        transform: `scaleY(${isSpeaking ? level : 0.2})`
                      }}
                    />
                  ))}
                </div>

                <p className="text-base sm:text-lg font-medium text-white leading-snug">
                  &ldquo;{captions[captionIndex] || captions[0]}&rdquo;
                </p>
              </div>
            </div>

            <div className="space-y-2 text-center sm:text-left">
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{
                  fontSize: 'clamp(1.6rem, 3.4vw, 2.5rem)',
                  textWrap: 'balance'
                }}
              >
                {mode === 'enter'
                  ? 'Las puertas del Hospital Eva Perón se abren hacia el futuro de tu salud.'
                  : 'Gracias por confiar en el Hospital Municipal Eva Perón.'}
              </h1>
              <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                {mode === 'enter'
                  ? 'Atención pública inteligente, ágil y humana al servicio de Punta Alta.'
                  : exitReason === 'booking'
                  ? 'Tu turno quedó confirmado en el sistema hospitalario. Te esperamos pronto.'
                  : 'Tu consulta fue realizada con éxito. Siempre estamos cerca para cuidarte.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* QUIET FOOTER */}
      <div className="relative z-30 max-w-6xl w-full mx-auto px-6 pb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Calle Uriburu 650 · Punta Alta, Coronel Rosales</span>
        <span>Guardia Médica 24 hs: Línea 107 · Conmutador: (02932) 421222</span>
      </div>
    </div>
  );
};
