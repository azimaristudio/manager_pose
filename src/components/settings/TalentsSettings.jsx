import React, { useState } from 'react';
import SettingsListConfig from './SettingsListConfig';
import TagsConfig from './TagsConfig';
import ProfileAttributesConfig from './ProfileAttributesConfig';
import AccentsConfig from './AccentsConfig';
import SkillsConfig from './SkillsConfig';
import OnlineFormConfig from './OnlineFormConfig';
import CompoConfig from './CompoConfig';
import CitiesConfig from './CitiesConfig';
import DRTConfig from './DRTConfig';
import SiteCategoriesConfig from './SiteCategoriesConfig';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { countSettingItemUsage } from '../../utils/settingsUsageUtils';

export const TALENT_SIDEBAR_SECTIONS = [
  { key: 'categorias', label: 'Categorias' },
  { key: 'etiquetas', label: 'Etiquetas' },
  { key: 'tom-da-pele', label: 'Tom da Pele' },
  { key: 'tamanho-do-cabelo', label: 'Tamanho do cabelo' },
  { key: 'olhos', label: 'Olhos' },
  { key: 'cabelo', label: 'Cabelo' },
  { key: 'tipo-de-cabelo', label: 'Tipo de cabelo' },
  { key: 'identidade-de-genero', label: 'Identidade de Gênero' },
  { key: 'etnias', label: 'Etnias' },
  { key: 'atributos-de-perfil', label: 'Atributos de Perfil' },
  { key: 'sotaques-de-idioma', label: 'Sotaques de Idioma' },
  { key: 'medidas', label: 'Medidas' },
  { key: 'habilidades', label: 'Habilidades' },
  { key: 'albuns', label: 'Álbuns' },
  { key: 'ficha-online', label: 'Ficha online' },
  { key: 'compo', label: 'Compo' },
  { key: 'cidades', label: 'Cidades' },
  { key: 'drt', label: 'DRT' },
  { key: 'categorias-de-site', label: 'Categorias de Site' },
];

const LIST_SECTIONS_META = {
  categorias: {
    title: 'Categorias',
    description: 'Categorias principais exibidas nos cadastros, fichas e filtros de talentos.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir uma nova categoria',
    saveButtonLabel: 'Salvar categoria',
  },
  'tom-da-pele': {
    title: 'Tom da Pele',
    description: 'Opções de tom da pele disponíveis nos formulários, filtros e Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir novo tom de pele',
    saveButtonLabel: 'Salvar',
  },
  'tamanho-do-cabelo': {
    title: 'Tamanho do cabelo',
    description: 'Opções de comprimento de cabelo usadas nos perfis e na Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir novo tamanho de cabelo',
    saveButtonLabel: 'Salvar',
  },
  olhos: {
    title: 'Olhos',
    description: 'Cores de olhos disponíveis nos formulários, filtros e Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir nova cor de olhos',
    saveButtonLabel: 'Salvar',
  },
  cabelo: {
    title: 'Cabelo',
    description: 'Cores de cabelo disponíveis nos formulários, filtros e Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir nova cor de cabelo',
    saveButtonLabel: 'Salvar',
  },
  'tipo-de-cabelo': {
    title: 'Tipo de cabelo',
    description: 'Texturas e tipos de cabelo exibidos nos perfis, filtros e Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir novo tipo de cabelo',
    saveButtonLabel: 'Salvar',
  },
  'identidade-de-genero': {
    title: 'Identidade de Gênero',
    description: 'Opções de identidade de gênero disponíveis nos cadastros internos.',
    inputType: 'radio',
    showDefaultAction: true,
    placeholder: 'Inserir nova identidade de gênero',
    saveButtonLabel: 'Salvar identidade',
  },
  etnias: {
    title: 'Etnias',
    description: 'Classificações étnicas exibidas nos formulários, filtros e Ficha Online.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir nova etnia',
    saveButtonLabel: 'Salvar',
  },
  medidas: {
    title: 'Medidas',
    description: 'Unidades de medida para manequim, terno/vestido e calçados.',
    showInfoBanner: true,
    infoText:
      'Defina as unidades de medida disponíveis para perfis e filtros. Ao menos uma unidade deve permanecer ativa.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir nova unidade',
    saveButtonLabel: 'Salvar unidade',
    minItems: 1,
  },
  albuns: {
    title: 'Álbuns',
    description: 'Álbuns globais disponíveis automaticamente na aba Fotos de todos os talentos.',
    showInfoBanner: true,
    infoText:
      'Os álbuns do sistema (Portfolio e Não selecionadas) não podem ser removidos. Álbuns personalizados ficam disponíveis em todas as galerias.',
    inputType: 'checkbox',
    showDefaultAction: true,
    placeholder: 'Inserir novo álbum global',
    saveButtonLabel: 'Salvar álbum',
  },
};

const CUSTOM_SECTION_COMPONENTS = {
  etiquetas: TagsConfig,
  'atributos-de-perfil': ProfileAttributesConfig,
  'sotaques-de-idioma': AccentsConfig,
  habilidades: SkillsConfig,
  'ficha-online': OnlineFormConfig,
  compo: CompoConfig,
  cidades: CitiesConfig,
  drt: DRTConfig,
  'categorias-de-site': SiteCategoriesConfig,
};

export default function TalentsSettings({ talents = [] }) {
  const [activeSection, setActiveSection] = useState('categorias');
  const { settings, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const listMeta = LIST_SECTIONS_META[activeSection];
  const CustomComponent = CUSTOM_SECTION_COMPONENTS[activeSection];

  return (
    <div className="flex flex-col md:flex-row gap-6 items-start">
      {/* Barra Lateral Esquerda */}
      <aside className="w-full md:w-56 shrink-0 bg-[#141417] border border-[#27272A] rounded-xl p-2">
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {TALENT_SIDEBAR_SECTIONS.map((section) => {
            const isActive = activeSection === section.key;

            return (
              <button
                key={section.key}
                type="button"
                onClick={() => setActiveSection(section.key)}
                className={`shrink-0 md:w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#09090B]/60 font-medium'
                }`}
              >
                {section.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Área de Conteúdo Principal (Direita) */}
      <div className="flex-1 min-w-0 w-full">
        {listMeta ? (
          <SettingsListConfig
            key={activeSection}
            {...listMeta}
            items={Array.isArray(settings[activeSection]) ? settings[activeSection] : []}
            saving={savingSection === activeSection}
            onChange={(nextItems) => updateSection(activeSection, nextItems)}
            onResetDefaults={() => resetSection(activeSection)}
            getUsageInfo={(item) =>
              countSettingItemUsage(activeSection, item, talents)
            }
          />
        ) : CustomComponent ? (
          <CustomComponent talents={talents} />
        ) : null}
      </div>
    </div>
  );
}
