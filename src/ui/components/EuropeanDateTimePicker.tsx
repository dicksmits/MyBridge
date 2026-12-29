import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useTranslation } from '../../i18n';

export interface EuropeanDateTimePickerProps {
  dateValue: string;
  timeValue: string;
  onDateChange: (nextDate: string) => void;
  onTimeChange: (nextTime: string) => void;
  dateTestId: string;
  timeTestId: string;
  calendarButtonTestId: string;
  dateLabel?: string;
  timeLabel?: string;
  compact?: boolean;
}

const WEEKDAYS_BY_LANG: Record<'nl' | 'en' | 'fr', readonly string[]> = {
  nl: ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  fr: ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'],
};

const MONTHS_BY_LANG: Record<'nl' | 'en' | 'fr', readonly string[]> = {
  nl: [
    'januari', 'februari', 'maart', 'april', 'mei', 'juni',
    'juli', 'augustus', 'september', 'oktober', 'november', 'december',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  fr: [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  ],
};

const QUICK_TIMES = ['09:30', '10:00', '13:30', '14:00', '19:00', '19:30', '20:00', '20:30'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseEuropeanDateOnly(raw: string): Date | null {
  const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d;
}

function parseTimeParts(raw: string): { hour: string; minute: string } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!m) return { hour: '19', minute: '30' };
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return { hour: pad2(h), minute: pad2(min) };
}

export function EuropeanDateTimePicker({
  dateValue,
  timeValue,
  onDateChange,
  onTimeChange,
  dateTestId,
  timeTestId,
  calendarButtonTestId,
  dateLabel,
  timeLabel,
  compact = false,
}: EuropeanDateTimePickerProps): ReactElement {
  const { t, taal } = useTranslation();
  const lang: 'nl' | 'en' | 'fr' = taal === 'en' || taal === 'fr' ? taal : 'nl';
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isTimeOpen, setIsTimeOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const selectedDate = parseEuropeanDateOnly(dateValue);
  const today = new Date();
  const [viewYear, setViewYear] = useState<number>(
    selectedDate?.getFullYear() ?? today.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(
    selectedDate?.getMonth() ?? today.getMonth()
  );

  useEffect(() => {
    if (!isCalendarOpen && !isTimeOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsCalendarOpen(false);
        setIsTimeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isCalendarOpen, isTimeOpen]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    // Maandag = 0, Zondag = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleToggleCalendar = () => {
    if (!isCalendarOpen) {
      const base = parseEuropeanDateOnly(dateValue) ?? new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
    }
    setIsTimeOpen(false);
    setIsCalendarOpen((prev) => !prev);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    onDateChange(`${pad2(day)}-${pad2(viewMonth + 1)}-${viewYear}`);
    setIsCalendarOpen(false);
  };

  const { hour: currentHour, minute: currentMinute } = parseTimeParts(timeValue);
  const inputPad = compact ? 'px-2.5 py-1.5' : 'px-3 py-2';
  const weekdays = WEEKDAYS_BY_LANG[lang];
  const monthNames = MONTHS_BY_LANG[lang];

  return (
    <div ref={wrapperRef} className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative">
      {/* Europese datum + kalenderknop */}
      <div className="relative space-y-1">
        <label
          htmlFor={dateTestId}
          className="block font-semibold text-slate-700 dark:text-slate-300 text-xs"
        >
          {dateLabel ?? t('onlineTournaments.veldDatum')}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={dateTestId}
            type="text"
            inputMode="numeric"
            maxLength={10}
            data-testid={dateTestId}
            value={dateValue}
            onChange={(e) => onDateChange(e.target.value)}
            placeholder={t('onlineTournaments.veldDatumPlaceholder')}
            className={`w-full min-w-0 ${inputPad} rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums text-xs`}
          />
          <button
            type="button"
            data-testid={calendarButtonTestId}
            aria-label={t('onlineTournaments.kiesDatumKnop')}
            title={t('onlineTournaments.kiesDatumKnop')}
            onClick={handleToggleCalendar}
            className={`shrink-0 ${compact ? 'p-1.5' : 'p-2'} rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer`}
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>

        {isCalendarOpen && (
          <div
            data-testid={`${dateTestId}-calendar-popover`}
            className="absolute left-0 top-full mt-1 z-40 w-64 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-lg p-3 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="<"
                onClick={handlePrevMonth}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-slate-900 dark:text-slate-100 capitalize tabular-nums">
                {monthNames[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                aria-label=">"
                onClick={handleNextMonth}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {weekdays.map((wd) => (
                <div key={wd} className="py-0.5">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center tabular-nums">
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} />;
                }
                const isSelected =
                  selectedDate !== null &&
                  selectedDate.getFullYear() === viewYear &&
                  selectedDate.getMonth() === viewMonth &&
                  selectedDate.getDate() === day;
                const isToday =
                  today.getFullYear() === viewYear &&
                  today.getMonth() === viewMonth &&
                  today.getDate() === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`h-7 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-700 text-white font-bold'
                        : isToday
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/50'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  onDateChange(
                    `${pad2(now.getDate())}-${pad2(now.getMonth() + 1)}-${now.getFullYear()}`
                  );
                  setIsCalendarOpen(false);
                }}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {t('onlineTournaments.vandaagKnop')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 24-uurs tijd + snelle tijdkiezer */}
      <div className="relative space-y-1">
        <label
          htmlFor={timeTestId}
          className="block font-semibold text-slate-700 dark:text-slate-300 text-xs"
        >
          {timeLabel ?? t('onlineTournaments.veldTijd')}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={timeTestId}
            type="text"
            inputMode="numeric"
            maxLength={5}
            data-testid={timeTestId}
            value={timeValue}
            onChange={(e) => onTimeChange(e.target.value)}
            placeholder={t('onlineTournaments.veldTijdPlaceholder')}
            className={`w-full min-w-0 ${inputPad} rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums text-xs`}
          />
          <button
            type="button"
            data-testid={`${timeTestId}-picker-btn`}
            aria-label={t('onlineTournaments.kiesTijdKnop')}
            title={t('onlineTournaments.kiesTijdKnop')}
            onClick={() => {
              setIsCalendarOpen(false);
              setIsTimeOpen((prev) => !prev);
            }}
            className={`shrink-0 ${compact ? 'p-1.5' : 'p-2'} rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer`}
          >
            <Clock className="w-4 h-4" />
          </button>
        </div>

        {isTimeOpen && (
          <div
            data-testid={`${timeTestId}-picker-popover`}
            className="absolute right-0 top-full mt-1 z-40 w-56 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-lg p-3 space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {t('onlineTournaments.uurLabel')}
                </span>
                <select
                  value={currentHour}
                  onChange={(e) => onTimeChange(`${e.target.value}:${currentMinute}`)}
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                >
                  {Array.from({ length: 24 }, (_, h) => pad2(h)).map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {t('onlineTournaments.minuutLabel')}
                </span>
                <select
                  value={currentMinute}
                  onChange={(e) => onTimeChange(`${currentHour}:${e.target.value}`)}
                  className="w-full px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
                >
                  {['00', '15', '30', '45'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
              {QUICK_TIMES.map((qt) => (
                <button
                  key={qt}
                  type="button"
                  onClick={() => {
                    onTimeChange(qt);
                    setIsTimeOpen(false);
                  }}
                  className={`px-1 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                    timeValue === qt
                      ? 'bg-emerald-700 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {qt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
