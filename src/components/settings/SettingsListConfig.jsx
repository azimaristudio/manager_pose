import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Info,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { slugifySettingValue } from '../../services/talentSettingsService';

function normalizeDuplicateKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export default function SettingsListConfig({
  title = '',
  description = '',
  items: controlledItems = null,
  initialItems = [],
  onChange = null,
  onResetDefaults = null,
  getUsageInfo = null,
  saving = false,
  inputType = 'checkbox', // 'checkbox' | 'radio'
  defaultTagText = 'Padrão',
  showInfoBanner = false,
  infoText = '',
  selectionLabel = 'Seleção',
  showDefaultAction = true,
  placeholder = 'Inserir nova opção',
  saveButtonLabel = 'SALVAR',
  minItems = 0,
}) {
  const isControlled = Array.isArray(controlledItems) && typeof onChange === 'function';
  const [localItems, setLocalItems] = useState(initialItems);
  const items = isControlled ? controlledItems : localItems;

  const [selectedIds, setSelectedIds] = useState([]);
  const [newItemName, setNewItemName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success' | 'info', message }
  const [pendingDeleteIds, setPendingDeleteIds] = useState([]);

  useEffect(() => {
    if (!isControlled) {
      setLocalItems(initialItems);
    }
    setSelectedIds([]);
    setNewItemName('');
    setEditingId(null);
    setEditingValue('');
    setSearchQuery('');
    setFeedback(null);
    setPendingDeleteIds([]);
  }, [title, isControlled]);

  const showTempFeedback = (type, message) => {
    setFeedback({ type, message });
  };

  const commitItems = async (nextItems, successMsg = '') => {
    if (isControlled) {
      await onChange(nextItems);
    } else {
      setLocalItems(nextItems);
    }
    if (successMsg) {
      showTempFeedback('success', successMsg);
    }
  };

  const filteredItems = useMemo(() => {
    const q = normalizeDuplicateKey(searchQuery);
    if (!q) return items;
    return items.filter((item) => {
      const label = normalizeDuplicateKey(item.label ?? item.name);
      return label.includes(q);
    });
  }, [items, searchQuery]);

  const handleToggleSelect = (id) => {
    setPendingDeleteIds([]);
    if (inputType === 'radio') {
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    const trimmed = newItemName.trim();
    if (!trimmed) return;

    const dupKey = normalizeDuplicateKey(trimmed);
    const hasDuplicate = items.some(
      (item) => normalizeDuplicateKey(item.label ?? item.name) === dupKey
    );
    if (hasDuplicate) {
      showTempFeedback('error', `"${trimmed}" já existe nesta lista.`);
      return;
    }

    const baseSlug = slugifySettingValue(trimmed);
    const existingIds = new Set(items.map((i) => String(i.id || i.value)));
    const uniqueValue = existingIds.has(baseSlug)
      ? `${baseSlug}_${Date.now()}`
      : baseSlug;

    const newEntry = {
      id: uniqueValue,
      value: uniqueValue,
      label: trimmed,
      isDefault: false,
    };

    await commitItems([...items, newEntry], `"${trimmed}" adicionado.`);
    setNewItemName('');
  };

  const handleStartEdit = (targetId = null) => {
    const id = targetId || selectedIds[0];
    if (!id) return;
    const target = items.find((item) => item.id === id);
    if (target) {
      setEditingId(target.id);
      setEditingValue(target.label ?? target.name ?? '');
      setPendingDeleteIds([]);
    }
  };

  const handleConfirmEdit = async (id) => {
    const trimmed = editingValue.trim();
    if (!trimmed) {
      setEditingId(null);
      setEditingValue('');
      return;
    }

    const dupKey = normalizeDuplicateKey(trimmed);
    const hasDuplicate = items.some(
      (item) =>
        item.id !== id &&
        normalizeDuplicateKey(item.label ?? item.name) === dupKey
    );
    if (hasDuplicate) {
      showTempFeedback('error', `"${trimmed}" já existe nesta lista.`);
      return;
    }

    const nextItems = items.map((item) =>
      item.id === id ? { ...item, label: trimmed, name: trimmed } : item
    );
    setEditingId(null);
    setEditingValue('');
    await commitItems(nextItems, 'Item atualizado.');
  };

  const handleToggleDefault = async (targetId = null) => {
    const targetIds = targetId ? [targetId] : selectedIds;
    if (targetIds.length === 0) return;

    const nextItems = items.map((item) => {
      if (inputType === 'radio') {
        return { ...item, isDefault: item.id === targetIds[0] };
      }
      return targetIds.includes(item.id)
        ? { ...item, isDefault: !item.isDefault }
        : item;
    });

    await commitItems(nextItems, 'Padrão atualizado.');
  };

  const handleRequestDelete = (idsToCheck = selectedIds) => {
    if (!Array.isArray(idsToCheck) || idsToCheck.length === 0) return;

    const protectedItems = items.filter(
      (item) => idsToCheck.includes(item.id) && item.isSystem
    );
    if (protectedItems.length > 0) {
      showTempFeedback(
        'error',
        `Não é possível excluir álbuns/itens do sistema (${protectedItems
          .map((i) => i.label ?? i.name)
          .join(', ')}).`
      );
      return;
    }

    if (items.length - idsToCheck.length < minItems) {
      showTempFeedback(
        'error',
        `É obrigatório manter pelo menos ${minItems} item(ns) ativo(s) nesta seção.`
      );
      return;
    }

    setPendingDeleteIds(idsToCheck);
  };

  const pendingDeleteSummary = useMemo(() => {
    if (pendingDeleteIds.length === 0) return null;
    const targets = items.filter((item) => pendingDeleteIds.includes(item.id));
    let totalUsage = 0;
    const samples = new Set();

    targets.forEach((item) => {
      if (typeof getUsageInfo === 'function') {
        const info = getUsageInfo(item);
        totalUsage += info?.count || 0;
        (info?.sampleNames || []).forEach((n) => samples.add(n));
      }
    });

    return {
      targets,
      totalUsage,
      sampleNames: Array.from(samples).slice(0, 4),
    };
  }, [pendingDeleteIds, items, getUsageInfo]);

  const handleConfirmDelete = async () => {
    if (pendingDeleteIds.length === 0) return;
    const delSet = new Set(pendingDeleteIds);
    const nextItems = items.filter((item) => !delSet.has(item.id));
    setSelectedIds((prev) => prev.filter((id) => !delSet.has(id)));
    setPendingDeleteIds([]);
    await commitItems(nextItems, 'Item(ns) excluído(s).');
  };

  const handleReset = async () => {
    if (typeof onResetDefaults !== 'function') return;
    setPendingDeleteIds([]);
    setSelectedIds([]);
    await onResetDefaults();
    showTempFeedback('info', 'Padrões restaurados.');
  };

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5">
      {/* Cabeçalho da Seção */}
      {(title || description || onResetDefaults) && (
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              {title && (
                <h2 className="text-base font-semibold text-[#F4F4F5]">
                  {title}
                </h2>
              )}
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
                {items.length} {items.length === 1 ? 'item' : 'itens'}
              </span>
              {saving && (
                <span className="text-[11px] text-[#A1A1AA]">Salvando...</span>
              )}
            </div>
            {description && (
              <p className="text-xs text-[#A1A1AA]">{description}</p>
            )}
          </div>

          {typeof onResetDefaults === 'function' && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar padrões</span>
            </button>
          )}
        </div>
      )}

      {/* Banner de Informação Opcional */}
      {showInfoBanner && infoText && (
        <div className="p-3.5 rounded-lg bg-[#09090B] border border-[#27272A] flex items-start gap-3">
          <Info className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{infoText}</p>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              : feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
              : 'bg-[#09090B] border-[#27272A] text-[#F4F4F5]'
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

      {/* Busca quando a lista for extensa */}
      {items.length > 8 && (
        <div className="relative max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar opções..."
            className="w-full h-9 pl-8 pr-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
          />
        </div>
      )}

      {/* Lista de Itens */}
      {filteredItems.length > 0 ? (
        <div className="divide-y divide-[#27272A] border border-[#27272A] rounded-xl overflow-hidden bg-[#09090B]">
          {filteredItems.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            const isEditing = editingId === item.id;
            const displayLabel = item.label ?? item.name ?? '';
            const usage =
              typeof getUsageInfo === 'function' ? getUsageInfo(item) : null;

            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                  isChecked ? 'bg-[#141417]' : 'hover:bg-[#141417]/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <input
                    type={inputType === 'radio' ? 'radio' : 'checkbox'}
                    name="settings-list-selection"
                    checked={isChecked}
                    onChange={() => handleToggleSelect(item.id)}
                    className="w-3.5 h-3.5 accent-[#FAFAFA] cursor-pointer shrink-0"
                  />

                  {isEditing ? (
                    <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                      <input
                        type="text"
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleConfirmEdit(item.id);
                          if (e.key === 'Escape') {
                            setEditingId(null);
                            setEditingValue('');
                          }
                        }}
                        autoFocus
                        className="flex-1 h-7 px-2.5 bg-[#141417] border border-[#27272A] rounded-md text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/45"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmEdit(item.id)}
                        className="p-1.5 bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
                        title="Confirmar"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditingValue('');
                        }}
                        className="p-1.5 bg-[#141417] border border-[#27272A] text-[#A1A1AA] rounded-md cursor-pointer"
                        title="Cancelar"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleSelect(item.id)}
                      className="text-left text-[#F4F4F5] font-medium truncate cursor-pointer"
                    >
                      {displayLabel}
                    </button>
                  )}

                  {item.isDefault && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#F4F4F5] shrink-0">
                      <Star className="w-2.5 h-2.5" />
                      {defaultTagText}
                    </span>
                  )}

                  {item.isSystem && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA] shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      Sistema
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {usage && usage.count > 0 && (
                    <span
                      title={`Em uso por: ${usage.sampleNames.join(', ')}`}
                      className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA]"
                    >
                      {usage.count} {usage.count === 1 ? 'talento' : 'talentos'}
                    </span>
                  )}

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item.id)}
                      className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417] transition-colors cursor-pointer"
                      title="Editar"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}

                  {!item.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleRequestDelete([item.id])}
                      className="p-1.5 rounded-md text-[#A1A1AA] hover:text-rose-400 hover:bg-[#141417] transition-colors cursor-pointer"
                      title="Excluir"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-8 px-4 text-center border border-dashed border-[#27272A] rounded-xl bg-[#09090B]">
          <p className="text-xs text-[#A1A1AA]">
            {items.length === 0
              ? 'Nenhum item cadastrado ainda.'
              : 'Nenhum item encontrado para a busca informada.'}
          </p>
        </div>
      )}

      {/* Confirmação de Exclusão Segura */}
      {pendingDeleteSummary && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#F4F4F5] space-y-1">
              <p className="font-medium">
                Confirmar exclusão de{' '}
                {pendingDeleteSummary.targets
                  .map((t) => `"${t.label ?? t.name}"`)
                  .join(', ')}
                ?
              </p>
              {pendingDeleteSummary.totalUsage > 0 ? (
                <p className="text-[11px] text-amber-300">
                  Atenção: {pendingDeleteSummary.totalUsage} talento(s) utilizam{' '}
                  {pendingDeleteSummary.targets.length === 1
                    ? 'esta opção'
                    : 'estas opções'}
                  {pendingDeleteSummary.sampleNames.length > 0
                    ? ` (${pendingDeleteSummary.sampleNames.join(', ')})`
                    : ''}
                  . Os valores existentes serão preservados como legado nos perfis.
                </p>
              ) : (
                <p className="text-[11px] text-[#A1A1AA]">
                  Nenhum talento ativo está utilizando esta opção no momento.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDeleteIds([])}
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

      {/* Barra de Ações em Lote */}
      <div className="border-t border-b border-[#27272A] py-2.5 flex flex-wrap items-center gap-3">
        <span className="text-[11px] text-[#A1A1AA] font-medium">
          {selectionLabel}: {selectedIds.length}
        </span>

        <button
          type="button"
          onClick={() => handleStartEdit()}
          disabled={selectedIds.length !== 1}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <Pencil className="w-3 h-3" />
          <span>Editar</span>
        </button>

        {showDefaultAction && (
          <button
            type="button"
            onClick={() => handleToggleDefault()}
            disabled={selectedIds.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Star className="w-3 h-3" />
            <span>Padrão</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleRequestDelete(selectedIds)}
          disabled={selectedIds.length === 0}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-rose-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3 h-3" />
          <span>Excluir</span>
        </button>
      </div>

      {/* Formulário de Inserção */}
      <form
        onSubmit={handleAddItem}
        className="flex flex-wrap items-center gap-2.5"
      >
        <input
          type="text"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-[220px] max-w-sm h-9 px-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{saveButtonLabel}</span>
        </button>
      </form>
    </div>
  );
}
