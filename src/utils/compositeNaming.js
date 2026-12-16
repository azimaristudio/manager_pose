import { stripEmojis } from './fichaValidation.js';

const LOWERCASE_PARTICLES = new Set([
  'da',
  'de',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'a',
  'o',
  'as',
  'os',
]);

const PRESERVED_UPPERCASE_TAGS = new Set([
  'EN',
  'PT',
  'PT-BR',
  'EN-US',
  'BR',
  'US',
  'UK',
  'EU',
  'SP',
  'RJ',
  'VIP',
  'SPFW',
  'NYFW',
  'PDF',
  'PNG',
  'JPG',
]);

const FORCE_UPPERCASE_TAGS = new Set(['EN', 'PT', 'PT-BR', 'EN-US']);

function capitalizeSegment(segment) {
  if (!segment) return '';
  return segment.charAt(0).toLocaleUpperCase('pt-BR') + segment.slice(1);
}

/**
 * Normalizes a composite name with emoji stripping and PT-BR Title Case,
 * preserving lowercase Portuguese particles after the first word,
 * handling leading/trailing brackets/parentheses, and keeping language/short
 * tags (EN, PT, PT-BR, EN-US, VIP, etc.) uppercase.
 */
export function normalizeCompositeName(rawValue) {
  if (rawValue === null || rawValue === undefined) return '';

  const cleaned = stripEmojis(rawValue).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((token, index) => {
      const match = token.match(/^([([{]*)(.*?)([)\]}.,;:!?]*)$/);
      if (!match) return token;

      const [, prefix, core, suffix] = match;
      if (!core) return token;

      const upperCore = core.toLocaleUpperCase('pt-BR');
      if (FORCE_UPPERCASE_TAGS.has(upperCore)) {
        return `${prefix}${upperCore}${suffix}`;
      }
      if (core === upperCore && PRESERVED_UPPERCASE_TAGS.has(upperCore)) {
        return `${prefix}${upperCore}${suffix}`;
      }

      const lowerCore = core.toLocaleLowerCase('pt-BR');
      if (
        index > 0 &&
        !prefix &&
        LOWERCASE_PARTICLES.has(lowerCore)
      ) {
        return `${lowerCore}${suffix}`;
      }

      const formattedCore = lowerCore
        .split('-')
        .map(capitalizeSegment)
        .join('-');

      return `${prefix}${formattedCore}${suffix}`;
    })
    .join(' ');
}

/**
 * Resolves the display name of a composite entry across legacy and new keys.
 */
export function resolveCompositeName(entry, fallback = 'Composite') {
  if (entry && typeof entry === 'object') {
    const candidates = [
      entry.compositeName,
      entry.name,
      entry.title,
      entry.label,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim();
      }
    }
  }
  return fallback;
}

/**
 * Generates a unique default composite name reflecting the card language
 * (e.g., "Composite (EN)", "Composite (PT)", "Composite (EN) #2").
 */
export function buildDefaultCompositeName({
  cardLanguage = 'en',
  existingComposites = [],
} = {}) {
  const langTag = cardLanguage === 'pt' ? 'PT' : 'EN';
  const baseName = `Composite (${langTag})`;

  const existingSet = new Set(
    (Array.isArray(existingComposites) ? existingComposites : [])
      .map((item) => resolveCompositeName(item, '').toLowerCase())
      .filter(Boolean)
  );

  if (!existingSet.has(baseName.toLowerCase())) {
    return baseName;
  }

  let idx = 2;
  while (existingSet.has(`${baseName} #${idx}`.toLowerCase())) {
    idx += 1;
  }
  return `${baseName} #${idx}`;
}
