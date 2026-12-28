import type {
  LegacyFilterItem,
  NormalizedFilterCategory,
  NormalizedFilterComponent,
  FilterOption,
} from '../types/filters';
import { BRAZILIAN_STATES, COUNTRIES } from '../constants/locations';
import {
  CATEGORY_OPTIONS,
  ETHNICITY_OPTIONS,
  EYES_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_TYPE_OPTIONS,
  SKIN_TONE_OPTIONS,
  SKILLS_BY_GROUP,
  TAG_OPTIONS,
} from './talentFormOptions';

const PRIORITY_COUNTRIES = [
  'Brasil',
  'Portugal',
  'Estados Unidos',
  'França',
  'Itália',
  'Reino Unido',
  'Espanha',
  'Argentina',
];

const SORTED_COUNTRY_OPTIONS: FilterOption[] = [
  ...PRIORITY_COUNTRIES,
  ...COUNTRIES.filter((c) => !PRIORITY_COUNTRIES.includes(c)),
].map((country) => ({
  value: country === 'Brasil' ? '30' : country,
  text: country,
  selected: false,
}));

const BRAZILIAN_STATE_OPTIONS: FilterOption[] = BRAZILIAN_STATES.map((s) => ({
  value: s.uf,
  text: `${s.name} (${s.uf})`,
  selected: false,
}));

const MANNEQUIN_FILTER_OPTIONS: FilterOption[] = [
  ...['34', '36', '38', '40', '42', '44', '46', '48', '50', '52', '54'].map(
    (n) => ({
      value: n,
      text: `Até ${n}`,
      selected: false,
    })
  ),
  ...['PP', 'P', 'M', 'G', 'GG', 'XG'].map((l) => ({
    value: l,
    text: `Até ${l}`,
    selected: false,
  })),
];

const SHOE_FILTER_OPTIONS: FilterOption[] = Array.from(
  { length: 14 },
  (_, i) => {
    const size = String(33 + i);
    return { value: size, text: `Até ${size}`, selected: false };
  }
);

const SKILL_GROUP_LABELS: Array<{ key: keyof typeof SKILLS_BY_GROUP; label: string }> = [
  { key: 'sport', label: 'Esportes' },
  { key: 'drive_pilot', label: 'Dirige / Pilota' },
  { key: 'music', label: 'Música' },
  { key: 'other_skills', label: 'Artes & Outros' },
];

const SKILL_FILTER_OPTIONS: FilterOption[] = SKILL_GROUP_LABELS.flatMap(
  ({ key, label }) =>
    (SKILLS_BY_GROUP[key] || []).map((skillName) => ({
      value: skillName,
      text: skillName,
      selected: false,
      group: label,
    }))
);

const HAIR_KIND_FILTER_OPTIONS: FilterOption[] = [
  ...HAIR_TYPE_OPTIONS.map((opt) => ({
    value: opt.value,
    text: opt.label,
    selected: false,
  })),
  { value: 'bald', text: 'Careca / Raspado', selected: false },
];

/**
 * Normaliza as definições de filtro para o formato consumido pelo FilterSidebar e Talentos.
 */
export function normalizeLegacyFilters(
  legacyFilters: LegacyFilterItem[]
): NormalizedFilterCategory[] {
  return legacyFilters
    .filter((f) => !f.input && f.title)
    .map((filter) => {
      const components: NormalizedFilterComponent[] = filter.components.map(
        (comp) => {
          const rawOptions = Array.isArray(comp.options) ? comp.options : [];
          const normalizedType = Array.isArray(comp.type)
            ? 'select'
            : comp.type || (comp.magnitude_options ? 'gallery_status' : 'select');

          return {
            name: comp.name || filter.name,
            label: comp.label || comp.title || filter.title || '',
            type: normalizedType,
            allowSelectAll: Boolean(comp.all),
            options: rawOptions.map((opt: FilterOption) => ({
              value: String(opt.value),
              label: String(opt.text),
              selected: Boolean(opt.selected),
              group: opt.group,
            })),
            ...(normalizedType === 'range'
              ? {
                  unit: comp.unit || '',
                  minValue: comp.minValue || '',
                  maxValue: comp.maxValue || '',
                  minPlaceholder: comp.minPlaceholder || 'Mín',
                  maxPlaceholder: comp.maxPlaceholder || 'Até',
                  presets: comp.presets || [],
                }
              : {}),
          };
        }
      );

      return {
        id: filter.name,
        title: filter.title || filter.name,
        defaultExpanded: Boolean(filter.active),
        isSearchInput: Boolean(filter.input),
        components,
      };
    });
}

