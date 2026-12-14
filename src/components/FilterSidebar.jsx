import React, { useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Search,
  ChevronDown,
  ChevronRight,
  X,
  Building2,
  CircleDot,
  Tag,
  Bookmark,
  User,
  Users,
  Calendar,
  Ruler,
  Globe,
  Palette,
  Eye,
  Sparkles,
  Waves,
  Shirt,
  Footprints,
  Image,
  Star,
  Languages,
  MapPin,
  BadgeCheck,
  FileText,
  Filter,
} from 'lucide-react';
import { stripEmojis } from '../utils/fichaValidation';
import { INITIAL_NORMALIZED_FILTERS } from '../data/mockFilters';
import {
  collectDynamicLocationOptions,
  countMatchingTalentsForOption,
  normalizeText,
} from '../utils/talentFilterUtils';

const CATEGORY_ICONS = {
  office: Building2,
  status: CircleDot,
  category: Tag,
  tags: Bookmark,
  gender: User,
  gender_identity: Users,
  age: Calendar,
  height: Ruler,
  hips: Ruler,
  waist: Ruler,
  ethnicity: Globe,
  skin_tone: Palette,
  eyes: Eye,
  hair: Sparkles,
  hair_kind: Waves,
  shirt: Shirt,
  shoes: Footprints,
  jeans: SlidersHorizontal,
  talent_gallery: Image,
  skills: Star,
  languages: Languages,
  cities: MapPin,
  licensing: BadgeCheck,
  infosheet: FileText,
};

export function cloneFilters(
  source = INITIAL_NORMALIZED_FILTERS,
  clearAll = false
) {
  return source.map((cat) => ({
    ...cat,
    components: cat.components.map((comp) => ({
      ...comp,
      ...(comp.type === 'range'
        ? {
            minValue: clearAll ? '' : comp.minValue || '',
            maxValue: clearAll ? '' : comp.maxValue || '',
          }
        : {}),
      options: (comp.options || []).map((opt) => ({
        ...opt,
        selected: clearAll ? false : Boolean(opt.selected),
      })),
    })),
  }));
}

