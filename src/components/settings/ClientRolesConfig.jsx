import React from 'react';
import SettingsListConfig from './SettingsListConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';

export default function ClientRolesConfig() {
  const { settings, savingSection, updateSection, resetSection } =
    useTalentSettings();

  return (
    <SettingsListConfig
      title="Cargos"
      description="Cargos e funções de contatos vinculados a clientes e agências."
      items={Array.isArray(settings.clientRoles) ? settings.clientRoles : []}
      saving={savingSection === 'clientRoles'}
      onChange={(next) => updateSection('clientRoles', next)}
      onResetDefaults={() => resetSection('clientRoles')}
      inputType="checkbox"
      defaultTagText="Padrão"
      showInfoBanner={false}
      selectionLabel="Seleção"
      showDefaultAction={true}
      placeholder="Inserir um novo cargo"
      saveButtonLabel="Salvar cargo"
    />
  );
}
