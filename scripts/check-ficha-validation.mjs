import assert from 'node:assert/strict';
import {
  normalizePhoneForComparison,
  getEmergencyPhoneConflict,
  PERSONAL_PHONE_CONFLICT_MESSAGE,
  validatePhoneField,
  formatRgMask,
  formatCpfCnpjMask,
  isEmergencyContactComplete,
  stripEmojis,
  containsEmoji,
  deepStripEmojis,
  sanitizeSocialHandle,
  formatPixKeyByType,
  hasInviteNameMismatch,
} from '../src/utils/fichaValidation.js';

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

// PIX formatting by key type
assert.equal(formatPixKeyByType('153.568.644-85 😀', 'CPF / CNPJ'), '153.568.644-85');
assert.equal(formatPixKeyByType('12345678000199🙂', 'CPF / CNPJ'), '12.345.678/0001-99');
assert.equal(formatPixKeyByType('81998646982😀', 'Telefone'), '(81) 99864-6982');
assert.equal(formatPixKeyByType('teste@evora.com 😀 ', 'E-mail'), 'teste@evora.com');
assert.equal(formatPixKeyByType('abc-123!@#😀', 'Chave Aleatória'), 'abc-123');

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

console.log('fichaValidation checks passed');
