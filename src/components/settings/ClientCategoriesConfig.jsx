import React from 'react';
import SettingsListConfig from './SettingsListConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';

export default function ClientCategoriesConfig() {
  const { settings, savingSection, updateSection, resetSection } =
    useTalentSettings();

  return (
    <SettingsListConfig
      title="Categorias"
      description="Categorias de clientes, produtoras e parceiros comerciais."
      items={Array.isArray(settings.clientCategories) ? settings.clientCategories : []}
      saving={savingSection === 'clientCategories'}
      onChange={(next) => updateSection('clientCategories', next)}
      onResetDefaults={() => resetSection('clientCategories')}
      inputType="checkbox"
      defaultTagText="Padrão"
      showInfoBanner={false}
      selectionLabel="Seleção"
      showDefaultAction={true}
      placeholder="Inserir uma nova categoria"
      saveButtonLabel="Salvar categoria"
    />
  );
}
