import { jsPDF } from 'jspdf';
import {
  buildSlotsForLayout,
  getSlotDisplayBadge,
  getSlotDisplayCaption,
  resolveCompositeLayout,
} from '../constants/compositeLayouts';

export const EDITOR_FRAME_WIDTH = 280;

export const AGENCY_CONTACT = {
  brand: 'ÉVORA MODELS',
  instagram: '@evora_models',
  phone: '(81) 98679-3183',
  email: 'contato@evoramodels.com',
  formattedLine: '(81) 98679-3183  •  contato@evoramodels.com  •  @evora_models',
};

const PRIORITY_SPEC_ORDER = [
  'height',
  'bust',
  'waist',
  'hips',
  'weight',
  'dress',
  'shoes',
  'eyes',
  'hair',
  'languages',
  'category',
];

export function buildBackMeasurementColumns(selectedSpecs = []) {
  const valid = (selectedSpecs || []).filter(
    (item) => item && item.label && item.value
  );

  const ordered = [...valid].sort((a, b) => {
    const idxA = PRIORITY_SPEC_ORDER.indexOf(String(a.id || '').toLowerCase());
    const idxB = PRIORITY_SPEC_ORDER.indexOf(String(b.id || '').toLowerCase());
    const scoreA = idxA === -1 ? 99 : idxA;
    const scoreB = idxB === -1 ? 99 : idxB;
    return scoreA - scoreB;
  });

  const mid = Math.ceil(ordered.length / 2);
  return {
    left: ordered.slice(0, mid),
    right: ordered.slice(mid),
    ordered,
  };
}

export function sanitizeFileName(name = 'Talent') {
  return (
    String(name || 'Talent')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Talent'
  );
}

function loadSingleImage(url, useAnonymousCors = true) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (
      useAnonymousCors &&
      !url.startsWith('blob:') &&
      !url.startsWith('data:')
    ) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

export async function loadImageForCanvas(url) {
  if (!url || typeof url !== 'string') return null;

  try {
    return await loadSingleImage(url, true);
  } catch {
    if (url.startsWith('blob:') || url.startsWith('data:')) {
      return null;
    }
    try {
      const separator = url.includes('?') ? '&' : '?';
      return await loadSingleImage(`${url}${separator}cors=1`, true);
    } catch {
      return null;
    }
  }
}

let cachedEvoraLogoPromise = null;

export async function loadEvoraLogoImage() {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  if (cachedEvoraLogoPromise) return cachedEvoraLogoPromise;

  cachedEvoraLogoPromise = (async () => {
    try {
      const res = await fetch('/evora_models.svg', { cache: 'force-cache' });
      if (res.ok) {
        const svgText = await res.text();
        const blob = new Blob([svgText], {
          type: 'image/svg+xml;charset=utf-8',
        });
        const objectUrl = URL.createObjectURL(blob);
        const img = await loadSingleImage(objectUrl, false);
        return img;
      }
    } catch {
      // fallback below
    }

    try {
      return await loadSingleImage('/evora_models.svg', false);
    } catch {
      cachedEvoraLogoPromise = null;
      return null;
    }
  })();

  return cachedEvoraLogoPromise;
}

function drawRoundedRectPath(ctx, x, y, width, height, radius) {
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

function drawSpacedText(ctx, text, centerX, y, letterSpacingPx) {
  const chars = String(text || '').split('');
  if (chars.length === 0) return;

  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) +
    letterSpacingPx * Math.max(0, chars.length - 1);

  let cursorX = centerX - totalWidth / 2;
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, cursorX, y);
    cursorX += widths[idx] + letterSpacingPx;
  });
}

function fitTextToMaxWidth(ctx, text, maxWidth) {
  const raw = String(text || '');
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let trimmed = raw;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function drawBrandHeader(
  ctx,
  logoImg,
  width,
  centerY,
  { logoH = 104, fallbackBrand = 'ÉVORA MODELS' } = {}
) {
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const aspect = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawH = logoH;
    const drawW = drawH * aspect;
    ctx.drawImage(
      logoImg,
      (width - drawW) / 2,
      centerY - drawH / 2,
      drawW,
      drawH
    );
    return;
  }

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#111111';
  ctx.font =
    '600 38px "Cormorant Garamond", Georgia, "Times New Roman", serif';
  drawSpacedText(ctx, fallbackBrand, width / 2, centerY, 9);
  ctx.restore();
}

