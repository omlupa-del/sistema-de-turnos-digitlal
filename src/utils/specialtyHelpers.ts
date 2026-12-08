import React from 'react';
import { 
  Stethoscope, Heart, Baby, Eye, Activity, Shield, 
  Sparkles, FileText, User, Microscope, Scissors, 
  Zap, Brain, Ear, Pill, Moon, HeartHandshake, Syringe
} from 'lucide-react';

export interface SpecialtyMeta {
  dayTag: 'Lunes' | 'Martes' | 'Miércoles' | 'Jueves' | 'Viernes' | 'Lun a Vie';
  scheduleText: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  popular: boolean;
  category: 'Clínica y Quirúrgica' | 'Pediatría y Salud Familiar' | 'Especialidades Médicas' | 'Diagnóstico e Imágenes';
}

export function getSpecialtyMeta(name: string): SpecialtyMeta {
  const n = (name || '').toLowerCase();

  // LUNES
  if (n.includes('cirugía general') || n.includes('cirugia general')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-blue-50',
      badgeText: 'text-blue-700',
      badgeBorder: 'border-blue-200',
      popular: false,
      category: 'Clínica y Quirúrgica'
    };
  }
  if (n.includes('mastol') || n.includes('mama')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-pink-50',
      badgeText: 'text-pink-700',
      badgeBorder: 'border-pink-200',
      popular: false,
      category: 'Clínica y Quirúrgica'
    };
  }
  if (n.includes('reumatolog')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes y Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-amber-50',
      badgeText: 'text-amber-800',
      badgeBorder: 'border-amber-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('clínica médica') || n.includes('clinica medica')) {
    return {
      dayTag: 'Lun a Vie',
      scheduleText: 'Lunes a Viernes de 7:30 a 12:00 hs',
      badgeBg: 'bg-emerald-50',
      badgeText: 'text-emerald-700',
      badgeBorder: 'border-emerald-200',
      popular: true,
      category: 'Clínica y Quirúrgica'
    };
  }
  if (n.includes('oftalmolog')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-sky-50',
      badgeText: 'text-sky-700',
      badgeBorder: 'border-sky-200',
      popular: true,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('gastroenterol')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-amber-50',
      badgeText: 'text-amber-700',
      badgeBorder: 'border-amber-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('diabetol')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-teal-50',
      badgeText: 'text-teal-700',
      badgeBorder: 'border-teal-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('otorrino')) {
    return {
      dayTag: 'Lunes',
      scheduleText: 'Lunes de 7:30 a 12:00 hs',
      badgeBg: 'bg-indigo-50',
      badgeText: 'text-indigo-700',
      badgeBorder: 'border-indigo-200',
      popular: true,
      category: 'Especialidades Médicas'
    };
  }

  // MARTES
  if (n.includes('endocrinolog')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-purple-50',
      badgeText: 'text-purple-700',
      badgeBorder: 'border-purple-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('asma') || n.includes('neumonologia infantil')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-cyan-50',
      badgeText: 'text-cyan-700',
      badgeBorder: 'border-cyan-200',
      popular: false,
      category: 'Pediatría y Salud Familiar'
    };
  }
  if (n.includes('pediatr')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-sky-50',
      badgeText: 'text-sky-700',
      badgeBorder: 'border-sky-200',
      popular: true,
      category: 'Pediatría y Salud Familiar'
    };
  }
  if (n.includes('psiquiatr')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-violet-50',
      badgeText: 'text-violet-700',
      badgeBorder: 'border-violet-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('oncol')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-rose-50',
      badgeText: 'text-rose-700',
      badgeBorder: 'border-rose-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('coloproctol')) {
    return {
      dayTag: 'Martes',
      scheduleText: 'Martes de 7:30 a 12:00 hs',
      badgeBg: 'bg-orange-50',
      badgeText: 'text-orange-700',
      badgeBorder: 'border-orange-200',
      popular: false,
      category: 'Clínica y Quirúrgica'
    };
  }

  // MIÉRCOLES
  if (n.includes('traumatolog')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-blue-50',
      badgeText: 'text-blue-700',
      badgeBorder: 'border-blue-200',
      popular: true,
      category: 'Clínica y Quirúrgica'
    };
  }
  if (n.includes('flebolog')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-teal-50',
      badgeText: 'text-teal-700',
      badgeBorder: 'border-teal-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('neurolog')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-indigo-50',
      badgeText: 'text-indigo-700',
      badgeBorder: 'border-indigo-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('otoemisiones') || n.includes('audiometr')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-pink-50',
      badgeText: 'text-pink-700',
      badgeBorder: 'border-pink-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('ecocardiograma')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-rose-50',
      badgeText: 'text-rose-700',
      badgeBorder: 'border-rose-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('ergometr')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-amber-50',
      badgeText: 'text-amber-800',
      badgeBorder: 'border-amber-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('cardiolog')) {
    return {
      dayTag: 'Miércoles',
      scheduleText: 'Miércoles de 7:30 a 12:00 hs',
      badgeBg: 'bg-red-50',
      badgeText: 'text-red-700',
      badgeBorder: 'border-red-200',
      popular: true,
      category: 'Especialidades Médicas'
    };
  }

  // JUEVES
  if (n.includes('psicolog')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-violet-50',
      badgeText: 'text-violet-700',
      badgeBorder: 'border-violet-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('nutrici')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-emerald-50',
      badgeText: 'text-emerald-700',
      badgeBorder: 'border-emerald-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('neumonolog')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-cyan-50',
      badgeText: 'text-cyan-700',
      badgeBorder: 'border-cyan-200',
      popular: false,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('dermatolog')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-pink-50',
      badgeText: 'text-pink-700',
      badgeBorder: 'border-pink-200',
      popular: true,
      category: 'Especialidades Médicas'
    };
  }
  if (n.includes('urolog')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-sky-50',
      badgeText: 'text-sky-700',
      badgeBorder: 'border-sky-200',
      popular: false,
      category: 'Clínica y Quirúrgica'
    };
  }
  if (n.includes('odontolog')) {
    return {
      dayTag: 'Jueves',
      scheduleText: 'Jueves de 7:30 a 12:00 hs',
      badgeBg: 'bg-teal-50',
      badgeText: 'text-teal-700',
      badgeBorder: 'border-teal-200',
      popular: true,
      category: 'Clínica y Quirúrgica'
    };
  }

  // VIERNES
  if (n.includes('ginecolog')) {
    return {
      dayTag: 'Viernes',
      scheduleText: 'Viernes de 7:30 a 12:00 hs',
      badgeBg: 'bg-rose-50',
      badgeText: 'text-rose-700',
      badgeBorder: 'border-rose-200',
      popular: true,
      category: 'Pediatría y Salud Familiar'
    };
  }
  if (n.includes('pap') || n.includes('papanicolau')) {
    return {
      dayTag: 'Viernes',
      scheduleText: 'Viernes de 7:30 a 12:00 hs',
      badgeBg: 'bg-pink-50',
      badgeText: 'text-pink-700',
      badgeBorder: 'border-pink-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('obstetric')) {
    return {
      dayTag: 'Viernes',
      scheduleText: 'Viernes de 7:30 a 12:00 hs',
      badgeBg: 'bg-purple-50',
      badgeText: 'text-purple-700',
      badgeBorder: 'border-purple-200',
      popular: false,
      category: 'Pediatría y Salud Familiar'
    };
  }

  // ESTUDIOS DE DIAGNÓSTICO
  if (n.includes('ecograf')) {
    return {
      dayTag: 'Lun a Vie',
      scheduleText: 'Lun a Vie de 7:30 a 12:00 hs',
      badgeBg: 'bg-purple-50',
      badgeText: 'text-purple-700',
      badgeBorder: 'border-purple-200',
      popular: true,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('mamograf')) {
    return {
      dayTag: 'Lun a Vie',
      scheduleText: 'Lun a Vie de 8:00 a 12:00 hs',
      badgeBg: 'bg-pink-50',
      badgeText: 'text-pink-700',
      badgeBorder: 'border-pink-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('radiol') || n.includes('rayos')) {
    return {
      dayTag: 'Lun a Vie',
      scheduleText: 'Lun a Vie de 8:00 a 20:00 hs',
      badgeBg: 'bg-slate-100',
      badgeText: 'text-slate-800',
      badgeBorder: 'border-slate-300',
      popular: true,
      category: 'Diagnóstico e Imágenes'
    };
  }
  if (n.includes('eeg') || n.includes('electroencefal')) {
    return {
      dayTag: 'Lun a Vie',
      scheduleText: 'Lun a Vie de 8:00 a 13:00 hs (Servicio Social)',
      badgeBg: 'bg-indigo-50',
      badgeText: 'text-indigo-700',
      badgeBorder: 'border-indigo-200',
      popular: false,
      category: 'Diagnóstico e Imágenes'
    };
  }

  return {
    dayTag: 'Lun a Vie',
    scheduleText: 'Atención programada hospitalaria',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    badgeBorder: 'border-slate-200',
    popular: false,
    category: 'Especialidades Médicas'
  };
}

export function getSpecialtyIconComponent(name: string): React.ComponentType<{ className?: string }> {
  const n = (name || '').toLowerCase();
  if (n.includes('clínica') || n.includes('clinica')) return Stethoscope;
  if (n.includes('pediatr') || n.includes('bebé') || n.includes('infantil')) return Baby;
  if (n.includes('cardio') || n.includes('ergometr') || n.includes('ecocardiograma')) return Heart;
  if (n.includes('dermatolog')) return Sparkles;
  if (n.includes('oftalmolog')) return Eye;
  if (n.includes('traumatolog')) return Activity;
  if (n.includes('otorrino') || n.includes('audio') || n.includes('otoemisiones')) return Ear;
  if (n.includes('cirug') || n.includes('mastol') || n.includes('coloproctol')) return Scissors;
  if (n.includes('neurolog') || n.includes('eeg') || n.includes('psiquiatr')) return Brain;
  if (n.includes('ginecolog') || n.includes('obstetric') || n.includes('pap')) return HeartHandshake;
  if (n.includes('ecograf') || n.includes('mamograf') || n.includes('radiol')) return Microscope;
  if (n.includes('diabetol') || n.includes('endocrinolog')) return Syringe;
  if (n.includes('psicolog')) return User;
  if (n.includes('nutrici')) return Pill;
  if (n.includes('odontolog')) return Sparkles;
  if (n.includes('urolog')) return Activity;
  return Stethoscope;
}

/**
 * Normalizes text for search by converting to lowercase,
 * stripping diacritics/accents (e.g. "urología" -> "urologia", "clínica" -> "clinica"),
 * and trimming excess whitespace.
 */
export function normalizeSearchText(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Checks if candidate text contains the search query, accent-insensitively.
 */
export function matchesSearchText(candidate: string | null | undefined, query: string): boolean {
  if (!query) return true;
  if (!candidate) return false;
  return normalizeSearchText(candidate).includes(normalizeSearchText(query));
}

/**
 * Returns rich search synonyms and common Argentine search terms for hospital specialties.
 * Ensures terms like "urologia", "urologo", "prostata", "rinon" match "Urología".
 */
export function getSpecialtyKeywords(name: string): string {
  const norm = normalizeSearchText(name);
  if (norm.includes('urolog')) {
    return 'urologia urologo vias urinarias orina rinon riñon prostata litiasis colico renal vejiga genital consultorio 7 fontana daniel';
  }
  if (norm.includes('clinica')) {
    return 'clinica medica clinico doctor medico adulto consulta general examen salud gonzalez perez';
  }
  if (norm.includes('pediatr')) {
    return 'pediatria pediatra ninos niños chicos bebes recien nacidos lactante control nino sano vacuna';
  }
  if (norm.includes('cardio') || norm.includes('ergometr') || norm.includes('ecocardio')) {
    return 'cardiologia cardiologo corazon presion tension arterial infarto ecocardiograma ergometria holter';
  }
  if (norm.includes('derma')) {
    return 'dermatologia dermatologo piel lunares manchas acne eczema erupcion alergia cutanea';
  }
  if (norm.includes('ginec') || norm.includes('pap')) {
    return 'ginecologia ginecologa mujer salud femenina reproductiva pap papanicolau colposcopia anticonceptivos';
  }
  if (norm.includes('obstetr')) {
    return 'obstetricia obstetra embarazo parto control prenatal gestacion cesarea ecografia obstetrica';
  }
  if (norm.includes('trauma')) {
    return 'traumatologia traumatologo traumatologia y ortopedia fractura huesos yeso esguince articulaciones rodilla columna golpe';
  }
  if (norm.includes('oftal')) {
    return 'oftalmologia oftalmologo ojos vista vision cataratas anteojos fondo de ojo miopia';
  }
  if (norm.includes('otorrino')) {
    return 'otorrinolaringologia otorrino oido nariz garganta cuerdas vocales ronquidos sinusitis audicion';
  }
  if (norm.includes('odontol')) {
    return 'odontologia dentista dientes muelas caries limpieza extraccion bucal';
  }
  if (norm.includes('nutric')) {
    return 'nutricion nutricionista dieta sobrepeso alimentacion plan alimentario descenso peso';
  }
  if (norm.includes('neumon') || norm.includes('asma')) {
    return 'neumonologia neumonologo pulmon asma espirometria epoc tos bronquios respiratorio';
  }
  if (norm.includes('neurol')) {
    return 'neurologia neurologo cerebro dolor de cabeza cefalea epilepsia acv memoria';
  }
  if (norm.includes('endocrin')) {
    return 'endocrinologia endocrinologo tiroides hormonas metabolismo hipofisis suprarrenal';
  }
  if (norm.includes('diabet')) {
    return 'diabetologia diabetologo diabetes glucemia insulina azucar control diabetologico';
  }
  if (norm.includes('reumat')) {
    return 'reumatologia reumatologo artritis artrosis dolor articular articulaciones reuma gota lupus';
  }
  if (norm.includes('oncol')) {
    return 'oncologia oncologo tumor cancer quimioterapia biopsia seguimiento oncomastologico';
  }
  if (norm.includes('coloproc')) {
    return 'coloproctologia coloproctologo proctologo colon ano hemorroides recto intestino cirugia';
  }
  if (norm.includes('flebolog')) {
    return 'flebologia flebologo varices venas piernas hinchazon circulacion pesadez';
  }
  if (norm.includes('mastol')) {
    return 'cirugia mastologica mastologia mama mamas nodulo senos control mamario';
  }
  if (norm.includes('cirug')) {
    return 'cirugia general cirujano operacion vesicula hernia apendice quirofano';
  }
  if (norm.includes('psicol')) {
    return 'psicologia psicologo psicologia tramites salud mental apto informe pericial';
  }
  if (norm.includes('psiquiat')) {
    return 'psiquiatria psiquiatra medicacion psicofarmaco depresion ansiedad angustia';
  }
  if (norm.includes('ecograf')) {
    return 'ecografias ecografia ecografo ultrasonido abdominal renal partes blandas tiroides';
  }
  if (norm.includes('mamograf')) {
    return 'mamografias mamografia mamas senos digital preventiva mamografo';
  }
  if (norm.includes('radiol')) {
    return 'radiologia radiografias rayos x rx placas huesos pulmon torax consultorio';
  }
  if (norm.includes('eeg')) {
    return 'eeg electroencefalograma servicio social actividad cerebral ondas cerebrales';
  }
  if (norm.includes('otoemis')) {
    return 'otoemisiones audiometrias oido bebe recien nacido audicion tamizaje auditivo';
  }
  return '';
}
