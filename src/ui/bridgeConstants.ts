import { Kleur, Rang, type Kaart } from '../types/cards';

export const KLEUR_SYMBOLEN: Record<Kleur, string> = {
  [Kleur.Schoppen]: '♠',
  [Kleur.Harten]: '♥',
  [Kleur.Ruiten]: '♦',
  [Kleur.Klaveren]: '♣',
};

export const KLEUR_NAMEN: Record<Kleur, string> = {
  [Kleur.Schoppen]: 'Schoppen',
  [Kleur.Harten]: 'Harten',
  [Kleur.Ruiten]: 'Ruiten',
  [Kleur.Klaveren]: 'Klaveren',
};

export const RANG_NEDERLANDS: Record<Rang, { letter: string; naam: string }> = {
  [Rang.Aas]: { letter: 'A', naam: 'Aas' },
  [Rang.Heer]: { letter: 'H', naam: 'Heer' },
  [Rang.Vrouw]: { letter: 'V', naam: 'Vrouw' },
  [Rang.Boer]: { letter: 'B', naam: 'Boer' },
  [Rang.Tien]: { letter: '10', naam: 'Tien' },
  [Rang.Negen]: { letter: '9', naam: 'Negen' },
  [Rang.Acht]: { letter: '8', naam: 'Acht' },
  [Rang.Zeven]: { letter: '7', naam: 'Zeven' },
  [Rang.Zes]: { letter: '6', naam: 'Zes' },
  [Rang.Vijf]: { letter: '5', naam: 'Vijf' },
  [Rang.Vier]: { letter: '4', naam: 'Vier' },
  [Rang.Drie]: { letter: '3', naam: 'Drie' },
  [Rang.Twee]: { letter: '2', naam: 'Twee' },
};

export const RANG_VOLGORDE: Record<Rang, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

export const KLEUR_VOLGORDE: Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

export function isRodeKleur(kleur: Kleur): boolean {
  return kleur === Kleur.Harten || kleur === Kleur.Ruiten;
}

export function sorteerKaarten(kaarten: readonly Kaart[]): Kaart[] {
  return [...kaarten].sort((a, b) => {
    const kleurDiff =
      KLEUR_VOLGORDE.indexOf(a.kleur) - KLEUR_VOLGORDE.indexOf(b.kleur);
    if (kleurDiff !== 0) {
      return kleurDiff;
    }
    return RANG_VOLGORDE[b.rang] - RANG_VOLGORDE[a.rang];
  });
}