function drawSlotOnCanvas(
  ctx,
  slot,
  rect,
  loadedImg,
  brandTitle = 'ÉVORA',
  options = {}
) {
  const {
    x,
    y,
    w,
    h,
    radius = 10,
    borderColor = '#E4E4E7',
    borderWidth = 1.5,
    language = 'en',
  } = { ...rect, ...options };

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = '#F4F4F5';
  ctx.fill();
  ctx.clip();

  if (loadedImg && loadedImg.naturalWidth > 0 && loadedImg.naturalHeight > 0) {
    const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
    const boxAspect = w / h;

    let drawW;
    let drawH;
    if (imgAspect > boxAspect) {
      drawH = h;
      drawW = h * imgAspect;
    } else {
      drawW = w;
      drawH = w / imgAspect;
    }

    const baseEditorW = slot?.editorWidth || EDITOR_FRAME_WIDTH;
    const ratio = w / baseEditorW;
    const tx = (slot?.offsetX || 0) * ratio;
    const ty = (slot?.offsetY || 0) * ratio;
    const sx = (slot?.zoom || 1) * (slot?.flipX ? -1 : 1);
    const sy = (slot?.zoom || 1) * (slot?.flipY ? -1 : 1);
    const rad = ((slot?.rotation || 0) * Math.PI) / 180;

    ctx.save();
    ctx.translate(x + w / 2 + tx, y + h / 2 + ty);
    ctx.scale(sx, sy);
    ctx.rotate(rad);
    ctx.drawImage(loadedImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#F4F4F5';
    ctx.fillRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    const titleSize = Math.max(16, Math.round(Math.min(w, h) * 0.06));
    ctx.font = `600 ${titleSize}px "Cormorant Garamond", Georgia, "Times New Roman", serif`;
    ctx.fillText(brandTitle.toUpperCase(), x + w / 2, y + h / 2 - 12);

    ctx.fillStyle = '#71717A';
    const subSize = Math.max(11, Math.round(Math.min(w, h) * 0.032));
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillText(
      String(getSlotDisplayBadge(slot, language)).toUpperCase(),
      x + w / 2,
      y + h / 2 + 18
    );
  }

  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  ctx.stroke();
  ctx.restore();
}

function drawFrontPage(
  ctx,
  {
    offsetX = 0,
    width = 1200,
    height = 1680,
    layout,
    slot,
    loadedImg,
    logoImg = null,
    talentName = 'Talent',
    officeName = 'ÉVORA',
    officeSubtitle = 'MODELS',
    showAgencyContact = true,
    language = 'en',
  }
) {
  ctx.save();
  ctx.translate(offsetX, 0);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Borda interna sutil
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  const agencyTitle = `${String(officeName || 'ÉVORA').toUpperCase()} ${String(
    officeSubtitle || 'MODELS'
  ).toUpperCase()}`.trim();

  // Logo SVG centralizado no topo (480x240 box -> ~384x134 marca visível = 32% da largura)
  drawBrandHeader(ctx, logoImg, width, 146, {
    logoH: 240,
    fallbackBrand: agencyTitle,
  });

  if (layout.id === 'high_fashion_minimal') {
    const photoW = 980;
    const photoH = 1140;
    const photoX = (width - photoW) / 2;
    const photoY = 236;

    drawSlotOnCanvas(
      ctx,
      slot,
      { x: photoX, y: photoY, w: photoW, h: photoH, radius: 4 },
      loadedImg,
      officeName,
      { language }
    );

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    ctx.font =
      '500 44px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    drawSpacedText(
      ctx,
      String(talentName || '').toUpperCase(),
      width / 2,
      1466,
      8
    );

    if (showAgencyContact) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#52525B';
      ctx.font =
        '500 21px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(AGENCY_CONTACT.formattedLine, width / 2, 1538);
    }

    ctx.restore();
    return;
  }

  if (layout.id === 'editorial_asymmetric') {
    const photoW = 860;
    const photoH = 1080;
    const photoX = (width - photoW) / 2;
    const photoY = 236;

    drawSlotOnCanvas(
      ctx,
      slot,
      { x: photoX, y: photoY, w: photoW, h: photoH, radius: 6 },
      loadedImg,
      officeName,
      { language }
    );

    // Tipografia alinhada à esquerda
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    ctx.font =
      '600 56px "Cormorant Garamond", Georgia, "Times New Roman", serif';
    const fittedName = fitTextToMaxWidth(ctx, talentName, photoW - 20);
    ctx.fillText(fittedName, photoX, 1400);

    if (showAgencyContact) {
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(photoX, 1448);
      ctx.lineTo(photoX + photoW, 1448);
      ctx.stroke();

      ctx.fillStyle = '#52525B';
      ctx.font =
        '500 22px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(AGENCY_CONTACT.formattedLine, photoX, 1498);
    }

    ctx.restore();
    return;
  }

  if (layout.id === 'commercial_grid') {
    const photoW = 840;
    const photoH = 1050;
    const photoX = (width - photoW) / 2;
    const photoY = 236;

    drawSlotOnCanvas(
      ctx,
      slot,
      { x: photoX, y: photoY, w: photoW, h: photoH, radius: 14 },
      loadedImg,
      officeName,
      { language }
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111111';
    ctx.font =
      '700 46px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const fittedName = fitTextToMaxWidth(ctx, talentName, width - 160);
    ctx.fillText(fittedName, width / 2, 1368);

    if (showAgencyContact) {
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 90, 1414);
      ctx.lineTo(width / 2 + 90, 1414);
      ctx.stroke();

      ctx.fillStyle = '#52525B';
      ctx.font =
        '500 23px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(AGENCY_CONTACT.phone, width / 2, 1460);
      ctx.fillText(
        `${AGENCY_CONTACT.email}  •  ${AGENCY_CONTACT.instagram}`,
        width / 2,
        1502
      );
    }

    ctx.restore();
    return;
  }

  if (layout.id === 'digitals_polaroid') {
    // Moldura polaroid sutil
    const matW = 820;
    const matH = 1068;
    const matX = (width - matW) / 2;
    const matY = 234;

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#D4D4D8';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, matX, matY, matW, matH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const photoW = 760;
    const photoH = 948;
    const photoX = matX + 30;
    const photoY = matY + 30;

    drawSlotOnCanvas(
      ctx,
      slot,
      { x: photoX, y: photoY, w: photoW, h: photoH, radius: 4 },
      loadedImg,
      officeName,
      { language }
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#71717A';
    ctx.font =
      '600 18px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    drawSpacedText(
      ctx,
      language === 'pt' ? 'DIGITAIS' : 'DIGITALS',
      width / 2,
      matY + matH - 42,
      6
    );

    ctx.fillStyle = '#111111';
    ctx.font =
      '600 50px "Cormorant Garamond", Georgia, "Times New Roman", serif';
    const fittedName = fitTextToMaxWidth(ctx, talentName, width - 160);
    ctx.fillText(fittedName, width / 2, 1384);

    if (showAgencyContact) {
      ctx.fillStyle = '#52525B';
      ctx.font =
        '500 22px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(AGENCY_CONTACT.formattedLine, width / 2, 1456);
    }

    ctx.restore();
    return;
  }

  // editorial_classic (padrão clássico)
  const photoW = 762;
  const photoH = 1016;
  const photoX = (width - photoW) / 2;
  const photoY = 236;

  drawSlotOnCanvas(
    ctx,
    slot,
    { x: photoX, y: photoY, w: photoW, h: photoH, radius: 12 },
    loadedImg,
    officeName,
    { language }
  );

  let cursorY = 1342;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#111111';
  ctx.font =
    '500 54px "Cormorant Garamond", Georgia, "Times New Roman", serif';
  const fittedName = fitTextToMaxWidth(ctx, talentName, width - 160);
  ctx.fillText(fittedName, width / 2, cursorY);

  if (showAgencyContact) {
    cursorY += 46;
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 70, cursorY);
    ctx.lineTo(width / 2 + 70, cursorY);
    ctx.stroke();

    cursorY += 42;
    const contactLineHeight = 40;
    const contactLines = [
      AGENCY_CONTACT.phone,
      AGENCY_CONTACT.email,
      AGENCY_CONTACT.instagram,
    ];

    ctx.fillStyle = '#52525B';
    ctx.font =
      '500 24px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

    contactLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, cursorY + idx * contactLineHeight);
    });
  }

  ctx.restore();
}

