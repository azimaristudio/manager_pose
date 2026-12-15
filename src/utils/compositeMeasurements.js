export const DEFAULT_UNIT_CONFIG = {
  preset: 'metric',
  length: 'cm',
  weight: 'kg',
  shoes: 'EU',
};

export const UNIT_PRESETS = {
  metric: { preset: 'metric', length: 'cm', weight: 'kg', shoes: 'EU' },
  imperial: { preset: 'imperial', length: 'imperial', weight: 'lbs', shoes: 'US' },
  dual: { preset: 'dual', length: 'both', weight: 'both', shoes: 'US_EU' },
};

export const DEFAULT_SELECTED_SPEC_IDS = [
  'height',
  'bust',
  'waist',
  'hips',
  'shoes',
  'eyes',
  'hair',
];

export const LEGACY_SPEC_ID_MAP = {
  altura: 'height',
  busto: 'bust',
  torax: 'bust',
  cintura: 'waist',
  quadril: 'hips',
  peso: 'weight',
  manequim: 'dress',
  terno: 'dress',
  sapato: 'shoes',
  olhos: 'eyes',
  cabelo: 'hair',
  idiomas: 'languages',
  categoria: 'category',
};

const WOMEN_EU_TO_US = {
  35: 5,
  36: 6,
  37: 6.5,
  38: 7.5,
  39: 8,
  40: 8.5,
  41: 9.5,
  42: 10,
  43: 11,
  44: 12,
};

const MEN_EU_TO_US = {
  39: 6.5,
  40: 7,
  41: 8,
  42: 8.5,
  43: 9.5,
  44: 10.5,
  45: 11,
  46: 12,
  47: 13,
  48: 14,
};

function normalizeLookup(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function cleanRawValue(val) {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || str === '—' || str === '-' || str === 'Não informado') return '';
  return str;
}

function formatHalfStep(num) {
  const rounded = Math.round(num * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function isMaleTalent(talent) {
  if (!talent || typeof talent !== 'object') return false;
  const candidates = [
    talent.personal?.gender,
    talent.attributes?.gender,
    talent.personal?.genderIdentity,
    talent.attributes?.genderIdentity,
    talent.overview?.info?.genero,
    talent.gender,
  ];
  return candidates.some((val) => {
    const norm = normalizeLookup(val);
    return (
      norm === 'man' ||
      norm === 'male' ||
      norm === 'masculino' ||
      norm === 'homem'
    );
  });
}

export function translateEyesToEnglish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm.includes('castanho') && norm.includes('escuro')) return 'Dark Brown';
  if (norm.includes('castanho') && norm.includes('claro')) return 'Light Brown';
  if (norm.includes('castanho') || norm === 'dark_brown' || norm === 'light_brown') {
    if (norm === 'dark_brown') return 'Dark Brown';
    if (norm === 'light_brown') return 'Light Brown';
    return 'Brown';
  }
  if (norm === 'brown') return 'Brown';
  if (norm.includes('verde') || norm === 'green') return 'Green';
  if (norm.includes('azul') || norm.includes('azuis') || norm === 'blue') return 'Blue';
  if (norm === 'mel' || norm.includes('avela') || norm === 'hazel') return 'Hazel';
  if (norm.includes('preto') || norm === 'black') return 'Black';
  if (norm.includes('cinza') || norm === 'gray' || norm === 'grey') return 'Gray';

  return clean;
}

export function translateHairToEnglish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm.includes('preto') || norm === 'black') return 'Black';
  if (norm.includes('castanho') && norm.includes('escuro')) return 'Dark Brown';
  if (norm.includes('castanho') && norm.includes('claro')) return 'Light Brown';
  if (norm.includes('castanho') || norm === 'brown') return 'Brown';
  if (norm === 'dark_brown') return 'Dark Brown';
  if (norm === 'light_brown') return 'Light Brown';
  if (norm.includes('loiro') || norm.includes('louro') || norm === 'blonde' || norm === 'blond') {
    return 'Blonde';
  }
  if (norm.includes('ruivo') || norm === 'red' || norm === 'ginger') return 'Red';
  if (norm.includes('grisalho') || norm === 'gray' || norm === 'grey') return 'Gray';
  if (norm.includes('platinado') || norm === 'platinum') return 'Platinum';
  if (norm.includes('colorido') || norm.includes('fantasia') || norm === 'colored') {
    return 'Dyed / Colored';
  }
  if (norm.includes('branco') || norm === 'white') return 'White';
  if (norm.includes('careca') || norm.includes('calvo') || norm === 'bald') return 'Bald';

  return clean;
}

