import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Search, ChevronDown, ChevronUp, ChevronRight, Check, X, 
  Stethoscope, Calendar, Sparkles, Filter, Info
} from 'lucide-react';
import { Specialty } from '../types.ts';
import { 
  getSpecialtyMeta, 
  getSpecialtyIconComponent, 
  normalizeSearchText, 
  matchesSearchText, 
  getSpecialtyKeywords 
} from '../utils/specialtyHelpers.ts';

interface SpecialtyCollapsibleSelectorProps {
  specialties: Specialty[];
  selectedSpecialty: Specialty | null;
  onSelectSpecialty: (specialty: Specialty) => void;
  variant?: 'mobile' | 'desktop';
  defaultOpen?: boolean;
}

export const SpecialtyCollapsibleSelector: React.FC<SpecialtyCollapsibleSelectorProps> = ({
  specialties,
  selectedSpecialty,
  onSelectSpecialty,
  variant = 'mobile',
  defaultOpen = false
}) => {
  // If no specialty is selected, open by default so the user sees the choice
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen || !selectedSpecialty);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keep open state synced when selectedSpecialty becomes null
  useEffect(() => {
    if (!selectedSpecialty) {
      setIsOpen(true);
    }
  }, [selectedSpecialty]);

  // Quick filter options
  const dayFilters = [
    { id: 'all', label: 'Todas (34)' },
    { id: 'popular', label: 'Más pedidas' },
    { id: 'Lunes', label: 'Lunes' },
    { id: 'Martes', label: 'Martes' },
    { id: 'Miércoles', label: 'Miércoles' },
    { id: 'Jueves', label: 'Jueves' },
    { id: 'Viernes', label: 'Viernes' },
    { id: 'Lun a Vie', label: 'Estudios (Lun-Vie)' },
  ];

  // Filtered specialties (Accent-insensitive & keyword-aware)
  const filteredSpecialties = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return specialties.filter(spec => {
      const meta = getSpecialtyMeta(spec.name);
      
      // If user typed a search query, search globally across all 34 specialties
      // so searching "urologia" immediately returns Urología even if another tab was active!
      if (!q) {
        if (selectedDayFilter === 'popular' && !meta.popular) {
          return false;
        }
        if (selectedDayFilter !== 'all' && selectedDayFilter !== 'popular' && meta.dayTag !== selectedDayFilter) {
          return false;
        }
        return true;
      }

      // Check name, description, rich keywords (e.g. urologo, rinon, prostata), schedule, and category
      const matchName = matchesSearchText(spec.name, q);
      const matchDesc = matchesSearchText(spec.description, q);
      const matchKeywords = matchesSearchText(getSpecialtyKeywords(spec.name), q);
      const matchDay = matchesSearchText(meta.scheduleText, q) || matchesSearchText(meta.dayTag, q);
      const matchCategory = matchesSearchText(meta.category, q);

      return matchName || matchDesc || matchKeywords || matchDay || matchCategory;
    });
  }, [specialties, searchQuery, selectedDayFilter]);

  const handleToggleOpen = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  };

  const handleSelect = (spec: Specialty) => {
    onSelectSpecialty(spec);
    // Smoothly collapse once selected
    setIsOpen(false);
  };

  const selectedMeta = selectedSpecialty ? getSpecialtyMeta(selectedSpecialty.name) : null;
  const SelectedIcon = selectedSpecialty ? getSpecialtyIconComponent(selectedSpecialty.name) : Stethoscope;

  return (
    <div className="w-full space-y-3">
      {/* 1. Header Bar / Collapsible Trigger Button */}
      <div 
        onClick={handleToggleOpen}
        className={`w-full cursor-pointer transition-all rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-xs select-none ${
          isOpen
            ? 'bg-sky-50/80 border-sky-400 ring-2 ring-sky-100'
            : selectedSpecialty
            ? 'bg-white border-sky-500 hover:border-sky-600 hover:shadow-md'
            : 'bg-white border-slate-300 hover:border-sky-400 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            selectedSpecialty 
              ? 'bg-sky-700 text-white shadow-xs' 
              : 'bg-slate-100 text-slate-600'
          }`}>
            <SelectedIcon className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {selectedSpecialty ? 'Especialidad seleccionada' : 'Especialidad médica'}
              </span>
              {selectedMeta && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${selectedMeta.badgeBg} ${selectedMeta.badgeText} ${selectedMeta.badgeBorder}`}>
                  {selectedMeta.dayTag}
                </span>
              )}
            </div>

            <p className="text-sm sm:text-base font-extrabold text-slate-900 truncate mt-0.5">
              {selectedSpecialty ? selectedSpecialty.name : 'Tocar aquí para desplegar o buscar especialidad...'}
            </p>

            {selectedMeta && !isOpen && (
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {selectedMeta.scheduleText}
              </p>
            )}
          </div>
        </div>

        {/* Collapsible Action Pill with Arrow */}
        <div className="flex items-center gap-1.5 shrink-0 pl-2">
          <span className="text-xs font-bold text-sky-700 hidden sm:inline">
            {isOpen ? 'Ocultar lista' : selectedSpecialty ? 'Cambiar' : 'Desplegar'}
          </span>
          <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform duration-200 ${
            isOpen ? 'bg-sky-200 text-sky-800' : 'bg-slate-100 text-slate-600 group-hover:bg-sky-100 group-hover:text-sky-700'
          }`}>
            {isOpen ? (
              <ChevronUp className="w-5 h-5" />
            ) : (
              <ChevronDown className="w-5 h-5" />
            )}
          </div>
        </div>
      </div>

      {/* 2. Expanded Collapsible Panel with Direct Search & Quick Filters */}
      {isOpen && (
        <div className="bg-white rounded-2xl border border-sky-200 p-3 sm:p-4 shadow-lg space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          
          {/* Real-time Search Input with Icon and Clear button */}
          <div className="relative">
            <Search className="w-4 h-4 text-sky-600 absolute left-3.5 top-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar especialidad (ej: Pediatría, Clínica, Rayos, Oftalmo)..."
              className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-transparent transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Day Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {dayFilters.map(chip => {
              const isSelected = selectedDayFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedDayFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Count and Help Hint */}
          <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
            <span>
              {searchQuery.trim() ? (
                <>
                  Búsqueda en todo el hospital: <strong className="text-slate-800">{filteredSpecialties.length}</strong> {filteredSpecialties.length === 1 ? 'coincidencia' : 'coincidencias'} para &ldquo;{searchQuery}&rdquo;
                </>
              ) : (
                <>
                  Mostrando <strong className="text-slate-800">{filteredSpecialties.length}</strong> especialidades
                  {selectedDayFilter !== 'all' && ` (${dayFilters.find(f => f.id === selectedDayFilter)?.label})`}
                </>
              )}
            </span>
            {(searchQuery.trim() || selectedDayFilter !== 'all') && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setSelectedDayFilter('all'); }}
                className="text-sky-700 hover:underline font-semibold"
              >
                Restablecer filtros
              </button>
            )}
          </div>

          {/* Collapsible Scrollable List of Specialties */}
          <div className={`space-y-1.5 overflow-y-auto pr-1 ${variant === 'mobile' ? 'max-h-72' : 'max-h-96'}`}>
            {filteredSpecialties.length === 0 ? (
              <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <Search className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">No se encontraron especialidades</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Probá buscando con otro término o seleccionando &ldquo;Todas&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setSelectedDayFilter('all'); }}
                  className="mt-3 px-3 py-1 bg-sky-700 text-white text-xs font-bold rounded-lg shadow-xs hover:bg-sky-800"
                >
                  Ver todas las 34 especialidades
                </button>
              </div>
            ) : (
              filteredSpecialties.map(spec => {
                const isSelected = selectedSpecialty?.id === spec.id;
                const meta = getSpecialtyMeta(spec.name);
                const IconComp = getSpecialtyIconComponent(spec.name);

                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => handleSelect(spec)}
                    className={`w-full p-2.5 sm:p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                        : 'bg-white border-slate-200 hover:border-sky-400 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected 
                          ? 'bg-sky-700 text-white' 
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        <IconComp className="w-4 h-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {spec.name}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}>
                            {meta.dayTag}
                          </span>
                          {meta.popular && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                              Frecuente
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {meta.scheduleText}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1">
                      {isSelected ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-3" />
                        </div>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-700" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Quick Collapse Arrow Bar at bottom of dropdown */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              Hospital Municipal Eva Perón · Calle Uriburu 650
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 py-1 px-2.5 rounded-lg hover:bg-slate-100 transition"
            >
              <span>Cerrar lista</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
