export const DEFAULT_CARD_LANGUAGE = 'en';

export const DEFAULT_UNIT_CONFIG = {
  preset: 'metric',
  length: 'cm',
  weight: 'kg',
  shoes: 'BR',
};

export const UNIT_PRESETS = {
  metric: { preset: 'metric', length: 'cm', weight: 'kg', shoes: 'BR' },
  imperial: { preset: 'imperial', length: 'imperial', weight: 'lbs', shoes: 'US' },
  dual: { preset: 'dual', length: 'both', weight: 'both', shoes: 'US_BR' },
};

export const DEFAULT_SELECTED_SPEC_IDS = [
  'height',
  'bust',
  'waist',
  'hips',
  'shoes',
  'dress',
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

export function formatDressSize(raw, language = 'en') {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const upper = clean.toUpperCase().replace(/\s*BR\s*$/i, '').trim();
  const lang = normalizeSpecLanguage(language);
  if (lang === 'pt') {
    const ptMap = {
      XS: 'PP',
      S: 'P',
      M: 'M',
      L: 'G',
      XL: 'GG',
      XXL: 'XG',
    };
    return ptMap[upper] || upper;
  }
  const enMap = {
    PP: 'XS',
    P: 'S',
    M: 'M',
    G: 'L',
    GG: 'XL',
    XG: 'XXL',
  };
  return enMap[upper] || upper;
}

export function translateDressToEnglish(raw) {
  return formatDressSize(raw, 'en');
}

export function translateEyesToPortuguese(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if ((norm.includes('castanho') && norm.includes('escuro')) || norm === 'dark_brown' || norm === 'dark brown') {
    return 'Castanho Escuro';
  }
  if ((norm.includes('castanho') && norm.includes('claro')) || norm === 'light_brown' || norm === 'light brown') {
    return 'Castanho Claro';
  }
  if (norm.includes('castanho') || norm === 'brown') return 'Castanho';
  if (norm.includes('verde') || norm === 'green') return 'Verde';
  if (norm.includes('azul') || norm.includes('azuis') || norm === 'blue') return 'Azul';
  if (norm === 'mel' || norm.includes('avela') || norm === 'hazel') return 'Mel';
  if (norm.includes('preto') || norm === 'black') return 'Preto';
  if (norm.includes('cinza') || norm === 'gray' || norm === 'grey') return 'Cinza';

  return clean;
}

export function translateHairToPortuguese(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm.includes('preto') || norm === 'black') return 'Preto';
  if ((norm.includes('castanho') && norm.includes('escuro')) || norm === 'dark_brown' || norm === 'dark brown') {
    return 'Castanho Escuro';
  }
  if ((norm.includes('castanho') && norm.includes('claro')) || norm === 'light_brown' || norm === 'light brown') {
    return 'Castanho Claro';
  }
  if (norm.includes('castanho') || norm === 'brown') return 'Castanho';
  if (norm.includes('loiro') || norm.includes('louro') || norm === 'blonde' || norm === 'blond') {
    return 'Loiro';
  }
  if (norm.includes('ruivo') || norm === 'red' || norm === 'ginger') return 'Ruivo';
  if (norm.includes('grisalho') || norm === 'gray' || norm === 'grey') return 'Grisalho';
  if (norm.includes('platinado') || norm === 'platinum') return 'Platinado';
  if (norm.includes('colorido') || norm.includes('fantasia') || norm === 'colored' || norm.includes('dyed')) {
    return 'Colorido';
  }
  if (norm.includes('branco') || norm === 'white') return 'Branco';
  if (norm.includes('careca') || norm.includes('calvo') || norm === 'bald') return 'Careca';

  return clean;
}

function translateSingleCategoryToPortuguese(rawToken) {
  const clean = cleanRawValue(rawToken);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm === 'modelo' || norm === 'model') return 'Modelo';
  if (norm === 'atriz' || norm === 'actress') return 'Atriz';
  if (norm === 'ator' || norm === 'actor') return 'Ator';
  if (norm.includes('influenciador') || norm.includes('digital')) {
    return 'Influenciador Digital';
  }
  if (norm.includes('celebridade') || norm === 'celebrity') return 'Celebridade';
  if (norm.includes('figurante') || norm.includes('background')) {
    return 'Figurante';
  }

  return clean;
}

export function translateCategoryToPortuguese(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  if (clean.includes(',')) {
    const parts = clean
      .split(',')
      .map((part) => translateSingleCategoryToPortuguese(part))
      .filter(Boolean);
    return Array.from(new Set(parts)).join(', ');
  }
  return translateSingleCategoryToPortuguese(clean);
}

