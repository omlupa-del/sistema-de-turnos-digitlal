/**
 * Utility for parsing Argentine DNI (Documento Nacional de Identidad) barcodes & QR codes.
 * 
 * Argentine DNI cards (Tarjeta) use PDF417 2D barcodes on the back containing fields:
 * Trámite | Apellido | Nombre | Sexo | DNI | Ejemplar | FechaNacimiento | FechaEmisión
 * 
 * Example raw strings:
 * "00123456789@GONZALEZ@JUAN CARLOS@M@33987654@A@15/05/1988@22/10/2015@204"
 * "PEREZ@MARIA ELENA@F@28123456@B@12/04/1982"
 * "https://mi.argentina.gob.ar/...?dni=33987654&apellido=GONZALEZ&nombre=JUAN"
 */

export interface ParsedDniData {
  raw: string;
  dni: string;
  lastName: string;
  firstName: string;
  gender?: 'M' | 'F' | 'X' | string;
  birthDate?: string;
  tramiteNumber?: string;
  copyVersion?: string;
  issueDate?: string;
}

/** Converts "JUAN CARLOS" or "de la torre" into proper title case: "Juan Carlos", "De La Torre" */
export function toTitleCase(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map(word => {
      // Keep minor prepositions lowercase if not first word
      const lower = word.toLowerCase();
      if (['de', 'del', 'la', 'las', 'los', 'y'].includes(lower)) {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/** Formats a DNI string into standard Argentine dot notation: 33987654 -> 33.987.654 */
export function formatDniDisplay(dni: string): string {
  const clean = dni.replace(/\D/g, '');
  if (clean.length < 6) return clean;
  if (clean.length === 7) {
    return `${clean.slice(0, 1)}.${clean.slice(1, 4)}.${clean.slice(4)}`;
  }
  if (clean.length === 8) {
    return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5)}`;
  }
  return clean;
}

/**
 * Parses raw text obtained from scanning an Argentine DNI (PDF417, QR or Barcode).
 */
export function parseArgentineDni(rawText: string): ParsedDniData | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const raw = rawText.trim();

  // 1. Check for URL format (e.g. Mi Argentina QR codes)
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const url = new URL(raw);
      const dniParam = url.searchParams.get('dni') || url.searchParams.get('doc');
      const apellidoParam = url.searchParams.get('apellido') || url.searchParams.get('last_name');
      const nombreParam = url.searchParams.get('nombre') || url.searchParams.get('first_name');
      if (dniParam) {
        return {
          raw,
          dni: dniParam.replace(/\D/g, ''),
          lastName: apellidoParam ? toTitleCase(apellidoParam) : '',
          firstName: nombreParam ? toTitleCase(nombreParam) : ''
        };
      }
    } catch {
      // continue to next format
    }
  }

  // 2. Check for JSON format
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const data = JSON.parse(raw);
      const dni = String(data.dni || data.documento || data.doc || '').replace(/\D/g, '');
      if (dni.length >= 6) {
        return {
          raw,
          dni,
          lastName: toTitleCase(data.apellido || data.lastName || data.last_name || ''),
          firstName: toTitleCase(data.nombre || data.firstName || data.first_name || ''),
          gender: data.sexo || data.gender,
          birthDate: data.nacimiento || data.birthDate
        };
      }
    } catch {
      // continue
    }
  }

  // 3. Standard Argentine DNI format separated by "@" or quotes
  // Clean enclosing quotes e.g. "00123456789"@"PEREZ"@"JUAN"...
  let parts: string[] = [];
  if (raw.includes('@')) {
    parts = raw.split('@').map(p => p.replace(/["']/g, '').trim());
  } else if (raw.includes('|')) {
    parts = raw.split('|').map(p => p.replace(/["']/g, '').trim());
  } else if (raw.includes(';') && raw.split(';').length >= 4) {
    parts = raw.split(';').map(p => p.replace(/["']/g, '').trim());
  }

  if (parts.length >= 4) {
    // Format A (Standard):
    // [0]: Trámite (11 digits e.g. 00123456789)
    // [1]: Apellido (e.g. GONZALEZ)
    // [2]: Nombre (e.g. JUAN CARLOS)
    // [3]: Sexo (e.g. M / F / X)
    // [4]: DNI (e.g. 33987654)
    // [5]: Ejemplar (e.g. A, B, C)
    // [6]: Fecha de Nacimiento (e.g. 15/05/1988)
    // [7]: Fecha de Emisión (e.g. 22/10/2015)
    
    // Find which index contains a 7 or 8-digit numeric DNI
    let dniIdx = -1;
    // Check index 4 first (standard)
    if (parts[4] && /^\d{6,9}$/.test(parts[4])) {
      dniIdx = 4;
    } else {
      // Search all parts for 7 or 8 digits
      dniIdx = parts.findIndex((p, idx) => idx !== 0 && /^\d{7,8}$/.test(p));
    }

    if (dniIdx !== -1) {
      const dni = parts[dniIdx];
      let lastName = '';
      let firstName = '';
      let gender = '';
      let birthDate = '';
      let tramite = '';
      let copy = '';
      let issue = '';

      if (dniIdx === 4) {
        tramite = parts[0];
        lastName = toTitleCase(parts[1]);
        firstName = toTitleCase(parts[2]);
        gender = parts[3];
        copy = parts[5] || '';
        birthDate = parts[6] || '';
        issue = parts[7] || '';
      } else if (dniIdx === 3) {
        // Variant without tramite at the beginning
        lastName = toTitleCase(parts[0]);
        firstName = toTitleCase(parts[1]);
        gender = parts[2];
        birthDate = parts[4] || '';
      } else {
        // Fallback: look for text parts
        const textParts = parts.filter(p => /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(p) && p.length > 1);
        if (textParts.length >= 2) {
          lastName = toTitleCase(textParts[0]);
          firstName = toTitleCase(textParts[1]);
        }
      }

      return {
        raw,
        dni,
        lastName,
        firstName,
        gender,
        birthDate,
        tramiteNumber: tramite,
        copyVersion: copy,
        issueDate: issue
      };
    }
  }

  // 4. Fallback: Check if string contains 7 or 8 numeric digits that match a DNI
  const dniMatch = raw.match(/\b\d{7,8}\b/);
  if (dniMatch) {
    return {
      raw,
      dni: dniMatch[0],
      lastName: '',
      firstName: ''
    };
  }

  return null;
}

/** Pre-defined Argentine DNI demonstration cards for testing */
export interface DemoDniCard {
  label: string;
  dni: string;
  lastName: string;
  firstName: string;
  gender: string;
  birthDate: string;
  insuranceName: string;
  phone: string;
  rawQr: string;
}

export const DEMO_DNI_CARDS: DemoDniCard[] = [
  {
    label: 'Juan Carlos González (Paciente PAMI)',
    dni: '33987654',
    lastName: 'González',
    firstName: 'Juan Carlos',
    gender: 'M',
    birthDate: '15/05/1988',
    insuranceName: 'PAMI',
    phone: '2932 458921',
    rawQr: '00541289412@GONZALEZ@JUAN CARLOS@M@33987654@A@15/05/1988@10/11/2018@204'
  },
  {
    label: 'María Elena Rodríguez (Afiliada IOMA)',
    dni: '28123456',
    lastName: 'Rodríguez',
    firstName: 'María Elena',
    gender: 'F',
    birthDate: '22/08/1980',
    insuranceName: 'IOMA',
    phone: '2932 481234',
    rawQr: '00891234567@RODRIGUEZ@MARIA ELENA@F@28123456@B@22/08/1980@05/03/2019@204'
  },
  {
    label: 'Carlos Alberto Fernández (Hospital Público)',
    dni: '24567890',
    lastName: 'Fernández',
    firstName: 'Carlos Alberto',
    gender: 'M',
    birthDate: '03/11/1975',
    insuranceName: 'Hospital Público (Sin cobertura)',
    phone: '2932 419876',
    rawQr: '00321456987@FERNANDEZ@CARLOS ALBERTO@M@24567890@A@03/11/1975@14/09/2016@204'
  }
];
