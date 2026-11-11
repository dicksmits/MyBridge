import type { ReactElement } from 'react';
import { Rang, type Kaart } from '../types/cards';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  RANG_NEDERLANDS,
  isRodeKleur,
} from './bridgeConstants';
import { getStoredPreferences, type KaartSetOptie, type TaalOptie } from '../utils/playerPreferences';
import { getCardAssetPath } from '../utils/cardAssets';

export interface CardProps {
  kaart: Kaart;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  kaartSet?: KaartSetOptie;
  taal?: TaalOptie;
}

export function Card({
  kaart,
  size = 'md',
  onClick,
  selected = false,
  disabled = false,
  dimmed = false,
  kaartSet,
  taal,
}: CardProps): ReactElement {
  const isRood = isRodeKleur(kaart.kleur);
  const symbool = KLEUR_SYMBOLEN[kaart.kleur] || '♠';
  const rangKey = kaart.rang === ('T' as unknown as Rang) ? Rang.Tien : kaart.rang;
  const rangInfo = RANG_NEDERLANDS[rangKey] ?? {
    letter: String(kaart.rang),
    naam: String(kaart.rang),
  };

  const prefs = getStoredPreferences();
  const activeSet = kaartSet ?? prefs.kaartSet ?? 'set1-2color';
  const activeLanguage = taal ?? prefs.taal ?? 'nl';

  const assetPath = getCardAssetPath(kaart, activeSet, activeLanguage);

  const sizeClasses = {
    sm: 'w-7 h-10 text-xs rounded',
    md: 'w-10 h-14 text-sm rounded-md',
    lg: 'w-14 h-20 text-base rounded-lg',
  }[size];

  const colorClass = isRood ? 'text-red-600' : 'text-slate-900';

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled || !onClick}
      aria-label={`${rangInfo.naam} van ${KLEUR_NAMEN[kaart.kleur]}`}
      className={`relative inline-flex flex-col items-center justify-between bg-white border font-bold transition-all select-none shadow-xs overflow-hidden ${sizeClasses} ${colorClass} ${
        selected
          ? 'border-amber-500 ring-2 ring-amber-400 -translate-y-1'
          : 'border-slate-300 hover:border-slate-400'
      } ${
        dimmed ? 'opacity-40' : 'opacity-100'
      } ${
        disabled
          ? 'cursor-not-allowed'
          : onClick
          ? 'cursor-pointer hover:-translate-y-0.5'
          : 'cursor-default'
      }`}
    >
      <img
        src={assetPath}
        alt={`${rangInfo.naam} van ${KLEUR_NAMEN[kaart.kleur]}`}
        className="w-full h-full object-cover pointer-events-none absolute inset-0 z-10 rounded"
        onError={(e) => {
          // Soft fallback to CSS text layout if SVG image fails
          e.currentTarget.style.display = 'none';
        }}
      />

      {/* CSS Text Fallback (visible behind SVG or if SVG fails to load) */}
      <div className="w-full flex items-center justify-between leading-none p-1">
        <span className="font-mono tracking-tighter">{rangInfo.letter}</span>
        <span className="text-[10px] leading-none" aria-hidden="true">
          {symbool}
        </span>
      </div>
      <div className="text-center text-lg leading-none my-auto" aria-hidden="true">
        {symbool}
      </div>
      <div className="w-full flex items-center justify-between leading-none rotate-180 p-1">
        <span className="font-mono tracking-tighter">{rangInfo.letter}</span>
        <span className="text-[10px] leading-none" aria-hidden="true">
          {symbool}
        </span>
      </div>
    </button>
  );
}
