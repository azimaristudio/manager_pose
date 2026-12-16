import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Layers,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  COMPOSITE_LAYOUTS,
  resolveCompositeLayout,
} from '../constants/compositeLayouts';
import { stripEmojis } from '../utils/fichaValidation';
import { normalizeCompositeName } from '../utils/compositeNaming';

export const COMPOMAKE_DESIGNS = COMPOSITE_LAYOUTS.map((l) => l.label);

function getTalentDisplayName(talent) {
  return talent?.stageName || talent?.fullName || talent?.name || 'Sem nome';
}

function getTalentInitials(name) {
  const parts = String(name || 'T')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getStatusDotClass(status) {
  if (status === 'Stand by') return 'bg-amber-400';
  if (status === 'Inativo') return 'bg-zinc-500';
  return 'bg-emerald-400';
}

function getTalentPhotoCount(talent) {
  if (!talent) return 0;
  const pool = new Set();
  if (talent.photoUrl) pool.add(talent.photoUrl);
  if (talent.coverUrl) pool.add(talent.coverUrl);
  if (Array.isArray(talent.galleryUrls)) {
    talent.galleryUrls.filter(Boolean).forEach((u) => pool.add(u));
  }
  if (Array.isArray(talent.galleryMedia)) {
    talent.galleryMedia.map((m) => m?.url).filter(Boolean).forEach((u) => pool.add(u));
  }
  return pool.size;
}

function LayoutBackWireframe({ layout }) {
  if (layout.id === 'high_fashion_minimal') {
    return (
      <div className="col-span-7 flex flex-col gap-1.5 h-full">
        <div className="h-1.5 w-8 mx-auto rounded-full bg-[#27272A]" />
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[1, 2].map((num) => (
            <div
              key={num}
              className="rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8.5px] font-medium text-[#A1A1AA]"
            >
              V{num}
            </div>
          ))}
        </div>
        <div className="h-1 w-14 mx-auto rounded-full bg-[#27272A]/80" />
      </div>
    );
  }

  if (layout.id === 'editorial_asymmetric') {
    return (
      <div className="col-span-7 flex flex-col gap-1.5 h-full">
        <div className="h-1.5 w-8 mx-auto rounded-full bg-[#27272A]" />
        <div className="grid grid-cols-12 gap-1.5 flex-1">
          <div className="col-span-7 rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8.5px] font-medium text-[#A1A1AA]">
            V1
          </div>
          <div className="col-span-5 grid grid-rows-2 gap-1.5">
            <div className="rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8.5px] font-medium text-[#A1A1AA]">
              V2
            </div>
            <div className="rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8.5px] font-medium text-[#A1A1AA]">
              V3
            </div>
          </div>
        </div>
        <div className="h-1 w-full rounded-full bg-[#27272A]/80" />
      </div>
    );
  }

  if (layout.id === 'commercial_grid') {
    return (
      <div className="col-span-7 flex flex-col gap-1 h-full">
        <div className="h-1.5 w-8 mx-auto rounded-full bg-[#27272A]" />
        <div className="h-7 rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8px] font-medium text-[#A1A1AA]">
          V1 Banner
        </div>
        <div className="grid grid-cols-2 grid-rows-2 gap-1 flex-1">
          {[2, 3, 4, 5].map((num) => (
            <div
              key={num}
              className="rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8px] font-medium text-[#A1A1AA]"
            >
              V{num}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (layout.id === 'digitals_polaroid') {
    return (
      <div className="col-span-7 flex flex-col gap-1 h-full">
        <div className="h-1.5 w-8 mx-auto rounded-full bg-[#27272A]" />
        <div className="grid grid-cols-2 grid-rows-2 gap-1.5 flex-1">
          {['FR', 'PR', '3/4', 'FB'].map((tag) => (
            <div
              key={tag}
              className="rounded-[4px] border border-[#27272A] bg-[#141417]/80 p-0.5 flex flex-col items-center justify-between"
            >
              <div className="w-full flex-1 rounded-[2px] border border-dashed border-[#27272A]" />
              <span className="text-[6.5px] tracking-wider text-[#A1A1AA] leading-none pt-0.5">
                {tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // editorial_classic (2x2)
  return (
    <div className="col-span-7 flex flex-col gap-1.5 h-full">
      <div className="h-1.5 w-8 mx-auto rounded-full bg-[#27272A]" />
      <div className="grid grid-cols-2 grid-rows-2 gap-1.5 flex-1">
        {[1, 2, 3, 4].map((slotNum) => (
          <div
            key={slotNum}
            className="rounded-[4px] border border-dashed border-[#27272A] bg-[#141417]/60 flex items-center justify-center text-[8.5px] font-medium text-[#A1A1AA]"
          >
            V{slotNum}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CompoMakeModal({
  isOpen,
  onClose,
  onCreateSuccess,
  onSelectTalent,
  initialTalent = null,
  initialTalentName = '',
  initialDesign = COMPOSITE_LAYOUTS[0].id,
  customTalents = [],
  mode = 'create',
}) {
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const layoutDropdownRef = useRef(null);

  const normalizedTalents = useMemo(() => {
    if (!Array.isArray(customTalents)) return [];
    return customTalents.filter((t) => t && (t.stageName || t.fullName || t.name));
  }, [customTalents]);

  const [searchQuery, setSearchQuery] = useState(initialTalentName);
  const [selectedTalent, setSelectedTalent] = useState(null);
  const [selectedLayoutId, setSelectedLayoutId] = useState(
    () => resolveCompositeLayout(initialDesign).id
  );
  const [compositeName, setCompositeName] = useState('');
  const [showEmailInCard, setShowEmailInCard] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLayoutMenuOpen, setIsLayoutMenuOpen] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;

    let resolvedInitial = null;
    if (initialTalent && (initialTalent.id || initialTalent.stageName || initialTalent.fullName)) {
      resolvedInitial = initialTalent;
    } else {
      const trimmed = String(initialTalentName || '').trim();
      if (trimmed) {
        resolvedInitial =
          normalizedTalents.find(
            (t) => getTalentDisplayName(t).toLowerCase() === trimmed.toLowerCase()
          ) || null;
      }
    }

    setSelectedTalent(resolvedInitial);
    setSearchQuery(
      resolvedInitial
        ? getTalentDisplayName(resolvedInitial)
        : String(initialTalentName || '').trim()
    );
    setSelectedLayoutId(resolveCompositeLayout(initialDesign).id);
    setCompositeName('');
    setShowEmailInCard(true);
    setShowSuggestions(false);
    setIsLayoutMenuOpen(false);
    setSelectionError('');
  }, [isOpen, initialTalent, initialTalentName, initialDesign, normalizedTalents]);

  useEffect(() => {
    if (!showSuggestions && !isLayoutMenuOpen) return undefined;
    const handleOutside = (event) => {
      if (
        showSuggestions &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }
      if (
        isLayoutMenuOpen &&
        layoutDropdownRef.current &&
        !layoutDropdownRef.current.contains(event.target)
      ) {
        setIsLayoutMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showSuggestions, isLayoutMenuOpen]);

  if (!isOpen) return null;

  const selectedLayout = resolveCompositeLayout(selectedLayoutId);

  const filteredTalents = normalizedTalents.filter((talent) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const displayName = getTalentDisplayName(talent).toLowerCase();
    const fullName = String(talent.fullName || '').toLowerCase();
    const category = String(talent.category || '').toLowerCase();
    return (
      displayName.includes(q) ||
      fullName.includes(q) ||
      category.includes(q)
    );
  });

  const handleSelectItem = (talent) => {
    setSelectedTalent(talent);
    setSearchQuery(getTalentDisplayName(talent));
    setShowSuggestions(false);
    setSelectionError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedTalent) {
      setSelectionError('Selecione um talento antes de criar o composite.');
      setShowSuggestions(true);
      return;
    }

    const payload = {
      talent: selectedTalent,
      layoutId: selectedLayout.id,
      designTemplate: selectedLayout.label,
      compositeName: normalizeCompositeName(compositeName),
      showEmailInCard,
      timestamp: new Date().toISOString(),
    };

    if (onSelectTalent) {
      onSelectTalent(payload);
      onClose();
      return;
    }

    if (onCreateSuccess) {
      onCreateSuccess({
        ...payload,
        talent: {
          ...selectedTalent,
          name: getTalentDisplayName(selectedTalent),
        },
      });
    }

    onClose();
    navigate('/compomake', { state: payload });
  };

  const previewPhoto =
    selectedTalent?.photoUrl || selectedTalent?.coverUrl || null;
  const previewName = selectedTalent
    ? getTalentDisplayName(selectedTalent)
    : 'Selecione um talento';
  const previewPhotoCount = getTalentPhotoCount(selectedTalent);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl w-[calc(100vw-2rem)] sm:w-full max-w-[580px] overflow-visible relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho Editorial */}
        <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[#27272A] flex items-start justify-between gap-4">
          <div className="border-l-2 border-[#FAFAFA] pl-3.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl font-medium text-[#F4F4F5] tracking-tight leading-none">
                {mode === 'switch' ? 'Trocar Talento' : 'CompoMake'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#27272A]/70 border border-[#27272A] text-[10px] font-medium text-[#A1A1AA] tabular-nums">
                <Layers className="w-3 h-3 shrink-0" />
                <span>{selectedLayout.totalSlots} Slots</span>
              </span>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1.5">
              {mode === 'switch'
                ? 'Escolha outro talento do elenco para editar no estúdio de composite.'
                : 'Selecione um talento cadastrado e o layout editorial do composite card.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal CompoMake"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {selectionError && (
            <div
              role="alert"
              className="bg-red-500/10 border border-red-500/35 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs text-red-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{selectionError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            {/* Preview Esquemático Dinâmico do Layout */}
            <div className="sm:col-span-5">
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 space-y-2.5">
                <div className="grid grid-cols-12 gap-2 h-28">
                  {/* Capa */}
                  <div className="col-span-5 rounded-md border border-[#27272A] bg-[#141417] overflow-hidden flex flex-col items-center justify-center relative p-1">
                    <div className="h-1.5 w-7 rounded-full bg-[#27272A] mb-1 shrink-0" />
                    <div className="w-full flex-1 rounded-[3px] overflow-hidden bg-[#09090B] flex items-center justify-center relative">
                      {previewPhoto ? (
                        <img
                          src={previewPhoto}
                          alt={previewName}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <UserPlus className="w-4 h-4 text-zinc-500" />
                      )}
                      <span className="photo-overlay-badge absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[7.5px] font-medium text-white uppercase tracking-wider">
                        Capa
                      </span>
                    </div>
                  </div>

                  {/* Verso Dinâmico */}
                  <LayoutBackWireframe layout={selectedLayout} />
                </div>

                {/* Status de Seleção do Talento */}
                <div className="pt-2 border-t border-[#27272A] flex items-center justify-between gap-2 text-[11px]">
                  {selectedTalent ? (
                    <>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-4 h-4 rounded-full bg-[#141417] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                          {previewPhoto ? (
                            <img
                              src={previewPhoto}
                              alt={previewName}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="text-[8px] font-semibold text-[#F4F4F5]">
                              {getTalentInitials(previewName)}
                            </span>
                          )}
                        </span>
                        <span className="text-[#F4F4F5] font-medium truncate">
                          {previewName}
                        </span>
                      </div>
                      {selectedTalent?.id && (
                        <span className="text-[#A1A1AA] shrink-0 tabular-nums">
                          {previewPhotoCount}{' '}
                          {previewPhotoCount === 1 ? 'foto' : 'fotos'}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-zinc-500 italic truncate">
                      Selecione um talento
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Campos */}
            <div className="sm:col-span-7 space-y-4">
              {/* Campo 1: Selecione um talento */}
              <div ref={dropdownRef} className="relative">
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Selecione um talento <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setSearchQuery(stripEmojis(e.target.value));
                      setSelectedTalent(null);
                      setSelectionError('');
                      setShowSuggestions(true);
                    }}
                    placeholder="Buscar talento por nome ou categoria..."
                    className={`w-full pl-9 pr-3 py-2 text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] bg-[#09090B] border rounded-xl outline-none transition-colors ${
                      selectionError && !selectedTalent
                        ? 'border-red-500 focus:border-red-500'
                        : 'border-[#27272A] focus:border-zinc-500'
                    }`}
                  />
                </div>

                {showSuggestions && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[#09090B] border border-[#27272A] rounded-xl shadow-2xl max-h-52 overflow-y-auto divide-y divide-[#27272A]/80">
                    {filteredTalents.length > 0 ? (
                      filteredTalents.map((talent) => {
                        const displayName = getTalentDisplayName(talent);
                        const avatarSrc = talent.photoUrl || talent.coverUrl;
                        const isSelected = selectedTalent?.id === talent.id;
                        const photoCount = getTalentPhotoCount(talent);
                        return (
                          <button
                            key={talent.id || displayName}
                            type="button"
                            onClick={() => handleSelectItem(talent)}
                            className="w-full px-3 py-2.5 text-left hover:bg-[#141417] flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-[#141417] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                                {avatarSrc ? (
                                  <img
                                    src={avatarSrc}
                                    alt={displayName}
                                    className="w-full h-full object-cover object-top"
                                  />
                                ) : (
                                  <span className="font-serif text-[11px] font-semibold text-[#F4F4F5]">
                                    {getTalentInitials(displayName)}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                                  {displayName}
                                </p>
                                <div className="flex items-center gap-1.5 text-[10px] text-[#A1A1AA]">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${getStatusDotClass(
                                      talent.status
                                    )}`}
                                  />
                                  <span className="truncate">
                                    {talent.category || 'Modelo'}
                                  </span>
                                  {photoCount > 0 && (
                                    <span className="text-zinc-500">
                                      • {photoCount} fotos
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="px-3 py-3 text-xs text-[#A1A1AA] text-center">
                        {normalizedTalents.length === 0
                          ? 'Nenhum talento sincronizado no Firestore ainda.'
                          : `Nenhum talento encontrado para “${searchQuery}”.`}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Campo 2: Layout editorial (abre para cima para nunca cobrir o rodapé) */}
              <div ref={layoutDropdownRef} className="relative">
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Layout do Composite
                </label>
                <button
                  type="button"
                  onClick={() => setIsLayoutMenuOpen((prev) => !prev)}
                  aria-expanded={isLayoutMenuOpen}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-[#F4F4F5] bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="truncate">{selectedLayout.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#A1A1AA] shrink-0 transition-transform ${
                      isLayoutMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isLayoutMenuOpen && (
                  <div className="absolute left-0 right-0 bottom-full mb-1.5 z-50 bg-[#09090B] border border-[#27272A] rounded-xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#27272A]/80">
                    {COMPOSITE_LAYOUTS.map((layout) => {
                      const active = layout.id === selectedLayout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() => {
                            setSelectedLayoutId(layout.id);
                            setIsLayoutMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2.5 text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            active ? 'bg-[#141417]' : 'hover:bg-[#141417]/70'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#F4F4F5]">
                                {layout.shortLabel}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#27272A]/70 text-[9.5px] font-medium text-[#A1A1AA] tabular-nums">
                                {layout.totalSlots} slots
                              </span>
                            </div>
                            <p className="text-[11px] text-[#A1A1AA] leading-snug">
                              {layout.description}
                            </p>
                          </div>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Campo 3: Nome do composite (opcional) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="modal-composite-name-input"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Nome do composite
                  </label>
                  <span className="text-[10px] text-zinc-500">Opcional</span>
                </div>
                <input
                  id="modal-composite-name-input"
                  type="text"
                  maxLength={80}
                  value={compositeName}
                  onChange={(e) => setCompositeName(stripEmojis(e.target.value))}
                  onBlur={() =>
                    setCompositeName((prev) => normalizeCompositeName(prev))
                  }
                  placeholder="Ex.: Versão Inglês, Campanha Verão, Cliente X..."
                  className="w-full px-3 py-2 text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 bg-[#09090B] border border-[#27272A] focus:border-zinc-500 rounded-xl outline-none transition-colors"
                />
              </div>

              {/* Opção discreta de rodapé */}
              <label className="flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={showEmailInCard}
                  onChange={(e) => setShowEmailInCard(e.target.checked)}
                  className="w-3.5 h-3.5 rounded-xs accent-[#FAFAFA] cursor-pointer"
                />
                <span>Exibir contato da agência na capa do composite</span>
              </label>
            </div>
          </div>

          {/* Rodapé: Outline Fechar + Single White CTA */}
          <div className="pt-4 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
              Sincronizado com elenco Firestore
            </span>
            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                Fechar
              </button>

              <button
                type="submit"
                disabled={!selectedTalent}
                title={
                  !selectedTalent
                    ? 'Selecione um talento antes de criar o composite.'
                    : undefined
                }
                className="px-5 py-2 bg-[#FAFAFA] hover:bg-zinc-200 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                {mode === 'switch' ? 'Trocar Talento' : 'Criar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
