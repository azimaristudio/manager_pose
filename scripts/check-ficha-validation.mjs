import assert from 'node:assert/strict';
import {
  normalizePhoneForComparison,
  getEmergencyPhoneConflict,
  PERSONAL_PHONE_CONFLICT_MESSAGE,
  validatePhoneField,
  formatRgMask,
  validateRgField,
  formatCpfCnpjMask,
  isEmergencyContactComplete,
  stripEmojis,
  containsEmoji,
  deepStripEmojis,
  sanitizeSocialHandle,
  formatPixKeyByType,
  getPixKeyInputProps,
  validatePixKeyField,
  hasInviteNameMismatch,
} from '../src/utils/fichaValidation.js';
import {
  COMPOSITE_LAYOUTS,
  resolveCompositeLayout,
} from '../src/constants/compositeLayouts.js';
import {
  buildCompositeSpecs,
  formatBodyCm,
  formatHeightFromCm,
  formatShoeSize,
  formatWeightFromKg,
  translateCategoryToEnglish,
  translateEyesToEnglish,
  translateHairToEnglish,
  translateLanguagesToEnglish,
} from '../src/utils/compositeMeasurements.js';

// normalizePhoneForComparison
for (const v of [
  '(81) 99864-6982',
  '81998646982',
  '+55 (81) 99864-6982',
  '5581998646982',
]) {
  assert.equal(normalizePhoneForComparison(v), '81998646982', v);
}
assert.equal(normalizePhoneForComparison('(81) 3333-4444'), '8133334444');
assert.equal(normalizePhoneForComparison('2025550123', '+1'), '12025550123');
assert.equal(normalizePhoneForComparison(''), '');

// Igual ao telefone pessoal (com e sem +55)
const personal = getEmergencyPhoneConflict({
  phone: '+55 (81) 99864-6982',
  index: 0,
  talentPhones: ['(81) 99864-6982'],
  emergencyContacts: [],
});
assert.equal(personal.type, 'personal');
assert.equal(personal.message, PERSONAL_PHONE_CONFLICT_MESSAGE);

// Duplicado entre Contato #1 e #2
const contacts = [
  { name: 'Joana', relation: 'Mãe', phone: '(81) 98888-7777' },
  { name: '', relation: '', phone: '81988887777' },
];
const dup = getEmergencyPhoneConflict({
  phone: contacts[1].phone,
  index: 1,
  talentPhones: ['(81) 99864-6982'],
  emergencyContacts: contacts,
});
assert.equal(
  dup.message,
  'Este número já foi adicionado no Contato #1 (Joana — Mãe). Informe um número diferente.'
);
const dupBlank = getEmergencyPhoneConflict({
  phone: '81988887777',
  index: 1,
  emergencyContacts: [{ name: '', relation: '', phone: '81988887777' }, {}],
});
assert.equal(
  dupBlank.message,
  'Este número já foi adicionado no Contato #1. Informe um número diferente.'
);
assert.equal(
  getEmergencyPhoneConflict({
    phone: contacts[0].phone,
    index: 0,
    emergencyContacts: contacts,
  }),
  null
);

// Números distintos e incompletos
assert.equal(
  getEmergencyPhoneConflict({
    phone: '(11) 97777-6666',
    index: 1,
    talentPhones: ['(81) 99864-6982'],
    emergencyContacts: contacts,
  }),
  null
);
assert.equal(
  getEmergencyPhoneConflict({
    phone: '(81) 9986',
    index: 0,
    talentPhones: ['(81) 9986'],
  }),
  null
);

// Verificações existentes
assert.equal(validatePhoneField('(81) 99864-6982'), '');
assert.notEqual(validatePhoneField('123', { required: true }), '');
assert.equal(typeof formatRgMask('123456789'), 'string');
assert.equal(typeof formatCpfCnpjMask('12345678901'), 'string');
assert.equal(
  isEmergencyContactComplete({
    relation: 'Mãe',
    name: 'Joana',
    phone: '(81) 98888-7777',
  }),
  true
);

