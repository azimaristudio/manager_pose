/**
 * Arrays estáticos de dados mocados baseados na estrutura do `.json` legado
 * para alimentar os selects, dropdowns e seletores do módulo "Agregar Talento".
 */

export const OFFICE_OPTIONS = [
  { value: '2848', label: 'ÉVORA MODELS' },
  { value: '0', label: 'Sem unidade' },
];

export const STATUS_OPTIONS = [
  { value: '1', label: 'Ativo' },
  { value: '-1', label: 'Stand by' },
  { value: '0', label: 'Inativo' },
];

export const CATEGORY_OPTIONS = [
  { value: '1', label: 'Modelo' },
  { value: '2', label: 'Ator' },
  { value: '3', label: 'Celebridade' },
  { value: '4', label: 'Influenciador / Digital' },
  { value: '5', label: 'Figurante' },
];

const CATEGORY_ALIAS_TO_ID = {
  1: '1',
  modelo: '1',
  model: '1',
  2: '2',
  ator: '2',
  atriz: '2',
  actor: '2',
  3: '3',
  celebridade: '3',
  celebrity: '3',
  4: '4',
  'influenciador / digital': '4',
  'influenciador/digital': '4',
  influenciador: '4',
  influencer: '4',
  digital: '4',
  5: '5',
  figurante: '5',
  extra: '5',
};

const CATEGORY_LABEL_BY_ID = Object.fromEntries(
  CATEGORY_OPTIONS.map((opt) => [opt.value, opt.label])
);

