export const NAME_REGEX = /^[\p{L}\s'-]+$/u;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Safe Unicode emoji regex: NEVER use bare \p{Emoji}, which matches 0-9, #, and *.
const EMOJI_STRIP_REGEX =
  /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F000}-\u{1FAFF}]|[\u{1F1E6}-\u{1F1FF}]|[\u2600-\u27BF]|[\u{1F3FB}-\u{1F3FF}]|[\u200D\uFE0E\uFE0F\u20E3])/gu;

export function stripEmojis(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(EMOJI_STRIP_REGEX, '');
}

export function containsEmoji(value) {
  return stripEmojis(value) !== String(value ?? '');
}

export function deepStripEmojis(value) {
  if (typeof value === 'string') return stripEmojis(value);
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (
    value instanceof Date ||
    (typeof File !== 'undefined' &&
      (value instanceof File || value instanceof Blob))
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(deepStripEmojis);
  }
  const out = {};
  Object.keys(value).forEach((key) => {
    out[key] = deepStripEmojis(value[key]);
  });
  return out;
}

export function getTodayIsoLocal() {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function sanitizeNameValue(raw = '') {
  const str = String(raw || '');
  const sanitized = str.replace(/[^\p{L}\s'-]/gu, '');
  return {
    sanitized,
    hadInvalidChars: sanitized !== str,
  };
}

export function validateNameField(value, { required = false } = {}) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return required ? 'Campo obrigatório.' : '';
  }
  if (!NAME_REGEX.test(trimmed)) {
    return 'Use apenas letras (sem números ou emojis).';
  }
  return '';
}

export function validateEmailField(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return 'Informe seu e-mail.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Digite um e-mail válido (ex.: nome@dominio.com).';
  }
  return '';
}

export function validateBirthDateField(value, { required = false } = {}) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return required ? 'Campo obrigatório.' : '';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return 'Informe uma data de nascimento válida.';
  }
  if (trimmed > getTodayIsoLocal()) {
    return 'A data de nascimento não pode estar no futuro.';
  }
  if (trimmed < '1920-01-01') {
    return 'Informe uma data de nascimento válida (a partir de 1920).';
  }
  return '';
}

export function isValidCPF(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(digits[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(digits[10]);
}

export function isValidCNPJ(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(digits[i]) * weights1[i];
  }
  let remainder = sum % 11;
  const digit1 = remainder < 2 ? 0 : 11 - remainder;
  if (digit1 !== Number(digits[12])) return false;

  sum = 0;
  for (let i = 0; i < 13; i += 1) {
    sum += Number(digits[i]) * weights2[i];
  }
  remainder = sum % 11;
  const digit2 = remainder < 2 ? 0 : 11 - remainder;
  return digit2 === Number(digits[13]);
}

export function validateCpfField(value, { required = false } = {}) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) {
    return required ? 'Campo obrigatório.' : '';
  }
  if (digits.length !== 11) {
    return 'Informe um CPF válido (11 dígitos).';
  }
  if (!isValidCPF(digits)) {
    return 'CPF inválido. Verifique os dígitos.';
  }
  return '';
}

export function formatCnpjMask(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function validateCnpjField(value, { required = false } = {}) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) {
    return required ? 'Informe o CNPJ da empresa.' : '';
  }
  if (digits.length !== 14) {
    return 'Informe um CNPJ válido (14 dígitos).';
  }
  if (!isValidCNPJ(digits)) {
    return 'CNPJ inválido. Verifique os dígitos.';
  }
  return '';
}

export function validatePhoneField(value, { required = false } = {}) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) {
    return required ? 'Informe o telefone com DDD.' : '';
  }
  if (digits.length < 10 || digits.length > 11) {
    return 'Informe um telefone válido com DDD.';
  }
  return '';
}

