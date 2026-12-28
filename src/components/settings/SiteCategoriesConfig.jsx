import React from 'react';
import { Globe } from 'lucide-react';
import SettingsListConfig from './SettingsListConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

export default function SiteCategoriesConfig({ talents = [] }) {
  const {
    settings,
    siteCategoryItems,
    siteIntegrationEnabled,
    savingSection,
    updateSection,
    resetSection,
  } = useTalentSettings();

  const currentObj = settings['categorias-de-site'] || {
    integrationEnabled: false,
    items: [],
  };

  const handleToggleIntegration = () => {
    updateSection('categorias-de-site', {
      ...currentObj,
      integrationEnabled: !siteIntegrationEnabled,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#F4F4F5]">
              Integração com o site institucional
            </p>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5">
              {siteIntegrationEnabled
                ? 'Integração ativa. As categorias abaixo podem ser mapeadas para o site.'
                : 'A sincronização automática com o site está desativada, mas você já pode organizar as categorias.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleIntegration}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
            siteIntegrationEnabled
              ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
              : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
          }`}
        >
          {siteIntegrationEnabled ? 'Integração ativada' : 'Ativar integração'}
        </button>
      </div>

      <SettingsListConfig
        title="Categorias de Site"
        description="Divisões e vitrines utilizadas na publicação de talentos no site."
        items={siteCategoryItems}
        saving={savingSection === 'categorias-de-site'}
        onChange={(nextItems) =>
          updateSection('categorias-de-site', {
            ...currentObj,
            items: nextItems,
          })
        }
        onResetDefaults={() => resetSection('categorias-de-site')}
        getUsageInfo={(item) =>
          countSettingItemUsage('categorias-de-site', item, talents)
        }
        inputType="checkbox"
        defaultTagText="Padrão"
        showDefaultAction={true}
        placeholder="Inserir categoria do site"
        saveButtonLabel="Salvar categoria"
      />
    </div>
  );
}
