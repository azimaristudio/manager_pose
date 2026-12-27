import {
  BRAZILIAN_STATES,
  COUNTRIES,
  normalizeCountryName,
} from '../constants/locations';
import { normalizeEthnicity } from '../constants/ethnicityOptions';
import { TAG_OPTIONS } from '../data/talentFormOptions';

export const normalizeText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const STATUS_MAP_BY_OPTION = {
  '1': 'Ativo',
  '-1': 'Stand by',
  '0': 'Inativo',
};

export const STATUS_OPTION_BY_LABEL = {
  ativo: '1',
  'stand by': '-1',
  standby: '-1',
  inativo: '0',
};

export const CATEGORY_MAP_BY_OPTION = {
  '1': 'Modelo',
  '2': 'Ator',
  '3': 'Celebridade',
  '4': 'Influenciador / Digital',
  '5': 'Figurante',
};

const SHIRT_ORDER = ['PP', 'P', 'M', 'G', 'GG', 'XG'];
const SHIRT_ALIAS = {
  XS: 'PP',
  S: 'P',
  L: 'G',
  XL: 'GG',
  XXL: 'XG',
};

const MANNEQUIN_LETTER_TO_NUM = {
  PP: 34,
  XS: 34,
  P: 36,
  S: 36,
  M: 40,
  G: 44,
  L: 44,
  GG: 48,
  XL: 48,
  XG: 52,
  XXL: 52,
};

const LANGUAGE_CODE_LABELS = {
  PT: ['pt', 'portugues', 'portuguese'],
  EN: ['en', 'ingles', 'english'],
  ES: ['es', 'espanhol', 'spanish'],
  FR: ['fr', 'frances', 'french'],
  IT: ['it', 'italiano', 'italian'],
  DE: ['de', 'alemao', 'german'],
  ZH: ['zh', 'mandarim', 'chines', 'chinese'],
  JA: ['ja', 'japones', 'japanese'],
  KO: ['ko', 'coreano', 'korean'],
  RU: ['ru', 'russo', 'russian'],
  AR: ['ar', 'arabe', 'arabic'],
  LIBRAS: ['libras', 'lingua brasileira de sinais'],
};

const SKIN_TONE_ALIASES = {
  '1': ['1', 'muito_clara', 'muito clara'],
  muito_clara: ['1', 'muito_clara', 'muito clara'],
  '2': ['2', 'clara'],
  clara: ['2', 'clara'],
  '3': ['3', 'morena_clara', 'media / morena clara', 'morena clara', 'media'],
  morena_clara: [
    '3',
    'morena_clara',
    'media / morena clara',
    'morena clara',
    'media',
  ],
  '4': ['4', 'morena', 'morena / parda', 'parda'],
  morena: ['4', 'morena', 'morena / parda', 'parda'],
  '5': ['5', 'negra'],
  negra: ['5', 'negra'],
  retinta: ['retinta', 'negra retinta'],
};

const EYES_ALIASES = {
  dark_brown: ['dark_brown', 'castanhos escuros', 'castanho escuro'],
  brown: ['brown', 'castanhos', 'castanho'],
  hazel: ['hazel', 'mel', 'mel / avela', 'avela'],
  green: ['green', 'verdes', 'verde'],
  blue: ['blue', 'azuis', 'azul'],
  black: ['black', 'pretos', 'preto'],
  gray: ['gray', 'cinzas', 'cinza'],
};

const HAIR_COLOR_ALIASES = {
  black: ['black', 'preto'],
  dark_brown: ['dark_brown', 'castanho escuro'],
  brown: ['brown', 'castanho', 'castanho medio'],
  light_brown: ['light_brown', 'castanho claro'],
  blonde: ['blonde', 'loiro'],
  platinum: ['platinum', 'loiro platinado', 'platinado'],
  red: ['red', 'ruivo'],
  gray: ['gray', 'grisalho', 'grisalho / branco', 'branco'],
  colored: ['colored', 'colorido', 'colorido / fantasia', 'fantasia'],
};

const HAIR_TYPE_ALIASES = {
  straight: ['straight', 'liso'],
  wavy: ['wavy', 'ondulado'],
  curly: ['curly', 'cacheado'],
  coily: ['coily', 'crespo', 'crespo / afro', 'afro'],
  dreadlocks: ['dreadlocks', 'dreadlocks / trancas', 'trancas'],
  bald: ['bald', 'careca / raspado', 'careca', 'raspado'],
};

