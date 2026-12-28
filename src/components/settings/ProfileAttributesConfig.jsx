import React, { useEffect, useState } from 'react';
import {
  Search,
  Eye,
  AlertTriangle,
  Lock,
  Check,
  GripVertical,
  RotateCcw,
} from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';

export default function ProfileAttributesConfig() {
  const { profileAttributes, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const [sections, setSections] = useState(profileAttributes);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchBySection, setSearchBySection] = useState({});
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setSections(profileAttributes);
  }, [profileAttributes]);

  const handleToggleFlag = (sectionId, fieldId, colIndex) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          fields: sec.fields.map((f) => {
            if (f.id !== fieldId) return f;
            const nextFlags = [...f.flags];
            nextFlags[colIndex] = !nextFlags[colIndex];
            return { ...f, flags: nextFlags };
          }),
        };
      })
    );
  };

  const handleToggleAllColumn = (sectionId, colIndex) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const allChecked = sec.fields.every((f) => f.flags[colIndex]);
        return {
          ...sec,
          fields: sec.fields.map((f) => {
            const nextFlags = [...f.flags];
            nextFlags[colIndex] = !allChecked;
            return { ...f, flags: nextFlags };
          }),
        };
      })
    );
  };

  const handleSaveChanges = async () => {
    await updateSection('atributos-de-perfil', sections);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2000);
  };

  const visibleSections =
    activeFilter === 'all'
      ? sections
      : sections.filter((s) => s.id === activeFilter);

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-5 relative">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Atributos de Perfil
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Configure quais atributos são visíveis e obrigatórios na plataforma e nas fichas online.
          </p>
        </div>

        <button
          type="button"
          onClick={() => resetSection('atributos-de-perfil')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </div>

      {/* Legenda das Colunas */}
      <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 text-[11px] space-y-2.5">
        <p className="font-semibold text-[#F4F4F5]">Legenda das Colunas</p>
        <div className="flex flex-wrap items-center gap-3 pb-2.5 border-b border-[#27272A]">
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 bg-teal-500/10 text-teal-400 font-semibold rounded-md border border-teal-500/30">
              Plataforma
            </span>
            <span className="text-[#A1A1AA]">Visibilidade no sistema</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 bg-[#141417] text-[#F4F4F5] font-semibold rounded-md border border-[#27272A]">
              Novo Talento
            </span>
            <span className="text-[#A1A1AA]">Ficha Online de cadastro</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 font-semibold rounded-md border border-amber-500/30">
              Atualização de Perfil
            </span>
            <span className="text-[#A1A1AA]">Ficha de atualização</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1">
            <Eye className="w-3 h-3" />
            <span>Visível</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Obrigatório</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3" />
            <span>Campo bloqueado do sistema</span>
          </span>
        </div>
      </div>

      {/* Filtros de Seções */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className={`px-2.5 py-1.5 text-[11px] rounded-lg border transition-colors cursor-pointer ${
            activeFilter === 'all'
              ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
              : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
          }`}
        >
          Todas as Seções
        </button>

        {sections.map((sec) => {
          const isActive = activeFilter === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveFilter(sec.id)}
              className={`px-2.5 py-1.5 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {sec.title}
            </button>
          );
        })}
      </div>

      {/* Grelha de Painéis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {visibleSections.map((section) => {
          const searchVal = (searchBySection[section.id] || '').toLowerCase();
          const filteredFields = section.fields.filter((f) =>
            f.name.toLowerCase().includes(searchVal)
          );

          return (
            <div
              key={section.id}
              className="bg-[#09090B] border border-[#27272A] rounded-xl overflow-hidden"
            >
              <div className="bg-[#141417] border-b border-[#27272A] text-[#F4F4F5] px-3.5 py-2.5 text-xs font-semibold">
                {section.title}
              </div>

              <div className="p-2 border-b border-[#27272A]">
                <div className="relative">
                  <Search className="w-3 h-3 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchBySection[section.id] || ''}
                    onChange={(e) =>
                      setSearchBySection((prev) => ({
                        ...prev,
                        [section.id]: e.target.value,
                      }))
                    }
                    placeholder={`Pesquisar ${section.title.toLowerCase()}...`}
                    className="w-full h-7 pl-7 pr-2 bg-[#141417] border border-[#27272A] rounded-md text-[11px] text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="text-[10px]">
                <div className="grid grid-cols-[18px_repeat(6,22px)_1fr] items-center bg-[#141417] border-b border-[#27272A] py-1.5 px-1.5 text-[9px] font-bold">
                  <div />
                  <div className="col-span-2 text-center text-teal-400 leading-tight">
                    <div>Plat.</div>
                    <div className="flex items-center justify-around mt-1">
                      <Eye className="w-2.5 h-2.5" />
                      <AlertTriangle className="w-2.5 h-2.5" />
                    </div>
                  </div>
                  <div className="col-span-2 text-center text-[#F4F4F5] leading-tight">
                    <div>Novo</div>
                    <div className="flex items-center justify-around mt-1">
                      <Eye className="w-2.5 h-2.5" />
                      <AlertTriangle className="w-2.5 h-2.5" />
                    </div>
                  </div>
                  <div className="col-span-2 text-center text-amber-400 leading-tight">
                    <div>Atual.</div>
                    <div className="flex items-center justify-around mt-1">
                      <Eye className="w-2.5 h-2.5" />
                      <AlertTriangle className="w-2.5 h-2.5" />
                    </div>
                  </div>
                  <div className="pl-2 text-[#F4F4F5] text-[10px]">Campo</div>
                </div>

                {/* Selecionar tudo */}
                <div className="grid grid-cols-[18px_repeat(6,22px)_1fr] items-center bg-[#141417]/50 border-b border-[#27272A] py-1.5 px-1.5">
                  <div />
                  {[0, 1, 2, 3, 4, 5].map((colIdx) => {
                    const allChecked =
                      section.fields.length > 0 &&
                      section.fields.every((f) => f.flags[colIdx]);
                    return (
                      <div key={colIdx} className="flex justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleAllColumn(section.id, colIdx)
                          }
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                            allChecked
                              ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                              : 'bg-[#141417] border-[#27272A]'
                          }`}
                        >
                          {allChecked && <Check className="w-2 h-2 stroke-[3]" />}
                        </button>
                      </div>
                    );
                  })}
                  <div className="pl-2 font-semibold text-[#A1A1AA]">
                    Selecionar / Desmarcar tudo
                  </div>
                </div>

                <div className="divide-y divide-[#27272A]">
                  {filteredFields.map((field) => (
                    <div
                      key={field.id}
                      className={`grid grid-cols-[18px_repeat(6,22px)_1fr] items-center py-1.5 px-1.5 ${
                        field.isGroupHeader
                          ? 'bg-[#141417]/40'
                          : 'hover:bg-[#141417]/60'
                      }`}
                    >
                      <div className="flex justify-center text-[#A1A1AA]">
                        {!field.isSubItem && (
                          <GripVertical className="w-2.5 h-2.5" />
                        )}
                      </div>

                      {field.flags.map((isChecked, colIdx) => (
                        <div key={colIdx} className="flex justify-center">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleFlag(section.id, field.id, colIdx)
                            }
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                              isChecked
                                ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                                : 'bg-[#141417] border-[#27272A]'
                            }`}
                          >
                            {isChecked && (
                              <Check className="w-2 h-2 stroke-[3]" />
                            )}
                          </button>
                        </div>
                      ))}

                      <div
                        className={`pl-2 flex items-center gap-1 text-[#F4F4F5] truncate ${
                          field.isSubItem ? 'pl-4 text-[#A1A1AA]' : ''
                        }`}
                      >
                        {field.isSubItem && (
                          <span className="text-[#A1A1AA] font-mono text-[9px]">
                            └
                          </span>
                        )}
                        <span className="truncate">{field.name}</span>
                        {field.locked && (
                          <Lock className="w-2.5 h-2.5 text-[#A1A1AA] shrink-0" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Rodapé Fixo */}
      <div className="sticky bottom-3 bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 shadow-lg flex items-center justify-end gap-3 z-20">
        {savedBanner && (
          <span className="text-xs text-emerald-400 font-medium">
            Alterações salvas com sucesso!
          </span>
        )}
        <button
          type="button"
          onClick={handleSaveChanges}
          disabled={savingSection === 'atributos-de-perfil'}
          className="px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          {savingSection === 'atributos-de-perfil'
            ? 'Salvando...'
            : 'Salvar alterações'}
        </button>
      </div>
    </div>
  );
}