function drawTwoColumnStatsFooter(
  ctx,
  selectedSpecs,
  { leftX, rightX, colW, startY, maxBottomY }
) {
  const { left, right } = buildBackMeasurementColumns(selectedSpecs);
  const rowCount = Math.max(left.length, right.length);
  if (rowCount === 0) return;

  const availableFooterH = Math.max(80, maxBottomY - startY);
  const fontSize = rowCount <= 3 ? 23 : rowCount <= 5 ? 20 : 18;
  const lineHeight = Math.min(
    Math.round(fontSize * 1.85),
    Math.max(Math.round(fontSize * 1.55), Math.floor(availableFooterH / rowCount))
  );
  const maxItemW = colW - 16;

  const labelFont = `500 ${fontSize}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const valueFont = `600 ${fontSize}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

  const labelGap = Math.round(fontSize * 0.45);

  const drawRow = (item, x, y) => {
    if (!item) return;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const cleanLabel = String(item.label || '').trim().replace(/:+$/, '');
    const labelText = `${cleanLabel}:`;
    ctx.font = labelFont;
    ctx.fillStyle = '#52525B';
    const labelWidth = ctx.measureText(labelText).width;
    ctx.fillText(labelText, x, y);

    ctx.font = valueFont;
    ctx.fillStyle = '#111111';
    const valueX = x + labelWidth + labelGap;
    const remainingW = Math.max(60, maxItemW - labelWidth - labelGap);
    ctx.fillText(fitTextToMaxWidth(ctx, item.value, remainingW), valueX, y);
  };

  for (let r = 0; r < rowCount; r += 1) {
    const y = startY + r * lineHeight;
    if (y > maxBottomY) break;
    drawRow(left[r], leftX, y);
    drawRow(right[r], rightX, y);
  }
}

