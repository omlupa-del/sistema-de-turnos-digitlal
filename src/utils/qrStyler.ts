import QRCode from 'qrcode';

export type QrHospitalTheme = 'hospital_navy' | 'health_emerald' | 'hospital_bicolor' | 'hospital_night';
export type QrModuleStyle = 'rounded' | 'dots' | 'classic';
export type QrCenterBadge = 'hospital_cross' | 'stethoscope' | 'none';

export interface QrStyleOptions {
  theme?: QrHospitalTheme;
  moduleStyle?: QrModuleStyle;
  centerBadge?: QrCenterBadge;
  width?: number; // Canvas size in pixels (e.g. 600)
  includeFrame?: boolean; // Institutional outer poster frame with "ESCANEAR AQUÍ"
  frameLabel?: string;
  subLabel?: string;
}

export interface QrThemeColors {
  name: string;
  description: string;
  darkModule: string;
  lightBackground: string;
  eyeOuter: string;
  eyeInner: string;
  badgeBg: string;
  badgeBorder: string;
  accent: string;
}

export const QR_THEMES: Record<QrHospitalTheme, QrThemeColors> = {
  hospital_navy: {
    name: 'Azul Sanitario Oficial (Hospital Eva Perón)',
    description: 'Azul institucional profundo con acentos cian y cruz médica',
    darkModule: '#0C4A6E', // Sky 900
    lightBackground: '#FFFFFF',
    eyeOuter: '#075985', // Sky 800
    eyeInner: '#0284C7', // Sky 600
    badgeBg: '#FFFFFF',
    badgeBorder: '#0284C7',
    accent: '#0284C7'
  },
  health_emerald: {
    name: 'Verde Asistencial / Salud Pública',
    description: 'Verde quirúrgico y esmeralda de atención comunitaria',
    darkModule: '#064E3B', // Emerald 900
    lightBackground: '#FFFFFF',
    eyeOuter: '#065F46', // Emerald 800
    eyeInner: '#059669', // Emerald 600
    badgeBg: '#FFFFFF',
    badgeBorder: '#10B981',
    accent: '#10B981'
  },
  hospital_bicolor: {
    name: 'Bicolor Institucional (Punta Alta)',
    description: 'Módulos en azul marino con esquinas turquesa y sol municipal',
    darkModule: '#0A2540',
    lightBackground: '#FFFFFF',
    eyeOuter: '#004B87',
    eyeInner: '#0D9488', // Teal
    badgeBg: '#FFFFFF',
    badgeBorder: '#004B87',
    accent: '#0D9488'
  },
  hospital_night: {
    name: 'Alto Contraste / Pantallas Digitales',
    description: 'Pizarra oscura profunda con marcadores celestes de alta luminosidad',
    darkModule: '#0F172A', // Slate 900
    lightBackground: '#FFFFFF',
    eyeOuter: '#0F172A',
    eyeInner: '#2563EB', // Blue 600
    badgeBg: '#FFFFFF',
    badgeBorder: '#2563EB',
    accent: '#38BDF8'
  }
};

/**
 * Generates an ultra-professional, branded Hospital Eva Perón QR code as a PNG data URL.
 * Uses high error correction ('H') so the centered hospital insignia is 100% scan-safe.
 */
