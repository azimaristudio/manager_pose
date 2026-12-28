import assert from 'node:assert/strict';
import {
  normalizePhoneForComparison,
  getEmergencyPhoneConflict,
  PERSONAL_PHONE_CONFLICT_MESSAGE,
  validatePhoneField,
  formatRgMask,
  validateRgField,
  isValidCPF,
  isValidCNPJ,
  validateCpfField,
  validateCpfCnpjField,
  formatCnpjMask,
  validateCnpjField,
  formatCpfCnpjMask,
  isEmergencyContactComplete,
  stripEmojis,
  containsEmoji,
  deepStripEmojis,
  sanitizeSocialHandle,
  formatPixKeyByType,
  getPixKeyInputProps,
  validatePixKeyField,
  normalizePortfolioLink,
  validatePortfolioLinkField,
  hasInviteNameMismatch,
} from '../src/utils/fichaValidation.js';
import {
  formatTitleCase,
  toBrazilianTitleCase,
  normalizeStateUF,
  normalizeTalentFormProperNouns,
} from '../src/utils/textFormatters.js';
import {
  MAX_IMAGE_UPLOAD_BYTES,
  diagnoseImageLoadError,
  validateImageFile,
} from '../src/utils/imageFileDiagnostics.js';
import {
  HEIC_CONVERSION_ERROR_MESSAGE,
  isHeicFile,
  replaceHeicExtensionWithJpg,
} from '../src/utils/heicConverter.js';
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

// RG formatting & validation (digits + optional trailing X only, never CPF 000.000.000-00)
assert.equal(formatRgMask('1234567'), '12.345.67');
assert.equal(formatRgMask('12345678'), '12.345.678');
assert.equal(formatRgMask('123456789'), '12.345.678-9');
assert.equal(formatRgMask('12345678x'), '12.345.678-X');
assert.equal(formatRgMask('12345678901'), '12.345.678-90');
assert.equal(formatRgMask('12345ABCDE'), '12.345');
assert.equal(formatRgMask('12.345.678-x 😀'), '12.345.678-X');
assert.equal(validateRgField('12.345.67', { required: true }), '');
assert.equal(validateRgField('12.345.678-X', { required: true }), '');
assert.notEqual(validateRgField('12345ABCDE', { required: true }), '');
assert.notEqual(validateRgField('12X345678', { required: true }), '');
assert.notEqual(validateRgField('1234', { required: true }), '');

// Real CPF & CNPJ check-digit validation
assert.equal(isValidCPF('52998224725'), true);
assert.equal(isValidCPF('111.111.111-11'), false);
assert.equal(isValidCPF('000.000.000-00'), false);
assert.equal(isValidCPF('529.982.247-20'), false);
assert.equal(validateCpfField('529.982.247-25', { required: true }), '');
assert.equal(validateCpfField('111.111.111-11', { required: true }), 'CPF inválido. Verifique os dígitos.');
assert.equal(validateCpfCnpjField('111.111.111-11', { required: true }), 'CPF inválido. Verifique os dígitos.');

assert.equal(isValidCNPJ('11222333000181'), true);
assert.equal(isValidCNPJ('11444777000161'), true);
assert.equal(isValidCNPJ('11.111.111/1111-11'), false);
assert.equal(isValidCNPJ('11.222.333/0001-80'), false);
assert.equal(formatCnpjMask('11222333000181'), '11.222.333/0001-81');
assert.equal(validateCnpjField('11.222.333/0001-81', { required: true }), '');
assert.equal(validateCnpjField('11.111.111/1111-11', { required: true }), 'CNPJ inválido. Verifique os dígitos.');

// PIX formatting, input props & validation by key type
assert.equal(formatPixKeyByType('529.982.247-25 😀', 'CPF / CNPJ'), '529.982.247-25');
assert.equal(formatPixKeyByType('11222333000181🙂', 'CPF / CNPJ'), '11.222.333/0001-81');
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

assert.equal(validatePixKeyField('529.982.247-25', 'CPF / CNPJ', { required: true }), '');
assert.equal(validatePixKeyField('11.222.333/0001-81', 'CPF / CNPJ', { required: true }), '');
assert.equal(validatePixKeyField('111.111.111-11', 'CPF / CNPJ', { required: true }), 'CPF inválido. Verifique os dígitos.');
assert.equal(validatePixKeyField('11.111.111/1111-11', 'CPF / CNPJ', { required: true }), 'CNPJ inválido. Verifique os dígitos.');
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

