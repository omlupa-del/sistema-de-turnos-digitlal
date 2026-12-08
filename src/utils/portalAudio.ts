// Portal Audio, Space-Hospital Soundscape & Hybrid Neural/SpeechSynthesis Engine (Welcome & Farewell)

export type DayPeriod = 'morning' | 'afternoon' | 'evening';
export type FarewellReason = 'booking' | 'lookup';

export function getDayPeriod(): DayPeriod {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 20) return 'afternoon';
  return 'evening';
}

export function getGreetingPhrase(period: DayPeriod = getDayPeriod()): string {
  if (period === 'morning') return 'Buenos días';
  if (period === 'afternoon') return 'Buenas tardes';
  return 'Buenas noches';
}

export function getWelcomeCaptions(period: DayPeriod = getDayPeriod()): string[] {
  const greeting = getGreetingPhrase(period);
  return [
    `¡${greeting}! Bienvenido al Hospital Municipal Doctor Eva Perón de Punta Alta.`,
    'Nuestras puertas se abren para recibirte en una nueva era de salud pública: más humana, inteligente y sin esperas.'
  ];
}

export function getFarewellCaptions(reason: FarewellReason = 'booking'): string[] {
  if (reason === 'lookup') {
    return [
      'Muchas gracias por consultar tus turnos en el Hospital Municipal Doctor Eva Perón de Punta Alta.',
      'Siempre estamos cerca para cuidar tu salud y la de tu familia. ¡Hasta pronto!'
    ];
  }
  return [
    'Muchas gracias por gestionar tu turno en el Hospital Municipal Doctor Eva Perón de Punta Alta.',
    'Tu lugar ya quedó reservado. Te esperamos con la mejor atención médica. ¡Hasta pronto!'
  ];
}

let sharedAudioCtx: AudioContext | null = null;
const cachedVoiceBuffers = new Map<string, ArrayBuffer>();

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export async function ensureAudioUnlocked(): Promise<boolean> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

/**
 * Prefetches welcome/farewell neural WAV audio into memory quietly so playback has zero lag.
 */
export async function prefetchVoiceAudio(url: string): Promise<ArrayBuffer | null> {
  const existing = cachedVoiceBuffers.get(url);
  if (existing) return existing;
  try {
    const res = await fetch(url);
    if (res.ok && res.headers.get('content-type')?.includes('audio')) {
      const buf = await res.arrayBuffer();
      cachedVoiceBuffers.set(url, buf);
      return buf;
    }
  } catch {
    // ignore background prefetch failures
  }
  return null;
}

/**
 * Plays a gentle futuristic optical scan pulse when the automatic doorway wakes up.
 */
export async function playPortalScanPulse(): Promise<void> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const freqs = [587.33, 880, 1174.66];
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.08);
    gain.gain.setValueAtTime(0.0001, now + i * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.025, now + i * 0.08 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.08);
    osc.stop(now + i * 0.08 + 0.5);
  });
}

/**
 * Plays an airy futuristic sliding door opening glide + luminous harmonic arrival chord.
 */
export async function playPortalArrivalSoundscape(): Promise<void> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (ctx.state !== 'running') return;

  const now = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * 0.9);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(180, now);
  filter.frequency.exponentialRampToValueAtTime(920, now + 0.45);
  filter.frequency.exponentialRampToValueAtTime(240, now + 0.85);
  filter.Q.value = 1.6;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.055, now + 0.25);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

  whiteNoise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  whiteNoise.start(now);
  whiteNoise.stop(now + 0.9);

  // Ascending warm ambient Lydian portal chord
  const chord = [261.63, 392.0, 493.88, 587.33, 739.99];
  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + 0.1 + idx * 0.06);

    gain.gain.setValueAtTime(0.0001, now + 0.1 + idx * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.032 / (1 + idx * 0.15), now + 0.35 + idx * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.1 + idx * 0.06);
    osc.stop(now + 2.45);
  });
}

/**
 * Plays a serene descending harmonic farewell chord + soft pneumatic closing door glide.
 */
export async function playPortalClosingSoundscape(): Promise<void> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (ctx.state !== 'running') return;

  const now = ctx.currentTime;

  // Descending soft pneumatic close
  const bufferSize = Math.floor(ctx.sampleRate * 0.85);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(760, now);
  filter.frequency.exponentialRampToValueAtTime(160, now + 0.8);
  filter.Q.value = 1.5;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.048, now + 0.25);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);

  whiteNoise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  whiteNoise.start(now);
  whiteNoise.stop(now + 0.85);

  // Soft descending farewell chime
  const chord = [587.33, 493.88, 392.0, 261.63];
  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.09);

    gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.024, now + idx * 0.09 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.09);
    osc.stop(now + 1.95);
  });
}

export interface WelcomePlaybackCallbacks {
  onStart?: (engine: 'gemini-tts' | 'browser-speech') => void;
  onSpectrumUpdate?: (levels: number[]) => void;
  onCaptionChange?: (index: number) => void;
  onEnd?: () => void;
  onAutoplayBlocked?: () => void;
}

export class WelcomeVoicePlayer {
  private sourceNode: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private captionTimers: number[] = [];
  private stopped = false;

  public async play(
    period: DayPeriod,
    callbacks: WelcomePlaybackCallbacks,
    userInitiated = false
  ): Promise<void> {
    const url = `/api/welcome-voice?period=${period}`;
    const captions = getWelcomeCaptions(period);
    return this.playTrack(url, captions, callbacks, userInitiated);
  }

  public async playFarewell(
    reason: FarewellReason,
    callbacks: WelcomePlaybackCallbacks,
    userInitiated = true
  ): Promise<void> {
    const url = `/api/farewell-voice?type=${reason}`;
    const captions = getFarewellCaptions(reason);
    return this.playTrack(url, captions, callbacks, userInitiated);
  }

