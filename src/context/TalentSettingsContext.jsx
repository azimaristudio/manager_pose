import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  DEFAULT_TALENT_SETTINGS,
  cloneSettingValue,
  resetTalentSettingsSection,
  saveTalentSettingsSection,
  seedTalentSettingsIfNeeded,
  subscribeToTalentSettings,
} from '../services/talentSettingsService';

const TalentSettingsContext = createContext(null);

function toSelectOptions(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => ({
    value: String(item.value ?? item.id ?? item.label ?? ''),
    label: String(item.label ?? item.name ?? item.value ?? ''),
    ...(item.labelEn ? { labelEn: item.labelEn } : {}),
    ...(item.color ? { color: item.color } : {}),
    isDefault: Boolean(item.isDefault),
  }));
}

export function TalentSettingsProvider({ children }) {
  const { user, authLoading } = useAuth();
  const [settings, setSettings] = useState(() =>
    cloneSettingValue(DEFAULT_TALENT_SETTINGS)
  );
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToTalentSettings(
      (nextSettings) => {
        setSettings(nextSettings);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authLoading && user?.uid) {
      seedTalentSettingsIfNeeded(user);
    }
  }, [authLoading, user?.uid]);

  const updateSection = useCallback(
    async (sectionKey, nextValue) => {
      setSavingSection(sectionKey);
      setSettings((prev) => ({
        ...prev,
        [sectionKey]: nextValue,
      }));
      try {
        await saveTalentSettingsSection(sectionKey, nextValue, user);
      } finally {
        setSavingSection(null);
      }
    },
    [user]
  );

  const resetSection = useCallback(
    async (sectionKey) => {
      setSavingSection(sectionKey);
      try {
        const restored = await resetTalentSettingsSection(sectionKey, user);
        if (restored !== undefined) {
          setSettings((prev) => ({
            ...prev,
            [sectionKey]: restored,
          }));
        }
      } finally {
        setSavingSection(null);
      }
    },
    [user]
  );

  const value = useMemo(() => {
    const tagItems = Array.isArray(settings.etiquetas) ? settings.etiquetas : [];
    const rawSkills = settings.habilidades || {};
    const skillsByGroup = {
      sport: (rawSkills.sport || []).map((s) => (typeof s === 'string' ? s : s.label)),
      drive_pilot: (rawSkills.drive_pilot || []).map((s) => (typeof s === 'string' ? s : s.label)),
      music: (rawSkills.music || []).map((s) => (typeof s === 'string' ? s : s.label)),
      other_skills: (rawSkills.other_skills || []).map((s) => (typeof s === 'string' ? s : s.label)),
    };

    return {
      settings,
      loading,
      savingSection,
      updateSection,
      resetSection,
      categoryOptions: toSelectOptions(settings.categorias),
      tagItems,
      tagOptions: [
        { value: '0', label: 'Sem etiqueta' },
        ...toSelectOptions(tagItems),
      ],
      skinToneOptions: toSelectOptions(settings['tom-da-pele']),
      hairLengthOptions: toSelectOptions(settings['tamanho-do-cabelo']),
      eyesOptions: toSelectOptions(settings.olhos),
      hairColorOptions: toSelectOptions(settings.cabelo),
      hairTypeOptions: toSelectOptions(settings['tipo-de-cabelo']),
      genderIdentityOptions: toSelectOptions(settings['identidade-de-genero']),
      ethnicityOptions: toSelectOptions(settings.etnias),
      measurementUnitOptions: toSelectOptions(settings.medidas),
      skillsByGroup,
      skillGroupsRaw: rawSkills,
      albumOptions: Array.isArray(settings.albuns) ? settings.albuns : [],
      cityOptions: toSelectOptions(settings.cidades),
      drtOptions: toSelectOptions(settings.drt),
      siteCategoryItems: Array.isArray(settings['categorias-de-site']?.items)
        ? settings['categorias-de-site'].items
        : [],
      siteIntegrationEnabled: Boolean(settings['categorias-de-site']?.integrationEnabled),
      accents: Array.isArray(settings['sotaques-de-idioma'])
        ? settings['sotaques-de-idioma']
        : [],
      profileAttributes: Array.isArray(settings['atributos-de-perfil'])
        ? settings['atributos-de-perfil']
        : [],
      onlineFormConfig: settings['ficha-online'] || DEFAULT_TALENT_SETTINGS['ficha-online'],
      compoConfig: settings.compo || DEFAULT_TALENT_SETTINGS.compo,
      clientCategoryOptions: toSelectOptions(settings.clientCategories),
      clientRoleOptions: toSelectOptions(settings.clientRoles),
    };
  }, [settings, loading, savingSection, updateSection, resetSection]);

  return (
    <TalentSettingsContext.Provider value={value}>
      {children}
    </TalentSettingsContext.Provider>
  );
}

export function useTalentSettings() {
  const ctx = useContext(TalentSettingsContext);
  if (ctx) return ctx;

  // Fallback safe default if used outside provider
  const tagItems = DEFAULT_TALENT_SETTINGS.etiquetas;
  const rawSkills = DEFAULT_TALENT_SETTINGS.habilidades;
  return {
    settings: DEFAULT_TALENT_SETTINGS,
    loading: false,
    savingSection: null,
    updateSection: async () => {},
    resetSection: async () => {},
    categoryOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.categorias),
    tagItems,
    tagOptions: [{ value: '0', label: 'Sem etiqueta' }, ...toSelectOptions(tagItems)],
    skinToneOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS['tom-da-pele']),
    hairLengthOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS['tamanho-do-cabelo']),
    eyesOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.olhos),
    hairColorOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.cabelo),
    hairTypeOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS['tipo-de-cabelo']),
    genderIdentityOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS['identidade-de-genero']),
    ethnicityOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.etnias),
    measurementUnitOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.medidas),
    skillsByGroup: {
      sport: rawSkills.sport.map((s) => s.label),
      drive_pilot: rawSkills.drive_pilot.map((s) => s.label),
      music: rawSkills.music.map((s) => s.label),
      other_skills: rawSkills.other_skills.map((s) => s.label),
    },
    skillGroupsRaw: rawSkills,
    albumOptions: DEFAULT_TALENT_SETTINGS.albuns,
    cityOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.cidades),
    drtOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.drt),
    siteCategoryItems: DEFAULT_TALENT_SETTINGS['categorias-de-site'].items,
    siteIntegrationEnabled: false,
    accents: DEFAULT_TALENT_SETTINGS['sotaques-de-idioma'],
    profileAttributes: DEFAULT_TALENT_SETTINGS['atributos-de-perfil'],
    onlineFormConfig: DEFAULT_TALENT_SETTINGS['ficha-online'],
    compoConfig: DEFAULT_TALENT_SETTINGS.compo,
    clientCategoryOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.clientCategories),
    clientRoleOptions: toSelectOptions(DEFAULT_TALENT_SETTINGS.clientRoles),
  };
}