const PORTUGUESE_LANGUAGE_MAP = {
  pt: 'Português',
  portugues: 'Português',
  portuguese: 'Português',
  en: 'Inglês',
  ingles: 'Inglês',
  english: 'Inglês',
  es: 'Espanhol',
  espanhol: 'Espanhol',
  spanish: 'Espanhol',
  fr: 'Francês',
  frances: 'Francês',
  french: 'Francês',
  it: 'Italiano',
  italiano: 'Italiano',
  italian: 'Italiano',
  de: 'Alemão',
  alemao: 'Alemão',
  german: 'Alemão',
  jp: 'Japonês',
  ja: 'Japonês',
  japones: 'Japonês',
  japanese: 'Japonês',
  zh: 'Mandarim',
  mandarim: 'Mandarim',
  chines: 'Mandarim',
  mandarin: 'Mandarim',
};

export function translateLanguagesToPortuguese(raw) {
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
    const pt = PORTUGUESE_LANGUAGE_MAP[norm] || stripped;
    if (!seen.has(pt.toLowerCase())) {
      seen.add(pt.toLowerCase());
      translated.push(pt);
    }
  });

  return translated.join(', ');
}

export function normalizeSpecLanguage(language = DEFAULT_CARD_LANGUAGE) {
  const norm = String(language || '').trim().toLowerCase();
  if (norm === 'pt' || norm === 'pt-br') return 'pt';
  if (norm === 'es' || norm === 'es-419' || norm === 'es-es') return 'es';
  return 'en';
}

export function translateEyesToSpanish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if ((norm.includes('castanho') && norm.includes('escuro')) || norm === 'dark_brown' || norm === 'dark brown' || norm === 'castano oscuro') {
    return 'Castaño Oscuro';
  }
  if ((norm.includes('castanho') && norm.includes('claro')) || norm === 'light_brown' || norm === 'light brown' || norm === 'castano claro') {
    return 'Castaño Claro';
  }
  if (norm.includes('castanho') || norm === 'brown' || norm === 'castano') return 'Castaño';
  if (norm.includes('verde') || norm === 'green') return 'Verde';
  if (norm.includes('azul') || norm.includes('azuis') || norm === 'blue') return 'Azul';
  if (norm === 'mel' || norm.includes('avela') || norm === 'hazel' || norm === 'miel') return 'Miel';
  if (norm.includes('preto') || norm === 'black' || norm === 'negro') return 'Negro';
  if (norm.includes('cinza') || norm === 'gray' || norm === 'grey' || norm === 'gris') return 'Gris';

  return clean;
}

export function translateHairToSpanish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm.includes('preto') || norm === 'black' || norm === 'negro') return 'Negro';
  if ((norm.includes('castanho') && norm.includes('escuro')) || norm === 'dark_brown' || norm === 'dark brown' || norm === 'castano oscuro') {
    return 'Castaño Oscuro';
  }
  if ((norm.includes('castanho') && norm.includes('claro')) || norm === 'light_brown' || norm === 'light brown' || norm === 'castano claro') {
    return 'Castaño Claro';
  }
  if (norm.includes('castanho') || norm === 'brown' || norm === 'castano') return 'Castaño';
  if (norm.includes('loiro') || norm.includes('louro') || norm === 'blonde' || norm === 'blond' || norm === 'rubio') {
    return 'Rubio';
  }
  if (norm.includes('ruivo') || norm === 'red' || norm === 'ginger' || norm === 'pelirrojo') return 'Pelirrojo';
  if (norm.includes('grisalho') || norm === 'gray' || norm === 'grey' || norm === 'canoso') return 'Canoso';
  if (norm.includes('platinado') || norm === 'platinum' || norm === 'platino') return 'Platino';
  if (norm.includes('colorido') || norm.includes('fantasia') || norm === 'colored' || norm === 'dyed' || norm === 'tenido') {
    return 'Teñido';
  }
  if (norm.includes('branco') || norm === 'white' || norm === 'blanco') return 'Blanco';
  if (norm.includes('careca') || norm.includes('calvo') || norm === 'bald') return 'Calvo';

  return clean;
}

function translateSingleCategoryToSpanish(rawToken) {
  const clean = cleanRawValue(rawToken);
  if (!clean) return '';
  const norm = normalizeLookup(clean);

  if (norm === 'modelo' || norm === 'model') return 'Modelo';
  if (norm === 'atriz' || norm === 'actress' || norm === 'actriz') return 'Actriz';
  if (norm === 'ator' || norm === 'actor') return 'Actor';
  if (norm.includes('influenciador') || norm.includes('digital') || norm.includes('creador')) {
    return 'Creador Digital';
  }
  if (norm.includes('celebridade') || norm === 'celebrity' || norm === 'celebridad') return 'Celebridad';
  if (norm.includes('figurante') || norm.includes('background') || norm === 'extra') {
    return 'Extra';
  }

  return clean;
}

