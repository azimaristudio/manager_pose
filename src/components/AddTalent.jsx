import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  User,
  Pencil,
  Trophy,
  Clock,
  CreditCard,
  Mail,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Image as ImageIcon,
  Save,
  ArrowLeft,
  X,
  Loader2,
  IdCard,
  RotateCcw,
} from 'lucide-react';
import useFormDraft, { formatDraftTime } from '../hooks/useFormDraft';
import PersonalInfoForm from './talent-form/PersonalInfoForm';
import MeasurementsForm from './talent-form/MeasurementsForm';
import MediaUploadForm from './talent-form/MediaUploadForm';
import SkillsAndCareerForm from './talent-form/SkillsAndCareerForm';
import AdminAndBankForm from './talent-form/AdminAndBankForm';
import { OnlineInfosheetModal } from './talent-form/OnlineInfosheetModal';
import CompoMakeModal from './CompoMakeModal';
import ProfilePhotoEditorModal from './ProfilePhotoEditorModal';
import {
  createTalentWithMedia,
  getTalentById,
  updateTalentWithMedia,
} from '../services/talentsService';
import {
  logActivity,
  summarizeTalentChanges,
} from '../services/auditLogService';
import { moveMediaToTrash } from '../services/mediaTrashService';
import { validateImageFile } from '../utils/imageFileDiagnostics';
import {
  HEIC_CONVERSION_STATUS_MESSAGE,
  ensureBrowserCompatibleImageFile,
  isHeicFile,
} from '../utils/heicConverter';
import {
  STATUS_OPTIONS,
  extractContactRelation,
  extractTalentCategoryIds,
  normalizeCategoryIds,
  normalizeEthnicity,
} from '../data/talentFormOptions';
import { normalizeCountryName, normalizeStateName } from '../constants/locations';
import { normalizeMeasurementsBodyDetails } from '../utils/bodyDetailsUtils';
import { deepStripEmojis } from '../utils/fichaValidation';
import { normalizeTalentFormProperNouns } from '../utils/textFormatters';

const TABS = [
  { id: 'geral', label: 'Geral', icon: User },
  { id: 'midia', label: 'Fotos & Composites', icon: ImageIcon },
  { id: 'habilidades', label: 'Habilidades', icon: Trophy },
  { id: 'carreira', label: 'Carreira', icon: Clock },
  { id: 'admin', label: 'Informações Administrativas', icon: IdCard },
  { id: 'bancos', label: 'Contas Bancárias', icon: CreditCard },
];

const INITIAL_FORM_STATE = {
  personal: {
    office: '2848',
    categories: ['1'],
    tag: 'fashion',
    status: '1',
    gender: 'woman',
    genderIdentity: 'Female',
    pronoun: 'ela_dela',
    stageName: '',
    fullName: '',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
    ethnicity: '',
    nationality: 'BR',
    birthCity: '',
    languages: [{ id: 1, language: 'PT', level: 'native' }],
    country: 'Brasil',
    state: '',
    city: '',
    currentAddress: '',
    street: '',
    streetNumber: '',
    neighborhood: '',
    zipCode: '',
    email: '',
    altEmails: [{ id: 1, email: '', label: '' }],
    phones: [{ id: 1, type: 'Celular', ddi: '+55', number: '', notes: '' }],
    socials: {
      instagram: '',
      tiktok: '',
      youtube: '',
      facebook: '',
      modelsDotCom: '',
    },
    packageNotes: '',
    relatedContacts: [{ id: 1, relation: '', name: '', ddi: '+55', phone: '' }],
  },
  measurements: {
    height: '',
    weight: '',
    bust: '',
    waist: '',
    hips: '',
    eyes: '',
    hairColor: '',
    hairDye: 'natural',
    hairLength: '',
    hairType: '',
    shirt: '',
    mannequin: '',
    shoes: '',
    skinTone: '',
    hasScar: 'no',
    scarNotes: '',
    scars: '',
    hasTattoo: 'no',
    tattooNotes: '',
    hasPiercing: 'no',
    piercingNotes: '',
    hasBirthmark: 'no',
    birthmarkNotes: '',
    birthmarks: '',
    hasBodyRestriction: 'no',
    bodyRestrictionNotes: '',
    bodyRestrictions: '',
    hasFoodRestriction: 'no',
    foodRestrictionNotes: '',
    toplessRestriction: 'no',
    fullNudityRestriction: 'no',
  },
  skills: {
    sport: [],
    drive_pilot: [],
    music: [],
    other_skills: [],
  },
  career: {
    careerNotes: '',
    motherAgency: 'ÉVORA MODELS',
    startYear: '',
  },
  admin: {
    maritalStatus: '',
    children: '',
    rg: '',
    cpf: '',
    invoicesAsCompany: '',
    municipalRegistration: '',
    imageRightsAuthorized: 'no',
    drtActor: '',
    drtModel: '',
    drtPresenter: '',
  },
  bankAccounts: [
    {
      id: 1,
      bankName: '',
      branch: '',
      accountNumber: '',
      beneficiary: '',
      personType: '',
      address: '',
      accountType: '',
      notes: '',
    },
  ],
};

