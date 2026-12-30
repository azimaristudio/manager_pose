import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Smartphone,
  BookOpen,
  Settings,
  Power,
  Headphones,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMediaTrash } from '../context/MediaTrashContext';

export default function UserDropdown({ onClose }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { trashCount, openTrash } = useMediaTrash();

  const displayName =
    user?.displayName?.trim() ||
    (user?.email ? user.email.split('@')[0] : 'Usuário');
  const secondaryLabel = user?.email || 'Pose Manager';

  const handleNavigate = (path) => {
    if (onClose) onClose();
    if (path && path !== '#') {
      navigate(path);
    }
  };

  const handleSignOut = async () => {
    if (onClose) onClose();
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  return (
    <div
      className="absolute right-0 top-full mt-2.5 w-56 bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-2.5 z-50 text-xs text-[#A1A1AA] select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Seta superior apontando para o ícone de perfil */}
      <div className="absolute -top-1.5 right-4 w-3 h-3 bg-[#141417] border-t border-l border-[#27272A] rotate-45" />

      {/* Cabeçalho do Dropdown: Usuário autenticado via Firebase Auth */}
      <div className="relative px-3.5 pb-2.5 border-b border-[#27272A]/60 mb-1 flex items-center gap-2.5">
        {user?.photoURL && (
          <img
            src={user.photoURL}
            alt={displayName}
            className="w-8 h-8 rounded-full object-cover border border-[#27272A] shrink-0"
          />
        )}
        <div className="min-w-0">
          <p
            title={displayName}
            className="text-xs text-[#F4F4F5] leading-tight font-medium truncate"
          >
            {displayName}
          </p>
          <p
            title={secondaryLabel}
            className="text-[11px] text-[#A1A1AA] tracking-tight mt-0.5 truncate"
          >
            {secondaryLabel}
          </p>
        </div>
      </div>

      {/* Primeira secção (links): Minha conta */}
      <div className="py-0.5">
        <button
          type="button"
          onClick={() => handleNavigate('/minha-conta')}
          className="w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] flex items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <User className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
          <span>Minha conta</span>
        </button>
      </div>

      {/* Separador */}
      <div className="border-t border-[#27272A] my-1.5" />

      {/* Segunda secção (links): Desktop (Aplicativo, Tutoriais, Configurações) | Mobile (Suporte, Lixeira, Configurações) */}
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => handleNavigate('/aplicativo')}
          className="hidden md:flex w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
          <span>Aplicativo</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('#')}
          className="hidden md:flex w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
          <span>Tutoriais</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('/suporte')}
          className="flex md:hidden w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <Headphones className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
          <span>Suporte</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onClose) onClose();
            openTrash();
          }}
          className="flex md:hidden w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] items-center justify-between gap-2 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5">
            <Trash2 className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
            <span>Lixeira</span>
          </span>
          {trashCount > 0 && (
            <span
              data-trash-count-badge="true"
              className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold leading-none tabular-nums"
            >
              {trashCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('/configuracoes')}
          className="w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] flex items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
          <span>Configurações</span>
        </button>
      </div>

      {/* Separador */}
      <div className="border-t border-[#27272A] my-1.5" />

      {/* Rodapé do Dropdown: Sair */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full px-3.5 py-1.5 text-left hover:bg-[#27272A] flex items-center gap-2.5 text-xs text-[#F4F4F5] hover:text-white transition-colors cursor-pointer"
        >
          <Power className="w-3.5 h-3.5 text-[#F4F4F5] stroke-[2.5] shrink-0" />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );
}