function translateSingleCategoryToken(rawToken) {
  const clean = cleanRawValue(rawToken);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm === 'modelo' || norm === 'model') return 'Model';
  if (norm === 'atriz' || norm === 'actress') return 'Actress';
  if (norm === 'ator' || norm === 'actor') return 'Actor';
  if (norm.includes('influenciador') || norm.includes('digital')) {
    return 'Digital Creator';
  }
  if (norm.includes('celebridade') || norm === 'celebrity') return 'Celebrity';
  if (norm.includes('figurante') || norm.includes('background')) {
    return 'Background Talent';
  }

  return clean;
}

export function translateCategoryToEnglish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  if (clean.includes(',')) {
    const parts = clean
      .split(',')
      .map((part) => translateSingleCategoryToken(part))
      .filter(Boolean);
    return Array.from(new Set(parts)).join(', ');
  }
  return translateSingleCategoryToken(clean);
}

const LANGUAGE_MAP = {
  pt: 'Portuguese',
  portugues: 'Portuguese',
  portuguese: 'Portuguese',
  en: 'English',
  ingles: 'English',
  english: 'English',
  es: 'Spanish',
  espanhol: 'Spanish',
  spanish: 'Spanish',
  fr: 'French',
  frances: 'French',
  french: 'French',
  it: 'Italian',
  italiano: 'Italian',
  italian: 'Italian',
  de: 'German',
  alemao: 'German',
  german: 'German',
  jp: 'Japanese',
  ja: 'Japanese',
  japones: 'Japanese',
  japanese: 'Japanese',
  zh: 'Mandarin',
  mandarim: 'Mandarin',
  chines: 'Mandarin',
  mandarin: 'Mandarin',
};

export function translateLanguagesToEnglish(raw) {
  if (!raw) return '';
  let tokens = [];

  if (Array.isArray(raw)) {
    tokens = raw
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return item.language || item.label || item.name || '';
        }
        return '';
      })
      .filter(Boolean);
  } else {
    tokens = String(raw)
      .split(/[,;/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const seen = new Set();
  const translated = [];

  tokens.forEach((tok) => {
    const stripped = tok.replace(/\([^)]*\)/g, '').trim();
    if (!stripped) return;
    const norm = normalizeLookup(stripped);
    const eng = LANGUAGE_MAP[norm] || stripped;
    if (!seen.has(eng.toLowerCase())) {
      seen.add(eng.toLowerCase());
      translated.push(eng);
    }
  });

  return translated.join(', ');
}

export function translateDressToEnglish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const upper = clean.toUpperCase().replace(/\s*BR\s*$/i, '').trim();
  const map = {
    PP: 'XS',
    P: 'S',
    M: 'M',
    G: 'L',
    GG: 'XL',
    XG: 'XXL',
  };
  return map[upper] || upper;
}

