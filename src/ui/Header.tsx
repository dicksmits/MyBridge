import { FolderInput } from 'lucide-react';
import type { ReactElement } from 'react';

export type ActieveTab = 'analyse' | 'kaartentafel' | 'speeltafel' | 'toernooien' | 'biedsystemen' | 'composer' | 'over';

interface HeaderProps {
  actieveTab: ActieveTab;
  onTabWissel: (tab: ActieveTab) => void;
  onNieuwSpel: () => void;
  onOpenPbn?: () => void;
}

export function Header({
  actieveTab,
  onTabWissel,
  onNieuwSpel,
  onOpenPbn,
}: HeaderProps): ReactElement {
  return (
    <header className="flex items-center justify-between gap-8 px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-50">
      {/* Zone 1: Single text element wordmark */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
          MyBridge
        </span>
        <span className="text-emerald-700 text-lg leading-none" aria-hidden="true">
          ♠
        </span>
      </div>

      {/* Zone 2: 3–4 clean single-line text navigation links */}
      <nav className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium text-slate-600 overflow-x-auto py-1">
        <button
          type="button"
          data-testid="nav-analyse-btn"
          onClick={() => onTabWissel('analyse')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'analyse' || actieveTab === 'kaartentafel'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Analyse
        </button>
        <button
          type="button"
          onClick={() => onTabWissel('speeltafel')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'speeltafel'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Speeltafel
        </button>
        <button
          type="button"
          onClick={() => onTabWissel('toernooien')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'toernooien'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Toernooien
        </button>
        <button
          type="button"
          onClick={() => onTabWissel('biedsystemen')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'biedsystemen'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Biedsystemen
        </button>
        <button
          type="button"
          onClick={() => onTabWissel('composer')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'composer'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Scenario Composer
        </button>
        <button
          type="button"
          onClick={() => onTabWissel('over')}
          className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            actieveTab === 'over'
              ? 'text-slate-900 font-semibold border-b-2 border-emerald-700 pb-1 -mb-1'
              : ''
          }`}
        >
          Spelregels & WBF
        </button>
      </nav>

      {/* Zone 3: Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        {onOpenPbn && (
          <button
            type="button"
            data-testid="global-import-btn"
            onClick={onOpenPbn}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            title="Open de BestandsHub om spellen (PBN, LIN, DLM) te importeren"
          >
            <FolderInput className="w-3.5 h-3.5 text-emerald-700" />
            <span>Importeer Spel</span>
          </button>
        )}
        <button
          type="button"
          onClick={onNieuwSpel}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          Nieuwe Deal
        </button>
      </div>
    </header>
  );
}