function drawInlineCenteredStatsFooter(
  ctx,
  selectedSpecs,
  { width, startY, maxWidth }
) {
  const { ordered } = buildBackMeasurementColumns(selectedSpecs);
  if (ordered.length === 0) return;

  const chunks = [];
  const perRow = ordered.length <= 6 ? 3 : 4;
  for (let i = 0; i < ordered.length; i += perRow) {
    chunks.push(ordered.slice(i, i + perRow));
  }

  ctx.textBaseline = 'middle';
  const fontSize = chunks.length > 2 ? 19 : 21;
  const rowGap = 38;
  const labelFont = `500 ${fontSize}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const valueFont = `600 ${fontSize}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const labelGap = Math.round(fontSize * 0.4);
  const separator = '   •   ';

  chunks.forEach((rowItems, rowIdx) => {
    const y = startY + rowIdx * rowGap;
    const segments = rowItems.map((item) => {
      const cleanLabel = String(item.label || '').trim().replace(/:+$/, '');
      const labelText = `${cleanLabel}:`;
      const valueText = String(item.value || '');
      ctx.font = labelFont;
      const labelWidth = ctx.measureText(labelText).width;
      ctx.font = valueFont;
      const valueWidth = ctx.measureText(valueText).width;
      return { cleanLabel, labelText, valueText, labelWidth, valueWidth };
    });

    ctx.font = labelFont;
    const sepWidth = ctx.measureText(separator).width;
    const totalWidth =
      segments.reduce((sum, seg) => sum + seg.labelWidth + labelGap + seg.valueWidth, 0) +
      sepWidth * Math.max(0, segments.length - 1);

    if (totalWidth <= maxWidth) {
      let cursorX = width / 2 - totalWidth / 2;
      ctx.textAlign = 'left';
      segments.forEach((seg, idx) => {
        ctx.font = labelFont;
        ctx.fillStyle = '#52525B';
        ctx.fillText(seg.labelText, cursorX, y);
        cursorX += seg.labelWidth + labelGap;

        ctx.font = valueFont;
        ctx.fillStyle = '#111111';
        ctx.fillText(seg.valueText, cursorX, y);
        cursorX += seg.valueWidth;

        if (idx < segments.length - 1) {
          ctx.font = labelFont;
          ctx.fillStyle = '#71717A';
          ctx.fillText(separator, cursorX, y);
          cursorX += sepWidth;
        }
      });
    } else {
      const lineText = segments
        .map((seg) => `${seg.cleanLabel}: ${seg.valueText}`)
        .join(separator);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.font = labelFont;
      ctx.fillText(fitTextToMaxWidth(ctx, lineText, maxWidth), width / 2, y);
    }
  });
}

