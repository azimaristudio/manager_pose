import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Users,
  User,
  Handshake,
  IdCard,
  Sparkles,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Building2,
  Star,
  Pencil,
  Check,
  Phone,
  MessageCircle,
  Share2,
  UserPlus,
  Copy,
  X,
  Download,
} from 'lucide-react';
import { TableRowSkeleton } from './ui/Skeleton';
import SmartImage from './ui/SmartImage';
import PageHeader from './ui/PageHeader';
import TalentOverviewModal from './talents/TalentOverviewModal';
import ErrorBoundary from './ErrorBoundary';
import { stripEmojis } from '../utils/fichaValidation';
import {
  toBrazilianTitleCase,
  normalizeStateUF,
} from '../utils/textFormatters';
import {
  extractContactPhone,
  extractContactEmail,
  sanitizePhoneDigits,
  buildTelHref,
  buildWhatsAppHref,
  downloadVCard,
  downloadBulkVCard,
  copyTextToClipboard,
  shareContactInfo,
} from '../utils/contactActions';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const TABS = [
  { id: 'clientes', label: 'Clientes', icon: User },
  { id: 'fornecedores', label: 'Fornecedores', icon: Handshake },
  { id: 'outros', label: 'Outros Contatos', icon: IdCard },
  { id: 'talentos', label: 'Talentos', icon: Sparkles },
];

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function getNormalizedFirstLetter(value) {
  const clean = String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return clean.charAt(0);
}

function formatTalentLocation(talent) {
  const rawCity =
    talent?.personal?.city ||
    talent?.city ||
    talent?.overview?.info?.city ||
    '';
  const rawState =
    talent?.personal?.state ||
    talent?.state ||
    talent?.overview?.info?.state ||
    '';

  const city = toBrazilianTitleCase(rawCity);
  const state = normalizeStateUF(rawState);

  if (city && state) return `${city}, ${state}`;
  if (city) return city;
  if (state) return state;

  const fallback =
    talent?.location ||
    talent?.personal?.birthCity ||
    talent?.overview?.info?.location ||
    '';
  return fallback ? toBrazilianTitleCase(fallback) : '—';
}

function getStatusBadgeClasses(statusLabel) {
  const normalized = String(statusLabel || 'Ativo')
    .trim()
    .toLowerCase();
  if (normalized === 'ativo') {
    return {
      pill: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
      dot: 'bg-emerald-400',
    };
  }
  if (normalized.includes('stand')) {
    return {
      pill: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
      dot: 'bg-amber-400',
    };
  }
  return {
    pill: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/20',
    dot: 'bg-zinc-400',
  };
}

