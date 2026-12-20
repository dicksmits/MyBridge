import { Kleur } from '../types/cards';
import { Kleur as BiedKleur } from '../types/bidding';
import type { KaartSetOptie } from './playerPreferences';

export type AnySuitOrNt = Kleur | BiedKleur | 'notrump' | 'sans_atout';

export function isFourColorDeck(kaartSet?: KaartSetOptie): boolean {
  return kaartSet === 'set2-4color' || kaartSet === 'set4-4color';
}

/**
 * Bepaalt de Tailwind tekstkleurklasse voor een kaartkleur of biedkleur,
 * afhankelijk van de gekozen 2-kleuren of 4-kleuren kaartset.
 */
export function getSuitColorClass(
  kleur: AnySuitOrNt | undefined,
  kaartSet?: KaartSetOptie
): string {
  const norm = kleur ? String(kleur).toLowerCase() : '';
  if (!norm || norm === 'sans_atout' || norm === 'notrump') {
    return 'text-slate-800 dark:text-slate-100';
  }

  const fourColor = isFourColorDeck(kaartSet);

  if (norm === 'hearts' || norm === 'harten') {
    return 'text-[#C81E1E] dark:text-red-400';
  }
  if (norm === 'diamonds' || norm === 'ruiten') {
    return fourColor
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-[#C81E1E] dark:text-red-400';
  }
  if (norm === 'clubs' || norm === 'klaveren') {
    return fourColor
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-slate-900 dark:text-slate-100';
  }
  // Schoppen
  return 'text-slate-900 dark:text-slate-100';
}

export function getSuitSymbol(kleur: AnySuitOrNt | undefined): string {
  if (!kleur) return '';
  const norm = String(kleur).toLowerCase();
  if (norm === 'spades' || norm === 'schoppen') return '♠';
  if (norm === 'hearts' || norm === 'harten') return '♥';
  if (norm === 'diamonds' || norm === 'ruiten') return '♦';
  if (norm === 'clubs' || norm === 'klaveren') return '♣';
  return 'SA';
}
