import React, { useState } from 'react';
import { X, Calendar, Clock, MapPin, ZoomIn, Info, CheckCircle2, Search } from 'lucide-react';
import { normalizeSearchText, matchesSearchText, getSpecialtyKeywords } from '../utils/specialtyHelpers.ts';

interface OfficialScheduleFlyerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSpecialtyByName?: (name: string) => void;
}

export const OfficialScheduleFlyerModal: React.FC<OfficialScheduleFlyerModalProps> = ({
  isOpen,
  onClose,
  onSelectSpecialtyByName
}) => {
  const [activeTab, setActiveTab] = useState<'flyer' | 'interactive'>('flyer');
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const scheduleDays = [
    {
      day: 'Lunes',
      hours: '7:30 a 12:00 hs',
      specialties: [
        'Cirugía General',
        'Cirugía Mastológica',
        'Reumatología',
        'Clínica Médica',
        'Oftalmología (Infantil - Adultos)',
        'Gastroenterología Consultas',
        'Diabetología',
        'Otorrinolaringología'
      ]
    },
    {
      day: 'Martes',
      hours: '7:30 a 12:00 hs',
      specialties: [
        'Endocrinología',
        'Asma Infantil (Neumonología)',
        'Pediatría',
        'Psiquiatría',
        'Oncología',
        'Coloproctología (Cirugía)',
        'Reumatología'
      ]
    },
    {
      day: 'Miércoles',
      hours: '7:30 a 12:00 hs',
      specialties: [
        'Traumatología (Infantil - Adultos)',
        'Flebología',
        'Neurología Adultos',
        'Otoemisiones (Bebés) y Audiometrías',
        'Ecocardiograma (Infantil - Adultos)',
        'Ergometrías',
        'Cardiología'
      ]
    },
    {
      day: 'Jueves',
      hours: '7:30 a 12:00 hs',
      specialties: [
        'Psicología Trámites',
        'Nutrición',
        'Neumonología Adultos',
        'Dermatología',
        'Urología',
        'Odontología'
      ]
    },
    {
      day: 'Viernes',
      hours: '7:30 a 12:00 hs',
      specialties: [
        'Ginecología',
        'PAP (Papanicolau)',
        'Obstetricia'
      ]
    }
  ];

  const diagnosticServices = [
    { name: 'Ecografías', schedule: 'Lunes a Viernes de 7:30 a 12:00 hs' },
    { name: 'Mamografías', schedule: 'Lunes a Viernes de 8:00 a 12:00 hs' },
    { name: 'Radiología (Rayos X)', schedule: 'Lunes a Viernes de 8:00 a 20:00 hs' },
    { name: 'EEG (Electroencefalograma)', schedule: 'Lunes a Viernes de 8:00 a 13:00 hs (en Servicio Social)' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center font-bold text-white shadow-sm">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                Cronograma Oficial de Turnos por Especialidad
              </h3>
              <p className="text-xs text-slate-300">
                Hospital Municipal &ldquo;Eva Perón&rdquo; · Calle Uriburu 650, Punta Alta
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('flyer')}
              className={`px-3 py-1.5 rounded-xl font-bold transition ${
                activeTab === 'flyer'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Documento Oficial (Afiche Original)
            </button>
            <button
              onClick={() => setActiveTab('interactive')}
              className={`px-3 py-1.5 rounded-xl font-bold transition ${
                activeTab === 'interactive'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Listado Digital Organizado (33 Especialidades)
            </button>
          </div>

          <div className="text-slate-500 font-medium">
            Horario general de solicitud: <strong className="text-slate-900">7:30 a 12:00 hs</strong>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'flyer' ? (
            <div className="flex flex-col items-center">
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs text-sky-900 mb-4 w-full flex items-start gap-3">
                <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Flyer Institucional de Solicitud de Turnos:</span> Este es el afiche oficial publicado por la Dirección del Hospital Eva Perón. Cada día de la semana habilita la toma de turnos para el grupo de especialidades correspondiente, regulado a 20 turnos diarios por médico.
                </div>
              </div>

              <div className="relative border-4 border-slate-200 rounded-2xl overflow-hidden shadow-lg max-w-md w-full bg-slate-100">
                <img
                  src="/assets/aistudio/image__1__af035c71.png"
                  alt="Cronograma de turnos por especialidad - Hospital Eva Perón"
                  className="w-full h-auto object-contain"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Search bar */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar especialidad o servicio..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              {/* Day by Day Table */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scheduleDays.map((col) => {
                  const q = normalizeSearchText(search);
                  const filtered = col.specialties.filter((s) => {
                    if (!q) return true;
                    return (
                      matchesSearchText(s, q) ||
                      matchesSearchText(getSpecialtyKeywords(s), q)
                    );
                  });
                  if (q && filtered.length === 0) return null;

                  return (
                    <div
                      key={col.day}
                      className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 hover:bg-white hover:border-sky-300 transition"
                    >
                      <div className="flex items-center justify-between mb-3 border-b border-slate-200 pb-2">
                        <span className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-600"></span>
                          {col.day}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {col.hours}
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {(search ? filtered : col.specialties).map((spec) => (
                          <li
                            key={spec}
                            className="text-xs text-slate-700 flex items-center justify-between group p-1 rounded hover:bg-sky-50"
                          >
                            <span className="font-medium">{spec}</span>
                            {onSelectSpecialtyByName && (
                              <button
                                onClick={() => {
                                  onSelectSpecialtyByName(spec);
                                  onClose();
                                }}
                                className="opacity-0 group-hover:opacity-100 text-[11px] font-bold text-sky-600 hover:text-sky-800 transition"
                              >
                                Elegir →
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              {/* Diagnostic Services */}
              <div className="border border-slate-200 rounded-2xl p-4 bg-emerald-50/40">
                <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-900 mb-2">
                  Estudios y Diagnóstico (Lunes a Viernes)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {diagnosticServices.map((serv) => (
                    <div key={serv.name} className="text-xs bg-white p-2.5 rounded-xl border border-emerald-200">
                      <span className="font-bold text-slate-900 block">{serv.name}</span>
                      <span className="text-slate-600 text-[11px]">{serv.schedule}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Hospital Municipal Eva Perón · Calle Uriburu 650</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition"
          >
            Cerrar Cronograma
          </button>
        </div>
      </div>
    </div>
  );
};