function normalizeCategoryToken(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeCategoryIds(rawInput, customOptions = []) {
  if (rawInput === null || rawInput === undefined || rawInput === '') {
    return [];
  }

  const customAliasMap = new Map();
  if (Array.isArray(customOptions)) {
    customOptions.forEach((opt) => {
      if (!opt) return;
      const val = String(opt.value ?? opt.id ?? '').trim();
      const lbl = String(opt.label ?? opt.name ?? '').trim();
      if (!val) return;
      customAliasMap.set(normalizeCategoryToken(val), val);
      if (lbl) customAliasMap.set(normalizeCategoryToken(lbl), val);
    });
  }

  const rawItems = Array.isArray(rawInput)
    ? rawInput
    : typeof rawInput === 'string'
    ? rawInput.split(',')
    : [rawInput];

  const seen = new Set();
  const result = [];

  for (const item of rawItems) {
    if (item === null || item === undefined) continue;
    const rawStr =
      typeof item === 'object'
        ? item.value ?? item.id ?? item.label ?? item.name ?? ''
        : item;
    const token = normalizeCategoryToken(rawStr);
    if (!token) continue;
    const mappedId =
      CATEGORY_ALIAS_TO_ID[token] ||
      customAliasMap.get(token) ||
      String(rawStr).trim();
    if (mappedId && !seen.has(mappedId)) {
      seen.add(mappedId);
      result.push(mappedId);
    }
  }

  return result;
}

export function categoryIdsToLabels(rawInput, customOptions = []) {
  const ids = normalizeCategoryIds(rawInput, customOptions);
  const customLabelMap = new Map();
  if (Array.isArray(customOptions)) {
    customOptions.forEach((opt) => {
      if (!opt) return;
      const val = String(opt.value ?? opt.id ?? '').trim();
      const lbl = String(opt.label ?? opt.name ?? val).trim();
      if (val) customLabelMap.set(val, lbl);
    });
  }
  return ids
    .map((id) => customLabelMap.get(id) || CATEGORY_LABEL_BY_ID[id] || id)
    .filter(Boolean);
}

export function extractTalentCategoryIds(talent, { fallback = ['1'] } = {}) {
  if (!talent || typeof talent !== 'object') {
    return [...fallback];
  }

  const candidates = [
    talent?.personal?.categories,
    talent?.personal?.categorias,
    talent?.personal?.category,
    talent?.personal?.categoria,
    talent?.categories,
    talent?.categorias,
    talent?.category,
    talent?.categoria,
    talent?.overview?.info?.categorias,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeCategoryIds(candidate);
    if (normalized.length > 0) {
      return normalized;
    }
  }

  return [...fallback];
}

export const TAG_OPTIONS = [
  { value: '0', label: 'Sem etiqueta' },
  { value: 'commercial', label: 'Perfil Comercial' },
  { value: 'fashion', label: 'High Fashion / Passarela' },
  { value: 'curve', label: 'Plus Size / Curve' },
  { value: 'kids', label: 'Kids & Teens' },
  { value: 'new_face', label: 'New Face' },
];

export const GENDER_OPTIONS = [
  { value: 'woman', label: 'Feminino' },
  { value: 'man', label: 'Masculino' },
  { value: 'undefined', label: 'Indefinido' },
];

export const GENDER_IDENTITY_OPTIONS = [
  { value: 'Female', label: 'Female (Feminino)' },
  { value: 'Male', label: 'Male (Masculino)' },
  { value: 'Genderfluid', label: 'Genderfluid (Gênero Fluido)' },
  { value: 'NonBinary', label: 'Não-binário' },
];

export const PRONOUN_OPTIONS = [
  { value: 'ela_dela', label: 'Ela / Dela' },
  { value: 'ele_dele', label: 'Ele / Dele' },
  { value: 'elu_delu', label: 'Elu / Delu' },
];

export const SKIN_TONE_OPTIONS = [
  { value: 'muito_clara', label: 'Muito Clara' },
  { value: 'clara', label: 'Clara' },
  { value: 'morena_clara', label: 'Média / Morena Clara' },
  { value: 'morena', label: 'Morena / Parda' },
  { value: 'negra', label: 'Negra' },
  { value: 'retinta', label: 'Negra Retinta' },
];

export {
  ETHNICITY_OPTIONS,
  normalizeEthnicity,
  getEthnicityLabelEn,
} from '../constants/ethnicityOptions';

export const EYES_OPTIONS = [
  { value: 'dark_brown', label: 'Castanhos Escuros' },
  { value: 'brown', label: 'Castanhos' },
  { value: 'hazel', label: 'Mel / Avelã' },
  { value: 'green', label: 'Verdes' },
  { value: 'blue', label: 'Azuis' },
  { value: 'black', label: 'Pretos' },
  { value: 'gray', label: 'Cinzas' },
];

export const HAIR_COLOR_OPTIONS = [
  { value: 'black', label: 'Preto' },
  { value: 'dark_brown', label: 'Castanho Escuro' },
  { value: 'brown', label: 'Castanho Médio' },
  { value: 'light_brown', label: 'Castanho Claro' },
  { value: 'blonde', label: 'Loiro' },
  { value: 'platinum', label: 'Loiro Platinado' },
  { value: 'red', label: 'Ruivo' },
  { value: 'gray', label: 'Grisalho / Branco' },
  { value: 'colored', label: 'Colorido / Fantasia' },
];

export const HAIR_LENGTH_OPTIONS = [
  { value: 'bald', label: 'Raspado / Careca' },
  { value: 'very_short', label: 'Muito Curto' },
  { value: 'short', label: 'Curto' },
  { value: 'medium', label: 'Médio (Ombros)' },
  { value: 'long', label: 'Longo' },
  { value: 'very_long', label: 'Muito Longo' },
];

export const HAIR_TYPE_OPTIONS = [
  { value: 'straight', label: 'Liso' },
  { value: 'wavy', label: 'Ondulado' },
  { value: 'curly', label: 'Cacheado' },
  { value: 'coily', label: 'Crespo / Afro' },
  { value: 'dreadlocks', label: 'Dreadlocks / Tranças' },
];

// Geradores de faixas numéricas baseados nas opções do JSON legado
export const HEIGHT_OPTIONS = Array.from({ length: 71 }, (_, i) => {
  const cm = 140 + i; // 140cm a 210cm
  return { value: String(cm), label: `${cm} cm` };
});

export const WEIGHT_OPTIONS = Array.from({ length: 81 }, (_, i) => {
  const kg = 40 + i; // 40kg a 120kg
  return { value: String(kg), label: `${kg} kg` };
});

export const BUST_WAIST_HIPS_OPTIONS = Array.from({ length: 71 }, (_, i) => {
  const cm = 55 + i; // 55cm a 125cm
  return { value: String(cm), label: `${cm} cm` };
});

export const SHIRT_SIZE_OPTIONS = [
  { value: 'PP', label: 'PP / XS' },
  { value: 'P', label: 'P / S' },
  { value: 'M', label: 'M' },
  { value: 'G', label: 'G / L' },
  { value: 'GG', label: 'GG / XL' },
  { value: 'XG', label: 'XG / XXL' },
];

export const MANNEQUIN_OPTIONS = [
  'PP', 'P', 'M', 'G', 'GG', 'XG',
  '32', '34', '36', '38', '40', '42', '44', '46', '48', '50', '52',
].map((size) => ({ value: size, label: size }));

export const SHOES_OPTIONS = [
  '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45',
].map((size) => ({ value: size, label: size }));

export const NATIONALITY_OPTIONS = [
  { value: 'BR', label: 'Brasil' },
  { value: 'PT', label: 'Portugal' },
  { value: 'AR', label: 'Argentina' },
  { value: 'US', label: 'Estados Unidos' },
  { value: 'IT', label: 'Itália' },
  { value: 'FR', label: 'França' },
  { value: 'ES', label: 'Espanha' },
];

export const STATE_OPTIONS = [
  { value: 'SP', label: 'São Paulo' },
  { value: 'RJ', label: 'Rio de Janeiro' },
  { value: 'MG', label: 'Minas Gerais' },
  { value: 'RS', label: 'Rio Grande do Sul' },
  { value: 'PR', label: 'Paraná' },
  { value: 'SC', label: 'Santa Catarina' },
  { value: 'BA', label: 'Bahia' },
  { value: 'DF', label: 'Distrito Federal' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'PT', label: 'Português' },
  { value: 'EN', label: 'Inglês' },
  { value: 'ES', label: 'Espanhol' },
  { value: 'FR', label: 'Francês' },
  { value: 'IT', label: 'Italiano' },
  { value: 'DE', label: 'Alemão' },
  { value: 'LIBRAS', label: 'Libras' },
];

export const LANGUAGE_LEVEL_OPTIONS = [
  { value: 'basic', label: 'Básico' },
  { value: 'intermediary', label: 'Intermediário' },
  { value: 'advanced', label: 'Avançado' },
  { value: 'fluent', label: 'Fluente' },
  { value: 'native', label: 'Nativo' },
];

export const CONTACT_RELATION_OPTIONS = [
  { value: 'Mãe', label: 'Mãe' },
  { value: 'Pai', label: 'Pai' },
  { value: 'Cônjuge / Parceiro(a)', label: 'Cônjuge / Parceiro(a)' },
  { value: 'Irmão / Irmã', label: 'Irmão / Irmã' },
  { value: 'Responsável Legal', label: 'Responsável Legal' },
  { value: 'Amigo(a)', label: 'Amigo(a)' },
  { value: 'Agente / Empresário(a)', label: 'Agente / Empresário(a)' },
  { value: 'Outro', label: 'Outro' },
];

const CONTACT_RELATION_ALIASES = {
  mother: 'Mãe',
  mae: 'Mãe',
  father: 'Pai',
  pai: 'Pai',
  spouse: 'Cônjuge / Parceiro(a)',
  conjuge: 'Cônjuge / Parceiro(a)',
  parceiro: 'Cônjuge / Parceiro(a)',
  parceira: 'Cônjuge / Parceiro(a)',
  'conjuge / parceiro(a)': 'Cônjuge / Parceiro(a)',
  sibling: 'Irmão / Irmã',
  irmao: 'Irmão / Irmã',
  irma: 'Irmão / Irmã',
  'irmao / irma': 'Irmão / Irmã',
  legal_guardian: 'Responsável Legal',
  responsavel: 'Responsável Legal',
  'responsavel legal': 'Responsável Legal',
  friend: 'Amigo(a)',
  amigo: 'Amigo(a)',
  amiga: 'Amigo(a)',
  'amigo(a)': 'Amigo(a)',
  agent: 'Agente / Empresário(a)',
  agente: 'Agente / Empresário(a)',
  'agente / booker': 'Agente / Empresário(a)',
  empresario: 'Agente / Empresário(a)',
  empresaria: 'Agente / Empresário(a)',
  'agente / empresario(a)': 'Agente / Empresário(a)',
  other: 'Outro',
  outro: 'Outro',
};

export function normalizeContactRelation(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return '';

  const canonical = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (CONTACT_RELATION_ALIASES[canonical]) {
    return CONTACT_RELATION_ALIASES[canonical];
  }

  const exact = CONTACT_RELATION_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === trimmed.toLowerCase()
  );
  return exact ? exact.value : trimmed;
}

