import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, X, Flashlight, RefreshCw, Upload, CheckCircle2, 
  AlertCircle, ShieldCheck, Sparkles, User, FileText, ArrowRight, Eye
} from 'lucide-react';
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from '@zxing/library';
import { parseArgentineDni, ParsedDniData, DEMO_DNI_CARDS, DemoDniCard, formatDniDisplay } from '../utils/dniParser.ts';
import { api } from '../api.ts';

interface DniScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDniDetected: (data: {
    dni: string;
    firstName: string;
    lastName: string;
    phone?: string;
    email?: string;
    insuranceName?: string;
    insuranceNumber?: string;
    notes?: string;
    gender?: string;
    birthDate?: string;
  }) => void;
  title?: string;
  subtitle?: string;
}

export const DniScannerModal: React.FC<DniScannerModalProps> = ({
  isOpen,
  onClose,
  onDniDetected,
  title = 'Escanear DNI del Paciente',
  subtitle = 'Alinee el código de barras (PDF417) del dorso del DNI argentino o el código QR'
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [activeTab, setActiveTab] = useState<'camera' | 'demo' | 'upload'>('camera');
  const [cameraLoading, setCameraLoading] = useState<boolean>(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [scannedResult, setScannedResult] = useState<ParsedDniData | null>(null);
  const [patientLookupNotice, setPatientLookupNotice] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Play pleasant acoustic chime on successful scan
  const playSuccessBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.12);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.1); // A5
      gain2.gain.setValueAtTime(0.2, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.28);
    } catch {
      // Audio not supported or blocked
    }
  };

  // Trigger haptic vibration if supported
  const triggerHaptic = () => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 60, 40]);
      }
    } catch {
      // ignore
    }
  };

  // Process raw text string from any source (camera, upload, or demo)
  const handleRawCode = async (rawCode: string) => {
    if (isProcessing) return;
    setIsProcessing(true);

    const parsed = parseArgentineDni(rawCode);
    if (!parsed || !parsed.dni) {
      setIsProcessing(false);
      setCameraError('No se reconoció un formato válido de DNI argentino. Intente acercar o enfocar mejor el código.');
      setTimeout(() => setCameraError(null), 3500);
      return;
    }

    setScannedResult(parsed);
    playSuccessBeep();
    triggerHaptic();

    // Look up if patient exists in the Hospital Eva Perón database to auto-fill additional records
    let additionalInfo: any = {};
    try {
      setPatientLookupNotice('Consultando padrón hospitalario...');
      const lookup = await api.getPatientByDni(parsed.dni);
      if (lookup.exists && lookup.patient) {
        additionalInfo = lookup.patient;
        setPatientLookupNotice(`¡Paciente registrado previamente en el Hospital! Cobertura: ${lookup.patient.insuranceName}`);
      } else {
        setPatientLookupNotice('Nuevo paciente en el sistema hospitalario.');
      }
    } catch {
      // Ignore lookup error, continue with parsed DNI
    }

    // Short pause so user sees green verification animation before applying
    setTimeout(() => {
      onDniDetected({
        dni: parsed.dni,
        firstName: parsed.firstName || additionalInfo.firstName || '',
        lastName: parsed.lastName || additionalInfo.lastName || '',
        phone: additionalInfo.phone || '',
        email: additionalInfo.email || '',
        insuranceName: additionalInfo.insuranceName || 'Hospital Público (Sin cobertura)',
        insuranceNumber: additionalInfo.insuranceNumber || '',
        notes: additionalInfo.notes || '',
        gender: parsed.gender,
        birthDate: parsed.birthDate
      });
      handleClose();
    }, 1200);
  };

  // Initialize camera scanner
  const startScanner = async (deviceId?: string) => {
    setCameraLoading(true);
    setCameraError(null);

    // Stop any previous scanner
    stopScanner();

    try {
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.PDF_417,
        BarcodeFormat.QR_CODE,
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39
      ]);
      hints.set(DecodeHintType.TRY_HARDER, true);

      const codeReader = new BrowserMultiFormatReader(hints);
      readerRef.current = codeReader;

      // List video devices
      const videoInputDevices = await codeReader.listVideoInputDevices();
      setDevices(videoInputDevices);

      // Choose environment (back) camera if available and not specified
      let targetDeviceId = deviceId;
      if (!targetDeviceId && videoInputDevices.length > 0) {
        const backCamera = videoInputDevices.find(d => 
          d.label.toLowerCase().includes('back') || 
          d.label.toLowerCase().includes('trasera') || 
          d.label.toLowerCase().includes('rear') ||
          d.label.toLowerCase().includes('environment')
        );
        targetDeviceId = backCamera ? backCamera.deviceId : videoInputDevices[0].deviceId;
      }
      setSelectedDeviceId(targetDeviceId || '');

      if (!videoRef.current) {
        setCameraLoading(false);
        return;
      }

      // Start continuous scanning
      await codeReader.decodeFromVideoDevice(
        targetDeviceId || null,
        videoRef.current,
        (result, err) => {
          if (result) {
            handleRawCode(result.getText());
          }
          // ZXing repeatedly throws NotFoundException when frame has no barcode, safe to ignore
        }
      );

      // Inspect stream for torch support
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        if (track) {
          const caps = (track.getCapabilities && track.getCapabilities()) as any;
          if (caps && caps.torch) {
            setTorchSupported(true);
          }
        }
      }

      setCameraLoading(false);
    } catch (err: any) {
      console.error('Camera init error:', err);
      setCameraLoading(false);
      setCameraError('No se pudo acceder a la cámara. Verifique que concedió permisos de video o pruebe con las opciones de carga o simulación rápida.');
    }
  };

  const stopScanner = () => {
    if (readerRef.current) {
      try {
        readerRef.current.reset();
      } catch {
        // ignore
      }
      readerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track) {
      try {
        const newTorch = !torchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: newTorch }]
        });
        setTorchOn(newTorch);
      } catch {
        // torch not supported on this device
      }
    }
  };

  const handleDeviceChange = (newDeviceId: string) => {
    setSelectedDeviceId(newDeviceId);
    startScanner(newDeviceId);
  };

  // Handle image file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCameraLoading(true);
    setCameraError(null);
    try {
      const reader = new BrowserMultiFormatReader();
      const imageUrl = URL.createObjectURL(file);
      const result = await reader.decodeFromImageUrl(imageUrl);
      URL.revokeObjectURL(imageUrl);
      if (result) {
        handleRawCode(result.getText());
      }
    } catch (err: any) {
      console.error('Error decoding image file:', err);
      setCameraError('No se pudo detectar un código de DNI legible en la imagen. Asegúrese de que esté bien iluminada y nítida.');
    } finally {
      setCameraLoading(false);
    }
  };

  // Handle demo card selection
  const handleSelectDemo = (card: DemoDniCard) => {
    handleRawCode(card.rawQr);
  };

  const handleClose = () => {
    stopScanner();
    setScannedResult(null);
    setPatientLookupNotice(null);
    setIsProcessing(false);
    onClose();
  };

  useEffect(() => {
    if (isOpen && activeTab === 'camera') {
      startScanner();
    } else {
      stopScanner();
    }
    return () => {
      stopScanner();
    };
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700 text-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-white leading-tight">
                {title}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Hospital Municipal «Dr. Eva Perón»
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
            aria-label="Cerrar escáner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="p-3 bg-slate-950/40 border-b border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'camera'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Cámara en Vivo</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('demo')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'demo'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tarjetas de Prueba</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeTab === 'upload'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Subir Foto</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {/* TAB 1: LIVE CAMERA */}
          {activeTab === 'camera' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300 text-center">
                {subtitle}
              </p>

              {/* Viewport Frame */}
              <div className="relative mx-auto w-full max-w-sm aspect-[1.586/1] bg-black rounded-2xl overflow-hidden border-2 border-slate-700 shadow-inner flex items-center justify-center">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />

                {/* Overlaid DNI Card Guide Frame */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-3">
                  <div className={`relative w-full h-full border-2 rounded-xl transition-colors duration-300 ${
                    scannedResult ? 'border-emerald-400 shadow-[0_0_25px_rgba(52,211,153,0.5)]' : 'border-sky-400/80 shadow-[0_0_15px_rgba(56,189,248,0.2)]'
                  }`}>
                    {/* Corner Reticles */}
                    <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-sky-400"></div>
                    <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-sky-400"></div>
                    <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-sky-400"></div>
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-sky-400"></div>

                    {/* Animated Scanning Laser Line */}
                    {!scannedResult && !cameraLoading && (
                      <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-sky-400 to-transparent animate-[pulse_1.5s_ease-in-out_infinite] shadow-[0_0_8px_#38bdf8] top-1/2 -translate-y-1/2"></div>
                    )}

                    {/* Format guide hint */}
                    <div className="absolute bottom-2 left-0 right-0 text-center">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-black/70 text-sky-200 px-2.5 py-0.5 rounded-full backdrop-blur-xs">
                        Código PDF417 / QR Argentino
                      </span>
                    </div>

                    {/* Scanned Badge Animation */}
                    {scannedResult && (
                      <div className="absolute inset-0 bg-emerald-950/70 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center animate-in zoom-in-95 duration-200">
                        <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-2" />
                        <span className="text-sm font-extrabold text-white">¡DNI Detectado!</span>
                        <span className="text-xs text-emerald-200 font-mono font-bold mt-1">
                          {scannedResult.firstName} {scannedResult.lastName}
                        </span>
                        <span className="text-[11px] text-emerald-300 font-mono">
                          DNI: {formatDniDisplay(scannedResult.dni)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {cameraLoading && (
                  <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-8 h-8 border-3 border-sky-400 border-t-transparent rounded-full animate-spin mb-2"></div>
                    <span className="text-xs text-slate-300">Iniciando cámara de alta resolución...</span>
                  </div>
                )}
              </div>

              {/* Camera Controls Bar */}
              <div className="flex items-center justify-center gap-3 pt-1">
                {torchSupported && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                      torchOn
                        ? 'bg-amber-400 text-slate-900 border-amber-300'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    <Flashlight className="w-4 h-4" />
                    <span>{torchOn ? 'Apagar Linterna' : 'Linterna'}</span>
                  </button>
                )}

                {devices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const currentIndex = devices.findIndex(d => d.deviceId === selectedDeviceId);
                      const nextDevice = devices[(currentIndex + 1) % devices.length];
                      if (nextDevice) handleDeviceChange(nextDevice.deviceId);
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Cambiar Cámara</span>
                  </button>
                )}
              </div>

              {/* Status / Errors */}
              {cameraError && (
                <div className="p-3 bg-rose-950/50 border border-rose-800/80 rounded-2xl flex items-start gap-2.5 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Aviso del Escáner</p>
                    <p className="text-rose-300 mt-0.5 leading-snug">{cameraError}</p>
                  </div>
                </div>
              )}

              {patientLookupNotice && (
                <div className="p-3 bg-emerald-950/50 border border-emerald-800/80 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{patientLookupNotice}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DEMO TEST CARDS */}
          {activeTab === 'demo' && (
            <div className="space-y-4">
              <div className="p-3 bg-sky-950/40 border border-sky-800/60 rounded-2xl text-xs text-sky-200 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Simulación Oficial para el Personal Hospitalario:</span>
                  <p className="text-slate-300 mt-0.5">
                    Haga clic en cualquiera de las siguientes tarjetas de prueba para simular el escaneo instantáneo del DNI argentino y validar la velocidad de autocompletado:
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {DEMO_DNI_CARDS.map(card => (
                  <button
                    key={card.dni}
                    type="button"
                    onClick={() => handleSelectDemo(card)}
                    className="w-full p-4 rounded-2xl bg-slate-800/90 hover:bg-slate-750 border border-slate-700 hover:border-emerald-500 text-left transition flex items-center justify-between group shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 text-emerald-400 flex items-center justify-center font-bold">
                        <User className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white group-hover:text-emerald-400 transition-colors">
                          {card.firstName} {card.lastName}
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span className="font-mono font-bold text-slate-200">
                            DNI: {formatDniDisplay(card.dni)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-300">{card.insuranceName}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5 font-mono">
                          Nac: {card.birthDate} ({card.gender === 'M' ? 'Masculino' : 'Femenino'})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-950/50 px-3 py-1.5 rounded-xl border border-emerald-800 group-hover:bg-emerald-600 group-hover:text-white transition">
                      <span>Simular Escaneo</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: FILE UPLOAD */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300 text-center">
                Suba una fotografía o captura del dorso del DNI donde se aprecie claramente el código de barras o QR.
              </p>

              <label className="border-2 border-dashed border-slate-700 hover:border-purple-400 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition bg-slate-950/40 group">
                <Upload className="w-10 h-10 text-slate-500 group-hover:text-purple-400 transition mb-3" />
                <span className="text-xs font-bold text-slate-200 group-hover:text-white">
                  Seleccionar foto del DNI (JPG, PNG)
                </span>
                <span className="text-[11px] text-slate-400 mt-1">
                  El sistema analizará el código PDF417 automáticamente
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {cameraLoading && (
                <div className="flex items-center justify-center gap-2 text-xs text-purple-300 py-2">
                  <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin"></div>
                  <span>Decodificando código de barras del DNI...</span>
                </div>
              )}

              {cameraError && (
                <div className="p-3 bg-rose-950/50 border border-rose-800/80 rounded-2xl flex items-start gap-2.5 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p className="leading-snug">{cameraError}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Info */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Validación Segura con Padrón del Hospital Eva Perón</span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