function drawBackPage(
  ctx,
  {
    offsetX = 0,
    width = 1200,
    height = 1680,
    layout,
    backSlots = [],
    loadedImages = [],
    logoImg = null,
    selectedSpecs = [],
    officeName = 'ÉVORA',
    officeSubtitle = 'MODELS',
    showDigitalCaptions = true,
    language = 'en',
  }
) {
  ctx.save();
  ctx.translate(offsetX, 0);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  const agencyTitle = `${String(officeName || 'ÉVORA').toUpperCase()} ${String(
    officeSubtitle || 'MODELS'
  ).toUpperCase()}`.trim();

  // Logo SVG centralizado também no topo do Verso (480x240 box -> ~384x134 marca visível = 32% da largura)
  drawBrandHeader(ctx, logoImg, width, 146, {
    logoH: 240,
    fallbackBrand: agencyTitle,
  });

  const gridTop = 236;

  if (layout.id === 'high_fashion_minimal') {
    const gap = 36;
    const marginX = 110;
    const totalW = width - marginX * 2;
    const cellW = (totalW - gap) / 2;
    const cellH = 1090;

    for (let i = 0; i < 2; i += 1) {
      drawSlotOnCanvas(
        ctx,
        backSlots[i] || { englishLabel: `EDITORIAL ${i + 1}`, portugueseLabel: `EDITORIAL ${i + 1}` },
        { x: marginX + i * (cellW + gap), y: gridTop, w: cellW, h: cellH, radius: 4 },
        loadedImages[i] || null,
        officeName,
        { language }
      );
    }

    const dividerY = gridTop + cellH + 42;
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, dividerY);
    ctx.lineTo(marginX + totalW, dividerY);
    ctx.stroke();

    drawInlineCenteredStatsFooter(ctx, selectedSpecs, {
      width,
      startY: dividerY + 54,
      maxWidth: totalW,
    });

    ctx.restore();
    return;
  }

  if (layout.id === 'editorial_asymmetric') {
    const gap = 26;
    const marginX = 96;
    const totalW = width - marginX * 2;
    const gridH = 1076;
    const leftW = Math.round((totalW - gap) * 0.55);
    const rightW = totalW - gap - leftW;
    const rightCellH = (gridH - gap) / 2;

    // Hero esquerda inteira
    drawSlotOnCanvas(
      ctx,
      backSlots[0] || { englishLabel: 'FULL LENGTH', portugueseLabel: 'CORPO INTEIRO' },
      { x: marginX, y: gridTop, w: leftW, h: gridH, radius: 6 },
      loadedImages[0] || null,
      officeName,
      { language }
    );

    // 2 empilhadas à direita
    const rightX = marginX + leftW + gap;
    drawSlotOnCanvas(
      ctx,
      backSlots[1] || { englishLabel: 'PORTRAIT I', portugueseLabel: 'RETRATO I' },
      { x: rightX, y: gridTop, w: rightW, h: rightCellH, radius: 6 },
      loadedImages[1] || null,
      officeName,
      { language }
    );
    drawSlotOnCanvas(
      ctx,
      backSlots[2] || { englishLabel: 'PORTRAIT II', portugueseLabel: 'RETRATO II' },
      { x: rightX, y: gridTop + rightCellH + gap, w: rightW, h: rightCellH, radius: 6 },
      loadedImages[2] || null,
      officeName,
      { language }
    );

    const dividerY = gridTop + gridH + 38;
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, dividerY);
    ctx.lineTo(marginX + totalW, dividerY);
    ctx.stroke();

    const colGap = 48;
    const colW = (totalW - colGap) / 2;
    drawTwoColumnStatsFooter(ctx, selectedSpecs, {
      leftX: marginX,
      rightX: marginX + colW + colGap,
      colW,
      startY: dividerY + 44,
      maxBottomY: height - 56,
    });

    ctx.restore();
    return;
  }

  if (layout.id === 'commercial_grid') {
    const gap = 20;
    const marginX = 110;
    const totalW = width - marginX * 2;
    const heroH = 290;

    // Banner horizontal no topo
    drawSlotOnCanvas(
      ctx,
      backSlots[0] || { englishLabel: 'LIFESTYLE', portugueseLabel: 'LIFESTYLE' },
      { x: marginX, y: gridTop, w: totalW, h: heroH, radius: 10 },
      loadedImages[0] || null,
      officeName,
      { language }
    );

    // Grade 2x2 abaixo
    const cellW = (totalW - gap) / 2;
    const cellH = 380;
    const subTop = gridTop + heroH + gap;

    for (let i = 0; i < 4; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawSlotOnCanvas(
        ctx,
        backSlots[i + 1] || { englishLabel: `LOOK ${i + 1}`, portugueseLabel: `LOOK ${i + 1}` },
        {
          x: marginX + col * (cellW + gap),
          y: subTop + row * (cellH + gap),
          w: cellW,
          h: cellH,
          radius: 10,
        },
        loadedImages[i + 1] || null,
        officeName,
        { language }
      );
    }

    const gridBottom = subTop + cellH * 2 + gap;
    const dividerY = gridBottom + 34;
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, dividerY);
    ctx.lineTo(marginX + totalW, dividerY);
    ctx.stroke();

    const colGap = 48;
    const colW = (totalW - colGap) / 2;
    drawTwoColumnStatsFooter(ctx, selectedSpecs, {
      leftX: marginX + 12,
      rightX: marginX + colW + colGap + 12,
      colW,
      startY: dividerY + 42,
      maxBottomY: height - 56,
    });

    ctx.restore();
    return;
  }

  if (layout.id === 'digitals_polaroid') {
    const gap = 24;
    const cellW = 408;
    const frameH = 524;
    const photoH = showDigitalCaptions ? 474 : 496;
    const gridTotalW = cellW * 2 + gap;
    const gridLeft = (width - gridTotalW) / 2;
    const defaultCaptions =
      language === 'pt'
        ? ['FRENTE', 'PERFIL', '3/4', 'CORPO INTEIRO']
        : ['FRONT', 'PROFILE', '3/4 VIEW', 'FULL BODY'];

    for (let i = 0; i < 4; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cellX = gridLeft + col * (cellW + gap);
      const cellY = gridTop + row * (frameH + gap);

      // Moldura branca polaroid
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#D4D4D8';
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, cellX, cellY, cellW, frameH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const pad = 14;
      drawSlotOnCanvas(
        ctx,
        backSlots[i] || { englishLabel: defaultCaptions[i], portugueseLabel: defaultCaptions[i] },
        {
          x: cellX + pad,
          y: cellY + pad,
          w: cellW - pad * 2,
          h: photoH - pad,
          radius: 3,
        },
        loadedImages[i] || null,
        officeName,
        { language }
      );

      if (showDigitalCaptions) {
        const cap =
          getSlotDisplayCaption(backSlots[i], language) || defaultCaptions[i];
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#3F3F46';
        ctx.font =
          '600 16px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        drawSpacedText(
          ctx,
          String(cap).toUpperCase(),
          cellX + cellW / 2,
          cellY + frameH - 22,
          3.5
        );
        ctx.restore();
      }
    }

    const gridBottom = gridTop + frameH * 2 + gap;
    const dividerY = gridBottom + 36;
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gridLeft, dividerY);
    ctx.lineTo(gridLeft + gridTotalW, dividerY);
    ctx.stroke();

    const colGap = 48;
    const colW = (gridTotalW - colGap) / 2;
    drawTwoColumnStatsFooter(ctx, selectedSpecs, {
      leftX: gridLeft + 16,
      rightX: gridLeft + colW + colGap + 16,
      colW,
      startY: dividerY + 42,
      maxBottomY: height - 56,
    });

    ctx.restore();
    return;
  }

  // editorial_classic (2x2 simétrico)
  const gap = 26;
  const cellW = 390;
  const cellH = 520; // 3:4
  const gridTotalW = cellW * 2 + gap;
  const gridLeft = (width - gridTotalW) / 2;
  const gridBottom = gridTop + cellH * 2 + gap;

  for (let i = 0; i < 4; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawSlotOnCanvas(
      ctx,
      backSlots[i] || { englishLabel: `LOOK ${i + 1}`, portugueseLabel: `LOOK ${i + 1}` },
      {
        x: gridLeft + col * (cellW + gap),
        y: gridTop + row * (cellH + gap),
        w: cellW,
        h: cellH,
        radius: 10,
      },
      loadedImages[i] || null,
      officeName,
      { language }
    );
  }

  const dividerY = gridBottom + 36;
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gridLeft, dividerY);
  ctx.lineTo(gridLeft + gridTotalW, dividerY);
  ctx.stroke();

  const colGap = 52;
  const colW = (gridTotalW - colGap) / 2;
  drawTwoColumnStatsFooter(ctx, selectedSpecs, {
    leftX: gridLeft + 20,
    rightX: gridLeft + colW + colGap + 20,
    colW,
    startY: dividerY + 44,
    maxBottomY: height - 56,
  });

  ctx.restore();
}