  private async playTrack(
    endpointUrl: string,
    captions: string[],
    callbacks: WelcomePlaybackCallbacks,
    userInitiated: boolean
  ): Promise<void> {
    this.stop();
    this.stopped = false;

    const fullText = captions.join(' ');
    const unlocked = await ensureAudioUnlocked();
    if (!unlocked && !userInitiated) {
      // Quietly prefetch so if user taps anywhere it plays instantly
      prefetchVoiceAudio(endpointUrl).catch(() => {});
      callbacks.onAutoplayBlocked?.();
      return;
    }

    // Try server-side Gemini 3.8 Neural TTS WAV first
    try {
      const arrayBuf = await prefetchVoiceAudio(endpointUrl);

      if (arrayBuf && !this.stopped) {
        const ctx = getOrCreateAudioContext();
        if (ctx) {
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          if (ctx.state !== 'running') {
            callbacks.onAutoplayBlocked?.();
            return;
          }

          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (this.stopped) return;

          const source = ctx.createBufferSource();
          source.buffer = decoded;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.78;

          source.connect(analyser);
          analyser.connect(ctx.destination);

          this.sourceNode = source;
          callbacks.onStart?.('gemini-tts');
          this.scheduleCaptions(decoded.duration * 1000, captions.length, callbacks.onCaptionChange);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (this.stopped) return;
            analyser.getByteFrequencyData(dataArray);
            const bars = 16;
            const levels: number[] = [];
            for (let i = 0; i < bars; i++) {
              const val = dataArray[i % dataArray.length] / 255;
              levels.push(Math.max(0.08, Math.min(1, val * 1.25)));
            }
            callbacks.onSpectrumUpdate?.(levels);
            this.rafId = window.requestAnimationFrame(tick);
          };
          this.rafId = window.requestAnimationFrame(tick);

          source.onended = () => {
            if (this.stopped) return;
            this.cleanupTimersAndAnimation();
            callbacks.onSpectrumUpdate?.(new Array(16).fill(0.08));
            callbacks.onEnd?.();
          };

          source.start(0);
          return;
        }
      }
    } catch {
      // Fall back smoothly to Web Speech API below
    }

    if (this.stopped) return;

    // Fallback: Web Speech API with Spanish voice + animated cadence orb
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(fullText);
        const voices = window.speechSynthesis.getVoices();
        const bestSpanish =
          voices.find(v => v.lang.toLowerCase().includes('es-ar')) ||
          voices.find(v => v.lang.toLowerCase().includes('es-419')) ||
          voices.find(v => v.lang.toLowerCase().startsWith('es') && v.name.toLowerCase().includes('google')) ||
          voices.find(v => v.lang.toLowerCase().startsWith('es'));

        if (bestSpanish) {
          utterance.voice = bestSpanish;
          utterance.lang = bestSpanish.lang;
        } else {
          utterance.lang = 'es-AR';
        }
        utterance.rate = 0.98;
        utterance.pitch = 1.03;
        utterance.volume = 1;

        let started = false;
        const startCadenceAnimation = () => {
          if (this.stopped) return;
          const t0 = performance.now();
          const tick = (now: number) => {
            if (this.stopped) return;
            const elapsed = (now - t0) / 1000;
            const levels = Array.from({ length: 16 }, (_, idx) => {
              const wave =
                0.35 +
                0.32 * Math.sin(elapsed * 8.2 + idx * 0.7) +
                0.24 * Math.cos(elapsed * 13.5 - idx * 0.45);
              return Math.max(0.1, Math.min(1, wave));
            });
            callbacks.onSpectrumUpdate?.(levels);
            this.rafId = window.requestAnimationFrame(tick);
          };
          this.rafId = window.requestAnimationFrame(tick);
        };

        utterance.onstart = () => {
          started = true;
          callbacks.onStart?.('browser-speech');
          startCadenceAnimation();
          this.scheduleCaptions(8000, captions.length, callbacks.onCaptionChange);
        };

        utterance.onend = () => {
          if (this.stopped) return;
          this.cleanupTimersAndAnimation();
          callbacks.onSpectrumUpdate?.(new Array(16).fill(0.08));
          callbacks.onEnd?.();
        };

        utterance.onerror = () => {
          if (this.stopped) return;
          this.cleanupTimersAndAnimation();
          if (!started && !userInitiated) {
            callbacks.onAutoplayBlocked?.();
          } else {
            callbacks.onEnd?.();
          }
        };

        window.speechSynthesis.speak(utterance);

        if (!userInitiated) {
          const checkTimer = window.setTimeout(() => {
            if (!started && !this.stopped && !window.speechSynthesis.speaking) {
              window.speechSynthesis.cancel();
              callbacks.onAutoplayBlocked?.();
            }
          }, 550);
          this.captionTimers.push(checkTimer);
        }
        return;
      } catch {
        // Ignore speech synthesis failures
      }
    }

    callbacks.onEnd?.();
  }

  private scheduleCaptions(
    totalDurationMs: number,
    count: number,
    onChange?: (idx: number) => void
  ) {
    if (!onChange || count <= 0) return;
    onChange(0);
    if (count === 1) return;
    const stepMs = totalDurationMs / count;
    for (let i = 1; i < count; i++) {
      const t = window.setTimeout(() => {
        if (!this.stopped) onChange(i);
      }, stepMs * i);
      this.captionTimers.push(t);
    }
  }

  private cleanupTimersAndAnimation() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.captionTimers.forEach(id => window.clearTimeout(id));
    this.captionTimers = [];
  }

  public stop(): void {
    this.stopped = true;
    this.cleanupTimersAndAnimation();
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // already stopped
      }
      this.sourceNode = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}
