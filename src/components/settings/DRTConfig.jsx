import React from 'react';
import SettingsListConfig from './SettingsListConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

export default function DRTConfig({ talents = [] }) {
  const { settings, savingSection, updateSection, resetSection } =
    useTalentSettings();

  return (
    <SettingsListConfig
      title="DRT"
      description="Categorias de registro profissional (DRT) selecionáveis nos perfis e na Ficha Online."
      items={Array.isArray(settings.drt) ? settings.drt : []}
      saving={savingSection === 'drt'}
      onChange={(next) => updateSection('drt', next)}
      onResetDefaults={() => resetSection('drt')}
      getUsageInfo={(item) => countSettingItemUsage('drt', item, talents)}
      inputType="checkbox"
      defaultTagText="Padrão"
      selectionLabel="Seleção"
      showDefaultAction={true}
      placeholder="Inserir nova categoria de DRT"
      saveButtonLabel="Salvar licença"
    />
  );
}
