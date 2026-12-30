import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import {
  PACKAGE_LANGUAGE_OPTIONS,
  PACKAGE_TYPES,
  addTalentsToPackage,
  arePackageTypesEqual,
  buildPackagePublicUrl,
  buildPackageWhatsappUrl,
  createPackage,
  extractTalentMediaForPackage,
  formatPackageDateTime,
  formatPackageTypesLabel,
  getPackageTypes,
  getTalentMediaByType,
  markPackageAsSent,
  normalizePackageLanguage,
  normalizePackageTypes,
  refreshPackageMedia,
  updatePackage,
} from '../../services/packagesService';
import { stripEmojis } from '../../utils/fichaValidation';
import { toBrazilianTitleCase } from '../../utils/textFormatters';
import { resolveCompositeName } from '../../utils/compositeNaming';
import { collectTalentPhotoFolders } from '../talents/TalentPhotosManager';
import { collectTalentPolaFolders } from '../talents/TalentCuratedPolasTab';
import SmartImage from '../ui/SmartImage';
import TalentModelsPhotoPickerModal from './TalentModelsPhotoPickerModal';

function getTalentName(t) {
  const raw = t?.stageName || t?.artisticName || t?.fullName || '';
  return toBrazilianTitleCase(raw) || 'Talento';
}

