'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface WidgetSelectOption {
  value: string;
  label: string;
}

interface WidgetSelectProps {
  value: string;
  options: WidgetSelectOption[];
  placeholder?: string;
  /** Accessible title shown in the centered picker header for long lists. */
  label?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  /**
   * Controls when the select switches from an inline popover to a centered
   * in-iframe searchable picker (default: lists longer than 6 options).
   */
  searchThreshold?: number;
  className?: string;
  onChange: (value: string) => void;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  origin: 'top center' | 'bottom center';
}

const VIEWPORT_MARGIN = 6;
const POPOVER_GAP = 4;
const POPOVER_MAX_HEIGHT = 168;

/**
 * Strips Vietnamese diacritics and lowercases text for accent-insensitive search.
 */
export function normalizeSelectSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Computes inline popover placement strictly clamped inside the iframe viewport
 * so menus never clip or jump outside the Retion 395 x 300 frame.
 */
export function computePopoverPlacement(
  triggerRect: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'width'>,
  viewportWidth: number,
  viewportHeight: number
): PopoverCoords {
  const spaceBelow = viewportHeight - triggerRect.bottom - VIEWPORT_MARGIN - POPOVER_GAP;
  const spaceAbove = triggerRect.top - VIEWPORT_MARGIN - POPOVER_GAP;
  const openUpward = spaceBelow < 110 && spaceAbove > spaceBelow;
  const availableSpace = Math.max(84, openUpward ? spaceAbove : spaceBelow);
  const maxHeight = Math.min(POPOVER_MAX_HEIGHT, availableSpace);

  const clampedWidth = Math.min(
    Math.max(triggerRect.width, 140),
    Math.max(140, viewportWidth - VIEWPORT_MARGIN * 2)
  );
  const maxLeft = Math.max(VIEWPORT_MARGIN, viewportWidth - clampedWidth - VIEWPORT_MARGIN);
  const left = Math.min(Math.max(VIEWPORT_MARGIN, triggerRect.left), maxLeft);

  if (openUpward) {
    return {
      bottom: Math.max(VIEWPORT_MARGIN, viewportHeight - triggerRect.top + POPOVER_GAP),
      left,
      width: clampedWidth,
      maxHeight,
      origin: 'bottom center',
    };
  }

  return {
    top: Math.max(VIEWPORT_MARGIN, triggerRect.bottom + POPOVER_GAP),
    left,
    width: clampedWidth,
    maxHeight,
    origin: 'top center',
  };
}

/**
 * Custom iframe-safe replacement for native HTML `<select>`.
 * Native OS select popups escape low-height (395 x 300) iframes in Chromium
 * and jump to the top of the host Retion viewport; rendering via a portal into
 * the iframe's own `document.body` keeps selection strictly bounded and styled.
 */