export async function renderCompositeToCanvas({
  mode = 'spread',
  layoutId = 'editorial_classic',
  slots = [],
  talentName = 'Talent',
  officeName = 'ÉVORA',
  officeSubtitle = 'MODELS',
  selectedSpecs = [],
  showAgencyContact = true,
  showDigitalCaptions = true,
  language = 'en',
}) {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    // proceed with system fonts
  }

  const layout = resolveCompositeLayout(layoutId);
  const normalizedSlots = buildSlotsForLayout(layout, slots);

  const [logoImg, loadedImages] = await Promise.all([
    loadEvoraLogoImage(),
    Promise.all(normalizedSlots.map((slot) => loadImageForCanvas(slot?.imageUrl))),
  ]);

  const pageWidth = 1200;
  const pageHeight = 1680;

  if (mode === 'front') {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d');
    drawFrontPage(ctx, {
      offsetX: 0,
      width: pageWidth,
      height: pageHeight,
      layout,
      slot: normalizedSlots[0],
      loadedImg: loadedImages[0],
      logoImg,
      talentName,
      officeName,
      officeSubtitle,
      showAgencyContact,
      language,
    });
    return canvas;
  }

  if (mode === 'back') {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d');
    drawBackPage(ctx, {
      offsetX: 0,
      width: pageWidth,
      height: pageHeight,
      layout,
      backSlots: normalizedSlots.slice(1),
      loadedImages: loadedImages.slice(1),
      logoImg,
      selectedSpecs,
      officeName,
      officeSubtitle,
      showDigitalCaptions,
      language,
    });
    return canvas;
  }

  // Spread horizontal Frente + Verso em papel branco (2480 x 1680)
  const gutter = 80;
  const totalWidth = pageWidth * 2 + gutter;
  const canvas = document.createElement('canvas');
  canvas.width = totalWidth;
  canvas.height = pageHeight;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, totalWidth, pageHeight);

  drawFrontPage(ctx, {
    offsetX: 0,
    width: pageWidth,
    height: pageHeight,
    layout,
    slot: normalizedSlots[0],
    loadedImg: loadedImages[0],
    logoImg,
    talentName,
    officeName,
    officeSubtitle,
    showAgencyContact,
    language,
  });

  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pageWidth + gutter / 2, 56);
  ctx.lineTo(pageWidth + gutter / 2, pageHeight - 56);
  ctx.stroke();

  drawBackPage(ctx, {
    offsetX: pageWidth + gutter,
    width: pageWidth,
    height: pageHeight,
    layout,
    backSlots: normalizedSlots.slice(1),
    loadedImages: loadedImages.slice(1),
    logoImg,
    selectedSpecs,
    officeName,
    officeSubtitle,
    showDigitalCaptions,
    language,
  });

  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.95) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar arquivo de imagem do composite.'));
          return;
        }
        resolve(blob);
      },
      type,
      quality
    );
  });
}

