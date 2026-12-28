import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Globe,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function AccentsConfig({ talents = [] }) {
  const { accents, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const [selectedLanguage, setSelectedLanguage] = useState('Todos os Idiomas');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newAccentName, setNewAccentName] = useState('');
  const [newAccentLang, setNewAccentLang] = useState('Português');

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingLang, setEditingLang] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const availableLanguages = useMemo(
    () => [
      'Todos os Idiomas',
      ...Array.from(new Set(accents.map((a) => a.language).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'pt-BR')
      ),
    ],
    [accents]
  );

  const filteredAccents = useMemo(() => {
    const q = normalizeKey(searchQuery);
    return accents.filter((acc) => {
      const matchesLang =
        selectedLanguage === 'Todos os Idiomas' ||
        acc.language === selectedLanguage;
      const matchesQuery =
        !q ||
        normalizeKey(acc.name).includes(q) ||
        normalizeKey(acc.language).includes(q);
      return matchesLang && matchesQuery;
    });
  }, [accents, selectedLanguage, searchQuery]);

  const handleAddAccent = async (e) => {
    e.preventDefault();
    const trimmedName = newAccentName.trim();
    const trimmedLang = newAccentLang.trim() || 'Português';
    if (!trimmedName) return;

    const dup = accents.some(
      (a) =>
        normalizeKey(a.name) === normalizeKey(trimmedName) &&
        normalizeKey(a.language) === normalizeKey(trimmedLang)
    );
    if (dup) {
      setFeedback({ type: 'error', message: `"${trimmedName}" já existe.` });
      return;
    }

    const next = [
      {
        id: `acc-${Date.now()}`,
        name: trimmedName,
        language: trimmedLang,
        isDefault: false,
      },
      ...accents,
    ];
    await updateSection('sotaques-de-idioma', next);
    setNewAccentName('');
    setIsAddOpen(false);
    setFeedback({ type: 'success', message: `Sotaque "${trimmedName}" adicionado.` });
  };

  const handleStartEdit = (acc) => {
    setEditingId(acc.id);
    setEditingName(acc.name);
    setEditingLang(acc.language);
    setPendingDelete(null);
  };

  const handleConfirmEdit = async (id) => {
    const trimmedName = editingName.trim();
    const trimmedLang = editingLang.trim() || 'Português';
    if (!trimmedName) {
      setEditingId(null);
      return;
    }

    const next = accents.map((a) =>
      a.id === id ? { ...a, name: trimmedName, language: trimmedLang } : a
    );
    setEditingId(null);
    await updateSection('sotaques-de-idioma', next);
    setFeedback({ type: 'success', message: 'Sotaque atualizado.' });
  };

  const handleToggleDefault = async (id) => {
    const next = accents.map((a) =>
      a.id === id ? { ...a, isDefault: !a.isDefault } : a
    );
    await updateSection('sotaques-de-idioma', next);
  };

  const pendingDeleteUsage = useMemo(() => {
    if (!pendingDelete) return { count: 0, sampleNames: [] };
    return countSettingItemUsage('sotaques-de-idioma', pendingDelete, talents);
  }, [pendingDelete, talents]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const next = accents.filter((a) => a.id !== pendingDelete.id);
    setPendingDelete(null);
    await updateSection('sotaques-de-idioma', next);
    setFeedback({ type: 'success', message: 'Sotaque excluído.' });
  };

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Sotaques de Idioma
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
              {accents.length} sotaques
            </span>
            {savingSection === 'sotaques-de-idioma' && (
              <span className="text-[11px] text-[#A1A1AA]">Salvando...</span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA]">
            Gerencie sotaques disponíveis por idioma no banco de talentos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => resetSection('sotaques-de-idioma')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrões</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar sotaque</span>
          </button>
        </div>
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

      {/* Formulário Inline */}
      {isAddOpen && (
        <form
          onSubmit={handleAddAccent}
          className="p-4 bg-[#09090B] border border-[#27272A] rounded-xl flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
              Nome do Sotaque
            </label>
            <input
              type="text"
              value={newAccentName}
              onChange={(e) => setNewAccentName(e.target.value)}
              placeholder="Ex: Português Mineiro"
              className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/45"
            />
          </div>
          <div className="w-44">
            <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1.5">
              Idioma
            </label>
            <input
              type="text"
              value={newAccentLang}
              onChange={(e) => setNewAccentLang(e.target.value)}
              placeholder="Ex: Português"
              className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/45"
            />
          </div>
          <button
            type="submit"
            className="px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg cursor-pointer"
          >
            Salvar
          </button>
        </form>
      )}

      {/* Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#09090B] border border-[#27272A] rounded-xl">
        <div>
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA] mb-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Idioma</span>
          </label>
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/45"
          >
            {availableLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA] mb-1.5">
            <Search className="w-3.5 h-3.5" />
            <span>Buscar Sotaque</span>
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nome ou idioma..."
            className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
          />
        </div>
      </div>

      {/* Confirmação de Exclusão Segura */}
      {pendingDelete && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#F4F4F5] space-y-1">
              <p className="font-medium">
                Confirmar exclusão de "{pendingDelete.name}"?
              </p>
              {pendingDeleteUsage.count > 0 ? (
                <p className="text-[11px] text-amber-300">
                  {pendingDeleteUsage.count} talento(s) utilizam este sotaque.
                </p>
              ) : (
                <p className="text-[11px] text-[#A1A1AA]">
                  Nenhum talento ativo está utilizando este sotaque.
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

      {/* Tabela */}
      <div className="overflow-x-auto border border-[#27272A] rounded-xl bg-[#09090B]">
        <table className="w-full min-w-[520px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#27272A] text-[#A1A1AA] bg-[#141417]">
              <th className="py-2.5 px-3.5 font-medium">Nome do Sotaque</th>
              <th className="py-2.5 px-3.5 font-medium">Idioma</th>
              <th className="py-2.5 px-3.5 font-medium text-center">Talentos</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]">
            {filteredAccents.map((acc) => {
              const usage = countSettingItemUsage('sotaques-de-idioma', acc, talents);
              const isEditing = editingId === acc.id;

              return (
                <tr key={acc.id} className="hover:bg-[#141417]/60 transition-colors">
                  <td className="py-2.5 px-3.5 text-[#F4F4F5] font-medium">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="h-7 px-2 bg-[#141417] border border-[#27272A] rounded-md text-xs text-[#F4F4F5] w-full max-w-[220px]"
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <span>{acc.name}</span>
                        {acc.isDefault && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#F4F4F5]">
                            <Star className="w-2.5 h-2.5" />
                            Padrão
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3.5 text-[#A1A1AA]">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editingLang}
                        onChange={(e) => setEditingLang(e.target.value)}
                        className="h-7 px-2 bg-[#141417] border border-[#27272A] rounded-md text-xs text-[#F4F4F5] w-32"
                      />
                    ) : (
                      acc.language
                    )}
                  </td>
                  <td className="py-2.5 px-3.5 text-center">
                    <span className="inline-block px-2 py-0.5 bg-[#141417] border border-[#27272A] text-[#A1A1AA] text-[11px] rounded-full">
                      {usage.count}
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleConfirmEdit(acc.id)}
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
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleDefault(acc.id)}
                            className={`p-1.5 rounded-md cursor-pointer ${
                              acc.isDefault
                                ? 'text-[#F4F4F5] bg-[#141417]'
                                : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]'
                            }`}
                            title="Alternar padrão"
                          >
                            <Star className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(acc)}
                            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417] cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(acc)}
                            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-rose-400 hover:bg-[#141417] cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
