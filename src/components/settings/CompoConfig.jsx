import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { DEFAULT_SELECTED_SPEC_IDS } from '../../utils/compositeMeasurements';

const CANONICAL_COMPO_SPECS = [
  { id: 'height', label: 'Altura' },
  { id: 'bust', label: 'Busto / Tórax' },
  { id: 'waist', label: 'Cintura' },
  { id: 'hips', label: 'Quadril' },
  { id: 'weight', label: 'Peso' },
  { id: 'dress', label: 'Manequim / Terno' },
  { id: 'shoes', label: 'Sapato' },
  { id: 'eyes', label: 'Olhos' },
  { id: 'hair', label: 'Cabelo' },
  { id: 'languages', label: 'Idiomas' },
  { id: 'category', label: 'Categoria' },
];

const SPEC_LABEL_MAP = Object.fromEntries(
  CANONICAL_COMPO_SPECS.map((s) => [s.id, s.label])
);

export default function CompoConfig() {
  const { compoConfig, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const sets =
    Array.isArray(compoConfig?.sets) && compoConfig.sets.length > 0
      ? compoConfig.sets
      : [
          {
            id: 'default',
            name: 'Padrão',
            isDefault: true,
            selectedSpecIds: [...DEFAULT_SELECTED_SPEC_IDS],
          },
        ];

  const [currentSetId, setCurrentSetId] = useState(
    compoConfig?.activeSetId || sets[0]?.id || 'default'
  );
  const activeSet = sets.find((s) => s.id === currentSetId) || sets[0];

  const [pickedAvailable, setPickedAvailable] = useState(null);
  const [pickedSelected, setPickedSelected] = useState(null);
  const [isAddingSet, setIsAddingSet] = useState(false);
  const [newSetName, setNewSetName] = useState('');
  const [isRenamingSet, setIsRenamingSet] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [feedback, setFeedback] = useState(null);

  const selectedIds = useMemo(() => {
    const raw = Array.isArray(activeSet?.selectedSpecIds)
      ? activeSet.selectedSpecIds
      : DEFAULT_SELECTED_SPEC_IDS;
    return raw.filter((id) => SPEC_LABEL_MAP[id]);
  }, [activeSet]);

  const availableSpecs = useMemo(() => {
    const selSet = new Set(selectedIds);
    return CANONICAL_COMPO_SPECS.filter((s) => !selSet.has(s.id));
  }, [selectedIds]);

  const updateCurrentSetSpecs = async (nextSpecIds) => {
    const nextSets = sets.map((s) =>
      s.id === activeSet.id ? { ...s, selectedSpecIds: nextSpecIds } : s
    );
    await updateSection('compo', {
      ...compoConfig,
      activeSetId: activeSet.id,
      sets: nextSets,
    });
  };

  const handleAddSpec = async () => {
    const targetId = pickedAvailable || availableSpecs[0]?.id;
    if (!targetId) return;
    setPickedAvailable(null);
    await updateCurrentSetSpecs([...selectedIds, targetId]);
  };

  const handleRemoveSpec = async () => {
    const targetId = pickedSelected || selectedIds[selectedIds.length - 1];
    if (!targetId) return;
    setPickedSelected(null);
    await updateCurrentSetSpecs(selectedIds.filter((id) => id !== targetId));
  };

  const handleMoveSpec = async (id, direction) => {
    const idx = selectedIds.indexOf(id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= selectedIds.length) return;
    const next = [...selectedIds];
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    await updateCurrentSetSpecs(next);
  };

  const handleCreateSet = async (e) => {
    e.preventDefault();
    const trimmed = newSetName.trim();
    if (!trimmed) return;
    const newId = `set-${Date.now()}`;
    const nextSets = [
      ...sets,
      {
        id: newId,
        name: trimmed,
        isDefault: false,
        selectedSpecIds: [...DEFAULT_SELECTED_SPEC_IDS],
      },
    ];
    setCurrentSetId(newId);
    setNewSetName('');
    setIsAddingSet(false);
    await updateSection('compo', {
      activeSetId: newId,
      sets: nextSets,
    });
    setFeedback({ type: 'success', message: `Conjunto "${trimmed}" criado.` });
  };

  const handleConfirmRename = async () => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setIsRenamingSet(false);
      return;
    }
    const nextSets = sets.map((s) =>
      s.id === activeSet.id ? { ...s, name: trimmed } : s
    );
    setIsRenamingSet(false);
    await updateSection('compo', {
      ...compoConfig,
      activeSetId: activeSet.id,
      sets: nextSets,
    });
    setFeedback({ type: 'success', message: 'Conjunto renomeado.' });
  };

  const handleSetAsDefault = async () => {
    const nextSets = sets.map((s) => ({
      ...s,
      isDefault: s.id === activeSet.id,
    }));
    await updateSection('compo', {
      activeSetId: activeSet.id,
      sets: nextSets,
    });
    setFeedback({
      type: 'success',
      message: `"${activeSet.name}" definido como conjunto padrão no CompoMake.`,
    });
  };

  const handleDeleteSet = async () => {
    if (sets.length <= 1 || activeSet.isDefault) {
      setFeedback({
        type: 'error',
        message: 'Não é possível excluir o conjunto padrão ou o último conjunto.',
      });
      return;
    }
    const remaining = sets.filter((s) => s.id !== activeSet.id);
    const nextActiveId = remaining[0].id;
    setCurrentSetId(nextActiveId);
    await updateSection('compo', {
      activeSetId: nextActiveId,
      sets: remaining,
    });
    setFeedback({ type: 'success', message: 'Conjunto excluído.' });
  };

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#F4F4F5]">Compo</h2>
              {savingSection === 'compo' && (
                <span className="text-[11px] text-[#A1A1AA]">Salvando...</span>
              )}
            </div>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Defina os conjuntos de medidas padrão carregados ao criar novos Composites no CompoMake.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => resetSection('compo')}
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

      {/* Seletor de Conjunto de Medidas */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#A1A1AA]">
              Conjunto selecionado:
            </span>

            {isRenamingSet ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmRename();
                    if (e.key === 'Escape') setIsRenamingSet(false);
                  }}
                  autoFocus
                  className="h-8 px-2.5 bg-[#141417] border border-[#27272A] rounded-lg text-xs text-[#F4F4F5]"
                />
                <button
                  type="button"
                  onClick={handleConfirmRename}
                  className="p-1.5 bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsRenamingSet(false)}
                  className="p-1.5 bg-[#141417] border border-[#27272A] text-[#A1A1AA] rounded-md cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <select
                value={activeSet.id}
                onChange={(e) => setCurrentSetId(e.target.value)}
                className="h-8 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5]"
              >
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.isDefault ? ' (Padrão)' : ''}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                setIsRenamingSet(true);
                setRenameValue(activeSet.name);
              }}
              className="p-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              title="Renomear conjunto"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleSetAsDefault}
              disabled={activeSet.isDefault}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Star className="w-3 h-3" />
              <span>Definir padrão</span>
            </button>

            {!activeSet.isDefault && sets.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteSet}
                className="p-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                title="Excluir conjunto"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsAddingSet((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 h-8 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo conjunto</span>
          </button>
        </div>

        {isAddingSet && (
          <form onSubmit={handleCreateSet} className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={newSetName}
              onChange={(e) => setNewSetName(e.target.value)}
              placeholder="Nome do novo conjunto (ex: Editorial, Kids...)"
              className="flex-1 max-w-xs h-8 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5]"
            />
            <button
              type="submit"
              className="px-3 h-8 bg-[#FAFAFA] text-[#09090B] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Criar
            </button>
          </form>
        )}
      </div>

      {/* Duas Listas + Controles */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
        {/* Disponíveis */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-[#F4F4F5]">
            Medidas disponíveis ({availableSpecs.length})
          </h4>
          <div className="h-60 bg-[#09090B] border border-[#27272A] rounded-xl p-2 overflow-y-auto space-y-1">
            {availableSpecs.length === 0 ? (
              <p className="text-[11px] text-[#A1A1AA] text-center py-8">
                Todas as medidas já foram selecionadas.
              </p>
            ) : (
              availableSpecs.map((spec) => {
                const isPicked = pickedAvailable === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setPickedAvailable(spec.id)}
                    onDoubleClick={() =>
                      updateCurrentSetSpecs([...selectedIds, spec.id])
                    }
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isPicked
                        ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                        : 'text-[#F4F4F5] hover:bg-[#141417]'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Botões Centrais */}
        <div className="flex md:flex-col items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleAddSpec}
            disabled={availableSpecs.length === 0}
            className="px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Adicionar &rarr;
          </button>

          <button
            type="button"
            onClick={handleRemoveSpec}
            disabled={selectedIds.length === 0}
            className="px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F4F4F5] text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            &larr; Remover
          </button>

          <button
            type="button"
            onClick={() => updateCurrentSetSpecs([...DEFAULT_SELECTED_SPEC_IDS])}
            className="px-3.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] text-[11px] font-medium cursor-pointer"
          >
            Padrão
          </button>
        </div>

        {/* Selecionadas */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-[#F4F4F5]">
            Medidas selecionadas ({selectedIds.length})
          </h4>
          <div className="h-60 bg-[#09090B] border border-[#27272A] rounded-xl p-2 overflow-y-auto space-y-1">
            {selectedIds.map((specId, idx) => {
              const isPicked = pickedSelected === specId;
              return (
                <div
                  key={specId}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    isPicked
                      ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                      : 'text-[#F4F4F5] hover:bg-[#141417]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setPickedSelected(specId)}
                    onDoubleClick={() =>
                      updateCurrentSetSpecs(
                        selectedIds.filter((id) => id !== specId)
                      )
                    }
                    className="flex-1 text-left cursor-pointer"
                  >
                    {SPEC_LABEL_MAP[specId] || specId}
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveSpec(specId, 'up')}
                      disabled={idx === 0}
                      className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSpec(specId, 'down')}
                      disabled={idx === selectedIds.length - 1}
                      className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
