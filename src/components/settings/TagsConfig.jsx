import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { slugifySettingValue } from '../../services/talentSettingsService';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

const TAG_COLORS = [
  '#27272A',
  '#3f3f46',
  '#3ab565',
  '#f8b400',
  '#f06711',
  '#e02424',
  '#9333ea',
  '#ec4899',
  '#2563eb',
];

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function TagsConfig({ talents = [] }) {
  const { tagItems, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const [tagName, setTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState('#27272A');
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingColor, setEditingColor] = useState('#27272A');
  const [pendingDeleteTag, setPendingDeleteTag] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const handleSaveTag = async (e) => {
    e.preventDefault();
    const trimmed = tagName.trim();
    if (!trimmed) return;

    const dup = tagItems.some(
      (t) => normalizeKey(t.label) === normalizeKey(trimmed)
    );
    if (dup) {
      setFeedback({ type: 'error', message: `"${trimmed}" já existe.` });
      return;
    }

    const baseSlug = slugifySettingValue(trimmed);
    const existingIds = new Set(tagItems.map((t) => String(t.id || t.value)));
    const uniqueValue = existingIds.has(baseSlug)
      ? `${baseSlug}_${Date.now()}`
      : baseSlug;

    const next = [
      ...tagItems,
      {
        id: uniqueValue,
        value: uniqueValue,
        label: trimmed,
        color: selectedColor,
        isDefault: false,
      },
    ];
    await updateSection('etiquetas', next);
    setTagName('');
    setFeedback({ type: 'success', message: `Etiqueta "${trimmed}" criada.` });
  };

  const handleStartEdit = (tag) => {
    setEditingId(tag.id);
    setEditingName(tag.label);
    setEditingColor(tag.color || '#27272A');
    setPendingDeleteTag(null);
  };

  const handleConfirmEdit = async (id) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }

    const dup = tagItems.some(
      (t) => t.id !== id && normalizeKey(t.label) === normalizeKey(trimmed)
    );
    if (dup) {
      setFeedback({ type: 'error', message: `"${trimmed}" já existe.` });
      return;
    }

    const next = tagItems.map((t) =>
      t.id === id ? { ...t, label: trimmed, color: editingColor } : t
    );
    setEditingId(null);
    await updateSection('etiquetas', next);
    setFeedback({ type: 'success', message: 'Etiqueta atualizada.' });
  };

  const handleToggleDefault = async (id) => {
    const next = tagItems.map((t) =>
      t.id === id ? { ...t, isDefault: !t.isDefault } : t
    );
    await updateSection('etiquetas', next);
  };

  const pendingDeleteUsage = useMemo(() => {
    if (!pendingDeleteTag) return { count: 0, sampleNames: [] };
    return countSettingItemUsage('etiquetas', pendingDeleteTag, talents);
  }, [pendingDeleteTag, talents]);

  const handleConfirmDelete = async () => {
    if (!pendingDeleteTag) return;
    const next = tagItems.filter((t) => t.id !== pendingDeleteTag.id);
    setPendingDeleteTag(null);
    await updateSection('etiquetas', next);
    setFeedback({ type: 'success', message: 'Etiqueta excluída.' });
  };

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">Etiquetas</h2>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
              {tagItems.length} {tagItems.length === 1 ? 'item' : 'itens'}
            </span>
            {savingSection === 'etiquetas' && (
              <span className="text-[11px] text-[#A1A1AA]">Salvando...</span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA]">
            Organize talentos com etiquetas coloridas para busca rápida e filtragem.
          </p>
        </div>

        <button
          type="button"
          onClick={() => resetSection('etiquetas')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Formulário de Criação */}
      <form
        onSubmit={handleSaveTag}
        className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-[#27272A]"
      >
        <div className="flex-1 min-w-[200px] max-w-xs">
          <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
            Nome da etiqueta
          </label>
          <input
            type="text"
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            placeholder="Ex: Editorial, Comercial..."
            className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
          />
        </div>

        <div className="relative">
          <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
            Cor
          </label>
          <button
            type="button"
            onClick={() => setIsColorPickerOpen((prev) => !prev)}
            style={{ backgroundColor: selectedColor }}
            className="theme-dark-preserve h-9 px-2.5 rounded-lg border border-[#27272A] text-white flex items-center gap-1.5 cursor-pointer"
            title="Selecionar cor da etiqueta"
          >
            <span className="text-[11px] font-medium">Cor</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {isColorPickerOpen && (
            <div className="theme-dark-preserve absolute left-0 top-full mt-1.5 p-2 bg-[#141417] border border-[#27272A] rounded-lg shadow-xl z-30 flex items-center gap-1.5">
              {TAG_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setSelectedColor(color);
                    setIsColorPickerOpen(false);
                  }}
                  style={{ backgroundColor: color }}
                  className="w-5 h-5 rounded-md border border-white/20 hover:scale-110 transition-transform cursor-pointer"
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Salvar etiqueta</span>
        </button>
      </form>

      {/* Confirmação de Exclusão Segura */}
      {pendingDeleteTag && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#F4F4F5] space-y-1">
              <p className="font-medium">
                Confirmar exclusão da etiqueta "{pendingDeleteTag.label}"?
              </p>
              {pendingDeleteUsage.count > 0 ? (
                <p className="text-[11px] text-amber-300">
                  {pendingDeleteUsage.count} talento(s) utilizam esta etiqueta (
                  {pendingDeleteUsage.sampleNames.join(', ')}). Os valores existentes
                  permanecerão salvos nos perfis.
                </p>
              ) : (
                <p className="text-[11px] text-[#A1A1AA]">
                  Nenhum talento ativo está utilizando esta etiqueta.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDeleteTag(null)}
              className="px-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
            >
              Confirmar exclusão
            </button>
          </div>
        </div>
      )}

      {/* Lista de Etiquetas */}
      {tagItems.length === 0 ? (
        <div className="py-10 px-4 text-center border border-dashed border-[#27272A] rounded-xl bg-[#09090B]">
          <p className="text-xs text-[#A1A1AA]">
            Nenhuma etiqueta cadastrada ainda.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#27272A] border border-[#27272A] rounded-xl overflow-hidden bg-[#09090B]">
          {tagItems.map((tag) => {
            const usage = countSettingItemUsage('etiquetas', tag, talents);
            const isEditing = editingId === tag.id;

            return (
              <div
                key={tag.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-[#141417]/60 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleConfirmEdit(tag.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="h-7 px-2.5 bg-[#141417] border border-[#27272A] rounded-md text-xs text-[#F4F4F5] focus:outline-none"
                      />
                      <div className="flex items-center gap-1">
                        {TAG_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEditingColor(c)}
                            style={{ backgroundColor: c }}
                            className={`w-4 h-4 rounded-sm cursor-pointer ${
                              editingColor === c ? 'ring-2 ring-white' : ''
                            }`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirmEdit(tag.id)}
                        className="p-1.5 bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 bg-[#141417] border border-[#27272A] text-[#A1A1AA] rounded-md cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span
                        style={{ backgroundColor: tag.color || '#27272A' }}
                        className="theme-dark-preserve inline-flex items-center px-2.5 py-0.5 rounded-full text-white text-[11px] font-medium"
                      >
                        {tag.label}
                      </span>
                      {tag.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#F4F4F5]">
                          <Star className="w-2.5 h-2.5" />
                          Padrão
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {usage.count > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                      {usage.count} {usage.count === 1 ? 'talento' : 'talentos'}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleDefault(tag.id)}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      tag.isDefault
                        ? 'text-[#F4F4F5] bg-[#141417]'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]'
                    }`}
                    title="Alternar padrão"
                  >
                    <Star className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartEdit(tag)}
                    className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417] transition-colors cursor-pointer"
                    title="Editar"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingDeleteTag(tag)}
                    className="p-1.5 rounded-md text-[#A1A1AA] hover:text-rose-400 hover:bg-[#141417] transition-colors cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
