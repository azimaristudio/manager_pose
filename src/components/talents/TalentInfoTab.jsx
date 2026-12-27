import React, { useEffect, useState } from 'react';
import {
  User,
  Ruler,
  ShieldAlert,
  AlertTriangle,
  MapPin,
  AtSign,
  PhoneCall,
  CreditCard,
  Copy,
  Check,
  CheckCircle2,
} from 'lucide-react';
import {
  EYES_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  GENDER_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
  LANGUAGE_LEVEL_OPTIONS,
  LANGUAGE_OPTIONS,
  NATIONALITY_OPTIONS,
  PRONOUN_OPTIONS,
  SKIN_TONE_OPTIONS,
  extractContactRelation,
  normalizeEthnicity,
} from '../../data/talentFormOptions';
import { formatBodyDetailDisplay } from '../../utils/bodyDetailsUtils';
import {
  normalizeCountryName,
  normalizeStateName,
} from '../../constants/locations';
import { useAccounting } from '../../context/AccountingContext';
import { formatCurrencyByCode } from '../../utils/accountingLedger';
import { useTalentSettings } from '../../context/TalentSettingsContext';

const FALLBACK = 'Não informado';

function lookupOptionLabel(options, rawValue, fallback = FALLBACK) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return fallback;
  }
  const str = String(rawValue).trim();
  if (!str || str === '—') return fallback;
  const match = options.find(
    (opt) =>
      String(opt.value).toLowerCase() === str.toLowerCase() ||
      String(opt.label).toLowerCase() === str.toLowerCase()
  );
  return match ? match.label : str;
}

function cleanDisplay(value, suffix = '') {
  if (value === null || value === undefined || value === '') return FALLBACK;
  const str = String(value).trim();
  if (!str || str === '—') return FALLBACK;
  if (suffix && str.toLowerCase().endsWith(suffix.trim().toLowerCase())) {
    return str;
  }
  return suffix ? `${str}${suffix}` : str;
}

function formatBooleanRestriction(rawValue, notes = '') {
  const normalized = String(rawValue || '').trim().toLowerCase();
  const cleanNotes = String(notes || '').trim();

  if (normalized === 'yes' || normalized === 'sim' || rawValue === true) {
    return cleanNotes ? `Sim — ${cleanNotes}` : 'Sim';
  }
  if (normalized === 'no' || normalized === 'nao' || normalized === 'não' || rawValue === false) {
    return cleanNotes ? `Não — ${cleanNotes}` : 'Não';
  }
  if (normalized === 'no_info') return 'Sem informação';
  if (cleanNotes) return cleanNotes;
  return FALLBACK;
}

function formatHairDye(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'natural') return 'Natural';
  if (v === 'colored' || v === 'colorido') return 'Colorido / Tingido';
  return cleanDisplay(raw);
}