export function extractContactRelation(contact) {
  if (!contact || typeof contact !== 'object') return '';
  return normalizeContactRelation(
    contact.relacao ||
      contact.relation ||
      contact.parentesco ||
      contact.tipo ||
      ''
  );
}

export const SKILLS_BY_GROUP = {
  sport: [
    'Acrobacia',
    'Artes Marciais / Boxe',
    'Atletismo / Corrida',
    'Basquete',
    'Ciclismo',
    'Crossfit / Musculação',
    'Equitação',
    'Futebol',
    'Ginástica Artística / Rítmica',
    'Natação',
    'Patinação / Skate',
    'Surf',
    'Tênis / Beach Tennis',
    'Yoga / Pilates',
  ],
  drive_pilot: [
    'Aeromodelo',
    'Asa Delta',
    'Barco / Lancha',
    'Caminhão (CNH C/D/E)',
    'Carro Automático (CNH B)',
    'Carro Manual (CNH B)',
    'Helicóptero / Avião',
    'Jet Ski',
    'Kart / Pilotagem Esportiva',
    'Motocicleta (CNH A)',
  ],
  music: [
    'Bateria / Percussão',
    'Canto Lírico',
    'Canto Popular / Pop',
    'Contrabaixo',
    'DJ / Produção Musical',
    'Flauta / Sopro',
    'Guitarra',
    'Piano / Teclado',
    'Saxofone',
    'Ukulele',
    'Violão',
    'Violino',
  ],
  other_skills: [
    'Apresentador(a) / Mestre de Cerimônias',
    'Ballet Clássico',
    'Circo / Malabares / Tecido Acrobático',
    'Dança Contemporânea',
    'Dança de Salão / Tango / Samba',
    'Dança Urbana / Hip-Hop / Street',
    'Dublagem / Locução',
    'Gastronomia / Culinária',
    'Improviso / Stand-up Comedy',
    'Sapateado / Jazz Musical',
    'Teatro / Dramaturgia',
  ],
};

