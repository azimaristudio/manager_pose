import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  User,
  Briefcase,
  Send,
  DollarSign,
  Calendar,
  ChevronRight,
  Settings,
} from 'lucide-react';
import TalentsSettings from './TalentsSettings';
import ClientsSettings from './ClientsSettings';
import EnviosSettings from './EnviosSettings';
import AccountingSettings from './AccountingSettings';
import CalendarSettings from './CalendarSettings';

export const SETTINGS_MAIN_TABS = [
  { key: 'talentos', label: 'Talentos', Icon: User },
  { key: 'clientes', label: 'Clientes', Icon: Briefcase },
  { key: 'envios', label: 'Envios', Icon: Send },
  { key: 'contabilidade', label: 'Contabilidade', Icon: DollarSign },
  { key: 'calendario', label: 'Calendário', Icon: Calendar },
];

const MAIN_TAB_COMPONENTS = {
  talentos: TalentsSettings,
  clientes: ClientsSettings,
  envios: EnviosSettings,
  webmail: EnviosSettings,
  contabilidade: AccountingSettings,
  calendario: CalendarSettings,
};

function resolveTabFromSearch(search) {
  const params = new URLSearchParams(search || '');
  const raw = String(params.get('tab') || '').trim().toLowerCase();
  if (!raw) return null;
  if (raw === 'webmail') return 'envios';
  return SETTINGS_MAIN_TABS.some((t) => t.key === raw) ? raw : null;
}

export default function SettingsLayout({ talents = [] }) {
  const location = useLocation();
  const [activeMainTab, setActiveMainTab] = useState(
    () => resolveTabFromSearch(location.search) || 'talentos'
  );

  useEffect(() => {
    const nextTab = resolveTabFromSearch(location.search);
    if (nextTab) {
      setActiveMainTab(nextTab);
    }
  }, [location.search]);

  const ActiveTabContent = MAIN_TAB_COMPONENTS[activeMainTab];
  const currentTabObj = SETTINGS_MAIN_TABS.find(
    (tab) => tab.key === activeMainTab
  );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-4 pb-12">
      {/* 1. Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="w-full bg-[#141417] border border-[#27272A] rounded-xl px-4 py-2.5 mb-5 text-xs flex items-center gap-2"
      >
        <Link
          to="/"
          className="text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors font-medium"
        >
          Início
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
        <span className="text-[#F4F4F5] font-medium">Configurações</span>
      </nav>

      {/* 2. Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#141417] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[#F4F4F5] tracking-tight">
              Configurações
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              Gerencie catálogos, campos de perfil, filtros e preferências da agência
            </p>
          </div>
        </div>
      </div>

      {/* 3. Abas Principais */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-1.5 mb-6 flex flex-wrap items-center gap-1.5">
        {SETTINGS_MAIN_TABS.map((tab) => {
          const isActive = activeMainTab === tab.key;
          const IconComponent = tab.Icon;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveMainTab(tab.key)}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-2xs'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#09090B]/60 font-medium'
              }`}
            >
              <IconComponent className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Conteúdo Dinâmico da Aba Selecionada */}
      <div>
        {ActiveTabContent ? (
          <ActiveTabContent talents={talents} />
        ) : (
          <div className="bg-[#141417] border border-[#27272A] rounded-xl py-10 px-6 text-xs text-[#A1A1AA]">
            Aba <strong className="text-[#F4F4F5]">{currentTabObj?.label}</strong> pronta para implementação.
          </div>
        )}
      </div>

      {/* 5. Rodapé Padrão */}
      <footer className="mt-12 pt-6 border-t border-[#27272A] text-center">
        <p className="text-[#A1A1AA] text-xs">© Évora Models</p>
      </footer>
    </div>
  );
}
