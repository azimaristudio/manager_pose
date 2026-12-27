import React, { useState } from 'react';
import ClientCategoriesConfig from './ClientCategoriesConfig';
import ClientRolesConfig from './ClientRolesConfig';

export const CLIENT_SIDEBAR_SECTIONS = [
  { key: 'categorias', label: 'Categorias' },
  { key: 'cargos', label: 'Cargos' },
];

const CLIENT_SECTION_COMPONENTS = {
  categorias: ClientCategoriesConfig,
  cargos: ClientRolesConfig,
};

export default function ClientsSettings() {
  const [activeSection, setActiveSection] = useState('categorias');

  const ActiveComponent = CLIENT_SECTION_COMPONENTS[activeSection];

  return (
    <div className="flex flex-col md:flex-row gap-6 items-start">
      <aside className="w-full md:w-56 shrink-0 bg-[#141417] border border-[#27272A] rounded-xl p-2">
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {CLIENT_SIDEBAR_SECTIONS.map((section) => {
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

      <div className="flex-1 min-w-0 w-full">
        {ActiveComponent ? <ActiveComponent key={activeSection} /> : null}
      </div>
    </div>
  );
}