// Portfolio URL validation & normalization
assert.equal(validatePortfolioLinkField(''), '');
assert.notEqual(validatePortfolioLinkField('abc'), '');
assert.equal(validatePortfolioLinkField('instagram.com/perfil'), '');
assert.equal(validatePortfolioLinkField('behance.net/user'), '');
assert.equal(validatePortfolioLinkField('www.site.com.br'), '');
assert.equal(validatePortfolioLinkField('https://vimeo.com/123'), '');
assert.equal(normalizePortfolioLink('instagram.com/perfil 😀'), 'https://instagram.com/perfil');
assert.equal(normalizePortfolioLink('https://vimeo.com/123'), 'https://vimeo.com/123');
assert.equal(normalizePortfolioLink('abc'), 'abc');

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

// Image file diagnostics & HEIC conversion helpers
const heicCheck = validateImageFile({ name: 'IMG_1234.HEIC', type: 'image/heic', size: 1024 });
assert.equal(heicCheck.ok, false);
assert.equal(heicCheck.code, 'UNSUPPORTED_HEIC');
assert.ok(heicCheck.message.includes('HEIC'));

assert.equal(
  validateImageFile({ name: 'IMG_1234.HEIC', type: 'image/heic', size: 1024 }, { allowHeic: true }).ok,
  true
);
assert.equal(
  validateImageFile({ name: 'IMG_1234.HEIC', type: 'image/heic', size: 0 }, { allowHeic: true }).code,
  'EMPTY_FILE'
);
assert.equal(
  validateImageFile(
    { name: 'IMG_1234.HEIC', type: 'image/heic', size: MAX_IMAGE_UPLOAD_BYTES + 1 },
    { allowHeic: true }
  ).code,
  'FILE_TOO_LARGE'
);
assert.equal(isHeicFile({ name: 'foto.HEIC', type: '' }), true);
assert.equal(isHeicFile({ name: 'foto.heif', type: 'image/heif' }), true);
assert.equal(isHeicFile({ name: 'foto.jpg', type: 'image/jpeg' }), false);
assert.equal(replaceHeicExtensionWithJpg('IMG_1234.HEIC'), 'IMG_1234.jpg');
assert.equal(replaceHeicExtensionWithJpg('portrait.heif'), 'portrait.jpg');
assert.equal(replaceHeicExtensionWithJpg('foto.png'), 'foto.png');

const heicConvErr = new Error(HEIC_CONVERSION_ERROR_MESSAGE);
heicConvErr.code = 'HEIC_CONVERSION_FAILED';
assert.equal(
  diagnoseImageLoadError({
    url: 'blob:http://localhost/abc',
    fileName: 'IMG_1234.HEIC',
    fileType: 'image/heic',
    fileSize: 1024,
    error: heicConvErr,
  }),
  HEIC_CONVERSION_ERROR_MESSAGE
);

const emptyCheck = validateImageFile({ name: 'vazia.jpg', type: 'image/jpeg', size: 0 });
assert.equal(emptyCheck.ok, false);
assert.equal(emptyCheck.code, 'EMPTY_FILE');

const largeBytes = Math.round(14.2 * 1024 * 1024);
const largeCheck = validateImageFile({ name: 'grande.jpg', type: 'image/jpeg', size: largeBytes });
assert.equal(largeCheck.ok, false);
assert.equal(largeCheck.code, 'FILE_TOO_LARGE');
assert.ok(largeCheck.message.includes('14,2 MB'));
assert.ok(largeCheck.message.includes('10 MB'));

const pdfCheck = validateImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 2048 });
assert.equal(pdfCheck.ok, false);
assert.equal(pdfCheck.code, 'UNSUPPORTED_FORMAT');

assert.equal(
  validateImageFile({ name: 'foto.jpg', type: 'image/jpeg', size: MAX_IMAGE_UPLOAD_BYTES }).ok,
  true
);
assert.ok(
  diagnoseImageLoadError({ url: 'blob:http://localhost/abc', fileName: 'foto.jpg', fileType: 'image/jpeg', fileSize: 1024 }).includes('decodificar')
);
assert.ok(
  diagnoseImageLoadError({ url: 'https://cdn.example.com/foto.jpg' }).includes('CORS')
);