export function sanitizeSocialHandle(raw = '') {
  let clean = stripEmojis(raw).trim();
  if (!clean) return '';
  clean = clean.replace(
    /^https?:\/\/(?:www\.)?(?:instagram\.com|instagr\.am|tiktok\.com)\//i,
    ''
  );
  clean = clean.split(/[?#]/)[0];
  clean = clean.replace(/\/+$/, '');
  clean = clean.replace(/^@+/, '');
  clean = clean.replace(/\s+/g, '');
  clean = clean.replace(/[^a-zA-Z0-9._]/g, '');
  return clean;
}

export function isEmergencyContactComplete(contact) {
  if (!contact || typeof contact !== 'object') return false;
  const hasRelation = Boolean(String(contact.relation || '').trim());
  const nameValid =
    validateNameField(contact.name, { required: true }) === '';
  const phoneValid =
    validatePhoneField(contact.phone, { required: true }) === '';
  return hasRelation && nameValid && phoneValid;
}

export function maskSensitiveValue(val = '') {
  const str = String(val || '').trim();
  if (!str) return '—';
  if (str.length <= 4) return str;
  const visible = str.slice(-4);
  return `${'•'.repeat(Math.min(8, str.length - 4))}${visible}`;
}

export function formatRgMask(raw = '') {
  const upper = stripEmojis(raw).toUpperCase().replace(/[^0-9X]/g, '');
  if (!upper) return '';

  const hasTrailingX = upper.endsWith('X');
  if (hasTrailingX) {
    const digits = upper.slice(0, -1).replace(/\D/g, '').slice(0, 8);
    if (!digits) return '';
    if (digits.length <= 2) return `${digits}-X`;
    if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}-X`;
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}-X`;
  }

  const digits = upper.replace(/\D/g, '').slice(0, 10);
  if (!digits) return '';
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}-${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}-${digits.slice(8, 10)}`;
}

export function validateRgField(value, { required = false } = {}) {
  const rawClean = stripEmojis(value).trim().toUpperCase();
  if (!rawClean) {
    return required ? 'Campo obrigatório.' : '';
  }
  const compact = rawClean.replace(/[.\-\s]/g, '');
  if (!/^\d+X?$/.test(compact)) {
    return 'Informe um RG válido (apenas números e, se houver, X no final).';
  }
  if (compact.length < 7) {
    return 'Informe um RG válido (mínimo 7 dígitos).';
  }
  if (compact.length > 10) {
    return 'Informe um RG válido (máximo 10 caracteres).';
  }
  return '';
}

export function formatBankAgencyMask(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 5);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function formatBankAccountMask(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 12);
  if (digits.length <= 1) return digits;
  return `${digits.slice(0, -1)}-${digits.slice(-1)}`;
}

export function formatCpfCnpjMask(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) {
      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function validateCpfCnpjField(value, { required = false } = {}) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) {
    return required ? 'Informe o CPF ou CNPJ do titular.' : '';
  }
  if (digits.length === 11) {
    return isValidCPF(digits) ? '' : 'CPF inválido. Verifique os dígitos.';
  }
  if (digits.length === 14) {
    return isValidCNPJ(digits) ? '' : 'CNPJ inválido. Verifique os dígitos.';
  }
  return 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.';
}

export function normalizePhoneForComparison(phone, ddi = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const ddiDigits = String(ddi || '').replace(/\D/g, '');
  const isBrazil = !ddiDigits || ddiDigits === '55';
  if (isBrazil) {
    if (
      (digits.length === 12 || digits.length === 13) &&
      digits.startsWith('55')
    ) {
      digits = digits.slice(2);
    }
    return digits;
  }
  return digits.startsWith(ddiDigits) ? digits : `${ddiDigits}${digits}`;
}

const MIN_COMPARABLE_PHONE_DIGITS = 10;

export const PERSONAL_PHONE_CONFLICT_MESSAGE =
  'Este número já foi adicionado como seu telefone pessoal na etapa Contato & Redes Sociais. Informe o número de outra pessoa.';

export function getEmergencyPhoneConflict({
  phone,
  ddi = '',
  index = 0,
  talentPhones = [],
  emergencyContacts = [],
} = {}) {
  const target = normalizePhoneForComparison(phone, ddi);
  if (target.length < MIN_COMPARABLE_PHONE_DIGITS) return null;

  const own = Array.isArray(talentPhones) ? talentPhones : [talentPhones];
  const ownMatch = own.some((p) => {
    const n = normalizePhoneForComparison(p);
    return n.length >= MIN_COMPARABLE_PHONE_DIGITS && n === target;
  });
  if (ownMatch) {
    return {
      type: 'personal',
      matchIndex: -1,
      message: PERSONAL_PHONE_CONFLICT_MESSAGE,
    };
  }

  const list = Array.isArray(emergencyContacts) ? emergencyContacts : [];
  for (let j = 0; j < Math.min(index, list.length); j += 1) {
    const other = list[j] || {};
    const n = normalizePhoneForComparison(other.phone, other.ddi);
    if (n.length >= MIN_COMPARABLE_PHONE_DIGITS && n === target) {
      const name = String(other.name || '').trim();
      const relation = String(other.relation || other.relacao || '').trim();
      const inner =
        name && relation ? `${name} — ${relation}` : name || relation;
      const labelSuffix = inner ? ` (${inner})` : '';
      return {
        type: 'emergency',
        matchIndex: j,
        message: `Este número já foi adicionado no Contato #${j + 1}${labelSuffix}. Informe um número diferente.`,
      };
    }
  }
  return null;
}

export function formatPixKeyByType(raw = '', keyType = 'CPF / CNPJ') {
  const clean = stripEmojis(raw);
  const normalizedType = String(keyType || '').trim().toLowerCase();

  if (normalizedType.includes('cpf') || normalizedType.includes('cnpj')) {
    return formatCpfCnpjMask(clean);
  }

  if (
    normalizedType.includes('celular') ||
    normalizedType.includes('telefone')
  ) {
    let digits = clean.replace(/\D/g, '');
    if (digits.length > 11 && digits.startsWith('55')) {
      digits = digits.slice(2);
    }
    digits = digits.slice(0, 11);
    if (!digits) return '';
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length === 3) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 7) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  }

  if (normalizedType.includes('e-mail') || normalizedType.includes('email')) {
    return clean.replace(/\s+/g, '').toLowerCase();
  }

  if (normalizedType.includes('aleatória') || normalizedType.includes('aleatoria')) {
    return clean.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 36);
  }

  return clean;
}

