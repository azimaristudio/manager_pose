import { normalizePackageLanguage } from '../services/packagesService';
import {
  translateCategoryToEnglish,
  translateCategoryToPortuguese,
  translateCategoryToSpanish,
} from './compositeMeasurements';

export const PACKAGE_VIEWER_COPY = {
  'pt-BR': {
    languageSwitcherLabel: 'Idioma do pacote',
    splashTagline: 'Curadoria Digital de Casting',
    defaultDocumentTitle: 'Pacote de Casting | Pose Manager',
    loadingPackage: 'Carregando pacote de casting...',
    packageUnavailableTitle: 'Pacote indisponível',
    packageUnavailableBody:
      'Este link de casting é inválido ou não está mais disponível. Entre em contato com a agência para solicitar um novo link.',
    preparedFor: 'Preparado para',
    heroInstructions:
      'Abra a pasta de qualquer talento para visualizar o material e selecionar suas escolhas.',
    talentFallback: 'Talento',
    talentSingular: 'talento',
    talentPlural: 'talentos',
    openFolder: 'Abrir pasta',
    select: 'Selecionar',
    selected: 'Selecionado',
    selectedOfTotal: (selected, total) => `${selected} de ${total} selecionados`,
    reviewAndSend: 'Revisar e enviar',
    selectTalentsCta: 'Selecionar talentos',
    viewSummaryBtn: 'Seleção enviada • Ver resumo',
    selectionSentBadge: 'Seleção Enviada',
    thankYouPrefix: 'Obrigado! Sua seleção de casting foi enviada para',
    submittedBy: 'Enviado por',
    selectedTalentsHeading: (count) => `Talentos selecionados (${count})`,
    yourNotesHeading: 'Suas observações',
    viewPackageAgain: 'Visualizar pacote novamente',
    sendModalTitle: 'Enviar seleção de casting',
    sendModalSubtitle: (unit) => `Confirme os talentos pré-selecionados para ${unit}.`,
    companyLabel: 'Nome da empresa / marca',
    companyPlaceholder: 'Ex.: Animale, Vogue Brasil...',
    companyRequiredError: 'Por favor, informe o nome da empresa ou marca.',
    notesLabel: 'Observações ou comentários',
    notesOptional: '(opcional)',
    notesPlaceholder:
      'Adicione observações sobre o casting, datas de diária ou comentários para a agência...',
    cancel: 'Cancelar',
    sending: 'Enviando...',
    sendSelection: 'Enviar seleção',
    selectAtLeastOneError: 'Selecione pelo menos um talento antes de enviar.',
    selectionSentToast: 'Seleção enviada para a agência.',
    selectionSendErrorToast:
      'Não foi possível enviar sua seleção. Tente novamente.',
    removeTalentAria: (name) => `Remover ${name}`,
    closeAria: 'Fechar',
    mediaFormatTabsAria: 'Abas de formatos de mídia',
    emptyFolderTyped: (plural) => `Ainda não há ${plural} disponíveis nesta pasta.`,
    emptyFolderGeneric: 'Ainda não há mídias disponíveis nesta pasta.',
    viewGallery: 'Ver galeria',
    imageUnavailable: 'Imagem indisponível',
    imageCounter: (idx, total) => `Imagem ${idx} de ${total}`,
    spread: 'Dupla',
    front: 'Frente',
    back: 'Verso',
    previousAria: 'Anterior',
    nextAria: 'Próxima',
    zoomOutAria: 'Diminuir zoom',
    zoomInAria: 'Aumentar zoom',
    resetZoomAria: 'Resetar zoom (100%)',
    swipeHint: (idx, total) => `Deslize para os lados para navegar (${idx}/${total})`,
    poweredBy: 'Powered by Pose Manager',
    typeMeta: {
      COMPO: {
        badge: 'PACOTE COMPO',
        tabLabel: 'Composites',
        shortLabel: 'Compo',
        subtitle: 'Composites',
        singular: 'composite',
        plural: 'composites',
      },
      MODELS: {
        badge: 'PACOTE MODELS',
        tabLabel: 'Portfólio',
        shortLabel: 'Portfólio',
        subtitle: 'Portfólios completos',
        singular: 'foto',
        plural: 'fotos',
      },
      POLA: {
        badge: 'PACOTE POLA',
        tabLabel: 'Polas',
        shortLabel: 'Polas',
        subtitle: 'Polas de estúdio / Digitais',
        singular: 'pola',
        plural: 'polas',
      },
    },
  },
  'en-US': {
    languageSwitcherLabel: 'Package language',
    splashTagline: 'Digital Casting Curation',
    defaultDocumentTitle: 'Casting Package | Pose Manager',
    loadingPackage: 'Loading casting package...',
    packageUnavailableTitle: 'Package unavailable',
    packageUnavailableBody:
      'This casting link is invalid or is no longer available. Please contact the agency for a new link.',
    preparedFor: 'Prepared for',
    heroInstructions:
      'Open any talent folder to review their media and select your casting picks.',
    talentFallback: 'Talent',
    talentSingular: 'talent',
    talentPlural: 'talents',
    openFolder: 'Open folder',
    select: 'Select',
    selected: 'Selected',
    selectedOfTotal: (selected, total) => `${selected} of ${total} selected`,
    reviewAndSend: 'Review & Send',
    selectTalentsCta: 'Select talents',
    viewSummaryBtn: 'Selection Sent • View Summary',
    selectionSentBadge: 'Selection Sent',
    thankYouPrefix: 'Thank you! Your casting selection has been sent to',
    submittedBy: 'Submitted by',
    selectedTalentsHeading: (count) => `Selected Talents (${count})`,
    yourNotesHeading: 'Your Notes',
    viewPackageAgain: 'View Package Again',
    sendModalTitle: 'Send Casting Selection',
    sendModalSubtitle: (unit) => `Confirm your shortlisted talents for ${unit}.`,
    companyLabel: 'Company / Brand Name',
    companyPlaceholder: 'e.g., Animale, Vogue Brasil...',
    companyRequiredError: 'Please enter your company or brand name.',
    notesLabel: 'Notes or Feedback',
    notesOptional: '(optional)',
    notesPlaceholder:
      'Add casting notes, shoot dates, or feedback for the agency...',
    cancel: 'Cancel',
    sending: 'Sending...',
    sendSelection: 'Send Selection',
    selectAtLeastOneError: 'Please select at least one talent before sending.',
    selectionSentToast: 'Selection sent to the agency.',
    selectionSendErrorToast: 'Unable to send your selection. Please try again.',
    removeTalentAria: (name) => `Remove ${name}`,
    closeAria: 'Close',
    mediaFormatTabsAria: 'Media format tabs',
    emptyFolderTyped: (plural) => `No ${plural} available in this folder yet.`,
    emptyFolderGeneric: 'No media available in this folder yet.',
    viewGallery: 'View gallery',
    imageUnavailable: 'Image unavailable',
    imageCounter: (idx, total) => `Image ${idx} of ${total}`,
    spread: 'Spread',
    front: 'Front',
    back: 'Back',
    previousAria: 'Previous',
    nextAria: 'Next',
    zoomOutAria: 'Zoom out',
    zoomInAria: 'Zoom in',
    resetZoomAria: 'Reset zoom (100%)',
    swipeHint: (idx, total) => `Swipe left or right to browse (${idx}/${total})`,
    poweredBy: 'Powered by Pose Manager',
    typeMeta: {
      COMPO: {
        badge: 'COMPO PACKAGE',
        tabLabel: 'Composites',
        shortLabel: 'Compo',
        subtitle: 'Composite Cards',
        singular: 'composite',
        plural: 'composites',
      },
      MODELS: {
        badge: 'MODELS PACKAGE',
        tabLabel: 'Portfolio',
        shortLabel: 'Portfolio',
        subtitle: 'Full Portfolios',
        singular: 'photo',
        plural: 'photos',
      },
      POLA: {
        badge: 'POLA PACKAGE',
        tabLabel: 'Polas',
        shortLabel: 'Polas',
        subtitle: 'Studio Digitals / Polaroids',
        singular: 'digital',
        plural: 'digitals',
      },
    },
  },
  'es-419': {
    languageSwitcherLabel: 'Idioma del paquete',
    splashTagline: 'Curaduría Digital de Casting',
    defaultDocumentTitle: 'Paquete de Casting | Pose Manager',
    loadingPackage: 'Cargando paquete de casting...',
    packageUnavailableTitle: 'Paquete no disponible',
    packageUnavailableBody:
      'Este enlace de casting no es válido o ya no está disponible. Ponte en contacto con la agencia para solicitar un nuevo enlace.',
    preparedFor: 'Preparado para',
    heroInstructions:
      'Abre la carpeta de cualquier talento para revisar su material y elegir tus seleccionados.',
    talentFallback: 'Talento',
    talentSingular: 'talento',
    talentPlural: 'talentos',
    openFolder: 'Abrir carpeta',
    select: 'Seleccionar',
    selected: 'Seleccionado',
    selectedOfTotal: (selected, total) => `${selected} de ${total} seleccionados`,
    reviewAndSend: 'Revisar y enviar',
    selectTalentsCta: 'Seleccionar talentos',
    viewSummaryBtn: 'Selección enviada • Ver resumen',
    selectionSentBadge: 'Selección Enviada',
    thankYouPrefix: '¡Gracias! Tu selección de casting ha sido enviada a',
    submittedBy: 'Enviado por',
    selectedTalentsHeading: (count) => `Talentos seleccionados (${count})`,
    yourNotesHeading: 'Tus comentarios',
    viewPackageAgain: 'Ver paquete de nuevo',
    sendModalTitle: 'Enviar selección de casting',
    sendModalSubtitle: (unit) => `Confirma los talentos preseleccionados para ${unit}.`,
    companyLabel: 'Nombre de la empresa / marca',
    companyPlaceholder: 'Ej.: Animale, Vogue Brasil...',
    companyRequiredError: 'Por favor, ingresa el nombre de la empresa o marca.',
    notesLabel: 'Notas o comentarios',
    notesOptional: '(opcional)',
    notesPlaceholder:
      'Agrega notas del casting, fechas de rodaje o comentarios para la agencia...',
    cancel: 'Cancelar',
    sending: 'Enviando...',
    sendSelection: 'Enviar selección',
    selectAtLeastOneError: 'Selecciona al menos un talento antes de enviar.',
    selectionSentToast: 'Selección enviada a la agencia.',
    selectionSendErrorToast:
      'No fue posible enviar tu selección. Inténtalo de nuevo.',
    removeTalentAria: (name) => `Quitar a ${name}`,
    closeAria: 'Cerrar',
    mediaFormatTabsAria: 'Pestañas de formatos de medios',
    emptyFolderTyped: (plural) => `Aún no hay ${plural} disponibles en esta carpeta.`,
    emptyFolderGeneric: 'Aún no hay material disponible en esta carpeta.',
    viewGallery: 'Ver galería',
    imageUnavailable: 'Imagen no disponible',
    imageCounter: (idx, total) => `Imagen ${idx} de ${total}`,
    spread: 'Doble',
    front: 'Frente',
    back: 'Reverso',
    previousAria: 'Anterior',
    nextAria: 'Siguiente',
    zoomOutAria: 'Alejar',
    zoomInAria: 'Acercar',
    resetZoomAria: 'Restablecer zoom (100%)',
    swipeHint: (idx, total) => `Desliza a los lados para navegar (${idx}/${total})`,
    poweredBy: 'Powered by Pose Manager',
    typeMeta: {
      COMPO: {
        badge: 'PAQUETE COMPO',
        tabLabel: 'Composites',
        shortLabel: 'Compo',
        subtitle: 'Composites',
        singular: 'composite',
        plural: 'composites',
      },
      MODELS: {
        badge: 'PAQUETE MODELS',
        tabLabel: 'Portafolio',
        shortLabel: 'Portafolio',
        subtitle: 'Portafolios completos',
        singular: 'foto',
        plural: 'fotos',
      },
      POLA: {
        badge: 'PAQUETE POLA',
        tabLabel: 'Polas',
        shortLabel: 'Polas',
        subtitle: 'Polas de estudio / Digitales',
        singular: 'pola',
        plural: 'polas',
      },
    },
  },
};

