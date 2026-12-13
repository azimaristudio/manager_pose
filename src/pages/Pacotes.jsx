import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  PACKAGE_STATUS_META,
  PACKAGE_TYPES,
  buildPackagePublicUrl,
  buildPackageWhatsappUrl,
  deletePackage,
  formatPackageDateTime,
  subscribePackages,
} from '../services/packagesService';
import { stripEmojis } from '../utils/fichaValidation';
import SmartImage from '../components/ui/SmartImage';
import CreateOrAddPackageModal from '../components/packages/CreateOrAddPackageModal';
import PackageEvaluationModal from '../components/packages/PackageEvaluationModal';

export default function Pacotes({ talents = [], autoOpenCreate = false }) {
  const navigate = useNavigate();

  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isCreateOpen, setIsCreateOpen] = useState(Boolean(autoOpenCreate));
  const [evaluatingPkg, setEvaluatingPkg] = useState(null);
  const [confirmDeletePkg, setConfirmDeletePkg] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedToken, setCopiedToken] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (autoOpenCreate) {
      setIsCreateOpen(true);
    }
  }, [autoOpenCreate]);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribePackages(
      (items) => {
        setPackages(items);
        setLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar pacotes:', err);
        setLoading(false);
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const showToast = (title, type = 'success') => {
    setToast({ title, type });
    setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 3500);
  };

  const filteredPackages = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    return packages.filter((pkg) => {
      if (typeFilter !== 'ALL' && pkg.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && pkg.status !== statusFilter) return false;
      if (!q) return true;
      const t = String(pkg.title || '').toLowerCase();
      const c = String(pkg.clientName || '').toLowerCase();
      return t.includes(q) || c.includes(q);
    });
  }, [packages, searchQuery, typeFilter, statusFilter]);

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

  const handleConfirmDelete = async () => {
    const token = confirmDeletePkg?.token || confirmDeletePkg?.id;
    if (!token || isDeleting) return;
    setIsDeleting(true);
    try {
      await deletePackage(token);
      setConfirmDeletePkg(null);
      showToast('Pacote excluído.');
    } catch (err) {
      showToast(err?.message || 'Erro ao excluir pacote.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-14 overflow-x-clip">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
          <div className="space-y-1 min-w-0">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAFAFA]">
              Pacotes
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA]">
              Curadoria de castings para clientes e recebimento de seleções
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo pacote</span>
          </button>
        </header>

        {/* Filters */}
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                placeholder="Buscar por nome do pacote ou cliente..."
                className="w-full min-w-0 pl-9 pr-3 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-500 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]">
                {[
                  { id: 'ALL', label: 'Todos' },
                  { id: 'COMPO', label: 'COMPO' },
                  { id: 'MODELS', label: 'MODELS' },
                  { id: 'POLA', label: 'POLA' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      typeFilter === opt.id
                        ? 'bg-[#27272A] text-white'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 bg-[#09090B] p-1 rounded-xl border border-[#27272A]">
                {[
                  { id: 'ALL', label: 'Todos status' },
                  { id: 'awaiting_client', label: 'Aguardando cliente' },
                  { id: 'client_responded', label: 'Avaliado pelo cliente' },
                  { id: 'reviewed', label: 'Revisado' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      statusFilter === opt.id
                        ? 'bg-[#27272A] text-white'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#A1A1AA]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Carregando pacotes...</span>
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
              <Package className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">
                {packages.length === 0
                  ? 'Nenhum pacote criado ainda'
                  : 'Nenhum pacote encontrado'}
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {packages.length === 0
                  ? 'Selecione talentos e crie um pacote COMPO, MODELS ou POLA para compartilhar com seus clientes.'
                  : 'Ajuste os filtros ou a busca para visualizar outros pacotes.'}
              </p>
            </div>
            {packages.length === 0 && (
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
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPackages.map((pkg) => {
              const token = pkg.token || pkg.id;
              const publicUrl = buildPackagePublicUrl(token);
              const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
              const typeMeta = PACKAGE_TYPES[pkg.type] || PACKAGE_TYPES.MODELS;
              const statusMeta =
                PACKAGE_STATUS_META[pkg.status] ||
                PACKAGE_STATUS_META.awaiting_client;
              const selectedCount = Array.isArray(
                pkg.clientSelection?.selectedTalentIds
              )
                ? pkg.clientSelection.selectedTalentIds.length
                : 0;

              return (
                <div
                  key={token}
                  className="bg-[#141417] border border-[#27272A] hover:border-zinc-600 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-bold tracking-wider text-[#F4F4F5]">
                            {typeMeta.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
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

                      <button
                        type="button"
                        onClick={() => setConfirmDeletePkg(pkg)}
                        title="Excluir pacote"
                        aria-label={`Excluir ${pkg.title}`}
                        className="p-1.5 rounded-lg text-[#71717A] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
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
                      onClick={() => handleCopyUrl(token)}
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
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors"
                    >
                      <MessageCircle className="w-3 h-3 text-emerald-400" />
                      <span>WhatsApp</span>
                    </a>

                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors"
                    >
                      <ExternalLink className="w-3 h-3 text-[#A1A1AA]" />
                      <span>Prévia</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setEvaluatingPkg(pkg)}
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

      {/* Create Modal */}
      <CreateOrAddPackageModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        initialTalents={[]}
        allTalents={talents}
        existingPackages={packages}
        defaultMode="create"
        onPackageCreated={() => showToast('Pacote criado com sucesso!')}
      />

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
      />

      {/* Confirm Delete Modal */}
      {confirmDeletePkg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isDeleting && setConfirmDeletePkg(null)}
        >
          <div
            className="w-[calc(100vw-2rem)] sm:w-full max-w-sm bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  Excluir pacote?
                </h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  O link público de &ldquo;{confirmDeletePkg.title}&rdquo; deixará
                  de funcionar imediatamente.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeletePkg(null)}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Excluir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] max-w-sm bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs text-[#F4F4F5] animate-content-fade">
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
