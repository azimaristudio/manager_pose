import { formatDateKeyFromDate } from '../../../services/calendarEventsService';

export function getActiveTalentOptions(talents = []) {
  if (!Array.isArray(talents)) return [];
  return talents
    .filter((t) => t && t.isDeleted !== true)
    .map((t) => ({
      id: String(t.id),
      name:
        t.stageName ||
        t.nomeArtistico ||
        t.fullName ||
        t.nomeCompleto ||
        '',
    }))
    .filter((t) => Boolean(t.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function resolveTalentIdByName(talents = [], rawName = '') {
  const clean = String(rawName || '').trim().toLowerCase();
  if (!clean || !Array.isArray(talents)) return '';
  const match = talents.find((t) => {
    if (!t || t.isDeleted === true) return false;
    const stage = String(t.stageName || t.nomeArtistico || '')
      .trim()
      .toLowerCase();
    const full = String(t.fullName || t.nomeCompleto || '')
      .trim()
      .toLowerCase();
    return stage === clean || full === clean;
  });
  return match?.id ? String(match.id) : '';
}

export function resolveDefaultDateKey(defaultDate) {
  if (typeof defaultDate === 'string' && defaultDate.trim()) {
    return defaultDate.trim();
  }
  return formatDateKeyFromDate(new Date());
}