/**
 * 23 Categorias do Filtro Lateral na ordem exata solicitada:
 * 1. Unidade, 2. Localização, 3. Gênero, 4. Altura, 5. Quadril, 6. Cintura, 7. Idade,
 * 8. Camisa, 9. Manequim, 10. Sapato, 11. Etnia, 12. Tom da pele, 13. Olhos,
 * 14. Cabelo, 15. Tipo de cabelo, 16. DRT, 17. Categoria, 18. Mídia do Talento,
 * 19. Idiomas, 20. Habilidades, 21. Etiqueta, 22. Status, 23. Ficha online.
 */
export const LEGACY_FILTERS_DATA: LegacyFilterItem[] = [
  // 1. Unidade
  {
    name: 'office',
    title: 'Unidade',
    active: true,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'office',
        type: 'multiselect',
        options: [
          { value: '2848', text: 'ÉVORA MODELS', selected: false },
          { value: '0', text: 'Sem unidade', selected: false },
        ],
        attrs: [],
      },
    ],
  },
  // 2. Localização
  {
    name: 'cities',
    title: 'Localização',
    active: false,
    components: [
      {
        label: 'País',
        name: 'country',
        type: 'select',
        options: SORTED_COUNTRY_OPTIONS,
      },
      {
        label: 'Estado (UF)',
        name: 'state',
        type: 'select',
        options: BRAZILIAN_STATE_OPTIONS,
      },
    ],
  },
  // 3. Gênero
  {
    name: 'gender',
    title: 'Gênero',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'gender',
        type: 'multiselect',
        options: [
          { value: 'woman', text: 'Feminino', selected: false },
          { value: 'man', text: 'Masculino', selected: false },
          { value: 'undefined', text: 'Indefinido', selected: false },
        ],
        attrs: [],
      },
    ],
  },
  // 4. Altura
  {
    name: 'height',
    title: 'Altura',
    active: false,
    components: [
      {
        label: 'Altura (cm)',
        name: 'height_range',
        type: 'range',
        unit: 'cm',
        minValue: '',
        maxValue: '',
        minPlaceholder: 'Mín (cm)',
        maxPlaceholder: 'Até (cm)',
        options: [],
        presets: [
          { id: 'lt160', label: '< 160', min: '', max: '159' },
          { id: '160_169', label: '160–169', min: '160', max: '169' },
          { id: '170_175', label: '170–175', min: '170', max: '175' },
          { id: '176_180', label: '176–180', min: '176', max: '180' },
          { id: '181_185', label: '181–185', min: '181', max: '185' },
          { id: '186_190', label: '186–190', min: '186', max: '190' },
          { id: 'gt190', label: '> 190', min: '191', max: '' },
        ],
      },
    ],
  },
  // 5. Quadril (NEW)
  {
    name: 'hips',
    title: 'Quadril',
    active: false,
    components: [
      {
        label: 'Quadril (cm)',
        name: 'hips_range',
        type: 'range',
        unit: 'cm',
        minValue: '',
        maxValue: '',
        minPlaceholder: 'Mín (cm)',
        maxPlaceholder: 'Até (cm)',
        options: [],
        presets: [
          { id: 'lte88', label: 'Até 88', min: '', max: '88' },
          { id: '89_95', label: '89–95', min: '89', max: '95' },
          { id: '96_105', label: '96–105', min: '96', max: '105' },
          { id: 'gt105', label: '> 105', min: '106', max: '' },
        ],
      },
    ],
  },
  // 6. Cintura (NEW)
  {
    name: 'waist',
    title: 'Cintura',
    active: false,
    components: [
      {
        label: 'Cintura (cm)',
        name: 'waist_range',
        type: 'range',
        unit: 'cm',
        minValue: '',
        maxValue: '',
        minPlaceholder: 'Mín (cm)',
        maxPlaceholder: 'Até (cm)',
        options: [],
        presets: [
          { id: 'lte62', label: 'Até 62', min: '', max: '62' },
          { id: '63_70', label: '63–70', min: '63', max: '70' },
          { id: '71_80', label: '71–80', min: '71', max: '80' },
          { id: 'gt80', label: '> 80', min: '81', max: '' },
        ],
      },
    ],
  },
  // 7. Idade
  {
    name: 'age',
    title: 'Idade',
    active: false,
    components: [
      {
        label: 'Idade (anos)',
        name: 'age_range',
        type: 'range',
        unit: 'anos',
        minValue: '',
        maxValue: '',
        minPlaceholder: 'De (anos)',
        maxPlaceholder: 'Até (anos)',
        options: [],
        presets: [
          { id: '0_12', label: '0–12', min: '0', max: '12' },
          { id: '13_17', label: '13–17', min: '13', max: '17' },
          { id: '18_25', label: '18–25', min: '18', max: '25' },
          { id: '26_35', label: '26–35', min: '26', max: '35' },
          { id: '36_50', label: '36–50', min: '36', max: '50' },
          { id: '50plus', label: '50+', min: '50', max: '' },
        ],
      },
    ],
  },
  // 8. Camisa
  {
    name: 'shirt',
    title: 'Camisa',
    active: false,
    components: [
      {
        label: 'Até o tamanho',
        name: 'from_size',
        type: 'select',
        options: [
          { value: 'PP', text: 'Até PP / XS', selected: false },
          { value: 'P', text: 'Até P / S', selected: false },
          { value: 'M', text: 'Até M', selected: false },
          { value: 'G', text: 'Até G / L', selected: false },
          { value: 'GG', text: 'Até GG / XL', selected: false },
          { value: 'XG', text: 'Até XG / XXL', selected: false },
        ],
      },
    ],
  },
  // 9. Manequim
  {
    name: 'jeans',
    title: 'Manequim',
    active: false,
    components: [
      {
        label: 'Até o manequim',
        name: 'from',
        type: 'select',
        options: MANNEQUIN_FILTER_OPTIONS,
      },
    ],
  },
  // 10. Sapato
  {
    name: 'shoes',
    title: 'Sapato',
    active: false,
    components: [
      {
        label: 'Até o número',
        name: 'from',
        type: 'select',
        options: SHOE_FILTER_OPTIONS,
      },
    ],
  },
  // 11. Etnia
  {
    name: 'ethnicity',
    title: 'Etnia',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'ethnicity',
        type: 'multiselect',
        options: ETHNICITY_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
      },
    ],
  },
  // 12. Tom da pele
  {
    name: 'skin_tone',
    title: 'Tom da pele',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'skin_tone',
        type: 'multiselect',
        options: SKIN_TONE_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
      },
    ],
  },
  // 13. Olhos
  {
    name: 'eyes',
    title: 'Olhos',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'eyes',
        type: 'multiselect',
        options: EYES_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
      },
    ],
  },
  // 14. Cabelo
  {
    name: 'hair',
    title: 'Cabelo',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'hair',
        type: 'multiselect',
        options: HAIR_COLOR_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
      },
    ],
  },
  // 15. Tipo de cabelo
  {
    name: 'hair_kind',
    title: 'Tipo de cabelo',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'hair_kind',
        type: 'multiselect',
        options: HAIR_KIND_FILTER_OPTIONS,
      },
    ],
  },
  // 16. DRT
  {
    name: 'licensing',
    title: 'DRT',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'licensing',
        type: 'multiselect',
        options: [
          { value: '1', text: 'Possui DRT', selected: false },
          { value: '2', text: 'DRT Provisório', selected: false },
          { value: '0', text: 'Sem DRT', selected: false },
        ],
      },
    ],
  },
  // 17. Categoria
  {
    name: 'category',
    title: 'Categoria',
    active: true,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'category',
        type: 'multiselect',
        options: CATEGORY_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
        attrs: [],
      },
    ],
  },
  // 18. Mídia do Talento
  {
    name: 'talent_gallery',
    title: 'Mídia do Talento',
    active: false,
    components: [
      {
        title: 'Compo',
        name: 'compo',
        type: 'select',
        options: [
          { value: '', text: 'Faça uma seleção', selected: false },
          { value: '1', text: 'Com conteúdo', selected: false },
          { value: '0', text: 'Sem conteúdo', selected: false },
        ],
      },
      {
        title: 'Fotos / Portfólio',
        name: 'book',
        type: 'select',
        options: [
          { value: '', text: 'Faça uma seleção', selected: false },
          { value: '1', text: 'Com conteúdo', selected: false },
          { value: '0', text: 'Sem conteúdo', selected: false },
        ],
      },
      {
        title: 'Polas',
        name: 'polas',
        type: 'select',
        options: [
          { value: '', text: 'Faça uma seleção', selected: false },
          { value: '1', text: 'Com conteúdo', selected: false },
          { value: '0', text: 'Sem conteúdo', selected: false },
        ],
      },
    ],
  },
  // 19. Idiomas
  {
    name: 'languages',
    title: 'Idiomas',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'languages',
        type: 'abbreviatedMultiselect',
        title: 'Idiomas',
        options: [
          { value: 'PT', text: 'Português', text_cleaned: 'Portugues', selected: false },
          { value: 'EN', text: 'Inglês', text_cleaned: 'Ingles', selected: false },
          { value: 'ES', text: 'Espanhol', text_cleaned: 'Espanhol', selected: false },
          { value: 'FR', text: 'Francês', text_cleaned: 'Frances', selected: false },
          { value: 'IT', text: 'Italiano', text_cleaned: 'Italiano', selected: false },
          { value: 'DE', text: 'Alemão', text_cleaned: 'Alemao', selected: false },
          { value: 'ZH', text: 'Mandarim', text_cleaned: 'Mandarim', selected: false },
          { value: 'JA', text: 'Japonês', text_cleaned: 'Japones', selected: false },
          { value: 'KO', text: 'Coreano', text_cleaned: 'Coreano', selected: false },
          { value: 'RU', text: 'Russo', text_cleaned: 'Russo', selected: false },
          { value: 'AR', text: 'Árabe', text_cleaned: 'Arabe', selected: false },
          { value: 'LIBRAS', text: 'Libras', text_cleaned: 'Libras', selected: false },
        ],
      },
    ],
  },
  // 20. Habilidades
  {
    name: 'skills',
    title: 'Habilidades',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'skills',
        type: 'multiselect',
        options: SKILL_FILTER_OPTIONS,
      },
    ],
  },
  // 21. Etiqueta
  {
    name: 'tags',
    title: 'Etiqueta',
    active: false,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'tags',
        type: 'multiselect',
        options: TAG_OPTIONS.map((opt) => ({
          value: opt.value,
          text: opt.label,
          selected: false,
        })),
        attrs: [],
      },
    ],
  },
  // 22. Status
  {
    name: 'status',
    title: 'Status',
    active: true,
    components: [
      {
        label: 'Selecionar Tudo',
        all: true,
        name: 'status',
        type: 'multiselect',
        options: [
          { value: '1', text: 'Ativo', selected: false },
          { value: '-1', text: 'Stand by', selected: false },
          { value: '0', text: 'Inativo', selected: false },
        ],
        attrs: [],
      },
    ],
  },
  // 23. Ficha online
  {
    name: 'infosheet',
    title: 'Ficha online',
    active: false,
    components: [
      {
        label: 'Origem do cadastro',
        name: 'infosheet',
        type: 'select',
        options: [
          { value: '1', text: 'Enviada via Ficha Online', selected: false },
          { value: '0', text: 'Cadastro interno', selected: false },
        ],
      },
    ],
  },
];

