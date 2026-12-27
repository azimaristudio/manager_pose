import React from 'react';
import SettingsListConfig from './SettingsListConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

export default function CitiesConfig({ talents = [] }) {
  const { settings, savingSection, updateSection, resetSection } =
    useTalentSettings();

  return (
    <SettingsListConfig
      title="Cidades"
      description="Sugestões de cidades disponíveis nos cadastros internos e na Ficha Online."
      items={Array.isArray(settings.cidades) ? settings.cidades : []}
      saving={savingSection === 'cidades'}
      onChange={(next) => updateSection('cidades', next)}
      onResetDefaults={() => resetSection('cidades')}
      getUsageInfo={(item) => countSettingItemUsage('cidades', item, talents)}
      inputType="checkbox"
      defaultTagText="Padrão"
      showDefaultAction={true}
      placeholder="Inserir uma nova cidade"
      saveButtonLabel="Salvar cidade"
    />
  );
}