export default function Contacts({
  contactsData,
  onUpdateContactBooker,
  isLoading: externalLoading,
  talents = [],
  talentsLoading = false,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('fornecedores');
  const [activeLetter, setActiveLetter] = useState('TODOS');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookerDrafts, setBookerDrafts] = useState({});
  const [localLoading, setLocalLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState('');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectedTalentId, setSelectedTalentId] = useState(null);
  const [indicatorStyle, setIndicatorStyle] = useState({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const tabContainerRef = useRef(null);
  const tabButtonRefs = useRef({});
  const toastTimerRef = useRef(null);
  const selectAllCheckboxRef = useRef(null);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 3000);
  }, []);

  const handleTabChange = useCallback((nextTab) => {
    setActiveTab(nextTab);
    setActiveLetter('TODOS');
    setSelectedIds(new Set());
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLocalLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const normalizedTalents = useMemo(() => {
    if (!Array.isArray(talents)) return [];
    return talents
      .filter((t) => t && t.isDeleted !== true)
      .map((t) => {
        const displayName = toBrazilianTitleCase(
          t.stageName || t.fullName || 'Sem nome'
        );
        const subtitle = [t.code, t.officeName].filter(Boolean).join(' • ');
        const category =
          t.category ||
          (Array.isArray(t.categories) && t.categories[0]) ||
          'Modelo';
        const categories = Array.isArray(t.categories)
          ? t.categories
          : [category];

        return {
          id: t.id,
          displayName,
          name: displayName,
          subtitle,
          initials: getInitials(displayName),
          photoUrl: t.photoUrl || t.coverUrl || null,
          statusLabel: t.status || 'Ativo',
          location: formatTalentLocation(t),
          category,
          categories,
          code: t.code || '',
          phone: extractContactPhone(t),
          email: extractContactEmail(t),
          org: t.officeName || 'Évora Models',
          note: [category, t.code].filter(Boolean).join(' • '),
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
  }, [talents]);

  const counts = useMemo(() => {
    const clientes = contactsData?.clientes?.length || 0;
    const fornecedores = contactsData?.fornecedores?.length || 0;
    const outros = contactsData?.outros?.length || 0;
    const talentosCount = normalizedTalents.length;
    return {
      total: clientes + fornecedores + outros + talentosCount,
      clientes,
      fornecedores,
      outros,
      talentos: talentosCount,
    };
  }, [contactsData, normalizedTalents]);

  const updateIndicator = useCallback(() => {
    const container = tabContainerRef.current;
    const activeBtn = tabButtonRefs.current[activeTab];
    if (!container || !activeBtn) return;

    const containerRect = container.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setIndicatorStyle({
      left: btnRect.left - containerRect.left,
      width: btnRect.width,
      opacity: 1,
    });
  }, [activeTab]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, counts]);

  useEffect(() => {
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [updateIndicator]);

  const isTabLoading =
    activeTab === 'talentos'
      ? Boolean(talentsLoading)
      : externalLoading ?? localLoading;

  const currentList = useMemo(() => {
    if (activeTab === 'talentos') return normalizedTalents;
    return contactsData?.[activeTab] || [];
  }, [activeTab, contactsData, normalizedTalents]);

  const selectedOverviewTalent = useMemo(() => {
    if (!selectedTalentId || !Array.isArray(talents)) return null;
    return (
      talents.find((t) => t && t.id === selectedTalentId && t.isDeleted !== true) ||
      null
    );
  }, [selectedTalentId, talents]);

  const filteredList = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    const queryDigits = searchQuery.replace(/\D/g, '');

    return currentList.filter((item) => {
      const itemName = item.displayName || item.name || '';
      const matchesLetter =
        activeLetter === 'TODOS' ||
        getNormalizedFirstLetter(itemName) === activeLetter;

      if (!matchesLetter) return false;
      if (!queryText) return true;

      const itemPhone = item.phone || extractContactPhone(item);
      const itemEmail = item.email || extractContactEmail(item);
      const itemDigits = sanitizePhoneDigits(itemPhone);
      const categoriesText = Array.isArray(item.categories)
        ? item.categories.join(' ')
        : item.category || '';

      return (
        itemName.toLowerCase().includes(queryText) ||
        String(item.location || '')
          .toLowerCase()
          .includes(queryText) ||
        String(categoriesText).toLowerCase().includes(queryText) ||
        String(item.code || '')
          .toLowerCase()
          .includes(queryText) ||
        String(itemEmail).toLowerCase().includes(queryText) ||
        String(itemPhone).toLowerCase().includes(queryText) ||
        (queryDigits.length >= 2 && itemDigits.includes(queryDigits))
      );
    });
  }, [currentList, activeLetter, searchQuery]);

  const selectedRows = useMemo(
    () => currentList.filter((item) => item?.id && selectedIds.has(item.id)),
    [currentList, selectedIds]
  );

  const allVisibleSelected = useMemo(
    () =>
      filteredList.length > 0 &&
      filteredList.every((item) => item?.id && selectedIds.has(item.id)),
    [filteredList, selectedIds]
  );

  const someVisibleSelected = useMemo(
    () =>
      filteredList.some((item) => item?.id && selectedIds.has(item.id)) &&
      !allVisibleSelected,
    [filteredList, selectedIds, allVisibleSelected]
  );

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const toggleRowSelection = useCallback((id) => {
    if (!id) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleSelectAllVisible = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredList.forEach((item) => {
          if (item?.id) next.delete(item.id);
        });
      } else {
        filteredList.forEach((item) => {
          if (item?.id) next.add(item.id);
        });
      }
      return next;
    });
  }, [allVisibleSelected, filteredList]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleCopyPhone = useCallback(
    async (phone) => {
      const ok = await copyTextToClipboard(phone);
      if (ok) {
        showToast('Telefone copiado.');
      } else {
        showToast('Não foi possível copiar o telefone.');
      }
    },
    [showToast]
  );

  const handleBulkExportVCard = useCallback(() => {
    if (selectedRows.length === 0) return;
    const entries = selectedRows.map((item) => ({
      name: item.displayName || item.name || 'Contato',
      phone: item.phone || extractContactPhone(item),
      email: item.email || extractContactEmail(item),
      org: item.org || item.category || 'Évora Models',
      note: item.note || item.location || '',
    }));
    const count = downloadBulkVCard(entries, `contatos-${activeTab}`);
    if (count > 0) {
      showToast(
        count === 1
          ? '1 contato exportado (.vcf).'
          : `${count} contatos exportados (.vcf).`
      );
    } else {
      showToast('Não foi possível gerar o arquivo .vcf.');
    }
  }, [selectedRows, activeTab, showToast]);

  const handleBulkCopyPhones = useCallback(async () => {
    if (selectedRows.length === 0) return;
    const seen = new Set();
    const phones = [];
    selectedRows.forEach((item) => {
      const raw = String(item.phone || extractContactPhone(item) || '').trim();
      const digits = sanitizePhoneDigits(raw);
      if (raw && digits && !seen.has(digits)) {
        seen.add(digits);
        phones.push(raw);
      }
    });

    if (phones.length === 0) {
      showToast('Nenhum telefone disponível na seleção.');
      return;
    }

    const ok = await copyTextToClipboard(phones.join('\n'));
    if (ok) {
      showToast(
        phones.length === 1
          ? '1 telefone copiado.'
          : `${phones.length} telefones copiados.`
      );
    } else {
      showToast('Não foi possível copiar os telefones.');
    }
  }, [selectedRows, showToast]);

  const handleGoToNewContact = () => {
    navigate('/contatos/novo', {
      state: {
        contactGroup: activeTab === 'talentos' ? 'fornecedores' : activeTab,
      },
    });
  };

  const handleShare = async ({ name, phone, email, label }) => {
    const result = await shareContactInfo({ name, phone, email, label });
    if (result.status === 'copied') {
      showToast('Contato copiado para a área de transferência.');
    } else if (result.status === 'shared') {
      showToast('Contato compartilhado.');
    } else if (result.status === 'error') {
      showToast('Não foi possível compartilhar este contato.');
    }
  };

  const handleDownloadVCard = ({ name, phone, email, org, note }) => {
    const ok = downloadVCard({ name, phone, email, org, note });
    if (ok) {
      showToast('Contato salvo (.vcf)');
    } else {
      showToast('Não foi possível gerar o arquivo .vcf.');
    }
  };

  const renderQuickActions = ({
    name,
    phone,
    email,
    org,
    note,
    label,
  }) => {
    const telHref = buildTelHref(phone);
    const waHref = buildWhatsAppHref(phone);
    const iconButtonBase =
      'p-1.5 rounded-lg border border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/70 transition-colors inline-flex items-center justify-center';
    const disabledButtonBase =
      'p-1.5 rounded-lg border border-[#27272A]/60 bg-[#09090B]/50 text-zinc-600 cursor-not-allowed opacity-50 inline-flex items-center justify-center';

    return (
      <div className="inline-flex items-center gap-1">
        {telHref ? (
          <a
            href={telHref}
            title="Ligar"
            aria-label={`Ligar para ${name}`}
            className={`${iconButtonBase} hover:text-sky-400 hover:border-sky-500/40 hover:bg-sky-500/10`}
          >
            <Phone className="w-3.5 h-3.5" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="Telefone indisponível"
            aria-label={`Telefone indisponível para ${name}`}
            className={disabledButtonBase}
          >
            <Phone className="w-3.5 h-3.5" />
          </button>
        )}

        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            title="WhatsApp"
            aria-label={`WhatsApp de ${name}`}
            className={`${iconButtonBase} hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-emerald-500/10`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="WhatsApp indisponível"
            aria-label={`WhatsApp indisponível para ${name}`}
            className={disabledButtonBase}
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => handleShare({ name, phone, email, label })}
          title="Compartilhar"
          aria-label={`Compartilhar ${name}`}
          className={`${iconButtonBase} cursor-pointer hover:text-indigo-400 hover:border-indigo-500/40 hover:bg-indigo-500/10`}
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => handleDownloadVCard({ name, phone, email, org, note })}
          title="Salvar na agenda (.vcf)"
          aria-label={`Salvar ${name} na agenda (.vcf)`}
          className={`${iconButtonBase} cursor-pointer hover:text-amber-400 hover:border-amber-500/40 hover:bg-amber-500/10`}
        >
          <UserPlus className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const hasActiveFilters =
    activeLetter !== 'TODOS' || Boolean(searchQuery.trim());

  const isTalentosTab = activeTab === 'talentos';
  const tableColumnsCount = isTalentosTab ? 8 : 10;

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#141417] border border-[#27272A] text-[#F4F4F5] text-xs font-medium shadow-xl flex items-center gap-2 animate-content-fade"
        >
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Editorial Header */}
      <PageHeader
        title="Contatos"
        subtitle="Gestão de clientes, fornecedores, parceiros e talentos"
        headerClassName="flex flex-col xl:flex-row xl:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveLetter('TODOS');
                setSearchQuery('');
              }}
              title="Limpar filtros"
              className="bg-[#141417] border border-[#27272A] hover:border-zinc-500/70 hover:bg-[#1A1A1E]/70 rounded-xl px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {counts.total}
                </div>
                <div className="text-[11px] text-[#A1A1AA] mt-1">Total</div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={activeTab === 'clientes'}
              onClick={() => handleTabChange('clientes')}
              className={`rounded-xl px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer border ${
                activeTab === 'clientes'
                  ? 'border-zinc-400/80 bg-[#1A1A1E]'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500/70 hover:bg-[#1A1A1E]/70'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {counts.clientes}
                </div>
                <div className="text-[11px] text-[#A1A1AA] mt-1">Clientes</div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={activeTab === 'fornecedores'}
              onClick={() => handleTabChange('fornecedores')}
              className={`rounded-xl px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer border ${
                activeTab === 'fornecedores'
                  ? 'border-zinc-400/80 bg-[#1A1A1E]'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500/70 hover:bg-[#1A1A1E]/70'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <Handshake className="w-4 h-4" />
              </div>
              <div>
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {counts.fornecedores}
                </div>
                <div className="text-[11px] text-[#A1A1AA] mt-1">
                  Fornecedores
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={activeTab === 'outros'}
              onClick={() => handleTabChange('outros')}
              className={`rounded-xl px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer border ${
                activeTab === 'outros'
                  ? 'border-zinc-400/80 bg-[#1A1A1E]'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500/70 hover:bg-[#1A1A1E]/70'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <IdCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {counts.outros}
                </div>
                <div className="text-[11px] text-[#A1A1AA] mt-1">Outros</div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={activeTab === 'talentos'}
              onClick={() => handleTabChange('talentos')}
              className={`rounded-xl px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer border ${
                activeTab === 'talentos'
                  ? 'border-zinc-400/80 bg-[#1A1A1E]'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500/70 hover:bg-[#1A1A1E]/70'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {counts.talentos}
                </div>
                <div className="text-[11px] text-[#A1A1AA] mt-1">Talentos</div>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToNewContact}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] font-medium text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Novo contato</span>
          </button>
        </div>
      </PageHeader>

      {/* Segmented Control & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          ref={tabContainerRef}
          className="relative bg-[#141417] border border-[#27272A] p-1 rounded-xl inline-flex flex-wrap items-center gap-1 self-start"
        >
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${indicatorStyle.left - 4}px)`,
              width: `${indicatorStyle.width}px`,
              opacity: indicatorStyle.opacity,
            }}
            className="absolute top-1 bottom-1 left-1 rounded-lg bg-[#27272A] border border-zinc-600/60 transition-all duration-200 ease-out pointer-events-none"
          />

          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const tabCount = counts[tab.id] || 0;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`relative z-10 px-3.5 py-2 rounded-lg inline-flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    isActive
                      ? 'bg-[#09090B] text-[#F4F4F5]'
                      : 'bg-[#09090B]/70 text-[#A1A1AA]'
                  }`}
                >
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-[340px] xl:w-[380px]">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
            placeholder="Buscar nome, telefone ou cidade..."
            className="w-full pl-10 pr-8 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title="Limpar busca"
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* A-Z Alphabet Filter Bar */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveLetter('TODOS')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeLetter === 'TODOS'
                ? 'bg-[#27272A] text-white border border-zinc-600/60'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            Todos
          </button>
          {ALPHABET.map((letter) => {
            const isCurrent = activeLetter === letter;
            return (
              <button
                key={letter}
                type="button"
                onClick={() => setActiveLetter(letter)}
                className={`w-7 h-7 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center ${
                  isCurrent
                    ? 'bg-[#27272A] text-white border border-zinc-600/60'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={() => {
              setActiveLetter('TODOS');
              setSearchQuery('');
            }}
            title="Limpar filtros"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span className="hidden sm:inline">Limpar</span>
          </button>

          <span className="text-xs text-[#A1A1AA] tabular-nums px-1">
            <strong className="font-semibold text-[#F4F4F5]">
              {filteredList.length > 0 ? 1 : 0}
            </strong>{' '}
            -{' '}
            <strong className="font-semibold text-[#F4F4F5]">
              {filteredList.length}
            </strong>{' '}
            de{' '}
            <strong className="font-semibold text-[#F4F4F5]">
              {filteredList.length}
            </strong>
          </span>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Página anterior"
              className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Próxima página"
              className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Bulk Actions Bar */}
      {selectedRows.length > 0 && (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 animate-content-fade">
          <div className="flex items-center gap-2 text-xs text-[#F4F4F5]">
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#27272A] text-white font-semibold tabular-nums">
              {selectedRows.length}
            </span>
            <span className="font-medium">
              {selectedRows.length === 1 ? 'selecionado' : 'selecionados'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBulkExportVCard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar .vcf em lote</span>
            </button>

            <button
              type="button"
              onClick={handleBulkCopyPhones}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:bg-[#27272A]/70 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copiar telefones</span>
            </button>

            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/50 text-xs transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar seleção</span>
            </button>
          </div>
        </div>
      )}

      {/* Contacts / Talentos Table */}
      <div className="w-full rounded-2xl border border-[#27272A] bg-[#141417] overflow-hidden">
        <div className="overflow-x-auto whitespace-nowrap">
          <table className="w-full border-collapse text-left min-w-[960px]">
            <thead>
              {isTalentosTab ? (
                <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                  <th className="py-3 px-4 w-10">
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Selecionar todos os talentos visíveis"
                      className="w-3.5 h-3.5 rounded border-[#27272A] bg-[#09090B] accent-white cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4 w-[5%]">#</th>
                  <th className="py-3 px-4 w-[23%]">Talento</th>
                  <th className="py-3 px-4 w-[11%] text-center">Status</th>
                  <th className="py-3 px-4 w-[13%]">Categoria</th>
                  <th className="py-3 px-4 w-[15%]">Localização</th>
                  <th className="py-3 px-4 w-[14%]">Telefone</th>
                  <th className="py-3 px-4 w-[15%] text-right">
                    Ações rápidas
                  </th>
                </tr>
              ) : (
                <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                  <th className="py-3 px-4 w-10">
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Selecionar todos os contatos visíveis"
                      className="w-3.5 h-3.5 rounded border-[#27272A] bg-[#09090B] accent-white cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4 w-[4%]">#</th>
                  <th className="py-3 px-4 w-[17%]">Nome</th>
                  <th className="py-3 px-4 w-[7%] text-center">
                    {activeTab === 'clientes' ? 'Todos os tipos' : 'Tipo'}
                  </th>
                  <th className="py-3 px-4 w-[10%] text-center">Status</th>
                  <th className="py-3 px-4 w-[11%]">Categoria</th>
                  <th className="py-3 px-4 w-[13%]">
                    {activeTab === 'clientes' ? 'Localizações' : 'Localização'}
                  </th>
                  <th className="py-3 px-4 w-[14%]">
                    {activeTab === 'clientes' ? 'Bookers' : 'Booker'}
                  </th>
                  <th className="py-3 px-4 w-[9%]">Classificação</th>
                  <th className="py-3 px-4 w-[12%] text-right">
                    Ações rápidas
                  </th>
                </tr>
              )}
            </thead>

            <tbody>
              {isTabLoading ? (
                <TableRowSkeleton columns={tableColumnsCount} rows={5} />
              ) : filteredList.length > 0 ? (
                isTalentosTab ? (
                  filteredList.map((talent, idx) => {
                    const badgeClasses = getStatusBadgeClasses(
                      talent.statusLabel
                    );
                    const isSelected = Boolean(talent.id && selectedIds.has(talent.id));
                    return (
                      <tr
                        key={talent.id}
                        className={`border-b last:border-b-0 border-[#27272A]/80 hover:bg-white/[0.02] text-xs text-[#A1A1AA] transition-colors animate-content-fade ${
                          isSelected ? 'bg-white/[0.03]' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRowSelection(talent.id)}
                            aria-label={`Selecionar ${talent.displayName}`}
                            className="w-3.5 h-3.5 rounded border-[#27272A] bg-[#09090B] accent-white cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-4 tabular-nums text-zinc-500">
                          {idx + 1}
                        </td>

                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (talent?.id) setSelectedTalentId(talent.id);
                            }}
                            title="Abrir ficha do talento"
                            className="group/talent flex items-center gap-3 min-w-0 text-left cursor-pointer"
                          >
                            <SmartImage
                              src={talent.photoUrl}
                              alt={talent.displayName}
                              wrapperClassName="w-9 h-9 rounded-full bg-[#09090B] border border-[#27272A] shrink-0"
                              className="w-full h-full object-cover"
                              fallback={
                                <div className="w-full h-full flex items-center justify-center bg-[#09090B] text-[11px] font-semibold text-[#A1A1AA]">
                                  {talent.initials}
                                </div>
                              }
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#F4F4F5] group-hover/talent:underline truncate">
                                {talent.displayName}
                              </div>
                              {talent.subtitle && (
                                <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                                  {talent.subtitle}
                                </div>
                              )}
                            </div>
                          </button>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border ${badgeClasses.pill}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${badgeClasses.dot}`}
                            />
                            {talent.statusLabel}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-800/80 text-zinc-300 border border-[#27272A]">
                            {talent.category}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-[#A1A1AA]">
                          {talent.location}
                        </td>

                        <td className="py-3 px-4 text-[#F4F4F5] tabular-nums">
                          {talent.phone ? (
                            <button
                              type="button"
                              onClick={() => handleCopyPhone(talent.phone)}
                              title="Clique para copiar telefone"
                              className="group/phone inline-flex items-center gap-1.5 text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
                            >
                              <span>{talent.phone}</span>
                              <Copy className="w-3 h-3 text-[#A1A1AA] opacity-0 group-hover/phone:opacity-100 transition-opacity" />
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {renderQuickActions({
                            name: talent.displayName,
                            phone: talent.phone,
                            email: talent.email,
                            org: talent.org,
                            note: talent.note,
                            label: talent.subtitle || talent.category,
                          })}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  filteredList.map((contact, idx) => {
                    const statusText = contact.statusLabel || 'Ativo';
                    const badgeClasses = getStatusBadgeClasses(statusText);
                    const contactPhone = extractContactPhone(contact);
                    const contactEmail = extractContactEmail(contact);
                    const isSelected = Boolean(contact.id && selectedIds.has(contact.id));

                    return (
                      <tr
                        key={contact.id}
                        className={`border-b last:border-b-0 border-[#27272A]/80 hover:bg-white/[0.02] text-xs text-[#A1A1AA] transition-colors animate-content-fade ${
                          isSelected ? 'bg-white/[0.03]' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRowSelection(contact.id)}
                            aria-label={`Selecionar ${contact.name}`}
                            className="w-3.5 h-3.5 rounded border-[#27272A] bg-[#09090B] accent-white cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-4 tabular-nums text-zinc-500">
                          {idx + 1}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-0.5 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                navigate('/contatos/novo', {
                                  state: {
                                    contactGroup: activeTab,
                                    contactToEdit: contact,
                                  },
                                })
                              }
                              className="font-semibold text-[#F4F4F5] hover:underline cursor-pointer text-left"
                            >
                              {contact.name}
                            </button>
                            {contactPhone && (
                              <button
                                type="button"
                                onClick={() => handleCopyPhone(contactPhone)}
                                title="Clique para copiar telefone"
                                className="group/phone inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-[#F4F4F5] tabular-nums transition-colors cursor-pointer"
                              >
                                <span>{contactPhone}</span>
                                <Copy className="w-2.5 h-2.5 opacity-0 group-hover/phone:opacity-100 transition-opacity" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
                            {contact.entityType === 'person' ? (
                              <User className="w-3.5 h-3.5" />
                            ) : (
                              <Building2 className="w-3.5 h-3.5" />
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border ${badgeClasses.pill}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${badgeClasses.dot}`}
                            />
                            {statusText}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-800/80 text-zinc-300 border border-[#27272A]">
                            {contact.category || 'Agencia'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-[#A1A1AA]">
                          {contact.location || 'Recife, Brazil'}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={
                                bookerDrafts[contact.id] ?? contact.booker ?? ''
                              }
                              onChange={(e) =>
                                setBookerDrafts((prev) => ({
                                  ...prev,
                                  [contact.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] outline-none max-w-[130px] cursor-pointer"
                            >
                              <option value="">Selecionar</option>
                              <option value="Sophia Booker">
                                Sophia Booker
                              </option>
                              <option value="Equipe Évora">Equipe Évora</option>
                            </select>
                            <button
                              type="button"
                              title="Salvar booker"
                              onClick={() => {
                                if (onUpdateContactBooker) {
                                  onUpdateContactBooker(
                                    activeTab,
                                    contact.id,
                                    bookerDrafts[contact.id] ?? ''
                                  );
                                }
                              }}
                              className="p-1.5 bg-transparent border border-[#27272A] hover:bg-[#27272A] text-[#F4F4F5] rounded-lg transition-colors cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3 h-3 ${
                                  star <= (contact.rating || 0)
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-zinc-600'
                                }`}
                              />
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {renderQuickActions({
                              name: contact.name,
                              phone: contactPhone,
                              email: contactEmail,
                              org: contact.category || 'Évora Models',
                              note: contact.location || '',
                              label: contact.category || '',
                            })}
                            <button
                              type="button"
                              onClick={() =>
                                navigate('/contatos/novo', {
                                  state: {
                                    contactGroup: activeTab,
                                    contactToEdit: contact,
                                  },
                                })
                              }
                              title="Editar contato"
                              aria-label={`Editar ${contact.name}`}
                              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )
              ) : (
                <tr>
                  <td colSpan={tableColumnsCount} className="p-0">
                    <div className="py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
                      <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
                        <Users className="w-5 h-5" />
                      </div>
                      <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
                        {isTalentosTab
                          ? 'Nenhum talento encontrado'
                          : 'Nenhum contato encontrado'}
                      </h3>
                      <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed whitespace-normal">
                        {hasActiveFilters
                          ? 'Ajuste a busca ou o filtro alfabético para visualizar registros nesta categoria.'
                          : isTalentosTab
                          ? 'Os talentos ativos do elenco aparecerão aqui automaticamente.'
                          : 'Adicione clientes, fornecedores ou parceiros para centralizar os relacionamentos da agência.'}
                      </p>
                      <div className="mt-5 flex items-center gap-2.5">
                        {hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLetter('TODOS');
                              setSearchQuery('');
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Limpar filtros</span>
                          </button>
                        ) : (
                          !isTalentosTab && (
                            <button
                              type="button"
                              onClick={handleGoToNewContact}
                              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] font-medium text-xs transition-colors cursor-pointer"
                            >
                              <Plus className="w-4 h-4 stroke-[2.25]" />
                              <span>Novo contato</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ErrorBoundary
        variant="modal"
        isOpen={Boolean(selectedOverviewTalent)}
        resetKey={selectedTalentId || 'closed'}
        onReset={() => setSelectedTalentId(null)}
      >
        {selectedOverviewTalent && (
          <TalentOverviewModal
            talent={selectedOverviewTalent}
            onClose={() => setSelectedTalentId(null)}
            onEditTalent={(t) => {
              if (!t?.id) return;
              setSelectedTalentId(null);
              navigate(`/talentos/editar/${t.id}`);
            }}
          />
        )}
      </ErrorBoundary>
    </div>
  );
}