export const INITIAL_NORMALIZED_FILTERS: NormalizedFilterCategory[] =
  normalizeLegacyFilters(LEGACY_FILTERS_DATA);

function toOptionList(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => ({
    value: String(item?.value ?? item?.id ?? item?.label ?? ''),
    label: String(item?.label ?? item?.name ?? item?.value ?? ''),
    selected: false,
  }));
}

export function buildNormalizedFiltersFromSettings(
  settings: Record<string, any> | null | undefined
): NormalizedFilterCategory[] {
  const base = normalizeLegacyFilters(LEGACY_FILTERS_DATA);
  if (!settings || typeof settings !== 'object') return base;

  const rawSkills = settings.habilidades || {};
  const dynamicSkillsOptions: Array<{
    value: string;
    label: string;
    selected: boolean;
    group: string;
  }> = [];

  SKILL_GROUP_LABELS.forEach(({ key, label }) => {
    const list = Array.isArray(rawSkills[key])
      ? rawSkills[key]
      : SKILLS_BY_GROUP[key] || [];
    list.forEach((entry: any) => {
      const skillLabel =
        typeof entry === 'string' ? entry : String(entry?.label ?? entry?.value ?? '');
      if (skillLabel) {
        dynamicSkillsOptions.push({
          value: skillLabel,
          label: skillLabel,
          selected: false,
          group: label,
        });
      }
    });
  });

  return base.map((cat) => {
    switch (cat.id) {
      case 'ethnicity':
        if (Array.isArray(settings.etnias)) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: toOptionList(settings.etnias),
            })),
          };
        }
        return cat;
      case 'skin_tone':
        if (Array.isArray(settings['tom-da-pele'])) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: toOptionList(settings['tom-da-pele']),
            })),
          };
        }
        return cat;
      case 'eyes':
        if (Array.isArray(settings.olhos)) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: toOptionList(settings.olhos),
            })),
          };
        }
        return cat;
      case 'hair':
        if (Array.isArray(settings.cabelo)) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: toOptionList(settings.cabelo),
            })),
          };
        }
        return cat;
      case 'hair_kind':
        if (Array.isArray(settings['tipo-de-cabelo'])) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: [
                ...toOptionList(settings['tipo-de-cabelo']),
                { value: 'bald', label: 'Careca / Raspado', selected: false },
              ],
            })),
          };
        }
        return cat;
      case 'category':
        if (Array.isArray(settings.categorias)) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: toOptionList(settings.categorias),
            })),
          };
        }
        return cat;
      case 'skills':
        if (dynamicSkillsOptions.length > 0) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: dynamicSkillsOptions,
            })),
          };
        }
        return cat;
      case 'tags':
        if (Array.isArray(settings.etiquetas)) {
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: [
                { value: '0', label: 'Sem etiqueta', selected: false },
                ...toOptionList(settings.etiquetas),
              ],
            })),
          };
        }
        return cat;
      default:
        return cat;
    }
  });
}