export function WidgetSelect({
  value,
  options,
  placeholder = '-- Chọn --',
  label = 'Chọn giá trị',
  disabled = false,
  required = false,
  invalid = false,
  searchThreshold = 6,
  className = '',
  onChange,
}: WidgetSelectProps) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const useSheetPicker = options.length > searchThreshold;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const cleanQuery = normalizeSelectSearch(query);
    if (!cleanQuery) {
      return options;
    }
    return options.filter((opt) =>
      normalizeSelectSearch(opt.label).includes(cleanQuery)
    );
  }, [options, query]);

  const closeMenu = useCallback((restoreFocus = true) => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
    setCoords(null);
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const handleSelect = useCallback(
    (nextValue: string) => {
      onChange(nextValue);
      closeMenu(true);
    },
    [closeMenu, onChange]
  );

  const openMenu = useCallback(() => {
    if (disabled) {
      return;
    }
    setQuery('');
    const currentIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(currentIdx >= 0 ? currentIdx : options.length > 0 ? 0 : -1);
    setOpen(true);
  }, [disabled, options, value]);

  // Measure trigger coordinates right before paint so the popover never jumps.
  useLayoutEffect(() => {
    if (!open || useSheetPicker) {
      return;
    }
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }
    const rect = trigger.getBoundingClientRect();
    setCoords(
      computePopoverPlacement(rect, window.innerWidth, window.innerHeight)
    );
  }, [open, useSheetPicker]);

  // Auto-focus search input in sheet mode and scroll active option into view.
  useEffect(() => {
    if (!open) {
      return;
    }
    if (useSheetPicker) {
      searchInputRef.current?.focus({ preventScroll: true });
    }
  }, [open, useSheetPicker]);

  useEffect(() => {
    if (!open || activeIndex < 0) {
      return;
    }
    const container = listRef.current;
    const item = container?.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    item?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  // Handle Escape in capture phase so only this select closes, not WidgetModal.
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) =>
          filteredOptions.length === 0
            ? -1
            : (prev + 1) % filteredOptions.length
        );
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          filteredOptions.length === 0
            ? -1
            : prev <= 0
              ? filteredOptions.length - 1
              : prev - 1
        );
        return;
      }

      if (event.key === 'Enter' && activeIndex >= 0) {
        const option = filteredOptions[activeIndex];
        if (option) {
          event.preventDefault();
          event.stopPropagation();
          handleSelect(option.value);
        }
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        !target ||
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleScrollOrResize = (event: Event) => {
      if (useSheetPicker) {
        return;
      }
      const target = event.target as Node | null;
      if (target && panelRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [activeIndex, closeMenu, filteredOptions, handleSelect, open, useSheetPicker]);

  const stopPortalEvent = (event: React.SyntheticEvent) => {
    event.stopPropagation();
  };

  const triggerStateClass = disabled
    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
    : invalid
      ? 'border-red-400 bg-red-50/40 text-slate-900'
      : open
        ? 'border-orange-500 bg-white text-slate-900 ring-1 ring-orange-500/20'
        : 'border-slate-300 bg-white text-slate-900';

  const renderOptionsList = () => (
    <div
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label={label}
      className="min-h-0 flex-1 overflow-y-auto p-1"
    >
      {value && !required ? (
        <button
          type="button"
          onClick={() => handleSelect('')}
          className="widget-select-option mb-0.5 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <span>{placeholder}</span>
          <span className="text-[10px] text-slate-400">Bỏ chọn</span>
        </button>
      ) : null}

      {filteredOptions.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-slate-400">
          Không tìm thấy kết quả phù hợp.
        </p>
      ) : (
        filteredOptions.map((option, index) => {
          const isSelected = option.value === value;
          const isActive = index === activeIndex;

          return (
            <button
              key={`${option.value}-${index}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              data-option-index={index}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => handleSelect(option.value)}
              className={`widget-select-option flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs ${
                isSelected
                  ? 'bg-orange-50 font-medium text-orange-800'
                  : isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-700'
              }`}
            >
              <span className="min-w-0 truncate">{option.label}</span>
              {isSelected ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-orange-600" />
              ) : null}
            </button>
          );
        })
      )}
    </div>
  );

  const portalContent =
    open && typeof document !== 'undefined'
      ? useSheetPicker
        ? createPortal(
            <div
              className="widget-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-1.5"
              onClick={() => closeMenu(true)}
              onMouseDown={stopPortalEvent}
            >
              <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={stopPortalEvent}
                className="widget-select-sheet flex max-h-[calc(100vh-12px)] w-full max-w-[383px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              >
                <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50 px-2.5 py-1.5">
                  <span className="truncate text-xs font-semibold text-slate-800">
                    {label}
                  </span>
                  <button
                    type="button"
                    aria-label="Đóng"
                    onClick={() => closeMenu(true)}
                    className="widget-pressable rounded-md p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="shrink-0 border-b border-slate-100 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setActiveIndex(0);
                      }}
                      placeholder={`Tìm ${label.toLowerCase()}...`}
                      className="w-full rounded-lg border border-slate-300 py-1 pr-7 pl-7 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
                    />
                    {query ? (
                      <button
                        type="button"
                        aria-label="Xóa từ khóa"
                        onClick={() => {
                          setQuery('');
                          setActiveIndex(0);
                          searchInputRef.current?.focus();
                        }}
                        className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {renderOptionsList()}
              </div>
            </div>,
            document.body
          )
        : coords
          ? createPortal(
              <div
                ref={panelRef}
                onClick={stopPortalEvent}
                onMouseDown={stopPortalEvent}
                style={
                  {
                    top: coords.top,
                    bottom: coords.bottom,
                    left: coords.left,
                    width: coords.width,
                    maxHeight: coords.maxHeight,
                    '--select-origin': coords.origin,
                  } as React.CSSProperties
                }
                className="widget-select-popover fixed z-[70] flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
              >
                {renderOptionsList()}
              </div>,
              document.body
            )
          : null
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-label={label}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        onKeyDown={(event) => {
          if (disabled) {
            return;
          }
          if (
            !open &&
            (event.key === 'ArrowDown' ||
              event.key === 'ArrowUp' ||
              event.key === 'Enter' ||
              event.key === ' ')
          ) {
            event.preventDefault();
            openMenu();
          }
        }}
        className={`widget-pressable widget-select-trigger flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs focus:border-orange-500 focus:outline-none ${triggerStateClass} ${className}`}
      >
        <span
          className={`min-w-0 truncate ${
            selectedOption ? 'text-slate-900' : 'text-slate-500'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 ease-out ${
            open ? 'rotate-180 text-orange-500' : ''
          }`}
        />
      </button>
      {portalContent}
    </>
  );
}
