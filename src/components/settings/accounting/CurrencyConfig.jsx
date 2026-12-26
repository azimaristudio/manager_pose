import React, { useState } from 'react';

const INITIAL_MY_CURRENCIES = [
  { code: 'BRL', label: 'BRL - Real Brasileiro', isDefault: true },
  { code: 'EUR', label: 'EUR - Euro', isDefault: false },
  { code: 'USD', label: 'USD - Dólar Americano', isDefault: false },
];

const INITIAL_WORLD_CURRENCIES = [
  { code: 'AED', label: 'AED - Dirham dos Emirados Árabes Unidos' },
  { code: 'AFN', label: 'AFN - Afegane Afegão' },
  { code: 'ALL', label: 'ALL - Lek Albanês' },
  { code: 'AMD', label: 'AMD - Dram Armênio' },
  { code: 'ANG', label: 'ANG - Florim das Antilhas Holandesas' },
  { code: 'AOA', label: 'AOA - Kwanza Angolano' },
  { code: 'ARS', label: 'ARS - Peso Argentino' },
  { code: 'AUD', label: 'AUD - Dólar Australiano' },
  { code: 'AWG', label: 'AWG - Florim Arubano' },
  { code: 'AZN', label: 'AZN - Manat Azerbaijano' },
];

export default function CurrencyConfig() {
  const [myCurrencies, setMyCurrencies] = useState(INITIAL_MY_CURRENCIES);
  const [worldCurrencies, setWorldCurrencies] = useState(
    INITIAL_WORLD_CURRENCIES
  );
  const [selectedMyCode, setSelectedMyCode] = useState(null);
  const [selectedWorldCode, setSelectedWorldCode] = useState(null);

  const handleSetDefault = () => {
    if (!selectedMyCode) return;
    setMyCurrencies((prev) =>
      prev.map((c) => ({
        ...c,
        isDefault: c.code === selectedMyCode,
      }))
    );
  };

  const handleAddCurrency = () => {
    const target =
      worldCurrencies.find((c) => c.code === selectedWorldCode) ||
      worldCurrencies[0];
    if (!target) return;

    setWorldCurrencies((prev) => prev.filter((c) => c.code !== target.code));
    setMyCurrencies((prev) => [...prev, { ...target, isDefault: false }]);
    setSelectedWorldCode(null);
  };

  const handleRemoveCurrency = () => {
    const target =
      myCurrencies.find((c) => c.code === selectedMyCode) ||
      myCurrencies[myCurrencies.length - 1];
    if (!target || target.isDefault) return;

    setMyCurrencies((prev) => prev.filter((c) => c.code !== target.code));
    setWorldCurrencies((prev) => [
      { code: target.code, label: target.label },
      ...prev,
    ]);
    setSelectedMyCode(null);
  };

  return (
    <div className="max-w-3xl pt-4">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
        {/* Coluna Esquerda: Minhas Moedas */}
        <div>
          <h3 className="text-sm font-bold text-white mb-1.5">
            Minhas Moedas
          </h3>
          <div className="h-52 bg-[#141417] border border-[#27272A] rounded-xs p-2.5 overflow-y-auto space-y-1.5">
            {myCurrencies.map((curr) => {
              const isSelected = selectedMyCode === curr.code;
              return (
                <button
                  key={curr.code}
                  type="button"
                  onClick={() => setSelectedMyCode(curr.code)}
                  className={`w-full text-left px-1.5 py-0.5 rounded-xs text-[11px] font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#141417] text-[#F4F4F5]'
                      : 'text-white hover:bg-[#141417]'
                  }`}
                >
                  {curr.label}
                  {curr.isDefault ? ' - PADRÃO' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Botões Centrais: PADRÃO, <-- ADICIONAR, REMOVER --> */}
        <div className="flex flex-col items-center justify-center gap-3 pt-5 px-2">
          <button
            type="button"
            onClick={handleSetDefault}
            className="px-4 py-1.5 bg-[#141417] hover:bg-[#141417] text-white text-[10px] font-semibold uppercase rounded-full transition-colors cursor-pointer"
          >
            PADRÃO
          </button>

          <button
            type="button"
            onClick={handleAddCurrency}
            className="px-3.5 py-1.5 bg-[#141417] hover:bg-[#141417] text-white text-[10px] font-semibold uppercase rounded-full transition-colors cursor-pointer"
          >
            &larr; ADICIONAR
          </button>

          <button
            type="button"
            onClick={handleRemoveCurrency}
            className="px-4 py-1.5 bg-[#141417] hover:bg-[#141417] text-white text-[10px] font-semibold uppercase rounded-full transition-colors cursor-pointer"
          >
            REMOVER &rarr;
          </button>
        </div>

        {/* Coluna Direita: Moedas do Mundo */}
        <div>
          <h3 className="text-sm font-bold text-white mb-1.5">
            Moedas do Mundo
          </h3>
          <div className="h-52 bg-[#141417] border border-[#27272A] rounded-xs p-2.5 overflow-y-auto space-y-1.5">
            {worldCurrencies.map((curr) => {
              const isSelected = selectedWorldCode === curr.code;
              return (
                <button
                  key={curr.code}
                  type="button"
                  onClick={() => setSelectedWorldCode(curr.code)}
                  className={`w-full text-left px-1.5 py-0.5 rounded-xs text-[11px] font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#141417] text-[#F4F4F5]'
                      : 'text-white hover:bg-[#141417]'
                  }`}
                >
                  {curr.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

