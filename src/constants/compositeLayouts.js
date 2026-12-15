export const COMPOSITE_LAYOUTS = [
  {
    id: 'editorial_classic',
    label: 'Editorial Clássico (1 Capa + 4 Verso • 5 fotos)',
    shortLabel: 'Editorial Clássico',
    description: 'Capa centralizada clássica + grade 2×2 simétrica',
    totalSlots: 5,
    backGridType: 'grid-2x2',
    frontStyle: 'classic',
    footerStyle: 'two-column',
    supportsCaptions: false,
    slots: [
      {
        index: 0,
        label: 'Capa',
        englishLabel: 'COVER',
        portugueseLabel: 'CAPA',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.75,
      },
      {
        index: 1,
        label: 'Verso 1',
        englishLabel: 'LOOK 1',
        portugueseLabel: 'LOOK 1',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.75,
      },
      {
        index: 2,
        label: 'Verso 2',
        englishLabel: 'LOOK 2',
        portugueseLabel: 'LOOK 2',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.75,
      },
      {
        index: 3,
        label: 'Verso 3',
        englishLabel: 'LOOK 3',
        portugueseLabel: 'LOOK 3',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.75,
      },
      {
        index: 4,
        label: 'Verso 4',
        englishLabel: 'LOOK 4',
        portugueseLabel: 'LOOK 4',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.75,
      },
    ],
  },
  {
    id: 'high_fashion_minimal',
    label: 'High Fashion Minimal (1 Capa + 2 Verso • 3 fotos)',
    shortLabel: 'High Fashion Minimal',
    description: 'Capa ampliada + 2 fotos verticais lado a lado (Paris/Milan)',
    totalSlots: 3,
    backGridType: 'runway-1x2',
    frontStyle: 'minimal',
    footerStyle: 'minimal-line',
    supportsCaptions: false,
    slots: [
      {
        index: 0,
        label: 'Capa',
        englishLabel: 'COVER',
        portugueseLabel: 'CAPA',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.78,
      },
      {
        index: 1,
        label: 'Verso Esquerdo',
        englishLabel: 'EDITORIAL I',
        portugueseLabel: 'EDITORIAL I',
        aspectClass: 'aspect-[9/16]',
        canvasAspect: 0.52,
      },
      {
        index: 2,
        label: 'Verso Direito',
        englishLabel: 'EDITORIAL II',
        portugueseLabel: 'EDITORIAL II',
        aspectClass: 'aspect-[9/16]',
        canvasAspect: 0.52,
      },
    ],
  },
  {
    id: 'editorial_asymmetric',
    label: 'Editorial Assimétrico / Magazine (1 Capa + 3 Verso • 4 fotos)',
    shortLabel: 'Editorial Assimétrico',
    description: 'Coluna esquerda hero inteira + 2 empilhadas à direita',
    totalSlots: 4,
    backGridType: 'asymmetric-split',
    frontStyle: 'asymmetric',
    footerStyle: 'aligned-strip',
    supportsCaptions: false,
    slots: [
      {
        index: 0,
        label: 'Capa',
        englishLabel: 'COVER',
        portugueseLabel: 'CAPA',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 1,
        label: 'Destaque Esquerdo',
        englishLabel: 'FULL LENGTH',
        portugueseLabel: 'CORPO INTEIRO',
        aspectClass: 'aspect-[9/16]',
        canvasAspect: 0.54,
      },
      {
        index: 2,
        label: 'Verso Superior',
        englishLabel: 'PORTRAIT I',
        portugueseLabel: 'RETRATO I',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.85,
      },
      {
        index: 3,
        label: 'Verso Inferior',
        englishLabel: 'PORTRAIT II',
        portugueseLabel: 'RETRATO II',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.85,
      },
    ],
  },
  {
    id: 'commercial_grid',
    label: 'Comercial / Versatilidade (1 Capa + 5 Verso • 6 fotos)',
    shortLabel: 'Comercial / Versatilidade',
    description: 'Banner lifestyle horizontal no topo + grade 2×2 abaixo',
    totalSlots: 6,
    backGridType: 'commercial-hero-grid',
    frontStyle: 'commercial',
    footerStyle: 'structured-grid',
    supportsCaptions: false,
    slots: [
      {
        index: 0,
        label: 'Capa',
        englishLabel: 'COVER',
        portugueseLabel: 'CAPA',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 1,
        label: 'Banner Horizontal',
        englishLabel: 'LIFESTYLE',
        portugueseLabel: 'LIFESTYLE',
        aspectClass: 'aspect-[16/9]',
        canvasAspect: 1.95,
      },
      {
        index: 2,
        label: 'Look 1',
        englishLabel: 'LOOK 1',
        portugueseLabel: 'LOOK 1',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.88,
      },
      {
        index: 3,
        label: 'Look 2',
        englishLabel: 'LOOK 2',
        portugueseLabel: 'LOOK 2',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.88,
      },
      {
        index: 4,
        label: 'Look 3',
        englishLabel: 'LOOK 3',
        portugueseLabel: 'LOOK 3',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.88,
      },
      {
        index: 5,
        label: 'Look 4',
        englishLabel: 'LOOK 4',
        portugueseLabel: 'LOOK 4',
        aspectClass: 'aspect-[4/5]',
        canvasAspect: 0.88,
      },
    ],
  },
  {
    id: 'digitals_polaroid',
    label: 'Digitals / Polaroid Card (1 Capa + 4 Verso • 5 fotos)',
    shortLabel: 'Digitals / Polaroid',
    description: 'Headshot emoldurado + 4 quadros técnicos com legendas',
    totalSlots: 5,
    backGridType: 'digitals-2x2',
    frontStyle: 'digitals',
    footerStyle: 'technical-bar',
    supportsCaptions: true,
    slots: [
      {
        index: 0,
        label: 'Headshot (Capa)',
        englishLabel: 'HEADSHOT',
        portugueseLabel: 'CAPA',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 1,
        label: 'Front',
        englishLabel: 'FRONT',
        portugueseLabel: 'FRENTE',
        caption: 'FRONT',
        portugueseCaption: 'FRENTE',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 2,
        label: 'Profile',
        englishLabel: 'PROFILE',
        portugueseLabel: 'PERFIL',
        caption: 'PROFILE',
        portugueseCaption: 'PERFIL',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 3,
        label: '3/4 View',
        englishLabel: '3/4 VIEW',
        portugueseLabel: '3/4',
        caption: '3/4 VIEW',
        portugueseCaption: '3/4',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
      {
        index: 4,
        label: 'Full Body',
        englishLabel: 'FULL BODY',
        portugueseLabel: 'CORPO INTEIRO',
        caption: 'FULL BODY',
        portugueseCaption: 'CORPO INTEIRO',
        aspectClass: 'aspect-[3/4]',
        canvasAspect: 0.76,
      },
    ],
  },
];

export const COMPOSITE_LAYOUTS_BY_ID = Object.fromEntries(
  COMPOSITE_LAYOUTS.map((layout) => [layout.id, layout])
);

const LEGACY_TEMPLATE_ALIASES = {
  'editorial clássico (1 capa + 4 verso)': 'editorial_classic',
  'editorial classico (1 capa + 4 verso)': 'editorial_classic',
  'editorial clássico': 'editorial_classic',
  'high fashion minimal (1 capa + 4 verso)': 'high_fashion_minimal',
  'high fashion minimal': 'high_fashion_minimal',
  'editorial assimétrico': 'editorial_asymmetric',
  'editorial assimétrico / magazine': 'editorial_asymmetric',
  'comercial clean (1 capa + 4 verso)': 'commercial_grid',
  'comercial / versatilidade': 'commercial_grid',
  'polaroid / snap card (1 capa + 4 verso)': 'digitals_polaroid',
  'digitals / polaroid': 'digitals_polaroid',
};

export function resolveCompositeLayout(idOrLegacyLabel) {
  const raw = String(idOrLegacyLabel || '').trim();
  if (!raw) return COMPOSITE_LAYOUTS[0];

  if (COMPOSITE_LAYOUTS_BY_ID[raw]) {
    return COMPOSITE_LAYOUTS_BY_ID[raw];
  }

  const byExactLabel = COMPOSITE_LAYOUTS.find((l) => l.label === raw);
  if (byExactLabel) return byExactLabel;

  const lower = raw.toLowerCase();
  if (LEGACY_TEMPLATE_ALIASES[lower]) {
    return COMPOSITE_LAYOUTS_BY_ID[LEGACY_TEMPLATE_ALIASES[lower]];
  }

  if (lower.includes('high fashion') || lower.includes('minimal')) {
    return COMPOSITE_LAYOUTS_BY_ID.high_fashion_minimal;
  }
  if (lower.includes('assim') || lower.includes('magazine')) {
    return COMPOSITE_LAYOUTS_BY_ID.editorial_asymmetric;
  }
  if (lower.includes('comerc') || lower.includes('versatil')) {
    return COMPOSITE_LAYOUTS_BY_ID.commercial_grid;
  }
  if (lower.includes('digital') || lower.includes('polaroid') || lower.includes('snap')) {
    return COMPOSITE_LAYOUTS_BY_ID.digitals_polaroid;
  }

  return COMPOSITE_LAYOUTS[0];
}

export function buildSlotsForLayout(layoutOrId, existingSlots = [], photoPool = []) {
  const layout =
    typeof layoutOrId === 'string'
      ? resolveCompositeLayout(layoutOrId)
      : layoutOrId || COMPOSITE_LAYOUTS[0];

  return layout.slots.map((slotMeta, idx) => {
    const prev = Array.isArray(existingSlots) ? existingSlots[idx] : null;
    const fallbackUrl =
      prev && 'imageUrl' in prev
        ? prev.imageUrl
        : Array.isArray(photoPool) && photoPool[idx]
        ? photoPool[idx]
        : null;

    return {
      id: `slot-${idx}`,
      index: idx,
      label: slotMeta.label,
      englishLabel: slotMeta.englishLabel,
      portugueseLabel: slotMeta.portugueseLabel || slotMeta.label,
      caption: slotMeta.caption || '',
      portugueseCaption: slotMeta.portugueseCaption || slotMeta.caption || '',
      aspectClass: slotMeta.aspectClass || 'aspect-[3/4]',
      canvasAspect: slotMeta.canvasAspect || 0.75,
      imageUrl: fallbackUrl || null,
      localFile: prev?.localFile || null,
      zoom: typeof prev?.zoom === 'number' ? prev.zoom : 1,
      offsetX: typeof prev?.offsetX === 'number' ? prev.offsetX : 0,
      offsetY: typeof prev?.offsetY === 'number' ? prev.offsetY : 0,
      rotation: typeof prev?.rotation === 'number' ? prev.rotation : 0,
      flipX: Boolean(prev?.flipX),
      flipY: Boolean(prev?.flipY),
      editorWidth: prev?.editorWidth || undefined,
    };
  });
}

export function getSlotDisplayBadge(slot, language = 'en') {
  if (language === 'pt') {
    return slot?.portugueseLabel || slot?.label || 'FOTO';
  }
  return slot?.englishLabel || 'PHOTO';
}

export function getSlotDisplayCaption(slot, language = 'en') {
  if (language === 'pt') {
    return slot?.portugueseCaption || slot?.portugueseLabel || slot?.label || '';
  }
  return slot?.caption || slot?.englishLabel || '';
}
