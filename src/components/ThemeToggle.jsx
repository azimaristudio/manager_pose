import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ className = '', locale = 'pt-BR' }) {
  const { isDark, toggleTheme } = useTheme();
  const normalizedLocale = String(locale || '').trim().toLowerCase();
  const label = normalizedLocale.startsWith('en')
    ? isDark
      ? 'Switch to light mode'
      : 'Switch to dark mode'
    : normalizedLocale.startsWith('es')
    ? isDark
      ? 'Cambiar a modo claro'
      : 'Cambiar a modo oscuro'
    : isDark
    ? 'Alternar para modo claro'
    : 'Alternar para modo escuro';

  const handleToggleClick = (event) => {
    let origin = null;
    if (event) {
      const hasPointerCoords =
        typeof event.clientX === 'number' &&
        typeof event.clientY === 'number' &&
        (event.clientX !== 0 || event.clientY !== 0);
      if (hasPointerCoords) {
        origin = { x: event.clientX, y: event.clientY };
      } else if (event.currentTarget?.getBoundingClientRect) {
        const rect = event.currentTarget.getBoundingClientRect();
        origin = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
    }
    toggleTheme(origin);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      data-theme-control="true"
      onClick={handleToggleClick}
      className={`w-14 h-7 rounded-full p-1 transition-colors duration-300 relative flex items-center cursor-pointer shrink-0 ${
        isDark
          ? 'bg-[#27272A] border border-zinc-700 hover:border-zinc-500'
          : 'bg-zinc-200 border border-zinc-300 hover:border-zinc-400'
      } ${className}`}
    >
      <span
        className={`w-5 h-5 rounded-full flex items-center justify-center shadow-sm transition-transform duration-300 ${
          isDark
            ? 'translate-x-7 bg-[#09090B] text-[#FAFAFA]'
            : 'translate-x-0 bg-white text-zinc-900'
        }`}
      >
        {isDark ? (
          <Moon className="w-3 h-3" />
        ) : (
          <Sun className="w-3 h-3" />
        )}
      </span>
    </button>
  );
}