export const MARITAL_STATUS_OPTIONS = [
  { value: 'single', label: 'Solteiro(a)' },
  { value: 'married', label: 'Casado(a)' },
  { value: 'stable_union', label: 'União Estável' },
  { value: 'divorced', label: 'Divorciado(a)' },
  { value: 'widowed', label: 'Viúvo(a)' },
];

export const CHILDREN_OPTIONS = [
  { value: '0', label: 'Não possui filhos' },
  { value: '1', label: '1 filho(a)' },
  { value: '2', label: '2 filhos(as)' },
  { value: '3+', label: '3 ou mais filhos(as)' },
];

export const BANK_PERSON_TYPE_OPTIONS = [
  { value: 'PF', label: 'Pessoa Física (CPF)' },
  { value: 'PJ', label: 'Pessoa Jurídica (CNPJ)' },
];

export const BANK_ACCOUNT_TYPE_OPTIONS = [
  { value: 'checking', label: 'Conta Corrente' },
  { value: 'savings', label: 'Conta Poupança' },
  { value: 'payment', label: 'Conta de Pagamento / PIX' },
];

export const PHONE_COUNTRIES = [
  {
    code: 'BR',
    name: 'Brasil',
    ddi: '+55',
    flag: '🇧🇷',
    maxDigits: 11,
    placeholder: '(11) 99999-9999',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return `(${d}`;
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10)
        return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6, 10)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
    },
  },
  {
    code: 'US',
    name: 'Estados Unidos / Canadá',
    ddi: '+1',
    flag: '🇺🇸',
    maxDigits: 10,
    placeholder: '(201) 555-0123',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 3) return `(${d}`;
      if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
      return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 10)}`;
    },
  },
  {
    code: 'PT',
    name: 'Portugal',
    ddi: '+351',
    flag: '🇵🇹',
    maxDigits: 9,
    placeholder: '912 345 678',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 3) return d;
      if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
      return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 9)}`;
    },
  },
  {
    code: 'AR',
    name: 'Argentina',
    ddi: '+54',
    flag: '🇦🇷',
    maxDigits: 10,
    placeholder: '11 2345-6789',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return d;
      if (d.length <= 6) return `${d.slice(0, 2)} ${d.slice(2)}`;
      return `${d.slice(0, 2)} ${d.slice(2, 6)}-${d.slice(6, 10)}`;
    },
  },
  {
    code: 'GB',
    name: 'Reino Unido',
    ddi: '+44',
    flag: '🇬🇧',
    maxDigits: 10,
    placeholder: '7400 123456',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 4) return d;
      return `${d.slice(0, 4)} ${d.slice(4, 10)}`;
    },
  },
  {
    code: 'FR',
    name: 'França',
    ddi: '+33',
    flag: '🇫🇷',
    maxDigits: 9,
    placeholder: '6 12 34 56 78',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 1) return d;
      const rest = d.slice(1, 9).match(/.{1,2}/g) || [];
      return [d.slice(0, 1), ...rest].join(' ');
    },
  },
  {
    code: 'ES',
    name: 'Espanha',
    ddi: '+34',
    flag: '🇪🇸',
    maxDigits: 9,
    placeholder: '612 34 56 78',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 3) return d;
      const rest = d.slice(3, 9).match(/.{1,2}/g) || [];
      return [d.slice(0, 3), ...rest].join(' ');
    },
  },
  {
    code: 'IT',
    name: 'Itália',
    ddi: '+39',
    flag: '🇮🇹',
    maxDigits: 10,
    placeholder: '312 345 6789',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 3) return d;
      if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
      return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 10)}`;
    },
  },
  {
    code: 'DE',
    name: 'Alemanha',
    ddi: '+49',
    flag: '🇩🇪',
    maxDigits: 11,
    placeholder: '1512 3456789',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 4) return d;
      return `${d.slice(0, 4)} ${d.slice(4, 11)}`;
    },
  },
  {
    code: 'MX',
    name: 'México',
    ddi: '+52',
    flag: '🇲🇽',
    maxDigits: 10,
    placeholder: '55 1234 5678',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return d;
      if (d.length <= 6) return `${d.slice(0, 2)} ${d.slice(2)}`;
      return `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6, 10)}`;
    },
  },
  {
    code: 'UY',
    name: 'Uruguai',
    ddi: '+598',
    flag: '🇺🇾',
    maxDigits: 8,
    placeholder: '94 123 456',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return d;
      if (d.length <= 5) return `${d.slice(0, 2)} ${d.slice(2)}`;
      return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)}`;
    },
  },
  {
    code: 'CL',
    name: 'Chile',
    ddi: '+56',
    flag: '🇨🇱',
    maxDigits: 9,
    placeholder: '9 1234 5678',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 1) return d;
      if (d.length <= 5) return `${d.slice(0, 1)} ${d.slice(1)}`;
      return `${d.slice(0, 1)} ${d.slice(1, 5)} ${d.slice(5, 9)}`;
    },
  },
  {
    code: 'CO',
    name: 'Colômbia',
    ddi: '+57',
    flag: '🇨🇴',
    maxDigits: 10,
    placeholder: '300 123 4567',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 3) return d;
      if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
      return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 10)}`;
    },
  },
  {
    code: 'CH',
    name: 'Suíça',
    ddi: '+41',
    flag: '🇨🇭',
    maxDigits: 9,
    placeholder: '78 123 45 67',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return d;
      if (d.length <= 5) return `${d.slice(0, 2)} ${d.slice(2)}`;
      if (d.length <= 7) return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
      return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
    },
  },
  {
    code: 'JP',
    name: 'Japão',
    ddi: '+81',
    flag: '🇯🇵',
    maxDigits: 10,
    placeholder: '90-1234-5678',
    format: (d) => {
      if (!d) return '';
      if (d.length <= 2) return d;
      if (d.length <= 6) return `${d.slice(0, 2)}-${d.slice(2)}`;
      return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}`;
    },
  },
];

export function getCountryByDdi(ddi = '+55') {
  return (
    PHONE_COUNTRIES.find((c) => c.ddi === ddi) || PHONE_COUNTRIES[0]
  );
}

export function formatPhoneForCountry(rawInput = '', ddi = '+55') {
  const country = getCountryByDdi(ddi);
  const digits = String(rawInput).replace(/\D/g, '').slice(0, country.maxDigits);
  return country.format(digits);
}