export async function canvasToFile(
  canvas,
  filename = 'composite.png',
  type = 'image/png',
  quality = 0.95
) {
  const blob = await canvasToBlob(canvas, type, quality);
  return new File([blob], filename, { type });
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 1500);
}

export async function downloadCompositeSpreadPng(options) {
  const safeName = sanitizeFileName(options.talentName);
  const canvas = await renderCompositeToCanvas({ ...options, mode: 'spread' });
  const blob = await canvasToBlob(canvas, 'image/png', 0.96);
  const filename = `${safeName}-CompCard.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function downloadCompositeSpreadJpg(options) {
  const safeName = sanitizeFileName(options.talentName);
  const canvas = await renderCompositeToCanvas({ ...options, mode: 'spread' });
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
  const filename = `${safeName}-CompCard.jpg`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function downloadCompositeFrontAndBackPngs(options) {
  const safeName = sanitizeFileName(options.talentName);
  const [frontCanvas, backCanvas] = await Promise.all([
    renderCompositeToCanvas({ ...options, mode: 'front' }),
    renderCompositeToCanvas({ ...options, mode: 'back' }),
  ]);

  const [frontBlob, backBlob] = await Promise.all([
    canvasToBlob(frontCanvas, 'image/png', 0.96),
    canvasToBlob(backCanvas, 'image/png', 0.96),
  ]);

  const frontName = `${safeName}-CompCard-Front.png`;
  const backName = `${safeName}-CompCard-Back.png`;

  triggerBlobDownload(frontBlob, frontName);
  setTimeout(() => {
    triggerBlobDownload(backBlob, backName);
  }, 250);

  return [frontName, backName];
}

export async function downloadCompositePdf(options) {
  const safeName = sanitizeFileName(options.talentName);
  const [frontCanvas, backCanvas] = await Promise.all([
    renderCompositeToCanvas({ ...options, mode: 'front' }),
    renderCompositeToCanvas({ ...options, mode: 'back' }),
  ]);

  const frontDataUrl = frontCanvas.toDataURL('image/jpeg', 0.95);
  const backDataUrl = backCanvas.toDataURL('image/jpeg', 0.95);

  // A5 portrait (148mm x 210mm)
  const pageWidthMm = 148;
  const pageHeightMm = 210;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });

  pdf.addImage(frontDataUrl, 'JPEG', 0, 0, pageWidthMm, pageHeightMm);
  pdf.addPage([pageWidthMm, pageHeightMm], 'portrait');
  pdf.addImage(backDataUrl, 'JPEG', 0, 0, pageWidthMm, pageHeightMm);

  const filename = `${safeName}-CompCard.pdf`;
  pdf.save(filename);
  return filename;
}

/**
 * Fetches a saved composite URL (Cloudflare R2 / Cloudinary) via CORS-safe Blob
 * and draws it onto a white-backed canvas for lossless PNG/JPG/PDF conversion.
 */
async function fetchRemoteImageToCanvas(url) {
  if (!url) throw new Error('URL do composite indisponível.');

  let loadedImg = null;
  let objectUrlToRevoke = null;

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      objectUrlToRevoke = URL.createObjectURL(blob);
      loadedImg = await loadSingleImage(objectUrlToRevoke, false);
    }
  } catch {
    loadedImg = null;
  }

  if (!loadedImg) {
    loadedImg = await loadImageForCanvas(url);
  }

  if (!loadedImg || loadedImg.naturalWidth <= 0) {
    if (objectUrlToRevoke) {
      try {
        URL.revokeObjectURL(objectUrlToRevoke);
      } catch {
        // ignore
      }
    }
    throw new Error(
      'Não foi possível baixar a imagem do composite. Verifique a conexão ou CORS.'
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = loadedImg.naturalWidth;
  canvas.height = loadedImg.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(loadedImg, 0, 0);

  if (objectUrlToRevoke) {
    try {
      URL.revokeObjectURL(objectUrlToRevoke);
    } catch {
      // ignore
    }
  }

  return canvas;
}

function addCanvasAspectFitToPdfPage(pdf, canvas, pageW, pageH) {
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  const imgRatio = canvas.width / canvas.height;
  const pageRatio = pageW / pageH;

  let drawW = pageW;
  let drawH = pageH;
  if (imgRatio > pageRatio) {
    drawH = pageW / imgRatio;
  } else {
    drawW = pageH * imgRatio;
  }

  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;
  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, pageW, pageH, 'F');
  pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH);
}

export async function exportSavedCompositePdf(compoItem, talentName = 'Talent') {
  const safeName = sanitizeFileName(talentName);
  const filename = `${safeName}-CompCard.pdf`;

  if (compoItem?.frontUrl && compoItem?.backUrl) {
    const [frontCanvas, backCanvas] = await Promise.all([
      fetchRemoteImageToCanvas(compoItem.frontUrl),
      fetchRemoteImageToCanvas(compoItem.backUrl),
    ]);

    const pageW = 148;
    const pageH = 210;
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pageW, pageH],
      compress: true,
    });
    addCanvasAspectFitToPdfPage(pdf, frontCanvas, pageW, pageH);
    pdf.addPage([pageW, pageH], 'portrait');
    addCanvasAspectFitToPdfPage(pdf, backCanvas, pageW, pageH);
    pdf.save(filename);
    return filename;
  }

  const targetUrl = compoItem?.url || compoItem?.frontUrl || compoItem?.backUrl;
  const canvas = await fetchRemoteImageToCanvas(targetUrl);
  const isLandscape = canvas.width > canvas.height;
  const pageW = isLandscape ? 210 : 148;
  const pageH = isLandscape ? 148 : 210;

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [pageW, pageH],
    compress: true,
  });
  addCanvasAspectFitToPdfPage(pdf, canvas, pageW, pageH);
  pdf.save(filename);
  return filename;
}

export async function exportSavedCompositePng(
  compoItem,
  talentName = 'Talent',
  variant = 'spread'
) {
  const safeName = sanitizeFileName(talentName);

  if (variant === 'split' && compoItem?.frontUrl && compoItem?.backUrl) {
    const [frontCanvas, backCanvas] = await Promise.all([
      fetchRemoteImageToCanvas(compoItem.frontUrl),
      fetchRemoteImageToCanvas(compoItem.backUrl),
    ]);
    const [frontBlob, backBlob] = await Promise.all([
      canvasToBlob(frontCanvas, 'image/png', 0.96),
      canvasToBlob(backCanvas, 'image/png', 0.96),
    ]);
    const frontName = `${safeName}-CompCard-Front.png`;
    const backName = `${safeName}-CompCard-Back.png`;
    triggerBlobDownload(frontBlob, frontName);
    setTimeout(() => triggerBlobDownload(backBlob, backName), 250);
    return [frontName, backName];
  }

  const targetUrl =
    variant === 'front' && compoItem?.frontUrl
      ? compoItem.frontUrl
      : variant === 'back' && compoItem?.backUrl
      ? compoItem.backUrl
      : compoItem?.url;

  const canvas = await fetchRemoteImageToCanvas(targetUrl);
  const blob = await canvasToBlob(canvas, 'image/png', 0.96);
  const suffix =
    variant === 'front' ? '-Front' : variant === 'back' ? '-Back' : '';
  const filename = `${safeName}-CompCard${suffix}.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportSavedCompositeJpg(
  compoItem,
  talentName = 'Talent',
  variant = 'spread'
) {
  const safeName = sanitizeFileName(talentName);
  const targetUrl =
    variant === 'front' && compoItem?.frontUrl
      ? compoItem.frontUrl
      : variant === 'back' && compoItem?.backUrl
      ? compoItem.backUrl
      : compoItem?.url;

  const canvas = await fetchRemoteImageToCanvas(targetUrl);
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
  const suffix =
    variant === 'front' ? '-Front' : variant === 'back' ? '-Back' : '';
  const filename = `${safeName}-CompCard${suffix}.jpg`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export function exportLayoutPresetJson(presetData, talentName = 'Talent') {
  const safeName = sanitizeFileName(talentName);
  const jsonText = JSON.stringify(presetData, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json' });
  const filename = `Composite_Layout_${safeName}.json`;
  triggerBlobDownload(blob, filename);
  return filename;
}
