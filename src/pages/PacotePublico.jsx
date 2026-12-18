import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Send,
  Sparkles,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import ThemeToggle from '../components/ThemeToggle';
import SmartImage from '../components/ui/SmartImage';
import LightboxZoomControls from '../components/ui/LightboxZoomControls';
import { useImageZoom } from '../hooks/useImageZoom';
import {
  PACKAGE_LANGUAGE_OPTIONS,
  getPackageByToken,
  getPackageTypes,
  getTalentMediaByType,
  isPackageTrashExpired,
  normalizePackageLanguage,
  submitClientPackageSelection,
} from '../services/packagesService';
import { stripEmojis } from '../utils/fichaValidation';
import { toBrazilianTitleCase } from '../utils/textFormatters';
import {
  UNIT_PRESETS,
  buildCompositeSpecs,
} from '../utils/compositeMeasurements';
import {
  formatLocalizedPackageDate,
  getLocalizedMediaLabel,
  getPackageViewerCopy,
  translateCategoryForPackageLanguage,
} from '../utils/packageViewerI18n';

const PACKAGE_TYPE_ICONS = {
  COMPO: Layers,
  MODELS: ImageIcon,
  POLA: Sparkles,
};

const CASTING_SPEC_IDS = new Set([
  'height',
  'bust',
  'waist',
  'hips',
  'dress',
  'shoes',
  'eyes',
  'hair',
]);

function getLocalizedCountLabel(count, singular, plural) {
  const safeCount = Number(count) || 0;
  return `${safeCount} ${safeCount === 1 ? singular : plural}`;
}

function formatTalentDisplayName(rawName, fallback = 'Talent') {
  return toBrazilianTitleCase(rawName) || fallback;
}

function buildPublicCastingSpecs(talentSnapshot, language = 'en-US') {
  const normalizedLanguage = normalizePackageLanguage(language, 'en-US');
  const unitConfig =
    normalizedLanguage === 'pt-BR' ? UNIT_PRESETS.metric : UNIT_PRESETS.dual;
  const measurements = talentSnapshot?.measurements || {};
  const adaptedTalent = {
    overview: { info: measurements },
    personal: {
      gender: measurements.genero || talentSnapshot?.genero || '',
    },
    category: measurements.categoria || '',
  };
  const { allSpecs } = buildCompositeSpecs(adaptedTalent, unitConfig, normalizedLanguage);
  return allSpecs.filter((spec) => CASTING_SPEC_IDS.has(spec.id));
}

