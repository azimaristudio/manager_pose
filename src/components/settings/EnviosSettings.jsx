import React, { useEffect, useState } from 'react';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_ENVIOS_SETTINGS,
  resetEnviosSettingsSection,
  saveEnviosSettingsSection,
  subscribeToEnviosSettings,
} from '../../services/enviosSettingsService';
import OutgoingEmailsConfig from './OutgoingEmailsConfig';
import EnviosLinksConfig from './EnviosLinksConfig';
import EnviosTemplatesConfig from './EnviosTemplatesConfig';
import EnviosNotificationsConfig from './EnviosNotificationsConfig';

export const ENVIOS_SIDEBAR_SECTIONS = [
  { key: 'saida', label: 'Remetente / Saída', settingsKey: 'sender' },
  { key: 'links', label: 'Links e Validade', settingsKey: 'links' },
  { key: 'mensagens', label: 'Mensagens Padrão', settingsKey: 'templates' },
  { key: 'notificacoes', label: 'Notificações', settingsKey: 'notifications' },
];

const ENVIOS_SECTION_COMPONENTS = {
  saida: OutgoingEmailsConfig,
  links: EnviosLinksConfig,
  mensagens: EnviosTemplatesConfig,
  notificacoes: EnviosNotificationsConfig,
};

export default function EnviosSettings() {
  const { user, authLoading } = useAuth();
  const [activeSection, setActiveSection] = useState('saida');
  const [enviosSettings, setEnviosSettings] = useState(
    DEFAULT_ENVIOS_SETTINGS
  );
  const [savingSection, setSavingSection] = useState(null);

  useEffect(() => {
    if (authLoading || !user || !auth.currentUser) {
      return undefined;
    }

    const unsubscribe = subscribeToEnviosSettings((nextSettings) => {
      setEnviosSettings(nextSettings);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  const currentSectionMeta =
    ENVIOS_SIDEBAR_SECTIONS.find((s) => s.key === activeSection) ||
    ENVIOS_SIDEBAR_SECTIONS[0];
  const ActiveComponent = ENVIOS_SECTION_COMPONENTS[activeSection];
  const settingsKey = currentSectionMeta.settingsKey;

  const handleSaveSection = async (nextValue) => {
    setSavingSection(settingsKey);
    setEnviosSettings((prev) => ({
      ...prev,
      [settingsKey]: nextValue,
    }));
    try {
      await saveEnviosSettingsSection(settingsKey, nextValue, user);
    } finally {
      setSavingSection(null);
    }
  };

  const handleResetSection = async () => {
    setSavingSection(settingsKey);
    try {
      const restored = await resetEnviosSettingsSection(settingsKey, user);
      if (restored !== undefined) {
        setEnviosSettings((prev) => ({
          ...prev,
          [settingsKey]: restored,
        }));
      }
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 items-start">
      <aside className="w-full md:w-56 shrink-0 bg-[#141417] border border-[#27272A] rounded-xl p-2">
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {ENVIOS_SIDEBAR_SECTIONS.map((section) => {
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

      <div className="flex-1 min-w-0 w-full bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6">
        {ActiveComponent ? (
          <ActiveComponent
            key={activeSection}
            config={enviosSettings[settingsKey]}
            saving={savingSection === settingsKey}
            onSave={handleSaveSection}
            onReset={handleResetSection}
            fallbackEmail={user?.email || ''}
          />
        ) : null}
      </div>
    </div>
  );
}
