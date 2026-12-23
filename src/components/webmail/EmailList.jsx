import React, { useState } from 'react';
import {
  RefreshCw,
  Trash2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  X,
  Inbox,
  Plus,
} from 'lucide-react';

const FOLDER_EMPTY_META = {
  inbox: {
    title: 'Caixa de entrada vazia',
    subtitle:
      'Novas mensagens de clientes, castings e talentos aparecerão aqui após a sincronização.',
  },
  unread: {
    title: 'Nenhum e-mail não lido',
    subtitle: 'Todas as mensagens da sua caixa de entrada foram visualizadas.',
  },
  sent: {
    title: 'Nenhum e-mail enviado',
    subtitle:
      'Envie um novo e-mail ou selecione um pacote de talentos para iniciar o histórico.',
  },
  draft: {
    title: 'Nenhum rascunho salvo',
    subtitle:
      'Rascunhos salvos durante a redação ficam disponíveis nesta pasta.',
  },
  deleted: {
    title: 'Lixeira vazia',
    subtitle: 'Mensagens movidas para Excluídos aparecem aqui.',
  },
};

export default function EmailList({
  folder = 'inbox',
  emails = [],
  searchQuery = '',
  onOpenSyncModal,
  onDeleteSelected,
  onCompose,
}) {
  const [showSyncStrip, setShowSyncStrip] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  const showSyncAlert =
    (folder === 'inbox' || folder === 'unread') && showSyncStrip;

  const safeEmails = Array.isArray(emails) ? emails.filter(Boolean) : [];
  const normalizedQuery =
    typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';

  const filteredEmails = safeEmails.filter((mail) => {
    if (!normalizedQuery) return true;
    return (
      mail?.to?.toLowerCase().includes(normalizedQuery) ||
      mail?.subject?.toLowerCase().includes(normalizedQuery) ||
      mail?.body?.toLowerCase().includes(normalizedQuery)
    );
  });

  const allSelected =
    filteredEmails.length > 0 && selectedIds.length === filteredEmails.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEmails.map((e) => e?.id).filter(Boolean));
    }
  };

  const emptyCopy = FOLDER_EMPTY_META[folder] || FOLDER_EMPTY_META.inbox;

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden select-none">
      {/* Discreet Sync Status Strip */}
      {showSyncAlert && (
        <div className="bg-[#09090B]/60 border-b border-[#27272A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-[#A1A1AA]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span>
              Sincronização automática ativa — verifique novas mensagens na sua
              caixa de entrada.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSyncModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-[11px] font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 text-[#A1A1AA]" />
              <span>Sincronizar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSyncStrip(false)}
              aria-label="Ocultar aviso de sincronização"
              className="p-1 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* List Action Toolbar */}
      <div className="bg-[#09090B]/40 border-b border-[#27272A] px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleSelectAll}
            aria-label="Selecionar todos os e-mails"
            className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer mr-1"
          />

          <button
            type="button"
            onClick={() => {
              if (selectedIds.length > 0 && onDeleteSelected) {
                onDeleteSelected(folder, selectedIds);
                setSelectedIds([]);
              }
            }}
            title="Mover para Excluídos"
            className="p-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Marcar como lido"
            className="p-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Marcar como não lido"
            className="p-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pagination */}
        <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA]">
          <span className="tabular-nums">
            <strong className="font-semibold text-[#F4F4F5]">
              {filteredEmails.length > 0 ? 1 : 0}-{filteredEmails.length}
            </strong>{' '}
            de{' '}
            <strong className="font-semibold text-[#F4F4F5]">
              {filteredEmails.length}
            </strong>
          </span>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label="Página anterior"
              className="p-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Próxima página"
              className="p-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Message List or Standardized Empty State */}
      {filteredEmails.length === 0 ? (
        <div className="py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
            <Inbox className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
            {emptyCopy.title}
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
            {emptyCopy.subtitle}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onOpenSyncModal && (
              <button
                type="button"
                onClick={onOpenSyncModal}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sincronizar caixa</span>
              </button>
            )}
            {onCompose && (
              <button
                type="button"
                onClick={onCompose}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo e-mail</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#27272A]/80">
          {filteredEmails.map((mail) => (
            <div
              key={mail.id}
              className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] text-xs text-[#F4F4F5] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(mail.id)}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      prev.includes(mail.id)
                        ? prev.filter((i) => i !== mail.id)
                        : [...prev, mail.id]
                    )
                  }
                  className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
                />
                <span className="font-semibold text-[#F4F4F5] truncate w-48">
                  {mail?.to || '(Sem destinatário)'}
                </span>
                <span className="text-[#A1A1AA] truncate">
                  {mail?.subject || '(Sem assunto)'}
                </span>
              </div>
              <span className="text-[11px] text-[#A1A1AA] tabular-nums shrink-0">
                {mail?.date || ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
