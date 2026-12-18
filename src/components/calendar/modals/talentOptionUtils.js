import {
  dateKeyToIso,
  formatDateIsoFromDate,
  formatDateKeyFromDate,
} from '../../../services/calendarEventsService';
import { toBrazilianTitleCase } from '../../../utils/textFormatters';

function normalizeLookupText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function formatTalentDisplayName(talent) {
  if (!talent || typeof talent !== 'object') return '';
  const raw =
    talent.stageName ||
    talent.nomeArtistico ||
    talent.fullName ||
    talent.nomeCompleto ||
    '';
  return toBrazilianTitleCase(raw);
}

export function getActiveTalentOptions(talents = []) {
  if (!Array.isArray(talents)) return [];
  return talents
    .filter(
      (t) =>
        t &&
        t.isDeleted !== true &&
        t.trashed !== true &&
        t.deleted !== true
    )
    .map((t) => ({
      id: String(t.id),
      name: formatTalentDisplayName(t),
    }))
    .filter((t) => Boolean(t.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function resolveTalentIdByName(talents = [], rawName = '') {
  const clean = normalizeLookupText(rawName);
  if (!clean || !Array.isArray(talents)) return '';
  const match = talents.find((t) => {
    if (
      !t ||
      t.isDeleted === true ||
      t.trashed === true ||
      t.deleted === true
    ) {
      return false;
    }
    const stage = normalizeLookupText(t.stageName || t.nomeArtistico);
    const full = normalizeLookupText(t.fullName || t.nomeCompleto);
    const formatted = normalizeLookupText(formatTalentDisplayName(t));
    return stage === clean || full === clean || formatted === clean;
  });
  return match?.id ? String(match.id) : '';
}

export function resolveDefaultDateKey(defaultDate) {
  if (typeof defaultDate === 'string' && defaultDate.trim()) {
    return defaultDate.trim();
  }
  return formatDateKeyFromDate(new Date());
}

export function resolveDefaultDateIso(defaultDate) {
  return dateKeyToIso(defaultDate) || formatDateIsoFromDate(new Date());
}
