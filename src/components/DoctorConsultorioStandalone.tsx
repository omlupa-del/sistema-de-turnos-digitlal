import React, { useState, useEffect } from 'react';
import { 
  Stethoscope, ArrowLeft, Info, CheckCircle2, ShieldCheck, Printer, 
  RefreshCw, Users, FileText, Smartphone, Building2, HelpCircle, AlertCircle, QrCode
} from 'lucide-react';
import { api } from '../api.ts';
import { Doctor, Specialty, AdminUser } from '../types.ts';
import { SpecialistConsultorioView } from './admin/SpecialistConsultorioView.tsx';

interface DoctorConsultorioStandaloneProps {
  onBackToPatientView: () => void;
  onOpenMobileDemo: () => void;
  onOpenQrGenerator: () => void;
}

export const DoctorConsultorioStandalone: React.FC<DoctorConsultorioStandaloneProps> = ({
  onBackToPatientView,
  onOpenMobileDemo,
  onOpenQrGenerator
}) => {
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<{ text: string; type?: 'success' | 'error' } | null>(null);
  const [showWorkflowGuide, setShowWorkflowGuide] = useState(true);

  // Default doctor session for demonstration
  const mockDoctorUser: AdminUser = {
    id: 1,
    username: 'medico.especialista',
    full_name: 'Personal Médico & Consultorio Externo',
    role: 'doctor'
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [specs, docs] = await Promise.all([
        api.getSpecialties(),
        api.getDoctors()
      ]);
      setSpecialties(specs);
      setDoctors(docs);
    } catch (err: any) {
      console.error(err);
      handleNotice('Error al cargar datos hospitalarios: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleNotice = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg({ text: msg, type });
    setTimeout(() => setToastMsg(null), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Professional Navigation Bar */}
      <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 border-b-2 border-indigo-500 shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToPatientView}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center gap-1.5 text-xs font-bold"
              title="Volver a la vista del paciente"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a Turnero Paciente</span>
            </button>

            <div className="h-6 w-px bg-slate-700 hidden sm:block"></div>

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 block">
                  La Otra Cara de la Moneda · Terminal Hospitalaria
                </span>
                <h1 className="text-sm sm:text-base font-black tracking-tight text-white leading-snug">
                  Consultorio del Especialista & Ficha Médica
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowWorkflowGuide(!showWorkflowGuide)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
              <span>{showWorkflowGuide ? 'Ocultar Explicativo' : '¿Cómo viaja el turno?'}</span>
            </button>

            <button
              onClick={onOpenQrGenerator}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
              title="Generar e imprimir el Código QR para que otros médicos y personal ingresen al consultorio"
            >
              <QrCode className="w-4 h-4 text-indigo-200" />
              <span>Generar QR para Profesionales</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mt-4">
          <div className={`p-3.5 rounded-xl text-xs font-bold shadow-md flex items-center justify-between gap-3 ${
            toastMsg.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
          }`}>
            <span>{toastMsg.text}</span>
            <button onClick={() => setToastMsg(null)} className="text-white/80 hover:text-white">✕</button>
          </div>
        </div>
      )}

      {/* Didactic Workflow Explainer: "Las Dos Caras de la Moneda" */}
      {showWorkflowGuide && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mt-5">
          <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-slate-950 text-white p-5 sm:p-6 rounded-3xl border border-indigo-700/50 shadow-md">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-indigo-800/60 pb-3 mb-4">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Circuito Completo de Atención en el Hospital Eva Perón
                </span>
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight mt-0.5">
                  ¿Cómo se conecta el pedido del paciente con el consultorio del médico?
                </h2>
              </div>
              <span className="text-xs text-indigo-200 bg-indigo-950/80 px-3 py-1 rounded-full border border-indigo-800 font-semibold">
                Gestión Digital de Agendas en Tiempo Real
              </span>
            </div>

            {/* 3 Step Visual Flow */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {/* Step 1: Paciente */}
              <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-6 h-6 rounded-full bg-sky-500 text-slate-950 font-black text-xs flex items-center justify-center">
                      1
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                      Cara A: El Paciente
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white mb-1">
                    Solicitud del Turno Digital
                  </h4>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    El vecino escanea el código QR en el hospital o CAPS, selecciona la especialidad, el médico disponible y confirma con su DNI. El sistema le asigna un número de orden (ej: Turno Nº 14 de 20).
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700 text-[10px] text-slate-400 font-mono">
                  Límite de 20 turnos/día garantizado
                </div>
              </div>

              {/* Step 2: Mesa de Entradas */}
              <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-black text-xs flex items-center justify-center">
                      2
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Intermedio: Mesa de Entradas
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white mb-1">
                    Recepción del Paciente por DNI
                  </h4>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    El empleado de admisión del hospital ve en pantalla la lista de hoy. Cuando el paciente se presenta con su DNI, lo marca como <strong>&ldquo;En Sala de Espera&rdquo;</strong> con un clic.
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-700 text-[10px] text-slate-400 font-mono">
                  Sincronización instantánea con el médico
                </div>
              </div>

              {/* Step 3: Médico en Consultorio */}
              <div className="p-4 rounded-2xl bg-indigo-950/90 border border-indigo-700/80 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-400 text-slate-950 font-black text-xs flex items-center justify-center">
                      3
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      Cara B: Consultorio Médico
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white mb-1">
                    Atención & Ficha Médica Digital
                  </h4>
                  <p className="text-indigo-100 leading-relaxed text-[11px]">
                    El especialista ve en su monitor quiénes llegaron, abre la <strong>Ficha Médica</strong> para consultar antecedentes y alergias, registra el diagnóstico/tratamiento y finaliza la consulta.
                  </p>
                </div>
                <div className="pt-2 border-t border-indigo-800 text-[10px] text-indigo-300 font-mono">
                  Cumple Ley 26.529 de Confidencialidad
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Consultorio Terminal */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1">
        {loading ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center text-slate-500 shadow-sm">
            <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="font-bold text-sm">Cargando Consultorio Digital del Hospital Eva Perón...</p>
            <span className="text-xs text-slate-400">Conectando con base de datos de agendas y especialistas...</span>
          </div>
        ) : (
          <SpecialistConsultorioView
            currentUser={mockDoctorUser}
            specialties={specialties}
            doctors={doctors}
            onNotice={handleNotice}
          />
        )}
      </div>
    </div>
  );
};