export default function FilterSidebar({
  filters: controlledFilters,
  onChangeFilters,
  onResetFilters,
  talents = [],
  className = '',
  onCloseMobile,
}) {
  const [internalFilters, setInternalFilters] = useState(() =>
    cloneFilters(INITIAL_NORMALIZED_FILTERS)
  );
  const [filterSearch, setFilterSearch] = useState('');
  const [expandedMap, setExpandedMap] = useState(() => {
    const initial = {};
    INITIAL_NORMALIZED_FILTERS.forEach((f) => {
      initial[f.id] = f.defaultExpanded;
    });
    return initial;
  });

  const filters = controlledFilters || internalFilters;

  const dynamicLocations = useMemo(
    () => collectDynamicLocationOptions(talents),
    [talents]
  );

  const updateFilters = (updater) => {
    const next = typeof updater === 'function' ? updater(filters) : updater;
    if (onChangeFilters) {
      onChangeFilters(next);
    } else {
      setInternalFilters(next);
    }
  };

  const toggleExpand = (id) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setFilterSearch('');
    if (onResetFilters) {
      onResetFilters();
    } else {
      setInternalFilters(cloneFilters(INITIAL_NORMALIZED_FILTERS, true));
    }
  };

  const handleToggleOption = (categoryId, componentName, optionValue) => {
    updateFilters((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        return {
          ...cat,
          components: cat.components.map((comp) => {
            if (comp.name !== componentName) return comp;
            return {
              ...comp,
              options: comp.options.map((opt) =>
                opt.value === optionValue
                  ? { ...opt, selected: !opt.selected }
                  : opt
              ),
            };
          }),
        };
      })
    );
  };

  const handleToggleSelectAll = (categoryId, componentName, targetChecked) => {
    updateFilters((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        return {
          ...cat,
          components: cat.components.map((comp) => {
            if (comp.name !== componentName) return comp;
            return {
              ...comp,
              options: comp.options.map((opt) => ({
                ...opt,
                selected: targetChecked,
              })),
            };
          }),
        };
      })
    );
  };

  const handleSelectChange = (
    categoryId,
    componentName,
    selectedValue,
    mergedOptions = null
  ) => {
    updateFilters((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        return {
          ...cat,
          components: cat.components.map((comp) => {
            if (comp.name !== componentName) return comp;
            const sourceOptions =
              Array.isArray(mergedOptions) && mergedOptions.length > 0
                ? mergedOptions
                : comp.options;
            return {
              ...comp,
              options: sourceOptions.map((opt) => ({
                ...opt,
                selected: selectedValue !== '' && opt.value === selectedValue,
              })),
            };
          }),
        };
      })
    );
  };

  const handleRangeChange = (categoryId, componentName, nextMin, nextMax) => {
    updateFilters((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        return {
          ...cat,
          components: cat.components.map((comp) => {
            if (comp.name !== componentName) return comp;
            return {
              ...comp,
              minValue: nextMin,
              maxValue: nextMax,
            };
          }),
        };
      })
    );
  };

  const countCategoryActive = (category) =>
    category.components.reduce((acc, comp) => {
      if (comp.type === 'range') {
        const hasMin = String(comp.minValue || '').trim() !== '';
        const hasMax = String(comp.maxValue || '').trim() !== '';
        return acc + (hasMin || hasMax ? 1 : 0);
      }
      return (
        acc +
        (comp.options || []).filter((opt) => opt.selected && opt.value !== '')
          .length
      );
    }, 0);

  const totalActiveCount = useMemo(
    () => filters.reduce((sum, cat) => sum + countCategoryActive(cat), 0),
    [filters]
  );

  const normalizedQuery = normalizeText(filterSearch);

  const visibleCategories = useMemo(() => {
    if (!normalizedQuery) return filters;
    return filters.filter((cat) => {
      if (normalizeText(cat.title).includes(normalizedQuery)) return true;
      return cat.components.some((comp) => {
        if (
          (comp.options || []).some((opt) =>
            normalizeText(opt.label).includes(normalizedQuery)
          )
        ) {
          return true;
        }
        if (
          Array.isArray(comp.presets) &&
          comp.presets.some((preset) =>
            normalizeText(preset.label).includes(normalizedQuery)
          )
        ) {
          return true;
        }
        return false;
      });
    });
  }, [filters, normalizedQuery]);

  const getComponentOptions = (categoryId, comp) => {
    const baseOptions = comp.options || [];
    if (categoryId !== 'cities') return baseOptions;

    const existingValues = new Set(
      baseOptions.map((o) => normalizeText(o.value))
    );
    if (comp.name === 'country' && dynamicLocations.extraCountries.length > 0) {
      return [
        ...baseOptions,
        ...dynamicLocations.extraCountries.filter(
          (o) => !existingValues.has(normalizeText(o.value))
        ),
      ];
    }
    if (comp.name === 'state' && dynamicLocations.extraStates.length > 0) {
      return [
        ...baseOptions,
        ...dynamicLocations.extraStates.filter(
          (o) => !existingValues.has(normalizeText(o.value))
        ),
      ];
    }
    return baseOptions;
  };

  return (
    <aside className={`w-full select-none ${className}`}>
      <div className="bg-[#141417] border border-[#27272A] rounded-xl shadow-md overflow-hidden">
        {/* Cabeçalho Filtros */}
        <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between gap-2 bg-[#09090B]/60">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#F4F4F5] shrink-0" />
            <span className="text-sm font-semibold text-[#F4F4F5] tracking-tight">
              Filtros
            </span>
            {totalActiveCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold tabular-nums">
                {totalActiveCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Limpar filtros
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar filtros"
                className="p-1 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Busca interna */}
        <div className="p-3 border-b border-[#27272A]">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={filterSearch}
              onChange={(e) => setFilterSearch(stripEmojis(e.target.value))}
              placeholder="Buscar filtro ou opção..."
              className="w-full pl-8 pr-7 py-1.5 bg-[#09090B] text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none transition-colors"
            />
            {filterSearch && (
              <button
                type="button"
                onClick={() => setFilterSearch('')}
                aria-label="Limpar busca de filtros"
                className="absolute right-2 text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Lista Acordeão das 23 Categorias */}
        <div className="divide-y divide-[#27272A] max-h-[calc(100vh-250px)] overflow-y-auto">
          {visibleCategories.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#A1A1AA]">
              Nenhuma categoria encontrada.
            </div>
          ) : (
            visibleCategories.map((category) => {
              const isExpanded =
                normalizedQuery.length > 0 || Boolean(expandedMap[category.id]);
              const activeCount = countCategoryActive(category);
              const Icon = CATEGORY_ICONS[category.id] || Filter;

              return (
                <div key={category.id} className="bg-[#141417]">
                  <button
                    type="button"
                    onClick={() => toggleExpand(category.id)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#27272A]/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          activeCount > 0 ? 'text-[#F4F4F5]' : 'text-[#A1A1AA]'
                        }`}
                      />
                      <span className="text-xs font-medium text-[#F4F4F5] truncate">
                        {category.title}
                      </span>
                      {activeCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#27272A] text-[10px] font-semibold text-[#F4F4F5] tabular-nums">
                          {activeCount}
                        </span>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="bg-[#09090B]/60 px-3.5 py-2.5 space-y-2.5 border-t border-[#27272A]">
                      {category.components.map((comp) => {
                        if (comp.type === 'range') {
                          const currentMin = String(comp.minValue || '');
                          const currentMax = String(comp.maxValue || '');
                          const hasRangeValue =
                            currentMin.trim() !== '' || currentMax.trim() !== '';

                          return (
                            <div key={comp.name} className="space-y-2.5">
                              {Array.isArray(comp.presets) &&
                                comp.presets.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {comp.presets.map((preset) => {
                                      const presetMin = String(preset.min || '');
                                      const presetMax = String(preset.max || '');
                                      const isPresetActive =
                                        currentMin === presetMin &&
                                        currentMax === presetMax &&
                                        (presetMin !== '' || presetMax !== '');

                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          data-filter-preset={
                                            isPresetActive
                                              ? 'active'
                                              : 'inactive'
                                          }
                                          onClick={() =>
                                            isPresetActive
                                              ? handleRangeChange(
                                                  category.id,
                                                  comp.name,
                                                  '',
                                                  ''
                                                )
                                              : handleRangeChange(
                                                  category.id,
                                                  comp.name,
                                                  presetMin,
                                                  presetMax
                                                )
                                          }
                                          className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                            isPresetActive
                                              ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                                              : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500'
                                          }`}
                                        >
                                          {preset.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <label className="block text-[10px] font-medium text-[#A1A1AA]">
                                    De / Mín{' '}
                                    {comp.unit ? `(${comp.unit})` : ''}
                                  </label>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    value={currentMin}
                                    onChange={(e) =>
                                      handleRangeChange(
                                        category.id,
                                        comp.name,
                                        e.target.value,
                                        currentMax
                                      )
                                    }
                                    placeholder={comp.minPlaceholder || 'Mín'}
                                    className="w-full px-2.5 py-1.5 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FAFAFA]/45 outline-none tabular-nums"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[10px] font-medium text-[#A1A1AA]">
                                    Até / Máx{' '}
                                    {comp.unit ? `(${comp.unit})` : ''}
                                  </label>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    value={currentMax}
                                    onChange={(e) =>
                                      handleRangeChange(
                                        category.id,
                                        comp.name,
                                        currentMin,
                                        e.target.value
                                      )
                                    }
                                    placeholder={comp.maxPlaceholder || 'Até'}
                                    className="w-full px-2.5 py-1.5 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#FAFAFA]/45 outline-none tabular-nums"
                                  />
                                </div>
                              </div>

                              {hasRangeValue && (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRangeChange(
                                        category.id,
                                        comp.name,
                                        '',
                                        ''
                                      )
                                    }
                                    className="text-[10px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                                  >
                                    Limpar faixa
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        }

                        const compOptions = getComponentOptions(
                          category.id,
                          comp
                        );

                        const allSelected =
                          compOptions.length > 0 &&
                          compOptions.every((opt) => opt.selected);

                        if (
                          comp.type === 'multiselect' ||
                          comp.type === 'abbreviatedMultiselect'
                        ) {
                          const filteredOptions = normalizedQuery
                            ? compOptions.filter(
                                (opt) =>
                                  normalizeText(category.title).includes(
                                    normalizedQuery
                                  ) ||
                                  normalizeText(opt.label).includes(
                                    normalizedQuery
                                  )
                              )
                            : compOptions;

                          return (
                            <div key={comp.name} className="space-y-1.5">
                              {comp.allowSelectAll && (
                                <label className="flex items-center gap-2 text-xs font-medium text-[#F4F4F5] cursor-pointer pb-1.5 border-b border-[#27272A]">
                                  <input
                                    type="checkbox"
                                    data-filter-checkbox="true"
                                    checked={allSelected}
                                    onChange={(e) =>
                                      handleToggleSelectAll(
                                        category.id,
                                        comp.name,
                                        e.target.checked
                                      )
                                    }
                                    className="w-3.5 h-3.5 rounded-xs accent-[#FAFAFA] cursor-pointer"
                                  />
                                  <span>{comp.label || 'Selecionar Tudo'}</span>
                                </label>
                              )}

                              <div className="space-y-1.5 pt-0.5 max-h-44 overflow-y-auto pr-1">
                                {filteredOptions.map((opt) => {
                                  const matchCount =
                                    countMatchingTalentsForOption(
                                      talents,
                                      category.id,
                                      opt.value
                                    );

                                  return (
                                    <label
                                      key={opt.value}
                                      className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer py-0.5"
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          data-filter-checkbox="true"
                                          checked={opt.selected}
                                          onChange={() =>
                                            handleToggleOption(
                                              category.id,
                                              comp.name,
                                              opt.value
                                            )
                                          }
                                          className="w-3.5 h-3.5 rounded-xs accent-[#FAFAFA] cursor-pointer shrink-0"
                                        />
                                        <span className="truncate">
                                          {opt.label}
                                        </span>
                                      </span>
                                      {talents.length > 0 && (
                                        <span className="text-[10px] text-[#A1A1AA] tabular-nums shrink-0">
                                          {matchCount}
                                        </span>
                                      )}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        const currentSelected = compOptions.find(
                          (opt) => opt.selected && opt.value !== ''
                        );

                        return (
                          <div key={comp.name} className="space-y-1">
                            {comp.label && (
                              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                                {comp.label}
                              </label>
                            )}
                            <select
                              value={currentSelected?.value || ''}
                              onChange={(e) =>
                                handleSelectChange(
                                  category.id,
                                  comp.name,
                                  e.target.value,
                                  compOptions
                                )
                              }
                              className="w-full px-2.5 py-1.5 bg-[#09090B] border border-[#27272A] rounded-lg text-base sm:text-xs text-[#F4F4F5] focus:border-[#FAFAFA]/45 outline-none cursor-pointer"
                            >
                              <option value="">Selecionar...</option>
                              {compOptions
                                .filter((opt) => opt.value !== '')
                                .map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