// Emoji sanitization (must preserve 0-9, #, *, @, -, /, ., _, and PT-BR accents)
assert.equal(stripEmojis('153.568.644-85 😀'), '153.568.644-85 ');
assert.equal(stripEmojis('Jaboatão dos Guararapes🙂'), 'Jaboatão dos Guararapes');
assert.equal(stripEmojis('Rua Cuiabá🙂 2092😀'), 'Rua Cuiabá 2092');
assert.equal(stripEmojis('São Paulo Conceição 🇧🇷 👨‍👩‍👧 👍🏽 ❤️ ✨'), 'São Paulo Conceição     ');
assert.equal(stripEmojis('0123456789#*@-/. _? &'), '0123456789#*@-/. _? &');
assert.equal(stripEmojis('2092A S/N'), '2092A S/N');
assert.equal(containsEmoji('Jaboatão🙂'), true);
assert.equal(containsEmoji('São Paulo 0123456789#*'), false);

const nestedWithEmojis = {
  city: 'Jaboatão dos Guararapes🙂',
  streetNumber: '2092😀',
  list: ['153.568.644-85 😀', 'Conceição ❤️'],
};
assert.deepEqual(deepStripEmojis(nestedWithEmojis), {
  city: 'Jaboatão dos Guararapes',
  streetNumber: '2092',
  list: ['153.568.644-85 ', 'Conceição '],
});

// RG formatting & validation (never CPF 000.000.000-00)
assert.equal(formatRgMask('1234567'), '12.345.67');
assert.equal(formatRgMask('12345678'), '12.345.678');
assert.equal(formatRgMask('123456789'), '12.345.678-9');
assert.equal(formatRgMask('12345678x'), '12.345.678-X');
assert.equal(formatRgMask('12345678901'), '12.345.678-90');
assert.equal(formatRgMask('mg12345678'), 'MG-12.345.678');
assert.equal(formatRgMask('12.345.678-x 😀'), '12.345.678-X');
assert.equal(validateRgField('12.345.67', { required: true }), '');
assert.equal(validateRgField('12.345.678-X', { required: true }), '');
assert.equal(validateRgField('MG-12.345.678', { required: true }), '');
assert.notEqual(validateRgField('1234', { required: true }), '');

// PIX formatting, input props & validation by key type
assert.equal(formatPixKeyByType('153.568.644-85 😀', 'CPF / CNPJ'), '153.568.644-85');
assert.equal(formatPixKeyByType('12345678000199🙂', 'CPF / CNPJ'), '12.345.678/0001-99');
assert.equal(formatPixKeyByType('81998646982😀', 'Celular'), '(81) 9 9864-6982');
assert.equal(formatPixKeyByType('+55 (81) 9 9864-6982', 'Celular'), '(81) 9 9864-6982');
assert.equal(formatPixKeyByType('81998646982😀', 'Telefone'), '(81) 9 9864-6982');
assert.equal(formatPixKeyByType('Teste@Evora.com 😀 ', 'E-mail'), 'teste@evora.com');
assert.equal(formatPixKeyByType('abc-123!@#😀', 'Chave Aleatória'), 'abc-123');

assert.equal(getPixKeyInputProps('CPF / CNPJ').inputMode, 'numeric');
assert.equal(getPixKeyInputProps('Celular').placeholder, '(99) 9 9999-9999');
assert.equal(getPixKeyInputProps('E-mail').inputMode, 'email');
assert.equal(getPixKeyInputProps('E-mail').placeholder, 'exemplo@email.com');
assert.equal(getPixKeyInputProps('Chave Aleatória').placeholder, 'Cole sua chave aleatória PIX');