export function parseMetricNumber(raw, { isHeight = false } = {}) {
  const clean = cleanRawValue(raw);
  if (!clean) return null;

  // Handle imperial height like 5'10" if passed
  const ftInMatch = clean.match(/^(\d)'\s*(\d{1,2})(?:"|'')?$/);
  if (isHeight && ftInMatch) {
    const ft = Number(ftInMatch[1]);
    const inches = Number(ftInMatch[2]);
    return Math.round((ft * 12 + inches) * 2.54);
  }

  const normalized = clean.replace(',', '.');
  const match = normalized.match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  if (!Number.isFinite(num) || num <= 0) return null;

  if (isHeight && num > 1 && num < 2.6) {
    return Math.round(num * 100);
  }
  return num;
}

export function formatHeightFromCm(cm, lengthMode = 'cm') {
  if (!Number.isFinite(cm) || cm <= 0) return '';
  const roundedCm = Math.round(cm);
  if (lengthMode === 'cm') return `${roundedCm} cm`;

  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  const imperialStr = `${feet}'${inches}"`;

  if (lengthMode === 'imperial') return imperialStr;
  return `${imperialStr} (${roundedCm} cm)`;
}

export function formatBodyCm(cm, lengthMode = 'cm') {
  if (!Number.isFinite(cm) || cm <= 0) return '';
  const roundedCm = Math.round(cm);
  if (lengthMode === 'cm') return `${roundedCm} cm`;

  const inchStr = `${formatHalfStep(cm / 2.54)}"`;
  if (lengthMode === 'imperial') return inchStr;
  return `${inchStr} (${roundedCm} cm)`;
}

export function formatWeightFromKg(kg, weightMode = 'kg') {
  if (!Number.isFinite(kg) || kg <= 0) return '';
  const roundedKg = Math.round(kg);
  if (weightMode === 'kg') return `${roundedKg} kg`;

  const lbs = Math.round(kg * 2.20462);
  if (weightMode === 'lbs') return `${lbs} lbs`;
  return `${lbs} lbs (${roundedKg} kg)`;
}

export function formatShoeSize(raw, shoesMode = 'EU', isMale = false) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';

  const upper = clean.toUpperCase();
  const num = parseMetricNumber(clean);
  if (!Number.isFinite(num) || num <= 0) return clean;

  let br;
  let eu;
  if (upper.includes('EU')) {
    eu = Math.round(num);
    br = eu - 2;
  } else if (upper.includes('US')) {
    const table = isMale ? MEN_EU_TO_US : WOMEN_EU_TO_US;
    const matchedEntry = Object.entries(table).find(([, usVal]) => usVal === num);
    eu = matchedEntry ? Number(matchedEntry[0]) : Math.round(num + (isMale ? 33 : 31));
    br = eu - 2;
  } else {
    // Stored values in Firestore are BR (or bare numbers representing BR)
    br = Math.round(num);
    eu = br + 2;
  }

  const table = isMale ? MEN_EU_TO_US : WOMEN_EU_TO_US;
  const us =
    table[eu] ??
    Math.round((eu - (isMale ? 33 : 31)) * 2) / 2;

  if (shoesMode === 'BR') return `BR ${br}`;
  if (shoesMode === 'US') return us > 0 ? `US ${us}` : `EU ${eu}`;
  if (shoesMode === 'US_EU') return us > 0 ? `US ${us} / EU ${eu}` : `EU ${eu}`;
  return `EU ${eu}`;
}

export function normalizeSavedSpecIds(savedIdsOrSpecs = []) {
  if (!Array.isArray(savedIdsOrSpecs)) return [...DEFAULT_SELECTED_SPEC_IDS];
  const seen = new Set();
  const mapped = [];
  savedIdsOrSpecs.forEach((entry) => {
    const rawId = typeof entry === 'string' ? entry : entry?.id;
    const norm = normalizeLookup(rawId);
    const canonical = LEGACY_SPEC_ID_MAP[norm] || norm;
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      mapped.push(canonical);
    }
  });
  return mapped;
}

