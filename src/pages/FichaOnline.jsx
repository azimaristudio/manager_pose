import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  X,
  AlertCircle,
  Sparkles,
  MapPin,
  FileSpreadsheet,
  FileText,
  BadgeCheck,
  CreditCard,
  ShieldAlert,
  Crop,
  Lock,
} from 'lucide-react';
import useFormDraft, { formatDraftTime } from '../hooks/useFormDraft';
import ThemeToggle from '../components/ThemeToggle';
import ProfilePhotoEditorModal from '../components/ProfilePhotoEditorModal';
import { useTalentSettings } from '../context/TalentSettingsContext';
import {
  ClearFormConfirmModal,
  FichaReviewModal,
} from '../components/ficha/FichaReviewModal';
import { formatPhoneBR } from '../utils/masks';
import {
  BODY_DETAIL_ROWS,
  normalizeMeasurementsBodyDetails,
} from '../utils/bodyDetailsUtils';
import {
  deepStripEmojis,
  formatBankAccountMask,
  formatBankAgencyMask,
  formatCnpjMask,
  formatCpfCnpjMask,
  formatPixKeyByType,
  formatRgMask,
  getPixKeyInputProps,
  getTodayIsoLocal,
  isEmergencyContactComplete,
  getEmergencyPhoneConflict,
  maskSensitiveValue,
  normalizePortfolioLink,
  sanitizeNameValue,
  sanitizeSocialHandle,
  stripEmojis,
  validateBirthDateField,
  validateCnpjField,
  validateCpfCnpjField,
  validateCpfField,
  validateEmailField,
  validateNameField,
  validatePhoneField,
  validatePixKeyField,
  validatePortfolioLinkField,
  validateRgField,
} from '../utils/fichaValidation';
import {
  BUST_WAIST_HIPS_OPTIONS,
  CHILDREN_OPTIONS,
  CONTACT_RELATION_OPTIONS,
  ETHNICITY_OPTIONS,
  EYES_OPTIONS,
  GENDER_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
  HEIGHT_OPTIONS,
  LANGUAGE_LEVEL_OPTIONS,
  LANGUAGE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  NATIONALITY_OPTIONS,
  SHIRT_SIZE_OPTIONS,
  SHOES_OPTIONS,
  SKIN_TONE_OPTIONS,
  WEIGHT_OPTIONS,
  extractContactRelation,
  normalizeEthnicity,
} from '../data/talentFormOptions';
import {
  BRAZILIAN_STATES,
  COUNTRIES,
  formatCepMask,
  fetchAddressByCep,
} from '../constants/locations';
import { createPublicTalentFromFichaOnline } from '../services/talentsService';
import {
  normalizeStateUF,
  normalizeTalentFormProperNouns,
  toBrazilianTitleCase,
} from '../utils/textFormatters';
import {
  formatInviteDateTime,
  getInviteByToken,
  getInviteQuota,
  hasInviteNameMismatch,
} from '../services/talentInvitesService';
import NumericCombobox from '../components/ui/NumericCombobox';

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-400 outline-none transition-colors';

const INPUT_ERROR_CLASS =
  'w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-red-500 focus:border-red-500 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-400 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 h-10 px-3 pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

const SELECT_ERROR_CLASS =
  'w-full min-w-0 h-10 px-3 pr-8 bg-[#09090B] border border-red-500 focus:border-red-500 rounded-lg text-base sm:text-sm text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

const LABEL_CLASS = 'block text-sm font-medium text-zinc-200 mb-1.5';

const SECTION_HELPER_CLASS = 'text-xs sm:text-sm text-zinc-300 mt-0.5';

const FICHA_LANGUAGE_OPTIONS = [
  ...LANGUAGE_OPTIONS,
  { value: 'OUTRO', label: 'Outro' },
];

const MANNEQUIN_LETTER_OPTIONS = ['PP', 'P', 'M', 'G', 'GG', 'XG'];
const MANNEQUIN_NUMBER_OPTIONS = [
  '34',
  '36',
  '38',
  '40',
  '42',
  '44',
  '46',
  '48',
  '50',
  '52',
];

const PIX_KEY_TYPE_OPTIONS = [
  'CPF / CNPJ',
  'Celular',
  'E-mail',
  'Chave Aleatória',
];

const BANK_ACCOUNT_TYPE_OPTIONS = ['Conta Corrente', 'Conta Poupança'];

const WIZARD_STEPS = [
  { id: 'sec-pessoais', label: 'Dados', title: 'Dados Pessoais' },
  { id: 'sec-endereco', label: 'Endereço', title: 'Residência e Endereço' },
  { id: 'sec-contato', label: 'Contato', title: 'Contato & Redes Sociais' },
  { id: 'sec-emergencia', label: 'Emergência', title: 'Contatos de Emergência' },
  { id: 'sec-medidas', label: 'Medidas', title: 'Medidas & Características' },
  { id: 'sec-admin', label: 'Admin', title: 'Informações Administrativas' },
  {
    id: 'sec-pagamento',
    label: 'Pagamento',
    title: 'Dados para Recebimento (PIX & Dados Bancários)',
  },
  { id: 'sec-drt', label: 'DRT', title: 'DRT' },
  { id: 'sec-foto', label: 'Foto', title: 'Foto de Perfil' },
  { id: 'sec-termos', label: 'Termos', title: 'Termos & Autorização' },
];

const MAX_EMERGENCY_CONTACTS = 3;

const createEmptyEmergencyContact = (id = 1) => ({
  id,
  relation: '',
  name: '',
  phone: '',
});

const INITIAL_PAYMENT_INFO = {
  method: 'both',
  keyType: 'CPF / CNPJ',
  pixKey: '',
  pixHolderName: '',
  bankName: '',
  accountType: 'Conta Corrente',
  agency: '',
  accountNumber: '',
  holderName: '',
  holderDocument: '',
};

