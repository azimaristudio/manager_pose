import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  X,
  Trophy,
  Compass,
  Music,
  Star,
  Search,
  Briefcase,
  Award,
  Layers,
} from 'lucide-react';
import { SKILLS_BY_GROUP } from '../../data/talentFormOptions';
import { stripEmojis } from '../../utils/fichaValidation';
import { useTalentSettings } from '../../context/TalentSettingsContext';

const SKILL_GROUPS_META = [
  {
    key: 'sport',
    title: 'Esporte',
    placeholder: 'Buscar esporte...',
    icon: Trophy,
  },
  {
    key: 'drive_pilot',
    title: 'Dirige/Pilota',
    placeholder: 'Buscar veículo...',
    icon: Compass,
  },
  {
    key: 'music',
    title: 'Música',
    placeholder: 'Buscar instrumento...',
    icon: Music,
  },
  {
    key: 'other_skills',
    title: 'Outras Habilidades',
    placeholder: 'Buscar habilidade...',
    icon: Star,
  },
];

export default function SkillsAndCareerForm({
  mode = 'skills',
  formData,
  onNestedChange,
}) {
  const { skills, career } = formData;
  const { skillsByGroup } = useTalentSettings();
  const activeSkillsByGroup = skillsByGroup || SKILLS_BY_GROUP;
  const [groupQueries, setGroupQueries] = useState({
    sport: '',
    drive_pilot: '',
    music: '',
    other_skills: '',
  });
  const [openDropdownGroup, setOpenDropdownGroup] = useState(null);
  const dropdownContainerRef = useRef(null);

  useEffect(() => {
    if (!openDropdownGroup) return undefined;
    const handleOutside = (event) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target)
      ) {
        setOpenDropdownGroup(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenDropdownGroup(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdownGroup]);

  const toggleSkill = (groupKey, skillName) => {
    const currentGroup = skills[groupKey] || [];
    const exists = currentGroup.includes(skillName);
    const updated = exists
      ? currentGroup.filter((s) => s !== skillName)
      : [...currentGroup, skillName];
    onNestedChange('skills', groupKey, updated);
  };

  const toggleAllInGroup = (groupKey) => {
    const allOptions = activeSkillsByGroup[groupKey] || [];
    const currentGroup = skills[groupKey] || [];
    if (currentGroup.length === allOptions.length) {
      onNestedChange('skills', groupKey, []);
    } else {
      onNestedChange('skills', groupKey, [...allOptions]);
    }
  };

  const { totalSelected, totalSkills } = useMemo(() => {
    let selected = 0;
    let total = 0;
    SKILL_GROUPS_META.forEach((g) => {
      selected += (skills[g.key] || []).length;
      total += (activeSkillsByGroup[g.key] || []).length;
    });
    return { totalSelected: selected, totalSkills: total };
  }, [skills, activeSkillsByGroup]);

  if (mode === 'career') {
    return (
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#27272A]">
          <div className="w-9 h-9 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Briefcase className="w-4 h-4" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
            Carreira
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 lg:border-r lg:border-[#27272A] lg:pr-6 space-y-2.5">
            <Award className="w-6 h-6 text-[#A1A1AA]" />
            <h4 className="text-sm font-semibold text-[#F4F4F5]">
              Trajetória e experiências
            </h4>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Registre aqui os principais trabalhos, campanhas, desfiles,
              participações em TV/Cinema, prêmios ou links de portfólio que
              marquem a carreira do talento.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#A1A1AA]">
                Outras Informações Sobre a Carreira
              </label>
              <textarea
                rows={6}
                value={career.careerNotes}
                onChange={(e) =>
                  onNestedChange('career', 'careerNotes', e.target.value)
                }
                placeholder="Descreva trabalhos anteriores, campanhas publicitárias, desfiles, participações em TV/Cinema, prêmios ou links de portfólio..."
                className="w-full px-3.5 py-2.5 text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-xl focus:border-[#FAFAFA]/45 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#A1A1AA]">
                  Agência Mãe (Mother Agency)
                </label>
                <input
                  type="text"
                  value={career.motherAgency}
                  onChange={(e) =>
                    onNestedChange('career', 'motherAgency', e.target.value)
                  }
                  placeholder="ÉVORA MODELS"
                  className="w-full px-3.5 py-2 text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#A1A1AA]">
                  Ano de Início na Carreira
                </label>
                <input
                  type="number"
                  value={career.startYear}
                  onChange={(e) =>
                    onNestedChange('career', 'startYear', e.target.value)
                  }
                  placeholder="Ex: 2021"
                  className="w-full px-3.5 py-2 text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <Trophy className="w-5 h-5 text-[#A1A1AA] mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-semibold text-[#F4F4F5]">
              Habilidades
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Selecione as habilidades e competências do talento, organizadas por
              categoria.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#09090B] border border-[#27272A] text-xs self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 text-[#F4F4F5] font-semibold tabular-nums">
            <Layers className="w-3.5 h-3.5 text-[#A1A1AA]" />
            {totalSelected}{' '}
            {totalSelected === 1 ? 'selecionada' : 'selecionadas'}
          </span>
          <span className="text-[#27272A]">|</span>
          <span className="text-[#A1A1AA] tabular-nums">
            Total: {totalSkills} habilidades
          </span>
        </div>
      </div>

      <div
        ref={dropdownContainerRef}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {SKILL_GROUPS_META.map((group) => {
          const GroupIcon = group.icon;
          const baseOptions = activeSkillsByGroup[group.key] || [];
          const selectedList = skills[group.key] || [];
          const extraLegacy = selectedList.filter(
            (s) => !baseOptions.includes(s)
          );
          const allOptions = [...baseOptions, ...extraLegacy];
          const allSelected =
            allOptions.length > 0 && selectedList.length === allOptions.length;
          const q = (groupQueries[group.key] || '').trim().toLowerCase();
          const visibleOptions = q
            ? allOptions.filter((item) => item.toLowerCase().includes(q))
            : allOptions;

          return (
            <div
              key={group.key}
              className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <GroupIcon className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                  <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                    {group.title}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-semibold text-[#F4F4F5] tabular-nums shrink-0">
                  {selectedList.length}/{allOptions.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={openDropdownGroup === group.key}
                    onClick={() =>
                      setOpenDropdownGroup((prev) =>
                        prev === group.key ? null : group.key
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-[#141417] border border-[#27272A] rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] focus:border-[#FAFAFA]/45 outline-none cursor-pointer flex items-center justify-between gap-1.5"
                  >
                    <span className="truncate">
                      Selecione ({selectedList.length}/{allOptions.length})
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                        openDropdownGroup === group.key ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdownGroup === group.key && (
                    <div
                      role="listbox"
                      aria-multiselectable="true"
                      className="absolute left-0 right-0 mt-1 bg-[#141417] border border-[#27272A] rounded-lg shadow-xl max-h-56 overflow-y-auto z-30 py-1"
                    >
                      {allOptions.map((skill) => {
                        const isSelected = selectedList.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => toggleSkill(group.key, skill)}
                            className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#27272A]/70 text-[#F4F4F5] font-medium'
                                : 'text-[#A1A1AA] hover:bg-[#27272A]/40 hover:text-[#F4F4F5]'
                            }`}
                          >
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="w-3.5 h-3.5 shrink-0"
                              />
                            )}
                            <span className="truncate">{skill}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleAllInGroup(group.key)}
                  title="Selecionar ou limpar todos do grupo"
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                    allSelected
                      ? 'bg-[#27272A] text-white border-[#FAFAFA]/40'
                      : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5] hover:bg-[#27272A]/60'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={groupQueries[group.key] || ''}
                  onChange={(e) =>
                    setGroupQueries((prev) => ({
                      ...prev,
                      [group.key]: stripEmojis(e.target.value),
                    }))
                  }
                  placeholder={group.placeholder}
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#141417] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                />
                {groupQueries[group.key] && (
                  <button
                    type="button"
                    onClick={() =>
                      setGroupQueries((prev) => ({ ...prev, [group.key]: '' }))
                    }
                    className="absolute right-2 text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="bg-[#141417]/60 border border-[#27272A] rounded-lg p-2.5 max-h-60 overflow-y-auto space-y-1.5">
                {visibleOptions.length === 0 ? (
                  <p className="text-[11px] text-[#A1A1AA] text-center py-4">
                    Nenhum item encontrado.
                  </p>
                ) : (
                  visibleOptions.map((skill) => {
                    const isChecked = selectedList.includes(skill);
                    return (
                      <label
                        key={skill}
                        className="flex items-center gap-2 text-xs text-zinc-300 hover:text-[#F4F4F5] cursor-pointer py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSkill(group.key, skill)}
                          className="w-3.5 h-3.5 accent-[#FAFAFA] rounded-xs cursor-pointer shrink-0"
                        />
                        <span className="truncate">{skill}</span>
                      </label>
                    );
                  })
                )}
              </div>

              {selectedList.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {selectedList.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#27272A] text-[#F4F4F5] text-[10px] font-medium rounded-md"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => toggleSkill(group.key, skill)}
                        className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
