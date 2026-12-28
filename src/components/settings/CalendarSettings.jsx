import React, { useEffect, useState } from 'react';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_CALENDAR_SETTINGS,
  resetCalendarSettingsSection,
  saveCalendarSettingsSection,
  seedCalendarSettingsIfNeeded,
  subscribeToCalendarSettings,
} from '../../services/calendarSettingsService';
import CalendarEventTypesConfig from './CalendarEventTypesConfig';
import CalendarNotificationsConfig from './CalendarNotificationsConfig';
import CalendarViewConfig from './CalendarViewConfig';

export const CALENDAR_SIDEBAR_SECTIONS = [
  { key: 'tipos', label: 'Tipos de Evento', settingsKey: 'eventTypes' },
  { key: 'notificacoes', label: 'Notificações', settingsKey: 'notifications' },
  { key: 'visualizacao', label: 'Visualização', settingsKey: 'view' },
];

const CALENDAR_SECTION_COMPONENTS = {
  tipos: CalendarEventTypesConfig,
  notificacoes: CalendarNotificationsConfig,
  visualizacao: CalendarViewConfig,
};

export default function CalendarSettings() {
  const { user, authLoading } = useAuth();
  const [activeSection, setActiveSection] = useState('tipos');
  const [calendarSettings, setCalendarSettings] = useState(
    DEFAULT_CALENDAR_SETTINGS
  );
  const [savingSection, setSavingSection] = useState(null);

  useEffect(() => {
    if (authLoading || !user || !auth.currentUser) {
      return undefined;
    }

    seedCalendarSettingsIfNeeded(user);
    const unsubscribe = subscribeToCalendarSettings((nextSettings) => {
      setCalendarSettings(nextSettings);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  const currentSectionMeta =
    CALENDAR_SIDEBAR_SECTIONS.find((s) => s.key === activeSection) ||
    CALENDAR_SIDEBAR_SECTIONS[0];
  const ActiveComponent = CALENDAR_SECTION_COMPONENTS[activeSection];
  const settingsKey = currentSectionMeta.settingsKey;

  const handleSaveSection = async (nextValue) => {
    setSavingSection(settingsKey);
    setCalendarSettings((prev) => ({
      ...prev,
      [settingsKey]: nextValue,
    }));
    try {
      await saveCalendarSettingsSection(settingsKey, nextValue, user);
    } finally {
      setSavingSection(null);
    }
  };

  const handleResetSection = async () => {
    setSavingSection(settingsKey);
    try {
      const restored = await resetCalendarSettingsSection(settingsKey, user);
      if (restored !== undefined) {
        setCalendarSettings((prev) => ({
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
          {CALENDAR_SIDEBAR_SECTIONS.map((section) => {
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
            config={calendarSettings[settingsKey]}
            saving={savingSection === settingsKey}
            onSave={handleSaveSection}
            onReset={handleResetSection}
          />
        ) : null}
      </div>
    </div>
  );
}
