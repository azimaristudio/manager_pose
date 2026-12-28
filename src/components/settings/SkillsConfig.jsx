import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { slugifySettingValue } from '../../services/talentSettingsService';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

const GROUP_META = [
  { key: 'sport', label: 'Esporte' },
  { key: 'drive_pilot', label: 'Dirige/Pilota' },
  { key: 'music', label: 'Música' },
  { key: 'other_skills', label: 'Outras Habilidades' },
];

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function SkillsConfig({ talents = [] }) {
  const { skillGroupsRaw, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const [newSkillText, setNewSkillText] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('sport');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTarget, setEditingTarget] = useState(null); // { groupKey, id, value }
  const [pendingDelete, setPendingDelete] = useState(null); // { groupKey, item }
  const [feedback, setFeedback] = useState(null);

  const normalizedGroups = useMemo(() => {
    const out = {};
    GROUP_META.forEach(({ key }) => {
      const list = Array.isArray(skillGroupsRaw?.[key])
        ? skillGroupsRaw[key]
        : [];
      out[key] = list.map((entry, idx) =>
        typeof entry === 'string'
          ? { id: `${key}-${idx}`, value: entry, label: entry, isDefault: false }
          : {
              id: entry.id || `${key}-${idx}`,
              value: entry.value || entry.label,
              label: entry.label || entry.value,
              isDefault: Boolean(entry.isDefault),
            }
      );
    });
    return out;
  }, [skillGroupsRaw]);

  const handleAddSkill = async (e) => {
    e.preventDefault();
    const trimmed = newSkillText.trim();
    if (!trimmed) return;

    const currentList = normalizedGroups[selectedGroup] || [];
    const dup = currentList.some(
      (s) => normalizeKey(s.label) === normalizeKey(trimmed)
    );
    if (dup) {
      setFeedback({ type: 'error', message: `"${trimmed}" já existe neste grupo.` });
      return;
    }

    const nextGroups = {
      ...normalizedGroups,
      [selectedGroup]: [
        {
          id: `${selectedGroup}-${slugifySettingValue(trimmed)}-${Date.now()}`,
          value: trimmed,
          label: trimmed,
          isDefault: false,
        },
        ...currentList,
      ],
    };
    await updateSection('habilidades', nextGroups);
    setNewSkillText('');
    setFeedback({ type: 'success', message: `Habilidade "${trimmed}" adicionada.` });
  };

  const handleConfirmEdit = async () => {
    if (!editingTarget) return;
    const trimmed = editingTarget.value.trim();
    if (!trimmed) {
      setEditingTarget(null);
      return;
    }

    const { groupKey, id } = editingTarget;
    const nextGroups = {
      ...normalizedGroups,
      [groupKey]: (normalizedGroups[groupKey] || []).map((item) =>
        item.id === id ? { ...item, value: trimmed, label: trimmed } : item
      ),
    };
    setEditingTarget(null);
    await updateSection('habilidades', nextGroups);
    setFeedback({ type: 'success', message: 'Habilidade atualizada.' });
  };

  const handleToggleDefault = async (groupKey, id) => {
    const nextGroups = {
      ...normalizedGroups,
      [groupKey]: (normalizedGroups[groupKey] || []).map((item) =>
        item.id === id ? { ...item, isDefault: !item.isDefault } : item
      ),
    };
    await updateSection('habilidades', nextGroups);
  };

  const pendingDeleteUsage = useMemo(() => {
    if (!pendingDelete?.item) return { count: 0, sampleNames: [] };
    return countSettingItemUsage('habilidades', pendingDelete.item, talents);
  }, [pendingDelete, talents]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const { groupKey, item } = pendingDelete;
    const nextGroups = {
      ...normalizedGroups,
      [groupKey]: (normalizedGroups[groupKey] || []).filter(
        (s) => s.id !== item.id
      ),
    };
    setPendingDelete(null);
    await updateSection('habilidades', nextGroups);
    setFeedback({ type: 'success', message: 'Habilidade excluída.' });
  };

  const totalCount = GROUP_META.reduce(
    (sum, g) => sum + (normalizedGroups[g.key]?.length || 0),
    0
  );

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Habilidades
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
              {totalCount} habilidades
            </span>
            {savingSection === 'habilidades' && (
              <span className="text-[11px] text-[#A1A1AA]">Salvando...</span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA]">
            Gerencie habilidades exibidas nos formulários de perfil e nos filtros de talentos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => resetSection('habilidades')}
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

      {/* Barra de Adição e Busca */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar habilidades..."
            className="w-full h-9 pl-8 pr-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
          />
        </div>

        <form
          onSubmit={handleAddSkill}
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={newSkillText}
            onChange={(e) => setNewSkillText(e.target.value)}
            placeholder="Nova habilidade..."
            className="w-48 h-9 px-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
          />

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="h-9 px-3 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/45"
          >
            {GROUP_META.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar</span>
          </button>
        </form>
      </div>

      {/* Confirmação de Exclusão Segura */}
      {pendingDelete && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#F4F4F5] space-y-1">
              <p className="font-medium">
                Confirmar exclusão de "{pendingDelete.item.label}"?
              </p>
              {pendingDeleteUsage.count > 0 ? (
                <p className="text-[11px] text-amber-300">
                  {pendingDeleteUsage.count} talento(s) possuem esta habilidade (
                  {pendingDeleteUsage.sampleNames.join(', ')}). Ela será preservada nos perfis existentes.
                </p>
              ) : (
                <p className="text-[11px] text-[#A1A1AA]">
                  Nenhum talento ativo possui esta habilidade no momento.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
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

      {/* Grid 2x2 com os 4 Grupos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GROUP_META.map(({ key: groupKey, label: groupTitle }) => {
          const q = normalizeKey(searchQuery);
          const skills = (normalizedGroups[groupKey] || []).filter(
            (s) => !q || normalizeKey(s.label).includes(q)
          );

          return (
            <div
              key={groupKey}
              className="bg-[#09090B] border border-[#27272A] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="bg-[#141417] border-b border-[#27272A] px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F4F5]">
                  {groupTitle}
                </span>
                <span className="text-[11px] text-[#A1A1AA]">
                  {skills.length}
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-[#27272A]">
                {skills.map((skill) => {
                  const isEditing =
                    editingTarget?.groupKey === groupKey &&
                    editingTarget?.id === skill.id;
                  const usage = countSettingItemUsage(
                    'habilidades',
                    skill,
                    talents
                  );

                  return (
                    <div
                      key={skill.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-[#141417]/60"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editingTarget.value}
                              onChange={(e) =>
                                setEditingTarget((prev) => ({
                                  ...prev,
                                  value: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleConfirmEdit();
                                if (e.key === 'Escape') setEditingTarget(null);
                              }}
                              autoFocus
                              className="flex-1 h-7 px-2 bg-[#141417] border border-[#27272A] rounded-md text-xs text-[#F4F4F5]"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmEdit}
                              className="p-1 bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTarget(null)}
                              className="p-1 bg-[#141417] border border-[#27272A] text-[#A1A1AA] rounded-md cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-[#F4F4F5] truncate">
                              {skill.label}
                            </span>
                            {skill.isDefault && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#F4F4F5] shrink-0">
                                <Star className="w-2.5 h-2.5" />
                                Padrão
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          {usage.count > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                              {usage.count}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleDefault(groupKey, skill.id)
                            }
                            className={`p-1 rounded-md cursor-pointer ${
                              skill.isDefault
                                ? 'text-[#F4F4F5] bg-[#141417]'
                                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                            }`}
                            title="Alternar padrão"
                          >
                            <Star className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTarget({
                                groupKey,
                                id: skill.id,
                                value: skill.label,
                              })
                            }
                            className="p-1 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({ groupKey, item: skill })
                            }
                            className="p-1 rounded-md text-[#A1A1AA] hover:text-rose-400 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
