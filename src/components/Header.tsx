import React from 'react';
import { Building2, Calendar, Search, QrCode, Shield, Phone, MapPin, Smartphone, Play, Stethoscope } from 'lucide-react';

interface HeaderProps {
  onGoHome: () => void;
  onOpenLookup: () => void;
  onOpenQr: () => void;
  onOpenAdmin: () => void;
  onToggleMobileMode: () => void;
  isMobileMode: boolean;
  isAdminLoggedIn: boolean;
  textSize: 'normal' | 'large' | 'xl';
  setTextSize: (size: 'normal' | 'large' | 'xl') => void;
  currentView: string;
  onOpenPresentation?: () => void;
  onOpenFlyer?: () => void;
  onOpenConsultorio?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onGoHome,
  onOpenLookup,
  onOpenQr,
  onOpenAdmin,
  onToggleMobileMode,
  isMobileMode,
  isAdminLoggedIn,
  textSize,
  setTextSize,
  currentView,
  onOpenPresentation,
  onOpenFlyer,
  onOpenConsultorio
}) => {
  return (
    <header className="bg-slate-900 text-white shadow-md border-b border-slate-800 sticky top-0 z-40">
      {/* Top Institutional Service Bar */}
      <div className="bg-slate-950 px-6 py-1.5 text-xs text-slate-400 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-semibold text-slate-200">
              Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo;
            </span>
            <span className="hidden sm:inline text-slate-500" aria-hidden="true">·</span>
            <span className="hidden sm:inline flex items-center gap-1 text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              Calle Uriburu 650, Punta Alta (Bs. As.)
            </span>
            <span className="hidden md:inline text-slate-500" aria-hidden="true">·</span>
            <span className="hidden md:inline flex items-center gap-1 text-slate-400">
              <Phone className="w-3.5 h-3.5 text-slate-500" />
              Conmutador: (02932) 421222 | Guardia 24 hs: 107
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Senior & Accessibility Font Sizer */}
            <div className="flex items-center gap-1.5 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
              <span className="text-[11px] text-slate-400 font-medium">Accesibilidad:</span>
              <button
                type="button"
                onClick={() => setTextSize('normal')}
                className={`px-1.5 py-0.5 rounded text-xs font-bold transition-colors ${textSize === 'normal' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Tamaño de tipografía estándar"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setTextSize('large')}
                className={`px-1.5 py-0.5 rounded text-xs font-bold transition-colors ${textSize === 'large' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Tamaño de tipografía ampliado"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => setTextSize('xl')}
                className={`px-1.5 py-0.5 rounded text-xs font-bold transition-colors ${textSize === 'xl' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Tamaño de tipografía para lectura descansada"
              >
                A++
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark (Single text element, 1 line, no pill badges) */}
        <button
          onClick={onGoHome}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg group whitespace-nowrap shrink-0"
        >
          <div className="w-10 h-10 rounded-lg bg-sky-700 text-white flex items-center justify-center font-black shadow-sm group-hover:bg-sky-600 transition-colors">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-base sm:text-lg font-bold tracking-tight text-white block group-hover:text-sky-300 transition-colors">
              HOSPITAL EVA PERÓN
            </span>
            <span className="text-[11px] text-slate-400 block tracking-wide font-medium">
              Gestión Oficial de Turnos Médicos
            </span>
          </div>
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 text-xs sm:text-sm font-semibold text-slate-300">
          <button
            onClick={onGoHome}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentView === 'booking' && !isMobileMode ? 'text-white border-b-2 border-sky-400 pb-0.5' : 'text-slate-300'
            }`}
          >
            Solicitar Turno
          </button>

          <button
            onClick={onOpenLookup}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentView === 'lookup' ? 'text-white border-b-2 border-sky-400 pb-0.5' : 'text-slate-300'
            }`}
          >
            Consultar Mi Turno
          </button>

          {/* Dedicated Link: "La Otra Cara de la Moneda" (Consultorio Médico) */}
          {onOpenConsultorio && (
            <button
              onClick={onOpenConsultorio}
              className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1.5 font-bold ${
                currentView === 'specialist_consultorio'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-950/70 hover:bg-indigo-900 text-indigo-300 hover:text-white border border-indigo-700/60'
              }`}
              title="Ver cómo el médico recibe los turnos y consulta la ficha médica del paciente"
            >
              <Stethoscope className="w-3.5 h-3.5 text-indigo-400" />
              <span>Consultorio Especialista (La Otra Cara)</span>
            </button>
          )}

          {onOpenFlyer && (
            <button
              onClick={onOpenFlyer}
              className="whitespace-nowrap shrink-0 text-slate-300 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Cronograma Oficial</span>
            </button>
          )}

          {/* Video Pitch Presentation */}
          {onOpenPresentation && (
            <button
              onClick={onOpenPresentation}
              className="whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg bg-sky-800/80 hover:bg-sky-700 text-sky-200 hover:text-white transition-colors flex items-center gap-1.5 border border-sky-700/60 font-bold"
            >
              <Play className="w-3 h-3 fill-current text-sky-300" />
              <span>Video Explicativo</span>
            </button>
          )}

          {/* Toggle Mobile App Flow */}
          <button
            onClick={onToggleMobileMode}
            className={`whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
              isMobileMode ? 'text-sky-400 font-bold' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4 text-sky-400" />
            <span>App para Celular</span>
          </button>

          <button
            onClick={onOpenQr}
            className="whitespace-nowrap shrink-0 text-slate-300 hover:text-white transition-colors flex items-center gap-1.5"
            title="Generador de códigos QR y afiches imprimibles para el hospital y CAPS"
          >
            <QrCode className="w-3.5 h-3.5 text-slate-400" />
            <span>Generar QR / Afiches</span>
          </button>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {onOpenConsultorio && (
            <button
              onClick={onOpenConsultorio}
              className="lg:hidden px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-900 text-indigo-200 border border-indigo-700 flex items-center gap-1"
              title="Consultorio del Especialista (La Otra Cara)"
            >
              <Stethoscope className="w-3.5 h-3.5 text-indigo-300" />
              <span className="hidden sm:inline">Consultorio</span>
            </button>
          )}
          {onOpenPresentation && (
            <button
              onClick={onOpenPresentation}
              className="lg:hidden px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-800 text-white border border-sky-700 flex items-center gap-1"
              title="Presentación del Proyecto"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Video</span>
            </button>
          )}

          <button
            onClick={onToggleMobileMode}
            className="lg:hidden px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1.5"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{isMobileMode ? 'Portal Web' : 'App Celular'}</span>
          </button>

          {isAdminLoggedIn ? (
            <button
              onClick={onOpenAdmin}
              className="px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-2 shadow-sm bg-indigo-700 hover:bg-indigo-600 text-white"
            >
              <Shield className="w-3.5 h-3.5 text-slate-300" />
              <span>Panel de Gestión</span>
            </button>
          ) : (
            <button
              onClick={onOpenLookup}
              className="px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-2 shadow-sm bg-sky-700 hover:bg-sky-600 text-white"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Consultar Mi Turno</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
