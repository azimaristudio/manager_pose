import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  Upload,
  Trash2,
  Star,
  LayoutGrid,
  Image as ImageIcon,
  Camera,
  X,
  Check,
  CheckCircle2,
  Crop,
} from 'lucide-react';
import { isHeicFile } from '../../utils/heicConverter';

const UPLOAD_DESTINATION_OPTIONS = [
  { value: 'Book', label: 'Fotos / Portfólio' },
  { value: 'Polaroid / Snap', label: 'Polas (Estúdio)' },
  { value: 'Composite', label: 'Composite' },
];

export default function MediaUploadForm({
  mediaItems = [],
  profilePhotoUrl = '',
  onSelectProfileFile,
  onClearProfilePhoto,
  onEditProfilePhoto,
  onAddMediaFiles,
  onRemoveMediaItem,
  onBulkRemoveMediaItems,
  onUpdateMediaCategory,
  onBulkUpdateMediaCategory,
  onSetProfilePhoto,
  onOpenCompoMake,
  compact = false,
  isEditMode = false,
}) {
  const profileInputRef = useRef(null);
  const multiInputRef = useRef(null);

  const [defaultUploadCategory, setDefaultUploadCategory] = useState('Book');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkToast, setBulkToast] = useState(null);

  useEffect(() => {
    const validIds = new Set(mediaItems.map((item) => item.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [mediaItems]);

  useEffect(() => {
    if (!bulkToast) return undefined;
    const timer = setTimeout(() => setBulkToast(null), 3200);
    return () => clearTimeout(timer);
  }, [bulkToast]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allSelected =
    mediaItems.length > 0 && mediaItems.every((item) => selectedSet.has(item.id));

  const handleProfileFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (onSelectProfileFile) {
        onSelectProfileFile(file);
      } else {
        onAddMediaFiles?.([file], 'Perfil', true);
      }
    }
    e.target.value = '';
  };

  const handleMultipleFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onAddMediaFiles?.(files, defaultUploadCategory, false);
    }
    e.target.value = '';
  };

  const handleDropFiles = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer?.files || []).filter(
      (file) => String(file.type || '').startsWith('image/') || isHeicFile(file)
    );
    if (files.length > 0) {
      onAddMediaFiles?.(files, defaultUploadCategory, false);
    }
  };

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((curr) => curr !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(mediaItems.map((item) => item.id));
    }
  };

  const handleBulkCategoryChange = (targetCategory, targetLabel) => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (onBulkUpdateMediaCategory) {
      onBulkUpdateMediaCategory(selectedIds, targetCategory);
    } else if (onUpdateMediaCategory) {
      selectedIds.forEach((id) => onUpdateMediaCategory(id, targetCategory));
    }
    setSelectedIds([]);
    setBulkToast(
      `${count} ${
        count === 1 ? 'foto alterada' : 'fotos alteradas'
      } para ${targetLabel}.`
    );
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (onBulkRemoveMediaItems) {
      onBulkRemoveMediaItems(selectedIds);
    } else if (onRemoveMediaItem) {
      selectedIds.forEach((id) => onRemoveMediaItem(id));
    }
    setSelectedIds([]);
    if (!isEditMode) {
      setBulkToast(
        `${count} ${count === 1 ? 'foto removida' : 'fotos removidas'} da galeria.`
      );
    }
  };

  const activeDestLabel =
    UPLOAD_DESTINATION_OPTIONS.find((o) => o.value === defaultUploadCategory)
      ?.label || 'Fotos / Portfólio';

  return (
    <div className="space-y-5">
      {/* Bloco 1: Foto de Perfil */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#27272A]">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-[#A1A1AA] shrink-0" />
            <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
              {compact ? 'Foto de perfil' : 'Foto de Perfil'}
            </h3>
          </div>
          {onOpenCompoMake && (
            <button
              type="button"
              onClick={onOpenCompoMake}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] border border-[#27272A] rounded-lg text-[11px] font-medium transition-colors cursor-pointer shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>CompositeMaker</span>
            </button>
          )}
        </div>

        <div className="flex flex-col items-center">
          <div
            className={`${
              compact ? 'w-full aspect-[3/4] max-w-[240px]' : 'w-44 h-56'
            } mb-4 rounded-xl border border-dashed border-[#27272A] bg-[#09090B] flex flex-col items-center justify-center overflow-hidden relative group`}
          >
            {profilePhotoUrl ? (
              <>
                <img
                  src={profilePhotoUrl}
                  alt="Preview Foto de Perfil"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                  {onEditProfilePhoto && (
                    <button
                      type="button"
                      onClick={onEditProfilePhoto}
                      title="Editar / Cortar / Girar foto"
                      aria-label="Editar foto de perfil"
                      className="photo-overlay-badge p-1.5 rounded-lg bg-black/75 hover:bg-[#141417] text-white transition-colors cursor-pointer"
                    >
                      <Crop className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onClearProfilePhoto && (
                    <button
                      type="button"
                      onClick={onClearProfilePhoto}
                      title="Remover foto de perfil"
                      aria-label="Remover foto de perfil"
                      className="photo-overlay-badge p-1.5 rounded-lg bg-black/75 hover:bg-[#EF4444] text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent py-2 px-3 opacity-0 group-hover:opacity-100 transition-opacity text-center">
                  <span className="text-[10px] font-medium text-[#F4F4F5]">
                    Foto de Capa Ativa
                  </span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-[#A1A1AA] p-4 text-center">
                <Camera className="w-8 h-8 mb-2 stroke-[1.5] text-zinc-500" />
                <span className="text-xs font-medium text-[#F4F4F5]">
                  Nenhuma foto de perfil selecionada
                </span>
                <span className="text-[11px] text-[#A1A1AA] mt-1">
                  {compact
                    ? 'Recomendado: 3:4 • JPG, PNG ou WEBP'
                    : '3:4 recomendado'}
                </span>
              </div>
            )}
          </div>

          <input
            ref={profileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,image/*"
            onChange={handleProfileFileChange}
            className="hidden"
          />

          <div
            className={
              compact
                ? 'flex flex-col gap-2 w-full max-w-[240px]'
                : profilePhotoUrl && onEditProfilePhoto
                ? 'grid grid-cols-2 gap-2 w-full max-w-sm'
                : 'flex justify-center w-full'
            }
          >
            <button
              type="button"
              onClick={() => profileInputRef.current?.click()}
              className={`${
                compact
                  ? 'w-full bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] border border-[#27272A]'
                  : profilePhotoUrl && onEditProfilePhoto
                  ? 'w-full bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B]'
                  : 'bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] px-5'
              } h-10 px-3 text-xs font-medium uppercase tracking-wider rounded-lg shadow-xs flex items-center justify-center gap-2 whitespace-nowrap transition-all cursor-pointer`}
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>SELECIONAR ARQUIVO</span>
            </button>

            {profilePhotoUrl && onEditProfilePhoto && (
              <button
                type="button"
                onClick={onEditProfilePhoto}
                title="Cortar, dar zoom ou girar foto de perfil"
                className="w-full h-10 px-3 bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] border border-[#27272A] text-xs font-medium uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Crop className="w-4 h-4 shrink-0 text-[#A1A1AA]" />
                <span>EDITAR FOTO</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bloco 2: Composites, Polaroids & Book */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-4 border-b border-[#27272A]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                Composites, Polas &amp; Portfólio
              </h3>
            </div>
            <p className="text-[11px] text-[#A1A1AA] mt-1 leading-relaxed">
              Selecione múltiplas imagens para enviar à galeria do talento ao salvar.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mediaItems.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                {allSelected ? 'Desmarcar todas' : 'Selecionar todas'}
              </button>
            )}
            <span className="px-2.5 py-0.5 bg-[#09090B] text-[#F4F4F5] border border-[#27272A] rounded-full text-[11px] font-semibold tabular-nums">
              {mediaItems.length} {mediaItems.length === 1 ? 'foto' : 'fotos'}
            </span>
          </div>
        </div>

        {/* Seletor Pré-Upload de Categoria Padrão */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Classificar novas fotos automaticamente como:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {UPLOAD_DESTINATION_OPTIONS.map((opt) => {
              const isSelectedDest = defaultUploadCategory === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-filter-preset={isSelectedDest ? 'active' : 'inactive'}
                  onClick={() => setDefaultUploadCategory(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                    isSelectedDest
                      ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B] font-semibold'
                      : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 font-medium'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <input
          ref={multiInputRef}
          type="file"
          accept="image/*,.heic,.heif,image/heic,image/heif"
          multiple
          onChange={handleMultipleFilesChange}
          className="hidden"
        />

        <div
          onClick={() => multiInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isDragging) setIsDragging(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={handleDropFiles}
          className={`border border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-[#FAFAFA] bg-[#1C1C21]'
              : 'border-[#27272A] hover:border-zinc-500 bg-[#09090B]'
          }`}
        >
          <Upload className="w-6 h-6 text-[#F4F4F5] mx-auto mb-2" />
          <p className="text-xs font-semibold text-[#F4F4F5]">
            Clique ou arraste múltiplas fotos aqui ({activeDestLabel})
          </p>
          <p className="text-[11px] text-[#A1A1AA] mt-1">
            JPG, PNG ou WEBP • Novas fotos serão classificadas como{' '}
            <span className="font-medium text-[#F4F4F5]">{activeDestLabel}</span>
          </p>
        </div>

        {/* Feedback Toast de Ação em Massa */}
        {bulkToast && (
          <div className="mt-3 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#09090B] border border-[#27272A] text-xs text-[#F4F4F5]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{bulkToast}</span>
            </span>
            <button
              type="button"
              onClick={() => setBulkToast(null)}
              aria-label="Fechar notificação"
              className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Barra de Ação em Massa */}
        {selectedIds.length > 0 && (
          <div className="mt-4 p-3 rounded-xl bg-[#09090B] border border-[#27272A] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-[#F4F4F5] tabular-nums">
                {selectedIds.length}{' '}
                {selectedIds.length === 1 ? 'selecionada' : 'selecionadas'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] underline underline-offset-2 transition-colors cursor-pointer"
              >
                Limpar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#A1A1AA] mr-1">
                Alterar categoria em massa:
              </span>
              {UPLOAD_DESTINATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleBulkCategoryChange(opt.value, opt.label)}
                  className="px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-500/25 text-[11px] font-medium text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer ml-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Excluir selecionadas</span>
              </button>
            </div>
          </div>
        )}

        {mediaItems.length > 0 ? (
          <div
            className={`mt-4 grid gap-3 ${
              compact
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
            }`}
          >
            {mediaItems.map((item) => {
              const isCover = profilePhotoUrl === item.previewUrl;
              const isSelected = selectedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  data-media-selected={isSelected ? 'true' : undefined}
                  className={`group relative bg-[#09090B] border rounded-xl overflow-hidden transition-all ${
                    isSelected
                      ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                      : isCover
                      ? 'border-[#FAFAFA] ring-1 ring-[#FAFAFA]/30'
                      : 'border-[#27272A] hover:border-zinc-500'
                  }`}
                >
                  <div className="aspect-[3/4] w-full bg-[#141417] overflow-hidden relative">
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      onClick={() => toggleSelectItem(item.id)}
                      className="w-full h-full object-cover object-top cursor-pointer"
                    />

                    {/* Checkbox de Seleção Múltipla (Top-Left) */}
                    <button
                      type="button"
                      data-card-checkbox={isSelected ? 'checked' : 'unchecked'}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectItem(item.id);
                      }}
                      aria-label={
                        isSelected
                          ? `Desmarcar ${item.name}`
                          : `Selecionar ${item.name}`
                      }
                      className={`absolute top-1.5 left-1.5 z-10 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                          : 'bg-[#09090B]/75 border-white/25 text-transparent hover:border-[#FAFAFA]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                    </button>

                    <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSetProfilePhoto?.(item.previewUrl);
                        }}
                        title="Definir como Foto de Perfil"
                        className={`p-1.5 rounded-lg shadow-xs transition-colors cursor-pointer ${
                          isCover
                            ? 'bg-[#FAFAFA] text-[#09090B]'
                            : 'photo-overlay-badge bg-black/75 text-zinc-300 hover:bg-[#FAFAFA] hover:text-[#09090B]'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveMediaItem?.(item.id);
                        }}
                        title="Remover imagem"
                        className="photo-overlay-badge p-1.5 bg-black/75 hover:bg-[#EF4444] text-zinc-300 hover:text-white rounded-lg shadow-xs transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 bg-[#141417] space-y-1.5 border-t border-[#27272A]">
                    <p
                      className="text-[11px] font-medium text-[#A1A1AA] truncate"
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <select
                      value={item.category}
                      onChange={(e) =>
                        onUpdateMediaCategory?.(item.id, e.target.value)
                      }
                      className="w-full px-2 py-1 text-[11px] font-medium bg-[#09090B] border border-[#27272A] rounded-lg text-[#F4F4F5] outline-none cursor-pointer"
                    >
                      <option value="Book">Fotos / Portfólio</option>
                      <option value="Polaroid / Snap">Polas (Estúdio)</option>
                      <option value="Composite">Composite</option>
                      <option value="Perfil">Foto de Perfil</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 py-3 text-center text-xs text-[#A1A1AA] flex items-center justify-center gap-1.5">
            <ImageIcon className="w-4 h-4 text-zinc-500" />
            <span>Nenhuma foto adicionada à galeria ainda.</span>
          </div>
        )}
      </div>
    </div>
  );
}
