import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Image as ImageIcon,
  Video,
  MoreHorizontal,
  Camera,
  Clock,
} from 'lucide-react';
import {
  STATUS_BADGE_MAP,
  TalentActionMenuItems,
  formatTitleCase,
  getTalentInitials,
} from './TalentCard';
import SmartImage from '../ui/SmartImage';
import { TableRowSkeleton } from '../ui/Skeleton';

export default function TalentList({
  talents = [],
  selectedIds = [],
  allSelected = false,
  pendingUpdatesByTalentId = {},
  onToggleSelectAll,
  onToggleSelect,
  onOpenOverview,
  onOpenCompoMake,
  onSharePolas,
  onEditTalent,
  onMarkInactive,
  onRequestDelete,
  onContextMenu,
  isLoading = false,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuContainerRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (event) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenuId]);

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl overflow-hidden animate-content-fade">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#09090B]/80 border-b border-[#27272A] text-[#A1A1AA] text-xs uppercase tracking-wider select-none">
              <th className="py-3.5 px-4 w-12">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="Selecionar todos os talentos"
                  className="w-4 h-4 rounded-xs accent-[#FAFAFA] cursor-pointer align-middle"
                />
              </th>
              <th className="py-3.5 px-4 font-semibold">Talento</th>
              <th className="py-3.5 px-4 font-semibold">Status</th>
              <th className="py-3.5 px-4 font-semibold">Categoria</th>
              <th className="py-3.5 px-4 font-semibold text-right">
                Ações Rápidas
              </th>
            </tr>
          </thead>

          <tbody>
            {isLoading ? (
              <TableRowSkeleton variant="talents" rows={6} />
            ) : (
              talents.map((talent, index) => {
                const isSelected = selectedIds.includes(talent.id);
                const photoSrc = talent.photoUrl || talent.coverUrl || null;
                const displayName = formatTitleCase(
                  talent.stageName || talent.fullName
                );
                const agencyLabel = `${talent.officeName || 'ÉVORA'} ${
                  talent.officeSubtitle || 'MODELS'
                }`.trim();
                const statusStyle =
                  STATUS_BADGE_MAP[talent.status] || STATUS_BADGE_MAP.Ativo;
                const categories =
                  Array.isArray(talent.categories) &&
                  talent.categories.length > 0
                    ? talent.categories
                    : [talent.category || 'Modelo'];
                const initials = getTalentInitials(talent);
                const isMenuOpen = openMenuId === talent.id;
                const openUpward =
                  talents.length > 2 && index >= talents.length - 2;
                const isStandBy =
                  String(talent.status || '').trim().toLowerCase() ===
                  'stand by';
                const hasPendingPolas =
                  (pendingUpdatesByTalentId[talent.id] || 0) > 0;
                const isPending = isStandBy || hasPendingPolas;

                return (
                  <tr
                    key={talent.id}
                    onClick={() =>
                      onOpenOverview?.(
                        talent,
                        hasPendingPolas ? 'Registro' : 'Info'
                      )
                    }
                    onContextMenu={(e) => {
                      if (!onContextMenu) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setOpenMenuId(null);
                      onContextMenu(e, talent);
                    }}
                    className={`group border-b border-[#27272A]/70 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.04] hover:bg-white/[0.06]'
                        : isPending
                        ? 'bg-amber-500/[0.04] hover:bg-amber-500/[0.08]'
                        : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    {/* Checkbox */}
                    <td
                      data-pending-row={
                        isPending && !isSelected ? 'true' : undefined
                      }
                      className={`py-3.5 px-4 w-12 border-l-2 ${
                        isSelected
                          ? 'border-l-[#FAFAFA]'
                          : isPending
                          ? 'border-l-amber-500'
                          : 'border-l-transparent'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect?.(talent.id)}
                        aria-label={`Selecionar ${displayName}`}
                        className="w-4 h-4 rounded-xs accent-[#FAFAFA] cursor-pointer align-middle"
                      />
                    </td>

                    {/* Talento */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full shrink-0 overflow-hidden bg-[#09090B] border border-[#27272A] flex items-center justify-center">
                          {photoSrc ? (
                            <SmartImage
                              src={photoSrc}
                              alt={displayName}
                              className="w-full h-full object-cover object-top"
                              fallbackIcon="user"
                            />
                          ) : (
                            <span className="font-serif text-xs font-semibold text-[#F4F4F5]">
                              {initials}
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="text-sm font-semibold text-[#F4F4F5]">
                            {displayName}
                          </div>
                          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#A1A1AA]">
                            {agencyLabel}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Status Pill */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusStyle.wrapper}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`}
                          />
                          {talent.status || 'Ativo'}
                        </span>
                        {isStandBy && (
                          <span
                            data-pending-pill="true"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-semibold"
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>Aguardando aprovação</span>
                          </span>
                        )}
                        {hasPendingPolas && (
                          <span
                            data-pending-pill="true"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-semibold"
                          >
                            <Camera className="w-3 h-3 shrink-0" />
                            <span>Polas pendentes</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Categoria Pills */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2 py-0.5 rounded-md bg-[#27272A]/60 border border-[#27272A] text-[11px] text-[#F4F4F5]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Ações Rápidas */}
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap select-none"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenOverview?.(talent, 'Agenda')}
                          className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span>Agenda</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenOverview?.(talent, 'Fotos')}
                          className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Fotos</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenOverview?.(talent, 'Video')}
                          className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5 shrink-0" />
                          <span>Video</span>
                        </button>

                        <div
                          ref={isMenuOpen ? menuContainerRef : null}
                          className="relative"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId((prev) =>
                                prev === talent.id ? null : talent.id
                              )
                            }
                            aria-label={`Mais opções para ${displayName}`}
                            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={`absolute right-0 z-30 w-48 bg-[#141417] border border-[#27272A] rounded-lg shadow-xl py-1.5 text-xs text-left ${
                                openUpward ? 'bottom-8' : 'top-8'
                              }`}
                            >
                              <TalentActionMenuItems
                                talent={talent}
                                onClose={() => setOpenMenuId(null)}
                                onOpenOverview={onOpenOverview}
                                onEditTalent={onEditTalent}
                                onSharePolas={onSharePolas}
                                onMarkInactive={onMarkInactive}
                                onRequestDelete={onRequestDelete}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
