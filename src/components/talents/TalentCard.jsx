import React, { useState, useRef, useEffect } from 'react';
import SmartImage from '../ui/SmartImage';
import {
  Check,
  MoreHorizontal,
  Calendar,
  Image as ImageIcon,
  Video,
  Eye,
  Pencil,
  UserX,
  Trash2,
  Camera,
  Clock,
} from 'lucide-react';

export const STATUS_BADGE_MAP = {
  Ativo: {
    wrapper: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
    dot: 'bg-[#10B981]',
  },
  'Stand by': {
    wrapper: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
    dot: 'bg-[#F59E0B]',
  },
  Inativo: {
    wrapper: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
    dot: 'bg-[#EF4444]',
  },
};

export function formatTitleCase(value) {
  return String(value || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function getTalentInitials(talent) {
  const source = talent?.stageName || talent?.fullName || 'PM';
  const parts = String(source).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function TalentActionMenuItems({
  talent,
  onClose,
  onOpenOverview,
  onEditTalent,
  onSharePolas,
  onMarkInactive,
  onRequestDelete,
}) {
  if (!talent) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
          onOpenOverview?.(talent, 'Info');
        }}
        className="w-full px-3 py-1.5 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
        role="menuitem"
      >
        <Eye className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
        <span>Ver ficha completa</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
          onEditTalent?.(talent);
        }}
        className="w-full px-3 py-1.5 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
        role="menuitem"
      >
        <Pencil className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
        <span>Editar talento</span>
      </button>
      {onSharePolas && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose?.();
            onSharePolas(talent);
          }}
          className="w-full px-3 py-1.5 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
          role="menuitem"
        >
          <Camera className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
          <span>Pedir Polas / Medidas</span>
        </button>
      )}
      {(talent.status || 'Ativo') !== 'Inativo' && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose?.();
            onMarkInactive?.(talent);
          }}
          className="w-full px-3 py-1.5 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
          role="menuitem"
        >
          <UserX className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
          <span>Marcar como Inativo</span>
        </button>
      )}
      <div className="my-1 border-t border-[#27272A]" />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
          onRequestDelete?.(talent);
        }}
        className="w-full px-3 py-1.5 text-left text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
        role="menuitem"
      >
        <Trash2 className="w-3.5 h-3.5 shrink-0" />
        <span>Excluir talento</span>
      </button>
    </>
  );
}