function hydrateFormFromTalent(talent) {
  if (!talent) return INITIAL_FORM_STATE;

  const p = talent.personal || {};
  const m = talent.measurements || {};
  const s = talent.skills || {};
  const c = talent.career || {};
  const a = talent.admin || {};

  let resolvedStatus = p.status;
  if (!resolvedStatus && talent.status) {
    const matchedStatus = STATUS_OPTIONS.find(
      (opt) => opt.label.toLowerCase() === String(talent.status).toLowerCase()
    );
    resolvedStatus = matchedStatus?.value || '1';
  }

  const resolvedCategories = extractTalentCategoryIds(talent, {
    fallback: INITIAL_FORM_STATE.personal.categories,
  });

  const normalizedCountry = normalizeCountryName(p.country);
  const normalizedState = normalizeStateName(p.state, normalizedCountry);

  return {
    personal: {
      ...INITIAL_FORM_STATE.personal,
      ...p,
      country: normalizedCountry,
      state: normalizedState,
      office: String(p.office || talent.officeId || INITIAL_FORM_STATE.personal.office),
      status: String(resolvedStatus || INITIAL_FORM_STATE.personal.status),
      categories: resolvedCategories,
      stageName: p.stageName || talent.stageName || '',
      fullName: p.fullName || talent.fullName || '',
      ethnicity: normalizeEthnicity(
        p.ethnicity || talent.attributes?.ethnicity || talent.etnia || ''
      ),
      email:
        p.email ||
        (talent.attributes?.email && talent.attributes.email !== '—'
          ? talent.attributes.email
          : ''),
      languages:
        Array.isArray(p.languages) && p.languages.length > 0
          ? p.languages
          : INITIAL_FORM_STATE.personal.languages,
      altEmails:
        Array.isArray(p.altEmails) && p.altEmails.length > 0
          ? p.altEmails
          : INITIAL_FORM_STATE.personal.altEmails,
      phones:
        Array.isArray(p.phones) && p.phones.length > 0
          ? p.phones
          : INITIAL_FORM_STATE.personal.phones,
      socials: {
        ...INITIAL_FORM_STATE.personal.socials,
        ...(p.socials || {}),
      },
      relatedContacts: (() => {
        const rawList =
          Array.isArray(p.relatedContacts) && p.relatedContacts.length > 0
            ? p.relatedContacts
            : Array.isArray(talent.emergencyContacts) &&
              talent.emergencyContacts.length > 0
            ? talent.emergencyContacts
            : [];
        if (rawList.length === 0) {
          return INITIAL_FORM_STATE.personal.relatedContacts;
        }
        return rawList.map((c, idx) => {
          const normalizedRel = extractContactRelation(c);
          return {
            ...c,
            id: c?.id ?? idx + 1,
            relation: normalizedRel,
            relacao: normalizedRel,
            name: c?.name || '',
            ddi: c?.ddi || '+55',
            phone: c?.phone || '',
          };
        });
      })(),
    },
    measurements: {
      ...INITIAL_FORM_STATE.measurements,
      ...m,
      ...normalizeMeasurementsBodyDetails(m),
      mannequin:
        m.mannequin ||
        m.manequim ||
        m.clothingSize ||
        talent.manequim ||
        talent.attributes?.manequim ||
        (talent.overview?.info?.manequim && talent.overview.info.manequim !== '—'
          ? talent.overview.info.manequim
          : '') ||
        '',
    },
    skills: {
      sport: Array.isArray(s.sport) ? s.sport : [],
      drive_pilot: Array.isArray(s.drive_pilot) ? s.drive_pilot : [],
      music: Array.isArray(s.music) ? s.music : [],
      other_skills: Array.isArray(s.other_skills) ? s.other_skills : [],
    },
    career: {
      ...INITIAL_FORM_STATE.career,
      ...c,
    },
    admin: {
      ...INITIAL_FORM_STATE.admin,
      ...a,
    },
    bankAccounts:
      Array.isArray(talent.bankAccounts) && talent.bankAccounts.length > 0
        ? talent.bankAccounts
        : INITIAL_FORM_STATE.bankAccounts,
  };
}

function extractSafeMediaUrl(item) {
  if (typeof item === 'string') return item.trim();
  if (!item || typeof item !== 'object') return '';
  const candidate = item.url || item.src || item.imageUrl || item.compositeUrl;
  return typeof candidate === 'string' ? candidate.trim() : '';
}

function isPersistedMediaUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function mapMediaCategoryToSection(category) {
  const normalized = String(category || '').toLowerCase();
  if (normalized.includes('polaroid') || normalized.includes('snap')) {
    return 'polas';
  }
  if (normalized.includes('composite')) {
    return 'composites';
  }
  return 'portfolio';
}

function normalizeAddTalentMediaCategory(rawCategory) {
  const cat = String(rawCategory || '').trim();
  const lower = cat.toLowerCase();
  if (lower === 'fotos' || lower === 'portfolio' || lower === 'portfólio') {
    return 'Book';
  }
  if (lower === 'polas' || lower === 'snaps' || lower === 'polaroid') {
    return 'Polaroid / Snap';
  }
  return cat || 'Book';
}

