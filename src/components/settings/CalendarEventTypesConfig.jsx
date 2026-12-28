import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CALENDAR_COLOR_PALETTE,
  DEFAULT_CALENDAR_EVENT_TYPES,
  normalizeEventTypesList,
  slugifyEventTypeKey,
} from '../../services/calendarSettingsService';
import { stripEmojis } from '../../utils/fichaValidation';

function normalizeLabelCompare(val) {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export default function CalendarEventTypesConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const [items, setItems] = useState(() =>
    normalizeEventTypesList(config || DEFAULT_CALENDAR_EVENT_TYPES)
  );
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState(CALENDAR_COLOR_PALETTE[0]);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState(CALENDAR_COLOR_PALETTE[0]);

  useEffect(() => {
    setItems(normalizeEventTypesList(config || DEFAULT_CALENDAR_EVENT_TYPES));
  }, [config]);

  const persistList = async (nextList) => {
    const normalized = normalizeEventTypesList(nextList);
    setItems(normalized);
    if (typeof onSave === 'function') {
      await onSave(normalized);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const clean = stripEmojis(newLabel).trim();
    if (!clean) {
      setErrorMsg('Informe o nome do tipo de evento.');
      return;
    }

    const exists = items.some(
      (item) => normalizeLabelCompare(item.label) === normalizeLabelCompare(clean)
    );
    if (exists) {
      setErrorMsg('Já existe um tipo de evento com este nome.');
      return;
    }

    const baseKey = slugifyEventTypeKey(clean);
    const key = items.some((i) => i.key === baseKey)
      ? `${baseKey}_${Date.now().toString().slice(-4)}`
      : baseKey;

    const nextItem = {
      id: key,
      key,
      label: clean,
      color: newColor || CALENDAR_COLOR_PALETTE[0],
      dotColor: '',
      modalKey: null,
      active: true,
      isSystem: false,
      order: items.length,
    };

    setNewLabel('');
    await persistList([...items, nextItem]);
  };

  const handleToggleActive = async (targetId) => {
    const next = items.map((item) =>
      item.id === targetId ? { ...item, active: item.active === false } : item
    );
    await persistList(next);
  };

  const handleMove = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    await persistList(next.map((item, idx) => ({ ...item, order: idx })));
  };

  const handleStartEdit = (item) => {
    setErrorMsg('');
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditColor(item.color || CALENDAR_COLOR_PALETTE[0]);
  };

  const handleConfirmEdit = async (targetId) => {
    setErrorMsg('');
    const clean = stripEmojis(editLabel).trim();
    if (!clean) {
      setErrorMsg('O nome do tipo de evento não pode ficar vazio.');
      return;
    }
    const duplicate = items.some(
      (item) =>
        item.id !== targetId &&
        normalizeLabelCompare(item.label) === normalizeLabelCompare(clean)
    );
    if (duplicate) {
      setErrorMsg('Já existe outro tipo de evento com este nome.');
      return;
    }

    const next = items.map((item) =>
      item.id === targetId
        ? {
            ...item,
            label: clean,
            color: editColor || item.color || CALENDAR_COLOR_PALETTE[0],
          }
        : item
    );
    setEditingId(null);
    await persistList(next);
  };

  const handleDelete = async (targetId) => {
    const target = items.find((i) => i.id === targetId);
    if (!target || target.isSystem) return;
    const next = items
      .filter((i) => i.id !== targetId)
      .map((item, idx) => ({ ...item, order: idx }));
    await persistList(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Tag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Tipos de Evento
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Crie, edite, reordene e gerencie as cores dos tipos exibidos no Calendário. Eventos antigos continuam legíveis caso um tipo seja removido ou desativado.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onReset?.()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </div>

      {/* Formulário para novo tipo */}
      <form
        onSubmit={handleAdd}
        className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(stripEmojis(e.target.value))}
            placeholder="Nome do novo tipo de evento (ex: Prova de Vídeo)"
            className="flex-1 h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#A1A1AA]">Cor:</span>
          {CALENDAR_COLOR_PALETTE.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setNewColor(hex)}
              title={hex}
              aria-label={`Selecionar cor ${hex}`}
              className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                newColor === hex
                  ? 'border-[#FAFAFA] scale-110 ring-2 ring-[#FAFAFA]/40'
                  : 'border-[#27272A] hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <label className="inline-flex items-center gap-1.5 ml-1 text-[11px] text-[#A1A1AA] cursor-pointer">
            <span>Personalizada:</span>
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="w-6 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
            />
          </label>
        </div>

        {errorMsg && (
          <p className="text-xs text-red-400 font-medium">{errorMsg}</p>
        )}
      </form>

      {/* Lista de tipos configurados */}
      <div className="space-y-2">
        {items.map((item, idx) => {
          const isEditing = editingId === item.id;
          const isActive = item.active !== false;

          return (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-[#09090B] border border-[#27272A] flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/10"
                    style={{ backgroundColor: item.color || '#a1a1aa' }}
                  />
                  {isEditing ? (
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(stripEmojis(e.target.value))}
                      className="h-8 px-2.5 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none"
                    />
                  ) : (
                    <span
                      className={`text-xs font-medium truncate ${
                        isActive
                          ? 'text-[#F4F4F5]'
                          : 'text-[#71717A] line-through'
                      }`}
                    >
                      {item.label}
                    </span>
                  )}

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                      isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-zinc-500/10 text-[#A1A1AA] border-[#27272A]'
                    }`}
                  >
                    {isActive ? 'Ativo' : 'Inativo'}
                  </span>

                  {item.isSystem && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#141417] text-[#A1A1AA] border border-[#27272A]">
                      Sistema
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item.id)}
                    disabled={saving}
                    className="px-2.5 py-1 rounded-lg border border-[#27272A] bg-[#141417] hover:bg-[#27272A]/60 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    {isActive ? 'Desativar' : 'Ativar'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0 || saving}
                    title="Mover para cima"
                    aria-label={`Mover ${item.label} para cima`}
                    className="p-1.5 rounded-lg border border-[#27272A] bg-[#141417] text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === items.length - 1 || saving}
                    title="Mover para baixo"
                    aria-label={`Mover ${item.label} para baixo`}
                    className="p-1.5 rounded-lg border border-[#27272A] bg-[#141417] text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConfirmEdit(item.id)}
                        disabled={saving}
                        title="Salvar edição"
                        aria-label="Salvar edição"
                        className="p-1.5 rounded-lg bg-[#FAFAFA] text-[#09090B] hover:bg-zinc-200 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        title="Cancelar edição"
                        aria-label="Cancelar edição"
                        className="p-1.5 rounded-lg border border-[#27272A] bg-[#141417] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      disabled={saving}
                      title="Editar nome e cor"
                      aria-label={`Editar ${item.label}`}
                      className="p-1.5 rounded-lg border border-[#27272A] bg-[#141417] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {!item.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={saving}
                      title="Excluir tipo de evento"
                      aria-label={`Excluir ${item.label}`}
                      className="p-1.5 rounded-lg border border-[#27272A] bg-[#141417] text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#27272A]">
                  <span className="text-[11px] text-[#A1A1AA]">Cor:</span>
                  {CALENDAR_COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditColor(hex)}
                      aria-label={`Selecionar cor ${hex}`}
                      className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                        editColor === hex
                          ? 'border-[#FAFAFA] scale-110 ring-2 ring-[#FAFAFA]/40'
                          : 'border-[#27272A] hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="w-6 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {savedFeedback && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
          <Check className="w-3.5 h-3.5" />
          <span>Alterações salvas no Calendário!</span>
        </div>
      )}
    </div>
  );
}
