import { type ReactElement, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../../i18n';

export interface ResponsiveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  titel: string;
  children: ReactNode;
  testId?: string;
  maxWidthClass?: string;
}

/**
 * ResponsiveDrawer — Compacte modal/drawer voor secundaire tafelacties en overzichten
 * op tablet (< 1280px) en smartphone zodat de primaire speeltafel op 100dvh blijft.
 */
export function ResponsiveDrawer({
  isOpen,
  onClose,
  titel,
  children,
  testId = 'responsive-drawer',
  maxWidthClass = 'max-w-md',
}: ResponsiveDrawerProps): ReactElement | null {
  const { t } = useTranslation();

  if (!isOpen) {
    return null;
  }

  return (
    <div
      data-testid={testId}
      role="dialog"
      aria-modal="true"
      aria-label={titel}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[85dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl text-slate-900 dark:text-slate-100 flex flex-col`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
          <h3 className="text-sm font-bold tracking-tight">{titel}</h3>
          <button
            type="button"
            data-testid={`${testId}-close-btn`}
            onClick={onClose}
            aria-label={t('appShell.sluitPaneel')}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">{children}</div>
      </div>
    </div>
  );
}