export function translateCategoryToSpanish(raw) {
  const clean = cleanRawValue(raw);
  if (!clean) return '';
  if (clean.includes(',')) {
    const parts = clean
      .split(',')
      .map((part) => translateSingleCategoryToSpanish(part))
      .filter(Boolean);
    return Array.from(new Set(parts)).join(', ');
  }
  return translateSingleCategoryToSpanish(clean);
}

const SPANISH_LANGUAGE_MAP = {
  pt: 'Portugués',
  portugues: 'Portugués',
  portuguese: 'Portugués',
  en: 'Inglés',
  ingles: 'Inglés',
  english: 'Inglés',
  es: 'Español',
  espanhol: 'Español',
  espanol: 'Español',
  spanish: 'Español',
  fr: 'Francés',
  frances: 'Francés',
  french: 'Francés',
  it: 'Italiano',
  italiano: 'Italiano',
  italian: 'Italiano',
  de: 'Alemán',
  alemao: 'Alemán',
  aleman: 'Alemán',
  german: 'Alemán',
  jp: 'Japonés',
  ja: 'Japonés',
  japones: 'Japonés',
  japanese: 'Japonés',
  zh: 'Mandarín',
  mandarim: 'Mandarín',
  mandarin: 'Mandarín',
  chines: 'Mandarín',
};

export function translateLanguagesToSpanish(raw) {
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
    const es = SPANISH_LANGUAGE_MAP[norm] || stripped;
    if (!seen.has(es.toLowerCase())) {
      seen.add(es.toLowerCase());
      translated.push(es);
    }
  });

  return translated.join(', ');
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