function getTalentInitials(t) {
  const parts = String(getTalentName(t)).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function copyText(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const el = document.createElement('input');
  el.value = text;
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
}

const TYPE_ICONS = {
  COMPO: Layers,
  MODELS: ImageIcon,
  POLA: Camera,
};

export default function CreateOrAddPackageModal({
  isOpen,
  onClose,
  initialTalents = [],
  allTalents = [],
  existingPackages = [],
  defaultMode = 'create',
  agencyUnit = 'ÉVORA MODELS',
  editingPackage = null,
  onPackageCreated,
  onPackageUpdated,
  onTalentsAdded,
}) {
  const { user } = useAuth();
  const { albumOptions } = useTalentSettings();
  const isEditMode = Boolean(editingPackage);

  const [mode, setMode] = useState(defaultMode);
  const [selectedTalents, setSelectedTalents] = useState([]);
  const [talentSearch, setTalentSearch] = useState('');
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [language, setLanguage] = useState('');
  const [selectedTypes, setSelectedTypes] = useState(['COMPO']);
  const [selectedCompoUrlsByTalent, setSelectedCompoUrlsByTalent] = useState({});
  const [selectedModelsMediaByTalent, setSelectedModelsMediaByTalent] = useState({});
  const [selectedPolaMediaByTalent, setSelectedPolaMediaByTalent] = useState({});
  const [pickerQueue, setPickerQueue] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshingMedia, setIsRefreshingMedia] = useState(false);
  const [mediaSynced, setMediaSynced] = useState(false);
  const [shouldRefreshMedia, setShouldRefreshMedia] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [addingToToken, setAddingToToken] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(null);
  const lastInitSessionRef = useRef(null);

  const activeTalentPool = useMemo(
    () =>
      (Array.isArray(allTalents) ? allTalents : []).filter(
        (t) => t && t.id && t.isDeleted !== true
      ),
    [allTalents]
  );

  const activeExistingPackages = useMemo(
    () =>
      (Array.isArray(existingPackages) ? existingPackages : []).filter(
        (p) => p && p.isDeleted !== true
      ),
    [existingPackages]
  );

  useEffect(() => {
    if (!isOpen) {
      lastInitSessionRef.current = null;
      return;
    }

    const sessionKey = `${
      editingPackage?.token || editingPackage?.id || 'new'
    }::${defaultMode}`;
    if (lastInitSessionRef.current === sessionKey) {
      return;
    }
    lastInitSessionRef.current = sessionKey;

    if (editingPackage) {
      const liveById = new Map(
        activeTalentPool.map((t) => [String(t.id), t])
      );
      const mappedTalents = (
        Array.isArray(editingPackage.talents) ? editingPackage.talents : []
      )
        .map((snap) => {
          const tid = String(snap?.talentId || '').trim();
          if (!tid) return null;
          const live = liveById.get(tid);
          if (live) return live;
          return {
            id: tid,
            stageName: snap.nomeArtistico || 'Talento',
            photoUrl: snap.coverPhoto || null,
            _snapshotFallback: snap,
          };
        })
        .filter(Boolean);

      setMode('create');
      setSelectedTalents(mappedTalents);
      setTalentSearch('');
      setTitle(editingPackage.title || '');
      setClientName(editingPackage.clientName || '');
      setLanguage(normalizePackageLanguage(editingPackage.language, ''));
      setSelectedTypes(getPackageTypes(editingPackage));
      const initialCompoMap = {};
      const initialModelsMap = {};
      const initialPolaMap = {};
      (Array.isArray(editingPackage.talents) ? editingPackage.talents : []).forEach(
        (snap) => {
          const tid = String(snap?.talentId || '').trim();
          if (!tid) return;
          const snapCompos = getTalentMediaByType(snap, ['COMPO']).COMPO || [];
          const live = liveById.get(tid);
          const liveCompos = live
            ? extractTalentMediaForPackage(live, 'COMPO')
            : [];
          if (
            snapCompos.length > 0 &&
            (liveCompos.length === 0 || snapCompos.length < liveCompos.length)
          ) {
            initialCompoMap[tid] = snapCompos.map((c) => c.url).filter(Boolean);
          }

          const snapModels = getTalentMediaByType(snap, ['MODELS']).MODELS || [];
          const liveModels = live
            ? extractTalentMediaForPackage(live, 'MODELS', {
                globalAlbums: albumOptions,
              })
            : [];
          if (
            Array.isArray(snap.selectedModelsPhotoUrls) ||
            (snapModels.length > 0 &&
              (liveModels.length === 0 ||
                snapModels.length < liveModels.length))
          ) {
            const urls = Array.isArray(snap.selectedModelsPhotoUrls)
              ? snap.selectedModelsPhotoUrls.filter(Boolean)
              : snapModels.map((m) => m.url).filter(Boolean);
            const folderIds = Array.isArray(snap.selectedModelsFolders)
              ? snap.selectedModelsFolders.map((f) => f.id).filter(Boolean)
              : Array.from(
                  new Set(snapModels.map((m) => m.folderId).filter(Boolean))
                );
            const folderNames = Array.isArray(snap.selectedModelsFolders)
              ? snap.selectedModelsFolders.map((f) => f.name).filter(Boolean)
              : Array.from(
                  new Set(snapModels.map((m) => m.folderName).filter(Boolean))
                );
            initialModelsMap[tid] = { urls, folderIds, folderNames };
          }

          const snapPolas = getTalentMediaByType(snap, ['POLA']).POLA || [];
          const livePolas = live
            ? extractTalentMediaForPackage(live, 'POLA')
            : [];
          if (
            Array.isArray(snap.selectedPolaPhotoUrls) ||
            (snapPolas.length > 0 &&
              (livePolas.length === 0 || snapPolas.length < livePolas.length))
          ) {
            const urls = Array.isArray(snap.selectedPolaPhotoUrls)
              ? snap.selectedPolaPhotoUrls.filter(Boolean)
              : snapPolas.map((m) => m.url).filter(Boolean);
            const folderIds = Array.isArray(snap.selectedPolaFolders)
              ? snap.selectedPolaFolders.map((f) => f.id).filter(Boolean)
              : Array.from(
                  new Set(snapPolas.map((m) => m.folderId).filter(Boolean))
                );
            const folderNames = Array.isArray(snap.selectedPolaFolders)
              ? snap.selectedPolaFolders.map((f) => f.name).filter(Boolean)
              : Array.from(
                  new Set(snapPolas.map((m) => m.folderName).filter(Boolean))
                );
            initialPolaMap[tid] = { urls, folderIds, folderNames };
          }
        }
      );
      setSelectedCompoUrlsByTalent(initialCompoMap);
      setSelectedModelsMediaByTalent(initialModelsMap);
      setSelectedPolaMediaByTalent(initialPolaMap);
      setPickerQueue([]);
      setErrorMsg('');
      setCreatedResult(null);
      setCopiedLink(false);
      setAddingToToken('');
      setAddedFeedback(null);
      setIsRefreshingMedia(false);
      setMediaSynced(false);
      setShouldRefreshMedia(false);
      return;
    }

    const validInitial = (Array.isArray(initialTalents) ? initialTalents : []).filter(
      (t) => t && t.id
    );
    setMode(
      defaultMode === 'add' && activeExistingPackages.length > 0
        ? 'add'
        : 'create'
    );
    setSelectedTalents(validInitial);
    setTalentSearch('');
    setTitle('');
    setClientName('');
    setLanguage('');
    setSelectedTypes(['COMPO']);
    setSelectedCompoUrlsByTalent({});
    setSelectedModelsMediaByTalent({});
    setSelectedPolaMediaByTalent({});
    setPickerQueue([]);
    setErrorMsg('');
    setCreatedResult(null);
    setCopiedLink(false);
    setAddingToToken('');
    setAddedFeedback(null);
    setIsRefreshingMedia(false);
    setMediaSynced(false);
    setShouldRefreshMedia(false);
  }, [isOpen, editingPackage, defaultMode, initialTalents, activeExistingPackages.length, activeTalentPool]);

  const selectedIdSet = useMemo(
    () => new Set(selectedTalents.map((t) => String(t.id))),
    [selectedTalents]
  );

  const filteredSearchTalents = useMemo(() => {
    const q = stripEmojis(talentSearch).trim().toLowerCase();
    return activeTalentPool
      .filter((t) => {
        if (selectedIdSet.has(String(t.id))) return false;
        if (!q) return true;
        const n = getTalentName(t).toLowerCase();
        const full = String(t.fullName || '').toLowerCase();
        const code = String(t.code || '').toLowerCase();
        return n.includes(q) || full.includes(q) || code.includes(q);
      })
      .slice(0, 12);
  }, [activeTalentPool, selectedIdSet, talentSearch]);

  const perTalentMediaInfo = useMemo(() => {
    const activeTypes = normalizePackageTypes(selectedTypes, []);
    return selectedTalents.map((t) => {
      const tid = String(t?.id || '');
      const fallbackMap = t._snapshotFallback
        ? getTalentMediaByType(t._snapshotFallback, activeTypes)
        : null;
      const compoItems = fallbackMap
        ? fallbackMap.COMPO || []
        : extractTalentMediaForPackage(t, 'COMPO');
      const hasExplicitCompo = Boolean(
        tid &&
          Object.prototype.hasOwnProperty.call(selectedCompoUrlsByTalent, tid)
      );
      const selectedCompoUrlSet = hasExplicitCompo
        ? new Set(selectedCompoUrlsByTalent[tid] || [])
        : new Set(compoItems.map((c) => c.url));

      const { folders: modelsFolders, allPhotos: modelsAllPhotos } =
        collectTalentPhotoFolders(t, albumOptions);
      const modelsTotalCount = modelsAllPhotos.length;
      const hasExplicitModelsSelection = Boolean(
        tid &&
          Object.prototype.hasOwnProperty.call(selectedModelsMediaByTalent, tid)
      );
      const explicitModelsEntry = hasExplicitModelsSelection
        ? selectedModelsMediaByTalent[tid]
        : null;
      const explicitModelsUrlSet = hasExplicitModelsSelection
        ? new Set(
            Array.isArray(explicitModelsEntry?.urls)
              ? explicitModelsEntry.urls
              : []
          )
        : null;
      const modelsSelectedCount = hasExplicitModelsSelection
        ? modelsAllPhotos.filter((p) => explicitModelsUrlSet.has(p.url)).length
        : 0;
      const modelsSelectedFolderNames = hasExplicitModelsSelection
        ? Array.isArray(explicitModelsEntry?.folderNames)
          ? explicitModelsEntry.folderNames
          : []
        : [];

      const { folders: polaFolders, allPhotos: polaAllPhotos } =
        collectTalentPolaFolders(t);
      const polaTotalCount = polaAllPhotos.length;
      const hasExplicitPolaSelection = Boolean(
        tid &&
          Object.prototype.hasOwnProperty.call(selectedPolaMediaByTalent, tid)
      );
      const explicitPolaEntry = hasExplicitPolaSelection
        ? selectedPolaMediaByTalent[tid]
        : null;
      const explicitPolaUrlSet = hasExplicitPolaSelection
        ? new Set(
            Array.isArray(explicitPolaEntry?.urls) ? explicitPolaEntry.urls : []
          )
        : null;
      const polaSelectedCount = hasExplicitPolaSelection
        ? polaAllPhotos.filter((p) => explicitPolaUrlSet.has(p.url)).length
        : 0;
      const polaSelectedFolderNames = hasExplicitPolaSelection
        ? Array.isArray(explicitPolaEntry?.folderNames)
          ? explicitPolaEntry.folderNames
          : []
        : [];

      const byTypeCounts = activeTypes.map((typeId) => {
        const typeMeta = PACKAGE_TYPES[typeId] || PACKAGE_TYPES.MODELS;
        if (typeId === 'COMPO') {
          const selectedCount = compoItems.filter((c) =>
            selectedCompoUrlSet.has(c.url)
          ).length;
          return {
            typeId,
            label: typeMeta.label,
            count: selectedCount,
            totalCount: compoItems.length,
            noun:
              selectedCount === 1
                ? typeMeta.mediaNounSingular
                : typeMeta.mediaNounPlural,
          };
        }
        if (typeId === 'MODELS') {
          return {
            typeId,
            label: typeMeta.label,
            count: modelsSelectedCount,
            totalCount: modelsTotalCount,
            noun:
              modelsSelectedCount === 1
                ? typeMeta.mediaNounSingular
                : typeMeta.mediaNounPlural,
          };
        }
        if (typeId === 'POLA') {
          return {
            typeId,
            label: typeMeta.label,
            count: polaSelectedCount,
            totalCount: polaTotalCount,
            noun:
              polaSelectedCount === 1
                ? typeMeta.mediaNounSingular
                : typeMeta.mediaNounPlural,
          };
        }
        const items = fallbackMap
          ? fallbackMap[typeId] || []
          : extractTalentMediaForPackage(t, typeId);
        const count = items.length;
        return {
          typeId,
          label: typeMeta.label,
          count,
          totalCount: count,
          noun:
            count === 1
              ? typeMeta.mediaNounSingular
              : typeMeta.mediaNounPlural,
        };
      });
      const totalCount = byTypeCounts.reduce((acc, c) => acc + c.count, 0);
      const totalAvailableCount = byTypeCounts.reduce(
        (acc, c) => acc + c.totalCount,
        0
      );
      return {
        talent: t,
        compoItems,
        selectedCompoUrlSet,
        modelsTotalCount,
        modelsSelectedCount,
        modelsSelectedFolderNames,
        hasExplicitModelsSelection,
        polaTotalCount,
        polaSelectedCount,
        polaSelectedFolderNames,
        hasExplicitPolaSelection,
        byTypeCounts,
        totalCount,
        totalAvailableCount,
      };
    });
  }, [
    selectedTalents,
    selectedTypes,
    selectedCompoUrlsByTalent,
    selectedModelsMediaByTalent,
    selectedPolaMediaByTalent,
    albumOptions,
  ]);

  const emptyMediaCount = useMemo(
    () =>
      perTalentMediaInfo.filter((entry) => entry.totalAvailableCount === 0)
        .length,
    [perTalentMediaInfo]
  );

  const hasExistingModelsPackage = useMemo(
    () =>
      activeExistingPackages.some((pkg) =>
        getPackageTypes(pkg).includes('MODELS')
      ),
    [activeExistingPackages]
  );

  const hasExistingPolaPackage = useMemo(
    () =>
      activeExistingPackages.some((pkg) =>
        getPackageTypes(pkg).includes('POLA')
      ),
    [activeExistingPackages]
  );

  const activePickerStep = pickerQueue[0] || null;

  if (!isOpen) return null;

  const enqueuePickerSteps = (steps = []) => {
    if (!Array.isArray(steps) || steps.length === 0) return;
    setPickerQueue((prev) => {
      const seen = new Set(
        prev.map((item) => `${String(item?.talent?.id || '')}::${item?.kind}`)
      );
      const additions = [];
      steps.forEach((step) => {
        const tid = String(step?.talent?.id || '');
        const kind = step?.kind;
        if (!tid || !kind) return;
        const key = `${tid}::${kind}`;
        if (!seen.has(key)) {
          seen.add(key);
          additions.push({ talent: step.talent, kind });
        }
      });
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  };

  const handleTogglePackageType = (typeId) => {
    const isEnabling = !selectedTypes.includes(typeId);
    setSelectedTypes((prev) => {
      const exists = prev.includes(typeId);
      const nextRaw = exists
        ? prev.filter((id) => id !== typeId)
        : [...prev, typeId];
      return normalizePackageTypes(nextRaw, []);
    });
    if (
      isEnabling &&
      mode === 'create' &&
      (typeId === 'MODELS' || typeId === 'POLA') &&
      selectedTalents.length > 0
    ) {
      const stepsToEnqueue = [];
      selectedTalents.forEach((talent) => {
        const tid = String(talent?.id || '');
        if (!tid) return;
        if (typeId === 'MODELS') {
          const hasExplicit = Object.prototype.hasOwnProperty.call(
            selectedModelsMediaByTalent,
            tid
          );
          if (!hasExplicit) {
            const { allPhotos } = collectTalentPhotoFolders(
              talent,
              albumOptions
            );
            if (allPhotos.length > 0) {
              stepsToEnqueue.push({ talent, kind: 'MODELS' });
            }
          }
        } else if (typeId === 'POLA') {
          const hasExplicit = Object.prototype.hasOwnProperty.call(
            selectedPolaMediaByTalent,
            tid
          );
          if (!hasExplicit) {
            const { allPhotos } = collectTalentPolaFolders(talent);
            if (allPhotos.length > 0) {
              stepsToEnqueue.push({ talent, kind: 'POLA' });
            }
          }
        }
      });
      enqueuePickerSteps(stepsToEnqueue);
    }
    if (errorMsg) setErrorMsg('');
  };

  const handleAddTalentToSelection = (talent) => {
    if (!talent?.id || selectedIdSet.has(String(talent.id))) return;
    const tid = String(talent.id);
    setSelectedTalents((prev) => [...prev, talent]);
    setErrorMsg('');
    if (mode === 'create') {
      const stepsToEnqueue = [];
      if (
        selectedTypes.includes('MODELS') &&
        !Object.prototype.hasOwnProperty.call(selectedModelsMediaByTalent, tid)
      ) {
        const { allPhotos } = collectTalentPhotoFolders(talent, albumOptions);
        if (allPhotos.length > 0) {
          stepsToEnqueue.push({ talent, kind: 'MODELS' });
        }
      }
      if (
        selectedTypes.includes('POLA') &&
        !Object.prototype.hasOwnProperty.call(selectedPolaMediaByTalent, tid)
      ) {
        const { allPhotos } = collectTalentPolaFolders(talent);
        if (allPhotos.length > 0) {
          stepsToEnqueue.push({ talent, kind: 'POLA' });
        }
      }
      enqueuePickerSteps(stepsToEnqueue);
    }
  };

  const handleRemoveTalentFromSelection = (talentId) => {
    const tid = String(talentId);
    setSelectedTalents((prev) => prev.filter((t) => String(t.id) !== tid));
    setSelectedCompoUrlsByTalent((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, tid)) return prev;
      const next = { ...prev };
      delete next[tid];
      return next;
    });
    setSelectedModelsMediaByTalent((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, tid)) return prev;
      const next = { ...prev };
      delete next[tid];
      return next;
    });
    setSelectedPolaMediaByTalent((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, tid)) return prev;
      const next = { ...prev };
      delete next[tid];
      return next;
    });
  };

  const handleToggleTalentCompo = (talentId, compoUrl, allCompoUrls) => {
    const tid = String(talentId || '');
    if (!tid || !compoUrl) return;
    setSelectedCompoUrlsByTalent((prev) => {
      const currentList = Object.prototype.hasOwnProperty.call(prev, tid)
        ? prev[tid]
        : allCompoUrls;
      const exists = currentList.includes(compoUrl);
      const nextList = exists
        ? currentList.filter((u) => u !== compoUrl)
        : [...currentList, compoUrl];
      return {
        ...prev,
        [tid]: nextList,
      };
    });
  };

  const handleRefreshMedia = async () => {
    if (!editingPackage || isRefreshingMedia) return;
    const token = editingPackage.token || editingPackage.id;
    if (!token) return;
    setIsRefreshingMedia(true);
    setErrorMsg('');
    try {
      await refreshPackageMedia(token, activeTalentPool, albumOptions);
      const liveById = new Map(activeTalentPool.map((t) => [String(t.id), t]));
      setSelectedTalents((prev) =>
        prev.map((t) => liveById.get(String(t.id)) || t)
      );
      setShouldRefreshMedia(true);
      setMediaSynced(true);
      onPackageUpdated?.({ refreshedOnly: true });
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível atualizar as mídias do elenco.'
      );
    } finally {
      setIsRefreshingMedia(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (selectedTypes.length === 0) {
      setErrorMsg('Selecione pelo menos um tipo de pacote.');
      return;
    }

    if (selectedTalents.length === 0) {
      setErrorMsg(
        isEditMode
          ? 'Selecione pelo menos um talento para o pacote.'
          : 'Selecione pelo menos um talento para criar o pacote.'
      );
      return;
    }

    const cleanTitle = stripEmojis(title).trim();
    const cleanClient = stripEmojis(clientName).trim();
    const validLanguage = normalizePackageLanguage(language, '');
    if (!cleanTitle) {
      setErrorMsg('Informe o nome do pacote.');
      return;
    }
    if (!cleanClient) {
      setErrorMsg('Informe o nome do cliente / marca.');
      return;
    }
    if (!validLanguage) {
      setErrorMsg('Selecione o idioma do pacote antes de continuar.');
      return;
    }

    setIsSubmitting(true);
    const effectiveModelsByTalent = { ...selectedModelsMediaByTalent };
    const effectivePolaByTalent = { ...selectedPolaMediaByTalent };
    selectedTalents.forEach((t) => {
      const tid = String(t?.id || '');
      if (!tid) return;
      if (
        selectedTypes.includes('MODELS') &&
        !Object.prototype.hasOwnProperty.call(effectiveModelsByTalent, tid)
      ) {
        effectiveModelsByTalent[tid] = {
          urls: [],
          folderIds: [],
          folderNames: [],
        };
      }
      if (
        selectedTypes.includes('POLA') &&
        !Object.prototype.hasOwnProperty.call(effectivePolaByTalent, tid)
      ) {
        effectivePolaByTalent[tid] = {
          urls: [],
          folderIds: [],
          folderNames: [],
        };
      }
    });

    try {
      if (isEditMode) {
        const token = editingPackage.token || editingPackage.id;
        const res = await updatePackage(
          token,
          {
            title: cleanTitle,
            clientName: cleanClient,
            language: validLanguage,
            packageTypes: selectedTypes,
            type: selectedTypes[0],
            talents: selectedTalents,
            liveTalents: activeTalentPool,
            refreshMedia: shouldRefreshMedia,
            selectedCompositeUrlsByTalent: selectedCompoUrlsByTalent,
            selectedModelsMediaByTalent: effectiveModelsByTalent,
            selectedPolaMediaByTalent: effectivePolaByTalent,
            globalAlbums: albumOptions,
          },
          user
        );
        onPackageUpdated?.(res);
        onClose();
      } else {
        const res = await createPackage({
          title: cleanTitle,
          clientName: cleanClient,
          language: validLanguage,
          packageTypes: selectedTypes,
          type: selectedTypes[0],
          talents: selectedTalents,
          agencyUnit,
          user,
          selectedCompositeUrlsByTalent: selectedCompoUrlsByTalent,
          selectedModelsMediaByTalent: effectiveModelsByTalent,
          selectedPolaMediaByTalent: effectivePolaByTalent,
          globalAlbums: albumOptions,
        });
        setCreatedResult(res);
        onPackageCreated?.(res);
      }
    } catch (err) {
      setErrorMsg(
        err?.message ||
          (isEditMode
            ? 'Não foi possível salvar as alterações do pacote.'
            : 'Não foi possível criar o pacote no momento.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCreatedLink = async () => {
    if (!createdResult?.url) return;
    try {
      await copyText(createdResult.url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleIncludeInExisting = async (pkg) => {
    const token = pkg?.token || pkg?.id;
    if (!token || addingToToken) return;
    if (selectedTalents.length === 0) {
      setErrorMsg('Selecione pelo menos um talento para incluir no pacote.');
      return;
    }

    setAddingToToken(token);
    setErrorMsg('');
    const pkgTypes = getPackageTypes(pkg);
    const effectiveModelsByTalent = { ...selectedModelsMediaByTalent };
    const effectivePolaByTalent = { ...selectedPolaMediaByTalent };
    selectedTalents.forEach((t) => {
      const tid = String(t?.id || '');
      if (!tid) return;
      if (
        pkgTypes.includes('MODELS') &&
        !Object.prototype.hasOwnProperty.call(effectiveModelsByTalent, tid)
      ) {
        effectiveModelsByTalent[tid] = {
          urls: [],
          folderIds: [],
          folderNames: [],
        };
      }
      if (
        pkgTypes.includes('POLA') &&
        !Object.prototype.hasOwnProperty.call(effectivePolaByTalent, tid)
      ) {
        effectivePolaByTalent[tid] = {
          urls: [],
          folderIds: [],
          folderNames: [],
        };
      }
    });

    try {
      const result = await addTalentsToPackage(token, selectedTalents, {
        user,
        selectedCompositeUrlsByTalent: selectedCompoUrlsByTalent,
        selectedModelsMediaByTalent: effectiveModelsByTalent,
        selectedPolaMediaByTalent: effectivePolaByTalent,
        globalAlbums: albumOptions,
      });
      setAddedFeedback({
        token,
        title: pkg.title,
        ...result,
      });
      onTalentsAdded?.({ pkg, ...result });
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível incluir os talentos neste pacote.'
      );
    } finally {
      setAddingToToken('');
    }
  };

  const showModeTabs =
    !isEditMode && !createdResult && activeExistingPackages.length > 0;
  const typesChangedInEdit =
    isEditMode &&
    !arePackageTypesEqual(selectedTypes, getPackageTypes(editingPackage));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="package-modal-title"
    >
      <div
        className="w-[calc(100vw-2rem)] sm:w-full max-w-2xl max-h-[92vh] flex flex-col min-w-0 bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#27272A] shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="package-modal-title"
                  className="font-serif text-xl font-medium text-[#F4F4F5] tracking-tight"
                >
                  {createdResult
                    ? 'Pacote criado e pronto para envio'
                    : isEditMode
                    ? 'Editar Pacote'
                    : mode === 'add'
                    ? 'Incluir em Pacote Existente'
                    : 'Criar Pacote para Cliente'}
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                  {createdResult
                    ? 'Compartilhe o link exclusivo com o cliente para visualizar e selecionar talentos.'
                    : isEditMode
                    ? 'Atualize nome, cliente, tipo de mídia ou elenco deste pacote.'
                    : 'Curadoria editorial sem dados sensíveis — envie apenas fotos, medidas e composites.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal de pacote"
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {showModeTabs && (
            <div className="bg-[#09090B] p-1 rounded-xl border border-[#27272A] grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setErrorMsg('');
                }}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'create'
                    ? 'bg-[#27272A] text-white'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                Criar pacote
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('add');
                  setErrorMsg('');
                }}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'add'
                    ? 'bg-[#27272A] text-white'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                Incluir em pacote existente ({activeExistingPackages.length})
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="bg-red-500/10 border border-red-500/35 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs text-red-400"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {createdResult ? (
            <div className="space-y-4 animate-content-fade">
              <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-[#F4F4F5]">
                      {createdResult.pkg.title} • {createdResult.pkg.clientName}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getPackageTypes(createdResult.pkg).map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#F4F4F5]"
                      >
                        {PACKAGE_TYPES[t]?.label || t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2.5 flex items-center gap-2 min-w-0 overflow-hidden">
                  <span className="text-xs font-mono text-[#F4F4F5] truncate select-all min-w-0">
                    {createdResult.url}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyCreatedLink}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                        <span>Link copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>

                  <a
                    href={buildPackageWhatsappUrl(createdResult.pkg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      markPackageAsSent(createdResult.pkg, {
                        channel: 'WhatsApp',
                        user,
                      }).catch(() => {});
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Enviar por WhatsApp</span>
                  </a>

                  <a
                    href={createdResult.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Abrir prévia</span>
                  </a>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Concluir
                </button>
              </div>
            </div>
          ) : mode === 'add' ? (
            <div className="space-y-4">
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#A1A1AA]">
                    Talentos selecionados ({selectedTalents.length}):
                  </span>
                  {(hasExistingModelsPackage || hasExistingPolaPackage) &&
                    selectedTalents.length > 0 && (
                      <span className="text-[10px] text-[#71717A]">
                        Selecione fotos ou polas por talento
                      </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedTalents.map((t) => {
                    const tid = String(t.id);
                    const { allPhotos } = collectTalentPhotoFolders(
                      t,
                      albumOptions
                    );
                    const totalPhotos = allPhotos.length;
                    const explicitEntry = selectedModelsMediaByTalent[tid];
                    const selectedPhotosCount = explicitEntry
                      ? allPhotos.filter((p) =>
                          (explicitEntry.urls || []).includes(p.url)
                        ).length
                      : 0;
                    const isPartial =
                      Boolean(explicitEntry) &&
                      selectedPhotosCount < totalPhotos;

                    const { allPhotos: allPolas } = collectTalentPolaFolders(t);
                    const totalPolas = allPolas.length;
                    const explicitPolaEntry = selectedPolaMediaByTalent[tid];
                    const selectedPolasCount = explicitPolaEntry
                      ? allPolas.filter((p) =>
                          (explicitPolaEntry.urls || []).includes(p.url)
                        ).length
                      : 0;
                    const isPartialPola =
                      Boolean(explicitPolaEntry) &&
                      selectedPolasCount < totalPolas;

                    return (
                      <div
                        key={t.id}
                        className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5]"
                      >
                        <span className="font-medium mr-0.5">
                          {getTalentName(t)}
                        </span>
                        {hasExistingModelsPackage && totalPhotos > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPickerQueue([{ talent: t, kind: 'MODELS' }])
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[10px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>
                              {explicitEntry
                                ? isPartial
                                  ? `${selectedPhotosCount}/${totalPhotos} fotos`
                                  : `${selectedPhotosCount} fotos`
                                : 'Selecionar fotos/pastas'}
                            </span>
                          </button>
                        )}
                        {hasExistingPolaPackage && totalPolas > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPickerQueue([{ talent: t, kind: 'POLA' }])
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[10px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                          >
                            <Camera className="w-3 h-3" />
                            <span>
                              {explicitPolaEntry
                                ? isPartialPola
                                  ? `${selectedPolasCount}/${totalPolas} polas`
                                  : `${selectedPolasCount} polas`
                                : 'Selecionar polas/pastas'}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {addedFeedback && (
                <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-400">
                  <span>
                    {addedFeedback.addedCount > 0
                      ? `${addedFeedback.addedCount} ${
                          addedFeedback.addedCount === 1
                            ? 'talento incluído'
                            : 'talentos incluídos'
                        } em "${addedFeedback.title}".`
                      : `Todos os talentos selecionados já estão em "${addedFeedback.title}".`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(buildPackagePublicUrl(addedFeedback.token))
                    }
                    className="underline font-semibold shrink-0 cursor-pointer"
                  >
                    Copiar link
                  </button>
                </div>
              )}

              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {activeExistingPackages.map((pkg) => {
                  const token = pkg.token || pkg.id;
                  const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
                  const pkgIdSet = new Set(
                    pkgTalents.map((item) => String(item.talentId))
                  );
                  const newOnesCount = selectedTalents.filter(
                    (t) => !pkgIdSet.has(String(t.id))
                  ).length;
                  const allAlreadyIncluded =
                    selectedTalents.length > 0 && newOnesCount === 0;
                  const pkgTypes = getPackageTypes(pkg);

                  return (
                    <div
                      key={token}
                      className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                            {pkg.title}
                          </span>
                          {pkgTypes.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold text-[#A1A1AA]"
                            >
                              {PACKAGE_TYPES[t]?.label || t}
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#71717A] truncate">
                          Cliente: {pkg.clientName} • {pkgTalents.length}{' '}
                          {pkgTalents.length === 1 ? 'talento' : 'talentos'} •
                          Criado em {formatPackageDateTime(pkg.createdAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={
                          allAlreadyIncluded ||
                          addingToToken === token ||
                          selectedTalents.length === 0
                        }
                        onClick={() => handleIncludeInExisting(pkg)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-45 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        {addingToToken === token ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : allAlreadyIncluded ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {allAlreadyIncluded ? 'Já incluído' : 'Incluir'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateSubmit} className="space-y-5">
              {/* Nome do Pacote & Cliente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Nome do pacote <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(stripEmojis(e.target.value));
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ex.: Seleção Campanha Verão"
                    className="w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Cliente / Marca <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => {
                      setClientName(stripEmojis(e.target.value));
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ex.: Animale"
                    className="w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Idioma do Pacote (Obrigatório) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    Idioma do pacote <span className="text-red-400">*</span>
                  </label>
                  <span
                    className={`text-[11px] ${
                      !language
                        ? 'text-amber-400 font-medium'
                        : 'text-[#A1A1AA]'
                    }`}
                  >
                    {!language
                      ? 'Selecione o idioma do pacote'
                      : 'Idioma inicial na visualização do cliente'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PACKAGE_LANGUAGE_OPTIONS.map((langOpt) => {
                    const isSelected = language === langOpt.id;
                    return (
                      <button
                        key={langOpt.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setLanguage(langOpt.id);
                          if (errorMsg) setErrorMsg('');
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                            : 'bg-[#09090B] text-[#F4F4F5] border-[#27272A] hover:border-zinc-500'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#09090B] border-[#09090B] text-[#FAFAFA]'
                                : 'border-zinc-600 text-transparent'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                          <span className="text-xs font-medium truncate">
                            {langOpt.label}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold tracking-wider uppercase shrink-0 ${
                            isSelected ? 'text-zinc-700' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {langOpt.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tipo de Pacote (Multi-Select Cards) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    Tipo de pacote <span className="text-red-400">*</span>
                  </label>
                  <span
                    className={`text-[11px] ${
                      selectedTypes.length === 0
                        ? 'text-amber-400 font-medium'
                        : 'text-[#A1A1AA]'
                    }`}
                  >
                    {selectedTypes.length === 0
                      ? 'Selecione pelo menos 1 formato'
                      : 'Selecione 1 ou mais formatos para incluir no pacote'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {Object.values(PACKAGE_TYPES).map((typeOpt) => {
                    const Icon = TYPE_ICONS[typeOpt.id] || Package;
                    const isSelected = selectedTypes.includes(typeOpt.id);
                    return (
                      <button
                        key={typeOpt.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleTogglePackageType(typeOpt.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                            : 'bg-[#09090B] text-[#F4F4F5] border-[#27272A] hover:border-zinc-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#09090B] border-[#09090B] text-[#FAFAFA]'
                                  : 'border-zinc-600 text-transparent'
                              }`}
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                            <span className="text-xs font-bold tracking-wider uppercase">
                              {typeOpt.label}
                            </span>
                          </div>
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-[#09090B]' : 'text-[#A1A1AA]'
                            }`}
                          />
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            isSelected ? 'text-zinc-700' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {typeOpt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {typesChangedInEdit && (
                  <p className="text-[11px] text-[#A1A1AA] bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2">
                    Ao alterar os formatos do pacote, as mídias de todos os talentos serão reconstruídas automaticamente com base nos dados atuais do elenco.
                  </p>
                )}
              </div>

              {/* Talentos Selecionados + Busca para Adicionar */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-zinc-300">
                    Talentos no pacote ({selectedTalents.length}){' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {isEditMode && (
                      <button
                        type="button"
                        disabled={isRefreshingMedia || isSubmitting}
                        onClick={handleRefreshMedia}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            isRefreshingMedia ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {mediaSynced
                            ? 'Mídias atualizadas'
                            : 'Atualizar mídias do elenco'}
                        </span>
                      </button>
                    )}
                    {selectedTalents.length === 0 && (
                      <span className="text-[11px] text-amber-400">
                        Selecione pelo menos 1 talento
                      </span>
                    )}
                  </div>
                </div>

                {perTalentMediaInfo.length > 0 && (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                    {perTalentMediaInfo.map(
                      ({
                        talent,
                        compoItems,
                        selectedCompoUrlSet,
                        modelsTotalCount,
                        modelsSelectedCount,
                        modelsSelectedFolderNames,
                        hasExplicitModelsSelection,
                        polaTotalCount,
                        polaSelectedCount,
                        polaSelectedFolderNames,
                        hasExplicitPolaSelection,
                        byTypeCounts,
                      }) => {
                        const avatar = talent.photoUrl || talent.coverUrl;
                        const showCompoSelector =
                          selectedTypes.includes('COMPO') &&
                          compoItems.length > 0;
                        const showModelsSelector =
                          selectedTypes.includes('MODELS');
                        const showPolaSelector =
                          selectedTypes.includes('POLA');
                        const allCompoUrls = compoItems.map((c) => c.url);

                        return (
                          <div
                            key={talent.id}
                            className="bg-[#09090B] border border-[#27272A] rounded-xl px-3 py-2 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-full bg-[#141417] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                                  {avatar ? (
                                    <SmartImage
                                      src={avatar}
                                      alt={getTalentName(talent)}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <span className="text-[10px] font-semibold text-[#F4F4F5]">
                                      {getTalentInitials(talent)}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs font-medium text-[#F4F4F5] truncate">
                                  {getTalentName(talent)}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                                {byTypeCounts.map((entry) => {
                                  const isPartial =
                                    (entry.typeId === 'COMPO' ||
                                      entry.typeId === 'MODELS' ||
                                      entry.typeId === 'POLA') &&
                                    entry.totalCount > 0 &&
                                    entry.count < entry.totalCount;
                                  return (
                                    <span
                                      key={entry.typeId}
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium tabular-nums ${
                                        entry.totalCount === 0
                                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/35'
                                          : 'bg-[#141417] text-[#A1A1AA] border border-[#27272A]'
                                      }`}
                                    >
                                      {byTypeCounts.length > 1
                                        ? `${entry.label}: ${
                                            isPartial
                                              ? `${entry.count}/${entry.totalCount}`
                                              : entry.count
                                          }`
                                        : isPartial
                                        ? `${entry.count}/${entry.totalCount} ${entry.noun}`
                                        : `${entry.count} ${entry.noun}`}
                                    </span>
                                  );
                                })}

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveTalentFromSelection(talent.id)
                                  }
                                  aria-label={`Remover ${getTalentName(talent)}`}
                                  className="p-1 rounded-md text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {showModelsSelector && (
                              <div className="pt-1.5 border-t border-[#27272A]/80 flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                  <span>
                                    {modelsTotalCount === 0
                                      ? 'Sem fotos de portfólio'
                                      : modelsSelectedCount === 0
                                      ? 'Selecionar fotos'
                                      : `${modelsSelectedCount} de ${modelsTotalCount} ${
                                          modelsSelectedCount === 1
                                            ? 'foto selecionada'
                                            : 'fotos selecionadas'
                                        }`}
                                  </span>
                                  {modelsSelectedFolderNames.length > 0 &&
                                    modelsSelectedCount > 0 && (
                                      <span className="text-[10px] text-[#71717A] truncate max-w-[200px]">
                                        • {modelsSelectedFolderNames.join(', ')}
                                      </span>
                                    )}
                                </div>

                                <button
                                  type="button"
                                  disabled={modelsTotalCount === 0}
                                  onClick={() =>
                                    setPickerQueue([{ talent, kind: 'MODELS' }])
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 disabled:opacity-45 disabled:cursor-not-allowed text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                                >
                                  <FolderOpen className="w-3.5 h-3.5 text-[#A1A1AA]" />
                                  <span>Selecionar fotos/pastas</span>
                                </button>
                              </div>
                            )}

                            {showPolaSelector && (
                              <div className="pt-1.5 border-t border-[#27272A]/80 flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                  <span>
                                    {polaTotalCount === 0
                                      ? 'Sem polas cadastradas'
                                      : polaSelectedCount === 0
                                      ? 'Selecionar polas'
                                      : `${polaSelectedCount} de ${polaTotalCount} ${
                                          polaSelectedCount === 1
                                            ? 'pola selecionada'
                                            : 'polas selecionadas'
                                        }`}
                                  </span>
                                  {polaSelectedFolderNames.length > 0 &&
                                    polaSelectedCount > 0 && (
                                      <span className="text-[10px] text-[#71717A] truncate max-w-[200px]">
                                        • {polaSelectedFolderNames.join(', ')}
                                      </span>
                                    )}
                                </div>

                                <button
                                  type="button"
                                  disabled={polaTotalCount === 0}
                                  onClick={() =>
                                    setPickerQueue([{ talent, kind: 'POLA' }])
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 disabled:opacity-45 disabled:cursor-not-allowed text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                                >
                                  <Camera className="w-3.5 h-3.5 text-[#A1A1AA]" />
                                  <span>Selecionar polas/pastas</span>
                                </button>
                              </div>
                            )}

                            {showCompoSelector && (
                              <div className="pt-1.5 border-t border-[#27272A]/80 space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[#A1A1AA]">
                                  <span>
                                    {compoItems.length > 1
                                      ? 'Escolha quais composites enviar:'
                                      : 'Composite incluído:'}
                                  </span>
                                  {compoItems.length > 1 && (
                                    <span className="tabular-nums text-zinc-500">
                                      {
                                        compoItems.filter((c) =>
                                          selectedCompoUrlSet.has(c.url)
                                        ).length
                                      }
                                      /{compoItems.length} selecionados
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {compoItems.map((compo, cIdx) => {
                                    const isChecked = selectedCompoUrlSet.has(
                                      compo.url
                                    );
                                    const compoLabel = resolveCompositeName(
                                      compo,
                                      `Composite #${cIdx + 1}`
                                    );
                                    const canToggle = compoItems.length > 1;
                                    return (
                                      <button
                                        key={compo.url || cIdx}
                                        type="button"
                                        disabled={!canToggle}
                                        onClick={() => {
                                          if (canToggle) {
                                            handleToggleTalentCompo(
                                              talent.id,
                                              compo.url,
                                              allCompoUrls
                                            );
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg border text-[11px] transition-colors max-w-full ${
                                          canToggle
                                            ? 'cursor-pointer'
                                            : 'cursor-default'
                                        } ${
                                          isChecked
                                            ? 'bg-[#141417] border-zinc-400 text-[#F4F4F5]'
                                            : 'bg-[#09090B] border-[#27272A] text-[#71717A] hover:border-zinc-600'
                                        }`}
                                      >
                                        <img
                                          src={compo.frontUrl || compo.url}
                                          alt={compoLabel}
                                          className="w-5 h-6 rounded object-cover object-top bg-white shrink-0 border border-[#27272A]"
                                        />
                                        <span className="truncate max-w-[165px] font-medium">
                                          {compoLabel}
                                        </span>
                                        {(compo.cardLanguage === 'en' ||
                                          compo.cardLanguage === 'pt') && (
                                          <span className="px-1 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[8.5px] font-semibold uppercase text-[#A1A1AA] shrink-0">
                                            {compo.cardLanguage === 'pt'
                                              ? 'PT'
                                              : 'EN'}
                                          </span>
                                        )}
                                        {canToggle && (
                                          <span
                                            className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                              isChecked
                                                ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                                                : 'border-zinc-600 text-transparent'
                                            }`}
                                          >
                                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }
                    )}
                  </div>
                )}

                {emptyMediaCount > 0 && selectedTypes.length > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {emptyMediaCount}{' '}
                      {emptyMediaCount === 1
                        ? `talento não possui mídias de ${formatPackageTypesLabel(selectedTypes)}`
                        : `talentos não possuem mídias de ${formatPackageTypesLabel(selectedTypes)}`}
                      . A pasta ainda será incluída no pacote.
                    </span>
                  </div>
                )}

                {/* Buscar e adicionar talentos do elenco */}
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={talentSearch}
                      onChange={(e) =>
                        setTalentSearch(stripEmojis(e.target.value))
                      }
                      placeholder="Buscar no elenco para adicionar talentos..."
                      className="w-full min-w-0 pl-8 pr-3 py-1.5 bg-[#141417] border border-[#27272A] focus:border-zinc-500 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                    />
                  </div>

                  {filteredSearchTalents.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
                      {filteredSearchTalents.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleAddTalentToSelection(t)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-[#A1A1AA]" />
                          <span>{getTalentName(t)}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#71717A] text-center py-1">
                      {activeTalentPool.length === 0
                        ? 'Nenhum talento ativo encontrado.'
                        : 'Nenhum outro talento encontrado para essa busca.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[#27272A] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    selectedTalents.length === 0 ||
                    selectedTypes.length === 0 ||
                    !normalizePackageLanguage(language, '')
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {isEditMode ? 'Salvando...' : 'Gerando pacote...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Package className="w-3.5 h-3.5" />
                      <span>
                        {isEditMode
                          ? 'Salvar alterações'
                          : 'Gerar pacote e link'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <TalentModelsPhotoPickerModal
        isOpen={Boolean(activePickerStep?.talent)}
        onClose={() => setPickerQueue([])}
        talent={activePickerStep?.talent || null}
        mediaKind={activePickerStep?.kind || 'MODELS'}
        globalAlbums={albumOptions}
        initialSelection={
          activePickerStep?.talent
            ? (activePickerStep.kind === 'POLA'
                ? selectedPolaMediaByTalent
                : selectedModelsMediaByTalent)[
                String(activePickerStep.talent.id)
              ] || null
            : null
        }
        onConfirm={(selection) => {
          const tid = String(activePickerStep?.talent?.id || '');
          const kind = activePickerStep?.kind;
          if (tid) {
            if (kind === 'POLA') {
              setSelectedPolaMediaByTalent((prev) => ({
                ...prev,
                [tid]: selection,
              }));
            } else {
              setSelectedModelsMediaByTalent((prev) => ({
                ...prev,
                [tid]: selection,
              }));
            }
          }
          setPickerQueue((prev) => prev.slice(1));
        }}
      />
    </div>
  );
}
