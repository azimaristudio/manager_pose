import { stripEmojis } from './fichaValidation.js';

function pickFirstString(candidates) {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

function extractPhoneFromEntry(entry) {
  if (!entry) return '';
  if (typeof entry === 'string') return entry.trim();
  if (typeof entry === 'object') {
    return pickFirstString([
      entry.number,
      entry.phone,
      entry.value,
      entry.whatsapp,
      entry.telefone,
      entry.celular,
    ]);
  }
  return '';
}

function extractEmailFromEntry(entry) {
  if (!entry) return '';
  if (typeof entry === 'string') return entry.trim();
  if (typeof entry === 'object') {
    return pickFirstString([entry.email, entry.value, entry.address]);
  }
  return '';
}

/**
 * Safely extracts the first valid phone string from a contact or talent record.
 */
export function extractContactPhone(record) {
  if (!record || typeof record !== 'object') return '';

  const directCandidates = [
    record.phone,
    record.whatsapp,
    record.telefone,
    record.cellphone,
    record.personal?.phone,
    record.personal?.whatsapp,
    record.personal?.cellphone,
    record.personal?.telefone,
    record.overview?.info?.phone,
    record.overview?.info?.telefone,
    record.overview?.info?.whatsapp,
  ];

  const direct = pickFirstString(directCandidates);
  if (direct) return direct;

  const arraySources = [record.phones, record.personal?.phones];
  for (const arr of arraySources) {
    if (Array.isArray(arr)) {
      for (const item of arr) {
        const extracted = extractPhoneFromEntry(item);
        if (extracted) return extracted;
      }
    }
  }

  return '';
}

/**
 * Safely extracts the first email string from a contact or talent record.
 */
export function extractContactEmail(record) {
  if (!record || typeof record !== 'object') return '';

  const direct = pickFirstString([
    record.email,
    record.personal?.email,
    record.overview?.info?.email,
  ]);
  if (direct) return direct;

  if (Array.isArray(record.emails)) {
    for (const item of record.emails) {
      const extracted = extractEmailFromEntry(item);
      if (extracted) return extracted;
    }
  }

  return '';
}

/**
 * Strips all non-digit characters; returns '' if fewer than 8 digits.
 */
export function sanitizePhoneDigits(rawPhone) {
  if (rawPhone === null || rawPhone === undefined) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  return digits.length >= 8 ? digits : '';
}

/**
 * Normalizes phone digits for WhatsApp wa.me links, defaulting to Brazil +55
 * when a 10 or 11-digit number does not already include the country code.
 */
export function formatWhatsAppDigits(rawPhone) {
  const digits = sanitizePhoneDigits(rawPhone);
  if (!digits) return '';
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    return `55${digits}`;
  }
  return digits;
}

/**
 * Builds a tel: href or returns null if the phone is invalid.
 */
export function buildTelHref(rawPhone) {
  const digits = sanitizePhoneDigits(rawPhone);
  if (!digits) return null;
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    return `tel:+55${digits}`;
  }
  if (digits.length >= 12) {
    return `tel:+${digits}`;
  }
  return `tel:${digits}`;
}

/**
 * Builds a https://wa.me/ href or returns null if the phone is invalid.
 */
export function buildWhatsAppHref(rawPhone) {
  const digits = formatWhatsAppDigits(rawPhone);
  return digits ? `https://wa.me/${digits}` : null;
}

function escapeVCardText(value) {
  const cleaned = stripEmojis(String(value ?? ''))
    .replace(/\r\n|\r|\n/g, '\\n')
    .trim();
  return cleaned
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function splitNameForVCard(fullName) {
  const cleaned = stripEmojis(String(fullName ?? ''))
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return { firstName: 'Contato', lastName: '' };
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  const lastName = parts.pop() || '';
  const firstName = parts.join(' ');
  return { firstName, lastName };
}

/**
 * Generates a valid CRLF-delimited vCard 3.0 string.
 */
export function buildVCard30({ name, phone, email, org, note } = {}) {
  const safeName = stripEmojis(String(name ?? '')).replace(/\s+/g, ' ').trim() || 'Contato';
  const { firstName, lastName } = splitNameForVCard(safeName);
  const telHref = buildTelHref(phone);
  const cleanPhone = telHref ? telHref.replace(/^tel:/, '') : '';
  const cleanEmail = stripEmojis(String(email ?? '')).trim();
  const cleanOrg = stripEmojis(String(org ?? '')).trim();
  const cleanNote = stripEmojis(String(note ?? '')).trim();

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(safeName)}`,
    `N:${escapeVCardText(lastName)};${escapeVCardText(firstName)};;;`,
  ];

  if (cleanPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${cleanPhone}`);
  }
  if (cleanEmail) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeVCardText(cleanEmail)}`);
  }
  if (cleanOrg) {
    lines.push(`ORG:${escapeVCardText(cleanOrg)}`);
  }
  if (cleanNote) {
    lines.push(`NOTE:${escapeVCardText(cleanNote)}`);
  }

  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}

function slugifyFilename(name) {
  const normalized = stripEmojis(String(name ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'contato';
}

/**
 * Generates and downloads a .vcf (vCard 3.0) file for the given contact.
 */
export function downloadVCard({ name, phone, email, org, note } = {}) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const vcard = buildVCard30({ name, phone, email, org, note });
  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slugifyFilename(name)}.vcf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

async function copyTextFallback(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

/**
 * Shares contact details via navigator.share when supported, falling back to clipboard copy.
 */
export async function shareContactInfo({ name, phone, email, label } = {}) {
  const safeName = stripEmojis(String(name ?? '')).trim() || 'Contato';
  const safePhone = stripEmojis(String(phone ?? '')).trim();
  const safeEmail = stripEmojis(String(email ?? '')).trim();
  const safeLabel = stripEmojis(String(label ?? '')).trim();

  const lines = [safeName];
  if (safeLabel) lines.push(safeLabel);
  if (safePhone) lines.push(`Telefone: ${safePhone}`);
  if (safeEmail) lines.push(`E-mail: ${safeEmail}`);
  const formattedText = lines.join('\n');

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: safeName,
        text: formattedText,
      });
      return { status: 'shared' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { status: 'cancelled' };
      }
    }
  }

  try {
    const copied = await copyTextFallback(formattedText);
    return { status: copied ? 'copied' : 'error' };
  } catch {
    return { status: 'error' };
  }
}
