import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  CheckCircle2,
  FileSignature,
  Package,
  Send,
  UserPlus,
} from 'lucide-react';
import { usePendingActions } from '../context/PendingActionsContext';
import { toBrazilianTitleCase } from '../utils/textFormatters';
import {
  formatDispatchDateTimePtBr,
  toMillisSafe,
} from '../utils/dispatchLogUtils';

export default function NotificationsDropdown({ onClose }) {
  const navigate = useNavigate();
  const {
    standByTalents = [],
    activePendingUpdates = [],
    evaluatedPackages = [],
    contractAlerts = [],
    notificationsCount = 0,
  } = usePendingActions();

  const notifications = useMemo(() => {
    const items = [];

    if (Array.isArray(standByTalents)) {
      standByTalents.forEach((talent) => {
        if (!talent?.id) return;
        const name = toBrazilianTitleCase(
          talent.stageName || talent.fullName || 'Talento'
        );
        items.push({
          id: `ficha_${talent.id}`,
          type: 'ficha',
          badge: 'Nova ficha recebida',
          badgeClass:
            'bg-amber-500/10 text-amber-400 border border-amber-500/35',
          title: name,
          subtitle:
            talent.source === 'ficha_online'
              ? 'Cadastro enviado pela Ficha Online'
              : 'Talento em Stand by aguardando aprovação',
          timestampMs: toMillisSafe(talent.createdAt || talent.createdAtIso),
          targetUrl: `/talentos?talent=${encodeURIComponent(String(talent.id))}`,
          icon: UserPlus,
        });
      });
    }

    if (Array.isArray(activePendingUpdates)) {
      activePendingUpdates.forEach((upd) => {
        if (!upd?.id) return;
        const name = toBrazilianTitleCase(upd.talentName || 'Talento');
        items.push({
          id: `pola_${upd.id}`,
          type: 'polas',
          badge: 'Polas enviadas',
          badgeClass:
            'bg-amber-500/10 text-amber-400 border border-amber-500/35',
          title: name,
          subtitle: 'Atualização semanal de Polas & Medidas pendente',
          timestampMs: toMillisSafe(upd.createdAt || upd.createdAtIso),
          targetUrl: upd.talentId
            ? `/talentos?talent=${encodeURIComponent(String(upd.talentId))}`
            : '/talentos',
          icon: Camera,
        });
      });
    }

    if (Array.isArray(evaluatedPackages)) {
      evaluatedPackages.forEach((pkg) => {
        const token = pkg?.token || pkg?.id;
        if (!token) return;
        const clientDisplay = toBrazilianTitleCase(pkg.clientName || 'Cliente');
        const selectedCount = Array.isArray(
          pkg.clientSelection?.selectedTalentIds
        )
          ? pkg.clientSelection.selectedTalentIds.length
          : 0;
        items.push({
          id: `pkg_${token}`,
          type: 'package',
          badge: 'Cliente avaliou o pacote',
          badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/35',
          title: `${clientDisplay} — ${pkg.title || 'Pacote'}`,
          subtitle: `${selectedCount} ${
            selectedCount === 1
              ? 'talento selecionado'
              : 'talentos selecionados'
          }`,
          timestampMs: toMillisSafe(
            pkg.clientSelection?.submittedAt || pkg.updatedAt || pkg.createdAt
          ),
          targetUrl: `/pacotes?evaluate=${encodeURIComponent(String(token))}`,
          icon: Package,
        });
      });
    }

    if (Array.isArray(contractAlerts)) {
      contractAlerts.forEach((ctr) => {
        if (!ctr?.talentId || !ctr?.id) return;
        const name = toBrazilianTitleCase(ctr.talentName || 'Talento');
        const severity = ctr.alert?.severity;
        const badgeClass =
          severity === 'danger'
            ? 'bg-red-500/15 text-red-400 border border-red-500/35'
            : severity === 'warning'
            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/35'
            : 'bg-sky-500/15 text-sky-300 border border-sky-500/35';

        items.push({
          id: `ctr_${ctr.talentId}_${ctr.id}`,
          type: 'contract',
          badge: ctr.alert?.badgeLabel || 'Alerta de Contrato',
          badgeClass,
          title: `${name} — ${ctr.contractor || ctr.type}`,
          subtitle: ctr.alert?.detailLabel || ctr.title,
          timestampMs: toMillisSafe(ctr.updatedAt || ctr.createdAt),
          targetUrl: `/talentos?talent=${encodeURIComponent(
            String(ctr.talentId)
          )}&tab=Contratos`,
          icon: FileSignature,
        });
      });
    }

    return items.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  }, [
    standByTalents,
    activePendingUpdates,
    evaluatedPackages,
    contractAlerts,
  ]);

  const handleNavigate = (url) => {
    if (onClose) onClose();
    if (url) navigate(url);
  };

  return (
    <div
      className="absolute -right-12 sm:right-0 top-full mt-2.5 w-[calc(100vw-1.5rem)] max-w-[360px] sm:max-w-none sm:w-[400px] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl z-50 text-[#F4F4F5] select-none overflow-hidden animate-content-fade"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-4 py-3 bg-[#09090B]/70 border-b border-[#27272A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-[#A1A1AA]" />
          <span className="text-xs font-semibold text-[#F4F4F5]">
            Notificações da Agência
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold tabular-nums text-[#A1A1AA]">
          {notificationsCount}
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="py-10 px-6 flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-emerald-400 mb-3">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[#F4F4F5]">Tudo em dia</p>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Nenhuma ficha, pola ou avaliação de pacote pendente no momento.
          </p>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto divide-y divide-[#27272A]/70">
          {notifications.slice(0, 12).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.targetUrl)}
                className="w-full px-4 py-3 text-left hover:bg-white/[0.03] transition-colors flex items-start gap-3 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                    <span className="text-[10px] text-[#A1A1AA] tabular-nums shrink-0">
                      {formatDispatchDateTimePtBr(item.timestampMs)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#A1A1AA] truncate">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="px-4 py-2.5 bg-[#09090B]/60 border-t border-[#27272A] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleNavigate('/webmail')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <Send className="w-3 h-3" />
          <span>Ver central de Envios</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('/dashboard')}
          className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          Ir ao Dashboard
        </button>
      </div>
    </div>
  );
}
