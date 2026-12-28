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

const BRAZILIAN_CITY_ACCENT_MAP = {
  'sao paulo': 'São Paulo',
  belem: 'Belém',
  brasilia: 'Brasília',
  florianopolis: 'Florianópolis',
  goiania: 'Goiânia',
  'joao pessoa': 'João Pessoa',
  maceio: 'Maceió',
  niteroi: 'Niterói',
  'sao luis': 'São Luís',
  vitoria: 'Vitória',
  cuiaba: 'Cuiabá',
  macapa: 'Macapá',
  'ribeirao preto': 'Ribeirão Preto',
  uberlandia: 'Uberlândia',
  'sao jose dos campos': 'São José dos Campos',
  'sao bernardo do campo': 'São Bernardo do Campo',
  'sao caetano do sul': 'São Caetano do Sul',
  'balneario camboriu': 'Balneário Camboriú',
  'foz do iguacu': 'Foz do Iguaçu',
  petropolis: 'Petrópolis',
  teresopolis: 'Teresópolis',
  marilia: 'Marília',
};

function capitalizeSegment(segment) {
  if (!segment) return '';
  return (
    segment.charAt(0).toLocaleUpperCase('pt-BR') +
    segment.slice(1)
  );
}

const PRESERVED_ACRONYMS = new Set([
  'MEI',
  'LTDA',
  'S/A',
  'SA',
  'TV',
  'CNPJ',
  'CPF',
  'PIX',
  'NF',
  'DRT',
  'VIP',
  'SP',
  'RJ',
  'MG',
  'PR',
  'RS',
  'SC',
  'BA',
  'DF',
  'NYC',
]);

/**
 * Core PT-BR Title Case formatter shared by formatTitleCase and toBrazilianTitleCase.
 */
function formatTitleCaseCore(
  value,
  { preserveAcronyms = true, restoreCityAccents = false } = {}
) {
  if (value === null || value === undefined) return '';

  const cleaned = stripEmojis(String(value)).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  if (restoreCityAccents) {
    const accentLookupKey = cleaned
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (BRAZILIAN_CITY_ACCENT_MAP[accentLookupKey]) {
      return BRAZILIAN_CITY_ACCENT_MAP[accentLookupKey];
    }
  }

  const hasLowercase =
    preserveAcronyms && cleaned !== cleaned.toLocaleUpperCase('pt-BR');

  return cleaned
    .split(' ')
    .map((word, index) => {
      const upper = word.toLocaleUpperCase('pt-BR');
      const lower = word.toLocaleLowerCase('pt-BR');

      if (preserveAcronyms && PRESERVED_ACRONYMS.has(upper)) {
        return upper;
      }
      if (index > 0 && LOWERCASE_PARTICLES.has(lower)) {
        return lower;
      }
      if (
        preserveAcronyms &&
        hasLowercase &&
        word.length >= 2 &&
        word.length <= 3 &&
        /^[A-ZÀ-ÖØ-Þ]+$/.test(word)
      ) {
        return word;
      }

      return lower
        .split('-')
        .map(capitalizeSegment)
        .join('-');
    })
    .join(' ');
}

/**
 * Formats talent, client, and supplier names using PT-BR Title Case conventions:
 * strips emojis, collapses whitespace, keeps short Portuguese connectors lowercase
 * after the first word, capitalizes hyphenated segments, and preserves known acronyms
 * (or 2-3 letter uppercase acronyms in mixed-case inputs).
 */
export function formatTitleCase(value, options) {
  return formatTitleCaseCore(value, {
    preserveAcronyms: true,
    restoreCityAccents: false,
    ...options,
  });
}

/**
 * Formats a proper noun or city name using PT-BR Title Case conventions,
 * stripping emojis, collapsing extra whitespace, preserving lowercase
 * Portuguese particles after the first word, handling hyphenated names,
 * and restoring accents on common Brazilian city names.
 */
export function toBrazilianTitleCase(value, options) {
  return formatTitleCaseCore(value, {
    preserveAcronyms: false,
    restoreCityAccents: true,
    ...options,
  });
}