function formatBirthAndAge(talent, mergedInfo) {
  const p = talent?.personal || {};
  let formattedDate = '';

  if (p.birthDay && p.birthMonth && p.birthYear) {
    const dd = String(p.birthDay).padStart(2, '0');
    const mm = String(p.birthMonth).padStart(2, '0');
    const yyyy = String(p.birthYear);
    formattedDate = `${dd}/${mm}/${yyyy}`;
  } else {
    const rawBirth =
      p.birthDate || talent?.birthDate || talent?.dataNascimento || '';
    if (rawBirth) {
      const iso = String(rawBirth).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      const br = String(rawBirth).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
      if (iso) {
        formattedDate = `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
      } else if (br) {
        formattedDate = `${br[1].padStart(2, '0')}/${br[2].padStart(2, '0')}/${br[3]}`;
      }
    }
  }

  const ageStr =
    mergedInfo?.idade && mergedInfo.idade !== '—'
      ? mergedInfo.idade
      : talent?.attributes?.age
      ? `${talent.attributes.age} anos`
      : '';

  if (formattedDate && ageStr) return `${formattedDate} • ${ageStr}`;
  if (formattedDate) return formattedDate;
  if (ageStr) return ageStr;
  return FALLBACK;
}

function formatLanguagesList(talent, mergedInfo) {
  const structured = Array.isArray(talent?.personal?.languages)
    ? talent.personal.languages.filter((l) => l && l.language)
    : [];
  if (structured.length > 0) {
    return structured
      .map((l) => {
        const langLabel = lookupOptionLabel(LANGUAGE_OPTIONS, l.language, l.language);
        const levelLabel = l.level
          ? lookupOptionLabel(LANGUAGE_LEVEL_OPTIONS, l.level, l.level)
          : '';
        return levelLabel && levelLabel !== FALLBACK
          ? `${langLabel} (${levelLabel})`
          : langLabel;
      })
      .join(', ');
  }
  if (
    Array.isArray(talent?.attributes?.languagesLabel) &&
    talent.attributes.languagesLabel.length > 0
  ) {
    return talent.attributes.languagesLabel.join(', ');
  }
  if (
    Array.isArray(talent?.attributes?.languages) &&
    talent.attributes.languages.length > 0
  ) {
    return talent.attributes.languages
      .map((code) => lookupOptionLabel(LANGUAGE_OPTIONS, code, code))
      .join(', ');
  }
  return cleanDisplay(mergedInfo?.idiomas);
}

function SectionHeading({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
      <h4 className="text-[11px] font-semibold uppercase tracking-widest text-[#71717A]">
        {title}
      </h4>
    </div>
  );
}

function InfoFieldGrid({ fields }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {fields.map((field) => {
        const isEmpty = !field.value || field.value === FALLBACK;
        return (
          <div
            key={field.label}
            className={`bg-[#141417] border border-[#27272A] rounded-xl px-3.5 py-2.5 ${
              field.fullWidth ? 'sm:col-span-2' : ''
            }`}
          >
            <span className="block text-[10px] uppercase tracking-wider text-[#A1A1AA]">
              {field.label}
            </span>
            <span
              className={`block text-sm font-medium mt-0.5 break-words ${
                isEmpty ? 'text-[#71717A]' : 'text-[#F4F4F5]'
              }`}
            >
              {field.value || FALLBACK}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function TalentInfoTab({
  talent,
  displayName,
  fullName,
  categories,
  mergedInfo,
}) {
  const [copiedPaymentTarget, setCopiedPaymentTarget] = useState(null);
  const { ledger: accountingLedger } = useAccounting();

  useEffect(() => {
    setCopiedPaymentTarget(null);
  }, [talent?.id]);

  useEffect(() => {
    if (!copiedPaymentTarget) return undefined;
    const timer = setTimeout(() => setCopiedPaymentTarget(null), 2200);
    return () => clearTimeout(timer);
  }, [copiedPaymentTarget]);

  const handleCopyPaymentValue = async (targetKey, text) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedPaymentTarget(targetKey);
    } catch (err) {
      console.error('Erro ao copiar dados de pagamento:', err);
    }
  };

  const {
    categoryOptions,
    tagOptions,
    eyesOptions,
    hairColorOptions,
    hairLengthOptions,
    hairTypeOptions,
    skinToneOptions,
    genderIdentityOptions,
  } = useTalentSettings();

  if (!talent) return null;

  const p = talent.personal || {};
  const m = talent.measurements || {};
  const attrs = talent.attributes || {};
  const info = talent.overview?.info || {};
  const socials = p.socials || {};

  // 1. Dados Pessoais & Agência
  const tagsDisplay =
    Array.isArray(attrs.tags) && attrs.tags.length > 0
      ? attrs.tags
          .map((t) => lookupOptionLabel(tagOptions, t, t))
          .join(', ')
      : p.tag && p.tag !== '0'
      ? lookupOptionLabel(tagOptions, p.tag, p.tag)
      : FALLBACK;

  const personalAgencyFields = [
    { label: 'Código', value: cleanDisplay(mergedInfo.codigo || talent.code) },
    { label: 'Nome Artístico', value: cleanDisplay(displayName) },
    { label: 'Nome Completo', value: cleanDisplay(fullName) },
    { label: 'Unidade', value: cleanDisplay(mergedInfo.unidade) },
    { label: 'Status', value: cleanDisplay(talent.status || mergedInfo.status) },
    {
      label: 'Categorias',
      value:
        Array.isArray(categories) && categories.length > 0
          ? categories
              .map((c) => lookupOptionLabel(categoryOptions, c, c))
              .join(', ')
          : cleanDisplay(mergedInfo.categorias),
    },
    { label: 'Etiquetas', value: tagsDisplay },
    {
      label: 'Gênero',
      value: lookupOptionLabel(GENDER_OPTIONS, attrs.gender || p.gender),
    },
    {
      label: 'Identidade de Gênero',
      value: lookupOptionLabel(
        genderIdentityOptions,
        attrs.genderIdentity || p.genderIdentity
      ),
    },
    {
      label: 'Pronome',
      value: lookupOptionLabel(PRONOUN_OPTIONS, p.pronoun),
    },
    {
      label: 'Nascimento / Idade',
      value: formatBirthAndAge(talent, mergedInfo),
    },
    {
      label: 'Etnia',
      value: cleanDisplay(
        normalizeEthnicity(attrs.ethnicity || p.ethnicity || talent.etnia)
      ),
    },
    {
      label: 'Nacionalidade',
      value: lookupOptionLabel(NATIONALITY_OPTIONS, p.nationality),
    },
    {
      label: 'Cidade de Nascimento',
      value: cleanDisplay(p.birthCity),
    },
    {
      label: 'DRT',
      value: cleanDisplay(mergedInfo.drt || attrs.drt),
    },
    {
      label: 'Idiomas',
      value: formatLanguagesList(talent, mergedInfo),
    },
  ];

  // 2. Medidas & Características
  const eyesDisplay =
    attrs.eyesLabel && attrs.eyesLabel !== '—'
      ? attrs.eyesLabel
      : lookupOptionLabel(eyesOptions, m.eyes || attrs.eyes || info.olhos);
  const hairColorDisplay =
    attrs.hairLabel && attrs.hairLabel !== '—'
      ? attrs.hairLabel
      : lookupOptionLabel(
          hairColorOptions,
          m.hairColor || attrs.hair || info.cabelo
        );
  const hairLengthDisplay =
    attrs.hairLength ||
    lookupOptionLabel(hairLengthOptions, m.hairLength);
  const hairTypeDisplay =
    attrs.hairTypeLabel ||
    lookupOptionLabel(hairTypeOptions, m.hairType || attrs.hairKind);

  const measurementsFields = [
    {
      label: 'Altura',
      value: cleanDisplay(m.height || attrs.height || info.altura, ' cm'),
    },
    {
      label: 'Peso',
      value: cleanDisplay(m.weight || attrs.weight || info.peso, ' kg'),
    },
    {
      label: 'Busto / Tórax',
      value: cleanDisplay(m.bust || attrs.bust || info.busto, ' cm'),
    },
    {
      label: 'Cintura',
      value: cleanDisplay(m.waist || attrs.waist || info.cintura, ' cm'),
    },
    {
      label: 'Quadril',
      value: cleanDisplay(m.hips || attrs.hips || info.quadril, ' cm'),
    },
    {
      label: 'Camisa',
      value: cleanDisplay(m.shirt || attrs.shirt || info.camisa),
    },
    {
      label: 'Manequim',
      value: cleanDisplay(
        m.mannequin ||
          m.manequim ||
          m.clothingSize ||
          talent.manequim ||
          attrs.manequim ||
          info.manequim ||
          mergedInfo?.manequim
      ),
    },
    {
      label: 'Sapato',
      value: cleanDisplay(m.shoes || attrs.sapato || info.sapato),
    },
    { label: 'Olhos', value: cleanDisplay(eyesDisplay) },
    { label: 'Cor do Cabelo', value: cleanDisplay(hairColorDisplay) },
    { label: 'Cabelo (Natural / Colorido)', value: formatHairDye(m.hairDye) },
    { label: 'Tamanho do Cabelo', value: cleanDisplay(hairLengthDisplay) },
    { label: 'Tipo de Cabelo', value: cleanDisplay(hairTypeDisplay) },
  ];

  // 3. Detalhes do Corpo & Restrições
  const skinToneDisplay = lookupOptionLabel(
    skinToneOptions,
    m.skinTone || attrs.skinTone
  );

  const bodyDetailsFields = [
    { label: 'Tom de Pele', value: cleanDisplay(skinToneDisplay) },
    {
      label: 'Cicatrizes',
      value: formatBodyDetailDisplay(m.hasScar, m.scarNotes, m.scars),
    },
    {
      label: 'Tatuagem',
      value: formatBodyDetailDisplay(m.hasTattoo, m.tattooNotes),
    },
    {
      label: 'Piercing',
      value: formatBodyDetailDisplay(m.hasPiercing, m.piercingNotes),
    },
    {
      label: 'Marcas de Nascimento',
      value: formatBodyDetailDisplay(
        m.hasBirthmark,
        m.birthmarkNotes,
        m.birthmarks
      ),
    },
    {
      label: 'Restrições Corporais',
      value: formatBodyDetailDisplay(
        m.hasBodyRestriction,
        m.bodyRestrictionNotes,
        m.bodyRestrictions
      ),
    },
    {
      label: 'Restrições Alimentares',
      value: formatBodyDetailDisplay(
        m.hasFoodRestriction,
        m.foodRestrictionNotes
      ),
    },
    {
      label: 'Topless',
      value: formatBooleanRestriction(m.toplessRestriction),
    },
    {
      label: 'Nudez Total',
      value: formatBooleanRestriction(m.fullNudityRestriction),
    },
  ];

  // 4. Endereço
  const resolvedCountryRaw =
    p.country || (attrs.country === '30' ? 'Brasil' : attrs.country);
  const resolvedCountry = resolvedCountryRaw
    ? normalizeCountryName(resolvedCountryRaw)
    : FALLBACK;
  const resolvedStateRaw = p.state || attrs.state || '';
  const resolvedState = resolvedStateRaw
    ? normalizeStateName(resolvedStateRaw, resolvedCountry)
    : FALLBACK;

  const addressFields = [
    { label: 'CEP', value: cleanDisplay(p.zipCode) },
    { label: 'Rua / Logradouro', value: cleanDisplay(p.street) },
    { label: 'Número', value: cleanDisplay(p.streetNumber) },
    { label: 'Bairro', value: cleanDisplay(p.neighborhood) },
    {
      label: 'Complemento',
      value: cleanDisplay(p.complement || p.currentAddress),
    },
    {
      label: 'Cidade',
      value: cleanDisplay(
        p.city ||
          (attrs.city && attrs.city !== '—'
            ? String(attrs.city).split(',')[0].trim()
            : '')
      ),
    },
    { label: 'Estado', value: resolvedState },
    { label: 'País', value: resolvedCountry },
  ];

  // 5. Contato & Redes Sociais
  const portfolioUrl =
    socials.portfolio || socials.modelsDotCom || socials.website || '';
  const youtubeUrl =
    socials.youtube && socials.youtube !== portfolioUrl ? socials.youtube : '';

  const contactFields = [
    {
      label: 'E-mail Principal',
      value: cleanDisplay(p.email || attrs.email || mergedInfo.email),
    },
    {
      label: 'Telefone / WhatsApp',
      value: cleanDisplay(attrs.phone || mergedInfo.telefone),
    },
    {
      label: 'Instagram',
      value: cleanDisplay(socials.instagram || info.instagram),
    },
    { label: 'TikTok', value: cleanDisplay(socials.tiktok) },
    { label: 'YouTube', value: cleanDisplay(youtubeUrl) },
    { label: 'Portfólio / Links', value: cleanDisplay(portfolioUrl) },
    {
      label: 'Notas de Pacotes',
      value: cleanDisplay(p.packageNotes),
      fullWidth: true,
    },
  ];

  // 6. Contatos de Emergência
  const emergencyContactsList = (() => {
    if (
      Array.isArray(talent.emergencyContacts) &&
      talent.emergencyContacts.length > 0
    ) {
      return talent.emergencyContacts
        .filter(
          (c) =>
            c && (c.name || c.phone || c.relation || c.relacao || c.parentesco || c.tipo)
        )
        .map((c, idx) => ({
          id: c.id || idx,
          relation: extractContactRelation(c) || 'Contato',
          name: c.name || FALLBACK,
          phone: c.phone || FALLBACK,
        }));
    }
    if (
      Array.isArray(talent.personal?.relatedContacts) &&
      talent.personal.relatedContacts.length > 0
    ) {
      return talent.personal.relatedContacts
        .filter(
          (c) =>
            c && (c.name || c.phone || c.relation || c.relacao || c.parentesco || c.tipo)
        )
        .map((c, idx) => ({
          id: c.id || idx,
          relation: extractContactRelation(c) || 'Contato',
          name: c.name || FALLBACK,
          phone: c.phone
            ? `${c.ddi ? `${c.ddi} ` : ''}${c.phone}`.trim()
            : FALLBACK,
        }));
    }
    return [];
  })();

  // 7. Dados para Recebimento (PIX & Bancário)
  const resolvedPix = (() => {
    const pay = talent.paymentInfo;
    if (pay?.pix && typeof pay.pix === 'object') {
      const { keyType = '', pixKey = '', holderName = '' } = pay.pix;
      if (pixKey || holderName) {
        return { keyType, pixKey, holderName };
      }
    }
    if (pay && (pay.method === 'pix' || pay.method === 'both' || pay.pixKey)) {
      const holderName = pay.pixHolderName || pay.holderName || '';
      if (pay.pixKey || holderName) {
        return {
          keyType: pay.keyType || '',
          pixKey: pay.pixKey || '',
          holderName,
        };
      }
    }
    return null;
  })();

  const resolvedBank = (() => {
    const pay = talent.paymentInfo;
    if (pay?.bank && typeof pay.bank === 'object') {
      const b = pay.bank;
      if (
        b.bankName ||
        b.agency ||
        b.accountNumber ||
        b.holderName ||
        b.holderDocument
      ) {
        return {
          bankName: b.bankName || '',
          accountType: b.accountType || '',
          agency: b.agency || '',
          accountNumber: b.accountNumber || '',
          holderName: b.holderName || '',
          holderDocument: b.holderDocument || '',
        };
      }
    }
    if (
      pay &&
      (pay.method === 'bank' ||
        pay.method === 'both' ||
        pay.bankName ||
        pay.accountNumber)
    ) {
      if (
        pay.bankName ||
        pay.agency ||
        pay.accountNumber ||
        (pay.method === 'bank' && pay.holderName) ||
        pay.holderDocument
      ) {
        return {
          bankName: pay.bankName || '',
          accountType: pay.accountType || '',
          agency: pay.agency || '',
          accountNumber: pay.accountNumber || '',
          holderName: pay.holderName || '',
          holderDocument: pay.holderDocument || '',
        };
      }
    }
    const legacyAccount = Array.isArray(talent.bankAccounts)
      ? talent.bankAccounts.find((b) => b && (b.bankName || b.accountNumber))
      : null;
    if (!legacyAccount) return null;
    return {
      bankName: legacyAccount.bankName || '',
      accountType:
        legacyAccount.accountType === 'checking'
          ? 'Conta Corrente'
          : legacyAccount.accountType === 'savings'
          ? 'Conta Poupança'
          : legacyAccount.accountType || '',
      agency: legacyAccount.branch || '',
      accountNumber: legacyAccount.accountNumber || '',
      holderName: legacyAccount.beneficiary || '',
      holderDocument: legacyAccount.notes || '',
    };
  })();

  const pixCopyString = resolvedPix?.pixKey || resolvedPix?.holderName || '';

  const bankCopyString = resolvedBank
    ? [
        resolvedBank.bankName ? `Banco: ${resolvedBank.bankName}` : '',
        resolvedBank.accountType ? `Tipo: ${resolvedBank.accountType}` : '',
        resolvedBank.agency ? `Agência: ${resolvedBank.agency}` : '',
        resolvedBank.accountNumber ? `Conta: ${resolvedBank.accountNumber}` : '',
        resolvedBank.holderName ? `Titular: ${resolvedBank.holderName}` : '',
        resolvedBank.holderDocument
          ? `CPF/CNPJ: ${resolvedBank.holderDocument}`
          : '',
      ]
        .filter(Boolean)
        .join(' | ')
    : '';

  const formattedConsentDate = (() => {
    if (!talent.bankingDataConsentAt) return '';
    const d = new Date(talent.bankingDataConsentAt);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR');
  })();

  const isStandByStatus =
    String(talent.status || mergedInfo?.status || '').toLowerCase() ===
    'stand by';
  const showInviteMismatchBanner =
    isStandByStatus &&
    Boolean(talent.inviteNameMismatch) &&
    Boolean(talent.inviteRecipientName);

  return (
    <div className="space-y-6">
      {showInviteMismatchBanner && (
        <div
          role="alert"
          className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-300"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="font-semibold">
              Atenção — possível repasse de link:
            </strong>{' '}
            este convite foi gerado para &ldquo;{talent.inviteRecipientName}
            &rdquo;, mas o cadastro foi enviado por &ldquo;
            {talent.fullName || talent.nomeCompleto || fullName || displayName}
            &rdquo;.
          </p>
        </div>
      )}

      {/* 1. Dados Pessoais & Agência */}
      <section className="space-y-3">
        <SectionHeading icon={User} title="Dados Pessoais & Agência" />
        <InfoFieldGrid fields={personalAgencyFields} />
      </section>

      {/* 2. Medidas & Características */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <SectionHeading icon={Ruler} title="Medidas & Características" />
        <InfoFieldGrid fields={measurementsFields} />
      </section>

      {/* 3. Detalhes do Corpo & Restrições */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <SectionHeading
          icon={ShieldAlert}
          title="Detalhes do Corpo & Restrições"
        />
        <InfoFieldGrid fields={bodyDetailsFields} />
      </section>

      {/* 4. Endereço */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <SectionHeading icon={MapPin} title="Endereço" />
        <InfoFieldGrid fields={addressFields} />
      </section>

      {/* 5. Contato & Redes Sociais */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <SectionHeading icon={AtSign} title="Contato & Redes Sociais" />
        <InfoFieldGrid fields={contactFields} />
      </section>

      {/* 6. Contatos de Emergência */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <SectionHeading icon={PhoneCall} title="Contatos de Emergência" />

        {emergencyContactsList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {emergencyContactsList.map((contact) => (
              <div
                key={contact.id}
                className="bg-[#141417] border border-[#27272A] rounded-xl px-3.5 py-3 space-y-1.5"
              >
                <span className="inline-block px-2 py-0.5 rounded-md bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA]">
                  {contact.relation}
                </span>
                <p className="text-sm font-medium text-[#F4F4F5] break-words">
                  {contact.name}
                </p>
                <p className="text-xs text-[#A1A1AA] tabular-nums">
                  {contact.phone}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-3.5 py-3 text-xs text-[#71717A]">
            {FALLBACK}
          </div>
        )}

        {/* Resumo Financeiro sincronizado com Contabilidade */}
        {(() => {
          const stmt =
            accountingLedger?.talentStatementSummariesById?.[
              String(talent.id)
            ] || null;
          const curr = stmt?.moeda || 'BRL';
          const linkedCount = Array.isArray(stmt?.linkedEntries)
            ? stmt.linkedEntries.length
            : 0;
          return (
            <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3 mt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                  Resumo Financeiro (Contabilidade)
                </span>
                <span className="text-[11px] text-[#A1A1AA]">
                  {linkedCount} lançamento(s)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Líquido
                  </span>
                  <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.liquido ?? 0, curr)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Recebido
                  </span>
                  <span className="block text-sm font-medium text-emerald-400 mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.recebido ?? 0, curr)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Pendente
                  </span>
                  <span className="block text-sm font-medium text-amber-400 mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.pendente ?? 0, curr)}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* 7. Dados para Recebimento (PIX & Bancário) */}
      <section className="pt-4 border-t border-[#27272A] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading
            icon={CreditCard}
            title="Dados para Recebimento (PIX & Bancário)"
          />
          {talent.bankingDataConsent ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-medium text-emerald-400">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>
                Consentimento bancário: Confirmado
                {formattedConsentDate ? ` (${formattedConsentDate})` : ''}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#71717A]">
              Consentimento bancário: Não registrado
            </span>
          )}
        </div>

        {resolvedPix || resolvedBank ? (
          <div className="space-y-3">
            {resolvedPix && (
              <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                      PIX
                    </span>
                    {resolvedPix.keyType && (
                      <span className="text-[11px] text-[#A1A1AA]">
                        Tipo: {resolvedPix.keyType}
                      </span>
                    )}
                  </div>

                  {pixCopyString && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyPaymentValue('pix', pixCopyString)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                    >
                      {copiedPaymentTarget === 'pix' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#A1A1AA]" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Chave PIX
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 break-all">
                      {resolvedPix.pixKey || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Recebedor
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 break-words">
                      {resolvedPix.holderName || FALLBACK}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {resolvedBank && (
              <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                    Dados Bancários
                  </span>

                  {bankCopyString && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyPaymentValue('bank', bankCopyString)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                    >
                      {copiedPaymentTarget === 'bank' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#A1A1AA]" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Banco
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5">
                      {resolvedBank.bankName || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Tipo de Conta
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5">
                      {resolvedBank.accountType || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Agência
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                      {resolvedBank.agency || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Conta
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                      {resolvedBank.accountNumber || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      Titular
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 break-words">
                      {resolvedBank.holderName || FALLBACK}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                      CPF / CNPJ
                    </span>
                    <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                      {resolvedBank.holderDocument || FALLBACK}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-3.5 py-3 text-xs text-[#71717A]">
            {FALLBACK}
          </div>
        )}

        {/* Resumo Financeiro sincronizado com Contabilidade */}
        {(() => {
          const stmt =
            accountingLedger?.talentStatementSummariesById?.[
              String(talent.id)
            ] || null;
          const curr = stmt?.moeda || 'BRL';
          const linkedCount = Array.isArray(stmt?.linkedEntries)
            ? stmt.linkedEntries.length
            : 0;
          return (
            <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3 mt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#FAFAFA]">
                  Resumo Financeiro (Contabilidade)
                </span>
                <span className="text-[11px] text-[#A1A1AA]">
                  {linkedCount} lançamento(s)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Líquido
                  </span>
                  <span className="block text-sm font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.liquido ?? 0, curr)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Recebido
                  </span>
                  <span className="block text-sm font-medium text-emerald-400 mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.recebido ?? 0, curr)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#71717A]">
                    Pendente
                  </span>
                  <span className="block text-sm font-medium text-amber-400 mt-0.5 tabular-nums">
                    {formatCurrencyByCode(stmt?.pendente ?? 0, curr)}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