export async function generateStyledHospitalQr(
  text: string,
  options: QrStyleOptions = {}
): Promise<string> {
  const {
    theme = 'hospital_navy',
    moduleStyle = 'rounded',
    centerBadge = 'hospital_cross',
    width = 640,
    includeFrame = false,
    frameLabel = 'HOSPITAL MUNICIPAL DR. EVA PERÓN',
    subLabel = 'ESCANEAR CON LA CÁMARA DEL CELULAR'
  } = options;

  const colors = QR_THEMES[theme] || QR_THEMES.hospital_navy;

  // 1. Create QR matrix with High error correction (30% recovery tolerance)
  const qr = QRCode.create(text, {
    errorCorrectionLevel: 'H'
  });

  const matrixSize = qr.modules.size;
  const marginModules = 3;
  const totalGridSize = matrixSize + marginModules * 2;

  // Setup canvas
  const canvas = document.createElement('canvas');
  const qrAreaSize = width;
  const topFrameHeight = includeFrame ? 70 : 0;
  const bottomFrameHeight = includeFrame ? 64 : 0;
  
  canvas.width = qrAreaSize;
  canvas.height = qrAreaSize + topFrameHeight + bottomFrameHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el contexto 2D para renderizar el código QR.');
  }

  // Draw background
  ctx.fillStyle = colors.lightBackground;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // If frame requested, draw institutional banner header and footer
  if (includeFrame) {
    // Top banner
    const topGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    topGrad.addColorStop(0, colors.darkModule);
    topGrad.addColorStop(1, colors.eyeOuter);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, canvas.width, topFrameHeight);

    // Hospital title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frameLabel, canvas.width / 2, 28);

    ctx.font = '600 12px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('Punta Alta · Partido de Coronel Rosales', canvas.width / 2, 50);

    // Bottom banner
    ctx.fillStyle = colors.darkModule;
    ctx.fillRect(0, canvas.height - bottomFrameHeight, canvas.width, bottomFrameHeight);

    // Call to action pill
    const pillW = canvas.width - 40;
    const pillH = 38;
    const pillX = 20;
    const pillY = canvas.height - bottomFrameHeight + 13;
    
    ctx.fillStyle = colors.accent;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`📱 ${subLabel}`, canvas.width / 2, pillY + pillH / 2);
  }

  // Calculate coordinates for QR matrix inside the canvas
  const qrOffsetY = topFrameHeight;
  const cellSize = qrAreaSize / totalGridSize;
  const qrStartX = marginModules * cellSize;
  const qrStartY = qrOffsetY + marginModules * cellSize;

  // Determine center badge zone (to avoid drawing conflicting modules under the logo)
  const centerCoord = Math.floor(matrixSize / 2);
  const badgeRadiusInModules = centerBadge !== 'none' ? Math.floor(matrixSize * 0.17) : 0;

  // Helper to determine if a cell is inside the 3 finder pattern eyes
  const isEyeZone = (r: number, c: number): boolean => {
    // Top-Left eye
    if (r < 7 && c < 7) return true;
    // Top-Right eye
    if (r < 7 && c >= matrixSize - 7) return true;
    // Bottom-Left eye
    if (r >= matrixSize - 7 && c < 7) return true;
    return false;
  };

  // Helper to determine if a cell is under the center badge
  const isCenterBadgeZone = (r: number, c: number): boolean => {
    if (centerBadge === 'none') return false;
    const dist = Math.sqrt(Math.pow(r - centerCoord, 2) + Math.pow(c - centerCoord, 2));
    return dist <= badgeRadiusInModules + 0.6;
  };

  // 2. Draw Data Modules (excluding the 3 finder eyes and center logo)
  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      if (isEyeZone(r, c)) continue;
      if (isCenterBadgeZone(r, c)) continue;

      const isDark = qr.modules.get(r, c);
      if (isDark) {
        const x = qrStartX + c * cellSize;
        const y = qrStartY + r * cellSize;

        ctx.fillStyle = colors.darkModule;

        if (moduleStyle === 'dots') {
          ctx.beginPath();
          ctx.arc(x + cellSize / 2, y + cellSize / 2, cellSize * 0.44, 0, Math.PI * 2);
          ctx.fill();
        } else if (moduleStyle === 'rounded') {
          const cornerRadius = cellSize * 0.35;
          drawRoundedRect(ctx, x + cellSize * 0.06, y + cellSize * 0.06, cellSize * 0.88, cellSize * 0.88, cornerRadius);
          ctx.fill();
        } else {
          // Classic crisp square
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
    }
  }

  // 3. Draw Stylized Hospital Finder Pattern Eyes (Top-Left, Top-Right, Bottom-Left)
  const drawEye = (startRow: number, startCol: number) => {
    const eyeX = qrStartX + startCol * cellSize;
    const eyeY = qrStartY + startRow * cellSize;
    const eyeSize = 7 * cellSize;

    // Outer Eye Ring (7x7 modules)
    ctx.fillStyle = colors.eyeOuter;
    drawRoundedRect(ctx, eyeX, eyeY, eyeSize, eyeSize, eyeSize * 0.24);
    ctx.fill();

    // Inner Cutout (5x5 modules)
    ctx.fillStyle = colors.lightBackground;
    drawRoundedRect(
      ctx,
      eyeX + cellSize,
      eyeY + cellSize,
      eyeSize - cellSize * 2,
      eyeSize - cellSize * 2,
      eyeSize * 0.16
    );
    ctx.fill();

    // Central Pupil (3x3 modules)
    ctx.fillStyle = colors.eyeInner;
    drawRoundedRect(
      ctx,
      eyeX + cellSize * 2,
      eyeY + cellSize * 2,
      eyeSize - cellSize * 4,
      eyeSize - cellSize * 4,
      eyeSize * 0.14
    );
    ctx.fill();

    // Subtle highlight on eye dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(eyeX + eyeSize / 2 - cellSize * 0.3, eyeY + eyeSize / 2 - cellSize * 0.3, cellSize * 0.4, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(0, 0); // Top-Left
  drawEye(0, matrixSize - 7); // Top-Right
  drawEye(matrixSize - 7, 0); // Bottom-Left

  // 4. Draw Center Hospital Insignia Badge
  if (centerBadge !== 'none') {
    const centerX = qrStartX + centerCoord * cellSize + cellSize / 2;
    const centerY = qrStartY + centerCoord * cellSize + cellSize / 2;
    const badgePxRadius = (badgeRadiusInModules + 0.8) * cellSize;

    // Outer Drop Shadow Glow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;

    // Protective White Circle
    ctx.fillStyle = colors.badgeBg;
    ctx.beginPath();
    ctx.arc(centerX, centerY, badgePxRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Border Ring
    ctx.lineWidth = Math.max(3, cellSize * 0.4);
    ctx.strokeStyle = colors.badgeBorder;
    ctx.beginPath();
    ctx.arc(centerX, centerY, badgePxRadius - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();

    // Inner Insignia: Red/Teal Medical Cross or Stethoscope
    const innerRadius = badgePxRadius * 0.76;
    if (centerBadge === 'hospital_cross') {
      // Circle background inside cross
      const grad = ctx.createLinearGradient(centerX - innerRadius, centerY - innerRadius, centerX + innerRadius, centerY + innerRadius);
      grad.addColorStop(0, '#E11D48'); // Medical Ruby Red
      grad.addColorStop(1, '#BE123C');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Bold White Swiss Medical Cross
      ctx.fillStyle = '#FFFFFF';
      const crossW = innerRadius * 0.9;
      const crossThick = innerRadius * 0.34;
      const crossRadius = 3;

      // Horizontal Bar
      drawRoundedRect(ctx, centerX - crossW / 2, centerY - crossThick / 2, crossW, crossThick, crossRadius);
      ctx.fill();

      // Vertical Bar
      drawRoundedRect(ctx, centerX - crossThick / 2, centerY - crossW / 2, crossThick, crossW, crossRadius);
      ctx.fill();
    } else if (centerBadge === 'stethoscope') {
      // Emerald / Blue Hospital Seal
      const grad = ctx.createLinearGradient(centerX - innerRadius, centerY - innerRadius, centerX + innerRadius, centerY + innerRadius);
      grad.addColorStop(0, colors.darkModule);
      grad.addColorStop(1, colors.accent);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Hospital text initials "HEP"
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${Math.floor(innerRadius * 0.72)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HEP', centerX, centerY);
    }
  }

  return canvas.toDataURL('image/png', 1.0);
}

/** Utility to draw rounded rectangle in Canvas2D */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
