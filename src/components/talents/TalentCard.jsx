import React, { useState, useRef, useEffect } from 'react';
import SmartImage from '../ui/SmartImage';
import {
  Check,
  MoreHorizontal,
  Calendar,
  BookOpen,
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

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
      className={`bg-[#141417] rounded-xl border transition-all duration-200 overflow-hidden flex flex-col cursor-pointer group relative ${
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
          className={`absolute top-2.5 left-2.5 z-10 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
            isSelected
              ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
              : 'bg-[#09090B]/75 border-white/25 text-transparent hover:border-[#FAFAFA]'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[2.75]" />
        </button>

        <div
          ref={menuRef}
          className="absolute top-2.5 right-2.5 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            data-card-menu-btn="true"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Ações para ${displayName}`}
            className="p-1.5 rounded-lg bg-[#09090B]/75 hover:bg-[#141417] border border-white/15 text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-9 z-30 w-48 bg-[#141417] border border-[#27272A] rounded-lg shadow-xl py-1.5 text-xs"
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
                className="w-full h-full bg-gradient-to-b from-[#18181B] via-[#121215] to-[#09090B] flex flex-col items-center justify-center p-4 text-center"
              >
                <div
                  data-card-initials="true"
                  className="w-16 h-16 rounded-full border border-[#27272A] bg-[#09090B]/90 flex items-center justify-center shadow-inner"
                >
                  <span className="font-serif text-xl font-semibold tracking-wider text-[#F4F4F5]">
                    {initials}
                  </span>
                </div>
              </div>
            }
          />
        ) : (
          <div
            data-card-placeholder="true"
            className="w-full h-full bg-gradient-to-b from-[#18181B] via-[#121215] to-[#09090B] flex flex-col items-center justify-center p-4 text-center"
          >
            <div
              data-card-initials="true"
              className="w-16 h-16 rounded-full border border-[#27272A] bg-[#09090B]/90 flex items-center justify-center shadow-inner"
            >
              <span className="font-serif text-xl font-semibold tracking-wider text-[#F4F4F5]">
                {initials}
              </span>
            </div>
            <span className="mt-3 text-[10px] font-medium tracking-[0.24em] text-[#A1A1AA] uppercase">
              {talent.officeName || 'ÉVORA'}
            </span>
          </div>
        )}

        {isPending && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-col items-start gap-1.5 pointer-events-none">
            {isStandBy && (
              <span className="pending-photo-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-lg">
                <Clock className="w-3 h-3 shrink-0" />
                <span>AGUARDANDO APROVAÇÃO</span>
              </span>
            )}
            {hasPendingPolas && (
              <span className="pending-photo-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-lg">
                <Camera className="w-3 h-3 shrink-0" />
                <span>POLAS PENDENTES</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Base: Metadados do Comp Card */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div>
            <h3 className="text-sm font-semibold text-[#F4F4F5] line-clamp-2 leading-snug">
              {displayName}
            </h3>
            <p className="text-[10px] font-medium tracking-[0.14em] uppercase text-[#A1A1AA] mt-0.5 truncate">
              {agencyLabel}
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-hidden">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 whitespace-nowrap ${statusStyle.wrapper}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
              {talent.status || 'Ativo'}
            </span>

            {categories.slice(0, 2).map((cat) => (
              <span
                key={cat}
                className="px-2 py-0.5 rounded-md bg-[#27272A]/60 border border-[#27272A] text-[10px] text-[#F4F4F5] truncate whitespace-nowrap"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        {/* Links Rápidos Inferiores */}
        <div className="pt-2.5 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOverview?.(talent, 'Agenda');
            }}
            className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <Calendar className="w-3 h-3 shrink-0" />
            <span>Agenda</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOverview?.(talent, 'Book');
            }}
            className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3 h-3 shrink-0" />
            <span>Book</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOverview?.(talent, 'Video');
            }}
            className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <Video className="w-3 h-3 shrink-0" />
            <span>Video</span>
          </button>
        </div>
      </div>
    </article>
  );
}
