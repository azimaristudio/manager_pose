import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Info,
  Loader2,
  Lock,
  MessageCircle,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../firebase';
import PageHeader from '../components/ui/PageHeader';
import {
  PACKAGE_STATUS_META,
  PACKAGE_TYPES,
  buildPackagePublicUrl,
  buildPackageWhatsappUrl,
  formatPackageDateTime,
  getPackageLanguageMeta,
  getPackageTrashRemainingDays,
  getPackageTypes,
  markPackageAsSent,
  movePackageToTrash,
  permanentlyDeletePackage,
  purgeExpiredPackages,
  resolvePackageDispatchStatus,
  restorePackageFromTrash,
  setPackagesClosedStatus,
  splitPackagesByTrash,
  subscribePackages,
} from '../services/packagesService';
import { stripEmojis } from '../utils/fichaValidation';
import SmartImage from '../components/ui/SmartImage';
import SlidingIndicator, {
  useSlidingIndicator,
} from '../components/ui/SlidingIndicator';
import CreateOrAddPackageModal from '../components/packages/CreateOrAddPackageModal';
import PackageEvaluationModal from '../components/packages/PackageEvaluationModal';

const EMPTY_TALENTS = [];

export default function Pacotes({ talents = [], autoOpenCreate = false }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAdmin, authLoading } = useAuth();

  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState(() =>
    searchParams.get('view') === 'trash' ? 'trash' : 'active'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [closedFilter, setClosedFilter] = useState('ALL');

  const [selectedTokens, setSelectedTokens] = useState([]);
  const [bulkLoading, setBulkLoading] = useState('');
  const [editingPkg, setEditingPkg] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);

  const [isCreateOpen, setIsCreateOpen] = useState(Boolean(autoOpenCreate));
  const [evaluatingPkg, setEvaluatingPkg] = useState(null);
  const [movingToTrashToken, setMovingToTrashToken] = useState('');
  const [restoringToken, setRestoringToken] = useState('');
  const [permanentDeletePkg, setPermanentDeletePkg] = useState(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedToken, setCopiedToken] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (autoOpenCreate) {
      setIsCreateOpen(true);
    }
  }, [autoOpenCreate]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setPackages([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const unsub = subscribePackages(
      (items) => {
        setPackages(Array.isArray(items) ? items : []);
        setLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar pacotes:', err);
        setLoading(false);
      },
      { includeDeleted: true }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, authLoading]);

  const { active: activePackages, trashed: trashedPackages } = useMemo(
    () => splitPackagesByTrash(packages),
    [packages]
  );

  useEffect(() => {
    if (isAdmin && trashedPackages.length > 0) {
      purgeExpiredPackages(trashedPackages, { isAdmin });
    }
  }, [isAdmin, trashedPackages]);

  useEffect(() => {
    if (viewMode === 'trash') {
      setSelectedTokens([]);
      setContextMenu(null);
    }
  }, [viewMode]);

  useEffect(() => {
    const targetToken =
      searchParams.get('evaluate') || searchParams.get('token');
    if (!targetToken || activePackages.length === 0) return;

    const matched = activePackages.find(
      (p) => String(p.token || p.id) === String(targetToken)
    );
    if (matched) {
      if (searchParams.get('evaluate') || matched.clientSelection) {
        setEvaluatingPkg(matched);
      } else {
        setSearchQuery(matched.title || '');
      }
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('evaluate');
      nextParams.delete('token');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams, activePackages]);

  useEffect(() => {
    const activeSet = new Set(
      activePackages.map((p) => String(p.token || p.id))
    );
    setSelectedTokens((prev) => {
      const next = prev.filter((tok) => activeSet.has(tok));
      return next.length === prev.length ? prev : next;
    });
  }, [activePackages]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const handlePointerDown = (e) => {
      if (e.target?.closest?.('[data-package-context-menu="true"]')) return;
      setContextMenu(null);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    const handleClose = () => setContextMenu(null);
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [contextMenu]);

  const showToast = (title, type = 'success') => {
    setToast({ title, type });
    setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 3500);
  };

  const closedPackagesCount = useMemo(
    () => activePackages.filter((p) => p.isClosed === true).length,
    [activePackages]
  );

  const openPackagesCount = useMemo(
    () => activePackages.length - closedPackagesCount,
    [activePackages.length, closedPackagesCount]
  );

  const viewModeIndicator = useSlidingIndicator(viewMode, [
    activePackages.length,
    trashedPackages.length,
  ]);
  const typeFilterIndicator = useSlidingIndicator(typeFilter);
  const statusFilterIndicator = useSlidingIndicator(statusFilter, [viewMode]);
  const closedFilterIndicator = useSlidingIndicator(closedFilter, [
    viewMode,
    activePackages.length,
    openPackagesCount,
    closedPackagesCount,
  ]);

  const selectedTokenSet = useMemo(
    () => new Set(selectedTokens),
    [selectedTokens]
  );

  const selectedActivePackages = useMemo(
    () =>
      activePackages.filter((p) =>
        selectedTokenSet.has(String(p.token || p.id))
      ),
    [activePackages, selectedTokenSet]
  );

  const filteredPackages = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    const sourceList = viewMode === 'trash' ? trashedPackages : activePackages;
    return sourceList.filter((pkg) => {
      if (typeFilter !== 'ALL' && !getPackageTypes(pkg).includes(typeFilter)) {
        return false;
      }
      if (
        viewMode === 'active' &&
        statusFilter !== 'ALL' &&
        pkg.status !== statusFilter
      ) {
        return false;
      }
      if (viewMode === 'active') {
        if (closedFilter === 'CLOSED' && pkg.isClosed !== true) return false;
        if (closedFilter === 'OPEN' && pkg.isClosed === true) return false;
      }
      if (!q) return true;
      const t = String(pkg.title || '').toLowerCase();
      const c = String(pkg.clientName || '').toLowerCase();
      return t.includes(q) || c.includes(q);
    });
  }, [
    activePackages,
    trashedPackages,
    viewMode,
    searchQuery,
    typeFilter,
    statusFilter,
    closedFilter,
  ]);

  const filteredActiveTokens = useMemo(
    () =>
      viewMode === 'active'
        ? filteredPackages.map((p) => String(p.token || p.id))
        : [],
    [viewMode, filteredPackages]
  );

  const allFilteredSelected =
    filteredActiveTokens.length > 0 &&
    filteredActiveTokens.every((tok) => selectedTokenSet.has(tok));

  const handleCopyUrl = async (token) => {
    const url = buildPackagePublicUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken((curr) => (curr === token ? '' : curr)), 2200);
      showToast('Link do pacote copiado!');
    } catch {
      showToast('Não foi possível copiar o link.', 'error');
    }
  };

  const handleMoveToTrash = async (pkg) => {
    const token = pkg?.token || pkg?.id;
    if (!token || movingToTrashToken) return;
    setMovingToTrashToken(token);
    try {
      await movePackageToTrash(pkg, user);
      showToast(
        'Pacote movido para a lixeira. Será excluído permanentemente em 15 dias.'
      );
    } catch (err) {
      showToast(
        err?.message || 'Erro ao mover pacote para a lixeira.',
        'error'
      );
    } finally {
      setMovingToTrashToken('');
    }
  };

  const handleRestorePackage = async (pkg) => {
    const token = pkg?.token || pkg?.id;
    if (!token || restoringToken) return;
    setRestoringToken(token);
    try {
      await restorePackageFromTrash(pkg, user);
      setEvaluatingPkg((curr) =>
        curr && String(curr.token || curr.id) === String(token) ? null : curr
      );
      showToast('Pacote restaurado com sucesso.');
    } catch (err) {
      showToast(err?.message || 'Erro ao restaurar pacote.', 'error');
    } finally {
      setRestoringToken('');
    }
  };

  const handleConfirmPermanentDelete = async () => {
    const token = permanentDeletePkg?.token || permanentDeletePkg?.id;
    if (
      !token ||
      isDeleting ||
      deleteConfirmInput.trim().toLowerCase() !== 'excluir'
    ) {
      return;
    }
    setIsDeleting(true);
    try {
      await permanentlyDeletePackage(permanentDeletePkg, user);
      setEvaluatingPkg((curr) =>
        curr && String(curr.token || curr.id) === String(token) ? null : curr
      );
      setPermanentDeletePkg(null);
      setDeleteConfirmInput('');
      showToast('Pacote excluído definitivamente.');
    } catch (err) {
      showToast(
        err?.message || 'Erro ao excluir pacote definitivamente.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'trash') {
      setViewMode('trash');
    }
  }, [searchParams]);

  useEffect(() => {
    const reviewParam = searchParams.get('review');
    if (!reviewParam || loading) return;

    const match = packages.find(
      (p) => String(p.token || p.id) === String(reviewParam)
    );
    if (match) {
      if (match.isDeleted === true) {
        setViewMode('trash');
      }
      setEvaluatingPkg(match);
    } else {
      showToast('Este pacote já foi excluído definitivamente do sistema.');
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('review');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, loading, packages]);

  const toggleSelectToken = (token) => {
    const clean = String(token || '');
    if (!clean) return;
    setSelectedTokens((prev) =>
      prev.includes(clean)
        ? prev.filter((item) => item !== clean)
        : [...prev, clean]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (filteredActiveTokens.length === 0) return;
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredActiveTokens);
      setSelectedTokens((prev) => prev.filter((tok) => !filteredSet.has(tok)));
    } else {
      setSelectedTokens((prev) =>
        Array.from(new Set([...prev, ...filteredActiveTokens]))
      );
    }
  };

  const openContextMenuAt = (e, pkg, anchorEl = null) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 224;
    const menuHeight = 228;
    let rawX = e.clientX;
    let rawY = e.clientY;
    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      rawX = rect.right - menuWidth;
      rawY = rect.bottom + 6;
    }
    const maxX = Math.max(12, window.innerWidth - menuWidth - 12);
    const maxY = Math.max(12, window.innerHeight - menuHeight - 12);
    setContextMenu({
      x: Math.min(Math.max(12, rawX), maxX),
      y: Math.min(Math.max(12, rawY), maxY),
      pkg,
    });
  };

  const handleToggleSingleClosed = async (pkg) => {
    if (!pkg) return;
    const nextClosed = pkg.isClosed !== true;
    try {
      await setPackagesClosedStatus([pkg], nextClosed, user);
      showToast(
        nextClosed
          ? 'Pacote marcado como Fechado.'
          : 'Pacote reaberto como Não fechado.'
      );
    } catch (err) {
      showToast(
        err?.message || 'Erro ao atualizar status do pacote.',
        'error'
      );
    }
  };

  const handleMarkPackageSent = async (
    pkg,
    channel = 'Manual',
    { silent = false } = {}
  ) => {
    if (!pkg) return;
    try {
      await markPackageAsSent(pkg, { channel, user });
      if (!silent) {
        showToast('Pacote marcado como enviado.');
      }
    } catch (err) {
      if (!silent) {
        showToast(
          err?.message || 'Erro ao marcar pacote como enviado.',
          'error'
        );
      }
    }
  };

  const handleBulkClosedStatus = async (nextClosed) => {
    if (selectedActivePackages.length === 0 || bulkLoading) return;
    setBulkLoading(nextClosed ? 'close' : 'open');
    try {
      await setPackagesClosedStatus(selectedActivePackages, nextClosed, user);
      const count = selectedActivePackages.length;
      setSelectedTokens([]);
      showToast(
        nextClosed
          ? `${count} ${count === 1 ? 'pacote marcado' : 'pacotes marcados'} como Fechados.`
          : `${count} ${count === 1 ? 'pacote marcado' : 'pacotes marcados'} como Não fechados.`
      );
    } catch (err) {
      showToast(
        err?.message || 'Erro ao atualizar pacotes selecionados.',
        'error'
      );
    } finally {
      setBulkLoading('');
    }
  };

  const handleBulkMoveToTrash = async () => {
    if (selectedActivePackages.length === 0 || bulkLoading) return;
    setBulkLoading('trash');
    try {
      const results = await Promise.allSettled(
        selectedActivePackages.map((p) => movePackageToTrash(p, user))
      );
      const okCount = results.filter((r) => r.status === 'fulfilled').length;
      setSelectedTokens([]);
      if (okCount > 0) {
        showToast(
          `${okCount} ${okCount === 1 ? 'pacote movido' : 'pacotes movidos'} para a lixeira (15 dias).`
        );
      } else {
        showToast('Não foi possível mover os pacotes para a lixeira.', 'error');
      }
    } finally {
      setBulkLoading('');
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-14 overflow-x-clip">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <PageHeader
          title="Pacotes"
          subtitle="Curadoria de castings para clientes e recebimento de seleções"
          headerClassName="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2"
        >

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo pacote</span>
          </button>
        </PageHeader>

        {/* Filters */}
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="relative w-full xl:flex-1 xl:min-w-[240px] xl:max-w-sm shrink-0">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                placeholder="Buscar por nome do pacote ou cliente..."
                className="w-full min-w-0 pl-9 pr-3 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-500 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
              />
            </div>

            <div
              className="hidden xl:block h-6 w-px bg-[#27272A] shrink-0"
              aria-hidden="true"
            />

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div
                ref={viewModeIndicator.containerRef}
                className="relative inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]"
              >
                <SlidingIndicator
                  style={viewModeIndicator.indicatorStyle}
                  variant="pill"
                />
                <button
                  ref={viewModeIndicator.registerItem('active')}
                  type="button"
                  onClick={() => {
                    setViewMode('active');
                    if (searchParams.get('view')) {
                      const nextParams = new URLSearchParams(searchParams);
                      nextParams.delete('view');
                      setSearchParams(nextParams, { replace: true });
                    }
                  }}
                  className={`relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === 'active'
                      ? 'text-white'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  <span>Ativos ({activePackages.length})</span>
                </button>
                <button
                  ref={viewModeIndicator.registerItem('trash')}
                  type="button"
                  onClick={() => setViewMode('trash')}
                  className={`relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === 'trash'
                      ? 'text-white'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Lixeira ({trashedPackages.length})</span>
                </button>
              </div>

              <div
                ref={typeFilterIndicator.containerRef}
                className="relative inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]"
              >
                <SlidingIndicator
                  style={typeFilterIndicator.indicatorStyle}
                  variant="pill"
                />
                {[
                  { id: 'ALL', label: 'Todos' },
                  { id: 'COMPO', label: 'COMPO' },
                  { id: 'MODELS', label: 'MODELS' },
                  { id: 'POLA', label: 'POLA' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    ref={typeFilterIndicator.registerItem(opt.id)}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      typeFilter === opt.id
                        ? 'text-white'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {viewMode === 'active' && (
                <div
                  ref={statusFilterIndicator.containerRef}
                  className="relative inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]"
                >
                  <SlidingIndicator
                    style={statusFilterIndicator.indicatorStyle}
                    variant="pill"
                  />
                  {[
                    { id: 'ALL', label: 'Todos status' },
                    { id: 'awaiting_client', label: 'Aguardando cliente' },
                    { id: 'client_responded', label: 'Avaliado pelo cliente' },
                    { id: 'reviewed', label: 'Revisado' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      ref={statusFilterIndicator.registerItem(opt.id)}
                      type="button"
                      onClick={() => setStatusFilter(opt.id)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        statusFilter === opt.id
                          ? 'text-white'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {viewMode === 'active' && (
                <div
                  ref={closedFilterIndicator.containerRef}
                  className="relative inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]"
                >
                  <SlidingIndicator
                    style={closedFilterIndicator.indicatorStyle}
                    variant="pill"
                  />
                  {[
                    { id: 'ALL', label: `Todos (${activePackages.length})` },
                    {
                      id: 'OPEN',
                      label: `Não fechados (${openPackagesCount})`,
                    },
                    {
                      id: 'CLOSED',
                      label: `Fechados (${closedPackagesCount})`,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      ref={closedFilterIndicator.registerItem(opt.id)}
                      type="button"
                      onClick={() => setClosedFilter(opt.id)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        closedFilter === opt.id
                          ? 'text-white'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {viewMode === 'active' && filteredPackages.length > 0 && (
            <div className="pt-2.5 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <span
                  data-card-checkbox={
                    allFilteredSelected ? 'checked' : 'unchecked'
                  }
                  className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                    allFilteredSelected
                      ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                      : 'bg-[#09090B] border-zinc-600 text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span>Selecionar todos</span>
              </button>

              {selectedTokens.length > 0 && (
                <span className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                  {selectedTokens.length}{' '}
                  {selectedTokens.length === 1 ? 'selecionado' : 'selecionados'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bulk Action Bar */}
        {viewMode === 'active' && selectedTokens.length > 0 && (
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-content-fade">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-full bg-[#FAFAFA] text-[#09090B] text-xs font-semibold tabular-nums">
                {selectedTokens.length}{' '}
                {selectedTokens.length === 1 ? 'selecionado' : 'selecionados'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(bulkLoading)}
                onClick={() => handleBulkClosedStatus(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
              >
                {bulkLoading === 'close' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Marcar como Fechados</span>
              </button>

              <button
                type="button"
                disabled={Boolean(bulkLoading)}
                onClick={() => handleBulkClosedStatus(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
              >
                {bulkLoading === 'open' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-[#A1A1AA]" />
                )}
                <span>Marcar como Não fechados</span>
              </button>

              <button
                type="button"
                disabled={Boolean(bulkLoading)}
                onClick={handleBulkMoveToTrash}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/35 hover:bg-rose-500/20 text-xs font-semibold text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
              >
                {bulkLoading === 'trash' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Mover para lixeira</span>
              </button>

              <button
                type="button"
                disabled={Boolean(bulkLoading)}
                onClick={() => setSelectedTokens([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar seleção</span>
              </button>
            </div>
          </div>
        )}

        {/* Trash Retention Info Banner */}
        {viewMode === 'trash' && (
          <div className="bg-[#141417] border border-dashed border-rose-500/40 rounded-2xl px-4 py-3 flex items-center gap-3 text-xs text-[#F4F4F5]">
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <p className="text-[#A1A1AA] leading-relaxed">
              Pacotes na lixeira ficam inacessíveis para clientes e são excluídos definitivamente após 15 dias.
            </p>
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#A1A1AA]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Carregando pacotes...</span>
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
              {viewMode === 'trash' ? (
                <Trash2 className="w-5 h-5" />
              ) : (
                <Package className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">
                {viewMode === 'trash'
                  ? trashedPackages.length === 0
                    ? 'A lixeira de pacotes está vazia'
                    : 'Nenhum pacote encontrado na lixeira'
                  : activePackages.length === 0
                  ? 'Nenhum pacote criado ainda'
                  : 'Nenhum pacote encontrado'}
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {viewMode === 'trash'
                  ? trashedPackages.length === 0
                    ? 'Pacotes removidos permanecem aqui por 15 dias antes da exclusão definitiva.'
                    : 'Ajuste os filtros ou a busca para visualizar outros pacotes na lixeira.'
                  : activePackages.length === 0
                  ? 'Selecione talentos e crie um pacote COMPO, MODELS ou POLA para compartilhar com seus clientes.'
                  : 'Ajuste os filtros ou a busca para visualizar outros pacotes.'}
              </p>
            </div>
            {viewMode === 'active' && activePackages.length === 0 && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Criar primeiro pacote</span>
              </button>
            )}
          </div>
        ) : viewMode === 'trash' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPackages.map((pkg) => {
              const token = pkg.token || pkg.id;
              const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
              const pkgTypes = getPackageTypes(pkg);
              const langMeta = getPackageLanguageMeta(pkg.language);
              const remainingDays = getPackageTrashRemainingDays(pkg);
              const remainingLabel =
                remainingDays === null
                  ? 'Expira em 15 dias'
                  : remainingDays <= 0
                  ? 'Expira hoje'
                  : remainingDays === 1
                  ? 'Expira em 1 dia'
                  : `Expira em ${remainingDays} dias`;

              return (
                <div
                  key={token}
                  className="bg-[#141417] border border-dashed border-[#27272A] hover:border-zinc-600 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {pkgTypes.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-bold tracking-wider text-[#F4F4F5]"
                            >
                              {PACKAGE_TYPES[t]?.label || t}
                            </span>
                          ))}
                          {langMeta && (
                            <span
                              title={langMeta.label}
                              className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold tracking-wider text-[#A1A1AA]"
                            >
                              {langMeta.shortLabel}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-dashed border-rose-500/45 text-[10px] font-medium tabular-nums">
                            {remainingLabel}
                          </span>
                        </div>
                        <h2 className="font-serif text-lg font-medium text-[#FAFAFA] truncate">
                          {pkg.title}
                        </h2>
                        <p className="text-xs text-[#A1A1AA] truncate">
                          Para:{' '}
                          <strong className="text-[#F4F4F5] font-medium">
                            {pkg.clientName}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {/* Avatar Stack */}
                    <div className="flex items-center gap-2.5 min-w-0 pt-1">
                      <div className="flex -space-x-2 shrink-0">
                        {pkgTalents.slice(0, 4).map((t) => (
                          <div
                            key={t.talentId}
                            className="w-8 h-8 rounded-full bg-[#09090B] border-2 border-[#141417] overflow-hidden flex items-center justify-center"
                          >
                            {t.coverPhoto ? (
                              <SmartImage
                                src={t.coverPhoto}
                                alt={t.nomeArtistico}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <User className="w-3.5 h-3.5 text-[#71717A]" />
                            )}
                          </div>
                        ))}
                        {pkgTalents.length > 4 && (
                          <div className="w-8 h-8 rounded-full bg-[#09090B] border-2 border-[#141417] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5]">
                            +{pkgTalents.length - 4}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-[#A1A1AA] truncate">
                        {pkgTalents.length}{' '}
                        {pkgTalents.length === 1 ? 'talento' : 'talentos'}
                      </span>
                    </div>

                    {/* Deletion Review Banner */}
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[11px] font-medium text-red-400 leading-snug">
                            Exclusão solicitada por {pkg.deletedBy || 'Booker'}{' '}
                            em {formatPackageDateTime(pkg.deletedAt)}
                          </p>
                          <p className="text-[11px] text-[#A1A1AA]">
                            Remoção definitiva automática:{' '}
                            <span className="font-medium text-[#F4F4F5]">
                              {remainingLabel.toLowerCase()}
                            </span>
                            .
                          </p>
                          {!isAdmin && (
                            <p className="text-[10px] text-[#A1A1AA] leading-relaxed">
                              Apenas administradores podem confirmar a exclusão
                              definitiva imediata.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Trash Actions */}
                  <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEvaluatingPkg(pkg)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#A1A1AA]" />
                        <span>Revisar</span>
                      </button>

                      <button
                        type="button"
                        disabled={restoringToken === token}
                        onClick={() => handleRestorePackage(pkg)}
                        className="theme-dark-preserve inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {restoringToken === token ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>Restaurar</span>
                      </button>
                    </div>

                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteConfirmInput('');
                          setPermanentDeletePkg(pkg);
                        }}
                        className="theme-dark-preserve inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Confirmar exclusão</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Apenas administradores podem confirmar a exclusão definitiva imediata."
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-xs font-medium text-[#71717A] opacity-60 cursor-not-allowed"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Confirmar exclusão</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPackages.map((pkg) => {
              const token = pkg.token || pkg.id;
              const publicUrl = buildPackagePublicUrl(token);
              const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
              const pkgTypes = getPackageTypes(pkg);
              const langMeta = getPackageLanguageMeta(pkg.language);
              const statusMeta =
                PACKAGE_STATUS_META[pkg.status] ||
                PACKAGE_STATUS_META.awaiting_client;
              const selectedCount = Array.isArray(
                pkg.clientSelection?.selectedTalentIds
              )
                ? pkg.clientSelection.selectedTalentIds.length
                : 0;

              const isSelected = selectedTokenSet.has(String(token));
              const isClosed = pkg.isClosed === true;
              const dispatchStatus = resolvePackageDispatchStatus(pkg);

              return (
                <div
                  key={token}
                  role="button"
                  tabIndex={0}
                  onClick={() => setEvaluatingPkg(pkg)}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === 'Enter' || e.key === ' ')
                    ) {
                      e.preventDefault();
                      setEvaluatingPkg(pkg);
                    }
                  }}
                  onContextMenu={(e) => openContextMenuAt(e, pkg)}
                  className={`bg-[#141417] hover:bg-[#1C1C21] border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/60 ${
                    isSelected
                      ? 'border-[#FAFAFA]/60 ring-1 ring-[#FAFAFA]/20'
                      : 'border-[#27272A] hover:border-zinc-500'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectToken(token);
                          }}
                          data-card-checkbox={
                            isSelected ? 'checked' : 'unchecked'
                          }
                          aria-label={`Selecionar pacote ${pkg.title}`}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                              : 'bg-[#09090B] border-zinc-600 hover:border-zinc-400 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </button>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {pkgTypes.map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-bold tracking-wider text-[#F4F4F5]"
                              >
                                {PACKAGE_TYPES[t]?.label || t}
                              </span>
                            ))}
                            {langMeta && (
                              <span
                                title={langMeta.label}
                                className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold tracking-wider text-[#A1A1AA]"
                              >
                                {langMeta.shortLabel}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            {dispatchStatus === 'link_gerado' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#09090B] text-[#A1A1AA] border border-dashed border-zinc-700 text-[10px] font-medium">
                                Link gerado
                              </span>
                            )}
                            {isClosed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Fechado</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/5 text-amber-400 border border-amber-500/30">
                                <span>Não fechado</span>
                              </span>
                            )}
                          </div>
                          <h2 className="font-serif text-lg font-medium text-[#FAFAFA] truncate">
                            {pkg.title}
                          </h2>
                          <p className="text-xs text-[#A1A1AA] truncate">
                            Para:{' '}
                            <strong className="text-[#F4F4F5] font-medium">
                              {pkg.clientName}
                            </strong>
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={movingToTrashToken === token}
                        onClick={(e) => openContextMenuAt(e, pkg, e.currentTarget)}
                        title="Ações do pacote"
                        aria-label={`Ações para ${pkg.title}`}
                        className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {movingToTrashToken === token ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <MoreVertical className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Avatar Stack + Selection Summary */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex -space-x-2 shrink-0">
                          {pkgTalents.slice(0, 4).map((t) => (
                            <div
                              key={t.talentId}
                              className="w-8 h-8 rounded-full bg-[#09090B] border-2 border-[#141417] overflow-hidden flex items-center justify-center"
                            >
                              {t.coverPhoto ? (
                                <SmartImage
                                  src={t.coverPhoto}
                                  alt={t.nomeArtistico}
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <User className="w-3.5 h-3.5 text-[#71717A]" />
                              )}
                            </div>
                          ))}
                          {pkgTalents.length > 4 && (
                            <div className="w-8 h-8 rounded-full bg-[#09090B] border-2 border-[#141417] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5]">
                              +{pkgTalents.length - 4}
                            </div>
                          )}
                        </div>
                        <span className="text-xs text-[#A1A1AA] truncate">
                          {pkgTalents.length}{' '}
                          {pkgTalents.length === 1 ? 'talento' : 'talentos'}
                        </span>
                      </div>

                      {pkg.clientSelection && (
                        <span className="text-[11px] font-semibold text-sky-300 shrink-0 tabular-nums">
                          {selectedCount} de {pkgTalents.length} selecionados
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#71717A]">
                      Criado em {formatPackageDateTime(pkg.createdAt)} por{' '}
                      {pkg.createdBy || 'Booker'}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyUrl(token);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                    >
                      {copiedToken === token ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-[#A1A1AA]" />
                      )}
                      <span>
                        {copiedToken === token ? 'Copiado' : 'Copiar link'}
                      </span>
                    </button>

                    <a
                      href={buildPackageWhatsappUrl(pkg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkPackageSent(pkg, 'WhatsApp', { silent: true });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors"
                    >
                      <MessageCircle className="w-3 h-3 text-emerald-400" />
                      <span>WhatsApp</span>
                    </a>

                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors"
                    >
                      <ExternalLink className="w-3 h-3 text-[#A1A1AA]" />
                      <span>Prévia</span>
                    </a>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEvaluatingPkg(pkg);
                      }}
                      className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>
                        {pkg.clientSelection ? 'Ver seleção' : 'Detalhes'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <CreateOrAddPackageModal
        isOpen={isCreateOpen || Boolean(editingPkg)}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingPkg(null);
        }}
        initialTalents={EMPTY_TALENTS}
        allTalents={talents}
        existingPackages={activePackages}
        defaultMode="create"
        editingPackage={editingPkg}
        onPackageCreated={() => showToast('Pacote criado com sucesso!')}
        onPackageUpdated={(res) =>
          showToast(
            res?.refreshedOnly
              ? 'Mídias do elenco atualizadas!'
              : 'Pacote atualizado com sucesso!'
          )
        }
      />

      {/* Floating Right-Click / More Context Menu */}
      {contextMenu?.pkg && (
        <div
          data-package-context-menu="true"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-[65] w-56 bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 text-xs text-[#F4F4F5] animate-content-fade"
          role="menu"
        >
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.pkg;
              setContextMenu(null);
              setEditingPkg(target);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            role="menuitem"
          >
            <Pencil className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Editar pacote</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = contextMenu.pkg;
              setContextMenu(null);
              handleToggleSingleClosed(target);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            role="menuitem"
          >
            {contextMenu.pkg.isClosed ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reabrir como Não fechado</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Marcar como Fechado</span>
              </>
            )}
          </button>

          {resolvePackageDispatchStatus(contextMenu.pkg) === 'link_gerado' && (
            <button
              type="button"
              onClick={() => {
                const target = contextMenu.pkg;
                setContextMenu(null);
                handleMarkPackageSent(target, 'Manual');
              }}
              className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              role="menuitem"
            >
              <Send className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Marcar como enviado</span>
            </button>
          )}

          <div className="my-1 border-t border-[#27272A]" />

          <button
            type="button"
            onClick={() => {
              const tok = contextMenu.pkg.token || contextMenu.pkg.id;
              setContextMenu(null);
              handleCopyUrl(tok);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            role="menuitem"
          >
            <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Copiar link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const tok = contextMenu.pkg.token || contextMenu.pkg.id;
              setContextMenu(null);
              window.open(
                buildPackagePublicUrl(tok),
                '_blank',
                'noopener,noreferrer'
              );
            }}
            className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            role="menuitem"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Abrir prévia</span>
          </button>

          <div className="my-1 border-t border-[#27272A]" />

          <button
            type="button"
            onClick={() => {
              const target = contextMenu.pkg;
              setContextMenu(null);
              handleMoveToTrash(target);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            role="menuitem"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Mover para lixeira</span>
          </button>
        </div>
      )}

      {/* Evaluation Modal */}
      <PackageEvaluationModal
        isOpen={Boolean(evaluatingPkg)}
        pkg={evaluatingPkg}
        onClose={() => setEvaluatingPkg(null)}
        onMarkedReviewed={() =>
          showToast('Pacote marcado como revisado com sucesso.')
        }
        onOpenTalent={(talentId) => {
          setEvaluatingPkg(null);
          navigate(`/talentos?talent=${encodeURIComponent(talentId)}`);
        }}
        isRestoring={
          Boolean(evaluatingPkg) &&
          restoringToken === (evaluatingPkg.token || evaluatingPkg.id)
        }
        onRestorePackage={handleRestorePackage}
        onConfirmPermanentDelete={(pkg) => {
          setDeleteConfirmInput('');
          setPermanentDeletePkg(pkg);
        }}
      />

      {/* Admin Permanent Delete Confirmation Modal */}
      {permanentDeletePkg && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
          onClick={() => {
            if (!isDeleting) {
              setPermanentDeletePkg(null);
              setDeleteConfirmInput('');
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="permanent-delete-package-title"
        >
          <div
            className="w-[calc(100vw-2rem)] sm:w-full max-w-md bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="permanent-delete-package-title"
                  className="text-base font-semibold text-[#F4F4F5]"
                >
                  Excluir pacote permanentemente?
                </h3>
              </div>
            </div>

            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs font-medium text-red-400">
              Atenção: esta ação é permanente e irreversível.
            </div>

            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Ao confirmar, o pacote{' '}
              <span className="font-semibold text-[#F4F4F5]">
                &ldquo;{permanentDeletePkg.title}&rdquo;
              </span>{' '}
              ({permanentDeletePkg.clientName}) será removido definitivamente do
              sistema e não poderá ser recuperado.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-permanent-delete-package-input"
                className="block text-xs text-[#A1A1AA]"
              >
                Para confirmar, digite{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] font-mono font-semibold text-red-400">
                  excluir
                </code>{' '}
                no campo abaixo:
              </label>
              <input
                id="confirm-permanent-delete-package-input"
                type="text"
                autoComplete="off"
                placeholder="Digite excluir"
                value={deleteConfirmInput}
                disabled={isDeleting}
                onChange={(e) =>
                  setDeleteConfirmInput(stripEmojis(e.target.value))
                }
                className="w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-red-500 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#27272A]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setPermanentDeletePkg(null);
                  setDeleteConfirmInput('');
                }}
                className="px-4 py-2 rounded-lg bg-[#09090B] hover:bg-[#1C1C21] border border-[#27272A] text-xs font-medium text-[#F4F4F5] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  isDeleting ||
                  deleteConfirmInput.trim().toLowerCase() !== 'excluir'
                }
                onClick={handleConfirmPermanentDelete}
                className="theme-dark-preserve inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Excluindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir definitivamente</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-4 sm:left-auto right-4 sm:right-5 z-[70] max-w-[calc(100vw-2rem)] sm:max-w-sm bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs text-[#F4F4F5] animate-content-fade">
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="flex-1">{toast.title}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