export default function PacotePublico() {
  const { token } = useParams();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [pkg, setPkg] = useState(null);
  const [activeLanguage, setActiveLanguage] = useState('en-US');
  const [notFound, setNotFound] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [clientContactName, setClientContactName] = useState('');
  const [clientNote, setClientNote] = useState('');
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [companyNameError, setCompanyNameError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedState, setSubmittedState] = useState(null);
  const [viewingAgain, setViewingAgain] = useState(false);
  const [toast, setToast] = useState(null);

  const [activeFolderTalent, setActiveFolderTalent] = useState(null);
  const [activeFolderType, setActiveFolderType] = useState('MODELS');
  const [lightboxState, setLightboxState] = useState(null); // { items, index, talentName, mediaType, side: 'spread' | 'front' | 'back' }

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashFading(true), 1150);
    const hideTimer = setTimeout(() => setShowSplash(false), 1500);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadPackage = async () => {
      setLoading(true);
      try {
        const result = await getPackageByToken(token);
        if (!active) return;
        if (
          !result.exists ||
          !result.pkg ||
          result.pkg.isDeleted === true ||
          isPackageTrashExpired(result.pkg)
        ) {
          setNotFound(true);
          setPkg(null);
        } else {
          setPkg(result.pkg);
          setActiveLanguage(normalizePackageLanguage(result.pkg.language, 'en-US'));
          setNotFound(false);
          if (result.pkg.clientSelection) {
            setSubmittedState(result.pkg.clientSelection);
            setSelectedIds(result.pkg.clientSelection.selectedTalentIds || []);
          } else if (result.pkg.clientName) {
            setClientContactName(stripEmojis(result.pkg.clientName).trim());
          }
        }
      } catch (err) {
        console.error('Error loading casting package:', err);
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPackage();
    return () => {
      active = false;
    };
  }, [token]);

  const agencyUnit = pkg?.agencyUnit || 'ÉVORA MODELS';
  const copy = useMemo(() => getPackageViewerCopy(activeLanguage), [activeLanguage]);

  useEffect(() => {
    if (pkg?.title) {
      document.title = `${pkg.title} — ${agencyUnit} | Pose Manager`;
    } else {
      document.title = copy.defaultDocumentTitle;
    }
  }, [pkg?.title, agencyUnit, copy.defaultDocumentTitle]);

  const packageTypes = useMemo(() => getPackageTypes(pkg), [pkg]);
  const isMultiType = packageTypes.length > 1;
  const localizedTypeMetaMap = useMemo(() => {
    const map = {};
    Object.keys(PACKAGE_TYPE_ICONS).forEach((key) => {
      map[key] = {
        ...(copy.typeMeta[key] || {}),
        icon: PACKAGE_TYPE_ICONS[key],
      };
    });
    return map;
  }, [copy]);
  const primaryTypeMeta = useMemo(
    () => localizedTypeMetaMap[packageTypes[0]] || localizedTypeMetaMap.MODELS,
    [localizedTypeMetaMap, packageTypes]
  );

  const handleOpenTalentFolder = (talent) => {
    setActiveFolderTalent(talent);
    setActiveFolderType(packageTypes[0] || 'MODELS');
  };

  const talents = useMemo(() => (Array.isArray(pkg?.talents) ? pkg.talents : []), [pkg?.talents]);

  const selectedTalents = useMemo(
    () => talents.filter((t) => selectedIds.includes(t.talentId)),
    [talents, selectedIds]
  );

  const toggleTalentSelection = (talentId) => {
    if (submittedState) return;
    setSelectedIds((prev) =>
      prev.includes(talentId) ? prev.filter((id) => id !== talentId) : [...prev, talentId]
    );
  };

  const handleOpenSendModal = () => {
    if (submittedState || selectedIds.length === 0) return;
    setCompanyNameError('');
    setIsSendModalOpen(true);
  };

  const handleSubmitSelection = async (e) => {
    e.preventDefault();
    if (submittedState || submitting) return;

    if (selectedIds.length === 0) {
      showToast(copy.selectAtLeastOneError, 'error');
      return;
    }

    const cleanCompany = stripEmojis(clientContactName).trim();
    if (!cleanCompany) {
      setCompanyNameError(copy.companyRequiredError);
      return;
    }

    const cleanNote = stripEmojis(clientNote).trim();
    const selectedTalentNames = selectedTalents.map((t) =>
      formatTalentDisplayName(t.nomeArtistico, copy.talentFallback)
    );

    setSubmitting(true);
    try {
      await submitClientPackageSelection(token, {
        selectedTalentIds: selectedIds,
        selectedTalentNames,
        clientNote: cleanNote,
        clientContactName: cleanCompany,
        clientCompanyName: cleanCompany,
      });
      const localSelection = {
        selectedTalentIds: selectedIds,
        selectedTalentNames,
        clientNote: cleanNote,
        clientContactName: cleanCompany,
        clientCompanyName: cleanCompany,
        submittedAt: new Date().toISOString(),
      };
      setSubmittedState(localSelection);
      setIsSendModalOpen(false);
      setCompanyNameError('');
      setViewingAgain(false);
      showToast(copy.selectionSentToast, 'success');
    } catch (err) {
      console.error('Error submitting client selection:', err);
      showToast(copy.selectionSendErrorToast, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resolveDefaultCompositeSide = (item) => {
    if (!item) return 'spread';
    if (item.url || (item.frontUrl && item.backUrl)) return 'spread';
    if (item.frontUrl) return 'front';
    if (item.backUrl) return 'back';
    return 'spread';
  };

  const openMediaLightbox = (
    talent,
    startIndex = 0,
    mediaType = packageTypes[0] || 'MODELS',
    explicitItems = null
  ) => {
    const items = Array.isArray(explicitItems)
      ? explicitItems
      : Array.isArray(talent.mediaItems)
      ? talent.mediaItems
      : [];
    if (items.length === 0) return;
    const first = items[startIndex] || items[0];
    setLightboxState({
      items,
      index: startIndex,
      talentName: formatTalentDisplayName(talent.nomeArtistico, copy.talentFallback),
      mediaType,
      side: resolveDefaultCompositeSide(first),
    });
  };

  const navigateLightbox = (direction) => {
    setLightboxState((prev) => {
      if (!prev || !Array.isArray(prev.items) || prev.items.length <= 1) {
        return prev;
      }
      const len = prev.items.length;
      const nextIdx = (prev.index + direction + len) % len;
      const nextItem = prev.items[nextIdx];
      return {
        ...prev,
        index: nextIdx,
        side: resolveDefaultCompositeSide(nextItem),
      };
    });
  };

  useEffect(() => {
    if (!lightboxState) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxState(null);
      } else if (e.key === 'ArrowLeft') {
        navigateLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        navigateLightbox(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxState]);

  const activeLightboxItem = lightboxState ? lightboxState.items[lightboxState.index] : null;
  const activeLightboxUrl = useMemo(() => {
    if (!activeLightboxItem || !lightboxState) return '';
    if (lightboxState.side === 'front' && activeLightboxItem.frontUrl) return activeLightboxItem.frontUrl;
    if (lightboxState.side === 'back' && activeLightboxItem.backUrl) return activeLightboxItem.backUrl;
    return activeLightboxItem.url || activeLightboxItem.frontUrl || activeLightboxItem.backUrl || '';
  }, [activeLightboxItem, lightboxState]);

  const {
    scale: lightboxScale,
    zoomPercent: lightboxZoomPercent,
    isZoomed: isLightboxZoomed,
    isDragging: isLightboxDragging,
    containerRef: lightboxContainerRef,
    contentRef: lightboxContentRef,
    zoomIn: zoomInLightbox,
    zoomOut: zoomOutLightbox,
    resetZoom: resetLightboxZoom,
    viewportProps: lightboxViewportProps,
    contentStyle: lightboxContentStyle,
  } = useImageZoom({
    enabled: Boolean(lightboxState && activeLightboxItem),
    resetKey: lightboxState
      ? `${lightboxState.index}|${lightboxState.side}|${activeLightboxUrl}`
      : 'closed',
    canSwipe: Boolean(lightboxState && lightboxState.items.length > 1),
    onSwipePrev: () => navigateLightbox(-1),
    onSwipeNext: () => navigateLightbox(1),
  });

  const showConfirmationScreen = Boolean(submittedState && !viewingAgain);

  return (
    <div
      className={`min-h-screen w-full overflow-x-clip transition-colors ${
        isLight ? 'bg-[#F4F4F5] text-zinc-900' : 'bg-[#09090B] text-zinc-100'
      }`}
    >
      {/* Commercial Splash Intro with Management.svg */}
      {showSplash && (
        <div
          className={`fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#09090B] theme-dark-preserve px-6 transition-opacity duration-300 ${
            splashFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          aria-hidden={splashFading}
        >
          <div className="flex flex-col items-center text-center animate-fade-in">
            <img
              src="/Management.svg"
              alt="Pose Manager"
              className="h-14 sm:h-16 w-auto object-contain mb-5 select-none"
            />
            <div className="w-12 h-px bg-zinc-700 mb-4" />
            <p className="text-[11px] sm:text-xs uppercase tracking-[0.28em] text-zinc-400 font-medium">
              {copy.splashTagline} • {agencyUnit}
            </p>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-4 sm:left-auto right-4 z-[90] max-w-[calc(100vw-2rem)] sm:max-w-sm">
          <div
            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium shadow-2xl ${
              toast.type === 'error'
                ? 'bg-red-950/95 border-red-700/70 text-red-100'
                : toast.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-700/70 text-emerald-100'
                : isLight
                ? 'bg-white border-zinc-200 text-zinc-900'
                : 'bg-[#141417] border-[#27272A] text-zinc-100'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* Top Editorial Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isLight ? 'bg-white/90 border-zinc-200' : 'bg-[#09090B]/90 border-[#27272A]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center h-11 sm:h-14 overflow-hidden shrink-0">
              <img
                src="/evora_models.svg"
                alt={agencyUnit}
                className={`h-[74px] sm:h-[92px] min-w-[148px] sm:min-w-[184px] w-auto object-contain shrink-0 select-none translate-y-[4px] sm:translate-y-[5px] ${
                  isLight ? '' : 'brightness-0 invert'
                }`}
              />
            </div>
            {pkg &&
              (isMultiType ? (
                <div className="hidden sm:flex items-center gap-1.5">
                  {packageTypes.map((t) => (
                    <span
                      key={t}
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                        isLight
                          ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                          : 'bg-[#141417] border-[#27272A] text-zinc-300'
                      }`}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                    isLight
                      ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                      : 'bg-[#141417] border-[#27272A] text-zinc-300'
                  }`}
                >
                  {primaryTypeMeta.badge}
                </span>
              ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {pkg && (
              <span className="hidden lg:inline-block text-xs text-zinc-400">
                {copy.preparedFor}{' '}
                <strong className={isLight ? 'text-zinc-900' : 'text-zinc-100'}>
                  {pkg.clientName}
                </strong>
              </span>
            )}
            <div
              role="group"
              aria-label={copy.languageSwitcherLabel}
              className={`inline-flex items-center p-0.5 rounded-xl border ${
                isLight
                  ? 'bg-zinc-100 border-zinc-200'
                  : 'bg-[#141417] border-[#27272A]'
              }`}
            >
              {PACKAGE_LANGUAGE_OPTIONS.map((langOpt) => {
                const isCurrent = activeLanguage === langOpt.id;
                return (
                  <button
                    key={langOpt.id}
                    type="button"
                    aria-pressed={isCurrent}
                    title={langOpt.label}
                    onClick={() => setActiveLanguage(langOpt.id)}
                    className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-semibold tracking-wider transition-colors cursor-pointer ${
                      isCurrent
                        ? isLight
                          ? 'theme-dark-preserve bg-zinc-900 text-white shadow-sm'
                          : 'bg-[#FAFAFA] text-[#09090B] shadow-sm'
                        : isLight
                        ? 'text-zinc-600 hover:text-zinc-900'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {langOpt.shortLabel}
                  </button>
                );
              })}
            </div>
            <ThemeToggle locale={activeLanguage} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
        {loading ? (
          <div className="py-28 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <Loader2 size={24} className="animate-spin" />
            <p className="text-sm">{copy.loadingPackage}</p>
          </div>
        ) : notFound || !pkg ? (
          <div
            className={`max-w-lg mx-auto my-16 rounded-2xl border p-8 text-center ${
              isLight ? 'bg-white border-zinc-200' : 'bg-[#141417] border-[#27272A]'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-2xl border mx-auto mb-4 flex items-center justify-center ${
                isLight ? 'bg-zinc-100 border-zinc-200 text-zinc-700' : 'bg-zinc-900 border-[#27272A] text-zinc-300'
              }`}
            >
              <Lock size={20} />
            </div>
            <h1 className="text-xl font-semibold">{copy.packageUnavailableTitle}</h1>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              {copy.packageUnavailableBody}
            </p>
          </div>
        ) : showConfirmationScreen ? (
          <div
            className={`max-w-2xl mx-auto my-8 rounded-2xl border p-6 sm:p-8 ${
              isLight ? 'bg-white border-zinc-200' : 'bg-[#141417] border-[#27272A]'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 size={20} />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                  {copy.selectionSentBadge}
                </span>
                <h1 className="text-xl sm:text-2xl font-semibold mt-0.5">
                  {pkg.title}
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  {copy.thankYouPrefix} {agencyUnit}.
                  {(submittedState?.clientCompanyName || submittedState?.clientContactName) && (
                    <span className="ml-1">
                      {copy.submittedBy}{' '}
                      <strong className={isLight ? 'text-zinc-900' : 'text-zinc-200'}>
                        {submittedState.clientCompanyName || submittedState.clientContactName}
                      </strong>
                      .
                    </span>
                  )}
                  {submittedState?.submittedAt && (
                    <span className="ml-1.5 text-zinc-500">
                      ({formatLocalizedPackageDate(submittedState.submittedAt, activeLanguage)})
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-800/40">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                {copy.selectedTalentsHeading(submittedState.selectedTalentIds?.length || 0)}
              </p>
              <div className="flex flex-wrap gap-2">
                {(submittedState.selectedTalentNames || []).map((name, idx) => (
                  <span
                    key={`${name}-${idx}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    <Check size={12} />
                    {formatTalentDisplayName(name, copy.talentFallback)}
                  </span>
                ))}
              </div>
              {submittedState.clientNote && (
                <div
                  className={`mt-4 rounded-xl border p-3.5 text-sm ${
                    isLight
                      ? 'bg-zinc-50 border-zinc-200 text-zinc-700'
                      : 'bg-zinc-900/60 border-[#27272A] text-zinc-300'
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400 mb-1 font-medium">
                    {copy.yourNotesHeading}
                  </p>
                  <p>{submittedState.clientNote}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingAgain(true)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium border transition ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-800 hover:bg-zinc-200'
                    : 'bg-zinc-900 border-[#27272A] text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                {copy.viewPackageAgain}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Package Hero Header */}
            <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {isMultiType ? (
                    packageTypes.map((t) => {
                      const meta = localizedTypeMetaMap[t] || localizedTypeMetaMap.MODELS;
                      const TypeIcon = meta.icon;
                      return (
                        <span
                          key={t}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${
                            isLight
                              ? 'bg-white border-zinc-200 text-zinc-800'
                              : 'bg-[#141417] border-[#27272A] text-zinc-200'
                          }`}
                        >
                          <TypeIcon size={12} />
                          {t}
                        </span>
                      );
                    })
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${
                        isLight
                          ? 'bg-white border-zinc-200 text-zinc-800'
                          : 'bg-[#141417] border-[#27272A] text-zinc-200'
                      }`}
                    >
                      <primaryTypeMeta.icon size={12} />
                      {primaryTypeMeta.badge}
                    </span>
                  )}
                  <span className="text-xs text-zinc-400">
                    {packageTypes
                      .map((t) => localizedTypeMetaMap[t]?.subtitle || t)
                      .join(' + ')}{' '}
                    • {getLocalizedCountLabel(talents.length, copy.talentSingular, copy.talentPlural)}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{pkg.title}</h1>
                <p className="text-sm text-zinc-400 mt-1">
                  {copy.preparedFor}{' '}
                  <span className={isLight ? 'text-zinc-900 font-medium' : 'text-zinc-200 font-medium'}>
                    {pkg.clientName}
                  </span>{' '}
                  • {copy.heroInstructions}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {submittedState && viewingAgain && (
                  <button
                    type="button"
                    onClick={() => setViewingAgain(false)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border self-start ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    {copy.viewSummaryBtn}
                  </button>
                )}
              </div>
            </div>

            {/* Talent Folders Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {talents.map((talent) => {
                const isSelected = selectedIds.includes(talent.talentId);
                const displayName = formatTalentDisplayName(
                  talent.nomeArtistico,
                  copy.talentFallback
                );
                const mediaByType = getTalentMediaByType(talent, packageTypes);
                const mediaCount = packageTypes.reduce(
                  (acc, t) => acc + (mediaByType[t]?.length || 0),
                  0
                );
                const folderSummaryLabel = isMultiType
                  ? packageTypes
                      .map((t) => {
                        const count = mediaByType[t]?.length || 0;
                        const shortLabel = localizedTypeMetaMap[t]?.shortLabel || t;
                        return `${count} ${shortLabel}`;
                      })
                      .join(' • ')
                  : getLocalizedCountLabel(
                      mediaCount,
                      primaryTypeMeta.singular,
                      primaryTypeMeta.plural
                    );
                const specs = buildPublicCastingSpecs(talent, activeLanguage);
                const categoryLocalized = translateCategoryForPackageLanguage(
                  talent.measurements?.categoria,
                  activeLanguage
                );

                return (
                  <div
                    key={talent.talentId}
                    className={`group rounded-2xl border overflow-hidden flex flex-col transition-all ${
                      isSelected
                        ? isLight
                          ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'bg-[#141417] border-emerald-500/70 ring-2 ring-emerald-500/20'
                        : isLight
                        ? 'bg-white border-zinc-200 hover:border-zinc-300'
                        : 'bg-[#141417] border-[#27272A] hover:border-zinc-600'
                    }`}
                  >
                    {/* Cover Photo */}
                    <button
                      type="button"
                      onClick={() => handleOpenTalentFolder(talent)}
                      className="relative aspect-[3/4] w-full overflow-hidden text-left focus:outline-none"
                    >
                      <SmartImage
                        src={talent.coverPhoto}
                        alt={displayName}
                        fallbackAriaLabel={copy.imageUnavailable}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />

                      {/* Media count badge */}
                      <span
                        title={folderSummaryLabel}
                        className="photo-overlay-badge absolute top-3 left-3 max-w-[calc(100%-6.25rem)] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium backdrop-blur-md"
                      >
                        <FolderOpen size={12} className="shrink-0" />
                        <span className="truncate">{folderSummaryLabel}</span>
                      </span>

                      {isSelected && (
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500 text-zinc-950 shadow">
                          <Check size={12} />
                          {copy.selected}
                        </span>
                      )}

                      <div className="theme-dark-preserve absolute bottom-3 left-3 right-3 text-left">
                        <p className="text-lg font-semibold leading-tight truncate !text-white drop-shadow-sm">
                          {displayName}
                        </p>
                        {(talent.codigo || categoryLocalized) && (
                          <p className="text-[11px] !text-zinc-200 mt-0.5 truncate drop-shadow-sm">
                            {[talent.codigo, categoryLocalized].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                    </button>

                    {/* Measurements & Actions */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                        {specs.slice(0, 6).map((spec) => (
                          <div
                            key={spec.id}
                            className="min-w-0 truncate"
                            title={`${spec.label} ${spec.value}`}
                          >
                            <span className="text-zinc-400 uppercase tracking-wider text-[10px]">
                              {spec.label}{' '}
                            </span>
                            <span className="font-medium">{spec.value}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/30">
                        <button
                          type="button"
                          onClick={() => handleOpenTalentFolder(talent)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition ${
                            isLight
                              ? 'bg-zinc-100 border-zinc-200 text-zinc-800 hover:bg-zinc-200'
                              : 'bg-zinc-900 border-[#27272A] text-zinc-200 hover:bg-zinc-800'
                          }`}
                        >
                          <FolderOpen size={13} />
                          {copy.openFolder}
                        </button>

                        {!submittedState && (
                          <button
                            type="button"
                            onClick={() => toggleTalentSelection(talent.talentId)}
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                              isSelected
                                ? 'bg-emerald-500 border-emerald-500 text-zinc-950 hover:bg-emerald-400'
                                : isLight
                                ? 'theme-dark-preserve bg-zinc-900 border-zinc-900 text-white hover:bg-zinc-800'
                                : 'bg-zinc-100 border-zinc-100 text-zinc-950 hover:bg-zinc-200'
                            }`}
                          >
                            {isSelected ? <Check size={13} /> : <User size={13} />}
                            {isSelected ? copy.selected : copy.select}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Discreet Footer Credit */}
        {!loading && !notFound && pkg && (
          <footer className="mt-14 pt-6 border-t border-zinc-800/30 text-center">
            <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">
              {copy.poweredBy}
            </p>
          </footer>
        )}
      </main>

      {/* Slim Single-Line Floating Selection Dock */}
      {!loading && !notFound && pkg && !submittedState && (
        <div className="fixed bottom-0 inset-x-0 z-40 px-3 sm:px-4 pb-3 pt-1 pointer-events-none">
          <div
            className={`pointer-events-auto max-w-xl mx-auto px-4 py-3 rounded-2xl border backdrop-blur-md flex items-center justify-between gap-3 shadow-2xl ${
              isLight
                ? 'bg-white/95 border-zinc-200 shadow-zinc-900/10'
                : 'bg-[#141417]/95 border-[#27272A] shadow-black/60'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-full text-xs font-bold shrink-0 ${
                  selectedIds.length > 0
                    ? 'bg-emerald-500 text-zinc-950'
                    : isLight
                    ? 'bg-zinc-200 text-zinc-700'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {selectedIds.length}
              </span>
              <span className="text-xs sm:text-sm font-medium truncate">
                {copy.selectedOfTotal(selectedIds.length, talents.length)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleOpenSendModal}
              disabled={selectedIds.length === 0}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold shrink-0 transition ${
                selectedIds.length > 0
                  ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 cursor-pointer'
                  : isLight
                  ? 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed'
                  : 'bg-zinc-900 text-zinc-500 border border-[#27272A] cursor-not-allowed'
              }`}
            >
              <Send size={14} />
              {selectedIds.length > 0 ? copy.reviewAndSend : copy.selectTalentsCta}
            </button>
          </div>
        </div>
      )}

      {/* Send Casting Selection Modal */}
      {isSendModalOpen && !submittedState && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => !submitting && setIsSendModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-casting-modal-title"
        >
          <form
            onSubmit={handleSubmitSelection}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[90vh] rounded-2xl border overflow-hidden flex flex-col shadow-2xl ${
              isLight
                ? 'bg-white border-zinc-200 text-zinc-900'
                : 'bg-[#141417] border-[#27272A] text-zinc-100'
            }`}
          >
            {/* Modal Header */}
            <div
              className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${
                isLight ? 'border-zinc-200' : 'border-[#27272A]'
              }`}
            >
              <div className="min-w-0">
                <h2 id="send-casting-modal-title" className="text-lg font-semibold leading-tight">
                  {copy.sendModalTitle}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  {copy.sendModalSubtitle(agencyUnit)}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsSendModalOpen(false)}
                aria-label={copy.closeAria}
                className={`p-2 rounded-xl border transition shrink-0 ${
                  isLight
                    ? 'border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    : 'border-[#27272A] text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Selected Talents Summary Strip */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  {copy.selectedTalentsHeading(selectedTalents.length)}
                </p>
                <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto pr-1">
                  {selectedTalents.map((talent) => {
                    const displayName = formatTalentDisplayName(
                      talent.nomeArtistico,
                      copy.talentFallback
                    );
                    return (
                      <span
                        key={talent.talentId}
                        className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-medium border ${
                          isLight
                            ? 'bg-zinc-100 border-zinc-200 text-zinc-800'
                            : 'bg-zinc-900 border-[#27272A] text-zinc-200'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full overflow-hidden flex items-center justify-center shrink-0 ${
                            isLight ? 'bg-zinc-200 text-zinc-700' : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          {talent.coverPhoto ? (
                            <SmartImage
                              src={talent.coverPhoto}
                              alt={displayName}
                              fallbackAriaLabel={copy.imageUnavailable}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <User size={11} />
                          )}
                        </span>
                        <span className="truncate max-w-[140px]">{displayName}</span>
                        {selectedTalents.length > 1 && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => toggleTalentSelection(talent.talentId)}
                            aria-label={copy.removeTalentAria(displayName)}
                            className="ml-0.5 text-zinc-400 hover:text-zinc-200 transition"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Company / Brand Name * */}
              <div>
                <label
                  htmlFor="casting-company-name"
                  className="block text-xs font-semibold mb-1.5"
                >
                  {copy.companyLabel} <span className="text-red-400">*</span>
                </label>
                <input
                  id="casting-company-name"
                  type="text"
                  value={clientContactName}
                  onChange={(e) => {
                    const sanitized = stripEmojis(e.target.value);
                    setClientContactName(sanitized);
                    if (companyNameError && sanitized.trim()) {
                      setCompanyNameError('');
                    }
                  }}
                  placeholder={copy.companyPlaceholder}
                  className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl border text-base sm:text-sm focus:outline-none transition ${
                    companyNameError
                      ? 'border-red-500 focus:border-red-500'
                      : isLight
                      ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                      : 'bg-[#09090B] border-[#27272A] text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500'
                  }`}
                />
                {companyNameError && (
                  <p className="text-xs text-red-400 mt-1.5 font-medium">
                    {companyNameError}
                  </p>
                )}
              </div>

              {/* Notes or Feedback (optional) */}
              <div>
                <label
                  htmlFor="casting-client-notes"
                  className="block text-xs font-semibold mb-1.5"
                >
                  {copy.notesLabel}{' '}
                  <span className="text-zinc-400 font-normal">{copy.notesOptional}</span>
                </label>
                <textarea
                  id="casting-client-notes"
                  rows={3}
                  value={clientNote}
                  onChange={(e) => setClientNote(stripEmojis(e.target.value))}
                  placeholder={copy.notesPlaceholder}
                  className={`w-full min-w-0 px-3.5 py-2.5 rounded-xl border text-base sm:text-sm focus:outline-none resize-none transition ${
                    isLight
                      ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                      : 'bg-[#09090B] border-[#27272A] text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500'
                  }`}
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div
              className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#09090B]/60 border-[#27272A]'
              }`}
            >
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsSendModalOpen(false)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border transition ${
                  isLight
                    ? 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                    : 'bg-zinc-900 border-[#27272A] text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                  submitting ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                } ${
                  isLight
                    ? 'theme-dark-preserve bg-zinc-900 text-white hover:bg-zinc-800'
                    : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                }`}
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                {submitting ? copy.sending : copy.sendSelection}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Talent Folder Modal */}
      {activeFolderTalent && (() => {
        const folderDisplayName = formatTalentDisplayName(
          activeFolderTalent.nomeArtistico,
          copy.talentFallback
        );
        const folderMediaByType = getTalentMediaByType(
          activeFolderTalent,
          packageTypes
        );
        const currentFolderType = packageTypes.includes(activeFolderType)
          ? activeFolderType
          : packageTypes[0] || 'MODELS';
        const currentFolderItems = folderMediaByType[currentFolderType] || [];
        const currentTypeMeta =
          localizedTypeMetaMap[currentFolderType] || localizedTypeMetaMap.MODELS;
        const folderSpecs = buildPublicCastingSpecs(activeFolderTalent, activeLanguage);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
            onClick={() => setActiveFolderTalent(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-[calc(100vw-1.5rem)] sm:w-full max-w-5xl max-h-[90vh] rounded-2xl border overflow-hidden flex flex-col shadow-2xl ${
                isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#141417] border-[#27272A] text-zinc-100'
              }`}
            >
              {/* Folder Header */}
              <div
                className={`px-4 sm:px-5 py-3.5 sm:py-4 border-b space-y-3 ${
                  isLight ? 'border-zinc-200' : 'border-[#27272A]'
                }`}
              >
                <div className="flex items-start sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-semibold truncate">
                        {folderDisplayName}
                      </h2>
                      {isMultiType ? (
                        packageTypes.map((t) => (
                          <span
                            key={t}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                              isLight
                                ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                                : 'bg-zinc-900 border-[#27272A] text-zinc-300'
                            }`}
                          >
                            {t}
                          </span>
                        ))
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                            isLight
                              ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                              : 'bg-zinc-900 border-[#27272A] text-zinc-300'
                          }`}
                        >
                          {currentTypeMeta.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!submittedState && (
                      <button
                        type="button"
                        onClick={() => toggleTalentSelection(activeFolderTalent.talentId)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          selectedIds.includes(activeFolderTalent.talentId)
                            ? 'bg-emerald-500 border-emerald-500 text-zinc-950'
                            : isLight
                            ? 'theme-dark-preserve bg-zinc-900 border-zinc-900 text-white'
                            : 'bg-zinc-100 border-zinc-100 text-zinc-950'
                        }`}
                      >
                        {selectedIds.includes(activeFolderTalent.talentId) ? <Check size={13} /> : <User size={13} />}
                        {selectedIds.includes(activeFolderTalent.talentId) ? copy.selected : copy.select}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveFolderTalent(null)}
                      aria-label={copy.closeAria}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        isLight
                          ? 'border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                          : 'border-[#27272A] text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {folderSpecs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {folderSpecs.map((spec) => (
                      <div
                        key={spec.id}
                        className={`px-2.5 py-1.5 rounded-lg border min-w-0 ${
                          isLight
                            ? 'bg-zinc-50 border-zinc-200'
                            : 'bg-[#09090B]/70 border-[#27272A]'
                        }`}
                      >
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400 leading-none truncate">
                          {spec.label}
                        </p>
                        <p
                          title={spec.value}
                          className={`text-xs font-medium mt-1 truncate ${
                            isLight ? 'text-zinc-900' : 'text-zinc-100'
                          }`}
                        >
                          {spec.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Segregated Type Tabs (shown only for multi-type packages) */}
              {isMultiType && (
                <div
                  role="tablist"
                  aria-label={copy.mediaFormatTabsAria}
                  className={`px-5 py-2.5 border-b flex items-center gap-2 overflow-x-auto no-scrollbar ${
                    isLight
                      ? 'bg-zinc-50 border-zinc-200'
                      : 'bg-[#09090B]/60 border-[#27272A]'
                  }`}
                >
                  {packageTypes.map((t) => {
                    const meta = localizedTypeMetaMap[t] || localizedTypeMetaMap.MODELS;
                    const TabIcon = meta.icon;
                    const count = folderMediaByType[t]?.length || 0;
                    const isActiveTab = currentFolderType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        role="tab"
                        aria-selected={isActiveTab}
                        onClick={() => setActiveFolderType(t)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
                          isActiveTab
                            ? isLight
                              ? 'theme-dark-preserve bg-zinc-900 border-zinc-900 text-white shadow-sm'
                              : 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B] shadow-sm'
                            : isLight
                            ? 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300'
                            : 'bg-[#141417] border-[#27272A] text-zinc-400 hover:text-zinc-100 hover:border-zinc-600'
                        }`}
                      >
                        <TabIcon size={13} />
                        <span>{meta.tabLabel}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                            isActiveTab
                              ? isLight
                                ? 'bg-white/15 text-white'
                                : 'bg-[#09090B]/15 text-[#09090B]'
                              : isLight
                              ? 'bg-zinc-100 text-zinc-600'
                              : 'bg-[#09090B] text-zinc-400'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Folder Media Grid */}
              <div className="p-5 overflow-y-auto flex-1">
                {currentFolderItems.length === 0 ? (
                  <div className="py-16 text-center text-sm text-zinc-400">
                    {isMultiType
                      ? copy.emptyFolderTyped(currentTypeMeta.plural)
                      : copy.emptyFolderGeneric}
                  </div>
                ) : (
                  <div
                    className={`grid gap-4 ${
                      currentFolderType === 'COMPO'
                        ? currentFolderItems.length === 1
                          ? 'grid-cols-1 max-w-3xl mx-auto w-full'
                          : 'grid-cols-1 md:grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
                    }`}
                  >
                    {currentFolderItems.map((media, idx) => {
                      const mediaLabel = getLocalizedMediaLabel(
                        media,
                        idx,
                        currentFolderType,
                        activeLanguage
                      );
                      return (
                        <button
                          key={`${media.url}-${idx}`}
                          type="button"
                          onClick={() =>
                            openMediaLightbox(
                              activeFolderTalent,
                              idx,
                              currentFolderType,
                              currentFolderItems
                            )
                          }
                          className={`group relative rounded-xl border overflow-hidden text-left focus:outline-none cursor-pointer ${
                            currentFolderType === 'COMPO'
                              ? 'aspect-[4/3] bg-white'
                              : 'aspect-[3/4]'
                          } ${isLight ? 'border-zinc-200' : 'border-[#27272A]'}`}
                        >
                          <SmartImage
                            src={
                              currentFolderType === 'COMPO'
                                ? media.url || media.frontUrl
                                : media.frontUrl || media.url
                            }
                            alt={mediaLabel}
                            fallbackAriaLabel={copy.imageUnavailable}
                            className={`w-full h-full ${
                              currentFolderType === 'COMPO'
                                ? 'object-contain'
                                : 'object-cover'
                            } transition-transform duration-300 group-hover:scale-[1.02]`}
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-medium">
                              <ZoomIn size={13} />
                              {copy.viewGallery}
                            </span>
                          </div>
                          <span className="photo-overlay-badge absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] font-medium">
                            {mediaLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Fullscreen Lightbox */}
      {lightboxState && activeLightboxItem && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 flex flex-col justify-between p-4 sm:p-6 theme-dark-preserve"
          onClick={() => setLightboxState(null)}
        >
          <div className="flex items-center justify-between gap-3 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">
                {formatTalentDisplayName(lightboxState.talentName, copy.talentFallback)}
              </p>
              <p className="text-xs text-zinc-400">
                {copy.imageCounter(lightboxState.index + 1, lightboxState.items.length)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
              <LightboxZoomControls
                scale={lightboxScale}
                zoomPercent={lightboxZoomPercent}
                onZoomOut={zoomOutLightbox}
                onResetZoom={resetLightboxZoom}
                onZoomIn={zoomInLightbox}
                labels={{
                  zoomOut: copy.zoomOutAria,
                  resetZoom: copy.resetZoomAria,
                  zoomIn: copy.zoomInAria,
                }}
              />

              {(lightboxState.mediaType === 'COMPO' ||
                activeLightboxItem.frontUrl ||
                activeLightboxItem.backUrl) &&
                (activeLightboxItem.frontUrl || activeLightboxItem.backUrl) && (
                <div className="flex items-center rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 text-xs">
                  {(activeLightboxItem.url ||
                    (activeLightboxItem.frontUrl && activeLightboxItem.backUrl)) && (
                    <button
                      type="button"
                      onClick={() => setLightboxState((prev) => ({ ...prev, side: 'spread' }))}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        lightboxState.side === 'spread' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-300'
                      }`}
                    >
                      {copy.spread}
                    </button>
                  )}
                  {activeLightboxItem.frontUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxState((prev) => ({ ...prev, side: 'front' }))}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        lightboxState.side === 'front' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-300'
                      }`}
                    >
                      {copy.front}
                    </button>
                  )}
                  {activeLightboxItem.backUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxState((prev) => ({ ...prev, side: 'back' }))}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        lightboxState.side === 'back' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-300'
                      }`}
                    >
                      {copy.back}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setLightboxState(null)}
                aria-label={copy.closeAria}
                className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div
            ref={lightboxContainerRef}
            className={`flex-1 flex items-center justify-center relative my-4 overflow-hidden touch-none select-none ${
              isLightboxDragging
                ? 'cursor-grabbing'
                : isLightboxZoomed
                ? 'cursor-grab'
                : 'cursor-zoom-in'
            }`}
            onClick={(e) => e.stopPropagation()}
            {...lightboxViewportProps}
          >
            {lightboxState.items.length > 1 && (
              <button
                type="button"
                aria-label={copy.previousAria}
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={() => navigateLightbox(-1)}
                className="absolute left-2 sm:left-4 z-20 p-2.5 rounded-full bg-black/70 border border-zinc-700 text-white hover:bg-black cursor-pointer"
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <div
              ref={lightboxContentRef}
              style={lightboxContentStyle}
              className="w-full h-full flex items-center justify-center"
            >
              {lightboxState.side === 'spread' &&
              !activeLightboxItem.url &&
              activeLightboxItem.frontUrl &&
              activeLightboxItem.backUrl ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[78vh] w-full max-w-4xl overflow-y-auto px-1">
                  <img
                    src={activeLightboxItem.frontUrl}
                    alt={`${formatTalentDisplayName(lightboxState.talentName, copy.talentFallback)} - ${copy.front}`}
                    draggable={false}
                    className="w-full max-h-[72vh] object-contain rounded-lg shadow-2xl bg-white"
                  />
                  <img
                    src={activeLightboxItem.backUrl}
                    alt={`${formatTalentDisplayName(lightboxState.talentName, copy.talentFallback)} - ${copy.back}`}
                    draggable={false}
                    className="w-full max-h-[72vh] object-contain rounded-lg shadow-2xl bg-white"
                  />
                </div>
              ) : (
                <img
                  src={activeLightboxUrl}
                  alt={formatTalentDisplayName(lightboxState.talentName, copy.talentFallback)}
                  draggable={false}
                  className="max-h-[78vh] max-w-full object-contain rounded-lg shadow-2xl"
                />
              )}
            </div>

            {lightboxState.items.length > 1 && (
              <button
                type="button"
                aria-label={copy.nextAria}
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={() => navigateLightbox(1)}
                className="absolute right-2 sm:right-4 z-20 p-2.5 rounded-full bg-black/70 border border-zinc-700 text-white hover:bg-black cursor-pointer"
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>

          {lightboxState.items.length > 1 && (
            <div
              className="text-center text-[11px] text-zinc-400 sm:hidden pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {copy.swipeHint(lightboxState.index + 1, lightboxState.items.length)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
