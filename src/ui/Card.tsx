import type { ReactElement } from 'react';
import { Rang, type Kaart } from '../types/cards';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  RANG_NEDERLANDS,
  isRodeKleur,
} from './bridgeConstants';

interface CardProps {
  kaart: Kaart;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
}

export function Card({
  kaart,
  size = 'md',
  onClick,
  selected = false,
  disabled = false,
}: CardProps): ReactElement {
  const isRood = isRodeKleur(kaart.kleur);
  const symbool = KLEUR_SYMBOLEN[kaart.kleur] || '♠';
  const rangKey = kaart.rang === ('T' as unknown as Rang) ? Rang.Tien : kaart.rang;
  const rangInfo = RANG_NEDERLANDS[rangKey] ?? {
    letter: String(kaart.rang),
    naam: String(kaart.rang),
  };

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
      className={`relative inline-flex flex-col items-center justify-between p-1 bg-white border font-bold transition-all select-none shadow-xs ${sizeClasses} ${colorClass} ${
        selected
          ? 'border-amber-500 ring-2 ring-amber-400 -translate-y-1'
          : 'border-slate-300 hover:border-slate-400'
      } ${
        disabled
          ? 'opacity-35 cursor-not-allowed'
          : onClick
          ? 'cursor-pointer hover:-translate-y-0.5'
          : 'cursor-default'
      }`}
    >
      <div className="w-full flex items-center justify-between leading-none">
        <span className="font-mono tracking-tighter">{rangInfo.letter}</span>
        <span className="text-[10px] leading-none" aria-hidden="true">
          {symbool}
        </span>
      </div>
      <div className="text-center text-lg leading-none my-auto" aria-hidden="true">
        {symbool}
      </div>
      <div className="w-full flex items-center justify-between leading-none rotate-180">
        <span className="font-mono tracking-tighter">{rangInfo.letter}</span>
        <span className="text-[10px] leading-none" aria-hidden="true">
          {symbool}
        </span>
      </div>
    </button>
  );
}