export function getPackageViewerCopy(language = 'en-US') {
  const normalized = normalizePackageLanguage(language, 'en-US');
  return PACKAGE_VIEWER_COPY[normalized] || PACKAGE_VIEWER_COPY['en-US'];
}

export function formatLocalizedPackageDate(value, language = 'en-US') {
  if (!value) return '';
  try {
    const date = typeof value.toDate === 'function' ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const locale = normalizePackageLanguage(language, 'en-US');
    return date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function getLocalizedMediaLabel(media, index, packageType, language = 'en-US') {
  const lang = normalizePackageLanguage(language, 'en-US');
  const rawLabel = String(
    media?.compositeName || media?.name || media?.title || media?.label || ''
  ).trim();

  if (!rawLabel) {
    if (packageType === 'COMPO') return `Composite #${index + 1}`;
    if (packageType === 'POLA') {
      if (lang === 'pt-BR') return `Pola Estúdio #${index + 1}`;
      if (lang === 'es-419') return `Pola de Estudio #${index + 1}`;
      return `Studio Digital #${index + 1}`;
    }
    if (lang === 'en-US') return `Photo #${index + 1}`;
    return `Foto #${index + 1}`;
  }

  if (/^pola\s+est[uú]dio\s*#?(\d+)$/i.test(rawLabel)) {
    if (lang === 'pt-BR') return rawLabel;
    if (lang === 'es-419') {
      return rawLabel.replace(/^pola\s+est[uú]dio/i, 'Pola de Estudio');
    }
    return rawLabel.replace(/^pola\s+est[uú]dio/i, 'Studio Digital');
  }

  if (/^foto\s*#?(\d+)$/i.test(rawLabel)) {
    if (lang === 'en-US') return rawLabel.replace(/^foto/i, 'Photo');
    return rawLabel;
  }

  if (/^n[aã]o selecionadas$/i.test(rawLabel)) {
    if (lang === 'pt-BR') return 'Não selecionadas';
    if (lang === 'es-419') return 'Otras fotos';
    return 'Selected Outtakes';
  }

  if (lang === 'pt-BR') {
    return rawLabel;
  }

  if (lang === 'es-419') {
    return rawLabel
      .replace(/Editorial Cl[aá]ssico/gi, 'Editorial Clásico')
      .replace(/Editorial Assim[eé]trico/gi, 'Editorial Asimétrico')
      .replace(/Comercial\s*\/\s*Versatilidade/gi, 'Comercial / Versatilidad');
  }

  return rawLabel
    .replace(/Editorial Cl[aá]ssico/gi, 'Classic Editorial')
    .replace(/Editorial Assim[eé]trico/gi, 'Asymmetric Editorial')
    .replace(/Comercial\s*\/\s*Versatilidade/gi, 'Commercial Grid')
    .replace(/Comercial/gi, 'Commercial');
}

export function translateCategoryForPackageLanguage(raw, language = 'en-US') {
  const lang = normalizePackageLanguage(language, 'en-US');
  if (lang === 'pt-BR') return translateCategoryToPortuguese(raw);
  if (lang === 'es-419') return translateCategoryToSpanish(raw);
  return translateCategoryToEnglish(raw);
}
