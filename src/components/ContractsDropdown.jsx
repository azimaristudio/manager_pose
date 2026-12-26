import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, FileSignature, Flag, Globe } from 'lucide-react';
import { usePendingActions } from '../context/PendingActionsContext';
import { toBrazilianTitleCase } from '../utils/textFormatters';
import {
  ACTIVE_AGENCY_DEFAULT,
  formatContractDateBr,
} from '../utils/talentContractsUtils';

const ALERT_PILL_CLASS = {
  danger: 'bg-red-500/15 border-red-500/35 text-red-400',
  warning: 'bg-amber-500/15 border-amber-500/35 text-amber-400',
  info: 'bg-sky-500/15 border-sky-500/35 text-sky-400',
  success: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400',
  neutral: 'bg-[#141417] border-[#27272A] text-[#A1A1AA]',
};

export default function ContractsDropdown({ onClose }) {
  const navigate = useNavigate();
  const {
    permanenciaContracts = [],
    internacionalContracts = [],
    contractAlertsCount = 0,
  } = usePendingActions();

  const [activeTab, setActiveTab] = useState('permanencia'); // 'permanencia' | 'internacional'

  const activeList =
    activeTab === 'permanencia' ? permanenciaContracts : internacionalContracts;

  const handleOpenTalentContracts = (talentId) => {
    if (onClose) onClose();
    if (talentId) {
      navigate(
        `/talentos?talent=${encodeURIComponent(String(talentId))}&tab=Contratos`
      );
    } else {
      navigate('/talentos');
    }
  };

  return (
    <div
      className="absolute -right-16 sm:right-0 top-full mt-2.5 w-[calc(100vw-1.5rem)] max-w-[340px] sm:max-w-none sm:w-[440px] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl z-50 text-[#F4F4F5] select-none overflow-hidden animate-content-fade"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Cabeçalho Contratos (escopo Évora Models) */}
      <div className="px-4 py-2.5 bg-[#09090B]/70 border-b border-[#27272A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileSignature className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
          <span className="text-xs font-semibold text-[#F4F4F5] truncate">
            Contratos • {ACTIVE_AGENCY_DEFAULT}
          </span>
        </div>

        {contractAlertsCount > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-400 tabular-nums shrink-0">
            <AlertTriangle className="w-3 h-3" />
            <span>
              {contractAlertsCount}{' '}
              {contractAlertsCount === 1 ? 'alerta' : 'alertas'}
            </span>
          </span>
        )}
      </div>

      {/* Abas Permanência / Internacional */}
      <div className="grid grid-cols-2 border-b border-[#27272A] text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('permanencia')}
          className={`py-2.5 px-3 flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'permanencia'
              ? 'bg-[#141417] text-[#F4F4F5] font-semibold'
              : 'bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-[#27272A] text-[#F4F4F5] flex items-center justify-center shrink-0">
            <Flag className="w-2.5 h-2.5" />
          </span>
          <span className="tabular-nums">
            Permanência ({permanenciaContracts.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('internacional')}
          className={`py-2.5 px-3 flex items-center justify-center gap-2 border-l border-[#27272A] transition-colors cursor-pointer ${
            activeTab === 'internacional'
              ? 'bg-[#141417] text-[#F4F4F5] font-semibold'
              : 'bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-[#27272A] text-[#F4F4F5] flex items-center justify-center shrink-0">
            <Globe className="w-2.5 h-2.5" />
          </span>
          <span className="tabular-nums">
            Internacional ({internacionalContracts.length})
          </span>
        </button>
      </div>

      {/* Lista de Contratos */}
      <div className="p-2 bg-[#141417] max-h-80 overflow-y-auto space-y-1.5">
        {activeList.length === 0 ? (
          <div className="py-7 px-4 text-center space-y-1">
            <p className="text-xs font-medium text-[#A1A1AA]">
              {activeTab === 'permanencia'
                ? 'Nenhum contrato de permanência ou nacional cadastrado.'
                : 'Nenhum contrato internacional cadastrado.'}
            </p>
            <p className="text-[11px] text-[#71717A]">
              Cadastre contratos na aba Contratos do perfil do talento.
            </p>
          </div>
        ) : (
          activeList.slice(0, 10).map((item) => {
            const alertClass =
              ALERT_PILL_CLASS[item.alert?.severity] ||
              ALERT_PILL_CLASS.neutral;
            const displayTalent = toBrazilianTitleCase(
              item.talentName || 'Talento'
            );

            return (
              <button
                key={`${item.talentId}-${item.id}`}
                type="button"
                onClick={() => handleOpenTalentContracts(item.talentId)}
                className="w-full p-2.5 bg-[#09090B] hover:border-zinc-500 border border-[#27272A] rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 bg-[#141417] border border-[#27272A] rounded-md flex items-center justify-center shrink-0">
                    <span className="text-[7px] font-serif font-bold tracking-wider text-[#F4F4F5]">
                      ÉVORA
                    </span>
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                        {displayTalent}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded-full border text-[9px] font-semibold shrink-0 ${alertClass}`}
                      >
                        {item.alert?.badgeLabel || item.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A1A1AA] truncate">
                      {item.contractor || item.type}
                    </p>
                  </div>
                </div>

                <div className="text-[10px] text-[#A1A1AA] shrink-0 text-right tabular-nums space-y-0.5">
                  {item.startDate && (
                    <div>
                      Início:{' '}
                      <strong className="font-semibold text-[#F4F4F5]">
                        {formatContractDateBr(item.startDate)}
                      </strong>
                    </div>
                  )}
                  <div>
                    Fim:{' '}
                    <strong className="font-semibold text-[#F4F4F5]">
                      {item.endDate
                        ? formatContractDateBr(item.endDate)
                        : 'Indet.'}
                    </strong>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="px-4 py-2 bg-[#09090B]/60 border-t border-[#27272A] flex items-center justify-between text-[11px]">
        <span className="text-[#71717A]">
          Alertas de vigência sincronizados
        </span>
        <button
          type="button"
          onClick={() => {
            if (onClose) onClose();
            navigate('/talentos');
          }}
          className="font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          Ver talentos →
        </button>
      </div>
    </div>
  );
}
