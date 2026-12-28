import React, { useState } from 'react';
import CurrencyConfig from './accounting/CurrencyConfig';
import PaymentMethodsConfig from './accounting/PaymentMethodsConfig';
import AccountsConfig from './accounting/AccountsConfig';
import GroupsConfig from './accounting/GroupsConfig';
import CategoriesAccConfig from './accounting/CategoriesAccConfig';
import SubCategoriesConfig from './accounting/SubCategoriesConfig';
import TransfersConfig from './accounting/TransfersConfig';
import OptionsAccConfig from './accounting/OptionsAccConfig';
import InvoicesConfig from './accounting/InvoicesConfig';
import TaxConfig from './accounting/TaxConfig';
import CommissionConfig from './accounting/CommissionConfig';

export const ACCOUNTING_SIDEBAR_SECTIONS = [
  { key: 'moeda', label: 'Moeda' },
  { key: 'metodos-de-pagamento', label: 'Métodos de Pagamento' },
  { key: 'contas', label: 'Contas' },
  { key: 'grupos', label: 'Grupos' },
  { key: 'categorias', label: 'Categorias' },
  { key: 'sub-categorias', label: 'Sub Categorias' },
  { key: 'transferencias', label: 'Transferências' },
  { key: 'opcoes', label: 'Opções' },
  { key: 'faturas', label: 'Faturas' },
  { key: 'imposto', label: 'Imposto' },
  { key: 'comissao', label: 'Comissão' },
];

const ACCOUNTING_SECTION_COMPONENTS = {
  moeda: CurrencyConfig,
  'metodos-de-pagamento': PaymentMethodsConfig,
  contas: AccountsConfig,
  grupos: GroupsConfig,
  categorias: CategoriesAccConfig,
  'sub-categorias': SubCategoriesConfig,
  transferencias: TransfersConfig,
  opcoes: OptionsAccConfig,
  faturas: InvoicesConfig,
  imposto: TaxConfig,
  comissao: CommissionConfig,
};

export default function AccountingSettings() {
  const [activeSection, setActiveSection] = useState('moeda');

  const ActiveComponent = ACCOUNTING_SECTION_COMPONENTS[activeSection];

  return (
    <div className="flex flex-col md:flex-row gap-6 items-start">
      <aside className="w-full md:w-56 shrink-0 bg-[#141417] border border-[#27272A] rounded-xl p-2">
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {ACCOUNTING_SIDEBAR_SECTIONS.map((section) => {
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
        {ActiveComponent ? <ActiveComponent key={activeSection} /> : null}
      </div>
    </div>
  );
}
