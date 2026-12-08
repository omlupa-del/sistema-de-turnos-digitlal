import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, 
  Maximize2, Minimize2, CheckCircle2, AlertTriangle, ShieldCheck, 
  Smartphone, Monitor, Calendar, Clock, FileText, ArrowRight, 
  Building2, Sparkles, QrCode, UserCheck, Stethoscope, Users, Printer,
  HeartPulse, Shield, Pill, Activity, Check
} from 'lucide-react';

interface HospitalPresentationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchMobileDemo: () => void;
  onLaunchDesktopDemo: () => void;
  onOpenFlyer: () => void;
}

interface Slide {
  id: number;
  tag: string;
  title: string;
  subtitle: string;
  duration: number; // in seconds
  speechText: string;
  renderContent: (slide: Slide) => React.ReactNode;
}

export const HospitalPresentationModal: React.FC<HospitalPresentationModalProps> = ({
  isOpen,
  onClose,
  onLaunchMobileDemo,
  onLaunchDesktopDemo,
  onOpenFlyer
}) => {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [subtitle, setSubtitle] = useState<string>('');

  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<any>(null);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const slides: Slide[] = [
    {
      id: 1,
      tag: 'Presentación Institucional del Proyecto',
      title: 'Sistema Digital Integral de Turnos & Gestión Hospitalaria',
      subtitle: 'Hospital Municipal de Agudos "Dr. Eva Perón" · Calle Uriburu 650, Punta Alta',
      duration: 20,
      speechText: 'Bienvenidas autoridades y directivos del Hospital Eva Perón. Presentamos el Sistema Digital Integral de Turnos Médicos y Gestión de Consultorios, diseñado a medida para modernizar la salud pública en Punta Alta, erradicar las filas a la madrugada y articular el trabajo entre pacientes, admisión y médicos especialistas.',
      renderContent: () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center h-full">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-bold uppercase tracking-wider">
              <Building2 className="w-4 h-4 text-sky-600" />
              <span>Proyecto de Modernización Sanitaria Municipal</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              Una transformación real para los vecinos de <span className="text-sky-600">Punta Alta</span>.
            </h2>

            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              El Hospital Eva Perón atiende a toda la comunidad de Coronel Rosales. Este sistema digital conecta el pedido del paciente con la Mesa de Entradas y la computadora del médico especialista, con ficha médica integrada y cupo diario de 20 turnos.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="block text-2xl font-black text-slate-900">0 Filas</span>
                <span className="text-xs text-slate-600 font-medium">Turnos solicitados 24/7 desde el celular o web</span>
              </div>
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                <span className="block text-2xl font-black text-sky-700">Mesa & Roster</span>
                <span className="text-xs text-sky-800 font-medium">Planilla digital e impresa para el consultorio</span>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="block text-2xl font-black text-emerald-700">Ficha Médica</span>
                <span className="text-xs text-emerald-800 font-medium">Historia clínica y antecedentes por paciente</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative rounded-3xl overflow-hidden border-4 border-white shadow-2xl bg-slate-900 group">
              <img
                src="/assets/aistudio/image_a54b8403.png"
                alt="Hospital Eva Perón - Calle Uriburu"
                className="w-full h-80 object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent flex flex-col justify-end p-6">
                <span className="text-white font-extrabold text-lg">Hospital Municipal de Agudos</span>
                <span className="text-sky-300 font-bold text-sm">&ldquo;Dr. Eva Perón&rdquo;</span>
                <span className="text-slate-300 text-xs mt-1">Calle Uriburu 650 · Punta Alta</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 2,
      tag: 'El Circuito Completo de Punta a Punta',
      title: 'Los 4 Eslabones de la Atención Hospitalaria',
      subtitle: 'Del pedido del vecino a la consulta con el especialista en consultorio',
      duration: 22,
      speechText: 'El sistema funciona como un engranaje perfecto en cuatro eslabones. Primero, el vecino carga sus datos y solicita el turno. Segundo, el hospital recibe el pedido en su computadora. Tercero, el empleado genera el listado oficial diario para el especialista. Y cuarto, el médico abre la ficha médica y atiende al paciente.',
      renderContent: () => (
        <div className="space-y-6 h-full flex flex-col justify-center">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
              ¿Cómo interactúan el vecino, la administración y el médico?
            </h3>
            <p className="text-slate-600 text-sm">
              Cada actor dispone de su interfaz optimizada, conectadas en tiempo real a la misma base de datos hospitalaria.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-3xl bg-sky-50 border-2 border-sky-200 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white font-black flex items-center justify-center text-base mb-3 shadow">
                  1
                </div>
                <span className="text-[10px] font-black uppercase text-sky-800 tracking-wider block">El Paciente</span>
                <h4 className="font-bold text-slate-900 text-sm mb-1">Carga de Datos & Pedido</h4>
                <p className="text-xs text-slate-600">
                  Selecciona especialidad, médico, fecha con cupo disponible, ingresa su DNI y obtiene su comprobante con código QR.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-sky-200/60 text-sky-700 text-xs font-bold flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Desde celular o PC</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-indigo-50 border-2 border-indigo-200 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white font-black flex items-center justify-center text-base mb-3 shadow">
                  2
                </div>
                <span className="text-[10px] font-black uppercase text-indigo-800 tracking-wider block">Mesa de Entradas</span>
                <h4 className="font-bold text-slate-900 text-sm mb-1">Recepción y Admisión</h4>
                <p className="text-xs text-slate-600">
                  El empleado ve los turnos en su computadora. Al llegar el paciente, verifica DNI o escanea el QR y confirma &ldquo;Presente en Sala&rdquo;.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-indigo-200/60 text-indigo-700 text-xs font-bold flex items-center gap-1">
                <Monitor className="w-3.5 h-3.5" />
                <span>Confirmación en vivo</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-amber-50 border-2 border-amber-200 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-amber-600 text-white font-black flex items-center justify-center text-base mb-3 shadow">
                  3
                </div>
                <span className="text-[10px] font-black uppercase text-amber-800 tracking-wider block">Información Interna</span>
                <h4 className="font-bold text-slate-900 text-sm mb-1">Listado para el Médico</h4>
                <p className="text-xs text-slate-600">
                  Se genera la planilla del 1 al 20 por especialidad: puede verse en la pantalla del consultorio o imprimirse en papel membretado.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-amber-200/60 text-amber-700 text-xs font-bold flex items-center gap-1">
                <Printer className="w-3.5 h-3.5" />
                <span>Pantalla o Impreso</span>
              </div>
            </div>

            <div className="p-4 rounded-3xl bg-emerald-50 border-2 border-emerald-200 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-black flex items-center justify-center text-base mb-3 shadow">
                  4
                </div>
                <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">Especialista</span>
                <h4 className="font-bold text-slate-900 text-sm mb-1">Ficha Médica & Consulta</h4>
                <p className="text-xs text-slate-600">
                  El médico abre la Ficha Médica desde el listado, revisa antecedentes y alergias, registra el diagnóstico y finaliza la atención.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-emerald-200/60 text-emerald-700 text-xs font-bold flex items-center gap-1">
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Historia Clínica Digital</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 3,
      tag: 'Eslabón 1: El Paciente',
      title: 'Cómo Carga los Datos el Paciente para Solicitar el Turno',
      subtitle: 'Flujo amigable en 4 pasos claros, diseñado para adultos mayores y familias',
      duration: 25,
      speechText: 'Veamos paso a paso cómo el paciente solicita su turno. Primero, selecciona la especialidad, orientada por el cronograma oficial del hospital de siete y media a doce del mediodía. Segundo, elige el profesional asignado. Tercero, escoge la fecha y horario disponible dentro del cupo de veinte turnos. Cuarto, ingresa su nombre, de ene i, teléfono y cobertura. Al confirmar, recibe de inmediato su comprobante con número de turno y código QR.',
      renderContent: () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center h-full">
          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-2xl font-black text-slate-900">
              Solicitud de turno rápida, clara y transparente
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              El vecino no necesita registrarse ni recordar contraseñas difíciles. Toda la solicitud se realiza en menos de dos minutos:
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 mt-0.5">1</div>
                <div>
                  <strong className="text-slate-900 block font-bold">Especialidad por Día Oficial:</strong>
                  <span className="text-slate-600">El sistema le indica qué días corresponde pedir cada servicio (Lunes para Clínica y Cirugía, Martes para Pediatría, etc.).</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 mt-0.5">2</div>
                <div>
                  <strong className="text-slate-900 block font-bold">Selección del Especialista:</strong>
                  <span className="text-slate-600">Muestra el profesional, su matrícula médica y el consultorio de atención asignado.</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 mt-0.5">3</div>
                <div>
                  <strong className="text-slate-900 block font-bold">Fecha y Cupo en Tiempo Real:</strong>
                  <span className="text-slate-600">El calendario muestra cuántos cupos quedan de los 20 diarios. Si está agotado, ofrece fechas alternativas.</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 mt-0.5">4</div>
                <div>
                  <strong className="text-slate-900 block font-bold">Carga de Datos Personales y Comprobante:</strong>
                  <span className="text-slate-600">Ingresa DNI, Nombre y Teléfono. Recibe en pantalla y descarga el Comprobante Oficial con Código QR.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-900 p-5 rounded-3xl text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-sky-400">Simulación del Comprobante Generado</span>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                Oficial
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 font-sans">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block font-semibold">Hospital Municipal Dr. Eva Perón</span>
                  <h4 className="text-base font-black text-white">Comprobante de Turno Médico</h4>
                  <span className="text-xs text-slate-400">Calle Uriburu 650 · Punta Alta</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Nº de Turno</span>
                  <span className="text-xl font-black text-sky-400 font-mono">#03</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-800 text-slate-300">
                <div>
                  <span className="text-[10px] text-slate-500 block">Especialidad</span>
                  <strong className="text-white">Clínica Médica</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Médico</span>
                  <strong className="text-white">Dra. María González</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Fecha y Horario</span>
                  <strong className="text-white">Hoy · 08:40 hs</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Consultorio</span>
                  <strong className="text-white">Nº 4 (Planta Baja)</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] text-slate-500 block">Paciente</span>
                  <strong className="text-white">Juan Pérez · DNI: 34.567.890</strong>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-emerald-400 font-bold">CÓDIGO: CLM-8291</span>
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5 text-sky-400" />
                  <span>QR Verificado</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 4,
      tag: 'Eslabón 2: Admisión y Mesa de Entradas',
      title: 'Cómo Sigue la Otra Parte: Recepción en la Computadora del Hospital',
      subtitle: 'El empleado municipal confirma la presencia del vecino al llegar a Calle Uriburu',
      duration: 25,
      speechText: 'Ahora veamos cómo sigue la otra parte dentro del hospital. El empleado de Mesa de Entradas o ventanilla ve en su computadora todos los turnos confirmados en tiempo real. Cuando el paciente se presenta en Calle Uriburu, el empleado busca su de ene i o escanea el código QR de su celular. Con un solo clic lo marca como Presente en Sala de Espera. Al instante, el sistema actualiza el estado y avisa al consultorio.',
      renderContent: () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center h-full">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
              <Monitor className="w-3.5 h-3.5 text-indigo-600" />
              <span>Puesto de Admisión en Ventanilla</span>
            </div>

            <h3 className="text-2xl font-black text-slate-900 leading-tight">
              Control informatizado de ingresos sin demoras
            </h3>

            <p className="text-slate-600 text-sm leading-relaxed">
              El empleado del hospital cuenta con una pantalla de control ágil que reemplaza por completo la libreta de papel:
            </p>

            <div className="space-y-3 pt-1 text-xs">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold mb-0.5">Búsqueda Instantánea por DNI o Escaneo QR:</strong>
                  <span>El vecino muestra su celular o ticket impreso. La ventanilla confirma su identidad en 3 segundos sin revolver carpetas.</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold mb-0.5">Marcado &ldquo;Presente en Sala de Espera&rdquo;:</strong>
                  <span>El turno cambia inmediatamente a color verde en toda la red hospitalaria, indicando que el paciente ya está esperando en el pasillo.</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold mb-0.5">Control de Ausencias Automático:</strong>
                  <span>Si una persona avisa que no puede concurrir o no se presenta, el turno se registra como ausente o se reasigna a otro vecino de urgencia.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-900 p-5 rounded-3xl text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></div>
                <span className="text-xs font-bold text-white">Mesa de Entradas · Pantalla en Vivo</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Uriburu 650 · Terminal 02</span>
            </div>

            {/* Simulated Reception Queue */}
            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-800/90 border-2 border-emerald-500 flex items-center justify-between">
                <div>
                  <span className="font-bold text-white block">Juan Pérez (DNI: 34.567.890)</span>
                  <span className="text-[11px] text-slate-400">Turno #03 · Dra. González (Clínica)</span>
                </div>
                <span className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px] uppercase">
                  ✓ Presente en Sala
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-300 block">Marta López (DNI: 18.234.567)</span>
                  <span className="text-[11px] text-slate-400">Turno #04 · Dra. González (Clínica)</span>
                </div>
                <button className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px]">
                  Confirmar Llegada
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-300 block">Carlos Domínguez (DNI: 29.876.543)</span>
                  <span className="text-[11px] text-slate-400">Turno #05 · Dra. González (Clínica)</span>
                </div>
                <span className="px-2 py-1 rounded-lg bg-sky-950 text-sky-400 border border-sky-800 text-[10px] font-bold">
                  En Camino
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 flex justify-between">
              <span>Pacientes en espera hoy: <strong>14</strong></span>
              <span className="text-emerald-400 font-bold">Sincronizado en tiempo real</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 5,
      tag: 'Eslabón 3: Información Interna',
      title: 'Cómo se Brinda la Información al Especialista: Computadora y Planilla Impresa',
      subtitle: 'El médico sabe exactamente a quién tiene que atender según su especialidad',
      duration: 25,
      speechText: 'Muchos directivos nos preguntan cómo se le informa al especialista la lista de pacientes. El sistema ofrece dos alternativas integradas según la necesidad de cada servicio. Por un lado, el médico puede ver en la computadora de su consultorio la lista numerada del uno al veinte con el estado en vivo de la sala de espera. Por otro lado, la Mesa de Entradas puede imprimir con un solo clic la Planilla Oficial Diaria con el membrete oficial del Hospital Eva Perón para llevar al consultorio.',
      renderContent: () => (
        <div className="space-y-6 h-full flex flex-col justify-center">
          <div className="text-center max-w-3xl mx-auto space-y-1">
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
              Dos modalidades para informar al especialista
            </h3>
            <p className="text-slate-600 text-sm">
              Flexibilidad total: 100% digital en pantalla o en planilla física tradicional de consultorio.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Option A: Computer */}
            <div className="p-6 rounded-3xl bg-indigo-50/70 border-2 border-indigo-200 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold mb-3">
                  <Monitor className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Opción A: Gestión en Computadora (En Vivo)</span>
                </div>
                <h4 className="text-lg font-black text-slate-900 mb-2">Pantalla de Consultorio en Tiempo Real</h4>
                <p className="text-xs text-slate-600 mb-4">
                  El médico ingresa desde su computadora en el consultorio, selecciona su nombre y ve su agenda del día:
                </p>
                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-600 font-bold">✓</span>
                    <span><strong>Orden exacto del 1 al 20:</strong> Turnos numerados correlativamente.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-600 font-bold">✓</span>
                    <span><strong>Aviso de presencia:</strong> Ve en verde si el paciente ya llegó a la sala o si falta que llegue.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-indigo-600 font-bold">✓</span>
                    <span><strong>Llamado ágil:</strong> Sabe exactamente a qué vecino hacer pasar sin salir a buscarlo a ciegas.</span>
                  </li>
                </ul>
              </div>

              <div className="mt-4 p-3 rounded-2xl bg-white border border-indigo-200 text-indigo-900 text-xs font-bold">
                Ventaja: Cero papel y actualización automática cada segundo.
              </div>
            </div>

            {/* Option B: Printed Sheet */}
            <div className="p-6 rounded-3xl bg-slate-50 border-2 border-slate-300 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200 text-slate-800 text-xs font-bold mb-3">
                  <Printer className="w-3.5 h-3.5 text-slate-700" />
                  <span>Opción B: Planilla Oficial Impresa</span>
                </div>
                <h4 className="text-lg font-black text-slate-900 mb-2">Emisión en Papel con Membrete Municipal</h4>
                <p className="text-xs text-slate-600 mb-4">
                  A primera hora de la mañana, la ventanilla presiona <strong>&ldquo;Imprimir Planilla Oficial&rdquo;</strong>:
                </p>
                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="text-slate-700 font-bold">✓</span>
                    <span><strong>Formato Institucional:</strong> Con membrete de Calle Uriburu 650, fecha, médico y consultorio.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-slate-700 font-bold">✓</span>
                    <span><strong>Columna de firma del paciente:</strong> Para constatar asistencia física si la enfermería lo requiere.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-slate-700 font-bold">✓</span>
                    <span><strong>Resguardo físico:</strong> Ideal para consultorios que aún no cuentan con PC o durante cortes de luz.</span>
                  </li>
                </ul>
              </div>

              <div className="mt-4 p-3 rounded-2xl bg-white border border-slate-200 text-slate-800 text-xs font-bold">
                Ventaja: Compatible con el hábito de los médicos tradicionales.
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 6,
      tag: 'Eslabón 4: Ficha Médica e Historia Clínica',
      title: 'Incorporación de la Ficha Médica del Paciente al Listado',
      subtitle: 'El especialista abre la historia clínica con un solo clic desde la lista de turnos',
      duration: 25,
      speechText: 'Y aquí está la función más potente y solicitada. Directamente desde el listado de turnos de su consultorio, el médico hace clic en el botón Abrir Ficha Médica. Al instante se despliega la historia clínica digital del paciente. El profesional ve de inmediato las alertas críticas de alergias y grupo sanguíneo, consulta atenciones anteriores en el hospital, y redacta la evolución y diagnóstico de hoy. Al guardar, el turno queda marcado como atendido y la información se resguarda bajo la Ley de Confidencialidad Sanitaria.',
      renderContent: () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center h-full">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
              <span>Innovación Clínica en Consultorio</span>
            </div>

            <h3 className="text-2xl font-black text-slate-900 leading-tight">
              Toda la información del paciente en el momento de la consulta
            </h3>

            <p className="text-slate-600 text-sm leading-relaxed">
              El médico no pierde tiempo buscando ficheros físicos de papel. Con un solo clic sobre la fila del paciente, accede a:
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">Alertas Críticas de Alergias & Grupo Sanguíneo:</strong>
                  <span>Cartel destacado en rojo (ej. Alergia a Penicilina o Dipirona) para evitar errores de prescripción médica.</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-2.5">
                <HeartPulse className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold">Antecedentes Patológicos & Medicación Actual:</strong>
                  <span>Hipertensión, diabetes, cirugías anteriores, contactos de emergencia y fármacos habituales.</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold">Historial de Consultas Anteriores en el Eva Perón:</strong>
                  <span>Visualización de diagnósticos y tratamientos indicados por otros colegas del hospital.</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold">Carga de Evolución y Cierre Automático:</strong>
                  <span>El médico tipea la nota clínica y la receta. Al guardar, el turno pasa de inmediato a &ldquo;Atendido&rdquo;.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-900 p-5 rounded-3xl text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">Ficha Médica Digital · Conforme Ley 26.529</span>
              </div>
              <span className="text-[10px] text-slate-400">Consultorio 4</span>
            </div>

            {/* Simulated Medical Record Preview */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3 text-xs">
              <div className="flex justify-between items-start border-b border-slate-800 pb-2">
                <div>
                  <h5 className="font-black text-white text-sm">Pérez, Juan</h5>
                  <span className="text-slate-400 font-mono text-[11px]">DNI: 34.567.890 · PAMI</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800 font-bold text-[10px] animate-pulse">
                  ⚠️ Alergia: Penicilina
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-500 block text-[9px] uppercase font-bold">Grupo Sanguíneo</span>
                  <span className="font-bold text-white">0 Positivo (0+)</span>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-500 block text-[9px] uppercase font-bold">Patología Crónica</span>
                  <span className="font-bold text-white">Hipertensión</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-slate-400 text-[10px] block font-semibold">Evolución de la Consulta de Hoy:</span>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-200 font-mono">
                  &ldquo;Paciente refiere mejoría de cefaleas. TA 125/80. Se renueva tratamiento con Enalapril 10mg y se solicita laboratorio de control.&rdquo;
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-emerald-400 font-bold">✓ Registro inalterable con firma digital</span>
                <button className="px-3 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[10px]">
                  Guardar & Marcar Atendido
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 7,
      tag: 'Garantía Asistencial',
      title: 'Regla de Oro: Cupo Máximo de 20 Turnos Diarios por Especialista',
      subtitle: 'Protección contra la sobrecarga médica y reciclaje automático de cancelaciones',
      duration: 20,
      speechText: 'La regla fundamental del proyecto es el límite matemático de hasta veinte turnos diarios por profesional. Esto protege el acto médico y asegura que cada paciente reciba el tiempo y la atención que merece. Además, si un paciente cancela su turno con anticipación desde su celular, el cupo vuelve al sistema de inmediato para que otro vecino lo aproveche.',
      renderContent: () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center h-full">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Garantía de Calidad Asistencial</span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              Límite matemático inviolable: <span className="text-indigo-600">Máximo 20 turnos/día</span>.
            </h3>

            <p className="text-slate-600 text-sm leading-relaxed">
              Para garantizar que los especialistas del Hospital Eva Perón brinden consultas exhaustivas y sin sobrecarga, el sistema bloquea automáticamente la jornada al confirmarse el turno número veinte.
            </p>

            <div className="space-y-3 pt-2 text-xs">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold mb-0.5">Reciclaje Automático de Turnos:</strong>
                  <span>Cuando un paciente cancela su turno online con su DNI y código, el cupo se libera de inmediato en la base de datos para que otro vecino lo aproveche.</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-bold mb-0.5">Pantalla de Cupo Agotado Clara:</strong>
                  <span>Si el cupo llega a 20, el sistema le sugiere al paciente las próximas fechas disponibles o especialistas alternativos de la misma rama.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="p-6 rounded-3xl bg-slate-900 text-white shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="text-xs text-slate-400 block font-semibold">Simulador de Cupo en Tiempo Real</span>
                  <span className="text-sm font-bold text-white">Dra. María González · Clínica Médica</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-xs font-bold">
                  Activo
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-300">Turnos emitidos hoy:</span>
                  <span className="text-emerald-400 font-mono text-sm">17 / 20</span>
                </div>
                <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full" style={{ width: '85%' }}></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Quedan 3 turnos disponibles</span>
                  <span>Cierre automático al llegar a 20</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-center">
                  <span className="text-xs text-slate-400 block">Horario de Atención</span>
                  <span className="text-sm font-extrabold text-white">08:00 a 12:00 hs</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-center">
                  <span className="text-xs text-slate-400 block">Consultorio</span>
                  <span className="text-sm font-extrabold text-white">Nº 4 (Planta Baja)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 8,
      tag: 'Conclusión y Demostración',
      title: 'Listo para Presentar a las Autoridades de Punta Alta',
      subtitle: 'Comprobá el funcionamiento en vivo simulando cada parte del sistema',
      duration: 20,
      speechText: 'El sistema está cien por ciento operativo y listo para su presentación ante la Dirección del Hospital Eva Perón y la Secretaría de Salud de Coronel Rosales. Los invitamos a probar en vivo la aplicación para celulares, el portal web institucional o ingresar a la terminal médica.',
      renderContent: () => (
        <div className="space-y-6 h-full flex flex-col justify-center">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Proyecto Concluido & Listo para Implementar</span>
            </div>
            <h3 className="text-2xl sm:text-4xl font-black text-slate-900">
              ¿Qué parte del sistema te gustaría probar ahora?
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Podés interactuar directamente con el flujo que verán los pacientes en sus teléfonos o con las pantallas del personal hospitalario.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto w-full pt-2">
            <button
              onClick={() => {
                onClose();
                onLaunchMobileDemo();
              }}
              className="p-5 rounded-3xl bg-sky-700 hover:bg-sky-800 text-white transition text-center shadow-lg hover:shadow-sky-700/20 group flex flex-col items-center justify-center gap-2"
            >
              <Smartphone className="w-8 h-8 text-sky-200 group-hover:scale-110 transition" />
              <span className="font-extrabold text-sm block">1. Probar App Celular</span>
              <span className="text-[11px] text-sky-200">Flujo Azul Oficial en 4 pasos</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onLaunchDesktopDemo();
              }}
              className="p-5 rounded-3xl bg-slate-900 hover:bg-slate-800 text-white transition text-center shadow-lg hover:shadow-slate-900/20 group flex flex-col items-center justify-center gap-2"
            >
              <Monitor className="w-8 h-8 text-slate-300 group-hover:scale-110 transition" />
              <span className="font-extrabold text-sm block">2. Ver Portal Web Completo</span>
              <span className="text-[11px] text-slate-300">Con cupos y filtros en vivo</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenFlyer();
              }}
              className="p-5 rounded-3xl bg-emerald-700 hover:bg-emerald-800 text-white transition text-center shadow-lg hover:shadow-emerald-700/20 group flex flex-col items-center justify-center gap-2"
            >
              <Calendar className="w-8 h-8 text-emerald-200 group-hover:scale-110 transition" />
              <span className="font-extrabold text-sm block">3. Ver Afiche Oficial</span>
              <span className="text-[11px] text-emerald-200">33 especialidades del Hospital</span>
            </button>
          </div>

          <div className="text-center text-xs text-slate-500 pt-4">
            Hospital Municipal de Agudos &ldquo;Dr. Eva Perón&rdquo; · Calle Uriburu 650, Punta Alta, Buenos Aires.
          </div>
        </div>
      )
    }
  ];

  const currentSlide = slides[currentSlideIndex];

  // Speech Synthesis Integration for live video walkthrough narration
  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    window.speechSynthesis.cancel();
    if (isMuted) return;

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = playbackSpeed;
      utterance.lang = 'es-AR';

      const voices = window.speechSynthesis.getVoices();
      const spanishVoice = voices.find(v => v.lang.startsWith('es'));
      if (spanishVoice) {
        utterance.voice = spanishVoice;
      }

      utterance.onboundary = (e) => {
        if (e.charIndex !== undefined) {
          setSubtitle(text.substring(e.charIndex, Math.min(text.length, e.charIndex + 60)) + '...');
        }
      };

      utterance.onend = () => {
        setSubtitle('');
      };

      speechUtteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore audio synthesis errors silently
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSubtitle('');
  };

  // Change slide effect
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setIsPlaying(false);
      setProgress(0);
      return;
    }

    setProgress(0);
    if (!isMuted && isPlaying) {
      speakText(currentSlide.speechText);
    }

    return () => {
      stopSpeaking();
    };
  }, [currentSlideIndex, isOpen, isMuted]);

  // Video timer loop when playing
  useEffect(() => {
    if (!isOpen || !isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const intervalMs = 100;
    const totalSteps = (currentSlide.duration * 1000) / (intervalMs * playbackSpeed);

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (100 / totalSteps);
        if (next >= 100) {
          if (currentSlideIndex < slides.length - 1) {
            setCurrentSlideIndex(i => i + 1);
            return 0;
          } else {
            setIsPlaying(false);
            return 100;
          }
        }
        return next;
      });
    }, intervalMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, isPlaying, currentSlideIndex, playbackSpeed]);

  const handleTogglePlay = () => {
    const nextState = !isPlaying;
    setIsPlaying(nextState);
    if (!nextState) {
      stopSpeaking();
    } else {
      if (!isMuted) speakText(currentSlide.speechText);
    }
  };

  const handleNext = () => {
    if (currentSlideIndex < slides.length - 1) {
      setCurrentSlideIndex(i => i + 1);
    }
  };

  const handlePrev = () => {
    if (currentSlideIndex > 0) {
      setCurrentSlideIndex(i => i - 1);
    }
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-hidden animate-in fade-in duration-200">
      <div 
        ref={containerRef}
        className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl flex flex-col h-[92vh] max-h-[850px] overflow-hidden border border-slate-700"
      >
        {/* Top Video Header Bar */}
        <div className="bg-slate-950 text-white px-5 py-3 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-sky-600 flex items-center justify-center text-white shadow-md">
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-bold">
                  Video Explicativo & Presentación para Hospital Eva Perón
                </span>
                <span className="px-2 py-0.5 rounded-full bg-sky-950 text-sky-300 border border-sky-800 text-[10px] font-bold">
                  Punta Alta
                </span>
              </div>
              <h2 className="text-sm font-extrabold text-white truncate max-w-md">
                {currentSlide.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const speeds = [1, 1.25, 1.5];
                const nextIdx = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
                setPlaybackSpeed(speeds[nextIdx]);
              }}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono font-bold rounded-lg transition"
              title="Velocidad de reproducción"
            >
              {playbackSpeed}x
            </button>

            <button
              onClick={() => {
                const nextMuted = !isMuted;
                setIsMuted(nextMuted);
                if (nextMuted) stopSpeaking();
                else speakText(currentSlide.speechText);
              }}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
              title={isMuted ? 'Activar audio' : 'Silenciar audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <button
              onClick={handleToggleFullscreen}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition hidden sm:inline-flex"
              title="Pantalla completa"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white rounded-lg transition"
              title="Cerrar video"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slide Chapter Thumbnails / Tabs */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => {
                setCurrentSlideIndex(idx);
                setProgress(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                currentSlideIndex === idx
                  ? 'bg-sky-600 text-white shadow-md'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <span className="font-mono text-[10px] opacity-75">{idx + 1}.</span>
              <span>{s.tag}</span>
            </button>
          ))}
        </div>

        {/* Video Screen Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 flex flex-col justify-center relative">
          {currentSlide.renderContent(currentSlide)}

          {/* Subtitle Teleprompter Strip */}
          {subtitle && (
            <div className="absolute bottom-4 left-6 right-6 bg-slate-950/85 backdrop-blur-md text-white text-xs sm:text-sm px-4 py-2 rounded-2xl border border-slate-700 shadow-xl text-center animate-in fade-in">
              <span className="text-sky-300 font-bold mr-2">🎙️ Guía de Audio:</span>
              <span>{subtitle}</span>
            </div>
          )}
        </div>

        {/* Bottom Playback & Timeline Controls */}
        <div className="bg-slate-950 text-white px-5 py-3 border-t border-slate-800 flex flex-col gap-2 shrink-0">
          {/* Progress Timeline Bar */}
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden cursor-pointer">
            <div 
              className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-100"
              style={{ width: `${progress}%` }}
            ></div>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrev}
                disabled={currentSlideIndex === 0}
                className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded-xl transition"
                title="Capítulo anterior"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                onClick={handleTogglePlay}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md hover:shadow-sky-600/30"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    <span>Pausar Video</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Reproducir Explicación</span>
                  </>
                )}
              </button>

              <button
                onClick={handleNext}
                disabled={currentSlideIndex === slides.length - 1}
                className="p-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded-xl transition"
                title="Siguiente capítulo"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <span className="text-slate-400 font-mono text-[11px] ml-2 hidden sm:inline">
                Capítulo {currentSlideIndex + 1} de {slides.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-slate-400 text-xs hidden md:inline">
                Hospital Eva Perón de Punta Alta
              </span>

              <button
                onClick={onOpenFlyer}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Afiche de Turnos</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
