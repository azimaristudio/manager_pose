import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Plus,
  ChevronDown,
  CheckCircle2,
  X,
  Inbox,
  Mail,
  Send,
  Package,
  FileText,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import SyncModal from './SyncModal';
import EmailList from './EmailList';
import NewEmail from './NewEmail';
import BouncedEmails from './BouncedEmails';

const SIDEBAR_ITEMS = [
  {
    id: 'inbox',
    label: 'Caixa de entrada',
    badge: 0,
    path: '/webmail/inbox',
    icon: Inbox,
  },
  {
    id: 'unread',
    label: 'Não lidos',
    path: '/webmail/unread',
    icon: Mail,
  },
  {
    id: 'sent',
    label: 'Enviados',
    path: '/webmail/sent',
    icon: Send,
  },
  {
    id: 'packages',
    label: 'Pacotes',
    path: '/pacotes',
    icon: Package,
  },
  {
    id: 'draft',
    label: 'Rascunhos',
    path: '/webmail/draft',
    icon: FileText,
  },
  {
    id: 'deleted',
    label: 'Excluídos',
    path: '/webmail/deleted',
    icon: Trash2,
  },
  {
    id: 'bounced',
    label: 'Devolvidos',
    path: '/webmail/bounced',
    icon: AlertTriangle,
  },
];

export default function WebmailLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [foldersData, setFoldersData] = useState({
    inbox: [],
    unread: [],
    sent: [],
    draft: [],
    deleted: [],
  });

  const isComposeRoute = location.pathname === '/webmail/new';
  const currentSection = isComposeRoute
    ? { id: 'new', label: 'Novo e-mail', path: '/webmail/new' }
    : SIDEBAR_ITEMS.find((item) => location.pathname === item.path) ||
      SIDEBAR_ITEMS[0];

  const handleSendEmail = (mailObj) => {
    if (!mailObj) return;
    setFoldersData((prev) => ({
      ...prev,
      sent: [mailObj, ...(prev?.sent || [])],
    }));
    setToast({
      title: 'E-mail enviado com sucesso',
      subtitle: `Para: ${mailObj?.to || '(Sem destinatário)'} • Assunto: ${mailObj?.subject || '(Sem assunto)'}`,
    });
    setTimeout(() => setToast(null), 5000);
    navigate('/webmail/sent');
  };

  const handleSaveDraft = (draftObj) => {
    if (!draftObj) return;
    setFoldersData((prev) => ({
      ...prev,
      draft: [draftObj, ...(prev?.draft || [])],
    }));
    setToast({
      title: 'Rascunho salvo com sucesso',
      subtitle: `Assunto: ${draftObj?.subject || '(Sem assunto)'}`,
    });
    setTimeout(() => setToast(null), 5000);
    navigate('/webmail/draft');
  };

  const handleDeleteSelected = (folderKey, idsToRemove) => {
    const safeIds = Array.isArray(idsToRemove) ? idsToRemove : [];
    if (safeIds.length === 0) return;
    setFoldersData((prev) => {
      const currentList = Array.isArray(prev?.[folderKey]) ? prev[folderKey] : [];
      const removedItems = currentList.filter((item) =>
        safeIds.includes(item?.id)
      );
      const remainingItems = currentList.filter(
        (item) => !safeIds.includes(item?.id)
      );
      return {
        ...prev,
        [folderKey]: remainingItems,
        deleted:
          folderKey === 'deleted'
            ? remainingItems
            : [...removedItems, ...(prev?.deleted || [])],
      };
    });
  };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Toast Visual */}
      {toast && (
        <div className="fixed top-20 right-6 z-50 max-w-md bg-[#141417] text-[#F4F4F5] px-4 py-3.5 rounded-xl shadow-2xl border border-[#27272A] border-l-4 border-l-emerald-500 flex items-start gap-3 animate-content-fade">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <p className="font-semibold text-[#F4F4F5]">{toast.title}</p>
            <p className="text-[#A1A1AA] mt-0.5">{toast.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editorial Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="border-l-2 border-white pl-4">
          <h1 className="font-serif text-3xl text-[#F4F4F5] tracking-tight">
            Webmail
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Comunicação direta com clientes e talentos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsSyncModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Sincronizar</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/webmail/new')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] font-medium text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Novo e-mail</span>
          </button>
        </div>
      </header>

      {/* Search & Folder Toolbar */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
          <span className="text-[#F4F4F5] font-medium">
            {currentSection.label}
          </span>
          <span>•</span>
          <span className="tabular-nums">
            {(foldersData?.[currentSection?.id] || []).length} mensagens
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar e-mail"
              className="w-full pl-9 pr-3 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsAdvancedOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            <span>Avançado</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isAdvancedOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Main Layout: Sidebar + Content Panel */}
      <div className="flex flex-col md:flex-row items-start gap-6">
        <aside className="w-full md:w-[230px] shrink-0 bg-[#141417] border border-[#27272A] rounded-2xl p-2.5 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentSection.id === item.id;
            const count =
              item.id === 'inbox' ? (foldersData?.inbox || []).length : item.badge;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                className={`w-full px-3 py-2.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof count === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                      isActive
                        ? 'bg-[#09090B] text-[#F4F4F5]'
                        : 'bg-[#09090B]/70 text-[#A1A1AA]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="flex-1 w-full min-w-0">
          {currentSection.id === 'new' && (
            <NewEmail
              onSendEmail={handleSendEmail}
              onSaveDraft={handleSaveDraft}
            />
          )}

          {['inbox', 'unread', 'sent', 'draft', 'deleted'].includes(
            currentSection.id
          ) && (
            <EmailList
              folder={currentSection.id}
              emails={foldersData?.[currentSection.id] || []}
              searchQuery={searchQuery}
              onOpenSyncModal={() => setIsSyncModalOpen(true)}
              onDeleteSelected={handleDeleteSelected}
              onCompose={() => navigate('/webmail/new')}
            />
          )}

          {currentSection.id === 'bounced' && <BouncedEmails />}
        </div>
      </div>

      {/* Modal Sincronizar */}
      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
      />
    </div>
  );
}