export default function TalentCard({
  talent,
  density = 'large',
  isSelected = false,
  pendingUpdatesCount = 0,
  onToggleSelect,
  onOpenOverview,
  onOpenCompoMake,
  onSharePolas,
  onEditTalent,
  onMarkInactive,
  onRequestDelete,
  onContextMenu,
}) {
  const isMedium = density === 'medium';
  const isCompact = density === 'compact';
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const handleClose = () => setMenuOpen(false);

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [menuOpen]);

  const handleToggleMenu = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const margin = 12;
      const menuWidth = 192;
      const menuHeight = 196;
      const left = Math.min(
        Math.max(margin, rect.right - menuWidth),
        window.innerWidth - menuWidth - margin
      );
      const top = Math.min(
        Math.max(margin, rect.bottom + 6),
        window.innerHeight - menuHeight - margin
      );
      setMenuPos({ top, left });
    }
    setMenuOpen(true);
  };

  const photoSrc = talent.photoUrl || talent.coverUrl || null;
  const displayName = formatTitleCase(talent.stageName || talent.fullName);
  const agencyLabel = `${talent.officeName || 'ÉVORA'} ${
    talent.officeSubtitle || 'MODELS'
  }`.trim();
  const statusStyle =
    STATUS_BADGE_MAP[talent.status] || STATUS_BADGE_MAP.Ativo;
  const categories =
    Array.isArray(talent.categories) && talent.categories.length > 0
      ? talent.categories
      : [talent.category || 'Modelo'];
  const initials = getTalentInitials(talent);
  const isStandBy =
    String(talent.status || '').trim().toLowerCase() === 'stand by';
  const hasPendingPolas = pendingUpdatesCount > 0;
  const isPending = isStandBy || hasPendingPolas;

  return (
    <article
      onClick={() => onOpenOverview?.(talent, hasPendingPolas ? 'Registro' : 'Info')}
      onContextMenu={(e) => {
        if (!onContextMenu) return;
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        onContextMenu(e, talent);
      }}
      data-pending-card={isPending && !isSelected ? 'true' : undefined}
      className={`bg-[#141417] ${
        isCompact ? 'rounded-lg' : 'rounded-xl'
      } border transition-all duration-200 overflow-hidden flex flex-col cursor-pointer group relative ${
        isSelected
          ? 'border-[#FAFAFA] ring-1 ring-[#FAFAFA]/30 shadow-lg'
          : isPending
          ? 'border-amber-500/70 ring-1 ring-amber-500/40 hover:border-amber-400 shadow-lg'
          : 'border-[#27272A] hover:border-zinc-500'
      }`}
    >
      {/* Topo: Retrato Vertical 3:4 */}
      <div className="relative w-full aspect-[3/4] bg-[#09090B] border-b border-[#27272A] overflow-hidden">
        <button
          type="button"
          data-card-checkbox={isSelected ? 'checked' : 'unchecked'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect?.(talent.id);
          }}
          aria-label={
            isSelected ? `Desmarcar ${displayName}` : `Selecionar ${displayName}`
          }
          className={`absolute z-10 border flex items-center justify-center transition-colors cursor-pointer ${
            isCompact
              ? 'top-1.5 left-1.5 w-4 h-4 rounded'
              : isMedium
              ? 'top-2 left-2 w-5 h-5 rounded-md'
              : 'top-2.5 left-2.5 w-5 h-5 rounded-md'
          } ${
            isSelected
              ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
              : 'bg-[#09090B]/75 border-white/25 text-transparent hover:border-[#FAFAFA]'
          }`}
        >
          <Check
            className={
              isCompact
                ? 'w-3 h-3 stroke-[2.75]'
                : 'w-3.5 h-3.5 stroke-[2.75]'
            }
          />
        </button>

        <div
          ref={menuRef}
          className={`absolute z-20 ${
            isCompact
              ? 'top-1.5 right-1.5'
              : isMedium
              ? 'top-2 right-2'
              : 'top-2.5 right-2.5'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            ref={buttonRef}
            type="button"
            data-card-menu-btn="true"
            onClick={handleToggleMenu}
            aria-label={`Ações para ${displayName}`}
            className={`bg-[#09090B]/75 hover:bg-[#141417] border border-white/15 text-[#F4F4F5] transition-colors cursor-pointer ${
              isCompact
                ? 'p-1 rounded-md'
                : isMedium
                ? 'p-1 rounded-lg'
                : 'p-1.5 rounded-lg'
            }`}
          >
            <MoreHorizontal
              className={isCompact || isMedium ? 'w-3.5 h-3.5' : 'w-4 h-4'}
            />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
              className="fixed z-50 w-48 bg-[#141417] border border-[#27272A] rounded-lg shadow-xl py-1.5 text-xs"
            >
              <TalentActionMenuItems
                talent={talent}
                onClose={() => setMenuOpen(false)}
                onOpenOverview={onOpenOverview}
                onEditTalent={onEditTalent}
                onSharePolas={onSharePolas}
                onMarkInactive={onMarkInactive}
                onRequestDelete={onRequestDelete}
              />
            </div>
          )}
        </div>

        {photoSrc ? (
          <SmartImage
            src={photoSrc}
            alt={displayName}
            className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
            fallback={
              <div
                data-card-placeholder="true"
                className="w-full h-full bg-gradient-to-b from-[#18181B] via-[#121215] to-[#09090B] flex flex-col items-center justify-center p-3 text-center"
              >
                <div
                  data-card-initials="true"
                  className={`rounded-full border border-[#27272A] bg-[#09090B]/90 flex items-center justify-center shadow-inner ${
                    isCompact
                      ? 'w-10 h-10'
                      : isMedium
                      ? 'w-12 h-12'
                      : 'w-16 h-16'
                  }`}
                >
                  <span
                    className={`font-serif font-semibold tracking-wider text-[#F4F4F5] ${
                      isCompact
                        ? 'text-sm'
                        : isMedium
                        ? 'text-base'
                        : 'text-xl'
                    }`}
                  >
                    {initials}
                  </span>
                </div>
              </div>
            }
          />
        ) : (
          <div
            data-card-placeholder="true"
            className="w-full h-full bg-gradient-to-b from-[#18181B] via-[#121215] to-[#09090B] flex flex-col items-center justify-center p-3 text-center"
          >
            <div
              data-card-initials="true"
              className={`rounded-full border border-[#27272A] bg-[#09090B]/90 flex items-center justify-center shadow-inner ${
                isCompact
                  ? 'w-10 h-10'
                  : isMedium
                  ? 'w-12 h-12'
                  : 'w-16 h-16'
              }`}
            >
              <span
                className={`font-serif font-semibold tracking-wider text-[#F4F4F5] ${
                  isCompact ? 'text-sm' : isMedium ? 'text-base' : 'text-xl'
                }`}
              >
                {initials}
              </span>
            </div>
            {!isCompact && (
              <span
                className={`font-medium tracking-[0.24em] text-[#A1A1AA] uppercase ${
                  isMedium ? 'mt-2 text-[9px]' : 'mt-3 text-[10px]'
                }`}
              >
                {talent.officeName || 'ÉVORA'}
              </span>
            )}
          </div>
        )}

        {isPending && (
          <div
            className={`absolute z-10 flex flex-col items-start pointer-events-none ${
              isCompact
                ? 'bottom-1.5 left-1.5 right-1.5 gap-1'
                : isMedium
                ? 'bottom-2 left-2 right-2 gap-1'
                : 'bottom-2.5 left-2.5 right-2.5 gap-1.5'
            }`}
          >
            {isStandBy && (
              <span
                title="AGUARDANDO APROVAÇÃO"
                className={`pending-photo-badge inline-flex items-center rounded-md font-bold uppercase tracking-wider shadow-lg max-w-full truncate ${
                  isCompact
                    ? 'gap-1 px-1.5 py-0.5 text-[8px]'
                    : isMedium
                    ? 'gap-1 px-2 py-0.5 text-[9px]'
                    : 'gap-1.5 px-2.5 py-1 text-[10px]'
                }`}
              >
                <Clock className={isCompact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
                <span className="truncate">
                  {isCompact ? 'STAND BY' : 'AGUARDANDO APROVAÇÃO'}
                </span>
              </span>
            )}
            {hasPendingPolas && (
              <span
                title="POLAS PENDENTES"
                className={`pending-photo-badge inline-flex items-center rounded-md font-bold uppercase tracking-wider shadow-lg max-w-full truncate ${
                  isCompact
                    ? 'gap-1 px-1.5 py-0.5 text-[8px]'
                    : isMedium
                    ? 'gap-1 px-2 py-0.5 text-[9px]'
                    : 'gap-1.5 px-2.5 py-1 text-[10px]'
                }`}
              >
                <Camera className={isCompact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
                <span className="truncate">
                  {isCompact ? 'POLAS PEND.' : 'POLAS PENDENTES'}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Base: Metadados do Comp Card */}
      <div
        className={`flex-1 flex flex-col justify-between min-w-0 ${
          isCompact
            ? 'p-2 gap-1.5'
            : isMedium
            ? 'p-2.5 gap-2'
            : 'p-3.5 gap-3'
        }`}
      >
        <div className={isCompact ? 'space-y-1 min-w-0' : isMedium ? 'space-y-1.5 min-w-0' : 'space-y-2 min-w-0'}>
          <div className="min-w-0">
            <h3
              title={displayName}
              className={`font-semibold text-[#F4F4F5] ${
                isCompact
                  ? 'text-[11px] truncate leading-tight'
                  : isMedium
                  ? 'text-xs line-clamp-1 leading-snug'
                  : 'text-sm line-clamp-2 leading-snug'
              }`}
            >
              {displayName}
            </h3>
            {!isCompact && (
              <p
                className={`font-medium tracking-[0.14em] uppercase text-[#A1A1AA] mt-0.5 truncate ${
                  isMedium ? 'text-[9px]' : 'text-[10px]'
                }`}
              >
                {agencyLabel}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
            <span
              className={`inline-flex items-center rounded-full border font-semibold whitespace-nowrap ${
                isCompact
                  ? 'gap-1 px-1.5 py-0.5 text-[9px] leading-none max-w-full truncate'
                  : isMedium
                  ? 'gap-1 px-1.5 py-0.5 text-[9px] shrink-0'
                  : 'gap-1.5 px-2 py-0.5 text-[10px] shrink-0'
              } ${statusStyle.wrapper}`}
            >
              <span
                className={`rounded-full shrink-0 ${
                  isCompact ? 'w-1 h-1' : 'w-1.5 h-1.5'
                } ${statusStyle.dot}`}
              />
              <span className="truncate">{talent.status || 'Ativo'}</span>
            </span>

            {!isCompact &&
              categories.slice(0, isMedium ? 1 : 2).map((cat) => (
                <span
                  key={cat}
                  className={`rounded-md bg-[#27272A]/60 border border-[#27272A] text-[#F4F4F5] truncate whitespace-nowrap ${
                    isMedium
                      ? 'px-1.5 py-0.5 text-[9px]'
                      : 'px-2 py-0.5 text-[10px]'
                  }`}
                >
                  {cat}
                </span>
              ))}
          </div>
        </div>

        {/* Links Rápidos Inferiores */}
        {!isCompact && (
          <div
            className={`border-t border-[#27272A] flex items-center justify-between min-w-0 ${
              isMedium ? 'pt-2 gap-1' : 'pt-2.5 flex-wrap gap-2'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenOverview?.(talent, 'Agenda');
              }}
              className={`font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center cursor-pointer min-w-0 truncate ${
                isMedium ? 'text-[10px] gap-0.5' : 'text-[11px] gap-1'
              }`}
            >
              <Calendar
                className={
                  isMedium ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'
                }
              />
              <span className="truncate">Agenda</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenOverview?.(talent, 'Fotos');
              }}
              className={`font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center cursor-pointer min-w-0 truncate ${
                isMedium ? 'text-[10px] gap-0.5' : 'text-[11px] gap-1'
              }`}
            >
              <ImageIcon
                className={
                  isMedium ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'
                }
              />
              <span className="truncate">Fotos</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenOverview?.(talent, 'Video');
              }}
              className={`font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center cursor-pointer min-w-0 truncate ${
                isMedium ? 'text-[10px] gap-0.5' : 'text-[11px] gap-1'
              }`}
            >
              <Video
                className={
                  isMedium ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'
                }
              />
              <span className="truncate">Video</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