export function getPixKeyInputProps(keyType = 'CPF / CNPJ') {
  const normalizedType = String(keyType || '').trim().toLowerCase();

  if (normalizedType.includes('cpf') || normalizedType.includes('cnpj')) {
    return {
      inputMode: 'numeric',
      maxLength: 18,
      placeholder: '000.000.000-00 ou 00.000.000/0000-00',
    };
  }

  if (
    normalizedType.includes('celular') ||
    normalizedType.includes('telefone')
  ) {
    return {
      inputMode: 'numeric',
      maxLength: 20,
      placeholder: '(99) 9 9999-9999',
    };
  }

  if (normalizedType.includes('e-mail') || normalizedType.includes('email')) {
    return {
      inputMode: 'email',
      maxLength: 120,
      placeholder: 'exemplo@email.com',
    };
  }

  return {
    inputMode: 'text',
    maxLength: 36,
    placeholder: 'Cole sua chave aleatória PIX',
  };
}

export function validatePixKeyField(
  value,
  keyType = 'CPF / CNPJ',
  { required = false } = {}
) {
  const trimmed = stripEmojis(value).trim();
  if (!trimmed) {
    return required ? 'Informe sua chave PIX.' : '';
  }

  const normalizedType = String(keyType || '').trim().toLowerCase();

  if (normalizedType.includes('cpf') || normalizedType.includes('cnpj')) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 11) {
      return isValidCPF(digits) ? '' : 'CPF inválido. Verifique os dígitos.';
    }
    if (digits.length === 14) {
      return isValidCNPJ(digits) ? '' : 'CNPJ inválido. Verifique os dígitos.';
    }
    return 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.';
  }

  if (
    normalizedType.includes('celular') ||
    normalizedType.includes('telefone')
  ) {
    let digits = trimmed.replace(/\D/g, '');
    if (digits.length > 11 && digits.startsWith('55')) {
      digits = digits.slice(2);
    }
    if (digits.length !== 11) {
      return 'Informe um celular válido com DDD (11 dígitos).';
    }
    return '';
  }

  if (normalizedType.includes('e-mail') || normalizedType.includes('email')) {
    if (!EMAIL_REGEX.test(trimmed)) {
      return 'Digite um e-mail válido para a chave PIX (ex.: exemplo@email.com).';
    }
    return '';
  }

  if (normalizedType.includes('aleatória') || normalizedType.includes('aleatoria')) {
    const cleanEvp = trimmed.replace(/[^a-zA-Z0-9-]/g, '');
    if (cleanEvp !== trimmed || cleanEvp.length < 32 || cleanEvp.length > 36) {
      return 'Informe uma chave aleatória PIX válida (32 a 36 caracteres).';
    }
    return '';
  }

  return '';
}

const INVITE_NAME_CONNECTORS = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);

function normalizeInviteNameForComparison(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns true when the submitted full name appears unrelated to the invited
 * recipient name (helping bookers spot forwarded single-use invite links).
 */
export function hasInviteNameMismatch(recipientName, submittedName) {
  const normRecipient = normalizeInviteNameForComparison(recipientName);
  const normSubmitted = normalizeInviteNameForComparison(submittedName);
  if (!normRecipient || !normSubmitted) return false;
  if (normRecipient === normSubmitted) return false;

  const recipientTokens = normRecipient
    .split(' ')
    .filter((token) => token && !INVITE_NAME_CONNECTORS.has(token));
  const submittedTokens = normSubmitted
    .split(' ')
    .filter((token) => token && !INVITE_NAME_CONNECTORS.has(token));

  if (recipientTokens.length === 0 || submittedTokens.length === 0) {
    return false;
  }

  if (recipientTokens[0] === submittedTokens[0]) {
    return false;
  }

  const submittedSet = new Set(submittedTokens);
  const hasMeaningfulOverlap = recipientTokens.some(
    (token) => token.length >= 3 && submittedSet.has(token)
  );
  return !hasMeaningfulOverlap;
}

const PORTFOLIO_LINK_ERROR =
  'Informe um link ou endereço de portfólio válido (ex.: https://... ou instagram.com/perfil).';

function isValidPortfolioUrlCandidate(raw = '') {
  const trimmed = stripEmojis(raw).trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname || '';
    if (!hostname.includes('.')) return false;
    const labels = hostname.split('.');
    if (labels.some((label) => !/^[a-zA-Z0-9-]+$/.test(label))) {
      return false;
    }
    const tld = labels[labels.length - 1];
    if (!/^[a-zA-Z]{2,}$/.test(tld)) return false;
    return true;
  } catch {
    return false;
  }
}

export function normalizePortfolioLink(raw = '') {
  const trimmed = stripEmojis(raw).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (isValidPortfolioUrlCandidate(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function validatePortfolioLinkField(value) {
  const trimmed = stripEmojis(value).trim();
  if (!trimmed) return '';
  if (!isValidPortfolioUrlCandidate(trimmed)) {
    return PORTFOLIO_LINK_ERROR;
  }
  return '';
}
