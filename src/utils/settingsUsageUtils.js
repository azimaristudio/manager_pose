import { normalizeEthnicity } from '../constants/ethnicityOptions';
import {
  extractTalentCategoryIds,
  normalizeCategoryIds,
} from '../data/talentFormOptions';

function normalizeToken(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getTalentName(talent) {
  return (
    talent?.stageName ||
    talent?.fullName ||
    talent?.name ||
    talent?.overview?.info?.nomeArtistico ||
    'Talento'
  );
}

function collectCandidateTokens(item) {
  if (!item) return [];
  const raw =
    typeof item === 'string'
      ? [item]
      : [item.value, item.id, item.label, item.name, item.labelEn];
  const tokens = new Set();
  raw.forEach((v) => {
    const t = normalizeToken(v);
    if (t) tokens.add(t);
  });
  return Array.from(tokens);
}

function matchesAnyToken(value, candidateTokens) {
  if (!value || candidateTokens.length === 0) return false;
  if (Array.isArray(value)) {
    return value.some((v) => matchesAnyToken(v, candidateTokens));
  }
  const t = normalizeToken(value);
  return Boolean(t && candidateTokens.includes(t));
}

export function countSettingItemUsage(sectionKey, item, talents = []) {
  const activeTalents = (Array.isArray(talents) ? talents : []).filter(
    (t) => Boolean(t) && t.isDeleted !== true
  );
  const candidateTokens = collectCandidateTokens(item);
  if (candidateTokens.length === 0 || activeTalents.length === 0) {
    return { count: 0, sampleNames: [] };
  }

  const matchedNames = [];

  for (const talent of activeTalents) {
    const p = talent?.personal || {};
    const m = talent?.measurements || {};
    const a = talent?.attributes || {};
    const info = talent?.overview?.info || {};
    const sk = talent?.skills || {};
    let isMatch = false;

    switch (sectionKey) {
      case 'categorias': {
        const catIds = extractTalentCategoryIds(talent, { fallback: [] });
        const rawCats = [
          ...catIds,
          ...(Array.isArray(p.categories) ? p.categories : []),
          p.category,
          info.categorias,
        ];
        isMatch = rawCats.some((c) => matchesAnyToken(c, candidateTokens));
        break;
      }
      case 'etiquetas': {
        const tags = [
          ...(Array.isArray(a.tags) ? a.tags : []),
          ...(Array.isArray(p.tags) ? p.tags : []),
          p.tag,
        ];
        isMatch = tags.some((t) => matchesAnyToken(t, candidateTokens));
        break;
      }
      case 'tom-da-pele': {
        isMatch = matchesAnyToken(
          [m.skinTone, a.skinTone, info.tomDaPele],
          candidateTokens
        );
        break;
      }
      case 'tamanho-do-cabelo': {
        isMatch = matchesAnyToken(
          [m.hairLength, a.hairLength, info.tamanhoCabelo],
          candidateTokens
        );
        break;
      }
      case 'olhos': {
        isMatch = matchesAnyToken(
          [m.eyes, a.eyes, a.eyesLabel, info.olhos],
          candidateTokens
        );
        break;
      }
      case 'cabelo': {
        isMatch = matchesAnyToken(
          [m.hairColor, a.hair, a.hairLabel, info.cabelo],
          candidateTokens
        );
        break;
      }
      case 'tipo-de-cabelo': {
        isMatch = matchesAnyToken(
          [m.hairType, a.hairKind, a.hairTypeLabel, info.tipoCabelo],
          candidateTokens
        );
        break;
      }
      case 'identidade-de-genero': {
        isMatch = matchesAnyToken(
          [p.genderIdentity, a.genderIdentity, info.identidadeGenero],
          candidateTokens
        );
        break;
      }
      case 'etnias': {
        const eth = normalizeEthnicity(a.ethnicity || p.ethnicity || talent.etnia);
        isMatch = matchesAnyToken(
          [eth, a.ethnicity, p.ethnicity, talent.etnia],
          candidateTokens
        );
        break;
      }
      case 'habilidades': {
        const allSkills = [
          ...(Array.isArray(a.skills) ? a.skills : []),
          ...(Array.isArray(sk.sport) ? sk.sport : []),
          ...(Array.isArray(sk.drive_pilot) ? sk.drive_pilot : []),
          ...(Array.isArray(sk.music) ? sk.music : []),
          ...(Array.isArray(sk.other_skills) ? sk.other_skills : []),
        ];
        isMatch = allSkills.some((s) => matchesAnyToken(s, candidateTokens));
        break;
      }
      case 'albuns': {
        const folderMap = talent?.photoFolderMap || {};
        const customFolders = Array.isArray(talent?.photoFolders)
          ? talent.photoFolders
          : [];
        const assignedIds = Object.values(folderMap);
        const folderValues = customFolders.flatMap((f) => [f?.id, f?.name]);
        isMatch =
          assignedIds.some((id) => matchesAnyToken(id, candidateTokens)) ||
          folderValues.some((v) => matchesAnyToken(v, candidateTokens));
        break;
      }
      case 'cidades': {
        isMatch = matchesAnyToken(
          [p.city, p.birthCity, info.cidade],
          candidateTokens
        );
        break;
      }
      case 'drt': {
        const drtTypes = Array.isArray(talent?.admin?.drtTypes)
          ? talent.admin.drtTypes
          : [];
        isMatch = matchesAnyToken(
          [...drtTypes, talent?.admin?.drtType, info.drt],
          candidateTokens
        );
        break;
      }
      case 'sotaques-de-idioma': {
        const langs = Array.isArray(p.languages) ? p.languages : [];
        isMatch = langs.some((l) =>
          matchesAnyToken([l?.accent, l?.sotaque], candidateTokens)
        );
        break;
      }
      case 'categorias-de-site': {
        const siteCats = [
          ...(Array.isArray(talent?.siteCategories) ? talent.siteCategories : []),
          ...(Array.isArray(p.siteCategories) ? p.siteCategories : []),
        ];
        isMatch = siteCats.some((c) => matchesAnyToken(c, candidateTokens));
        break;
      }
      default:
        break;
    }

    if (isMatch) {
      matchedNames.push(getTalentName(talent));
    }
  }

  return {
    count: matchedNames.length,
    sampleNames: matchedNames.slice(0, 5),
  };
}

export function ensureLegacyOption(options = [], currentValue, fallbackLabel = '') {
  const cleanOptions = Array.isArray(options) ? options : [];
  const raw = String(currentValue || '').trim();
  if (!raw) return cleanOptions;

  const targetToken = normalizeToken(raw);
  const exists = cleanOptions.some(
    (opt) =>
      normalizeToken(opt?.value) === targetToken ||
      normalizeToken(opt?.label) === targetToken
  );

  if (exists) return cleanOptions;

  return [
    ...cleanOptions,
    {
      value: raw,
      label: `${fallbackLabel || raw} (legado)`,
      isLegacy: true,
    },
  ];
}