/**
 * Normalizes a Brazilian state UF (2-letter code uppercased) or falls back
 * to PT-BR Title Case for full state names.
 */
export function normalizeStateUF(uf) {
  if (uf === null || uf === undefined) return '';

  const cleaned = stripEmojis(uf).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  if (/^[a-zA-Z]{2}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }

  return toBrazilianTitleCase(cleaned);
}

/**
 * Non-destructively normalizes proper-noun fields in talent formData
 * before persisting to Firestore, leaving emails, URLs, social handles,
 * PIX keys, IDs, phone numbers, and free-text notes untouched.
 */
export function normalizeTalentFormProperNouns(formData) {
  if (!formData || typeof formData !== 'object') return formData;

  const next = { ...formData };

  if (next.personal && typeof next.personal === 'object') {
    const p = { ...next.personal };

    if (typeof p.stageName === 'string') p.stageName = toBrazilianTitleCase(p.stageName);
    if (typeof p.fullName === 'string') p.fullName = toBrazilianTitleCase(p.fullName);
    if (typeof p.birthCity === 'string') p.birthCity = toBrazilianTitleCase(p.birthCity);
    if (typeof p.city === 'string') p.city = toBrazilianTitleCase(p.city);
    if (typeof p.neighborhood === 'string') p.neighborhood = toBrazilianTitleCase(p.neighborhood);
    if (typeof p.street === 'string') p.street = toBrazilianTitleCase(p.street);
    if (typeof p.currentAddress === 'string') {
      p.currentAddress = toBrazilianTitleCase(p.currentAddress);
    }
    if (typeof p.state === 'string') p.state = normalizeStateUF(p.state);

    if (typeof p.nationality === 'string') {
      const trimmedNat = p.nationality.trim();
      p.nationality = /^[A-Z]{2}$/.test(trimmedNat)
        ? trimmedNat
        : toBrazilianTitleCase(p.nationality);
    }

    if (Array.isArray(p.relatedContacts)) {
      p.relatedContacts = p.relatedContacts.map((contact) => {
        if (!contact || typeof contact !== 'object') return contact;
        return typeof contact.name === 'string'
          ? { ...contact, name: toBrazilianTitleCase(contact.name) }
          : contact;
      });
    }

    next.personal = p;
  }

  if (Array.isArray(next.emergencyContacts)) {
    next.emergencyContacts = next.emergencyContacts.map((contact) => {
      if (!contact || typeof contact !== 'object') return contact;
      return typeof contact.name === 'string'
        ? { ...contact, name: toBrazilianTitleCase(contact.name) }
        : contact;
    });
  }

  if (next.paymentInfo && typeof next.paymentInfo === 'object') {
    const pay = { ...next.paymentInfo };
    if (typeof pay.pixHolderName === 'string') {
      pay.pixHolderName = toBrazilianTitleCase(pay.pixHolderName);
    }
    if (typeof pay.holderName === 'string') {
      pay.holderName = toBrazilianTitleCase(pay.holderName);
    }
    if (pay.pix && typeof pay.pix === 'object') {
      pay.pix = {
        ...pay.pix,
        ...(typeof pay.pix.holderName === 'string'
          ? { holderName: toBrazilianTitleCase(pay.pix.holderName) }
          : {}),
      };
    }
    if (pay.bank && typeof pay.bank === 'object') {
      pay.bank = {
        ...pay.bank,
        ...(typeof pay.bank.holderName === 'string'
          ? { holderName: toBrazilianTitleCase(pay.bank.holderName) }
          : {}),
      };
    }
    next.paymentInfo = pay;
  }

  if (Array.isArray(next.bankAccounts)) {
    next.bankAccounts = next.bankAccounts.map((acc) => {
      if (!acc || typeof acc !== 'object') return acc;
      return typeof acc.beneficiary === 'string'
        ? { ...acc, beneficiary: toBrazilianTitleCase(acc.beneficiary) }
        : acc;
    });
  }

  return next;
}
