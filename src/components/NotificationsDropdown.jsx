import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Cake,
  Calendar,
  Camera,
  CheckCheck,
  CheckCircle2,
  FileSignature,
  Package,
  Plane,
  Send,
  UserPlus,
} from 'lucide-react';
import { usePendingActions } from '../context/PendingActionsContext';
import { formatDispatchDateTimePtBr } from '../utils/dispatchLogUtils';

const ICON_BY_KEY = {
  ficha: UserPlus,
  polas: Camera,
  package: Package,
  contract: FileSignature,
  aniversario: Cake,
  voo: Plane,
};

export default function NotificationsDropdown({ onClose }) {
  const navigate = useNavigate();
  const {
    agencyNotifications = [],
    readNotificationIds = new Set(),
    markNotificationRead,
    markAllNotificationsRead,
    notificationsCount = 0,
  } = usePendingActions();

  const sortedNotifications = useMemo(() => {
    const readSet =
      readNotificationIds instanceof Set
        ? readNotificationIds
        : new Set(readNotificationIds || []);

    return [...(Array.isArray(agencyNotifications) ? agencyNotifications : [])]
      .map((item) => ({
        ...item,
        isRead: readSet.has(item.id),
      }))
      .sort((a, b) => {
        if (a.isRead !== b.isRead) {
          return a.isRead ? 1 : -1;
        }
        return (b.timestampMs || 0) - (a.timestampMs || 0);
      });
  }, [agencyNotifications, readNotificationIds]);

  const handleNavigate = (url) => {
    if (onClose) onClose();
    if (url) navigate(url);
  };

  const handleItemClick = (item) => {
    if (item?.id && typeof markNotificationRead === 'function') {
      markNotificationRead(item.id);
    }
    handleNavigate(item?.targetUrl);
  };

  return (
    <div
      className="fixed inset-x-3 top-[68px] w-auto max-w-[calc(100vw-1.5rem)] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2.5 md:w-[400px] md:max-w-none bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl z-50 text-[#F4F4F5] select-none overflow-hidden animate-content-fade"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 md:px-4 py-2.5 md:py-3 bg-[#09090B]/70 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 md:gap-2 min-w-0 flex-1">
          <Bell className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
          <span className="text-xs font-semibold text-[#F4F4F5] truncate">
            Notificações da Agência
          </span>
          <span
            data-notifications-popover-count="true"
            className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold tabular-nums text-[#A1A1AA] shrink-0"
          >
            {notificationsCount}
          </span>
        </div>

        {notificationsCount > 0 && (
          <button
            type="button"
            onClick={() => markAllNotificationsRead?.()}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            title="Marcar todas como lidas"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Marcar lidas</span>
          </button>
        )}
      </div>

      {sortedNotifications.length === 0 ? (
        <div className="py-10 px-6 flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-emerald-400 mb-3">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[#F4F4F5]">Tudo em dia</p>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Nenhuma ficha, pola, pacote, aniversário ou voo pendente hoje.
          </p>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto divide-y divide-[#27272A]/70">
          {sortedNotifications.map((item) => {
            const Icon = ICON_BY_KEY[item.iconKey] || Bell;
            const timeLabel =
              item.dateLabel || formatDispatchDateTimePtBr(item.timestampMs);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item)}
                data-notification-read={item.isRead ? 'true' : 'false'}
                className={`w-full px-3 md:px-4 py-2.5 md:py-3 text-left hover:bg-white/[0.03] transition-colors flex items-start gap-3 cursor-pointer ${
                  item.isRead ? 'opacity-60' : ''
                }`}
              >
                <div className="relative w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                  {!item.isRead && (
                    <span
                      aria-hidden="true"
                      className="theme-dark-preserve absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-[#141417]"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium max-w-full truncate ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                    <span className="text-[10px] text-[#A1A1AA] tabular-nums shrink-0">
                      {timeLabel}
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

      <div className="px-3 md:px-4 py-2.5 bg-[#09090B]/60 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <button
            type="button"
            onClick={() => handleNavigate('/calendario')}
            className="inline-flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-3 h-3" />
            <span>Calendário</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('/webmail')}
            className="inline-flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3 h-3" />
            <span>Envios</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleNavigate('/dashboard')}
          className="text-[11px] md:text-xs text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
        >
          Ir ao Dashboard
        </button>
      </div>
    </div>
  );
}
