import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Mail,
  Globe,
  UserPlus,
  Instagram,
  Youtube,
  MessageCircle,
  ChevronDown,
  Search,
  Info,
  MapPin,
  Users,
  Contact,
  Loader2,
} from 'lucide-react';
import {
  OFFICE_OPTIONS,
  STATUS_OPTIONS,
  CATEGORY_OPTIONS,
  TAG_OPTIONS,
  GENDER_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  PRONOUN_OPTIONS,
  NATIONALITY_OPTIONS,
  ETHNICITY_OPTIONS,
  LANGUAGE_OPTIONS,
  LANGUAGE_LEVEL_OPTIONS,
  CONTACT_RELATION_OPTIONS,
  PHONE_COUNTRIES,
  getCountryByDdi,
  formatPhoneForCountry,
  normalizeCategoryIds,
  normalizeContactRelation,
  normalizeEthnicity,
} from '../../data/talentFormOptions';
import {
  BRAZILIAN_STATES,
  COUNTRIES,
  formatCepMask,
  fetchAddressByCep,
  normalizeCountryName,
  normalizeStateName,
} from '../../constants/locations';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { ensureLegacyOption } from '../../utils/settingsUsageUtils';
import { stripEmojis } from '../../utils/fichaValidation';
import { normalizeStateUF, toBrazilianTitleCase } from '../../utils/textFormatters';

const INPUT_CLASS =
  'w-full px-3 py-1.5 text-base sm:text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none transition-colors';