// PT-BR Title Case & State UF normalization
assert.equal(formatTitleCase('  maria   da   silva  ✨ 😀 '), 'Maria da Silva');
assert.equal(formatTitleCase('MARIA DA SILVA DOS SANTOS'), 'Maria da Silva dos Santos');
assert.equal(formatTitleCase('Maria DE Souza'), 'Maria de Souza');
assert.equal(formatTitleCase('de souza'), 'De Souza');
assert.equal(formatTitleCase('ana-clara de souza'), 'Ana-Clara de Souza');
assert.equal(formatTitleCase('JEAN-LUC'), 'Jean-Luc');
assert.equal(formatTitleCase('agência évora LTDA'), 'Agência Évora LTDA');
assert.equal(formatTitleCase('studio SP'), 'Studio SP');

assert.equal(toBrazilianTitleCase('barbara cataldo'), 'Barbara Cataldo');
assert.equal(toBrazilianTitleCase('maria da silva dos santos'), 'Maria da Silva dos Santos');
assert.equal(toBrazilianTitleCase('rio de janeiro'), 'Rio de Janeiro');
assert.equal(toBrazilianTitleCase('ana-clara'), 'Ana-Clara');
assert.equal(toBrazilianTitleCase('  sao   paulo  ✨ '), 'São Paulo');
assert.equal(toBrazilianTitleCase('florianopolis'), 'Florianópolis');
assert.equal(toBrazilianTitleCase('joao pessoa'), 'João Pessoa');
assert.equal(toBrazilianTitleCase('belem'), 'Belém');
assert.equal(toBrazilianTitleCase('brasilia'), 'Brasília');
assert.equal(toBrazilianTitleCase('goiania'), 'Goiânia');
assert.equal(toBrazilianTitleCase('maceio'), 'Maceió');
assert.equal(toBrazilianTitleCase('niteroi'), 'Niterói');
assert.equal(toBrazilianTitleCase('sao luis'), 'São Luís');
assert.equal(toBrazilianTitleCase('vitoria'), 'Vitória');
assert.equal(normalizeStateUF('sp'), 'SP');
assert.equal(normalizeStateUF(' pe '), 'PE');
assert.equal(normalizeStateUF('minas gerais'), 'Minas Gerais');

const normalizedPayload = normalizeTalentFormProperNouns({
  personal: {
    stageName: 'barbara cataldo',
    fullName: 'barbara cataldo dos santos',
    birthCity: 'sao paulo',
    city: 'rio de janeiro',
    neighborhood: 'jardim paulista',
    street: 'rua augusta',
    currentAddress: 'apto 12 bloco b',
    state: 'sp',
    nationality: 'BR',
    email: 'BARBARA@EXAMPLE.COM',
    socials: { instagram: '@barbaracataldo' },
    relatedContacts: [{ id: 1, name: 'maria da silva', phone: '11999999999' }],
  },
  paymentInfo: {
    pixKey: 'barbara@example.com',
    pixHolderName: 'barbara cataldo',
    holderName: 'barbara cataldo',
  },
});
assert.equal(normalizedPayload.personal.stageName, 'Barbara Cataldo');
assert.equal(normalizedPayload.personal.fullName, 'Barbara Cataldo dos Santos');
assert.equal(normalizedPayload.personal.birthCity, 'São Paulo');
assert.equal(normalizedPayload.personal.city, 'Rio de Janeiro');
assert.equal(normalizedPayload.personal.state, 'SP');
assert.equal(normalizedPayload.personal.nationality, 'BR');
assert.equal(normalizedPayload.personal.email, 'BARBARA@EXAMPLE.COM');
assert.equal(normalizedPayload.personal.socials.instagram, '@barbaracataldo');
assert.equal(normalizedPayload.personal.relatedContacts[0].name, 'Maria da Silva');
assert.equal(normalizedPayload.paymentInfo.pixKey, 'barbara@example.com');
assert.equal(normalizedPayload.paymentInfo.pixHolderName, 'Barbara Cataldo');

console.log('fichaValidation checks passed');