export function formatShoeSize(raw, shoesMode = 'BR', isMale = false) {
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
  if (shoesMode === 'US_BR') return us > 0 ? `US ${us} / BR ${br}` : `BR ${br}`;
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

export function buildCompositeSpecs(
  talent,
  unitConfig = DEFAULT_UNIT_CONFIG,
  language = DEFAULT_CARD_LANGUAGE
) {
  const cfg = {
    ...DEFAULT_UNIT_CONFIG,
    ...(unitConfig || {}),
  };
  const lang = normalizeSpecLanguage(language);
  const isPt = lang === 'pt';
  const isEs = lang === 'es';
  const male = isMaleTalent(talent);

  if (!talent) {
    const demoSpecs = [
      {
        id: 'height',
        label: isPt ? 'ALTURA' : isEs ? 'ALTURA' : 'HEIGHT',
        uiLabel: 'Altura',
        value: formatHeightFromCm(178, cfg.length),
      },
      {
        id: 'bust',
        label: isPt ? 'BUSTO' : isEs ? 'BUSTO' : 'BUST',
        uiLabel: 'Busto',
        value: formatBodyCm(84, cfg.length),
      },
      {
        id: 'waist',
        label: isPt ? 'CINTURA' : isEs ? 'CINTURA' : 'WAIST',
        uiLabel: 'Cintura',
        value: formatBodyCm(60, cfg.length),
      },
      {
        id: 'hips',
        label: isPt ? 'QUADRIL' : isEs ? 'CADERA' : 'HIPS',
        uiLabel: 'Quadril',
        value: formatBodyCm(89, cfg.length),
      },
      {
        id: 'weight',
        label: isPt ? 'PESO' : isEs ? 'PESO' : 'WEIGHT',
        uiLabel: 'Peso',
        value: formatWeightFromKg(55, cfg.weight),
      },
      {
        id: 'dress',
        label: isPt ? 'MANEQUIM' : isEs ? 'TALLA' : 'DRESS',
        uiLabel: 'Manequim',
        value: '36',
      },
      {
        id: 'shoes',
        label: isPt ? 'SAPATO' : isEs ? 'CALZADO' : 'SHOES',
        uiLabel: 'Sapato',
        value: formatShoeSize('37 BR', cfg.shoes, false),
      },
      {
        id: 'eyes',
        label: isPt ? 'OLHOS' : isEs ? 'OJOS' : 'EYES',
        uiLabel: 'Olhos',
        value: isPt ? 'Castanho' : isEs ? 'Castaño' : 'Brown',
      },
      {
        id: 'hair',
        label: isPt ? 'CABELO' : isEs ? 'CABELLO' : 'HAIR',
        uiLabel: 'Cabelo',
        value: isPt ? 'Castanho' : isEs ? 'Castaño' : 'Brown',
      },
      {
        id: 'languages',
        label: isPt ? 'IDIOMAS' : isEs ? 'IDIOMAS' : 'LANGUAGES',
        uiLabel: 'Idiomas',
        value: isPt ? 'Português, Inglês' : isEs ? 'Portugués, Inglés' : 'Portuguese, English',
      },
      {
        id: 'category',
        label: isPt ? 'CATEGORIA' : isEs ? 'CATEGORÍA' : 'CATEGORY',
        uiLabel: 'Categoria',
        value: isPt || isEs ? 'Modelo' : 'Model',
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
    cleanRawValue(talent.manequim) ||
    cleanRawValue(talent.dressSize) ||
    cleanRawValue(talent.mannequin) ||
    cleanRawValue(talent.clothingSize) ||
    cleanRawValue(meas.mannequin) ||
    cleanRawValue(meas.manequim) ||
    cleanRawValue(meas.dressSize) ||
    cleanRawValue(meas.clothingSize) ||
    cleanRawValue(attrs.manequim) ||
    cleanRawValue(attrs.dressSize) ||
    cleanRawValue(attrs.mannequin) ||
    cleanRawValue(attrs.clothingSize) ||
    cleanRawValue(info.manequim) ||
    cleanRawValue(info.dressSize);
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
      label: isPt ? 'ALTURA' : isEs ? 'ALTURA' : 'HEIGHT',
      uiLabel: 'Altura',
      value: heightCm ? formatHeightFromCm(heightCm, cfg.length) : '',
    },
    {
      id: 'bust',
      label: isPt
        ? male ? 'TÓRAX' : 'BUSTO'
        : isEs
        ? male ? 'PECHO' : 'BUSTO'
        : male ? 'CHEST' : 'BUST',
      uiLabel: male ? 'Tórax' : 'Busto',
      value: bustCm ? formatBodyCm(bustCm, cfg.length) : '',
    },
    {
      id: 'waist',
      label: isPt ? 'CINTURA' : isEs ? 'CINTURA' : 'WAIST',
      uiLabel: 'Cintura',
      value: waistCm ? formatBodyCm(waistCm, cfg.length) : '',
    },
    {
      id: 'hips',
      label: isPt ? 'QUADRIL' : isEs ? 'CADERA' : 'HIPS',
      uiLabel: 'Quadril',
      value: hipsCm ? formatBodyCm(hipsCm, cfg.length) : '',
    },
    {
      id: 'weight',
      label: isPt ? 'PESO' : isEs ? 'PESO' : 'WEIGHT',
      uiLabel: 'Peso',
      value: weightKg ? formatWeightFromKg(weightKg, cfg.weight) : '',
    },
    {
      id: 'dress',
      label: isPt
        ? 'MANEQUIM'
        : isEs
        ? 'TALLA'
        : male ? 'SUIT' : 'DRESS',
      uiLabel: male ? 'Terno / Manequim' : 'Manequim',
      value: formatDressSize(rawDress, lang),
    },
    {
      id: 'shoes',
      label: isPt ? 'SAPATO' : isEs ? 'CALZADO' : 'SHOES',
      uiLabel: 'Sapato',
      value: rawShoes ? formatShoeSize(rawShoes, cfg.shoes, male) : '',
    },
    {
      id: 'eyes',
      label: isPt ? 'OLHOS' : isEs ? 'OJOS' : 'EYES',
      uiLabel: 'Olhos',
      value: isPt
        ? translateEyesToPortuguese(rawEyes)
        : isEs
        ? translateEyesToSpanish(rawEyes)
        : translateEyesToEnglish(rawEyes),
    },
    {
      id: 'hair',
      label: isPt ? 'CABELO' : isEs ? 'CABELLO' : 'HAIR',
      uiLabel: 'Cabelo',
      value: isPt
        ? translateHairToPortuguese(rawHair)
        : isEs
        ? translateHairToSpanish(rawHair)
        : translateHairToEnglish(rawHair),
    },
    {
      id: 'languages',
      label: isPt ? 'IDIOMAS' : isEs ? 'IDIOMAS' : 'LANGUAGES',
      uiLabel: 'Idiomas',
      value: isPt
        ? translateLanguagesToPortuguese(rawLanguages)
        : isEs
        ? translateLanguagesToSpanish(rawLanguages)
        : translateLanguagesToEnglish(rawLanguages),
    },
    {
      id: 'category',
      label: isPt ? 'CATEGORIA' : isEs ? 'CATEGORÍA' : 'CATEGORY',
      uiLabel: 'Categoria',
      value: isPt
        ? translateCategoryToPortuguese(rawCategory)
        : isEs
        ? translateCategoryToSpanish(rawCategory)
        : translateCategoryToEnglish(rawCategory),
    },
  ];

  const allSpecs = candidates.filter((item) => Boolean(item.value));

  return {
    allSpecs,
    defaultSelectedIds: [...DEFAULT_SELECTED_SPEC_IDS],
    isMale: male,
  };
}
