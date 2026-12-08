import React, { useState, useEffect } from 'react';
import { 
  X, QrCode, Printer, Download, Copy, Check, Building2, MapPin, 
  Smartphone, Phone, FileText, CheckCircle2, Info, Sparkles, ExternalLink,
  Stethoscope, ShieldCheck, Bell, UserCheck, Shield, Palette, Layers
} from 'lucide-react';
import { api } from '../api.ts';
import { 
  generateStyledHospitalQr, 
  QR_THEMES, 
  QrHospitalTheme, 
  QrModuleStyle, 
  QrCenterBadge 
} from '../utils/qrStyler.ts';

interface HospitalQrPosterGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAudience?: 'patient' | 'professional';
}

export const HospitalQrPosterGeneratorModal: React.FC<HospitalQrPosterGeneratorModalProps> = ({
  isOpen,
  onClose,
  defaultAudience = 'professional'
}) => {
  // Audience mode: 'professional' (Hospital staff/doctors) | 'patient' (Citizens)
  const [qrAudience, setQrAudience] = useState<'patient' | 'professional'>(defaultAudience);
  
  // For professionals: destination
  const [professionalDest, setProfessionalDest] = useState<'consultorio' | 'admin'>('consultorio');

  // For patients: pre-configured locations
  const [selectedLocation, setSelectedLocation] = useState<string>('Hospital Eva Perón - Mesa de Entradas');
  const [customLocationText, setCustomLocationText] = useState<string>('');
  const [posterFormat, setPosterFormat] = useState<'mural_a4' | 'mostrador' | 'tarjeta'>('mural_a4');
  
  // QR Styling Options (Colores y Distintivos Hospitalarios)
  const [qrTheme, setQrTheme] = useState<QrHospitalTheme>('hospital_navy');
  const [qrModuleStyle, setQrModuleStyle] = useState<QrModuleStyle>('rounded');
  const [qrCenterBadge, setQrCenterBadge] = useState<QrCenterBadge>('hospital_cross');
  const [includeFrameInDownload, setIncludeFrameInDownload] = useState<boolean>(true);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loadingQr, setLoadingQr] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Pre-configured locations across Punta Alta & Coronel Rosales
  const locations = [
    { id: 'hep_entradas', name: 'Hospital Eva Perón - Mesa de Entradas Principal (Uriburu 650)' },
    { id: 'hep_consultorios', name: 'Hospital Eva Perón - Sala de Médicos y Consultorios Externos' },
    { id: 'hep_guardia', name: 'Hospital Eva Perón - Admisión de Guardia y Pediatría' },
    { id: 'caps_nueva_bahia', name: 'CAPS Nueva Bahía Blanca (Calle Luiggi y Chaco)' },
    { id: 'caps_atlantida', name: 'CAPS Ciudad Atlántida (Calle General Paz 150)' },
    { id: 'caps_villa_arias', name: 'CAPS Villa Arias (Calle Miguel Cané y Balcarce)' },
    { id: 'caps_luiggi', name: 'CAPS Luiggi (Calle Roca 850)' },
    { id: 'caps_pehuenco', name: 'CAPS Pehuen Co (Calle Villanueva)' },
    { id: 'caps_bajohondo', name: 'CAPS Bajo Hondo' },
    { id: 'muni_delegacion', name: 'Delegación Municipal de Coronel Rosales (Murature 500)' },
    { id: 'custom', name: 'Otro sector o dependencia personalizada...' },
  ];

  const currentLocationDisplay = selectedLocation === 'custom' 
    ? (customLocationText.trim() || 'Dependencia Sanitaria Municipal')
    : selectedLocation;

  // Build target URL
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://hospital-eva-peron.gob.ar';
  const locSlug = selectedLocation === 'custom' 
    ? (customLocationText.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') || 'custom')
    : locations.find(l => l.name === selectedLocation)?.id || 'general';
  
  const targetUrl = qrAudience === 'professional'
    ? (professionalDest === 'consultorio' 
        ? `${baseUrl}?consultorio=1&origen=qr_profesionales` 
        : `${baseUrl}?admin=1&origen=qr_administracion`)
    : `${baseUrl}?origen=${locSlug}&mobile=1`;

  useEffect(() => {
    if (isOpen) {
      setLoadingQr(true);
      generateStyledHospitalQr(targetUrl, {
        theme: qrTheme,
        moduleStyle: qrModuleStyle,
        centerBadge: qrCenterBadge,
        width: 640,
        includeFrame: false
      })
        .then(res => setQrDataUrl(res))
        .catch(err => {
          console.error('Error styling QR:', err);
          api.getQrCode(targetUrl).then(res => setQrDataUrl(res.qr)).catch(console.error);
        })
        .finally(() => setLoadingQr(false));
    }
  }, [isOpen, targetUrl, qrTheme, qrModuleStyle, qrCenterBadge]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(targetUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQrImage = async () => {
    setLoadingQr(true);
    try {
      const downloadUrl = await generateStyledHospitalQr(targetUrl, {
        theme: qrTheme,
        moduleStyle: qrModuleStyle,
        centerBadge: qrCenterBadge,
        width: 800,
        includeFrame: includeFrameInDownload,
        frameLabel: 'HOSPITAL MUNICIPAL DE AGUDOS «DR. EVA PERÓN»',
        subLabel: qrAudience === 'professional' 
          ? 'ACCESO EXCLUSIVO PERSONAL MÉDICO' 
          : 'ESCANEAR CON LA CÁMARA PARA SACAR TURNO'
      });
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = qrAudience === 'professional'
        ? `QR_Personal_Hospital_Eva_Peron_${professionalDest}_${qrTheme}.png`
        : `QR_Pacientes_Hospital_Eva_Peron_${locSlug}_${qrTheme}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setLoadingQr(false);
    }
  };

  const handleOpenTargetDirectly = () => {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      {/* Modal Card */}
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden relative animate-in fade-in zoom-in-95 my-auto">
        
        {/* Top Modal Header */}
        <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-inner ${
              qrAudience === 'professional' ? 'bg-indigo-600' : 'bg-sky-600'
            }`}>
              {qrAudience === 'professional' ? <Stethoscope className="w-5 h-5" /> : <QrCode className="w-5 h-5" />}
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 block">
                Hospital Municipal «Dr. Eva Perón» · Punta Alta
              </span>
              <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">
                {qrAudience === 'professional' 
                  ? 'Código QR Institucional para el Personal y Profesionales' 
                  : 'Código QR para Pacientes y Afiches de Difusión'}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body: Split into Controls & Live Preview */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50">
          
          {/* Left Column: Configuration Controls */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Step 1: Audience Selector (Personal vs Pacientes) */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <label className="block text-xs font-black uppercase text-slate-700 tracking-wide">
                1. ¿A quién está dirigido este Código QR?
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQrAudience('professional')}
                  className={`p-3 rounded-xl border-2 transition text-left flex flex-col justify-between ${
                    qrAudience === 'professional'
                      ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Stethoscope className="w-5 h-5 text-indigo-600 mb-1" />
                  <span className="text-xs font-bold leading-tight block">Personal & Médicos</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5 font-normal">Consultorio y Admisión</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQrAudience('patient')}
                  className={`p-3 rounded-xl border-2 transition text-left flex flex-col justify-between ${
                    qrAudience === 'patient'
                      ? 'border-sky-600 bg-sky-50/90 text-sky-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-5 h-5 text-sky-600 mb-1" />
                  <span className="text-xs font-bold leading-tight block">Pacientes / Vecinos</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5 font-normal">Solicitar turnos con celular</span>
                </button>
              </div>
            </div>

            {/* Step 2: Specific Options depending on Audience */}
            {qrAudience === 'professional' ? (
              <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-sm space-y-3 animate-in fade-in">
                <label className="block text-xs font-black uppercase text-indigo-950 tracking-wide">
                  2. Destino del escaneo para el profesional:
                </label>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setProfessionalDest('consultorio')}
                    className={`w-full p-2.5 rounded-xl border-2 text-left transition flex items-center justify-between ${
                      professionalDest === 'consultorio'
                        ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 font-bold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Stethoscope className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div>
                        <span className="text-xs font-bold block leading-tight">Consultorio Médico Digital</span>
                        <span className="text-[10px] text-slate-500 block">Agenda del día, llamador al celular y Ficha Médica</span>
                      </div>
                    </div>
                    {professionalDest === 'consultorio' && <Check className="w-4 h-4 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfessionalDest('admin')}
                    className={`w-full p-2.5 rounded-xl border-2 text-left transition flex items-center justify-between ${
                      professionalDest === 'admin'
                        ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 font-bold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <span className="text-xs font-bold block leading-tight">Mesa de Entradas y Admisión</span>
                        <span className="text-[10px] text-slate-500 block">Recepción en sala, control de cupos y planillas</span>
                      </div>
                    </div>
                    {professionalDest === 'admin' && <Check className="w-4 h-4 text-indigo-600" />}
                  </button>
                </div>

                <div className="text-[11px] text-slate-600 bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100 flex items-start gap-2">
                  <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    El médico escanea este QR con su <strong>laptop, celular o tablet</strong> y accede directamente a su panel de atención sin tipear URLs largas.
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3 animate-in fade-in">
                <label className="block text-xs font-black uppercase text-slate-700 tracking-wide">
                  2. Ubicación donde se colocará el afiche de pacientes:
                </label>
                
                <select
                  value={selectedLocation}
                  onChange={e => setSelectedLocation(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  {locations.map(loc => (
                    <option key={loc.id} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                {selectedLocation === 'custom' && (
                  <div className="pt-2">
                    <input
                      type="text"
                      value={customLocationText}
                      onChange={e => setCustomLocationText(e.target.value)}
                      placeholder="Ej: Centro de Jubilados / Delegación Pehuen Co"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 font-semibold"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Hospital Visual Identity & Distinctive Styling */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-black uppercase text-slate-700 tracking-wide flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-sky-600" />
                  <span>3. Colores y Estilo Hospitalario:</span>
                </label>
                <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                  Distintivo H.E.P.
                </span>
              </div>

              {/* Theme Palette Buttons */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'hospital_navy', name: 'Azul Sanitario', desc: 'Eva Perón Oficial', dot: '#0C4A6E', accent: '#0284C7' },
                  { id: 'health_emerald', name: 'Verde Asistencial', desc: 'Salud Pública', dot: '#064E3B', accent: '#059669' },
                  { id: 'hospital_bicolor', name: 'Bicolor Punta Alta', desc: 'Marina & Turquesa', dot: '#0A2540', accent: '#0D9488' },
                  { id: 'hospital_night', name: 'Alto Contraste', desc: 'Pizarra & Azul Real', dot: '#0F172A', accent: '#2563EB' }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQrTheme(t.id as QrHospitalTheme)}
                    className={`p-2 rounded-xl border-2 text-left transition flex items-center gap-2.5 ${
                      qrTheme === t.id
                        ? 'border-sky-600 bg-sky-50/80 font-bold shadow-xs'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex -space-x-1 shrink-0">
                      <span className="w-4 h-4 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.dot }}></span>
                      <span className="w-4 h-4 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.accent }}></span>
                    </div>
                    <div className="truncate">
                      <span className="text-xs font-bold block leading-tight truncate">{t.name}</span>
                      <span className="text-[10px] text-slate-500 block truncate">{t.desc}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Module Style & Insignia Selector */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Módulos:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'rounded', label: 'Suaves' },
                      { id: 'dots', label: 'Puntos' },
                      { id: 'classic', label: 'Clásico' }
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setQrModuleStyle(m.id as QrModuleStyle)}
                        className={`py-1 text-[10px] font-bold rounded-lg border transition ${
                          qrModuleStyle === m.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Escudo Central:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'hospital_cross', label: 'Cruz' },
                      { id: 'stethoscope', label: 'HEP' },
                      { id: 'none', label: 'Sin logo' }
                    ].map(b => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setQrCenterBadge(b.id as QrCenterBadge)}
                        className={`py-1 text-[10px] font-bold rounded-lg border transition ${
                          qrCenterBadge === b.id
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Include frame toggle */}
              <label className="flex items-center gap-2 pt-1 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeFrameInDownload}
                  onChange={e => setIncludeFrameInDownload(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span className="text-[11px] font-semibold text-slate-600">
                  Incluir marco institucional con membrete oficial al descargar imagen PNG
                </span>
              </label>
            </div>

            {/* Poster Format Selector */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
              <label className="block text-xs font-black uppercase text-slate-700 tracking-wide">
                4. Formato para Imprimir:
              </label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPosterFormat('mural_a4')}
                  className={`p-2 rounded-xl text-center border-2 transition ${
                    posterFormat === 'mural_a4'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-4 h-4 mx-auto mb-0.5 text-indigo-600" />
                  <span className="text-[10px] block font-bold leading-tight">Afiche A4 Pared</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPosterFormat('mostrador')}
                  className={`p-2 rounded-xl text-center border-2 transition ${
                    posterFormat === 'mostrador'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-4 h-4 mx-auto mb-0.5 text-indigo-600" />
                  <span className="text-[10px] block font-bold leading-tight">Cartel Mostrador</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPosterFormat('tarjeta')}
                  className={`p-2 rounded-xl text-center border-2 transition ${
                    posterFormat === 'tarjeta'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-4 h-4 mx-auto mb-0.5 text-indigo-600" />
                  <span className="text-[10px] block font-bold leading-tight">Credencial / Mano</span>
                </button>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <label className="block text-xs font-black uppercase text-slate-700 tracking-wide mb-1">
                5. Acciones y Descarga:
              </label>

              <button
                type="button"
                onClick={handlePrint}
                className="w-full py-2.5 px-4 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Cartel Oficial A4</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadQrImage}
                disabled={!qrDataUrl || loadingQr}
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Descargar Código QR (PNG Alta Calidad)</span>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 border border-slate-300"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '¡Copiado!' : 'Copiar Enlace'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenTargetDirectly}
                  className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en Pantalla</span>
                </button>
              </div>
            </div>

            {/* Target URL Preview */}
            <div className="text-[11px] text-slate-500 font-mono break-all p-2.5 bg-slate-100 rounded-xl border border-slate-200">
              <span className="font-bold block text-slate-700 text-[10px] uppercase">Destino del escaneo:</span>
              {targetUrl}
            </div>
          </div>

          {/* Right Column: Live Poster Preview (Interactive & Printable) */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black uppercase text-slate-600 tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Vista Previa del Afiche Oficial (Listo para Imprimir A4):</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Formato A4 Alta Resolución
              </span>
            </div>

            {/* The Printable Poster Container */}
            <div 
              id="printable-poster-sheet" 
              className="bg-white rounded-2xl border-2 border-slate-300 shadow-md p-6 sm:p-7 flex flex-col justify-between text-slate-900 relative overflow-hidden"
              style={{ minHeight: posterFormat === 'mural_a4' ? '640px' : '460px' }}
            >
              {/* Top Municipal Banner */}
              <div className="border-b-2 border-slate-900 pb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl text-white flex items-center justify-center font-black shadow-xs ${
                    qrAudience === 'professional' ? 'bg-indigo-700' : 'bg-sky-700'
                  }`}>
                    {qrAudience === 'professional' ? <Stethoscope className="w-7 h-7" /> : <Building2 className="w-7 h-7" />}
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">
                      MUNICIPALIDAD DE CORONEL ROSALES · SECRETARÍA DE SALUD
                    </span>
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 leading-tight">
                      HOSPITAL MUNICIPAL DE AGUDOS &ldquo;DR. EVA PERÓN&rdquo;
                    </h2>
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      Calle Uriburu 650 · Punta Alta, Buenos Aires
                    </span>
                  </div>
                </div>

                <div className="text-right hidden sm:block">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    qrAudience === 'professional' 
                      ? 'bg-indigo-100 text-indigo-950 border border-indigo-200' 
                      : 'bg-emerald-100 text-emerald-900'
                  }`}>
                    {qrAudience === 'professional' ? 'Uso Exclusivo Personal' : 'Sistema Oficial'}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-1 font-mono">
                    Punta Alta · Coronel Rosales
                  </span>
                </div>
              </div>

              {/* Specific Subtitle Banner */}
              {qrAudience === 'professional' ? (
                <div className="my-2.5 py-1.5 px-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between text-xs text-indigo-950 font-bold">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Sector: Consultorios Externos y Mesa de Entradas (Calle Uriburu)</span>
                  </span>
                  <span className="text-[10px] text-indigo-700 uppercase font-extrabold hidden sm:inline">
                    Profesionales Médicos
                  </span>
                </div>
              ) : (
                <div className="my-2.5 py-1.5 px-3 bg-sky-50 border border-sky-200 rounded-xl flex items-center justify-between text-xs text-sky-950 font-bold">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>Puesto: {currentLocationDisplay}</span>
                  </span>
                  <span className="text-[10px] text-sky-700 uppercase font-extrabold hidden sm:inline">
                    Punta Alta
                  </span>
                </div>
              )}

              {/* Big Impact Call to Action */}
              <div className="text-center my-2">
                <h3 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight leading-tight uppercase">
                  {qrAudience === 'professional'
                    ? (professionalDest === 'consultorio' 
                        ? 'CONSULTORIO MÉDICO DIGITAL' 
                        : 'MESA DE ENTRADAS Y ADMISIÓN')
                    : 'SOLICITÁ TU TURNO MÉDICO AQUÍ'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-semibold mt-1 max-w-md mx-auto">
                  {qrAudience === 'professional'
                    ? 'Escanee este código QR desde su laptop, tablet o celular para abrir su agenda de 20 turnos, llamar al paciente a consultorio y acceder a las historias clínicas.'
                    : 'Evitá demoras y filas en ventanilla. Escaneá este código QR con la cámara de tu celular y confirmá tu turno en 1 minuto.'}
                </p>
              </div>

              {/* Central QR Code & Step-by-Step Instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center my-3 p-4 bg-slate-50 rounded-2xl border-2 border-slate-200">
                {/* Large Distinctive Hospital QR Display */}
                <div className="sm:col-span-5 flex flex-col items-center justify-center p-3.5 bg-white rounded-2xl border-2 border-slate-300 shadow-sm relative group">
                  {loadingQr ? (
                    <div className="w-44 h-44 flex flex-col items-center justify-center text-slate-400 text-xs">
                      <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2"></div>
                      <span>Generando QR Distintivo...</span>
                    </div>
                  ) : qrDataUrl ? (
                    <>
                      <div className="relative p-2.5 bg-gradient-to-b from-slate-50 via-white to-slate-50 rounded-2xl border border-slate-200 shadow-inner">
                        <img 
                          src={qrDataUrl} 
                          alt="Código QR Hospital Eva Perón" 
                          className="w-40 h-40 object-contain rounded-xl"
                        />
                      </div>
                      <div className="mt-2 text-center">
                        <span className={`text-[10px] font-black uppercase tracking-widest block ${
                          qrAudience === 'professional' ? 'text-indigo-900' : 'text-sky-950'
                        }`}>
                          {qrAudience === 'professional' ? 'ESCANEAR CON LAPTOP O CELULAR' : 'ESCANEAR CON LA CÁMARA'}
                        </span>
                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-1 inline-block">
                          Escudo Hospitalario H.E.P. · Anti-fraude
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="w-40 h-40 bg-slate-200 rounded-xl flex items-center justify-center text-xs text-slate-500">
                      Error al generar QR
                    </div>
                  )}
                </div>

                {/* 3 Simple Steps */}
                <div className="sm:col-span-7 space-y-2.5">
                  <span className="text-[11px] font-black uppercase text-slate-700 tracking-wider block">
                    {qrAudience === 'professional' 
                      ? 'GUÍA OPERATIVA PARA EL PROFESIONAL:' 
                      : '¿CÓMO FUNCIONA? EN 3 SIMPLES PASOS:'}
                  </span>

                  {qrAudience === 'professional' ? (
                    <>
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-indigo-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          1
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Abra la cámara o lector QR en su laptop</strong>
                          <span className="text-slate-600 text-[11px]">Acceso directo a su consultorio sin instalar software.</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-indigo-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          2
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Vea sus 20 turnos en tiempo real</strong>
                          <span className="text-slate-600 text-[11px]">Indicador verde automático cuando el paciente llega a la sala de espera.</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-indigo-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          3
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Llamador Digital & Ficha Médica</strong>
                          <span className="text-slate-600 text-[11px]">Emite timbre y avisa al WhatsApp del paciente; registre evolución y CIE-10.</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-sky-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          1
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Abrí la cámara de tu celular</strong>
                          <span className="text-slate-600 text-[11px]">No necesitás descargar ninguna aplicación adicional.</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-sky-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          2
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Apuntá al código QR</strong>
                          <span className="text-slate-600 text-[11px]">Tocá el enlace o notificación que aparecerá en tu pantalla.</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-sky-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                          3
                        </span>
                        <div className="text-xs">
                          <strong className="text-slate-900 block font-bold">Elegí tu médico y fecha</strong>
                          <span className="text-slate-600 text-[11px]">Ingresá tu DNI y recibí tu comprobante oficial al instante.</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Informative Highlights */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                  <span className="font-extrabold text-slate-900 block text-[11px] uppercase">
                    {qrAudience === 'professional' ? 'Planilla Diaria Oficial' : '34 Especialidades Médicas'}
                  </span>
                  <span className="text-[10px] text-slate-600 block leading-tight">
                    {qrAudience === 'professional'
                      ? 'Listado ordenado del 1 al 20 disponible en pantalla e imprimible para consultorio.'
                      : 'Clínica, Pediatría, Traumatología, Urología, Cardiología, Oftalmología y más.'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                  <span className="font-extrabold text-slate-900 block text-[11px] uppercase">
                    {qrAudience === 'professional' ? 'Transparencia & Trazabilidad' : 'Cupo Regulado: 20 Turnos / Día'}
                  </span>
                  <span className="text-[10px] text-slate-600 block leading-tight">
                    {qrAudience === 'professional'
                      ? 'Registro inalterable de auditoría con fecha, hora exacta y responsable de cada atención.'
                      : 'Para asegurar una consulta médica completa y digna por paciente.'}
                  </span>
                </div>
              </div>

              {/* Authentic Photo of Hospital Eva Perón Facade */}
              <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/aistudio/image_a54b8403.png"
                    alt="Hospital Eva Perón"
                    className="w-10 h-7 object-cover rounded border border-slate-300"
                  />
                  <span>Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo; · Calle Uriburu 650</span>
                </div>
                <span className="font-bold text-slate-700">
                  Punta Alta · Coronel Rosales
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              {qrAudience === 'professional'
                ? 'Este afiche/credencial está diseñado para colocarse en el escritorio del médico o en la sala de profesionales.'
                : 'Este afiche está diseñado para colocarse en la puerta de entrada de Calle Uriburu y en los CAPS barriales.'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
            >
              Cerrar
            </button>
            <button
              onClick={handlePrint}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-700 hover:bg-indigo-800 text-white transition flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Afiche Oficial</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