assert.equal(validatePixKeyField('153.568.644-85', 'CPF / CNPJ', { required: true }), '');
assert.equal(validatePixKeyField('12.345.678/0001-99', 'CPF / CNPJ', { required: true }), '');
assert.notEqual(validatePixKeyField('12345', 'CPF / CNPJ', { required: true }), '');
assert.equal(validatePixKeyField('(81) 9 9864-6982', 'Celular', { required: true }), '');
assert.notEqual(validatePixKeyField('(81) 9864-698', 'Celular', { required: true }), '');
assert.equal(validatePixKeyField('teste@evora.com', 'E-mail', { required: true }), '');
assert.notEqual(validatePixKeyField('teste@evora', 'E-mail', { required: true }), '');
assert.equal(
  validatePixKeyField('123e4567-e89b-12d3-a456-426614174000', 'Chave Aleatória', { required: true }),
  ''
);
assert.notEqual(validatePixKeyField('curta-123', 'Chave Aleatória', { required: true }), '');

// Social handle sanitization
assert.equal(sanitizeSocialHandle('@modelo.evora_1 😀'), 'modelo.evora_1');
assert.equal(sanitizeSocialHandle('https://instagram.com/evora.models/?hl=pt-br'), 'evora.models');

// Invite name mismatch detection
assert.equal(hasInviteNameMismatch('João Paulo', 'Joao Paulo Silva'), false);
assert.equal(hasInviteNameMismatch('Maria Clara', 'Clara Mendes'), false);
assert.equal(hasInviteNameMismatch('Maria Clara Silva', 'Pedro Henrique Costa'), true);
assert.equal(hasInviteNameMismatch('Ana de Souza', 'Pedro de Lima'), true);
assert.equal(hasInviteNameMismatch('', 'Pedro Henrique'), false);
assert.equal(hasInviteNameMismatch('Maria Clara', ''), false);

// Composite layouts & English measurement conversions
assert.deepEqual(
  COMPOSITE_LAYOUTS.map((l) => l.totalSlots),
  [5, 3, 4, 6, 5]
);
assert.equal(
  resolveCompositeLayout('High Fashion Minimal (1 Capa + 4 Verso)').id,
  'high_fashion_minimal'
);
assert.equal(formatHeightFromCm(178, 'imperial'), `5'10"`);
assert.equal(formatHeightFromCm(178, 'both'), `5'10" (178 cm)`);
assert.equal(formatBodyCm(89, 'imperial'), '35"');
assert.equal(formatBodyCm(70, 'imperial'), '27.5"');
assert.equal(formatBodyCm(96, 'imperial'), '38"');
assert.equal(formatWeightFromKg(55, 'lbs'), '121 lbs');
assert.equal(formatShoeSize('38', 'EU', false), 'EU 40');
assert.equal(formatShoeSize('38 BR', 'US', false), 'US 8.5');
assert.equal(formatShoeSize('40', 'US_EU', true), 'US 8.5 / EU 42');
assert.equal(translateEyesToEnglish('Castanhos Escuros'), 'Dark Brown');
assert.equal(translateHairToEnglish('Loiro'), 'Blonde');
assert.equal(translateCategoryToEnglish('Influenciador / Digital'), 'Digital Creator');
assert.equal(
  translateLanguagesToEnglish('Português (Nativo), Inglês (Fluente)'),
  'Portuguese, English'
);

const maleSpecs = buildCompositeSpecs(
  {
    personal: { gender: 'man' },
    measurements: { height: '185', bust: '100', waist: '80', hips: '98', shoes: '42', weight: '78' },
    attributes: { eyesLabel: 'Verdes', hairLabel: 'Preto' },
  },
  { preset: 'imperial', length: 'imperial', weight: 'lbs', shoes: 'US' }
);
const chestSpec = maleSpecs.allSpecs.find((s) => s.id === 'bust');
assert.equal(chestSpec?.label, 'CHEST');
assert.equal(chestSpec?.value, '39.5"');
assert.equal(maleSpecs.allSpecs.find((s) => s.id === 'eyes')?.value, 'Green');
assert.equal(maleSpecs.allSpecs.find((s) => s.id === 'hair')?.value, 'Black');

console.log('fichaValidation checks passed');