function hydrateMediaFromTalent(talent) {
  if (!talent || typeof talent !== 'object') return [];

  const seenUrls = new Set();
  const hydrated = [];

  const pushItem = (rawUrl, category, meta = {}) => {
    const cleanUrl = extractSafeMediaUrl(rawUrl);
    if (!cleanUrl || seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);
    hydrated.push({
      id: meta.id || `existing-${hydrated.length}-${cleanUrl.slice(-8)}`,
      name: meta.name || `Foto ${hydrated.length + 1}`,
      sizeKB: meta.sizeKB || 0,
      mimeType: meta.mimeType || 'image/jpeg',
      category: normalizeAddTalentMediaCategory(category),
      url: cleanUrl,
      previewUrl: cleanUrl,
    });
  };

  if (Array.isArray(talent.galleryMedia)) {
    talent.galleryMedia.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      pushItem(item, item.category || 'Book', {
        id: item.id || `existing-gm-${idx}`,
        name: item.name || item.title || `Foto ${idx + 1}`,
        sizeKB: item.sizeKB || 0,
        mimeType: item.mimeType || 'image/jpeg',
      });
    });
  }

  if (Array.isArray(talent.photos)) {
    talent.photos.forEach((item, idx) => {
      pushItem(item, 'Book', {
        id: `existing-photo-${idx}`,
        name:
          (typeof item === 'object' && (item?.name || item?.title)) ||
          `Portfolio ${idx + 1}`,
      });
    });
  }

  if (Array.isArray(talent.curatedPolas)) {
    talent.curatedPolas.forEach((item, idx) => {
      pushItem(item, 'Polaroid / Snap', {
        id: `existing-pola-${idx}`,
        name:
          (typeof item === 'object' && (item?.name || item?.title)) ||
          `Pola ${idx + 1}`,
      });
    });
  }

  if (Array.isArray(talent.composites)) {
    talent.composites.forEach((item, idx) => {
      pushItem(item, 'Composite', {
        id: (typeof item === 'object' && item?.id) || `existing-compo-${idx}`,
        name:
          (typeof item === 'object' &&
            (item?.compositeName || item?.name || item?.title)) ||
          `Composite ${idx + 1}`,
      });
    });
  }

  if (Array.isArray(talent.overview?.compo)) {
    talent.overview.compo.forEach((item, idx) => {
      pushItem(item, 'Composite', {
        id: (typeof item === 'object' && item?.id) || `existing-ocompo-${idx}`,
        name:
          (typeof item === 'object' &&
            (item?.compositeName || item?.name || item?.title)) ||
          `Composite ${idx + 1}`,
      });
    });
  }

  if (talent.compositeUrl) {
    pushItem(talent.compositeUrl, 'Composite', { name: 'Composite' });
  }
  if (talent.compositeImageUrl) {
    pushItem(talent.compositeImageUrl, 'Composite', { name: 'Composite' });
  }

  if (Array.isArray(talent.galleryUrls)) {
    talent.galleryUrls.forEach((url, idx) => {
      pushItem(url, 'Book', {
        id: `existing-url-${idx}`,
        name: `Foto ${idx + 1}`,
      });
    });
  }

  if (Array.isArray(talent.overview?.book)) {
    talent.overview.book.forEach((item, idx) => {
      pushItem(item, 'Book', {
        id: (typeof item === 'object' && item?.id) || `existing-book-${idx}`,
        name:
          (typeof item === 'object' && (item?.title || item?.name)) ||
          `Portfolio ${idx + 1}`,
      });
    });
  }

  return hydrated;
}