function CountryCodeSelector({ value = '+55', onChange, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  const selectedCountry = getCountryByDdi(value);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredCountries = PHONE_COUNTRIES.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.ddi.includes(q)
    );
  });

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setSearch('');
        }}
        title={`${selectedCountry.name} (${selectedCountry.ddi})`}
        className="w-full px-2 py-1.5 text-xs bg-[#09090B] hover:bg-white/5 border border-[#27272A] focus:border-[#FAFAFA]/45 rounded-lg flex items-center justify-between gap-1 font-medium text-white cursor-pointer transition-colors"
      >
        <span className="truncate">
          {selectedCountry.flag} {selectedCountry.ddi}
        </span>
        <ChevronDown className="w-3 h-3 text-[#F4F4F5] shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1 w-60 bg-[#141417] border border-white/15 rounded-xl shadow-2xl z-50 overflow-hidden">
          <div className="p-2 border-b border-[#27272A] bg-[#09090B] flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(stripEmojis(e.target.value))}
              placeholder="Buscar país ou DDI (+55)..."
              autoFocus
              className="w-full bg-transparent text-base sm:text-xs text-white placeholder:text-[#A1A1AA] outline-none"
            />
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-white/5">
            {filteredCountries.length > 0 ? (
              filteredCountries.map((country) => {
                const isSelected = country.ddi === selectedCountry.ddi;
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      onChange(country.ddi);
                      setIsOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#27272A] text-white font-semibold'
                        : 'text-white hover:bg-[#09090B]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{country.flag}</span>
                      <span className="truncate">{country.name}</span>
                    </span>
                    <span className="text-[11px] shrink-0 text-[#F4F4F5] font-semibold">
                      {country.ddi}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-2.5 text-[11px] text-[#A1A1AA] text-center">
                Nenhum país encontrado
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PersonalInfoForm({ formData, onNestedChange }) {
  const { personal } = formData;
  const {
    categoryOptions,
    tagOptions,
    genderIdentityOptions,
    ethnicityOptions,
    cityOptions,
  } = useTalentSettings();
  const [isFetchingCep, setIsFetchingCep] = useState(false);
  const [cepError, setCepError] = useState('');
  const streetNumberRef = useRef(null);
  const lastFetchedCepRef = useRef('');
  const cepAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      cepAbortRef.current?.abort();
    };
  }, []);

  const handleField = (field, value) => {
    onNestedChange('personal', field, value);
  };

  const resolvedCountry = normalizeCountryName(personal.country);
  const resolvedState = normalizeStateName(personal.state, resolvedCountry);

  const runCepLookup = async (rawCep, { force = false } = {}) => {
    const cleanCep = String(rawCep || '').replace(/\D/g, '');
    if (cleanCep.length !== 8) return;
    if (!force && lastFetchedCepRef.current === cleanCep) return;

    cepAbortRef.current?.abort();
    const controller = new AbortController();
    cepAbortRef.current = controller;

    setIsFetchingCep(true);
    setCepError('');

    try {
      const address = await fetchAddressByCep(cleanCep, controller.signal);
      lastFetchedCepRef.current = cleanCep;
      handleField('country', address.country);
      handleField('state', address.state);
      handleField('city', address.city);
      handleField('neighborhood', address.neighborhood);
      handleField('street', address.street);
      setTimeout(() => {
        streetNumberRef.current?.focus();
      }, 0);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setCepError(err?.message || 'CEP não encontrado. Preencha manualmente.');
    } finally {
      if (cepAbortRef.current === controller) {
        setIsFetchingCep(false);
      }
    }
  };

  const handleCepChange = (e) => {
    const masked = formatCepMask(e.target.value);
    const digits = masked.replace(/\D/g, '');
    handleField('zipCode', masked);
    if (cepError) setCepError('');
    if (digits.length < 8) {
      lastFetchedCepRef.current = '';
      return;
    }
    runCepLookup(digits);
  };

  const handleCountryChange = (nextCountry) => {
    handleField('country', nextCountry);
    if (nextCountry !== 'Brasil' && resolvedCountry === 'Brasil') {
      handleField('state', '');
    } else if (nextCountry === 'Brasil') {
      handleField('state', normalizeStateName(personal.state, 'Brasil'));
    }
  };

  const selectedCategories = normalizeCategoryIds(
    personal.categories,
    categoryOptions
  );

  const toggleCategory = (catValue) => {
    const id = String(catValue);
    const exists = selectedCategories.includes(id);
    const updated = exists
      ? selectedCategories.filter((c) => c !== id)
      : [...selectedCategories, id];
    handleField('categories', updated);
  };

  const addLanguage = () => {
    handleField('languages', [
      ...personal.languages,
      { id: Date.now(), language: 'EN', level: 'intermediary' },
    ]);
  };

  const updateLanguage = (id, key, value) => {
    handleField(
      'languages',
      personal.languages.map((item) =>
        item.id === id ? { ...item, [key]: value } : item
      )
    );
  };

  const removeLanguage = (id) => {
    handleField(
      'languages',
      personal.languages.filter((item) => item.id !== id)
    );
  };

  const addAltEmail = () => {
    handleField('altEmails', [
      ...personal.altEmails,
      { id: Date.now(), email: '', label: '' },
    ]);
  };

  const updateAltEmail = (id, key, value) => {
    handleField(
      'altEmails',
      personal.altEmails.map((item) =>
        item.id === id ? { ...item, [key]: value } : item
      )
    );
  };

  const removeAltEmail = (id) => {
    handleField(
      'altEmails',
      personal.altEmails.filter((item) => item.id !== id)
    );
  };

  const addPhone = () => {
    handleField('phones', [
      ...personal.phones,
      { id: Date.now(), type: 'Celular', ddi: '+55', number: '', notes: '' },
    ]);
  };

  const updatePhone = (id, key, value) => {
    handleField(
      'phones',
      personal.phones.map((item) => {
        if (item.id !== id) return item;
        if (key === 'ddi') {
          return {
            ...item,
            ddi: value,
            number: formatPhoneForCountry(item.number, value),
          };
        }
        if (key === 'number') {
          return {
            ...item,
            number: formatPhoneForCountry(value, item.ddi || '+55'),
          };
        }
        return { ...item, [key]: value };
      })
    );
  };

  const removePhone = (id) => {
    handleField(
      'phones',
      personal.phones.filter((item) => item.id !== id)
    );
  };

  const addEmergencyContact = () => {
    handleField('relatedContacts', [
      ...personal.relatedContacts,
      {
        id: Date.now(),
        relation: 'Mãe',
        relacao: 'Mãe',
        name: '',
        ddi: '+55',
        phone: '',
      },
    ]);
  };

  const updateEmergencyContact = (id, key, value) => {
    handleField(
      'relatedContacts',
      personal.relatedContacts.map((item) => {
        if (item.id !== id) return item;
        if (key === 'relation' || key === 'relacao') {
          const normalized = normalizeContactRelation(value);
          return { ...item, relation: normalized, relacao: normalized };
        }
        if (key === 'ddi') {
          return {
            ...item,
            ddi: value,
            phone: formatPhoneForCountry(item.phone, value),
          };
        }
        if (key === 'phone') {
          return {
            ...item,
            phone: formatPhoneForCountry(value, item.ddi || '+55'),
          };
        }
        return { ...item, [key]: value };
      })
    );
  };

  const removeEmergencyContact = (id) => {
    handleField(
      'relatedContacts',
      personal.relatedContacts.filter((item) => item.id !== id)
    );
  };

  const handleSocialChange = (network, value) => {
    handleField('socials', {
      ...personal.socials,
      [network]: value,
    });
  };

  return (
    <div className="space-y-5">
      {/* 1. Info Básica */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#27272A]">
          <Info className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">Info básica</h3>
        </div>

        <div className="space-y-3">
          {/* Unidade & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Unidade
              </label>
              <select
                value={personal.office}
                onChange={(e) => handleField('office', e.target.value)}
                className={INPUT_CLASS}
              >
                {OFFICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Status
              </label>
              <select
                value={personal.status}
                onChange={(e) => handleField('status', e.target.value)}
                className={INPUT_CLASS}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Categorias */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Categorias
            </label>
            <div className="relative z-10 flex flex-wrap gap-2">
              {categoryOptions.map((cat) => {
                const active = selectedCategories.includes(cat.value);
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={active}
                    data-category-pill={active ? 'active' : 'inactive'}
                    onClick={() => toggleCategory(cat.value)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer touch-manipulation select-none inline-flex items-center justify-center ${
                      active
                        ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                        : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] font-medium hover:border-zinc-500 hover:text-[#F4F4F5]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            {selectedCategories.length === 0 && (
              <p className="text-[11px] text-amber-400">
                Selecione ao menos uma categoria.
              </p>
            )}
          </div>

          {/* Etiquetas & Gênero */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Etiquetas
              </label>
              <select
                value={personal.tag}
                onChange={(e) => handleField('tag', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Selecione</option>
                {ensureLegacyOption(tagOptions, personal.tag).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Gênero
              </label>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {GENDER_OPTIONS.map((g) => (
                  <label
                    key={g.value}
                    className="inline-flex items-center gap-1.5 text-xs text-white cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="gender"
                      value={g.value}
                      checked={personal.gender === g.value}
                      onChange={(e) => handleField('gender', e.target.value)}
                      className="accent-[#FAFAFA] cursor-pointer"
                    />
                    <span>{g.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Identidade de Gênero & Pronome */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Identidade de Gênero
              </label>
              <select
                value={personal.genderIdentity}
                onChange={(e) => handleField('genderIdentity', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Selecione</option>
                {ensureLegacyOption(
                  genderIdentityOptions,
                  personal.genderIdentity
                ).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Pronome
              </label>
              <select
                value={personal.pronoun}
                onChange={(e) => handleField('pronoun', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Selecione</option>
                {PRONOUN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nome Artístico & Nome Completo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Nome Artístico <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={personal.stageName}
                onChange={(e) => handleField('stageName', e.target.value)}
                onBlur={() =>
                  handleField('stageName', toBrazilianTitleCase(personal.stageName))
                }
                placeholder="Nome Artístico (ex: Sophia Évora)"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Nome Completo <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={personal.fullName}
                onChange={(e) => handleField('fullName', e.target.value)}
                onBlur={() =>
                  handleField('fullName', toBrazilianTitleCase(personal.fullName))
                }
                placeholder="Nome Completo Civil"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Data de Nascimento & Etnia */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Data de Nascimento
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={personal.birthDay}
                  onChange={(e) => handleField('birthDay', e.target.value)}
                  className="px-2 py-1.5 text-xs bg-[#09090B] text-white border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                >
                  <option value="">Dia</option>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={String(d).padStart(2, '0')}>
                      {String(d).padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <select
                  value={personal.birthMonth}
                  onChange={(e) => handleField('birthMonth', e.target.value)}
                  className="px-2 py-1.5 text-xs bg-[#09090B] text-white border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                >
                  <option value="">Mês</option>
                  {[
                    '01 - Jan',
                    '02 - Fev',
                    '03 - Mar',
                    '04 - Abr',
                    '05 - Mai',
                    '06 - Jun',
                    '07 - Jul',
                    '08 - Ago',
                    '09 - Set',
                    '10 - Out',
                    '11 - Nov',
                    '12 - Dez',
                  ].map((m, i) => (
                    <option key={m} value={String(i + 1).padStart(2, '0')}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={personal.birthYear}
                  onChange={(e) => handleField('birthYear', e.target.value)}
                  className="px-2 py-1.5 text-xs bg-[#09090B] text-white border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                >
                  <option value="">Ano</option>
                  {Array.from({ length: 70 }, (_, i) => 2024 - i).map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Etnia
              </label>
              {(() => {
                const currentEthnicity = normalizeEthnicity(personal.ethnicity);
                const hasCustomEthnicity =
                  Boolean(currentEthnicity) &&
                  !ethnicityOptions.some((opt) => opt.value === currentEthnicity);
                return (
                  <select
                    value={currentEthnicity}
                    onChange={(e) => handleField('ethnicity', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Selecione</option>
                    {ethnicityOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {hasCustomEthnicity && (
                      <option value={currentEthnicity}>{currentEthnicity}</option>
                    )}
                  </select>
                );
              })()}
            </div>
          </div>

          {/* Nacionalidade & Cidade de Nascimento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Nacionalidade
              </label>
              <select
                value={personal.nationality}
                onChange={(e) => handleField('nationality', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Selecione</option>
                {NATIONALITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Cidade de Nascimento
              </label>
              <input
                type="text"
                value={personal.birthCity}
                onChange={(e) => handleField('birthCity', e.target.value)}
                onBlur={() =>
                  handleField('birthCity', toBrazilianTitleCase(personal.birthCity))
                }
                list="talent-settings-cities"
                placeholder="Ex: São Paulo - SP"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Idiomas */}
          <div className="pt-3 border-t border-[#27272A] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-300">
                Idiomas
              </label>
              <button
                type="button"
                onClick={addLanguage}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Adicionar</span>
              </button>
            </div>

            <div className="space-y-2">
              {personal.languages.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <select
                    value={item.language}
                    onChange={(e) =>
                      updateLanguage(item.id, 'language', e.target.value)
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Idioma</option>
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={item.level}
                    onChange={(e) =>
                      updateLanguage(item.id, 'level', e.target.value)
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">Nível</option>
                    {LANGUAGE_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {personal.languages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLanguage(item.id)}
                      className="p-1.5 text-[#A1A1AA] hover:text-red-400 transition-colors cursor-pointer shrink-0"
                      title="Remover idioma"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Residência e endereço */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#27272A]">
          <MapPin className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">
            Residência e endereço
          </h3>
        </div>

        {/* Linha 1: CEP (com auto-complete ViaCEP) + País */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              CEP
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                maxLength={9}
                value={personal.zipCode}
                onChange={handleCepChange}
                onBlur={() => runCepLookup(personal.zipCode)}
                placeholder="00000-000"
                className={`${INPUT_CLASS} pr-8 tabular-nums`}
              />
              {isFetchingCep && (
                <Loader2 className="w-3.5 h-3.5 text-[#A1A1AA] animate-spin absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
            {cepError && (
              <p className="text-xs text-red-400 mt-1">{cepError}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              País
            </label>
            <select
              value={resolvedCountry}
              onChange={(e) => handleCountryChange(e.target.value)}
              className={INPUT_CLASS}
            >
              {COUNTRIES.map((countryName) => (
                <option key={countryName} value={countryName}>
                  {countryName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Linha 2: Estado (27 UFs para Brasil ou texto livre internacional) + Cidade */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Estado
            </label>
            {resolvedCountry === 'Brasil' ? (
              <select
                value={resolvedState}
                onChange={(e) => handleField('state', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Selecione o estado</option>
                {BRAZILIAN_STATES.map((st) => (
                  <option key={st.uf} value={st.name}>
                    {st.name} ({st.uf})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={personal.state}
                onChange={(e) => handleField('state', e.target.value)}
                onBlur={() =>
                  handleField('state', normalizeStateUF(personal.state))
                }
                placeholder="Estado / Província / Região"
                className={INPUT_CLASS}
              />
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Cidade
            </label>
            <input
              type="text"
              value={personal.city}
              onChange={(e) => handleField('city', e.target.value)}
              onBlur={() =>
                handleField('city', toBrazilianTitleCase(personal.city))
              }
              list="talent-settings-cities"
              placeholder="Cidade"
              className={INPUT_CLASS}
            />
            <datalist id="talent-settings-cities">
              {cityOptions.map((c) => (
                <option key={c.value} value={c.label} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Linha 3: Rua / Logradouro + Número + Bairro */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-6 space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Rua / Logradouro
            </label>
            <input
              type="text"
              value={personal.street}
              onChange={(e) => handleField('street', e.target.value)}
              onBlur={() =>
                handleField('street', toBrazilianTitleCase(personal.street))
              }
              placeholder="Rua, Avenida, Praça..."
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Número
            </label>
            <input
              ref={streetNumberRef}
              type="text"
              value={personal.streetNumber}
              onChange={(e) => handleField('streetNumber', e.target.value)}
              placeholder="Núm."
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label className="block text-[11px] font-medium text-[#A1A1AA]">
              Bairro
            </label>
            <input
              type="text"
              value={personal.neighborhood}
              onChange={(e) => handleField('neighborhood', e.target.value)}
              onBlur={() =>
                handleField(
                  'neighborhood',
                  toBrazilianTitleCase(personal.neighborhood)
                )
              }
              placeholder="Bairro"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Linha 4: Complemento / Referência */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-[#A1A1AA]">
            Complemento / Referência
          </label>
          <input
            type="text"
            value={personal.currentAddress}
            onChange={(e) => handleField('currentAddress', e.target.value)}
            onBlur={() =>
              handleField(
                'currentAddress',
                toBrazilianTitleCase(personal.currentAddress)
              )
            }
            placeholder="Apartamento, bloco, ponto de referência..."
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* 3. Comunicação & redes sociais */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#27272A]">
          <Users className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">
            Comunicação &amp; redes sociais
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Esquerda: E-mails */}
          <div className="lg:col-span-5 space-y-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Email Principal
              </label>
              <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-lg overflow-hidden focus-within:border-[#FAFAFA]/45">
                <span className="px-2.5 py-1.5 border-r border-[#27272A] text-[#A1A1AA]">
                  <Mail className="w-3.5 h-3.5" />
                </span>
                <input
                  type="email"
                  value={personal.email}
                  onChange={(e) => handleField('email', e.target.value)}
                  placeholder="talento@email.com"
                  className="w-full px-2.5 py-1.5 text-xs bg-transparent text-white placeholder:text-[#A1A1AA] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  Emails Alternativos
                </label>
                <button
                  type="button"
                  onClick={addAltEmail}
                  className="w-5 h-5 rounded-full bg-[#27272A] text-white flex items-center justify-center hover:bg-[#27272A]/80 cursor-pointer"
                  title="Adicionar Email Alternativo"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2">
                {personal.altEmails.map((item) => (
                  <div key={item.id} className="flex items-center gap-1.5">
                    <input
                      type="email"
                      value={item.email}
                      onChange={(e) =>
                        updateAltEmail(item.id, 'email', e.target.value)
                      }
                      placeholder="Email"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        updateAltEmail(item.id, 'label', e.target.value)
                      }
                      placeholder="Etiqueta (ex: Assessoria)"
                      className={INPUT_CLASS}
                    />
                    {personal.altEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeAltEmail(item.id)}
                        className="text-[#A1A1AA] hover:text-red-400 p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Direita: Telefones, Redes Sociais & Notas */}
          <div className="lg:col-span-7 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  Telefones
                </label>
                <button
                  type="button"
                  onClick={addPhone}
                  className="w-5 h-5 rounded-full bg-[#27272A] text-white flex items-center justify-center hover:bg-[#27272A]/80 cursor-pointer"
                  title="Adicionar Telefone"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2">
                {personal.phones.map((item) => {
                  const currentCountry = getCountryByDdi(item.ddi || '+55');
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 items-center gap-1.5"
                    >
                      <select
                        value={item.type}
                        onChange={(e) =>
                          updatePhone(item.id, 'type', e.target.value)
                        }
                        className="col-span-3 px-1.5 py-1.5 text-xs bg-[#09090B] text-white border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                      >
                        <option value="Celular">Celular</option>
                        <option value="Fixo">Fixo</option>
                        <option value="WhatsApp">WhatsApp</option>
                      </select>
                      <CountryCodeSelector
                        value={item.ddi || '+55'}
                        onChange={(nextDdi) =>
                          updatePhone(item.id, 'ddi', nextDdi)
                        }
                        className="col-span-4"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={item.number}
                        maxLength={currentCountry.placeholder.length}
                        onChange={(e) =>
                          updatePhone(item.id, 'number', e.target.value)
                        }
                        placeholder={currentCountry.placeholder}
                        className={`${
                          personal.phones.length > 1 ? 'col-span-4' : 'col-span-5'
                        } px-2.5 py-1.5 text-xs bg-[#09090B] text-white placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none`}
                      />
                      {personal.phones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePhone(item.id)}
                          className="col-span-1 text-[#A1A1AA] hover:text-red-400 flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Redes Sociais &amp; Portfólios Externos
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-lg overflow-hidden">
                  <span className="px-2 py-1.5 border-r border-[#27272A] text-pink-500">
                    <Instagram className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={personal.socials.instagram}
                    onChange={(e) =>
                      handleSocialChange('instagram', e.target.value)
                    }
                    placeholder="@usuario_instagram"
                    className="w-full px-2 py-1.5 text-xs bg-transparent text-white placeholder:text-[#A1A1AA] outline-none"
                  />
                </div>

                <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-lg overflow-hidden">
                  <span className="px-2 py-1.5 border-r border-[#27272A] text-[#F4F4F5]">
                    <MessageCircle className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={personal.socials.tiktok}
                    onChange={(e) =>
                      handleSocialChange('tiktok', e.target.value)
                    }
                    placeholder="@usuario_tiktok"
                    className="w-full px-2 py-1.5 text-xs bg-transparent text-white placeholder:text-[#A1A1AA] outline-none"
                  />
                </div>

                <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-lg overflow-hidden">
                  <span className="px-2 py-1.5 border-r border-[#27272A] text-red-500">
                    <Youtube className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={personal.socials.youtube}
                    onChange={(e) =>
                      handleSocialChange('youtube', e.target.value)
                    }
                    placeholder="Canal YouTube / Vimeo"
                    className="w-full px-2 py-1.5 text-xs bg-transparent text-white placeholder:text-[#A1A1AA] outline-none"
                  />
                </div>

                <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-lg overflow-hidden">
                  <span className="px-2 py-1.5 border-r border-[#27272A] text-[#F4F4F5]">
                    <Globe className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={personal.socials.modelsDotCom}
                    onChange={(e) =>
                      handleSocialChange('modelsDotCom', e.target.value)
                    }
                    placeholder="Models.Com (Conta / URL)"
                    className="w-full px-2 py-1.5 text-xs bg-transparent text-white placeholder:text-[#A1A1AA] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Notas Pacotes
              </label>
              <textarea
                rows={2}
                value={personal.packageNotes}
                onChange={(e) => handleField('packageNotes', e.target.value)}
                placeholder="Observações visíveis nos envios de pacotes / castings..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4. Contatos */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
          <div className="flex items-center gap-2">
            <Contact className="w-4 h-4 text-[#F4F4F5] shrink-0" />
            <h3 className="text-sm font-semibold text-white">Contatos</h3>
          </div>
          <button
            type="button"
            onClick={addEmergencyContact}
            className="px-3 py-1 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[10px] font-bold uppercase tracking-wider rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3 h-3" />
            <span>+ ADICIONAR CONTATOS</span>
          </button>
        </div>

        <div className="space-y-3">
          {personal.relatedContacts.map((contact) => (
            <div
              key={contact.id}
              className="p-3 bg-[#09090B] rounded-xl border border-[#27272A] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end relative"
            >
              <div className="sm:col-span-3 space-y-1">
                <label className="block text-[11px] text-[#A1A1AA]">
                  Relação
                </label>
                {(() => {
                  const currentRel = normalizeContactRelation(
                    contact.relacao ||
                      contact.relation ||
                      contact.parentesco ||
                      contact.tipo ||
                      ''
                  );
                  const hasStandardOption = CONTACT_RELATION_OPTIONS.some(
                    (opt) => opt.value === currentRel
                  );
                  return (
                    <select
                      value={currentRel}
                      onChange={(e) =>
                        updateEmergencyContact(
                          contact.id,
                          'relation',
                          e.target.value
                        )
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">Selecione</option>
                      {CONTACT_RELATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      {currentRel && !hasStandardOption && (
                        <option value={currentRel}>{currentRel}</option>
                      )}
                    </select>
                  );
                })()}
              </div>

              <div className="sm:col-span-4 space-y-1">
                <label className="block text-[11px] text-[#A1A1AA]">
                  Nome
                </label>
                <input
                  type="text"
                  value={contact.name}
                  onChange={(e) =>
                    updateEmergencyContact(contact.id, 'name', e.target.value)
                  }
                  onBlur={() =>
                    updateEmergencyContact(
                      contact.id,
                      'name',
                      toBrazilianTitleCase(contact.name)
                    )
                  }
                  placeholder="Nome"
                  className={INPUT_CLASS}
                />
              </div>

              <div
                className={`${
                  personal.relatedContacts.length > 1
                    ? 'sm:col-span-4'
                    : 'sm:col-span-5'
                } space-y-1`}
              >
                <label className="block text-[11px] text-[#A1A1AA]">
                  Telefone
                </label>
                <div className="grid grid-cols-12 items-center gap-1.5">
                  <CountryCodeSelector
                    value={contact.ddi || '+55'}
                    onChange={(nextDdi) =>
                      updateEmergencyContact(contact.id, 'ddi', nextDdi)
                    }
                    className="col-span-5"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={contact.phone}
                    maxLength={
                      getCountryByDdi(contact.ddi || '+55').placeholder.length
                    }
                    onChange={(e) =>
                      updateEmergencyContact(
                        contact.id,
                        'phone',
                        e.target.value
                      )
                    }
                    placeholder={
                      getCountryByDdi(contact.ddi || '+55').placeholder
                    }
                    className="col-span-7 px-2.5 py-1.5 text-xs bg-[#09090B] text-white placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none"
                  />
                </div>
              </div>

              {personal.relatedContacts.length > 1 && (
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeEmergencyContact(contact.id)}
                    className="p-1.5 text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                    title="Remover contato"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
