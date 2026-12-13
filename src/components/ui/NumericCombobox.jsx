import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Searchable numeric combobox that prevents native <select> repeated-digit
 * type-ahead bugs (e.g. typing "55" cycling 50 -> 51 -> 52 instead of 55).
 */
export default function NumericCombobox({
  options = [],
  value = '',
  onChange,
  onBlur,
  placeholder = 'Selecione',
  invalid = false,
  disabled = false,
  id,
  name,
  ariaLabel,
}) {
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      (Array.isArray(options) ? options : []).map((opt) => {
        const rawVal =
          opt && typeof opt === 'object' ? opt.value ?? opt.label ?? '' : opt;
        const rawLabel =
          opt && typeof opt === 'object' ? opt.label ?? opt.value ?? '' : opt;
        const valueStr = String(rawVal);
        const labelStr = String(rawLabel);
        const digits =
          valueStr.replace(/\D/g, '') || labelStr.replace(/\D/g, '');
        return {
          value: valueStr,
          label: labelStr,
          digits,
        };
      }),
    [options]
  );

  const selectedOption = useMemo(
    () =>
      normalizedOptions.find((opt) => opt.value === String(value ?? '')) ||
      null,
    [normalizedOptions, value]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [inputText, setInputText] = useState(selectedOption?.label || '');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Sync displayed label from external value when not actively typing
  useEffect(() => {
    if (!isTyping) {
      setInputText(selectedOption?.label || '');
    }
  }, [selectedOption?.label, isTyping]);

  const queryDigits = useMemo(() => {
    if (!isTyping) return '';
    return String(inputText || '').replace(/\D/g, '');
  }, [isTyping, inputText]);

  const filteredOptions = useMemo(() => {
    if (!isTyping || !queryDigits) {
      return normalizedOptions;
    }

    const exact = [];
    const startsWith = [];
    const includes = [];

    normalizedOptions.forEach((opt) => {
      if (!opt.digits) return;
      if (opt.digits === queryDigits) {
        exact.push(opt);
      } else if (opt.digits.startsWith(queryDigits)) {
        startsWith.push(opt);
      } else if (opt.digits.includes(queryDigits)) {
        includes.push(opt);
      }
    });

    return [...exact, ...startsWith, ...includes];
  }, [normalizedOptions, isTyping, queryDigits]);

  // Keep highlighted index valid and prioritize exact/selected item
  useEffect(() => {
    if (!isOpen) return;
    if (isTyping && queryDigits) {
      setHighlightedIndex(0);
      return;
    }
    const selIdx = selectedOption
      ? filteredOptions.findIndex((o) => o.value === selectedOption.value)
      : -1;
    setHighlightedIndex(selIdx >= 0 ? selIdx : 0);
  }, [isOpen, isTyping, queryDigits, selectedOption, filteredOptions]);

  // Scroll selected/highlighted option into view when opening or navigating
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeNode = listRef.current.querySelector(
      `[data-option-index="${highlightedIndex}"]`
    );
    if (activeNode && typeof activeNode.scrollIntoView === 'function') {
      activeNode.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, highlightedIndex]);

  const commitOption = (option) => {
    setIsTyping(false);
    setIsOpen(false);
    if (option) {
      setInputText(option.label);
      onChange?.(option.value);
    } else {
      setInputText('');
      onChange?.('');
    }
  };

  const commitTypedOrRevert = () => {
    if (!isTyping) {
      setIsOpen(false);
      return;
    }

    const trimmed = String(inputText || '').trim();
    if (!trimmed) {
      setIsTyping(false);
      setIsOpen(false);
      setInputText('');
      onChange?.('');
      return;
    }

    const digits = trimmed.replace(/\D/g, '');
    const exactMatch = digits
      ? normalizedOptions.find((opt) => opt.digits === digits)
      : null;

    if (exactMatch) {
      commitOption(exactMatch);
      return;
    }

    // Out-of-range or invalid input: cleanly revert to previous valid selection
    setIsTyping(false);
    setIsOpen(false);
    setInputText(selectedOption?.label || '');
  };

  const handleFocus = (e) => {
    if (disabled) return;
    setIsTyping(false);
    setIsOpen(true);
    const node = e.currentTarget;
    requestAnimationFrame(() => {
      try {
        node.select();
      } catch {
        // ignore selection failure on some mobile browsers
      }
    });
  };

  const handleChange = (e) => {
    const digitsOnly = String(e.target.value || '').replace(/\D/g, '');
    setIsTyping(true);
    setIsOpen(true);
    setInputText(digitsOnly);
  };

  const handleBlur = (e) => {
    const nextFocused = e.relatedTarget;
    if (
      nextFocused &&
      containerRef.current &&
      containerRef.current.contains(nextFocused)
    ) {
      return;
    }
    commitTypedOrRevert();
    onBlur?.();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (filteredOptions.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (filteredOptions.length > 0) {
        setHighlightedIndex(
          (prev) =>
            (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      }
      return;
    }

    if (e.key === 'Enter') {
      if (!isOpen && !isTyping) return;
      e.preventDefault();
      if (isTyping && String(inputText || '').trim() === '') {
        commitOption(null);
        return;
      }
      const exactMatch =
        isTyping && queryDigits
          ? normalizedOptions.find((opt) => opt.digits === queryDigits)
          : null;
      const target =
        exactMatch || filteredOptions[highlightedIndex] || filteredOptions[0];
      if (target) {
        commitOption(target);
      } else {
        setIsTyping(false);
        setIsOpen(false);
        setInputText(selectedOption?.label || '');
      }
      return;
    }

    if (e.key === 'Escape') {
      if (!isOpen && !isTyping) return;
      e.preventDefault();
      e.stopPropagation();
      setIsTyping(false);
      setIsOpen(false);
      setInputText(selectedOption?.label || '');
      return;
    }

    if (e.key === 'Tab') {
      commitTypedOrRevert();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        disabled={disabled}
        data-field-invalid={Boolean(invalid)}
        value={inputText}
        placeholder={placeholder}
        onFocus={handleFocus}
        onClick={() => {
          if (!disabled && !isOpen) {
            setIsTyping(false);
            setIsOpen(true);
          }
        }}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={`w-full min-w-0 h-10 px-3 pr-8 bg-[#09090B] border rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-400 outline-none transition-colors ${
          invalid
            ? 'border-red-500 focus:border-red-500'
            : 'border-[#27272A] focus:border-zinc-400'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-text'}`}
      />

      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Abrir opções"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (disabled) return;
          if (isOpen) {
            commitTypedOrRevert();
          } else {
            inputRef.current?.focus();
            setIsOpen(true);
          }
        }}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
      >
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && !disabled && (
        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          data-combobox-popover="true"
          className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded-xl bg-[#141417] border border-[#27272A] shadow-2xl py-1"
        >
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#71717A] text-center">
              Nenhuma opção encontrada
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = selectedOption?.value === opt.value;
              const isHighlighted = idx === highlightedIndex;
              const optionState = isHighlighted
                ? 'active'
                : isSelected
                ? 'selected'
                : 'idle';

              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-option-index={idx}
                  data-combobox-option={optionState}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => commitOption(opt)}
                  className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                    isHighlighted
                      ? 'bg-[#27272A] text-[#FAFAFA]'
                      : isSelected
                      ? 'bg-[#1C1C21] text-[#F4F4F5] font-medium'
                      : 'text-[#F4F4F5] hover:bg-[#1C1C21]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 shrink-0 text-[#FAFAFA]" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