const STATE_BY_UF = new Map(
  BRAZILIAN_STATES.map((s) => [s.uf.toUpperCase(), s])
);
const STATE_BY_NORMALIZED_NAME = new Map(
  BRAZILIAN_STATES.map((s) => [normalizeText(s.name), s])
);

export function parseNumericValue(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (value === null || value === undefined || value === '') return null;
  const match = String(value).replace(',', '.').match(/\d+(\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function getTalentAge(talent) {
  const attrs = talent?.attributes || {};
  const directAge = parseNumericValue(attrs.age);
  if (directAge !== null) return directAge;

  const p = talent?.personal || {};
  let year = Number(p.birthYear);
  let month = Number(p.birthMonth);
  let day = Number(p.birthDay);

  if (!Number.isFinite(year) || year < 1900) {
    const rawBirth =
      p.birthDate || talent?.birthDate || talent?.dataNascimento || '';
    if (rawBirth) {
      const iso = String(rawBirth).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      const br = String(rawBirth).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
      if (iso) {
        year = Number(iso[1]);
        month = Number(iso[2]);
        day = Number(iso[3]);
      } else if (br) {
        day = Number(br[1]);
        month = Number(br[2]);
        year = Number(br[3]);
      }
    }
  }

  if (!Number.isFinite(year) || year < 1900) return null;
  const now = new Date();
  let age = now.getFullYear() - year;
  if (Number.isFinite(month) && month >= 1 && month <= 12) {
    const birthDay = Number.isFinite(day) && day >= 1 ? day : 1;
    const currMonth = now.getMonth() + 1;
    if (currMonth < month || (currMonth === month && now.getDate() < birthDay)) {
      age -= 1;
    }
  }
  return age >= 0 ? age : null;
}

export function getTalentHeight(talent) {
  const attrs = talent?.attributes || {};
  const m = talent?.measurements || {};
  const info = talent?.overview?.info || {};
  return (
    parseNumericValue(attrs.height) ??
    parseNumericValue(m.height) ??
    parseNumericValue(info.altura)
  );
}

export function getTalentHips(talent) {
  const attrs = talent?.attributes || {};
  const m = talent?.measurements || {};
  const info = talent?.overview?.info || {};
  return (
    parseNumericValue(m.hips) ??
    parseNumericValue(attrs.hips) ??
    parseNumericValue(attrs.quadril) ??
    parseNumericValue(info.quadril) ??
    parseNumericValue(talent?.quadril)
  );
}

export function getTalentWaist(talent) {
  const attrs = talent?.attributes || {};
  const m = talent?.measurements || {};
  const info = talent?.overview?.info || {};
  return (
    parseNumericValue(m.waist) ??
    parseNumericValue(attrs.waist) ??
    parseNumericValue(attrs.cintura) ??
    parseNumericValue(info.cintura) ??
    parseNumericValue(talent?.cintura)
  );
}

export function getTalentShirtNormalized(talent) {
  const raw =
    talent?.attributes?.shirt ||
    talent?.measurements?.shirt ||
    talent?.overview?.info?.camisa ||
    '';
  const token = String(raw).trim().toUpperCase().split(/[\s/]+/)[0];
  if (!token) return '';
  return SHIRT_ALIAS[token] || token;
}

export function getTalentMannequinScore(talent) {
  const raw =
    talent?.attributes?.manequim ||
    talent?.measurements?.mannequin ||
    talent?.measurements?.manequim ||
    talent?.measurements?.clothingSize ||
    talent?.manequim ||
    talent?.overview?.info?.manequim ||
    '';
  const str = String(raw).trim().toUpperCase();
  if (!str || str === '—') return null;

  if (MANNEQUIN_LETTER_TO_NUM[str] !== undefined) {
    return MANNEQUIN_LETTER_TO_NUM[str];
  }
  const num = parseNumericValue(str);
  return num;
}

export function resolveOptionMannequinScore(optionValue) {
  const str = String(optionValue || '').trim().toUpperCase();
  if (!str) return null;
  if (MANNEQUIN_LETTER_TO_NUM[str] !== undefined) {
    return MANNEQUIN_LETTER_TO_NUM[str];
  }
  return parseNumericValue(str);
}

export function getTalentShoesNumber(talent) {
  const raw =
    talent?.attributes?.sapato ||
    talent?.measurements?.shoes ||
    talent?.overview?.info?.sapato ||
    '';
  return parseNumericValue(raw);
}

export function resolveCountryLabel(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (str === '30') return 'Brasil';
  return normalizeCountryName(str);
}

export function resolveStateMatchKeys(rawState, rawCityFallback = '') {
  const candidate = String(rawState || '').trim();
  const keys = new Set();

  const pushCandidate = (str) => {
    const clean = String(str || '').trim();
    if (!clean) return;
    keys.add(normalizeText(clean));
    const upper = clean.toUpperCase();
    const byUf = STATE_BY_UF.get(upper);
    if (byUf) {
      keys.add(normalizeText(byUf.uf));
      keys.add(normalizeText(byUf.name));
    }
    const byName = STATE_BY_NORMALIZED_NAME.get(normalizeText(clean));
    if (byName) {
      keys.add(normalizeText(byName.uf));
      keys.add(normalizeText(byName.name));
    }
  };

  pushCandidate(candidate);

  // Extract state segment from "Cidade, Estado" if present
  if (!candidate && rawCityFallback && String(rawCityFallback).includes(',')) {
    const parts = String(rawCityFallback).split(',');
    pushCandidate(parts[parts.length - 1]);
  }

  return keys;
}

function getTalentCountryValues(talent) {
  const attrs = talent?.attributes || {};
  const personal = talent?.personal || {};
  const list = [personal.country, attrs.country]
    .map(resolveCountryLabel)
    .filter(Boolean);
  return list.length > 0 ? list : ['Brasil'];
}

function getTalentStateKeys(talent) {
  const attrs = talent?.attributes || {};
  const personal = talent?.personal || {};
  const keys = new Set();
  [
    ...resolveStateMatchKeys(personal.state, personal.city || attrs.city),
    ...resolveStateMatchKeys(attrs.state, attrs.city),
  ].forEach((k) => keys.add(k));
  return keys;
}

function matchRangeBound(numericVal, minStr, maxStr) {
  const hasMin = minStr !== undefined && minStr !== null && String(minStr).trim() !== '';
  const hasMax = maxStr !== undefined && maxStr !== null && String(maxStr).trim() !== '';
  if (!hasMin && !hasMax) return true;
  if (!Number.isFinite(numericVal)) return false;

  const minNum = hasMin ? parseNumericValue(minStr) : null;
  const maxNum = hasMax ? parseNumericValue(maxStr) : null;
  if (minNum !== null && numericVal < minNum) return false;
  if (maxNum !== null && numericVal > maxNum) return false;
  return true;
}

function matchWithAliases(rawValues, selectedValues, aliasMap) {
  const normalizedCandidates = rawValues
    .map(normalizeText)
    .filter(Boolean);
  if (normalizedCandidates.length === 0) return false;

  return selectedValues.some((sel) => {
    const normSel = normalizeText(sel);
    const aliases = aliasMap[normSel] || aliasMap[sel] || [normSel];
    return normalizedCandidates.some(
      (cand) => cand === normSel || aliases.includes(cand)
    );
  });
}

function getTalentLanguagesNormalized(talent) {
  const attrs = talent?.attributes || {};
  const personalLangs = Array.isArray(talent?.personal?.languages)
    ? talent.personal.languages.map((l) => l?.language).filter(Boolean)
    : [];
  const raw = [
    ...(Array.isArray(attrs.languages) ? attrs.languages : []),
    ...(Array.isArray(attrs.languagesLabel) ? attrs.languagesLabel : []),
    ...personalLangs,
  ];
  return raw.map(normalizeText).filter(Boolean);
}

function matchLanguageOption(talentLangsNorm, optionValue) {
  const code = String(optionValue || '').toUpperCase();
  const normCode = normalizeText(code);
  const aliases = LANGUAGE_CODE_LABELS[code] || [normCode];
  return talentLangsNorm.some(
    (l) => l === normCode || aliases.some((a) => l === a || l.includes(a))
  );
}

function extractFilterMediaUrl(item) {
  if (typeof item === 'string') return item.trim();
  if (!item || typeof item !== 'object') return '';
  const candidate = item.url || item.src || item.imageUrl || item.compositeUrl;
  return typeof candidate === 'string' ? candidate.trim() : '';
}

function hasGalleryContent(talent, galleryType) {
  const overview = talent?.overview || {};
  if (galleryType === 'compo') {
    if (Array.isArray(overview.compo) && overview.compo.length > 0) return true;
    if (Array.isArray(talent?.composites) && talent.composites.length > 0) {
      return true;
    }
    if (talent?.compositeUrl || talent?.compositeImageUrl) return true;
    if (
      Array.isArray(talent?.galleryMedia) &&
      talent.galleryMedia.some((m) =>
        normalizeText(m?.category).includes('composite')
      )
    ) {
      return true;
    }
    return false;
  }

  if (galleryType === 'polas' || galleryType === 'snaps') {
    if (Array.isArray(talent?.curatedPolas) && talent.curatedPolas.length > 0) {
      return true;
    }
    if (Array.isArray(talent?.polas) && talent.polas.length > 0) return true;
    if (Array.isArray(talent?.registroPolas) && talent.registroPolas.length > 0) {
      return true;
    }
    if (Array.isArray(talent?.polaHistory) && talent.polaHistory.length > 0) {
      return true;
    }
    if (
      talent?.polaSlots &&
      typeof talent.polaSlots === 'object' &&
      Object.values(talent.polaSlots).some(
        (u) => typeof u === 'string' && u.trim().length > 0
      )
    ) {
      return true;
    }
    if (Array.isArray(overview.snaps) && overview.snaps.length > 0) return true;
    return false;
  }

  if (galleryType === 'book' || galleryType === 'fotos') {
    const deletedSet = new Set(
      Array.isArray(talent?.deletedPhotoUrls)
        ? talent.deletedPhotoUrls.map(extractFilterMediaUrl).filter(Boolean)
        : []
    );
    const hasValidUrl = (list) =>
      Array.isArray(list) &&
      list.some((item) => {
        const u = extractFilterMediaUrl(item);
        return u && !deletedSet.has(u) && !u.toLowerCase().includes('/composites/');
      });

    if (hasValidUrl(overview.book)) return true;
    if (hasValidUrl(talent?.photos)) return true;
    if (hasValidUrl(talent?.galleryUrls)) return true;
    if (
      Array.isArray(talent?.galleryMedia) &&
      talent.galleryMedia.some((m) => {
        const cat = normalizeText(m?.category);
        const u = extractFilterMediaUrl(m);
        return (
          u &&
          !deletedSet.has(u) &&
          !cat.includes('composite') &&
          !cat.includes('polaroid') &&
          !cat.includes('snap')
        );
      })
    ) {
      return true;
    }
    const profileUrl = extractFilterMediaUrl(talent?.photoUrl);
    if (profileUrl && !deletedSet.has(profileUrl)) return true;
    return false;
  }

  const list = overview[galleryType];
  return Array.isArray(list) && list.length > 0;
}

export function matchesFilterCategory(talent, category) {
  const attrs = talent?.attributes || {};
  const info = talent?.overview?.info || {};
  const measurements = talent?.measurements || {};

  // Handle numeric range filters (`height`, `hips`, `waist`, `age`)
  const rangeComp = category.components.find((c) => c.type === 'range');
  if (rangeComp) {
    let val = null;
    if (category.id === 'height') val = getTalentHeight(talent);
    else if (category.id === 'hips') val = getTalentHips(talent);
    else if (category.id === 'waist') val = getTalentWaist(talent);
    else if (category.id === 'age') val = getTalentAge(talent);
    return matchRangeBound(val, rangeComp.minValue, rangeComp.maxValue);
  }

  for (const comp of category.components) {
    const selectedValues = (comp.options || [])
      .filter((opt) => opt.selected && opt.value !== '')
      .map((opt) => String(opt.value));

    if (selectedValues.length === 0) continue;

    switch (category.id) {
      case 'office': {
        const officeId = String(talent.officeId || '2848');
        if (!selectedValues.includes(officeId)) return false;
        break;
      }
      case 'cities': {
        if (comp.name === 'country') {
          const talentCountries = getTalentCountryValues(talent).map(normalizeText);
          const wanted = selectedValues.map((v) =>
            normalizeText(resolveCountryLabel(v))
          );
          if (!wanted.some((w) => talentCountries.includes(w))) return false;
        }
        if (comp.name === 'state') {
          const talentStateKeys = getTalentStateKeys(talent);
          const wantedKeys = selectedValues.flatMap((v) =>
            Array.from(resolveStateMatchKeys(v))
          );
          if (!wantedKeys.some((k) => talentStateKeys.has(k))) return false;
        }
        break;
      }
      case 'gender': {
        const val = String(attrs.gender || talent?.personal?.gender || '');
        if (!selectedValues.includes(val)) return false;
        break;
      }
      case 'shirt': {
        const talentShirt = getTalentShirtNormalized(talent);
        const talentIdx = SHIRT_ORDER.indexOf(talentShirt);
        const maxIdx = Math.max(
          ...selectedValues.map((v) =>
            SHIRT_ORDER.indexOf(SHIRT_ALIAS[v.toUpperCase()] || v.toUpperCase())
          )
        );
        if (talentIdx === -1 || maxIdx === -1 || talentIdx > maxIdx) {
          return false;
        }
        break;
      }
      case 'jeans': {
        const talentScore = getTalentMannequinScore(talent);
        const maxScores = selectedValues
          .map(resolveOptionMannequinScore)
          .filter((n) => n !== null);
        if (talentScore === null || maxScores.length === 0) return false;
        const maxTarget = Math.max(...maxScores);
        if (talentScore > maxTarget) return false;
        break;
      }
      case 'shoes': {
        const talentShoe = getTalentShoesNumber(talent);
        const maxTarget = Math.max(
          ...selectedValues.map((v) => Number(v)).filter(Number.isFinite)
        );
        if (talentShoe === null || !Number.isFinite(maxTarget) || talentShoe > maxTarget) {
          return false;
        }
        break;
      }
      case 'ethnicity': {
        const rawVal =
          attrs.ethnicity || talent?.personal?.ethnicity || talent?.etnia || '';
        const normalizedTalent = normalizeText(normalizeEthnicity(rawVal));
        if (!normalizedTalent) return false;
        const matched = selectedValues.some((sel) => {
          const normSel = normalizeText(normalizeEthnicity(sel));
          return Boolean(normSel) && normalizedTalent === normSel;
        });
        if (!matched) return false;
        break;
      }
      case 'skin_tone': {
        const matched = matchWithAliases(
          [attrs.skinTone, measurements.skinTone],
          selectedValues,
          SKIN_TONE_ALIASES
        );
        if (!matched) return false;
        break;
      }
      case 'eyes': {
        const matched = matchWithAliases(
          [attrs.eyes, attrs.eyesLabel, measurements.eyes, info.olhos],
          selectedValues,
          EYES_ALIASES
        );
        if (!matched) return false;
        break;
      }
      case 'hair': {
        const matched = matchWithAliases(
          [attrs.hair, attrs.hairLabel, measurements.hairColor, info.cabelo],
          selectedValues,
          HAIR_COLOR_ALIASES
        );
        if (!matched) return false;
        break;
      }
      case 'hair_kind': {
        const matched = matchWithAliases(
          [attrs.hairKind, attrs.hairTypeLabel, measurements.hairType],
          selectedValues,
          HAIR_TYPE_ALIASES
        );
        if (!matched) return false;
        break;
      }
      case 'licensing': {
        const val = String(attrs.licensing ?? '');
        if (!selectedValues.includes(val)) return false;
        break;
      }
      case 'category': {
        const optionLabelByValue = new Map(
          (comp.options || []).map((o) => [String(o.value), o.label])
        );
        const allowed = selectedValues.flatMap((v) =>
          [
            CATEGORY_MAP_BY_OPTION[v],
            optionLabelByValue.get(String(v)),
            v,
          ]
            .filter(Boolean)
            .map(normalizeText)
        );
        const talentCats =
          Array.isArray(talent.categories) && talent.categories.length > 0
            ? talent.categories
            : [talent.category || 'Modelo'];
        const hasMatch = talentCats.some((c) =>
          allowed.includes(normalizeText(c))
        );
        if (!hasMatch) return false;
        break;
      }
      case 'talent_gallery': {
        const target = selectedValues[0];
        const exists = hasGalleryContent(talent, comp.name);
        if (target === '1' && !exists) return false;
        if (target === '0' && exists) return false;
        break;
      }
      case 'languages': {
        const talentLangsNorm = getTalentLanguagesNormalized(talent);
        if (!selectedValues.some((v) => matchLanguageOption(talentLangsNorm, v))) {
          return false;
        }
        break;
      }
      case 'skills': {
        const skillsArr = Array.isArray(attrs.skills) ? attrs.skills : [];
        const normSkills = skillsArr.map(normalizeText);
        if (
          !selectedValues.some((v) => normSkills.includes(normalizeText(v)))
        ) {
          return false;
        }
        break;
      }
      case 'tags': {
        const talentTags = Array.isArray(attrs.tags) ? attrs.tags : [];
        const personalTag = String(talent?.personal?.tag || '');
        const optionLabelByValue = new Map(
          (comp.options || []).map((o) => [String(o.value), o.label])
        );
        const hasMatch = selectedValues.some((val) => {
          if (val === '0') {
            return talentTags.length === 0 && (!personalTag || personalTag === '0');
          }
          const tagDef = TAG_OPTIONS.find(
            (o) => normalizeText(o.value) === normalizeText(val)
          );
          const candidateLabels = [
            val,
            tagDef?.label,
            optionLabelByValue.get(String(val)),
          ]
            .filter(Boolean)
            .map(normalizeText);
          return (
            talentTags.some((t) => candidateLabels.includes(normalizeText(t))) ||
            candidateLabels.includes(normalizeText(personalTag))
          );
        });
        if (!hasMatch) return false;
        break;
      }
      case 'status': {
        const allowed = selectedValues.map((v) => STATUS_MAP_BY_OPTION[v]);
        if (!allowed.includes(talent.status || 'Ativo')) return false;
        break;
      }
      case 'infosheet': {
        const target = selectedValues[0];
        const isFichaOnline = talent.source === 'ficha_online';
        if (target === '1' && !isFichaOnline) return false;
        if (target === '0' && isFichaOnline) return false;
        break;
      }
      default:
        break;
    }
  }

  return true;
}

export function countMatchingTalentsForOption(talents, categoryId, optionValue) {
  if (!Array.isArray(talents) || talents.length === 0) return 0;

  return talents.filter((talent) =>
    matchesFilterCategory(talent, {
      id: categoryId,
      components: [
        {
          name: categoryId,
          type: 'multiselect',
          options: [{ value: String(optionValue), selected: true }],
        },
      ],
    })
  ).length;
}

export function collectDynamicLocationOptions(talents = []) {
  const extraCountries = [];
  const seenCountries = new Set(COUNTRIES.map(normalizeText));

  const baseStateKeys = new Set();
  BRAZILIAN_STATES.forEach((s) => {
    baseStateKeys.add(normalizeText(s.uf));
    baseStateKeys.add(normalizeText(s.name));
  });
  const extraStates = [];
  const seenExtraStates = new Set();

  talents.forEach((talent) => {
    const rawCountries = [
      talent?.personal?.country,
      talent?.attributes?.country,
    ].filter(Boolean);
    rawCountries.forEach((raw) => {
      const label = resolveCountryLabel(raw);
      const norm = normalizeText(label);
      if (label && norm && !seenCountries.has(norm)) {
        seenCountries.add(norm);
        extraCountries.push({
          value: label,
          label,
          selected: false,
        });
      }
    });

    const rawStates = [
      talent?.personal?.state,
      talent?.attributes?.state,
    ].filter(Boolean);
    rawStates.forEach((raw) => {
      const clean = String(raw).trim();
      const norm = normalizeText(clean);
      if (
        clean &&
        norm &&
        !baseStateKeys.has(norm) &&
        !seenExtraStates.has(norm)
      ) {
        seenExtraStates.add(norm);
        extraStates.push({
          value: clean,
          label: clean,
          selected: false,
        });
      }
    });
  });

  return { extraCountries, extraStates };
}