export function buildCompositeSpecs(talent, unitConfig = DEFAULT_UNIT_CONFIG) {
  const cfg = {
    ...DEFAULT_UNIT_CONFIG,
    ...(unitConfig || {}),
  };
  const male = isMaleTalent(talent);

  if (!talent) {
    const demoSpecs = [
      {
        id: 'height',
        label: 'HEIGHT',
        uiLabel: 'Altura',
        value: formatHeightFromCm(178, cfg.length),
      },
      {
        id: 'bust',
        label: 'BUST',
        uiLabel: 'Busto',
        value: formatBodyCm(84, cfg.length),
      },
      {
        id: 'waist',
        label: 'WAIST',
        uiLabel: 'Cintura',
        value: formatBodyCm(60, cfg.length),
      },
      {
        id: 'hips',
        label: 'HIPS',
        uiLabel: 'Quadril',
        value: formatBodyCm(89, cfg.length),
      },
      {
        id: 'weight',
        label: 'WEIGHT',
        uiLabel: 'Peso',
        value: formatWeightFromKg(55, cfg.weight),
      },
      {
        id: 'dress',
        label: 'DRESS',
        uiLabel: 'Manequim',
        value: '36',
      },
      {
        id: 'shoes',
        label: 'SHOES',
        uiLabel: 'Sapato',
        value: formatShoeSize('37 BR', cfg.shoes, false),
      },
      {
        id: 'eyes',
        label: 'EYES',
        uiLabel: 'Olhos',
        value: 'Brown',
      },
      {
        id: 'hair',
        label: 'HAIR',
        uiLabel: 'Cabelo',
        value: 'Brown',
      },
      {
        id: 'languages',
        label: 'LANGUAGES',
        uiLabel: 'Idiomas',
        value: 'Portuguese, English',
      },
      {
        id: 'category',
        label: 'CATEGORY',
        uiLabel: 'Categoria',
        value: 'Model',
      },
    ];
    return {
      allSpecs: demoSpecs,
      defaultSelectedIds: [...DEFAULT_SELECTED_SPEC_IDS],
      isMale: false,
    };
  }

  const info = talent.overview?.info || {};
  const attrs = talent.attributes || {};
  const meas = talent.measurements || {};
  const personal = talent.personal || {};

  const heightCm = parseMetricNumber(
    cleanRawValue(info.altura) || cleanRawValue(meas.height) || cleanRawValue(attrs.height),
    { isHeight: true }
  );
  const bustCm = parseMetricNumber(
    cleanRawValue(info.busto) || cleanRawValue(meas.bust)
  );
  const waistCm = parseMetricNumber(
    cleanRawValue(info.cintura) || cleanRawValue(meas.waist)
  );
  const hipsCm = parseMetricNumber(
    cleanRawValue(info.quadril) || cleanRawValue(meas.hips)
  );
  const weightKg = parseMetricNumber(
    cleanRawValue(info.peso) || cleanRawValue(meas.weight) || cleanRawValue(attrs.weight)
  );

  const rawShoes =
    cleanRawValue(info.sapato) ||
    cleanRawValue(meas.shoes) ||
    cleanRawValue(attrs.sapato);
  const rawDress =
    cleanRawValue(info.manequim) ||
    cleanRawValue(meas.mannequin) ||
    cleanRawValue(meas.manequim) ||
    cleanRawValue(meas.clothingSize) ||
    cleanRawValue(talent.manequim) ||
    cleanRawValue(attrs.manequim);
  const rawEyes =
    cleanRawValue(info.olhos) ||
    cleanRawValue(attrs.eyesLabel) ||
    cleanRawValue(meas.eyes) ||
    cleanRawValue(attrs.eyes);
  const rawHair =
    cleanRawValue(info.cabelo) ||
    cleanRawValue(attrs.hairLabel) ||
    cleanRawValue(meas.hairColor) ||
    cleanRawValue(attrs.hairColor);
  const rawLanguages =
    cleanRawValue(info.idiomas) ||
    attrs.languagesLabel ||
    personal.languages;
  const rawCategory =
    cleanRawValue(talent.category) || cleanRawValue(info.categorias);

  const candidates = [
    {
      id: 'height',
      label: 'HEIGHT',
      uiLabel: 'Altura',
      value: heightCm ? formatHeightFromCm(heightCm, cfg.length) : '',
    },
    {
      id: 'bust',
      label: male ? 'CHEST' : 'BUST',
      uiLabel: male ? 'Tórax' : 'Busto',
      value: bustCm ? formatBodyCm(bustCm, cfg.length) : '',
    },
    {
      id: 'waist',
      label: 'WAIST',
      uiLabel: 'Cintura',
      value: waistCm ? formatBodyCm(waistCm, cfg.length) : '',
    },
    {
      id: 'hips',
      label: 'HIPS',
      uiLabel: 'Quadril',
      value: hipsCm ? formatBodyCm(hipsCm, cfg.length) : '',
    },
    {
      id: 'weight',
      label: 'WEIGHT',
      uiLabel: 'Peso',
      value: weightKg ? formatWeightFromKg(weightKg, cfg.weight) : '',
    },
    {
      id: 'dress',
      label: male ? 'SUIT' : 'DRESS',
      uiLabel: male ? 'Terno / Manequim' : 'Manequim',
      value: translateDressToEnglish(rawDress),
    },
    {
      id: 'shoes',
      label: 'SHOES',
      uiLabel: 'Sapato',
      value: rawShoes ? formatShoeSize(rawShoes, cfg.shoes, male) : '',
    },
    {
      id: 'eyes',
      label: 'EYES',
      uiLabel: 'Olhos',
      value: translateEyesToEnglish(rawEyes),
    },
    {
      id: 'hair',
      label: 'HAIR',
      uiLabel: 'Cabelo',
      value: translateHairToEnglish(rawHair),
    },
    {
      id: 'languages',
      label: 'LANGUAGES',
      uiLabel: 'Idiomas',
      value: translateLanguagesToEnglish(rawLanguages),
    },
    {
      id: 'category',
      label: 'CATEGORY',
      uiLabel: 'Categoria',
      value: translateCategoryToEnglish(rawCategory),
    },
  ];

  const allSpecs = candidates.filter((item) => Boolean(item.value));

  return {
    allSpecs,
    defaultSelectedIds: [...DEFAULT_SELECTED_SPEC_IDS],
    isMale: male,
  };
}
