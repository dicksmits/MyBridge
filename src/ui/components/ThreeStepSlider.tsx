import React, { useRef, useState } from 'react';

export interface ThreeStepSliderOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly badge?: string;
  readonly description: string;
  readonly meta?: string;
  readonly testId?: string;
}

export interface ThreeStepSliderProps<T extends string> {
  id: string;
  testId?: string;
  label: string;
  intro?: string;
  icon?: React.ReactNode;
  tooltip?: React.ReactNode;
  value: T;
  options: readonly [
    ThreeStepSliderOption<T>,
    ThreeStepSliderOption<T>,
    ThreeStepSliderOption<T>,
  ];
  onChange: (value: T) => void;
  disabled?: boolean;
}

/**
 * Rekent een horizontale klik-/sleep-ratio binnen [0..1] deterministisch om naar stap 0, 1 of 2.
 */
export function berekenSliderStapUitRatio(ratio: number): 0 | 1 | 2 {
  if (!Number.isFinite(ratio) || ratio <= 0.25) return 0;
  if (ratio < 0.75) return 1;
  return 2;
}

/**
 * Verwerkt toetsenbordnavigatie voor een toegankelijke 3-staps slider (WAI-ARIA Slider Pattern).
 */
export function berekenSliderStapUitToets(
  huidigeStap: 0 | 1 | 2,
  key: string
): 0 | 1 | 2 | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return (Math.min(2, huidigeStap + 1) as 0 | 1 | 2);
    case 'ArrowLeft':
    case 'ArrowDown':
      return (Math.max(0, huidigeStap - 1) as 0 | 1 | 2);
    case 'Home':
      return 0;
    case 'End':
      return 2;
    default:
      return null;
  }
}

const STAP_PERCENTAGES: readonly [number, number, number] = [0, 50, 100];

/**
 * Herbruikbare, toegankelijke 3-staps slider in lijn met docs/ui-standaard.md:
 * - Volledig klikbaar (track én 3 stopknoppen), versleepbaar (Pointer Events) en toetsenbordbestuurbaar.
 * - Zero Layout Shift: vaste trackhoogte, constante border-breedtes en vaste minimumhoogte voor toelichting.
 * - Classic Light (#1E5631) accentkleur met Dark Mode ondersteuning en tabular-nums voor meetwaarden.
 */
export function ThreeStepSlider<T extends string>({
  id,
  testId,
  label,
  intro,
  icon,
  tooltip,
  value,
  options,
  onChange,
  disabled = false,
}: ThreeStepSliderProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const gevondenIndex = options.findIndex((o) => o.value === value);
  const actieveStap = (gevondenIndex === 0 || gevondenIndex === 2 ? gevondenIndex : 1) as
    | 0
    | 1
    | 2;
  const actieveOptie = options[actieveStap];
  const percentage = STAP_PERCENTAGES[actieveStap];

  const selecteerStap = (stap: 0 | 1 | 2) => {
    if (disabled) return;
    const volgende = options[stap];
    if (volgende && volgende.value !== value) {
      onChange(volgende.value);
    }
  };

  const selecteerOpClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    selecteerStap(berekenSliderStapUitRatio(ratio));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.focus();
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Negeer in omgevingen zonder pointer capture
      }
    }
    setIsDragging(true);
    selecteerOpClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    selecteerOpClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (typeof e.currentTarget.releasePointerCapture === 'function') {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Negeer
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const volgendeStap = berekenSliderStapUitToets(actieveStap, e.key);
    if (volgendeStap !== null) {
      e.preventDefault();
      selecteerStap(volgendeStap);
    }
  };

  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/70 p-3.5 space-y-3"
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {icon}
            <span
              id={`${id}-label`}
              className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate"
            >
              {label}
            </span>
            {tooltip}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold text-[#1E5631] dark:text-emerald-300">
              {actieveOptie.label}
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border transition-opacity ${
                actieveOptie.badge
                  ? 'bg-[#1E5631] text-white border-[#1E5631] opacity-100'
                  : 'border-transparent text-transparent opacity-0 select-none pointer-events-none'
              }`}
              aria-hidden={!actieveOptie.badge}
            >
              {actieveOptie.badge ?? '\u00A0'}
            </span>
          </div>
        </div>
        {intro && (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {intro}
          </p>
        )}
      </div>

      {/* Interactieve, versleepbare en toetsenbordtoegankelijke 3-staps sliderbaan */}
      <div className="px-2 pt-1 pb-0.5">
        <div
          ref={trackRef}
          id={id}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={`${id}-label`}
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={actieveStap}
          aria-valuetext={actieveOptie.label}
          aria-disabled={disabled}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className={`relative h-7 flex items-center select-none touch-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          {/* Basisrail */}
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 relative">
            {/* Actieve vulling */}
            <div
              className="h-full rounded-full bg-[#1E5631] dark:bg-emerald-500 transition-[width] duration-150"
              style={{ width: `${percentage}%` }}
            />
          </div>

          {/* 3 vaste klikpunten op 0%, 50% en 100% */}
          {STAP_PERCENTAGES.map((pos, idx) => {
            const isBereikt = idx <= actieveStap;
            const isHuidig = idx === actieveStap;
            return (
              <span
                key={pos}
                aria-hidden="true"
                style={{ left: `${pos}%` }}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors pointer-events-none ${
                  isHuidig
                    ? 'w-5 h-5 bg-white dark:bg-slate-900 border-[#1E5631] dark:border-emerald-400 ring-2 ring-[#1E5631]/25 shadow-sm z-10'
                    : isBereikt
                      ? 'w-3 h-3 bg-[#1E5631] dark:bg-emerald-500 border-white dark:border-slate-900'
                      : 'w-3 h-3 bg-slate-300 dark:bg-slate-600 border-white dark:border-slate-900'
                }`}
              />
            );
          })}
        </div>

        {/* 3 klikbare stapknoppen (0 / 1 / 2) met constante geometrie */}
        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
          {options.map((opt, idx) => {
            const isActief = idx === actieveStap;
            const uitlijning =
              idx === 0 ? 'text-left' : idx === 2 ? 'text-right' : 'text-center';
            return (
              <button
                key={opt.value}
                type="button"
                disabled={disabled}
                aria-pressed={isActief}
                data-testid={opt.testId}
                onClick={() => selecteerStap(idx as 0 | 1 | 2)}
                className={`px-2 py-1 rounded-md border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${uitlijning} ${
                  isActief
                    ? 'bg-[#1E5631]/[0.08] dark:bg-emerald-950/50 border-[#1E5631] dark:border-emerald-500 text-[#1E5631] dark:text-emerald-300'
                    : 'bg-transparent border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vaste-hoogte toelichtingsblok voor de actieve stand (Zero Layout Shift) */}
      <div className="min-h-[3.75rem] rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 flex flex-col justify-center gap-0.5">
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
          {actieveOptie.description}
        </p>
        {actieveOptie.meta && (
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {actieveOptie.meta}
          </p>
        )}
      </div>
    </div>
  );
}