function formatCpfMask(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(
    6,
    9
  )}-${digits.slice(9, 11)}`;
}

function lookupLabelByValue(options, value) {
  if (!value) return '';
  const match = options.find((opt) => String(opt.value) === String(value));
  return match ? match.label : String(value);
}

export default function FichaOnline() {
  const [searchParams] = useSearchParams();
  const {
    ethnicityOptions,
    skinToneOptions,
    eyesOptions,
    hairColorOptions,
    hairLengthOptions,
    hairTypeOptions,
  } = useTalentSettings();
  const inviteToken = searchParams.get('convite')?.trim() || '';
  const [inviteState, setInviteState] = useState({
    loading: true,
    valid: false,
    reason: null,
    invite: null,
  });

  useEffect(() => {
    let cancelled = false;
    setInviteState({
      loading: true,
      valid: false,
      reason: null,
      invite: null,
    });

    getInviteByToken(inviteToken)
      .then((res) => {
        if (!cancelled) {
          setInviteState({
            loading: false,
            valid: Boolean(res?.valid),
            reason: res?.reason || null,
            invite: res?.invite || null,
          });
        }
      })
      .catch((err) => {
        console.error('Erro ao validar convite:', err);
        if (!cancelled) {
          setInviteState({
            loading: false,
            valid: false,
            reason: inviteToken ? 'not_found' : 'missing',
            invite: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const unit =
    inviteState.invite?.agencyUnit?.trim() ||
    searchParams.get('unidade')?.trim() ||
    'ÉVORA MODELS';
  const lockedExpectedEmail = '';
  const todayIso = useMemo(() => getTodayIsoLocal(), []);

  const profileInputRef = useRef(null);
  const streetNumberRef = useRef(null);
  const lastFetchedCepRef = useRef('');
  const cepAbortRef = useRef(null);
  const createdObjectUrlsRef = useRef([]);
  const nameHintTimersRef = useRef({});
  const pillRefs = useRef([]);
  const wizardCardTopRef = useRef(null);
  const mannequinByModeRef = useRef({ letters: '', numbers: '' });

  const [currentStep, setCurrentStep] = useState(0);
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);

  // Dados Pessoais
  const [stageName, setStageName] = useState('');
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('woman');
  const [ethnicity, setEthnicity] = useState('');
  const [nationality, setNationality] = useState('BR');
  const [birthCity, setBirthCity] = useState('');
  const [languages, setLanguages] = useState([
    { id: 1, language: 'PT', level: 'native' },
  ]);
  const [languageWarning, setLanguageWarning] = useState('');

  // Residência e Endereço
  const [zipCode, setZipCode] = useState('');
  const [country, setCountry] = useState('Brasil');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [streetNumber, setStreetNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [complement, setComplement] = useState('');
  const [isFetchingCep, setIsFetchingCep] = useState(false);
  const [cepError, setCepError] = useState('');

  // Contato & Redes
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');

  // Medidas & Características
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [bust, setBust] = useState('');
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  const [mannequinMode, setMannequinMode] = useState('letters');
  const [mannequin, setMannequin] = useState('');
  const [shirt, setShirt] = useState('');
  const [shoes, setShoes] = useState('');
  const [eyes, setEyes] = useState('');
  const [hairColor, setHairColor] = useState('');
  const [hairLength, setHairLength] = useState('');
  const [hairType, setHairType] = useState('');
  const [skinTone, setSkinTone] = useState('');
  const [bodyDetails, setBodyDetails] = useState(() =>
    normalizeMeasurementsBodyDetails({})
  );
  const [toplessRestriction, setToplessRestriction] = useState('no');
  const [fullNudityRestriction, setFullNudityRestriction] = useState('no');

  // Informações Administrativas & Termos
  const [maritalStatus, setMaritalStatus] = useState('');
  const [children, setChildren] = useState('');
  const [rg, setRg] = useState('');
  const [cpf, setCpf] = useState('');
  const [invoicesAsCompany, setInvoicesAsCompany] = useState('no');
  const [companyCnpj, setCompanyCnpj] = useState('');
  const [municipalRegistration, setMunicipalRegistration] = useState('');
  const [bankingDataConsent, setBankingDataConsent] = useState(false);

  // DRT condicional
  const [hasDrt, setHasDrt] = useState('no');
  const [drtActor, setDrtActor] = useState('');
  const [drtModel, setDrtModel] = useState('');
  const [drtPresenter, setDrtPresenter] = useState('');

  // Contatos de Emergência
  const [emergencyContacts, setEmergencyContacts] = useState(() => [
    createEmptyEmergencyContact(1),
  ]);
  const [emergencyWarning, setEmergencyWarning] = useState('');

  // Dados Bancários / PIX (excluído do localStorage)
  const [paymentInfo, setPaymentInfo] = useState(INITIAL_PAYMENT_INFO);

  // Foto de Perfil
  const [profilePhotoFile, setProfilePhotoFile] = useState(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('');
  const [profileEditorState, setProfileEditorState] = useState({
    isOpen: false,
    imageSrc: '',
    fileName: 'foto-perfil.jpg',
    fileType: '',
    fileSize: null,
  });

  // Validação em tempo real & Modais
  const [touched, setTouched] = useState({});
  const [nameInvalidHints, setNameInvalidHints] = useState({});
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Submissão
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({
    stage: 'idle',
    completed: 0,
    total: 0,
  });
  const [submitError, setSubmitError] = useState('');
  const [validationToast, setValidationToast] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const validationToastTimerRef = useRef(null);

  const markFieldTouched = (key) => {
    setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const triggerNameInvalidHint = (key) => {
    setNameInvalidHints((prev) => ({ ...prev, [key]: true }));
    if (nameHintTimersRef.current[key]) {
      clearTimeout(nameHintTimersRef.current[key]);
    }
    nameHintTimersRef.current[key] = setTimeout(() => {
      setNameInvalidHints((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, 3000);
  };

  const draftData = useMemo(
    () => ({
      currentStep,
      maxVisitedStep,
      lockedExpectedEmail,
    stageName,
      fullName,
      birthDate,
      gender,
      ethnicity,
      nationality,
      birthCity,
      languages,
      zipCode,
      country,
      stateName,
      city,
      street,
      streetNumber,
      neighborhood,
      complement,
      email,
      phone,
      instagram,
      tiktok,
      portfolioLink,
      height,
      weight,
      bust,
      waist,
      hips,
      mannequinMode,
      mannequin,
      shirt,
      shoes,
      eyes,
      hairColor,
      hairLength,
      hairType,
      skinTone,
      bodyDetails,
      toplessRestriction,
      fullNudityRestriction,
      maritalStatus,
      children,
      rg,
      cpf,
      invoicesAsCompany,
      companyCnpj,
      municipalRegistration,
      hasDrt,
      drtActor,
      drtModel,
      drtPresenter,
      emergencyContacts,
    }),
    [
      currentStep,
      maxVisitedStep,
      lockedExpectedEmail,
    stageName,
      fullName,
      birthDate,
      gender,
      ethnicity,
      nationality,
      birthCity,
      languages,
      zipCode,
      country,
      stateName,
      city,
      street,
      streetNumber,
      neighborhood,
      complement,
      email,
      phone,
      instagram,
      tiktok,
      portfolioLink,
      height,
      weight,
      bust,
      waist,
      hips,
      mannequinMode,
      mannequin,
      shirt,
      shoes,
      eyes,
      hairColor,
      hairLength,
      hairType,
      skinTone,
      bodyDetails,
      toplessRestriction,
      fullNudityRestriction,
      maritalStatus,
      children,
      rg,
      cpf,
      invoicesAsCompany,
      companyCnpj,
      municipalRegistration,
      hasDrt,
      drtActor,
      drtModel,
      drtPresenter,
      emergencyContacts,
    ]
  );

  const applyDraftData = useCallback((rawRestored) => {
    if (!rawRestored || typeof rawRestored !== 'object') return;
    const restored = deepStripEmojis(rawRestored);
    if (
      typeof restored.currentStep === 'number' &&
      Number.isInteger(restored.currentStep)
    ) {
      const safeRestoredStep = Math.max(
        0,
        Math.min(WIZARD_STEPS.length - 1, restored.currentStep)
      );
      setCurrentStep(safeRestoredStep);
      const restoredMax = Number.isInteger(restored.maxVisitedStep)
        ? Math.max(
          0,
          Math.min(WIZARD_STEPS.length - 1, restored.maxVisitedStep)
        )
        : 0;
      setMaxVisitedStep(Math.max(restoredMax, safeRestoredStep));
    }
    setStageName(sanitizeNameValue(restored.stageName ?? '').sanitized);
    setFullName(sanitizeNameValue(restored.fullName ?? '').sanitized);
    setBirthDate(restored.birthDate ?? '');
    setGender(restored.gender ?? 'woman');
    setEthnicity(normalizeEthnicity(restored.ethnicity ?? ''));
    setNationality(restored.nationality ?? 'BR');
    setBirthCity(sanitizeNameValue(restored.birthCity ?? '').sanitized);
    setLanguages(
      Array.isArray(restored.languages) && restored.languages.length > 0
        ? restored.languages
        : [{ id: 1, language: 'PT', level: 'native' }]
    );
    const restoredZip = restored.zipCode ?? '';
    setZipCode(restoredZip);
    lastFetchedCepRef.current = String(restoredZip).replace(/\D/g, '');
    setCountry(restored.country ?? 'Brasil');
    setStateName(restored.stateName ?? '');
    setCity(restored.city ?? '');
    setStreet(restored.street ?? '');
    setStreetNumber(restored.streetNumber ?? '');
    setNeighborhood(restored.neighborhood ?? '');
    setComplement(restored.complement ?? '');
    setEmail(lockedExpectedEmail || (restored.email ?? ''));
    setPhone(formatPhoneBR(restored.phone ?? ''));
    setInstagram(sanitizeSocialHandle(restored.instagram ?? ''));
    setTiktok(sanitizeSocialHandle(restored.tiktok ?? ''));
    setPortfolioLink(restored.portfolioLink ?? '');
    setHeight(restored.height ?? '');
    setWeight(restored.weight ?? '');
    setBust(restored.bust ?? '');
    setWaist(restored.waist ?? '');
    setHips(restored.hips ?? '');
    const restoredMannequin = String(restored.mannequin ?? '').trim();
    const restoredMode = MANNEQUIN_NUMBER_OPTIONS.includes(restoredMannequin)
      ? 'numbers'
      : MANNEQUIN_LETTER_OPTIONS.includes(restoredMannequin)
      ? 'letters'
      : restored.mannequinMode === 'numbers' || restored.mannequinMode === 'letters'
      ? restored.mannequinMode
      : 'letters';
    mannequinByModeRef.current = {
      letters: restoredMode === 'letters' ? restoredMannequin : '',
      numbers: restoredMode === 'numbers' ? restoredMannequin : '',
    };
    setMannequinMode(restoredMode);
    setMannequin(restoredMannequin);
    setShirt(restored.shirt ?? '');
    setShoes(restored.shoes ?? '');
    setEyes(restored.eyes ?? '');
    setHairColor(restored.hairColor ?? '');
    setHairLength(restored.hairLength ?? '');
    setHairType(restored.hairType ?? '');
    setSkinTone(restored.skinTone ?? '');
    const normalizedDetails = normalizeMeasurementsBodyDetails(
      restored.bodyDetails && typeof restored.bodyDetails === 'object'
        ? restored.bodyDetails
        : restored
    );
    BODY_DETAIL_ROWS.forEach((row) => {
      if (normalizedDetails[row.flagField] !== 'yes') {
        normalizedDetails[row.notesField] = '';
        if (row.legacyField) normalizedDetails[row.legacyField] = '';
      }
    });
    setBodyDetails(normalizedDetails);
    setToplessRestriction(restored.toplessRestriction ?? 'no');
    setFullNudityRestriction(restored.fullNudityRestriction ?? 'no');
    setMaritalStatus(restored.maritalStatus ?? '');
    setChildren(restored.children ?? '');
    setRg(formatRgMask(restored.rg ?? ''));
    setCpf(restored.cpf ?? '');
    const restoredPj = restored.invoicesAsCompany || 'no';
    setInvoicesAsCompany(restoredPj);
    setCompanyCnpj(
      restoredPj === 'yes' ? formatCnpjMask(restored.companyCnpj ?? '') : ''
    );
    setMunicipalRegistration(
      restoredPj === 'yes' ? restored.municipalRegistration ?? '' : ''
    );
    const restoredActor = restored.drtActor ?? '';
    const restoredModel = restored.drtModel ?? '';
    const restoredPresenter = restored.drtPresenter ?? '';
    const inferredHasDrt =
      restored.hasDrt ||
      (restoredActor || restoredModel || restoredPresenter ? 'yes' : 'no');
    setHasDrt(inferredHasDrt);
    setDrtActor(restoredActor);
    setDrtModel(restoredModel);
    setDrtPresenter(restoredPresenter);
    setEmergencyContacts(
      Array.isArray(restored.emergencyContacts) &&
        restored.emergencyContacts.length > 0
        ? restored.emergencyContacts.slice(0, MAX_EMERGENCY_CONTACTS).map(
          (item, idx) => ({
            id: item?.id ?? idx + 1,
            relation: extractContactRelation(item),
            name: sanitizeNameValue(item?.name ?? '').sanitized,
            phone: formatPhoneBR(item?.phone ?? ''),
          })
        )
        : [createEmptyEmergencyContact(1)]
    );
  }, [lockedExpectedEmail]);

  const draftStorageKey = inviteToken
    ? `ficha_online_draft_${inviteToken}`
    : '';

  const { hasRestoredDraft, lastSavedAt, clearDraft } = useFormDraft(
    draftStorageKey,
    draftData,
    applyDraftData,
    {
      enabled:
        inviteState.valid && !isSubmitted && Boolean(draftStorageKey),
      debounceMs: 400,
    }
  );

  useEffect(() => {
    if (lockedExpectedEmail) {
      setEmail(lockedExpectedEmail);
    }
  }, [lockedExpectedEmail]);

  useEffect(() => {
    return () => {
      cepAbortRef.current?.abort();
      if (validationToastTimerRef.current) {
        clearTimeout(validationToastTimerRef.current);
      }
      Object.values(nameHintTimersRef.current).forEach((t) => clearTimeout(t));
      createdObjectUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const clearCepPopulatedFields = () => {
    setStreet('');
    setNeighborhood('');
    setCity('');
    setStateName('');
  };

  const runCepLookup = async (rawCep, { force = false } = {}) => {
    const cleanCep = String(rawCep || '').replace(/\D/g, '');
    if (cleanCep.length !== 8) return;
    if (!force && lastFetchedCepRef.current === cleanCep) return;

    cepAbortRef.current?.abort();
    const controller = new AbortController();
    cepAbortRef.current = controller;

    setIsFetchingCep(true);
    setCepError('');

    try {
      const address = await fetchAddressByCep(cleanCep, controller.signal);
      lastFetchedCepRef.current = cleanCep;
      setCountry(address.country);
      setStateName(address.state);
      setCity(address.city);
      setNeighborhood(address.neighborhood);
      setStreet(address.street);
      setTimeout(() => {
        streetNumberRef.current?.focus();
      }, 0);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      lastFetchedCepRef.current = '';
      clearCepPopulatedFields();
      setCepError('CEP não encontrado. Verifique o número digitado.');
    } finally {
      if (cepAbortRef.current === controller) {
        setIsFetchingCep(false);
      }
    }
  };

  const handleCepChange = (e) => {
    const masked = formatCepMask(e.target.value);
    const digits = masked.replace(/\D/g, '');
    setZipCode(masked);
    if (cepError) setCepError('');
    if (digits.length < 8) {
      if (lastFetchedCepRef.current) {
        clearCepPopulatedFields();
      }
      lastFetchedCepRef.current = '';
      return;
    }
    runCepLookup(digits);
  };

  const handleCountryChange = (nextCountry) => {
    if (nextCountry === country) return;
    cepAbortRef.current?.abort();
    lastFetchedCepRef.current = '';
    setCountry(nextCountry);
    setZipCode('');
    setStateName('');
    setCity('');
    setStreet('');
    setStreetNumber('');
    setNeighborhood('');
    setComplement('');
    setCepError('');
    setIsFetchingCep(false);
  };

  const handleAddLanguage = () => {
    setLanguageWarning('');
    const used = new Set(languages.map((l) => l.language));
    const nextOption = FICHA_LANGUAGE_OPTIONS.find(
      (opt) => !used.has(opt.value)
    );
    if (!nextOption) {
      setLanguageWarning('Todos os idiomas disponíveis já foram adicionados.');
      return;
    }
    setLanguages((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        language: nextOption.value,
        level: 'intermediary',
      },
    ]);
  };

  const handleUpdateLanguage = (id, key, value) => {
    if (key === 'language') {
      const isDuplicate = languages.some(
        (item) => item.id !== id && item.language === value
      );
      if (isDuplicate) {
        setLanguageWarning('Este idioma já foi selecionado.');
        return;
      }
      setLanguageWarning('');
    }
    setLanguages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [key]: value } : item))
    );
  };

  const handleRemoveLanguage = (id) => {
    setLanguageWarning('');
    setLanguages((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev
    );
  };

  const handleChangeMannequinMode = (nextMode) => {
    if (nextMode === mannequinMode) return;
    const currentTrimmed = String(mannequin || '').trim();
    if (currentTrimmed) {
      mannequinByModeRef.current[mannequinMode] = currentTrimmed;
    }
    setMannequinMode(nextMode);
    const savedForNextMode = String(
      mannequinByModeRef.current[nextMode] || ''
    ).trim();
    if (savedForNextMode) {
      setMannequin(savedForNextMode);
    }
  };

  const handleAddEmergencyContact = () => {
    setEmergencyWarning('');
    const conflictIds = Object.keys(emergencyPhoneConflicts);
    if (conflictIds.length > 0) {
      setTouched((prev) => {
        const next = { ...prev };
        conflictIds.forEach((cid) => {
          next[`emergency_${cid}_phone`] = true;
        });
        return next;
      });
      setEmergencyWarning(
        'Corrija o telefone repetido destacado antes de adicionar outro contato.'
      );
      scrollToFirstInvalidField();
      return;
    }
    if (emergencyContacts.length >= MAX_EMERGENCY_CONTACTS) {
      setEmergencyWarning('Máximo de 3 contatos de emergência atingido.');
      return;
    }
    const lastContact = emergencyContacts[emergencyContacts.length - 1];
    if (!isEmergencyContactComplete(lastContact)) {
      setTouched((prev) => ({
        ...prev,
        [`emergency_${lastContact.id}_relation`]: true,
        [`emergency_${lastContact.id}_name`]: true,
        [`emergency_${lastContact.id}_phone`]: true,
      }));
      setEmergencyWarning('Preencha o contato atual antes de adicionar outro.');
      return;
    }
    setEmergencyContacts((prev) => [
      ...prev,
      createEmptyEmergencyContact(Date.now() + Math.random()),
    ]);
  };

  const handleUpdateEmergencyContact = (id, field, value) => {
    let nextValue = stripEmojis(value);
    if (field === 'phone') {
      nextValue = formatPhoneBR(nextValue);
    } else if (field === 'name') {
      const { sanitized, hadInvalidChars } = sanitizeNameValue(nextValue);
      nextValue = sanitized;
      if (hadInvalidChars) {
        triggerNameInvalidHint(`emergency_${id}_name`);
      }
    }
    setEmergencyWarning('');
    setEmergencyContacts((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: nextValue } : item
      )
    );
  };

  const handleRemoveEmergencyContact = (id) => {
    setEmergencyWarning('');
    setEmergencyContacts((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev
    );
  };

  const updatePaymentField = (field, value) => {
    if (field === 'keyType') {
      const nextType = stripEmojis(value);
      if (nextType !== paymentInfo.keyType) {
        setTouched((prevTouched) => ({
          ...prevTouched,
          pixKey: false,
        }));
      }
      setPaymentInfo((prev) => ({
        ...prev,
        keyType: nextType,
        pixKey: nextType !== prev.keyType ? '' : prev.pixKey,
      }));
      return;
    }

    setPaymentInfo((prev) => {
      if (field === 'pixKey') {
        return {
          ...prev,
          pixKey: formatPixKeyByType(value, prev.keyType),
        };
      }
      let nextValue = stripEmojis(value);
      if (field === 'pixHolderName' || field === 'holderName') {
        const { sanitized, hadInvalidChars } = sanitizeNameValue(nextValue);
        nextValue = sanitized;
        if (hadInvalidChars) {
          triggerNameInvalidHint(field);
        }
      }
      return {
        ...prev,
        [field]: nextValue,
      };
    });
  };

  const handleChangeInvoicesAsCompany = (nextVal) => {
    setInvoicesAsCompany(nextVal);
    if (nextVal !== 'yes') {
      setCompanyCnpj('');
      setMunicipalRegistration('');
      setTouched((prev) => ({ ...prev, companyCnpj: false }));
    }
  };

  const handleChangeHasDrt = (nextVal) => {
    setHasDrt(nextVal);
    if (nextVal !== 'yes') {
      setDrtActor('');
      setDrtModel('');
      setDrtPresenter('');
    }
  };

  const handleSelectProfilePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    createdObjectUrlsRef.current.push(objectUrl);
    setProfileEditorState({
      isOpen: true,
      imageSrc: objectUrl,
      fileName: file.name || 'foto-perfil.jpg',
      fileType: file.type || '',
      fileSize: typeof file.size === 'number' ? file.size : null,
    });
    e.target.value = '';
  };

  const handleOpenProfileEditor = () => {
    if (!profilePhotoPreview) return;
    setProfileEditorState({
      isOpen: true,
      imageSrc: profilePhotoPreview,
      fileName: profilePhotoFile?.name || 'foto-perfil.jpg',
      fileType: profilePhotoFile?.type || '',
      fileSize:
        typeof profilePhotoFile?.size === 'number'
          ? profilePhotoFile.size
          : null,
    });
  };

  const handleApplyProfileCrop = ({ file, previewUrl }) => {
    if (previewUrl) {
      createdObjectUrlsRef.current.push(previewUrl);
    }
    setProfilePhotoFile(file);
    setProfilePhotoPreview(previewUrl);
    setTouched((prev) => ({ ...prev, profilePhoto: true }));
    setProfileEditorState({
      isOpen: false,
      imageSrc: '',
      fileName: 'foto-perfil.jpg',
      fileType: '',
      fileSize: null,
    });
  };

  const handleClearProfilePhoto = () => {
    setProfilePhotoFile(null);
    setProfilePhotoPreview('');
    markFieldTouched('profilePhoto');
  };

  const handleResetForm = () => {
    cepAbortRef.current?.abort();
    lastFetchedCepRef.current = '';
    setStageName('');
    setFullName('');
    setBirthDate('');
    setGender('woman');
    setEthnicity('');
    setNationality('BR');
    setBirthCity('');
    setZipCode('');
    setCountry('Brasil');
    setStateName('');
    setCity('');
    setStreet('');
    setStreetNumber('');
    setNeighborhood('');
    setComplement('');
    setIsFetchingCep(false);
    setCepError('');
    setLanguages([{ id: 1, language: 'PT', level: 'native' }]);
    setLanguageWarning('');
    setEmail(lockedExpectedEmail || '');
    setPhone('');
    setInstagram('');
    setTiktok('');
    setPortfolioLink('');
    setHeight('');
    setWeight('');
    setBust('');
    setWaist('');
    setHips('');
    mannequinByModeRef.current = { letters: '', numbers: '' };
    setMannequinMode('letters');
    setMannequin('');
    setShirt('');
    setShoes('');
    setEyes('');
    setHairColor('');
    setHairLength('');
    setHairType('');
    setSkinTone('');
    setBodyDetails(normalizeMeasurementsBodyDetails({}));
    setToplessRestriction('no');
    setFullNudityRestriction('no');
    setMaritalStatus('');
    setChildren('');
    setRg('');
    setCpf('');
    setInvoicesAsCompany('no');
    setCompanyCnpj('');
    setMunicipalRegistration('');
    setBankingDataConsent(false);
    setHasDrt('no');
    setDrtActor('');
    setDrtModel('');
    setDrtPresenter('');
    setEmergencyContacts([createEmptyEmergencyContact(1)]);
    setEmergencyWarning('');
    setPaymentInfo(INITIAL_PAYMENT_INFO);
    setProfilePhotoFile(null);
    setProfilePhotoPreview('');
    setTouched({});
    setNameInvalidHints({});
    setSubmitError('');
    setValidationToast('');
    setIsReviewModalOpen(false);
    setIsClearModalOpen(false);
    setCurrentStep(0);
    setMaxVisitedStep(0);
    setUploadProgress({ stage: 'idle', completed: 0, total: 0 });
    setIsSubmitted(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleConfirmClearAll = () => {
    clearDraft();
    handleResetForm();
  };

  // Real-time validation map
  const emergencyPhoneConflicts = useMemo(() => {
    const map = {};
    emergencyContacts.forEach((contact, idx) => {
      const conflict = getEmergencyPhoneConflict({
        phone: contact.phone,
        index: idx,
        talentPhones: [phone],
        emergencyContacts,
      });
      if (conflict) map[contact.id] = conflict.message;
    });
    return map;
  }, [emergencyContacts, phone]);

  const PHONE_CONFLICT_TOAST =
    'Há um telefone repetido nos contatos de emergência. Corrija o número destacado para avançar.';
  const stepHasPhoneConflict = (stepIdx) =>
    stepIdx === 3 && Object.keys(emergencyPhoneConflicts).length > 0;

  const validationErrors = useMemo(() => {
    const errs = {};

    // 1. Dados Pessoais (todos obrigatórios)
    const stageErr = validateNameField(stageName, { required: true });
    if (stageErr) errs.stageName = stageErr;

    const fullErr = validateNameField(fullName, { required: true });
    if (fullErr) errs.fullName = fullErr;

    const birthErr = validateBirthDateField(birthDate, { required: true });
    if (birthErr) errs.birthDate = birthErr;

    if (!String(gender || '').trim()) {
      errs.gender = 'Campo obrigatório.';
    }
    if (!String(ethnicity || '').trim()) {
      errs.ethnicity = 'Campo obrigatório.';
    }
    if (!String(nationality || '').trim()) {
      errs.nationality = 'Campo obrigatório.';
    }

    const birthCityErr = validateNameField(birthCity, { required: true });
    if (birthCityErr) errs.birthCity = birthCityErr;

    const hasValidLanguage =
      Array.isArray(languages) &&
      languages.some(
        (item) =>
          Boolean(String(item?.language || '').trim()) &&
          Boolean(String(item?.level || '').trim())
      );
    if (!hasValidLanguage) {
      errs.languages = 'Informe pelo menos 1 idioma e nível de fluência.';
    }

    // 2. Residência e Endereço (apenas Complemento é opcional)
    const cepDigits = String(zipCode || '').replace(/\D/g, '');
    if (cepError) {
      errs.zipCode = cepError;
    } else if (!cepDigits) {
      errs.zipCode = 'Campo obrigatório.';
    } else if (country === 'Brasil' && cepDigits.length !== 8) {
      errs.zipCode = 'Informe um CEP válido (8 dígitos).';
    }

    if (!String(country || '').trim()) errs.country = 'Campo obrigatório.';
    if (!String(stateName || '').trim()) errs.stateName = 'Campo obrigatório.';
    if (!String(city || '').trim()) errs.city = 'Campo obrigatório.';
    if (!String(street || '').trim()) errs.street = 'Campo obrigatório.';
    if (!String(streetNumber || '').trim()) errs.streetNumber = 'Campo obrigatório.';
    if (!String(neighborhood || '').trim()) errs.neighborhood = 'Campo obrigatório.';

    // 3. Contato & Redes (TikTok e Portfólio / Links são opcionais)
    const emailErr = validateEmailField(email);
    if (emailErr) {
      errs.email = emailErr;
    } else if (
      lockedExpectedEmail &&
      String(email || '').trim().toLowerCase() !== lockedExpectedEmail
    ) {
      errs.email = 'Este convite está vinculado a um e-mail específico.';
    }

    const phoneErr = validatePhoneField(phone, { required: true });
    if (phoneErr) errs.phone = phoneErr;

    if (!sanitizeSocialHandle(instagram)) {
      errs.instagram = 'Informe seu @ do Instagram.';
    }

    const portfolioErr = validatePortfolioLinkField(portfolioLink);
    if (portfolioErr) errs.portfolioLink = portfolioErr;

    // 4. Contatos de Emergência: ao menos 1 completo, sem linhas parciais
    let completeCount = 0;
    emergencyContacts.forEach((contact, idx) => {
      const hasAny =
        Boolean(String(contact.relation || '').trim()) ||
        Boolean(String(contact.name || '').trim()) ||
        Boolean(String(contact.phone || '').trim());
      const isPrimary = idx === 0;
      if (!hasAny && !isPrimary) return;

      if (!String(contact.relation || '').trim()) {
        errs[`emergency_${contact.id}_relation`] = 'Selecione a relação.';
      }
      const cNameErr = validateNameField(contact.name, { required: true });
      if (cNameErr) {
        errs[`emergency_${contact.id}_name`] = cNameErr;
      }
      const cPhoneErr = validatePhoneField(contact.phone, { required: true });
      if (cPhoneErr) {
        errs[`emergency_${contact.id}_phone`] = cPhoneErr;
      } else if (emergencyPhoneConflicts[contact.id]) {
        errs[`emergency_${contact.id}_phone`] =
          emergencyPhoneConflicts[contact.id];
      }

      if (isEmergencyContactComplete(contact)) {
        completeCount += 1;
      }
    });
    if (completeCount === 0) {
      errs.emergencyGlobal =
        'Preencha pelo menos 1 contato de emergência completo.';
    }

    // 5. Medidas & Características (todas obrigatórias)
    if (!String(height || '').trim()) errs.height = 'Campo obrigatório.';
    if (!String(weight || '').trim()) errs.weight = 'Campo obrigatório.';
    if (!String(bust || '').trim()) errs.bust = 'Campo obrigatório.';
    if (!String(waist || '').trim()) errs.waist = 'Campo obrigatório.';
    if (!String(hips || '').trim()) errs.hips = 'Campo obrigatório.';
    if (!String(shoes || '').trim()) errs.shoes = 'Campo obrigatório.';
    if (!String(mannequin || '').trim()) errs.mannequin = 'Campo obrigatório.';
    if (!String(shirt || '').trim()) errs.shirt = 'Campo obrigatório.';
    if (!String(eyes || '').trim()) errs.eyes = 'Campo obrigatório.';
    if (!String(hairColor || '').trim()) errs.hairColor = 'Campo obrigatório.';
    if (!String(hairLength || '').trim()) errs.hairLength = 'Campo obrigatório.';
    if (!String(hairType || '').trim()) errs.hairType = 'Campo obrigatório.';
    if (!String(skinTone || '').trim()) errs.skinTone = 'Campo obrigatório.';

    // Detalhes de corpo: Notas obrigatório somente quando 'Sim'
    BODY_DETAIL_ROWS.forEach((row) => {
      const flagVal = bodyDetails[row.flagField] || 'no';
      const notesVal = String(bodyDetails[row.notesField] || '').trim();
      if (flagVal === 'yes' && !notesVal) {
        errs[`bodyDetail_${row.key}`] = 'Descreva os detalhes para continuar.';
      }
    });

    // 6. Informações Administrativas (Fatura Como Empresa & Inscrição Municipal são opcionais)
    if (!String(maritalStatus || '').trim()) {
      errs.maritalStatus = 'Campo obrigatório.';
    }
    if (!String(children || '').trim()) {
      errs.children = 'Campo obrigatório.';
    }
    const rgErr = validateRgField(rg, { required: true });
    if (rgErr) errs.rg = rgErr;
    const cpfErr = validateCpfField(cpf, { required: true });
    if (cpfErr) errs.cpf = cpfErr;
    if (invoicesAsCompany === 'yes') {
      const companyCnpjErr = validateCnpjField(companyCnpj, { required: true });
      if (companyCnpjErr) errs.companyCnpj = companyCnpjErr;
    }

    // 7. PIX & Dados Bancários (todos obrigatórios)
    if (!String(paymentInfo.keyType || '').trim()) {
      errs.keyType = 'Selecione o tipo de chave PIX.';
    }
    const pixKeyErr = validatePixKeyField(
      paymentInfo.pixKey,
      paymentInfo.keyType,
      { required: true }
    );
    if (pixKeyErr) errs.pixKey = pixKeyErr;
    const pixHolderErr = validateNameField(paymentInfo.pixHolderName, {
      required: true,
    });
    if (pixHolderErr) errs.pixHolderName = pixHolderErr;

    if (!String(paymentInfo.bankName || '').trim()) {
      errs.bankName = 'Informe o nome do banco.';
    }
    if (!String(paymentInfo.accountType || '').trim()) {
      errs.accountType = 'Selecione o tipo de conta.';
    }
    if (!String(paymentInfo.agency || '').replace(/\D/g, '')) {
      errs.agency = 'Informe a agência.';
    }
    if (String(paymentInfo.accountNumber || '').replace(/\D/g, '').length < 2) {
      errs.accountNumber = 'Informe o número da conta com dígito.';
    }
    const holderErr = validateNameField(paymentInfo.holderName, {
      required: true,
    });
    if (holderErr) errs.holderName = holderErr;

    const holderDocErr = validateCpfCnpjField(paymentInfo.holderDocument, {
      required: true,
    });
    if (holderDocErr) errs.holderDocument = holderDocErr;

    // 8. DRT condicional (obrigatório quando Possui DRT? === 'yes')
    if (
      hasDrt === 'yes' &&
      !drtActor.trim() &&
      !drtModel.trim() &&
      !drtPresenter.trim()
    ) {
      errs.drtNumbers =
        'Informe ao menos um número de registro DRT (Ator, Modelo ou Apresentador).';
    }

    // 9. Foto de Perfil (obrigatória)
    if (!profilePhotoFile && !profilePhotoPreview) {
      errs.profilePhoto = 'Envie sua foto de perfil para continuar.';
    }

    // 10. Termos & Consentimento LGPD (obrigatório)
    if (!bankingDataConsent) {
      errs.bankingDataConsent =
        'Aceite o consentimento para armazenamento de dados bancários.';
    }

    return errs;
  }, [
    lockedExpectedEmail,
    stageName,
    fullName,
    birthDate,
    gender,
    ethnicity,
    nationality,
    birthCity,
    languages,
    zipCode,
    cepError,
    country,
    stateName,
    city,
    street,
    streetNumber,
    neighborhood,
    email,
    phone,
    instagram,
    portfolioLink,
    emergencyContacts,
    height,
    weight,
    bust,
    waist,
    hips,
    shoes,
    mannequin,
    shirt,
    eyes,
    hairColor,
    hairLength,
    hairType,
    skinTone,
    bodyDetails,
    maritalStatus,
    children,
    rg,
    cpf,
    invoicesAsCompany,
    companyCnpj,
    paymentInfo,
    hasDrt,
    drtActor,
    drtModel,
    drtPresenter,
    profilePhotoFile,
    profilePhotoPreview,
    bankingDataConsent,
    emergencyPhoneConflicts,
  ]);

  const getFieldError = (key) => {
    if (touched[key] && validationErrors[key]) {
      return validationErrors[key];
    }
    if (nameInvalidHints[key]) {
      return 'Use apenas letras (sem números ou emojis).';
    }
    return '';
  };

  // Section completion tracking for Sticky Progress Bar (100% dos obrigatórios válidos)
  const progressSections = useMemo(() => {
    const hasPersonal =
      !validationErrors.stageName &&
      !validationErrors.fullName &&
      !validationErrors.birthDate &&
      !validationErrors.gender &&
      !validationErrors.ethnicity &&
      !validationErrors.nationality &&
      !validationErrors.birthCity &&
      !validationErrors.languages;
    const hasAddress =
      !validationErrors.zipCode &&
      !validationErrors.country &&
      !validationErrors.stateName &&
      !validationErrors.city &&
      !validationErrors.street &&
      !validationErrors.streetNumber &&
      !validationErrors.neighborhood;
    const hasContact =
      !validationErrors.email &&
      !validationErrors.phone &&
      !validationErrors.instagram &&
      !validationErrors.portfolioLink;
    const hasEmergency =
      !validationErrors.emergencyGlobal &&
      !Object.keys(validationErrors).some((k) => k.startsWith('emergency_'));
    const hasMeasurements =
      !validationErrors.height &&
      !validationErrors.weight &&
      !validationErrors.bust &&
      !validationErrors.waist &&
      !validationErrors.hips &&
      !validationErrors.shoes &&
      !validationErrors.mannequin &&
      !validationErrors.shirt &&
      !validationErrors.eyes &&
      !validationErrors.hairColor &&
      !validationErrors.hairLength &&
      !validationErrors.hairType &&
      !validationErrors.skinTone &&
      BODY_DETAIL_ROWS.every((row) => !validationErrors[`bodyDetail_${row.key}`]);
    const hasAdmin =
      !validationErrors.maritalStatus &&
      !validationErrors.children &&
      !validationErrors.rg &&
      !validationErrors.cpf &&
      !validationErrors.companyCnpj;
    const hasPayment =
      !validationErrors.keyType &&
      !validationErrors.pixKey &&
      !validationErrors.pixHolderName &&
      !validationErrors.bankName &&
      !validationErrors.accountType &&
      !validationErrors.agency &&
      !validationErrors.accountNumber &&
      !validationErrors.holderName &&
      !validationErrors.holderDocument;
    const hasDrtSection = !validationErrors.drtNumbers;
    const hasPhoto = !validationErrors.profilePhoto;
    const hasTerms = !validationErrors.bankingDataConsent;

    return [
      { id: 'sec-pessoais', label: 'Dados', done: hasPersonal },
      { id: 'sec-endereco', label: 'Endereço', done: hasAddress },
      { id: 'sec-contato', label: 'Contato', done: hasContact },
      { id: 'sec-emergencia', label: 'Emergência', done: hasEmergency },
      { id: 'sec-medidas', label: 'Medidas', done: hasMeasurements },
      { id: 'sec-admin', label: 'Admin', done: hasAdmin },
      { id: 'sec-pagamento', label: 'Pagamento', done: hasPayment },
      { id: 'sec-drt', label: 'DRT', done: hasDrtSection },
      { id: 'sec-foto', label: 'Foto', done: hasPhoto },
      { id: 'sec-termos', label: 'Termos', done: hasTerms },
    ];
  }, [validationErrors]);

  useEffect(() => {
    setMaxVisitedStep((prev) => Math.max(prev, currentStep));
  }, [currentStep]);

  const isSectionCompleted = (idx) =>
    Boolean(progressSections[idx]?.done) && idx <= maxVisitedStep;

  const completedSectionCount = progressSections.filter((_, idx) =>
    isSectionCompleted(idx)
  ).length;
  const completionPercent = Math.round(
    (completedSectionCount / progressSections.length) * 100
  );

  useEffect(() => {
    const activePill = pillRefs.current[currentStep];
    if (activePill && typeof activePill.scrollIntoView === 'function') {
      activePill.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [currentStep]);

  const getStepFieldKeys = useCallback(
    (stepIdx) => {
      switch (stepIdx) {
        case 0:
          return [
            'stageName',
            'fullName',
            'birthDate',
            'gender',
            'ethnicity',
            'nationality',
            'birthCity',
            'languages',
          ];
        case 1:
          return [
            'zipCode',
            'country',
            'stateName',
            'city',
            'street',
            'streetNumber',
            'neighborhood',
          ];
        case 2:
          return ['email', 'phone', 'instagram', 'portfolioLink'];
        case 3:
          return [
            'emergencyGlobal',
            ...emergencyContacts.flatMap((c) => [
              `emergency_${c.id}_relation`,
              `emergency_${c.id}_name`,
              `emergency_${c.id}_phone`,
            ]),
          ];
        case 4:
          return [
            'height',
            'weight',
            'bust',
            'waist',
            'hips',
            'shoes',
            'mannequin',
            'shirt',
            'eyes',
            'hairColor',
            'hairLength',
            'hairType',
            'skinTone',
            ...BODY_DETAIL_ROWS.map((row) => `bodyDetail_${row.key}`),
          ];
        case 5:
          return ['maritalStatus', 'children', 'rg', 'cpf', 'companyCnpj'];
        case 6:
          return [
            'keyType',
            'pixKey',
            'pixHolderName',
            'bankName',
            'accountType',
            'agency',
            'accountNumber',
            'holderName',
            'holderDocument',
          ];
        case 7:
          return ['drtNumbers'];
        case 8:
          return ['profilePhoto'];
        case 9:
          return ['bankingDataConsent'];
        default:
          return [];
      }
    },
    [emergencyContacts]
  );

  const getStepErrorKeys = (stepIdx) =>
    getStepFieldKeys(stepIdx).filter((k) => Boolean(validationErrors[k]));

  const isStepValid = (stepIdx) => getStepErrorKeys(stepIdx).length === 0;

  const markStepTouched = (stepIdx) => {
    const stepKeys = getStepFieldKeys(stepIdx);
    setTouched((prev) => {
      const next = { ...prev };
      stepKeys.forEach((k) => {
        next[k] = true;
      });
      return next;
    });
  };

  const furthestUnlockedStep = (() => {
    const firstInvalid = WIZARD_STEPS.findIndex((_, idx) => !isStepValid(idx));
    return firstInvalid === -1 ? WIZARD_STEPS.length - 1 : firstInvalid;
  })();

  const showValidationToast = (msg) => {
    setValidationToast(msg);
    if (validationToastTimerRef.current) {
      clearTimeout(validationToastTimerRef.current);
    }
    validationToastTimerRef.current = setTimeout(() => {
      setValidationToast('');
    }, 5000);
  };

  const scrollToWizardTop = () => {
    setTimeout(() => {
      if (wizardCardTopRef.current) {
        wizardCardTopRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      } else if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 30);
  };

  const scrollToFirstInvalidField = () => {
    setTimeout(() => {
      const firstInvalid = document.querySelector('[data-field-invalid="true"]');
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof firstInvalid.focus === 'function') {
          firstInvalid.focus({ preventScroll: true });
        }
      } else if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 80);
  };

  const goToStep = (stepIdx) => {
    const safeStep = Math.max(0, Math.min(WIZARD_STEPS.length - 1, stepIdx));
    setSubmitError('');
    setCurrentStep(safeStep);
    scrollToWizardTop();
  };

  const handlePillClick = (targetStep) => {
    if (targetStep === currentStep) {
      scrollToWizardTop();
      return;
    }
    if (targetStep < currentStep) {
      setValidationToast('');
      goToStep(targetStep);
      return;
    }
    let blockingStep = -1;
    for (let i = 0; i < targetStep; i += 1) {
      if (!isStepValid(i)) {
        blockingStep = i;
        break;
      }
    }
    if (blockingStep === -1) {
      setValidationToast('');
      goToStep(targetStep);
      return;
    }
    markStepTouched(blockingStep);
    setSubmitError('');
    if (blockingStep !== currentStep) {
      setCurrentStep(blockingStep);
    }
    const msg = stepHasPhoneConflict(blockingStep)
      ? PHONE_CONFLICT_TOAST
      : blockingStep === currentStep
        ? 'Complete os campos obrigatórios da etapa atual antes de avançar.'
        : `Complete os campos obrigatórios em "${WIZARD_STEPS[blockingStep].title}" antes de avançar para "${WIZARD_STEPS[targetStep].label}".`;
    showValidationToast(msg);
    scrollToFirstInvalidField();
  };

  const handlePrevStep = () => {
    if (currentStep <= 0) return;
    setSubmitError('');
    setCurrentStep((prev) => Math.max(0, prev - 1));
    scrollToWizardTop();
  };

  const handleNextStep = () => {
    markStepTouched(currentStep);

    const stepErrors = getStepErrorKeys(currentStep);
    if (stepErrors.length > 0) {
      const hasRowSpecificEmergencyErr = stepErrors.some(
        (k) => k.startsWith('emergency_') && k !== 'emergencyGlobal'
      );
      const missingCount = stepErrors.filter(
        (k) => !(k === 'emergencyGlobal' && hasRowSpecificEmergencyErr)
      ).length;
      const msg = stepHasPhoneConflict(currentStep)
        ? PHONE_CONFLICT_TOAST
        : missingCount <= 1
          ? 'Preencha o campo obrigatório destacado para avançar.'
          : `Preencha os ${missingCount} campos obrigatórios destacados para avançar.`;
      showValidationToast(msg);
      scrollToFirstInvalidField();
      return;
    }

    setSubmitError('');
    setValidationToast('');
    setCurrentStep((prev) => Math.min(WIZARD_STEPS.length - 1, prev + 1));
    scrollToWizardTop();
  };

  const cleanedEmergencyContacts = useMemo(
    () =>
      emergencyContacts
        .map((item) => {
          const rel = extractContactRelation(item);
          return {
            relation: rel,
            relacao: rel,
            name: String(item.name || '').trim(),
            phone: formatPhoneBR(item.phone || '').trim(),
          };
        })
        .filter((item) => item.relation && item.name && item.phone),
    [emergencyContacts]
  );

  const reviewSummary = useMemo(() => {
    const igHandle = sanitizeSocialHandle(instagram);
    const ttHandle = sanitizeSocialHandle(tiktok);
    const birthDateFormatted = birthDate
      ? birthDate.split('-').reverse().join('/')
      : 'Não informado';
    const addressParts = [
      street && streetNumber ? `${street}, ${streetNumber}` : street,
      neighborhood,
      complement,
      city && stateName ? `${city} - ${stateName}` : city || stateName,
      zipCode ? `CEP ${zipCode}` : '',
      country,
    ].filter(Boolean);

    const drtParts = [
      drtActor.trim() ? `Ator: ${drtActor.trim()}` : '',
      drtModel.trim() ? `Modelo: ${drtModel.trim()}` : '',
      drtPresenter.trim() ? `Apresentador: ${drtPresenter.trim()}` : '',
    ].filter(Boolean);

    return {
      profilePhotoPreview,
      stageName: stageName.trim(),
      fullName: fullName.trim(),
      birthDateFormatted,
      birthCity: birthCity.trim(),
      genderLabel: lookupLabelByValue(GENDER_OPTIONS, gender),
      ethnicityLabel: normalizeEthnicity(ethnicity) || 'Não informado',
      height: lookupLabelByValue(HEIGHT_OPTIONS, height),
      weight: lookupLabelByValue(WEIGHT_OPTIONS, weight),
      bust: lookupLabelByValue(BUST_WAIST_HIPS_OPTIONS, bust),
      waist: lookupLabelByValue(BUST_WAIST_HIPS_OPTIONS, waist),
      hips: lookupLabelByValue(BUST_WAIST_HIPS_OPTIONS, hips),
      mannequin: mannequin || '',
      shirt: lookupLabelByValue(SHIRT_SIZE_OPTIONS, shirt),
      shoes: lookupLabelByValue(SHOES_OPTIONS, shoes),
      eyes: lookupLabelByValue(eyesOptions, eyes),
      hairColor: lookupLabelByValue(hairColorOptions, hairColor),
      hairLength: lookupLabelByValue(hairLengthOptions, hairLength),
      hairType: lookupLabelByValue(hairTypeOptions, hairType),
      skinTone: lookupLabelByValue(skinToneOptions, skinTone),
      fullAddress: addressParts.join(' • '),
      email: email.trim(),
      phone: phone.trim(),
      instagramDisplay: igHandle ? `@${igHandle}` : 'Não informado',
      tiktokDisplay: ttHandle ? `@${ttHandle}` : 'Não informado',
      portfolioLinkDisplay: normalizePortfolioLink(portfolioLink),
      languagesDisplay: languages
        .map(
          (l) =>
            `${lookupLabelByValue(FICHA_LANGUAGE_OPTIONS, l.language)} (${lookupLabelByValue(
              LANGUAGE_LEVEL_OPTIONS,
              l.level
            )})`
        )
        .join(', '),
      emergencyContacts: cleanedEmergencyContacts,
      drtDisplay:
        hasDrt === 'yes' && drtParts.length > 0
          ? drtParts.join(' • ')
          : 'Não possui',
      pixSummary: `${paymentInfo.keyType}: ${paymentInfo.pixKey.trim()}`,
      pixHolderName: paymentInfo.pixHolderName.trim(),
      bankSummary: `${paymentInfo.bankName.trim()} (${paymentInfo.accountType}) • Ag ${paymentInfo.agency.trim()} / Cc ${paymentInfo.accountNumber.trim()}`,
      bankHolderSummary: `${paymentInfo.holderName.trim()} • ${maskSensitiveValue(
        paymentInfo.holderDocument
      )}`,
    };
  }, [
    profilePhotoPreview,
    lockedExpectedEmail,
    stageName,
    fullName,
    birthDate,
    birthCity,
    gender,
    ethnicity,
    height,
    weight,
    bust,
    waist,
    hips,
    mannequin,
    shirt,
    shoes,
    eyes,
    hairColor,
    hairLength,
    hairType,
    skinTone,
    street,
    streetNumber,
    neighborhood,
    complement,
    city,
    stateName,
    zipCode,
    country,
    email,
    phone,
    instagram,
    tiktok,
    portfolioLink,
    languages,
    cleanedEmergencyContacts,
    hasDrt,
    drtActor,
    drtModel,
    drtPresenter,
    paymentInfo,
  ]);

  const markAllFieldsTouched = () => {
    const nextTouched = {
      stageName: true,
      fullName: true,
      birthDate: true,
      gender: true,
      ethnicity: true,
      nationality: true,
      birthCity: true,
      languages: true,
      zipCode: true,
      country: true,
      stateName: true,
      city: true,
      street: true,
      streetNumber: true,
      neighborhood: true,
      email: true,
      phone: true,
      instagram: true,
      height: true,
      weight: true,
      bust: true,
      waist: true,
      hips: true,
      shoes: true,
      mannequin: true,
      shirt: true,
      eyes: true,
      hairColor: true,
      hairLength: true,
      hairType: true,
      skinTone: true,
      maritalStatus: true,
      children: true,
      rg: true,
      cpf: true,
      companyCnpj: true,
      portfolioLink: true,
      keyType: true,
      pixKey: true,
      pixHolderName: true,
      bankName: true,
      accountType: true,
      agency: true,
      accountNumber: true,
      holderName: true,
      holderDocument: true,
      drtNumbers: true,
      profilePhoto: true,
      bankingDataConsent: true,
      emergencyGlobal: true,
    };
    BODY_DETAIL_ROWS.forEach((row) => {
      nextTouched[`bodyDetail_${row.key}`] = true;
    });
    emergencyContacts.forEach((c) => {
      nextTouched[`emergency_${c.id}_relation`] = true;
      nextTouched[`emergency_${c.id}_name`] = true;
      nextTouched[`emergency_${c.id}_phone`] = true;
    });
    setTouched(nextTouched);
  };

  const handleReviewBeforeSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitError('');
    markAllFieldsTouched();

    const firstIncompleteStep = WIZARD_STEPS.findIndex((_, idx) =>
      getStepFieldKeys(idx).some((k) => Boolean(validationErrors[k]))
    );

    if (firstIncompleteStep !== -1) {
      const targetStepMeta = WIZARD_STEPS[firstIncompleteStep];
      const msg =
        firstIncompleteStep === 3 && stepHasPhoneConflict(3)
          ? PHONE_CONFLICT_TOAST
          : `Complete os campos obrigatórios em "${targetStepMeta.title}" para enviar.`;
      setCurrentStep(firstIncompleteStep);
      setSubmitError(msg);
      showValidationToast(msg);
      scrollToFirstInvalidField();
      return;
    }

    setValidationToast('');
    setIsReviewModalOpen(true);
  };

  const executeSubmission = async () => {
    if (isSubmitting) return;

    setSubmitError('');
    const [birthYear = '', birthMonth = '', birthDay = ''] = birthDate
      ? birthDate.split('-')
      : [];

    const genderIdentity =
      gender === 'man' ? 'Male' : gender === 'woman' ? 'Female' : 'NonBinary';

    const igHandle = sanitizeSocialHandle(instagram);
    const ttHandle = sanitizeSocialHandle(tiktok);

    const pixKeyType = String(paymentInfo.keyType || '').trim();
    const pixKeyVal = String(paymentInfo.pixKey || '').trim();
    const pixHolderVal = String(paymentInfo.pixHolderName || '').trim();
    const bankNameVal = String(paymentInfo.bankName || '').trim();
    const bankAccountType = String(paymentInfo.accountType || '').trim();
    const bankAgencyVal = String(paymentInfo.agency || '').trim();
    const bankAccountVal = String(paymentInfo.accountNumber || '').trim();
    const bankHolderVal = String(paymentInfo.holderName || '').trim();
    const bankDocVal = String(paymentInfo.holderDocument || '').trim();

    const cleanedPaymentInfo = {
      method: 'both',
      pix: {
        keyType: pixKeyType,
        pixKey: pixKeyVal,
        holderName: pixHolderVal,
      },
      bank: {
        bankName: bankNameVal,
        accountType: bankAccountType,
        agency: bankAgencyVal,
        accountNumber: bankAccountVal,
        holderName: bankHolderVal,
        holderDocument: bankDocVal,
      },
      keyType: pixKeyType,
      pixKey: pixKeyVal,
      pixHolderName: pixHolderVal,
      bankName: bankNameVal,
      accountType: bankAccountType,
      agency: bankAgencyVal,
      accountNumber: bankAccountVal,
      holderName: bankHolderVal,
      holderDocument: bankDocVal,
    };

    const legacyBankAccounts = [
      {
        id: 1,
        bankName: bankNameVal,
        branch: bankAgencyVal,
        accountNumber: bankAccountVal,
        beneficiary: bankHolderVal,
        personType: bankDocVal.replace(/\D/g, '').length > 11 ? 'PJ' : 'PF',
        address: '',
        accountType: bankAccountType,
        notes: `CPF/CNPJ: ${bankDocVal}`,
      },
    ];

    const formData = {
      personal: {
        office: unit.toUpperCase() === 'ÉVORA MODELS' ? '2848' : '0',
        categories: ['1'],
        tag: '0',
        status: '-1',
        gender,
        genderIdentity,
        pronoun: gender === 'man' ? 'ele_dele' : 'ela_dela',
        stageName: stageName.trim(),
        fullName: fullName.trim(),
        birthDay,
        birthMonth,
        birthYear,
        ethnicity: normalizeEthnicity(ethnicity),
        nationality,
        birthCity: birthCity.trim(),
        languages: languages.map((item, idx) => ({
          id: idx + 1,
          language: item.language,
          level: item.level,
        })),
        country,
        state: stateName.trim(),
        city: city.trim(),
        currentAddress: complement.trim(),
        street: street.trim(),
        streetNumber: streetNumber.trim(),
        neighborhood: neighborhood.trim(),
        zipCode: zipCode.trim(),
        email: email.trim(),
        altEmails: [],
        phones: [
          {
            id: 1,
            type: 'WhatsApp',
            ddi: '+55',
            number: phone.trim(),
            notes: 'Ficha Online',
          },
        ],
        socials: {
          instagram: igHandle ? `@${igHandle}` : '',
          tiktok: ttHandle ? `@${ttHandle}` : '',
          youtube: normalizePortfolioLink(portfolioLink),
          facebook: '',
          modelsDotCom: normalizePortfolioLink(portfolioLink),
        },
        packageNotes: '',
        relatedContacts: cleanedEmergencyContacts.map((item, idx) => ({
          id: idx + 1,
          relation: item.relation,
          relacao: item.relacao,
          name: item.name,
          ddi: '+55',
          phone: item.phone,
        })),
      },
      measurements: {
        height,
        weight,
        bust,
        waist,
        hips,
        eyes,
        hairColor,
        hairDye: 'natural',
        hairLength,
        hairType,
        shirt,
        mannequin: String(mannequin || '').trim(),
        manequim: String(mannequin || '').trim(),
        clothingSize: String(mannequin || '').trim(),
        shoes,
        skinTone,
        ...(() => {
          const normalized = normalizeMeasurementsBodyDetails(bodyDetails);
          BODY_DETAIL_ROWS.forEach((row) => {
            if (normalized[row.flagField] === 'no') {
              normalized[row.notesField] = '';
            }
          });
          return normalized;
        })(),
        toplessRestriction,
        fullNudityRestriction,
      },
      skills: {
        sport: [],
        drive_pilot: [],
        music: [],
        other_skills: [],
      },
      career: {
        careerNotes: '',
        motherAgency: unit,
        startYear: '',
      },
      admin: {
        maritalStatus,
        children,
        rg: rg.trim(),
        cpf: cpf.trim(),
        invoicesAsCompany,
        cnpj: invoicesAsCompany === 'yes' ? companyCnpj.trim() : '',
        municipalRegistration:
          invoicesAsCompany === 'yes' ? municipalRegistration.trim() : '',
        imageRightsAuthorized: 'unknown',
        drtActor: hasDrt === 'yes' ? drtActor.trim() : '',
        drtModel: hasDrt === 'yes' ? drtModel.trim() : '',
        drtPresenter: hasDrt === 'yes' ? drtPresenter.trim() : '',
      },
      bankAccounts: legacyBankAccounts,
      emergencyContacts: cleanedEmergencyContacts,
      paymentInfo: cleanedPaymentInfo,
      bankingDataConsent: true,
      bankingDataConsentAt: new Date().toISOString(),
    };

    setIsSubmitting(true);
    try {
      const inviteRecipientName =
        inviteState.invite?.recipientName || '';
      const quota = getInviteQuota(inviteState.invite);
      const inviteBatchLabel = quota.isBatch
        ? inviteState.invite?.batchLabel || inviteState.invite?.recipientName || ''
        : '';
      const inviteNameMismatch =
        quota.isBatch ||
        !inviteRecipientName ||
        inviteRecipientName === 'Convite único'
          ? false
          : hasInviteNameMismatch(
              inviteRecipientName,
              toBrazilianTitleCase(fullName)
            );

      await createPublicTalentFromFichaOnline({
        formData: normalizeTalentFormProperNouns(deepStripEmojis(formData)),
        profilePhotoFile,
        galleryItems: [],
        unit,
        inviteToken,
        inviteRecipientName,
        inviteBatchLabel,
        inviteMaxUses: quota.maxUses,
        inviteNameMismatch,
        onProgress: setUploadProgress,
      });

      clearDraft();
      setIsReviewModalOpen(false);
      setIsSubmitted(true);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      console.error('Erro ao enviar ficha online:', err);
      setIsReviewModalOpen(false);
      const isExhausted = err?.code === 'invite-exhausted';
      const isPermissionDenied =
        err?.code === 'permission-denied' ||
        /permission/i.test(String(err?.message || ''));

      if (isExhausted || isPermissionDenied) {
        let refreshedInvite = inviteState.invite || null;
        let refreshedReason = isExhausted ? 'used' : 'expired';
        try {
          const refreshed = await getInviteByToken(inviteToken);
          if (!refreshed.valid) {
            refreshedInvite = refreshed.invite || refreshedInvite;
            refreshedReason = refreshed.reason || refreshedReason;
            setInviteState({
              loading: false,
              valid: false,
              reason: refreshedReason,
              invite: refreshedInvite,
            });
          }
        } catch {
          // ignore refresh error
        }
        const refreshedQuota = getInviteQuota(refreshedInvite);
        const expiredMsg =
          isExhausted || (refreshedReason === 'used' && refreshedQuota.isBatch)
            ? 'Este convite já atingiu o limite de envios liberados.'
            : 'Este convite já foi utilizado ou expirou. Solicite um novo link à agência.';
        setSubmitError(expiredMsg);
        showValidationToast(expiredMsg);
      } else {
        setSubmitError(
          err?.message ||
            'Não foi possível enviar sua ficha no momento. Verifique sua conexão e tente novamente.'
        );
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (inviteState.loading) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center px-4 py-12 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="max-w-md w-full bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-8 text-center space-y-4 shadow-2xl">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[150px] h-auto mx-auto select-none"
          />
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-zinc-300 pt-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Validando convite exclusivo...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!inviteState.valid && !isSubmitted) {
    const isUsed = inviteState.reason === 'used';
    const isExpiredOrRevoked =
      inviteState.reason === 'expired' || inviteState.reason === 'revoked';
    const blockedIsBatch = getInviteQuota(inviteState.invite).isBatch;

    const blockedTitle = isUsed
      ? blockedIsBatch
        ? 'Limite de envios atingido'
        : 'Este convite já foi utilizado'
      : isExpiredOrRevoked
      ? 'Este convite expirou ou foi cancelado'
      : 'Acesso exclusivo para talentos convidados';

    const blockedBody = isUsed
      ? blockedIsBatch
        ? 'Este convite já atingiu o limite de envios liberados. Caso precise realizar seu cadastro, solicite um novo link à equipe da agência.'
        : 'Cada link de cadastro permite apenas um envio. Caso precise corrigir alguma informação, fale com a equipe da agência.'
      : isExpiredOrRevoked
      ? 'Solicite um novo link exclusivo ao seu booker para realizar o cadastro.'
      : 'O cadastro na agência funciona apenas através de um link pessoal e intransferível enviado pelo seu booker.';

    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center px-4 py-12 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="max-w-lg w-full bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-2xl animate-content-fade">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[150px] h-auto mx-auto select-none"
          />

          <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            {isUsed || isExpiredOrRevoked ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight">
              {blockedTitle}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {blockedBody}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center px-4 py-12 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="max-w-lg w-full bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-2xl animate-content-fade">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[150px] h-auto mx-auto select-none"
          />

          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight">
              Ficha enviada com sucesso!
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Recebemos seus dados, medidas e foto de perfil. A equipe de{' '}
              <span className="text-[#F4F4F5] font-medium">{unit}</span> fará a
              análise do seu perfil e entrará em contato em breve.
            </p>
          </div>

          <p className="text-[11px] text-zinc-400 pt-1">
            Este convite de uso único foi concluído com segurança. Você já pode
            fechar esta página.
          </p>
        </div>
      </div>
    );
  }

  const progressPercent =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.completed / uploadProgress.total) * 100)
      : uploadProgress.stage === 'saving'
        ? 100
        : 0;

  const selectedLanguagesSet = new Set(languages.map((l) => l.language));

  const renderStepFooter = () => (
    <div className="pt-5 mt-2 border-t border-[#27272A] flex items-center justify-between gap-3">
      {currentStep > 0 ? (
        <button
          type="button"
          onClick={handlePrevStep}
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs sm:text-sm font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Voltar</span>
        </button>
      ) : (
        <div />
      )}

      {currentStep < WIZARD_STEPS.length - 1 ? (
        <button
          type="button"
          onClick={handleNextStep}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs sm:text-sm font-semibold shadow-md transition-colors cursor-pointer"
        >
          <span>Próximo</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs sm:text-sm font-semibold uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>ENVIANDO FICHA...</span>
            </>
          ) : (
            <span>REVISAR E ENVIAR FICHA</span>
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-14">
      {/* Sticky Top Progress Bar */}
      <div className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-b border-[#27272A]">
        <div className="max-w-2xl mx-auto px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="sm:hidden text-xs font-medium text-[#F4F4F5] tabular-nums whitespace-nowrap">
                Etapa {currentStep + 1} de {WIZARD_STEPS.length} •{' '}
                {completedSectionCount}/{progressSections.length} (
                {completionPercent}%)
              </p>
              <p className="hidden sm:block text-xs font-medium text-[#F4F4F5] tabular-nums truncate">
                Etapa {currentStep + 1} de {WIZARD_STEPS.length} —{' '}
                {WIZARD_STEPS[currentStep]?.title} • {completedSectionCount}/
                {progressSections.length} concluídas ({completionPercent}%)
              </p>
            </div>
            <div className="shrink-0">
              <ThemeToggle />
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[#141417] border border-[#27272A] overflow-hidden">
            <div
              className="h-full bg-[#FAFAFA] transition-all duration-300"
              style={{ width: `${Math.max(4, completionPercent)}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pt-0.5 sm:flex-wrap sm:overflow-visible">
            {progressSections.map((sec, idx) => {
              const isActive = currentStep === idx;
              const isLocked = !isActive && idx > furthestUnlockedStep;
              const isDone = !isLocked && isSectionCompleted(idx);
              const pillState = isActive
                ? 'active'
                : isLocked
                  ? 'locked'
                  : isDone
                    ? 'completed'
                    : 'pending';
              return (
                <button
                  key={sec.id}
                  ref={(el) => {
                    pillRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => handlePillClick(idx)}
                  data-wizard-pill={pillState}
                  aria-disabled={isLocked || undefined}
                  aria-current={isActive ? 'step' : undefined}
                  title={
                    isLocked
                      ? 'Conclua as etapas anteriores para desbloquear'
                      : undefined
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${isActive
                      ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold ring-2 ring-[#FAFAFA]/30'
                      : isLocked
                        ? 'bg-[#141417] text-zinc-500 border-[#27272A] border-dashed opacity-60 hover:opacity-90 font-medium'
                        : isDone
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40 hover:border-emerald-400 font-medium'
                          : 'bg-[#141417] text-zinc-400 border-[#27272A] hover:border-zinc-500 hover:text-zinc-200 font-medium'
                    }`}
                >
                  {isLocked ? (
                    <Lock className="w-3 h-3 shrink-0" />
                  ) : (
                    isDone && <Check className="w-3 h-3 shrink-0" />
                  )}
                  <span>{sec.label}</span>
                </button>
              );
            })}
            <span aria-hidden="true" className="shrink-0 w-3 sm:hidden" />
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-6 sm:pt-8 space-y-6">
        {/* Editorial Header */}
        <header className="text-center space-y-2 pb-2">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[160px] h-auto mx-auto mb-3 select-none"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium uppercase tracking-widest text-zinc-300">
            <Sparkles className="w-3 h-3 text-[#F4F4F5]" />
            <span>{unit}</span>
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight pt-1">
            Ficha de Cadastro de Talento
          </h1>
          <p className="text-xs sm:text-sm text-zinc-300 max-w-md mx-auto leading-relaxed">
            Preencha suas informações, medidas e envie sua foto de perfil para
            avaliação da agência.
          </p>
          {inviteState.invite && (
            <div className="pt-1 flex flex-col items-center gap-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-400">
                <Lock className="w-3 h-3 shrink-0" />
                <span>
                  Convite exclusivo para {inviteState.invite.recipientName} •
                  Uso único
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                <Clock className="w-3 h-3 shrink-0" />
                <span>
                  Válido até{' '}
                  {formatInviteDateTime(inviteState.invite.expiresAt)}
                </span>
              </span>
            </div>
          )}
        </header>

        {(hasRestoredDraft || lastSavedAt) && (
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-[#F4F4F5] font-medium">
                {hasRestoredDraft
                  ? 'Rascunho restaurado automaticamente'
                  : `Rascunho salvo às ${formatDraftTime(lastSavedAt)}`}
              </span>
              {hasRestoredDraft && lastSavedAt && (
                <span className="text-zinc-400 hidden sm:inline">
                  • salvo às {formatDraftTime(lastSavedAt)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsClearModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Limpar</span>
            </button>
          </div>
        )}

        {submitError && (
          <div className="bg-[#141417] border border-red-500/40 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-red-400 animate-content-fade">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{submitError}</span>
          </div>
        )}

        <form
          ref={wizardCardTopRef}
          noValidate
          onSubmit={(e) => {
            if (currentStep < WIZARD_STEPS.length - 1) {
              e.preventDefault();
              handleNextStep();
              return;
            }
            handleReviewBeforeSubmit(e);
          }}
          className="scroll-mt-32 space-y-5"
        >
          {/* 1. Dados Pessoais */}
          {currentStep === 0 && (
            <section
              id="sec-pessoais"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Dados Pessoais
                </h2>
                <p className={SECTION_HELPER_CLASS}>
                  Identificação básica e idiomas falados
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Nome Artístico <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('stageName'))}
                      value={stageName}
                      onChange={(e) => {
                        const { sanitized, hadInvalidChars } = sanitizeNameValue(
                          e.target.value
                        );
                        setStageName(sanitized);
                        if (hadInvalidChars) triggerNameInvalidHint('stageName');
                      }}
                      onBlur={() => {
                        setStageName((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('stageName');
                      }}
                      placeholder="Como deseja ser chamado(a)"
                      className={
                        getFieldError('stageName')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('stageName') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('stageName')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Nome Completo <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('fullName'))}
                      value={fullName}
                      onChange={(e) => {
                        const { sanitized, hadInvalidChars } = sanitizeNameValue(
                          e.target.value
                        );
                        setFullName(sanitized);
                        if (hadInvalidChars) triggerNameInvalidHint('fullName');
                      }}
                      onBlur={() => {
                        setFullName((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('fullName');
                      }}
                      placeholder="Nome civil completo"
                      className={
                        getFieldError('fullName')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('fullName') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('fullName')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0 w-full overflow-hidden">
                    <label className={LABEL_CLASS}>
                      Data de Nascimento <span className="text-red-400">*</span>
                    </label>
                    <div className="min-w-0 w-full overflow-hidden">
                      <input
                        type="date"
                        max={todayIso}
                        min="1920-01-01"
                        data-field-invalid={Boolean(getFieldError('birthDate'))}
                        value={birthDate}
                        onChange={(e) => {
                          setBirthDate(e.target.value);
                          markFieldTouched('birthDate');
                        }}
                        onBlur={() => markFieldTouched('birthDate')}
                        className={`${getFieldError('birthDate')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                          } block w-full min-w-0 max-w-full box-border appearance-none h-10`}
                      />
                    </div>
                    {getFieldError('birthDate') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('birthDate')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Gênero <span className="text-red-400">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {GENDER_OPTIONS.map((opt) => {
                        const active = gender === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setGender(opt.value)}
                            data-filter-preset={active ? 'active' : 'inactive'}
                            className={`h-10 rounded-lg text-xs border transition-colors cursor-pointer ${active
                                ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                                : 'bg-[#141417] text-zinc-300 border-[#27272A] hover:border-zinc-500 font-medium'
                              }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Etnia <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      data-field-invalid={Boolean(getFieldError('ethnicity'))}
                      value={ethnicity}
                      onChange={(e) => {
                        setEthnicity(e.target.value);
                        markFieldTouched('ethnicity');
                      }}
                      onBlur={() => markFieldTouched('ethnicity')}
                      className={
                        getFieldError('ethnicity')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {ethnicityOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('ethnicity') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('ethnicity')}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Nacionalidade <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        data-field-invalid={Boolean(getFieldError('nationality'))}
                        value={nationality}
                        onChange={(e) => {
                          setNationality(e.target.value);
                          markFieldTouched('nationality');
                        }}
                        onBlur={() => markFieldTouched('nationality')}
                        className={
                          getFieldError('nationality')
                            ? SELECT_ERROR_CLASS
                            : SELECT_CLASS
                        }
                      >
                        {NATIONALITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {getFieldError('nationality') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('nationality')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Cidade de Nascimento{' '}
                      <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('birthCity'))}
                      value={birthCity}
                      onChange={(e) => {
                        const { sanitized, hadInvalidChars } = sanitizeNameValue(
                          e.target.value
                        );
                        setBirthCity(sanitized);
                        if (hadInvalidChars) triggerNameInvalidHint('birthCity');
                      }}
                      onBlur={() => {
                        setBirthCity((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('birthCity');
                      }}
                      placeholder="Ex: São Paulo - SP"
                      className={
                        getFieldError('birthCity')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('birthCity') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('birthCity')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-sm font-medium text-zinc-200">
                      Idiomas &amp; Nível de fluência{' '}
                      <span className="text-red-400">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAddLanguage}
                      disabled={languages.length >= FICHA_LANGUAGE_OPTIONS.length}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-transparent border border-[#27272A] hover:border-zinc-500 hover:bg-[#27272A]/40 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar idioma</span>
                    </button>
                  </div>

                  {languageWarning && (
                    <p className="text-xs text-amber-400">{languageWarning}</p>
                  )}

                  <div className="space-y-2.5">
                    {languages.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 gap-2.5 items-center"
                      >
                        <div className="col-span-6 relative">
                          <select
                            value={item.language}
                            onChange={(e) =>
                              handleUpdateLanguage(
                                item.id,
                                'language',
                                e.target.value
                              )
                            }
                            aria-label="Idioma"
                            className={SELECT_CLASS}
                          >
                            {FICHA_LANGUAGE_OPTIONS.map((opt) => {
                              const selectedElsewhere =
                                opt.value !== item.language &&
                                selectedLanguagesSet.has(opt.value);
                              return (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  disabled={selectedElsewhere}
                                >
                                  {opt.label}
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <div className="col-span-5 relative">
                          <select
                            value={item.level}
                            onChange={(e) =>
                              handleUpdateLanguage(
                                item.id,
                                'level',
                                e.target.value
                              )
                            }
                            aria-label="Nível de fluência"
                            className={SELECT_CLASS}
                          >
                            {LANGUAGE_LEVEL_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <div className="col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveLanguage(item.id)}
                            disabled={languages.length <= 1}
                            aria-label="Remover idioma"
                            className="h-10 w-10 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-red-500/30 hover:text-red-400 text-[#A1A1AA] disabled:opacity-35 disabled:hover:border-[#27272A] disabled:hover:text-[#A1A1AA] disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 2. Residência e Endereço */}
          {currentStep === 1 && (
            <section
              id="sec-endereco"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Residência e Endereço
                  </h2>
                  <p className={SECTION_HELPER_CLASS}>
                    Informe o CEP para preenchimento automático do endereço no
                    Brasil
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Linha 1: CEP + País */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      CEP <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={9}
                        required
                        data-field-invalid={Boolean(
                          cepError || getFieldError('zipCode')
                        )}
                        value={zipCode}
                        onChange={handleCepChange}
                        onBlur={() => {
                          markFieldTouched('zipCode');
                          runCepLookup(zipCode);
                        }}
                        placeholder="00000-000"
                        className={`${cepError || getFieldError('zipCode')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                          } pr-9 tabular-nums`}
                      />
                      {isFetchingCep && (
                        <Loader2 className="w-4 h-4 text-[#A1A1AA] animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      )}
                    </div>
                    {(cepError || getFieldError('zipCode')) && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {cepError || getFieldError('zipCode')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      País <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        required
                        data-field-invalid={Boolean(getFieldError('country'))}
                        value={country}
                        onChange={(e) => {
                          handleCountryChange(e.target.value);
                          markFieldTouched('country');
                        }}
                        onBlur={() => markFieldTouched('country')}
                        className={
                          getFieldError('country')
                            ? SELECT_ERROR_CLASS
                            : SELECT_CLASS
                        }
                      >
                        {COUNTRIES.map((countryName) => (
                          <option key={countryName} value={countryName}>
                            {countryName}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {getFieldError('country') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('country')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Linha 2: Estado + Cidade */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Estado <span className="text-red-400">*</span>
                    </label>
                    {country === 'Brasil' ? (
                      <div className="relative">
                        <select
                          required
                          data-field-invalid={Boolean(getFieldError('stateName'))}
                          value={stateName}
                          onChange={(e) => {
                            setStateName(e.target.value);
                            markFieldTouched('stateName');
                          }}
                          onBlur={() => {
                          setStateName((prev) => normalizeStateUF(prev));
                          markFieldTouched('stateName');
                        }}
                          className={
                            getFieldError('stateName')
                              ? SELECT_ERROR_CLASS
                              : SELECT_CLASS
                          }
                        >
                          <option value="">Selecione o estado</option>
                          {BRAZILIAN_STATES.map((st) => (
                            <option key={st.uf} value={st.name}>
                              {st.name} ({st.uf})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    ) : (
                      <input
                        type="text"
                        required
                        data-field-invalid={Boolean(getFieldError('stateName'))}
                        value={stateName}
                        onChange={(e) => setStateName(stripEmojis(e.target.value))}
                        onBlur={() => {
                          setStateName((prev) => normalizeStateUF(prev));
                          markFieldTouched('stateName');
                        }}
                        placeholder="Estado / Província / Região"
                        className={
                          getFieldError('stateName')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                        }
                      />
                    )}
                    {getFieldError('stateName') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('stateName')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Cidade <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('city'))}
                      value={city}
                      onChange={(e) => setCity(stripEmojis(e.target.value))}
                      onBlur={() => {
                        setCity((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('city');
                      }}
                      placeholder="Ex: São Paulo"
                      className={
                        getFieldError('city') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      }
                    />
                    {getFieldError('city') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('city')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Linha 3: Rua / Logradouro + Número */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-9">
                    <label className={LABEL_CLASS}>
                      Rua / Logradouro <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('street'))}
                      value={street}
                      onChange={(e) => setStreet(stripEmojis(e.target.value))}
                      onBlur={() => {
                        setStreet((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('street');
                      }}
                      placeholder="Rua, Avenida, Praça..."
                      className={
                        getFieldError('street') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      }
                    />
                    {getFieldError('street') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('street')}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <label className={LABEL_CLASS}>
                      Número <span className="text-red-400">*</span>
                    </label>
                    <input
                      ref={streetNumberRef}
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('streetNumber'))}
                      value={streetNumber}
                      onChange={(e) =>
                        setStreetNumber(stripEmojis(e.target.value))
                      }
                      onBlur={() => markFieldTouched('streetNumber')}
                      placeholder="Ex: 120"
                      className={
                        getFieldError('streetNumber')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('streetNumber') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('streetNumber')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Linha 4: Bairro + Complemento */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Bairro <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('neighborhood'))}
                      value={neighborhood}
                      onChange={(e) =>
                        setNeighborhood(stripEmojis(e.target.value))
                      }
                      onBlur={() => {
                        setNeighborhood((prev) => toBrazilianTitleCase(prev));
                        markFieldTouched('neighborhood');
                      }}
                      placeholder="Ex: Jardins"
                      className={
                        getFieldError('neighborhood')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('neighborhood') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('neighborhood')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Complemento / Referência{' '}
                      <span className="text-zinc-400 font-normal">(opcional)</span>
                    </label>
                    <input
                      type="text"
                      value={complement}
                      onChange={(e) => setComplement(stripEmojis(e.target.value))}
                      onBlur={() =>
                        setComplement((prev) => toBrazilianTitleCase(prev))
                      }
                      placeholder="Apto, bloco, ponto de referência..."
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 3. Contato & Redes */}
          {currentStep === 2 && (
            <section
              id="sec-contato"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Contato &amp; Redes Sociais
                </h2>
                <p className={SECTION_HELPER_CLASS}>
                  Canais para retorno de castings e trabalhos
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      E-mail <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      readOnly={Boolean(lockedExpectedEmail)}
                      data-locked-input={lockedExpectedEmail ? 'true' : undefined}
                      data-field-invalid={Boolean(getFieldError('email'))}
                      value={email}
                      onChange={(e) => {
                        if (lockedExpectedEmail) return;
                        setEmail(
                          stripEmojis(e.target.value).replace(/\s+/g, '')
                        );
                      }}
                      onBlur={() => markFieldTouched('email')}
                      placeholder="seuemail@exemplo.com"
                      className={`${
                        getFieldError('email') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      } ${
                        lockedExpectedEmail
                          ? 'opacity-75 cursor-not-allowed bg-[#141417]'
                          : ''
                      }`}
                    />
                    {lockedExpectedEmail && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mt-1.5">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>E-mail vinculado ao convite</span>
                      </p>
                    )}
                    {getFieldError('email') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('email')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Telefone / WhatsApp <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      required
                      data-field-invalid={Boolean(getFieldError('phone'))}
                      value={phone}
                      onChange={(e) => setPhone(formatPhoneBR(e.target.value))}
                      onBlur={() => markFieldTouched('phone')}
                      placeholder="(11) 99999-9999"
                      className={
                        getFieldError('phone') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      }
                    />
                    {getFieldError('phone') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('phone')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Instagram <span className="text-red-400">*</span>
                    </label>
                    <div
                      className={`flex items-center bg-[#09090B] border rounded-lg overflow-hidden transition-colors ${getFieldError('instagram')
                          ? 'border-red-500 focus-within:border-red-500'
                          : 'border-[#27272A] focus-within:border-zinc-400'
                        }`}
                    >
                      <span className="px-3 py-2.5 bg-[#141417] border-r border-[#27272A] text-sm font-semibold text-zinc-300 select-none shrink-0">
                        @
                      </span>
                      <input
                        type="text"
                        required
                        data-field-invalid={Boolean(getFieldError('instagram'))}
                        value={instagram}
                        onChange={(e) =>
                          setInstagram(sanitizeSocialHandle(e.target.value))
                        }
                        onBlur={() => markFieldTouched('instagram')}
                        placeholder="usuario"
                        className="w-full min-w-0 px-3 py-2.5 bg-transparent text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-400 outline-none"
                      />
                    </div>
                    {getFieldError('instagram') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('instagram')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>TikTok (opcional)</label>
                    <div className="flex items-center bg-[#09090B] border border-[#27272A] focus-within:border-zinc-400 rounded-lg overflow-hidden transition-colors">
                      <span className="px-3 py-2.5 bg-[#141417] border-r border-[#27272A] text-sm font-semibold text-zinc-300 select-none shrink-0">
                        @
                      </span>
                      <input
                        type="text"
                        value={tiktok}
                        onChange={(e) =>
                          setTiktok(sanitizeSocialHandle(e.target.value))
                        }
                        placeholder="usuario"
                        className="w-full min-w-0 px-3 py-2.5 bg-transparent text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-400 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Portfólio / Links (opcional)
                  </label>
                  <input
                    type="text"
                    data-field-invalid={Boolean(getFieldError('portfolioLink'))}
                    value={portfolioLink}
                    onChange={(e) =>
                      setPortfolioLink(stripEmojis(e.target.value))
                    }
                    onBlur={() => {
                      setPortfolioLink((prev) => normalizePortfolioLink(prev));
                      markFieldTouched('portfolioLink');
                    }}
                    placeholder="https://models.com/... ou instagram.com/perfil"
                    className={
                      getFieldError('portfolioLink')
                        ? INPUT_ERROR_CLASS
                        : INPUT_CLASS
                    }
                  />
                  {getFieldError('portfolioLink') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('portfolioLink')}
                    </p>
                  )}
                </div>
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 4. Contatos de Emergência */}
          {currentStep === 3 && (
            <section
              id="sec-emergencia"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                  <div>
                    <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                      Contatos de Emergência{' '}
                      <span className="text-red-400">*</span>
                    </h2>
                    <p className={SECTION_HELPER_CLASS}>
                      Informe ao menos 1 contato (máximo de{' '}
                      {MAX_EMERGENCY_CONTACTS}) caso a agência precise falar com
                      urgência
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddEmergencyContact}
                  disabled={emergencyContacts.length >= MAX_EMERGENCY_CONTACTS}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar contato</span>
                </button>
              </div>

              {emergencyWarning && (
                <p className="text-xs text-amber-400">{emergencyWarning}</p>
              )}

              {touched.emergencyGlobal && validationErrors.emergencyGlobal && (
                <p className="text-xs text-red-400">
                  {validationErrors.emergencyGlobal}
                </p>
              )}

              <div className="space-y-3">
                {emergencyContacts.map((contact, idx) => {
                  const relKey = `emergency_${contact.id}_relation`;
                  const nameKey = `emergency_${contact.id}_name`;
                  const phoneKey = `emergency_${contact.id}_phone`;
                  const relErr = getFieldError(relKey);
                  const nameErr = getFieldError(nameKey);
                  const phoneConflict = emergencyPhoneConflicts[contact.id] || '';
                  const phoneErr = phoneConflict || getFieldError(phoneKey);

                  return (
                    <div
                      key={contact.id}
                      className="bg-[#09090B] border border-[#27272A] rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                          Contato #{idx + 1}
                        </span>
                        {emergencyContacts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveEmergencyContact(contact.id)
                            }
                            className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remover</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                          <label className={LABEL_CLASS}>
                            Relação{' '}
                            {idx === 0 && <span className="text-red-400">*</span>}
                          </label>
                          <div className="relative">
                            <select
                              data-field-invalid={Boolean(relErr)}
                              value={contact.relation}
                              onChange={(e) =>
                                handleUpdateEmergencyContact(
                                  contact.id,
                                  'relation',
                                  e.target.value
                                )
                              }
                              onBlur={() => markFieldTouched(relKey)}
                              className={`${SELECT_CLASS} ${relErr ? 'border-red-500 focus:border-red-500' : ''
                                }`}
                            >
                              <option value="">Selecione</option>
                              {CONTACT_RELATION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-[#A1A1AA] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                          </div>
                          {relErr && (
                            <p className="text-xs text-red-400 mt-1.5">{relErr}</p>
                          )}
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>
                            Nome{' '}
                            {idx === 0 && <span className="text-red-400">*</span>}
                          </label>
                          <input
                            type="text"
                            data-field-invalid={Boolean(nameErr)}
                            value={contact.name}
                            onChange={(e) =>
                              handleUpdateEmergencyContact(
                                contact.id,
                                'name',
                                e.target.value
                              )
                            }
                            onBlur={() => {
                              handleUpdateEmergencyContact(
                                contact.id,
                                'name',
                                toBrazilianTitleCase(contact.name)
                              );
                              markFieldTouched(nameKey);
                            }}
                            placeholder="Nome completo do contato"
                            className={nameErr ? INPUT_ERROR_CLASS : INPUT_CLASS}
                          />
                          {nameErr && (
                            <p className="text-xs text-red-400 mt-1.5">
                              {nameErr}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className={LABEL_CLASS}>
                            Telefone{' '}
                            {idx === 0 && <span className="text-red-400">*</span>}
                          </label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={15}
                            data-field-invalid={Boolean(phoneErr)}
                            value={contact.phone}
                            onChange={(e) =>
                              handleUpdateEmergencyContact(
                                contact.id,
                                'phone',
                                e.target.value
                              )
                            }
                            onBlur={() => markFieldTouched(phoneKey)}
                            placeholder="(11) 99999-9999"
                            className={phoneErr ? INPUT_ERROR_CLASS : INPUT_CLASS}
                          />
                          {phoneErr && (
                            <p
                              className="text-xs text-red-400 mt-1.5"
                              role={phoneConflict ? 'alert' : undefined}
                            >
                              {phoneErr}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 5. Medidas & Características */}
          {currentStep === 4 && (
            <section
              id="sec-medidas"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Medidas &amp; Características
                </h2>
                <p className={SECTION_HELPER_CLASS}>
                  Medidas atualizadas e observações corporais
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>
                    Altura <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Altura"
                    options={HEIGHT_OPTIONS}
                    value={height}
                    invalid={Boolean(getFieldError('height'))}
                    onChange={(val) => {
                      setHeight(val);
                      markFieldTouched('height');
                    }}
                    onBlur={() => markFieldTouched('height')}
                  />
                  {getFieldError('height') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('height')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Peso <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Peso"
                    options={WEIGHT_OPTIONS}
                    value={weight}
                    invalid={Boolean(getFieldError('weight'))}
                    onChange={(val) => {
                      setWeight(val);
                      markFieldTouched('weight');
                    }}
                    onBlur={() => markFieldTouched('weight')}
                  />
                  {getFieldError('weight') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('weight')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Busto / Tórax <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Busto / Tórax"
                    options={BUST_WAIST_HIPS_OPTIONS}
                    value={bust}
                    invalid={Boolean(getFieldError('bust'))}
                    onChange={(val) => {
                      setBust(val);
                      markFieldTouched('bust');
                    }}
                    onBlur={() => markFieldTouched('bust')}
                  />
                  {getFieldError('bust') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('bust')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Cintura <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Cintura"
                    options={BUST_WAIST_HIPS_OPTIONS}
                    value={waist}
                    invalid={Boolean(getFieldError('waist'))}
                    onChange={(val) => {
                      setWaist(val);
                      markFieldTouched('waist');
                    }}
                    onBlur={() => markFieldTouched('waist')}
                  />
                  {getFieldError('waist') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('waist')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Quadril <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Quadril"
                    options={BUST_WAIST_HIPS_OPTIONS}
                    value={hips}
                    invalid={Boolean(getFieldError('hips'))}
                    onChange={(val) => {
                      setHips(val);
                      markFieldTouched('hips');
                    }}
                    onBlur={() => markFieldTouched('hips')}
                  />
                  {getFieldError('hips') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('hips')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Sapato <span className="text-red-400">*</span>
                  </label>
                  <NumericCombobox
                    ariaLabel="Sapato"
                    options={SHOES_OPTIONS}
                    value={shoes}
                    invalid={Boolean(getFieldError('shoes'))}
                    onChange={(val) => {
                      setShoes(val);
                      markFieldTouched('shoes');
                    }}
                    onBlur={() => markFieldTouched('shoes')}
                  />
                  {getFieldError('shoes') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('shoes')}
                    </p>
                  )}
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <div className="min-h-[28px] flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-sm font-medium text-zinc-200 whitespace-nowrap">
                      Manequim <span className="text-red-400">*</span>
                    </label>
                    <div className="inline-flex shrink-0 rounded-md bg-[#09090B] border border-[#27272A] p-0.5 gap-0.5">
                      {[
                        { value: 'letters', label: 'Letras' },
                        { value: 'numbers', label: 'Números' },
                      ].map((opt) => {
                        const active = mannequinMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleChangeMannequinMode(opt.value)}
                            data-filter-preset={active ? 'active' : 'inactive'}
                            className={`px-1.5 py-0.5 rounded-[5px] text-[10px] leading-tight whitespace-nowrap transition-colors cursor-pointer ${active
                                ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                                : 'bg-[#141417] text-zinc-300 font-medium hover:text-[#F4F4F5]'
                              }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {mannequinMode === 'numbers' ? (
                    <NumericCombobox
                      ariaLabel="Manequim"
                      options={MANNEQUIN_NUMBER_OPTIONS}
                      value={mannequin}
                      invalid={Boolean(getFieldError('mannequin'))}
                      onChange={(val) => {
                        const cleanVal = String(val || '').trim();
                        if (cleanVal) {
                          mannequinByModeRef.current.numbers = cleanVal;
                        }
                        setMannequin(val);
                        markFieldTouched('mannequin');
                      }}
                      onBlur={() => markFieldTouched('mannequin')}
                    />
                  ) : (
                    <div className="relative">
                      <select
                        required
                        data-field-invalid={Boolean(getFieldError('mannequin'))}
                        value={mannequin}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          const cleanVal = String(nextVal || '').trim();
                          if (cleanVal) {
                            mannequinByModeRef.current.letters = cleanVal;
                          }
                          setMannequin(nextVal);
                          markFieldTouched('mannequin');
                        }}
                        onBlur={() => markFieldTouched('mannequin')}
                        className={
                          getFieldError('mannequin')
                            ? SELECT_ERROR_CLASS
                            : SELECT_CLASS
                        }
                      >
                        <option value="">Selecione</option>
                        {MANNEQUIN_LETTER_OPTIONS.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  )}
                  {getFieldError('mannequin') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('mannequin')}
                    </p>
                  )}
                </div>

                <div>
                  <div className="min-h-[28px] flex items-center mb-1.5">
                    <label className="text-sm font-medium text-zinc-200 whitespace-nowrap">
                      Camisa <span className="text-red-400">*</span>
                    </label>
                  </div>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('shirt'))}
                      value={shirt}
                      onChange={(e) => {
                        setShirt(e.target.value);
                        markFieldTouched('shirt');
                      }}
                      onBlur={() => markFieldTouched('shirt')}
                      className={
                        getFieldError('shirt') ? SELECT_ERROR_CLASS : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {SHIRT_SIZE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('shirt') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('shirt')}
                    </p>
                  )}
                </div>

                <div>
                  <div className="min-h-[28px] flex items-center mb-1.5">
                    <label className="text-sm font-medium text-zinc-200 whitespace-nowrap">
                      Olhos <span className="text-red-400">*</span>
                    </label>
                  </div>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('eyes'))}
                      value={eyes}
                      onChange={(e) => {
                        setEyes(e.target.value);
                        markFieldTouched('eyes');
                      }}
                      onBlur={() => markFieldTouched('eyes')}
                      className={
                        getFieldError('eyes') ? SELECT_ERROR_CLASS : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {eyesOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('eyes') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('eyes')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Cabelo <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('hairColor'))}
                      value={hairColor}
                      onChange={(e) => {
                        setHairColor(e.target.value);
                        markFieldTouched('hairColor');
                      }}
                      onBlur={() => markFieldTouched('hairColor')}
                      className={
                        getFieldError('hairColor')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {hairColorOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('hairColor') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('hairColor')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Tamanho do Cabelo <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('hairLength'))}
                      value={hairLength}
                      onChange={(e) => {
                        setHairLength(e.target.value);
                        markFieldTouched('hairLength');
                      }}
                      onBlur={() => markFieldTouched('hairLength')}
                      className={
                        getFieldError('hairLength')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {hairLengthOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('hairLength') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('hairLength')}
                    </p>
                  )}
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className={LABEL_CLASS}>
                    Tipo de Cabelo <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('hairType'))}
                      value={hairType}
                      onChange={(e) => {
                        setHairType(e.target.value);
                        markFieldTouched('hairType');
                      }}
                      onBlur={() => markFieldTouched('hairType')}
                      className={
                        getFieldError('hairType')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {hairTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('hairType') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('hairType')}
                    </p>
                  )}
                </div>
              </div>

              {/* Detalhes de corpo (padronizado: Tom da Pele + 6 linhas Sim/Não + Notas) */}
              <div className="space-y-3 pt-3 border-t border-[#27272A]">
                <p className="text-sm font-medium text-zinc-200">
                  Detalhes de corpo
                </p>

                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-12 sm:col-span-4 text-sm font-medium text-zinc-200">
                    Tom da Pele <span className="text-red-400">*</span>
                  </label>
                  <div className="col-span-12 sm:col-span-8">
                    <div className="relative">
                      <select
                        required
                        data-field-invalid={Boolean(getFieldError('skinTone'))}
                        value={skinTone}
                        onChange={(e) => {
                          setSkinTone(e.target.value);
                          markFieldTouched('skinTone');
                        }}
                        onBlur={() => markFieldTouched('skinTone')}
                        className={
                          getFieldError('skinTone')
                            ? SELECT_ERROR_CLASS
                            : SELECT_CLASS
                        }
                      >
                        <option value="">Selecione</option>
                        {skinToneOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    {getFieldError('skinTone') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('skinTone')}
                      </p>
                    )}
                  </div>
                </div>

                {BODY_DETAIL_ROWS.map((row) => {
                  const flagValue = bodyDetails[row.flagField] || 'no';
                  const notesValue = bodyDetails[row.notesField] || '';
                  const rowErrKey = `bodyDetail_${row.key}`;
                  const rowErr = getFieldError(rowErrKey);

                  return (
                    <div key={row.key} className="space-y-1">
                      <div className="grid grid-cols-12 items-center gap-2">
                        <label className="col-span-12 sm:col-span-4 text-sm font-medium text-zinc-200">
                          {row.label} <span className="text-red-400">*</span>
                        </label>
                        <div className="col-span-12 sm:col-span-8 flex items-center gap-3">
                          <div className="w-[110px] flex items-center gap-3 shrink-0">
                            {[
                              { value: 'yes', label: 'Sim' },
                              { value: 'no', label: 'Não' },
                            ].map((opt) => (
                              <label
                                key={opt.value}
                                className="inline-flex items-center gap-1.5 text-sm text-[#F4F4F5] cursor-pointer"
                              >
                                <input
                                  type="radio"
                                  name={`ficha_${row.flagField}`}
                                  value={opt.value}
                                  checked={flagValue === opt.value}
                                  onChange={(e) => {
                                    const nextFlag = e.target.value;
                                    setBodyDetails((prev) => ({
                                      ...prev,
                                      [row.flagField]: nextFlag,
                                      ...(nextFlag !== 'yes'
                                        ? { [row.notesField]: '' }
                                        : {}),
                                      ...(row.legacyField
                                        ? {
                                          [row.legacyField]:
                                            nextFlag === 'yes'
                                              ? String(
                                                prev[row.notesField] || ''
                                              ).trim() || 'Sim'
                                              : '',
                                        }
                                        : {}),
                                    }));
                                  }}
                                  className="accent-[#FAFAFA] cursor-pointer"
                                />
                                <span>{opt.label}</span>
                              </label>
                            ))}
                          </div>
                          <input
                            type="text"
                            disabled={flagValue !== 'yes'}
                            data-locked-input={
                              flagValue !== 'yes' ? 'true' : undefined
                            }
                            data-field-invalid={Boolean(rowErr)}
                            value={flagValue === 'yes' ? notesValue : ''}
                            onChange={(e) => {
                              const nextNotes = stripEmojis(e.target.value);
                              setBodyDetails((prev) => ({
                                ...prev,
                                [row.notesField]: nextNotes,
                                ...(row.legacyField
                                  ? {
                                    [row.legacyField]:
                                      prev[row.flagField] === 'yes'
                                        ? nextNotes.trim() || 'Sim'
                                        : '',
                                  }
                                  : {}),
                              }));
                            }}
                            onBlur={() => markFieldTouched(rowErrKey)}
                            placeholder={
                              flagValue === 'yes'
                                ? `${row.placeholder} (obrigatório)`
                                : "Marque 'Sim' para preencher"
                            }
                            className={`flex-1 min-w-0 px-2.5 py-2 text-base sm:text-sm border rounded-lg outline-none transition-all ${flagValue !== 'yes'
                                ? 'bg-zinc-900/40 text-zinc-500 placeholder:text-zinc-500 border-[#27272A] opacity-40 cursor-not-allowed'
                                : rowErr
                                  ? 'bg-[#09090B] text-[#F4F4F5] placeholder:text-zinc-400 border-red-500 focus:border-red-500'
                                  : 'bg-[#09090B] text-[#F4F4F5] placeholder:text-zinc-400 border-[#27272A] focus:border-zinc-400'
                              }`}
                          />
                        </div>
                      </div>
                      {rowErr && (
                        <p className="text-xs text-red-400 sm:pl-[33.333333%]">
                          {rowErr}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Restrições Fotográficas */}
              <div className="space-y-3 pt-2 border-t border-[#27272A]">
                <p className="text-sm font-medium text-zinc-200">
                  Restrições para sessão fotográfica{' '}
                  <span className="text-red-400">*</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between gap-3 bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
                    <span className="text-sm text-[#F4F4F5]">
                      Topless <span className="text-red-400">*</span>
                    </span>
                    <div className="inline-flex gap-1.5">
                      {[
                        { value: 'no', label: 'Não' },
                        { value: 'yes', label: 'Sim' },
                      ].map((opt) => {
                        const active = toplessRestriction === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setToplessRestriction(opt.value)}
                            data-filter-preset={active ? 'active' : 'inactive'}
                            className={`px-3 py-1 rounded-md text-xs border transition-colors cursor-pointer ${active
                                ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                                : 'bg-[#141417] text-zinc-300 border-[#27272A] hover:border-zinc-500 font-medium'
                              }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
                    <span className="text-sm text-[#F4F4F5]">
                      Nudez total <span className="text-red-400">*</span>
                    </span>
                    <div className="inline-flex gap-1.5">
                      {[
                        { value: 'no', label: 'Não' },
                        { value: 'yes', label: 'Sim' },
                      ].map((opt) => {
                        const active = fullNudityRestriction === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFullNudityRestriction(opt.value)}
                            data-filter-preset={active ? 'active' : 'inactive'}
                            className={`px-3 py-1 rounded-md text-xs border transition-colors cursor-pointer ${active
                                ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                                : 'bg-[#141417] text-zinc-300 border-[#27272A] hover:border-zinc-500 font-medium'
                              }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 6. Informações Administrativas */}
          {currentStep === 5 && (
            <section
              id="sec-admin"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex items-start gap-2.5">
                <FileSpreadsheet className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Informações Administrativas
                  </h2>
                  <p className={SECTION_HELPER_CLASS}>
                    Dados pessoais e fiscais utilizados em contratos, pagamentos e
                    obrigações legais.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>
                    Estado Civil <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('maritalStatus'))}
                      value={maritalStatus}
                      onChange={(e) => {
                        setMaritalStatus(e.target.value);
                        markFieldTouched('maritalStatus');
                      }}
                      onBlur={() => markFieldTouched('maritalStatus')}
                      className={
                        getFieldError('maritalStatus')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {MARITAL_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('maritalStatus') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('maritalStatus')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Filhos — Possui filhos?{' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      data-field-invalid={Boolean(getFieldError('children'))}
                      value={children}
                      onChange={(e) => {
                        setChildren(e.target.value);
                        markFieldTouched('children');
                      }}
                      onBlur={() => markFieldTouched('children')}
                      className={
                        getFieldError('children')
                          ? SELECT_ERROR_CLASS
                          : SELECT_CLASS
                      }
                    >
                      <option value="">Selecione</option>
                      {CHILDREN_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {getFieldError('children') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('children')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    RG <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    maxLength={13}
                    required
                    data-field-invalid={Boolean(getFieldError('rg'))}
                    value={rg}
                    onChange={(e) => setRg(formatRgMask(e.target.value))}
                    onBlur={() => markFieldTouched('rg')}
                    placeholder="00.000.000-0"
                    className={`${getFieldError('rg') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      } tabular-nums`}
                  />
                  {getFieldError('rg') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('rg')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    CPF <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    required
                    data-field-invalid={Boolean(getFieldError('cpf'))}
                    value={cpf}
                    onChange={(e) => setCpf(formatCpfMask(e.target.value))}
                    onBlur={() => markFieldTouched('cpf')}
                    placeholder="000.000.000-00"
                    className={`${getFieldError('cpf') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      } tabular-nums`}
                  />
                  {getFieldError('cpf') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('cpf')}
                    </p>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Fatura Como Empresa{' '}
                    <span className="text-zinc-400 font-normal">(opcional)</span>
                  </label>
                  <div className="relative">
                    <select
                      value={invoicesAsCompany}
                      onChange={(e) =>
                        handleChangeInvoicesAsCompany(e.target.value)
                      }
                      className={SELECT_CLASS}
                    >
                      <option value="no">Não (Pessoa Física)</option>
                      <option value="yes">Sim (Possui CNPJ)</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <p className="text-xs text-zinc-300 mt-1">
                    Emite nota fiscal como pessoa jurídica?
                  </p>
                </div>

                {invoicesAsCompany === 'yes' && (
                  <>
                    <div>
                      <label className={LABEL_CLASS}>
                        CNPJ <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={18}
                        required
                        data-field-invalid={Boolean(getFieldError('companyCnpj'))}
                        value={companyCnpj}
                        onChange={(e) =>
                          setCompanyCnpj(formatCnpjMask(e.target.value))
                        }
                        onBlur={() => markFieldTouched('companyCnpj')}
                        placeholder="00.000.000/0000-00"
                        className={`${
                          getFieldError('companyCnpj')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                        } tabular-nums`}
                      />
                      {getFieldError('companyCnpj') && (
                        <p className="text-xs text-red-400 mt-1.5">
                          {getFieldError('companyCnpj')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>
                        Inscrição Municipal{' '}
                        <span className="text-zinc-400 font-normal">
                          (opcional)
                        </span>
                      </label>
                      <input
                        type="text"
                        value={municipalRegistration}
                        onChange={(e) =>
                          setMunicipalRegistration(stripEmojis(e.target.value))
                        }
                        placeholder="Número da inscrição municipal (se houver)"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </>
                )}
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 7. Dados para Recebimento (PIX & Dados Bancários) */}
          {currentStep === 6 && (
            <section
              id="sec-pagamento"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex items-start gap-2.5">
                <CreditCard className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Dados para Recebimento (PIX &amp; Dados Bancários)
                  </h2>
                  <p className={SECTION_HELPER_CLASS}>
                    Preencha sua chave PIX e sua conta bancária para repasses de
                    cachês e trabalhos.
                  </p>
                </div>
              </div>

              {/* Subseção: Chave PIX */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
                    Chave PIX
                  </h3>
                  <span className="text-[11px] text-zinc-300">Obrigatório</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Tipo de Chave <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        required
                        data-field-invalid={Boolean(getFieldError('keyType'))}
                        value={paymentInfo.keyType}
                        onChange={(e) =>
                          updatePaymentField('keyType', e.target.value)
                        }
                        onBlur={() => markFieldTouched('keyType')}
                        className={SELECT_CLASS}
                      >
                        {PIX_KEY_TYPE_OPTIONS.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Chave PIX <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('pixKey'))}
                      value={paymentInfo.pixKey}
                      onChange={(e) =>
                        updatePaymentField('pixKey', e.target.value)
                      }
                      onBlur={() => markFieldTouched('pixKey')}
                      {...getPixKeyInputProps(paymentInfo.keyType)}
                      className={
                        getFieldError('pixKey') ? INPUT_ERROR_CLASS : INPUT_CLASS
                      }
                    />
                    {getFieldError('pixKey') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('pixKey')}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Nome do Recebedor (Titular do PIX){' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    data-field-invalid={Boolean(getFieldError('pixHolderName'))}
                    value={paymentInfo.pixHolderName}
                    onChange={(e) =>
                      updatePaymentField('pixHolderName', e.target.value)
                    }
                    onBlur={() => {
                      updatePaymentField(
                        'pixHolderName',
                        toBrazilianTitleCase(paymentInfo.pixHolderName)
                      );
                      markFieldTouched('pixHolderName');
                    }}
                    placeholder="Nome completo do titular que receberá o PIX"
                    className={
                      getFieldError('pixHolderName')
                        ? INPUT_ERROR_CLASS
                        : INPUT_CLASS
                    }
                  />
                  {getFieldError('pixHolderName') && (
                    <p className="text-xs text-red-400 mt-1.5">
                      {getFieldError('pixHolderName')}
                    </p>
                  )}
                </div>
              </div>

              {/* Subseção: Dados Bancários */}
              <div className="border-t border-[#27272A] pt-5 mt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
                    Dados Bancários
                  </h3>
                  <span className="text-[11px] text-zinc-300">Obrigatório</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>
                      Banco <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('bankName'))}
                      value={paymentInfo.bankName}
                      onChange={(e) =>
                        updatePaymentField('bankName', e.target.value)
                      }
                      onBlur={() => markFieldTouched('bankName')}
                      placeholder="Ex: Nubank, Itaú, Bradesco..."
                      className={
                        getFieldError('bankName')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('bankName') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('bankName')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Tipo de Conta <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <select
                        required
                        data-field-invalid={Boolean(getFieldError('accountType'))}
                        value={paymentInfo.accountType}
                        onChange={(e) =>
                          updatePaymentField('accountType', e.target.value)
                        }
                        onBlur={() => markFieldTouched('accountType')}
                        className={SELECT_CLASS}
                      >
                        {BANK_ACCOUNT_TYPE_OPTIONS.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#A1A1AA] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Agência <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      data-field-invalid={Boolean(getFieldError('agency'))}
                      value={paymentInfo.agency}
                      onChange={(e) =>
                        updatePaymentField(
                          'agency',
                          formatBankAgencyMask(e.target.value)
                        )
                      }
                      onBlur={() => markFieldTouched('agency')}
                      placeholder="Ex: 0001"
                      className={`${getFieldError('agency') ? INPUT_ERROR_CLASS : INPUT_CLASS
                        } tabular-nums`}
                    />
                    {getFieldError('agency') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('agency')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Conta (com dígito) <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      required
                      data-field-invalid={Boolean(
                        getFieldError('accountNumber')
                      )}
                      value={paymentInfo.accountNumber}
                      onChange={(e) =>
                        updatePaymentField(
                          'accountNumber',
                          formatBankAccountMask(e.target.value)
                        )
                      }
                      onBlur={() => markFieldTouched('accountNumber')}
                      placeholder="Ex: 123456-7"
                      className={`${getFieldError('accountNumber')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                        } tabular-nums`}
                    />
                    {getFieldError('accountNumber') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('accountNumber')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      Nome do Titular <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      data-field-invalid={Boolean(getFieldError('holderName'))}
                      value={paymentInfo.holderName}
                      onChange={(e) =>
                        updatePaymentField('holderName', e.target.value)
                      }
                      onBlur={() => {
                        updatePaymentField(
                          'holderName',
                          toBrazilianTitleCase(paymentInfo.holderName)
                        );
                        markFieldTouched('holderName');
                      }}
                      placeholder="Nome completo do titular da conta"
                      className={
                        getFieldError('holderName')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                      }
                    />
                    {getFieldError('holderName') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('holderName')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>
                      CPF / CNPJ do Titular{' '}
                      <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={18}
                      required
                      data-field-invalid={Boolean(
                        getFieldError('holderDocument')
                      )}
                      value={paymentInfo.holderDocument}
                      onChange={(e) =>
                        updatePaymentField(
                          'holderDocument',
                          formatCpfCnpjMask(e.target.value)
                        )
                      }
                      onBlur={() => markFieldTouched('holderDocument')}
                      placeholder="000.000.000-00 ou CNPJ"
                      className={`${getFieldError('holderDocument')
                          ? INPUT_ERROR_CLASS
                          : INPUT_CLASS
                        } tabular-nums`}
                    />
                    {getFieldError('holderDocument') && (
                      <p className="text-xs text-red-400 mt-1.5">
                        {getFieldError('holderDocument')}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 8. DRT (Condicional) */}
          {currentStep === 7 && (
            <section
              id="sec-drt"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex items-start gap-2.5">
                <BadgeCheck className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    DRT
                  </h2>
                  <p className={SECTION_HELPER_CLASS}>
                    Registros profissionais do talento (SATED / DRT), se possuir.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3">
                <span className="text-sm font-medium text-zinc-200">
                  Possui DRT? <span className="text-red-400">*</span>
                </span>
                <div className="inline-flex gap-2">
                  {[
                    { value: 'no', label: 'Não' },
                    { value: 'yes', label: 'Sim' },
                  ].map((opt) => {
                    const active = hasDrt === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleChangeHasDrt(opt.value)}
                        data-filter-preset={active ? 'active' : 'inactive'}
                        className={`px-3.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${active
                            ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                            : 'bg-[#141417] text-zinc-300 border-[#27272A] hover:border-zinc-500 font-medium'
                          }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasDrt === 'yes' && (
                <div className="space-y-2 animate-content-fade">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className={LABEL_CLASS}>Ator</label>
                      <input
                        type="text"
                        data-field-invalid={Boolean(getFieldError('drtNumbers'))}
                        value={drtActor}
                        onChange={(e) => setDrtActor(stripEmojis(e.target.value))}
                        onBlur={() => markFieldTouched('drtNumbers')}
                        placeholder="Nº Registro DRT de ator"
                        className={
                          getFieldError('drtNumbers')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                        }
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Modelo</label>
                      <input
                        type="text"
                        data-field-invalid={Boolean(getFieldError('drtNumbers'))}
                        value={drtModel}
                        onChange={(e) => setDrtModel(stripEmojis(e.target.value))}
                        onBlur={() => markFieldTouched('drtNumbers')}
                        placeholder="Nº Registro SATED / DRT de modelo"
                        className={
                          getFieldError('drtNumbers')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                        }
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Apresentador</label>
                      <input
                        type="text"
                        data-field-invalid={Boolean(getFieldError('drtNumbers'))}
                        value={drtPresenter}
                        onChange={(e) =>
                          setDrtPresenter(stripEmojis(e.target.value))
                        }
                        onBlur={() => markFieldTouched('drtNumbers')}
                        placeholder="Nº Registro DRT de apresentador"
                        className={
                          getFieldError('drtNumbers')
                            ? INPUT_ERROR_CLASS
                            : INPUT_CLASS
                        }
                      />
                    </div>
                  </div>
                  {getFieldError('drtNumbers') && (
                    <p className="text-xs text-red-400">
                      {getFieldError('drtNumbers')}
                    </p>
                  )}
                </div>
              )}
              {renderStepFooter()}
            </section>
          )}

          {/* 9. Foto de Perfil (Obrigatória) */}
          {currentStep === 8 && (
            <section
              id="sec-foto"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Foto de Perfil <span className="text-red-400">*</span>
                </h2>
                <p className={SECTION_HELPER_CLASS}>
                  Prefira uma foto nítida, bem iluminada e natural do seu rosto
                </p>
              </div>

              <div
                className="space-y-2.5"
                data-field-invalid={Boolean(getFieldError('profilePhoto'))}
              >
                <label className={LABEL_CLASS}>
                  Foto de Perfil Principal <span className="text-red-400">*</span>
                </label>
                  <input
                    ref={profileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,image/*"
                    onChange={handleSelectProfilePhoto}
                    className="hidden"
                  />

                {profilePhotoPreview ? (
                  <div className="flex items-center gap-4 bg-[#09090B] border border-[#27272A] rounded-xl p-3">
                    <div className="w-20 aspect-[3/4] rounded-lg overflow-hidden border border-[#27272A] shrink-0">
                      <img
                        src={profilePhotoPreview}
                        alt="Prévia da foto de perfil"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-xs font-medium text-[#F4F4F5] truncate">
                        {profilePhotoFile?.name || 'Foto selecionada'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleOpenProfileEditor}
                          className="h-9 px-3 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Crop className="w-4 h-4 shrink-0" />
                          <span>Ajustar foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => profileInputRef.current?.click()}
                          className="h-9 px-3 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Camera className="w-4 h-4 shrink-0 text-[#A1A1AA]" />
                          <span>Trocar foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearProfilePhoto}
                          className="h-9 px-3 rounded-lg bg-transparent border border-[#27272A] hover:border-red-500/30 hover:text-red-400 text-xs font-medium text-zinc-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4 shrink-0" />
                          <span>Remover</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => profileInputRef.current?.click()}
                    className={`w-full bg-[#09090B] border border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer ${getFieldError('profilePhoto')
                        ? 'border-red-500 hover:border-red-400'
                        : 'border-[#27272A] hover:border-zinc-500'
                      }`}
                  >
                    <Camera className="w-6 h-6 text-zinc-300" />
                    <span className="text-sm font-medium text-[#F4F4F5]">
                      Selecionar foto de perfil
                    </span>
                    <span className="text-xs text-zinc-300">
                      Proporção 3:4 recomendada • JPG, PNG, WEBP ou HEIC
                    </span>
                  </button>
                )}
                {getFieldError('profilePhoto') && (
                  <p className="text-xs text-red-400 mt-1.5">
                    {getFieldError('profilePhoto')}
                  </p>
                )}
              </div>
              {renderStepFooter()}
            </section>
          )}

          {/* 10. Termos & Autorização (Última Seção) */}
          {currentStep === 9 && (
            <section
              id="sec-termos"
              className="scroll-mt-32 bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5 animate-content-fade"
            >
              <div className="pb-3 border-b border-[#27272A] flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Termos &amp; Autorização
                  </h2>
                  <p className={SECTION_HELPER_CLASS}>
                    Autorizações e consentimentos do talento.
                  </p>
                </div>
              </div>

              <div data-field-invalid={Boolean(getFieldError('bankingDataConsent'))}>
                <label
                  className={`bg-[#09090B] border rounded-xl p-4 flex items-start gap-3 cursor-pointer transition-colors ${getFieldError('bankingDataConsent')
                      ? 'border-red-500'
                      : 'border-[#27272A] hover:border-zinc-500'
                    }`}
                >
                  <input
                    type="checkbox"
                    required
                    checked={bankingDataConsent}
                    onChange={(e) => {
                      setBankingDataConsent(e.target.checked);
                      markFieldTouched('bankingDataConsent');
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer shrink-0"
                  />
                  <div className="space-y-1">
                    <span className="block text-sm font-medium text-[#F4F4F5]">
                      Consentimento para Armazenamento de Dados Bancários{' '}
                      <span className="text-red-400">*</span>
                    </span>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      Autorizo a Évora Models a armazenar meus dados cadastrais,
                      chave PIX e informações bancárias de forma segura,
                      exclusivamente para fins de agenciamento, faturamento e
                      repasse de cachês, em conformidade com a LGPD.
                    </p>
                  </div>
                </label>
                {getFieldError('bankingDataConsent') && (
                  <p className="text-xs text-red-400 mt-1.5">
                    {getFieldError('bankingDataConsent')}
                  </p>
                )}
              </div>
              {renderStepFooter()}
            </section>
          )}
        </form>
      </div>

      {/* Confirmação antes de Limpar tudo */}
      <ClearFormConfirmModal
        isOpen={isClearModalOpen}
        onCancel={() => setIsClearModalOpen(false)}
        onConfirm={handleConfirmClearAll}
      />

      {/* Modal de Revisão Pré-Envio */}
      <FichaReviewModal
        isOpen={isReviewModalOpen}
        isSubmitting={isSubmitting}
        uploadProgress={uploadProgress}
        progressPercent={progressPercent}
        summary={reviewSummary}
        onBack={() => setIsReviewModalOpen(false)}
        onConfirm={executeSubmission}
      />

      {/* Editor Interativo de Foto de Perfil (3:4) */}
      <ProfilePhotoEditorModal
        isOpen={profileEditorState.isOpen}
        imageSrc={profileEditorState.imageSrc}
        fileName={profileEditorState.fileName}
        fileType={profileEditorState.fileType}
        fileSize={profileEditorState.fileSize}
        onCancel={() =>
          setProfileEditorState({
            isOpen: false,
            imageSrc: '',
            fileName: 'foto-perfil.jpg',
            fileType: '',
            fileSize: null,
          })
        }
        onApply={handleApplyProfileCrop}
        onError={(msg) => {
          setSubmitError(msg);
          showValidationToast(msg);
        }}
      />

      {validationToast && (
        <div
          role="alert"
          className="fixed bottom-5 left-4 sm:left-auto right-4 sm:right-5 z-[60] max-w-[calc(100vw-2rem)] sm:max-w-sm rounded-xl px-4 py-3 flex items-start gap-3 bg-[#1A0D0E] border border-red-500/40 border-l-4 border-l-red-500 text-red-100 shadow-2xl theme-dark-preserve animate-content-fade"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-red-100 leading-relaxed flex-1">
            {validationToast}
          </p>
          <button
            type="button"
            onClick={() => setValidationToast('')}
            aria-label="Fechar aviso"
            className="text-red-300/70 hover:text-red-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