export default function AddTalent({
  onBackToList,
  onTalentCreated,
  onTalentUpdated,
  talentToEdit = null,
  talents = [],
}) {
  const navigate = useNavigate();
  const { id: routeTalentId } = useParams();
  const editTalentId = talentToEdit?.id || routeTalentId || null;
  const isEditMode = Boolean(editTalentId);

  const [activeTab, setActiveTab] = useState('geral');
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [mediaItems, setMediaItems] = useState([]);
  const [profilePhotoFile, setProfilePhotoFile] = useState(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [existingTalent, setExistingTalent] = useState(null);
  const [isLoadingTalent, setIsLoadingTalent] = useState(isEditMode);
  const [loadError, setLoadError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [isInfosheetModalOpen, setIsInfosheetModalOpen] = useState(false);
  const [isCompoMakeModalOpen, setIsCompoMakeModalOpen] = useState(false);
  const [profileEditorState, setProfileEditorState] = useState({
    isOpen: false,
    imageSrc: '',
    fileName: 'foto-perfil.jpg',
    fileType: '',
    fileSize: null,
  });
  const [toastMessage, setToastMessage] = useState(null);

  const createdObjectUrlsRef = useRef([]);
  const hydratedIdRef = useRef(null);
  const removedExistingMediaRef = useRef(new Map());

  const { hasRestoredDraft, lastSavedAt, clearDraft } = useFormDraft(
    'pose_draft_cadastro_novo',
    formData,
    setFormData,
    {
      enabled: !isEditMode,
      debounceMs: 400,
      excludeKeys: ['bankAccounts', 'admin'],
      transformRestored: deepStripEmojis,
    }
  );

  useEffect(() => {
    if (!isEditMode) {
      if (hydratedIdRef.current !== null) {
        hydratedIdRef.current = null;
        setExistingTalent(null);
        setFormData(INITIAL_FORM_STATE);
        setMediaItems([]);
        setProfilePhotoFile(null);
        setProfilePhotoUrl('');
        setLoadError('');
      }
      setIsLoadingTalent(false);
      return;
    }

    if (hydratedIdRef.current === String(editTalentId)) {
      return;
    }

    const applyLoadedTalent = (talent) => {
      removedExistingMediaRef.current = new Map();
      setExistingTalent(talent);
      setFormData(hydrateFormFromTalent(talent));
      setMediaItems(hydrateMediaFromTalent(talent));
      setProfilePhotoFile(null);
      setProfilePhotoUrl(talent.photoUrl || talent.coverUrl || '');
      hydratedIdRef.current = String(editTalentId);
      setLoadError('');
      setIsLoadingTalent(false);
    };

    const candidateFromList =
      talentToEdit ||
      talents.find((t) => String(t.id) === String(editTalentId)) ||
      null;

    if (candidateFromList) {
      applyLoadedTalent(candidateFromList);
      return;
    }

    let cancelled = false;
    setIsLoadingTalent(true);
    setLoadError('');

    getTalentById(editTalentId)
      .then((fetched) => {
        if (cancelled) return;
        if (!fetched) {
          setLoadError('Talento não encontrado ou foi removido do banco de dados.');
          setIsLoadingTalent(false);
          return;
        }
        applyLoadedTalent(fetched);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Erro ao carregar talento para edição:', err);
        setLoadError(
          err?.message || 'Não foi possível carregar os dados do talento.'
        );
        setIsLoadingTalent(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editTalentId, isEditMode, talentToEdit, talents]);

  useEffect(() => {
    return () => {
      createdObjectUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const showToast = (toast, durationMs = 5500) => {
    setToastMessage(toast);
    if (durationMs > 0) {
      setTimeout(() => {
        setToastMessage((prev) => (prev === toast ? null : prev));
      }, durationMs);
    }
  };

  const handleNestedChange = (section, field, value) => {
    const safeValue = deepStripEmojis(value);
    setFormData((prev) => {
      if (field === null) {
        return { ...prev, [section]: safeValue };
      }
      return {
        ...prev,
        [section]: {
          ...prev[section],
          [field]: safeValue,
        },
      };
    });
  };

  const handleSelectProfileFile = (file) => {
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
  };

  const handleOpenProfileEditor = () => {
    if (!profilePhotoUrl) return;
    setProfileEditorState({
      isOpen: true,
      imageSrc: profilePhotoUrl,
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
    setProfilePhotoUrl(previewUrl);
    setProfileEditorState({
      isOpen: false,
      imageSrc: '',
      fileName: 'foto-perfil.jpg',
      fileType: '',
      fileSize: null,
    });
  };

  const handleClearProfilePhoto = () => {
    if (isEditMode && isPersistedMediaUrl(profilePhotoUrl)) {
      const cleanUrl = profilePhotoUrl.trim();
      if (!removedExistingMediaRef.current.has(cleanUrl)) {
        removedExistingMediaRef.current.set(cleanUrl, {
          url: cleanUrl,
          originalSection: 'profile',
          originalItem: {
            url: cleanUrl,
            label: 'Foto de Perfil',
          },
        });
      }
      showToast({
        type: 'info',
        title: 'Imagem movida para a Lixeira (mantida por 30 dias).',
        subtitle: 'A alteração será confirmada ao salvar a ficha.',
      });
    }
    setProfilePhotoFile(null);
    setProfilePhotoUrl('');
  };

  const handleClearDraft = () => {
    clearDraft();
    setFormData(INITIAL_FORM_STATE);
    setMediaItems([]);
    setProfilePhotoFile(null);
    setProfilePhotoUrl('');
    showToast({
      type: 'info',
      title: 'Rascunho limpo',
      subtitle: 'Os campos voltaram ao estado inicial.',
    });
  };

  const handleAddMediaFiles = async (
    files,
    defaultCategory = 'Book',
    setAsProfile = false
  ) => {
    const incomingFiles = Array.from(files || []);
    if (incomingFiles.length === 0) return;

    const hasHeic = incomingFiles.some((file) => isHeicFile(file));
    if (hasHeic) {
      showToast({
        type: 'info',
        title: HEIC_CONVERSION_STATUS_MESSAGE,
        subtitle: 'Aguarde enquanto preparamos sua foto para envio.',
      });
    }

    const preparedFiles = [];
    for (const file of incomingFiles) {
      const check = validateImageFile(file, { allowHeic: true });
      if (!check.ok) {
        showToast({
          type: 'error',
          title: `Arquivo ignorado: ${file.name || 'imagem'}`,
          subtitle: check.message,
        });
        continue;
      }

      try {
        const { file: compatibleFile } =
          await ensureBrowserCompatibleImageFile(file);
        preparedFiles.push(compatibleFile);
      } catch (err) {
        showToast({
          type: 'error',
          title: `Não foi possível converter ${file.name || 'a imagem HEIC'}`,
          subtitle: err?.message,
        });
      }
    }

    if (preparedFiles.length === 0) return;

    const createdItems = preparedFiles.map((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.push(objectUrl);
      return {
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeKB: Math.round(file.size / 1024),
        mimeType: file.type,
        category: defaultCategory,
        previewUrl: objectUrl,
        file,
      };
    });

    setMediaItems((prev) => [...createdItems, ...prev]);

    if (setAsProfile && createdItems[0]) {
      setProfilePhotoFile(createdItems[0].file);
      setProfilePhotoUrl(createdItems[0].previewUrl);
    }
  };

  const handleRemoveMediaItem = (id) => {
    const target = mediaItems.find((item) => item.id === id);
    if (isEditMode && target?.url && isPersistedMediaUrl(target.url)) {
      const cleanUrl = target.url.trim();
      const section = mapMediaCategoryToSection(target.category);
      removedExistingMediaRef.current.set(cleanUrl, {
        url: cleanUrl,
        originalSection: section,
        originalItem: {
          id: target.id,
          name: target.name,
          category: target.category,
          sizeKB: target.sizeKB || 0,
          mimeType: target.mimeType || 'image/jpeg',
          url: cleanUrl,
          folderId: existingTalent?.photoFolderMap?.[cleanUrl] || 'portfolio',
        },
      });
      showToast({
        type: 'info',
        title: 'Imagem movida para a Lixeira (mantida por 30 dias).',
        subtitle: 'A alteração será confirmada ao salvar a ficha.',
      });
    }

    setMediaItems((prev) => {
      const targetItem = prev.find((item) => item.id === id);
      const remaining = prev.filter((item) => item.id !== id);
      if (targetItem?.previewUrl && targetItem.previewUrl === profilePhotoUrl) {
        setProfilePhotoFile(null);
        setProfilePhotoUrl(remaining[0]?.previewUrl || '');
      }
      return remaining;
    });
  };

  const handleUpdateMediaCategory = (id, nextCategory) => {
    setMediaItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, category: nextCategory } : item
      )
    );
  };

  const handleBulkUpdateMediaCategory = (ids, nextCategory) => {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    if (idSet.size === 0) return;
    setMediaItems((prev) =>
      prev.map((item) =>
        idSet.has(item.id) ? { ...item, category: nextCategory } : item
      )
    );
  };

  const handleBulkRemoveMediaItems = (ids) => {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    if (idSet.size === 0) return;

    if (isEditMode) {
      const persistedRemoved = mediaItems.filter(
        (item) => idSet.has(item.id) && isPersistedMediaUrl(item.url)
      );
      persistedRemoved.forEach((target) => {
        const cleanUrl = target.url.trim();
        removedExistingMediaRef.current.set(cleanUrl, {
          url: cleanUrl,
          originalSection: mapMediaCategoryToSection(target.category),
          originalItem: {
            id: target.id,
            name: target.name,
            category: target.category,
            sizeKB: target.sizeKB || 0,
            mimeType: target.mimeType || 'image/jpeg',
            url: cleanUrl,
            folderId: existingTalent?.photoFolderMap?.[cleanUrl] || 'portfolio',
          },
        });
      });
      if (persistedRemoved.length > 0) {
        showToast({
          type: 'info',
          title:
            persistedRemoved.length === 1
              ? 'Imagem movida para a Lixeira (mantida por 30 dias).'
              : `${persistedRemoved.length} imagens movidas para a Lixeira (mantidas por 30 dias).`,
          subtitle: 'A alteração será confirmada ao salvar a ficha.',
        });
      }
    }

    setMediaItems((prev) => {
      const removedProfile = prev.some(
        (item) => idSet.has(item.id) && item.previewUrl === profilePhotoUrl
      );
      const remaining = prev.filter((item) => !idSet.has(item.id));
      if (removedProfile) {
        setProfilePhotoFile(null);
        setProfilePhotoUrl(remaining[0]?.previewUrl || '');
      }
      return remaining;
    });
  };

  const handleSetProfileFromGallery = (previewUrl) => {
    setProfilePhotoFile(null);
    setProfilePhotoUrl(previewUrl);
  };

  const handleFillDemoData = () => {
    setFormData({
      personal: {
        office: '2848',
        categories: ['1', '2'],
        tag: 'fashion',
        status: '1',
        gender: 'woman',
        genderIdentity: 'Female',
        pronoun: 'ela_dela',
        stageName: 'Helena Valente',
        fullName: 'Helena Valente Albuquerque',
        birthDay: '14',
        birthMonth: '05',
        birthYear: '2001',
        ethnicity: 'Latino / Hispânico',
        nationality: 'BR',
        birthCity: 'Belo Horizonte - MG',
        languages: [
          { id: 1, language: 'PT', level: 'native' },
          { id: 2, language: 'EN', level: 'fluent' },
        ],
        country: 'Brasil',
        state: 'São Paulo',
        city: 'São Paulo',
        currentAddress: 'Apto 142 - Próximo à Av. Paulista',
        street: 'Rua Oscar Freire',
        streetNumber: '850',
        neighborhood: 'Jardins',
        zipCode: '01426-001',
        email: 'helena.valente@evoramodels.com.br',
        altEmails: [
          { id: 1, email: 'assessoria.helena@gmail.com', label: 'Assessoria' },
        ],
        phones: [
          {
            id: 1,
            type: 'WhatsApp',
            ddi: '+55',
            number: '(11) 99812-4450',
            notes: 'Principal',
          },
        ],
        socials: {
          instagram: '@helenavalente.model',
          tiktok: '@helenavalente',
          youtube: 'youtube.com/@helenavalente',
          facebook: '',
          modelsDotCom: 'models.com/models/helena-valente',
        },
        packageNotes:
          'Disponível para viagens internacionais (Passaporte UE e Visto Americano válidos).',
        relatedContacts: [
          {
            id: 1,
            relation: 'Mãe',
            relacao: 'Mãe',
            name: 'Cláudia Valente',
            ddi: '+55',
            phone: '(31) 98877-1122',
          },
        ],
      },
      measurements: {
        height: '177',
        weight: '56',
        bust: '84',
        waist: '61',
        hips: '89',
        eyes: 'green',
        hairColor: 'brown',
        hairDye: 'natural',
        hairLength: 'long',
        hairType: 'wavy',
        shirt: 'P',
        mannequin: '36',
        shoes: '38',
        skinTone: 'clara',
        hasScar: 'no',
        scarNotes: '',
        scars: '',
        hasTattoo: 'yes',
        tattooNotes: 'Minimalista de 2cm no tornozelo esquerdo',
        hasPiercing: 'no',
        piercingNotes: '',
        hasBirthmark: 'no',
        birthmarkNotes: '',
        birthmarks: '',
        hasBodyRestriction: 'yes',
        bodyRestrictionNotes: 'Não aceita campanhas de cigarro/tabaco',
        bodyRestrictions: 'Não aceita campanhas de cigarro/tabaco',
        hasFoodRestriction: 'yes',
        foodRestrictionNotes: 'Vegetariana',
        toplessRestriction: 'no',
        fullNudityRestriction: 'yes',
      },
      skills: {
        sport: ['Yoga / Pilates', 'Natação', 'Tênis / Beach Tennis'],
        drive_pilot: ['Carro Automático (CNH B)'],
        music: ['Violão', 'Canto Popular / Pop'],
        other_skills: ['Teatro / Dramaturgia', 'Dança Contemporânea'],
      },
      career: {
        careerNotes:
          'Desfilou no SPFW N56 e N57. Campanhas comerciais para marcas de cosméticos e editoriais na Vogue Brasil e Elle.',
        motherAgency: 'ÉVORA MODELS',
        startYear: '2019',
      },
      admin: {
        maritalStatus: 'single',
        children: '0',
        rg: '48.192.301-9',
        cpf: '412.890.123-45',
        invoicesAsCompany: 'yes',
        municipalRegistration: '7891234-5',
        imageRightsAuthorized: 'yes',
        drtActor: '0049182/SP',
        drtModel: '0019283/SP',
        drtPresenter: '',
      },
      bankAccounts: [
        {
          id: 1,
          bankName: 'Itaú Unibanco (341)',
          branch: '0392',
          accountNumber: '44910-2',
          beneficiary: 'Helena Valente Produções Artísticas LTDA',
          personType: 'PJ',
          address: 'Av. Brigadeiro Faria Lima, São Paulo - SP',
          accountType: 'checking',
          notes: 'PIX CNPJ: 34.123.456/0001-99',
        },
      ],
    });

    showToast({
      type: 'info',
      title: 'Dados de exemplo preenchidos!',
      subtitle:
        'Navegue pelas abas para conferir ou clique em SALVAR para gravar no Firebase.',
    });
  };

  const handleSubmitTalent = async (e) => {
    if (e) e.preventDefault();
    if (isSaving) return;

    const stageName = formData.personal.stageName?.trim();
    const fullName = formData.personal.fullName?.trim();

    if (!stageName && !fullName) {
      setActiveTab('geral');
      showToast({
        type: 'error',
        title: 'Campos obrigatórios pendentes',
        subtitle:
          'Informe ao menos o Nome Artístico ou Nome Completo na aba Geral antes de salvar.',
      });
      return;
    }

    const normalizedCategories = normalizeCategoryIds(formData.personal.categories);
    if (normalizedCategories.length === 0) {
      setActiveTab('geral');
      showToast({
        type: 'error',
        title: 'Categoria obrigatória',
        subtitle: 'Selecione ao menos uma categoria na aba Geral antes de salvar.',
      });
      return;
    }

    setIsSaving(true);
    try {
      if (isEditMode) {
        if (existingTalent?.id) {
          const keptUrls = new Set(
            mediaItems
              .map((m) => (isPersistedMediaUrl(m?.url) ? m.url.trim() : ''))
              .filter(Boolean)
          );
          if (!profilePhotoFile && isPersistedMediaUrl(profilePhotoUrl)) {
            keptUrls.add(profilePhotoUrl.trim());
          }

          const prevProfileUrl = extractSafeMediaUrl(
            existingTalent.photoUrl || existingTalent.coverUrl
          );
          if (
            isPersistedMediaUrl(prevProfileUrl) &&
            !keptUrls.has(prevProfileUrl) &&
            !removedExistingMediaRef.current.has(prevProfileUrl)
          ) {
            removedExistingMediaRef.current.set(prevProfileUrl, {
              url: prevProfileUrl,
              originalSection: 'profile',
              originalItem: {
                url: prevProfileUrl,
                label: 'Foto de Perfil',
              },
            });
          }

          const toTrashBySection = new Map();
          removedExistingMediaRef.current.forEach((entry, url) => {
            if (keptUrls.has(url)) return;
            const sec = entry.originalSection || 'portfolio';
            if (!toTrashBySection.has(sec)) toTrashBySection.set(sec, []);
            toTrashBySection.get(sec).push(entry);
          });

          for (const [section, itemsForSection] of toTrashBySection.entries()) {
            if (itemsForSection.length > 0) {
              await moveMediaToTrash({
                talent: existingTalent,
                items: itemsForSection,
                originalSection: section,
              });
            }
          }
        }

        const updatedTalent = await updateTalentWithMedia({
          talentId: editTalentId,
          formData: normalizeTalentFormProperNouns(deepStripEmojis(formData)),
          profilePhotoFile,
          profilePhotoPreviewUrl: profilePhotoUrl,
          mediaItems,
          existingTalent,
        });

        const changeDetails = summarizeTalentChanges(
          existingTalent,
          updatedTalent
        );
        const onlyStatusChanged =
          existingTalent?.status &&
          updatedTalent?.status &&
          existingTalent.status !== updatedTalent.status &&
          changeDetails.startsWith('Status alterado:');

        try {
          await logActivity({
            action: onlyStatusChanged ? 'status_changed' : 'updated',
            talentId: updatedTalent.id,
            talentName:
              updatedTalent.stageName ||
              updatedTalent.fullName ||
              stageName ||
              fullName,
            talentCode: updatedTalent.code || existingTalent?.code || '',
            talentPhoto:
              updatedTalent.photoUrl || existingTalent?.photoUrl || null,
            details: changeDetails,
          });
        } catch {
          // Audit log failure must never block talent update
        }

        onTalentUpdated?.(updatedTalent);

        navigate('/talentos', {
          state: {
            toast: {
              type: 'success',
              title: 'Talento atualizado com sucesso!',
              subtitle: `${
                stageName || fullName
              } foi atualizado com fotos e informações completas.`,
            },
          },
        });
      } else {
        const savedTalent = await createTalentWithMedia({
          formData: normalizeTalentFormProperNouns(deepStripEmojis(formData)),
          profilePhotoFile,
          profilePhotoPreviewUrl: profilePhotoUrl,
          mediaItems,
        });

        try {
          await logActivity({
            action: 'created',
            talentId: savedTalent.id,
            talentName:
              savedTalent.stageName ||
              savedTalent.fullName ||
              stageName ||
              fullName,
            talentCode: savedTalent.code || '',
            talentPhoto: savedTalent.photoUrl || null,
            details: 'Cadastrou novo talento',
          });
        } catch {
          // Audit log failure must never block talent creation
        }

        clearDraft();

        if (onTalentCreated) {
          onTalentCreated(savedTalent);
        }

        navigate('/talentos', {
          state: {
            toast: {
              type: 'success',
              title: 'Talento cadastrado com sucesso!',
              subtitle: `${
                stageName || fullName
              } foi salvo com fotos e informações completas.`,
            },
          },
        });
      }
    } catch (error) {
      console.error('Erro ao salvar talento:', error);
      showToast(
        {
          type: 'error',
          title: isEditMode
            ? 'Não foi possível atualizar o talento'
            : 'Não foi possível salvar o talento',
          subtitle:
            error?.message ||
            'Verifique sua conexão, as configurações do Cloudflare R2 e as permissões do Firestore.',
        },
        7000
      );
      setIsSaving(false);
    }
  };

  if (isEditMode && isLoadingTalent) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center p-6">
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl px-8 py-10 flex flex-col items-center gap-3 text-center max-w-sm w-full">
          <Loader2 className="w-6 h-6 text-[#F4F4F5] animate-spin" />
          <p className="text-sm font-medium text-[#F4F4F5]">
            Carregando ficha do talento...
          </p>
          <p className="text-xs text-[#A1A1AA]">
            Buscando medidas, portfólio e informações cadastrais.
          </p>
        </div>
      </div>
    );
  }

  if (isEditMode && loadError) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center p-6">
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl px-8 py-8 flex flex-col items-center gap-4 text-center max-w-md w-full">
          <div className="w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-[#EF4444]">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-medium text-[#F4F4F5]">
              Talento indisponível
            </h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => (onBackToList ? onBackToList() : navigate('/talentos'))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para listagem</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-24">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-5 space-y-5">
        {/* Toast Flutuante */}
        {toastMessage && (
          <div
            className={`fixed top-20 right-6 z-50 max-w-md bg-[#141417] text-[#F4F4F5] px-4 py-3.5 rounded-xl shadow-2xl border border-[#27272A] border-l-4 ${
              toastMessage.type === 'error'
                ? 'border-l-[#EF4444]'
                : 'border-l-[#10B981]'
            } flex items-start gap-3 animate-content-fade`}
          >
            {toastMessage.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-semibold text-[#F4F4F5]">{toastMessage.title}</p>
              <p className="text-[#A1A1AA] mt-0.5 leading-relaxed">
                {toastMessage.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Linha 1: Voltar + Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (onBackToList ? onBackToList() : navigate('/talentos'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-[#27272A]/60 text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#27272A] rounded-full text-xs font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para listagem</span>
          </button>

          <nav className="text-xs text-[#A1A1AA] flex items-center gap-1.5">
            <Link to="/dashboard" className="text-[#F4F4F5] hover:underline">
              Início
            </Link>
            <span>&gt;</span>
            <Link to="/talentos" className="text-[#F4F4F5] hover:underline">
              Talentos
            </Link>
            <span>&gt;</span>
            <strong className="text-[#A1A1AA] font-medium">
              {formData.personal.stageName ||
                (isEditMode ? 'Editar perfil' : 'Novo perfil')}
            </strong>
          </nav>
        </div>

        {/* Linha 2: Header Principal */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#141417] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              {isEditMode ? (
                <Pencil className="w-5 h-5" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <div className="h-9 w-px bg-[#27272A] hidden sm:block shrink-0" />
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F5]">
                {isEditMode ? 'Editar Talento' : 'Cadastro de Talento'}
              </h1>
              <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
                {isEditMode
                  ? 'Atualize as informações, medidas e portfólio do talento.'
                  : 'Crie um novo perfil de talento na base da agência.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isEditMode && (hasRestoredDraft || lastSavedAt) && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>
                  {lastSavedAt
                    ? `Rascunho salvo às ${formatDraftTime(lastSavedAt)}`
                    : 'Rascunho restaurado'}
                </span>
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="inline-flex items-center gap-1 ml-1 pl-2 border-l border-[#27272A] text-[#F4F4F5] hover:text-white font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpar rascunho</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsInfosheetModalOpen(true)}
              className="px-4 py-2.5 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-medium uppercase tracking-wider rounded-xl shadow-md inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>ENVIAR FICHA ONLINE</span>
            </button>

            {!isEditMode && (
              <button
                type="button"
                onClick={handleFillDemoData}
                className="px-4 py-2.5 bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] border border-[#27272A] text-[11px] font-medium uppercase tracking-wider rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>PREENCHER DADOS DE TESTE</span>
              </button>
            )}
          </div>
        </header>

        {/* Formulário + Barra de 6 Abas */}
        <form id="add-talent-form" onSubmit={handleSubmitTalent} className="space-y-5">
          <div className="bg-[#141417] border border-[#27272A] rounded-xl p-1 flex items-center gap-1 overflow-x-auto whitespace-nowrap">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 rounded-lg inline-flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#27272A] text-white font-medium shadow-sm'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-white' : 'text-[#A1A1AA]'
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.id === 'midia' && mediaItems.length > 0 && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-[#09090B] text-[#F4F4F5]'
                          : 'bg-[#27272A] text-[#F4F4F5]'
                      }`}
                    >
                      {mediaItems.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Conteúdo da Aba Selecionada */}
          <div>
            {activeTab === 'geral' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-3">
                  <MediaUploadForm
                    compact={true}
                    isEditMode={isEditMode}
                    mediaItems={mediaItems}
                    profilePhotoUrl={profilePhotoUrl}
                    onSelectProfileFile={handleSelectProfileFile}
                    onClearProfilePhoto={handleClearProfilePhoto}
                    onEditProfilePhoto={handleOpenProfileEditor}
                    onAddMediaFiles={handleAddMediaFiles}
                    onRemoveMediaItem={handleRemoveMediaItem}
                    onBulkRemoveMediaItems={handleBulkRemoveMediaItems}
                    onUpdateMediaCategory={handleUpdateMediaCategory}
                    onBulkUpdateMediaCategory={handleBulkUpdateMediaCategory}
                    onSetProfilePhoto={handleSetProfileFromGallery}
                    onOpenCompoMake={() => setIsCompoMakeModalOpen(true)}
                  />
                </div>

                <div className="xl:col-span-5">
                  <PersonalInfoForm
                    formData={formData}
                    onNestedChange={handleNestedChange}
                  />
                </div>

                <div className="xl:col-span-4">
                  <MeasurementsForm
                    formData={formData}
                    onNestedChange={handleNestedChange}
                  />
                </div>
              </div>
            )}

            {activeTab === 'midia' && (
              <MediaUploadForm
                compact={false}
                isEditMode={isEditMode}
                mediaItems={mediaItems}
                profilePhotoUrl={profilePhotoUrl}
                onSelectProfileFile={handleSelectProfileFile}
                onClearProfilePhoto={handleClearProfilePhoto}
                onEditProfilePhoto={handleOpenProfileEditor}
                onAddMediaFiles={handleAddMediaFiles}
                onRemoveMediaItem={handleRemoveMediaItem}
                onBulkRemoveMediaItems={handleBulkRemoveMediaItems}
                onUpdateMediaCategory={handleUpdateMediaCategory}
                onBulkUpdateMediaCategory={handleBulkUpdateMediaCategory}
                onSetProfilePhoto={handleSetProfileFromGallery}
                onOpenCompoMake={() => setIsCompoMakeModalOpen(true)}
              />
            )}

            {activeTab === 'habilidades' && (
              <SkillsAndCareerForm
                mode="skills"
                formData={formData}
                onNestedChange={handleNestedChange}
              />
            )}

            {activeTab === 'carreira' && (
              <SkillsAndCareerForm
                mode="career"
                formData={formData}
                onNestedChange={handleNestedChange}
              />
            )}

            {activeTab === 'admin' && (
              <AdminAndBankForm
                mode="admin"
                formData={formData}
                onNestedChange={handleNestedChange}
              />
            )}

            {activeTab === 'bancos' && (
              <AdminAndBankForm
                mode="bank"
                formData={formData}
                onNestedChange={handleNestedChange}
              />
            )}
          </div>
        </form>
      </div>

      {/* Barra Fixa Inferior: CANCELAR | SALVAR */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-t border-[#27272A]">
        <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-3 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => (onBackToList ? onBackToList() : navigate('/talentos'))}
            className="px-5 py-2 bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] border border-[#27272A] text-xs font-medium uppercase tracking-wider rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            CANCELAR
          </button>

          <button
            type="submit"
            form="add-talent-form"
            disabled={isSaving}
            className="px-6 py-2 bg-[#FAFAFA] hover:bg-zinc-200 active:scale-[0.99] text-[#09090B] text-xs font-medium uppercase tracking-wider rounded-lg shadow-md inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>SALVANDO...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{isEditMode ? 'SALVAR ALTERAÇÕES' : 'SALVAR'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Modal Enviar Ficha Online */}
      <OnlineInfosheetModal
        isOpen={isInfosheetModalOpen}
        onClose={() => setIsInfosheetModalOpen(false)}
        initialName={formData.personal.stageName || formData.personal.fullName}
        initialEmail={formData.personal.email}
        onSendSuccess={(recipient) => {
          showToast({
            type: 'success',
            title: 'Ficha Online enviada!',
            subtitle: `Solicitação de preenchimento enviada para ${recipient}.`,
          });
        }}
      />

      {/* Modal CompoMake */}
      <CompoMakeModal
        isOpen={isCompoMakeModalOpen}
        onClose={() => setIsCompoMakeModalOpen(false)}
        initialTalent={existingTalent || null}
        customTalents={
          existingTalent
            ? [existingTalent]
            : Array.isArray(talents)
            ? talents
            : []
        }
        initialTalentName={
          formData.personal.stageName || formData.personal.fullName
        }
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
        onError={(msg) =>
          showToast({
            type: 'error',
            title: 'Não foi possível editar a foto',
            subtitle: msg,
          })
        }
      />
    </div>
  );
}
