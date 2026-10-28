import type {
  Kaart,
  Kleur,
  Rang,
  SlagSpeelbeurt,
  SlagVoltooid,
  Speler,
} from '../types/play';

// Law 44: Sequence and Procedure of Play
// Law 44A: Lead to a Trick — any card may be led
// Law 44B: Subsequent Plays — each player plays in turn, 4 cards = 1 trick
// Law 44C: Requirement to Follow Suit — must follow suit if possible
// Law 44D: Inability to Follow Suit — may play any card if void in lead suit
// Law 44E: Tricks Containing Trumps — highest trump wins
// Law 44F: Tricks Not Containing Trumps — highest card of suit led wins
// Law 44G: Lead to Next Trick — winner of last trick leads next
// Bron: WBF Laws of Duplicate Bridge 2017, Law 44

const RANG_WAARDEN: Readonly<Record<Rang, number>> = {
  A: 14,
  K: 13,
  Q: 12,
  J: 11,
  T: 10,
  '9': 9,
  '8': 8,
  '7': 7,
  '6': 6,
  '5': 5,
  '4': 4,
  '3': 3,
  '2': 2,
};

const VOLGENDE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

/**
 * Berekent de numerieke rangwaarde conform Law 44.
 * Rangorde: A=14, K=13, Q=12, J=11, T=10, 9..2.
 */
export function rangWaarde(rang: Rang): number {
  return RANG_WAARDEN[rang];
}

/**
 * Controleert of een hand minimaal één kaart bevat in de opgegeven kleur.
 */
export function heeftKleur(hand: Kaart[], kleur: Kleur): boolean {
  return hand.some((k) => k.kleur === kleur);
}

/**
 * Controleert of de speler kan bekennen (volgen) in de voorgespeelde kleur.
 * // Law 44C: Requirement to Follow Suit
 */
export function kanVolgenMetKleur(hand: Kaart[], voorgespeeldeKleur: Kleur): boolean {
  return heeftKleur(hand, voorgespeeldeKleur);
}

/**
 * Valideert of het spelen van de gekozen kaart reglementair is conform Law 44C/D.
 *
 * // Law 44C: Requirement to Follow Suit — speler moet de voorgespeelde kleur bekennen indien voorradig.
 * // Law 44D: Inability to Follow Suit — indien renonce (void) in voorgespeelde kleur, mag elke kaart worden bijgespeeld.
 */
export function magKaartSpelen(
  hand: Kaart[],
  voorgespeeldeKleur: Kleur,
  kaart: Kaart
): boolean {
  if (kanVolgenMetKleur(hand, voorgespeeldeKleur)) {
    return kaart.kleur === voorgespeeldeKleur;
  }
  return true;
}

/**
 * Bepaalt de winnaar en winnende kaart van een slag conform Law 44E en 44F.
 *
 * // Law 44E: Tricks Containing Trumps — als er troef is gespeeld, wint de hoogste troef.
 * // Law 44F: Tricks Not Containing Trumps — indien geen troef, wint de hoogste kaart in de voorgespeelde kleur.
 */
export function determineSlagWinnaar(
  slag: {
    north: Kaart | null;
    south: Kaart | null;
    east: Kaart | null;
    west: Kaart | null;
  },
  voorgespeeldeKleur: Kleur,
  troef?: Kleur
): {
  winnaar: Speler;
  winnendeKaart: Kaart;
  reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef';
} {
  const spelers: Speler[] = ['north', 'south', 'east', 'west'];
  const gespeeld: Array<{ speler: Speler; kaart: Kaart }> = [];

  for (const s of spelers) {
    const k = slag[s];
    if (k !== null) {
      gespeeld.push({ speler: s, kaart: k });
    }
  }

  if (gespeeld.length === 0) {
    throw new Error('Geen kaarten gespeeld in deze slag');
  }

  // // Law 44E: Tricks Containing Trumps — highest trump wins
  if (troef) {
    const troeven = gespeeld.filter((g) => g.kaart.kleur === troef);
    if (troeven.length > 0) {
      let hoogste = troeven[0];
      for (let i = 1; i < troeven.length; i++) {
        if (rangWaarde(troeven[i].kaart.rang) > rangWaarde(hoogste.kaart.rang)) {
          hoogste = troeven[i];
        }
      }
      return {
        winnaar: hoogste.speler,
        winnendeKaart: hoogste.kaart,
        reden: 'hoogste_troef',
      };
    }
  }

  // // Law 44F: Tricks Not Containing Trumps — highest card of suit led wins
  const voorgespeeld = gespeeld.filter((g) => g.kaart.kleur === voorgespeeldeKleur);
  if (voorgespeeld.length === 0) {
    throw new Error('Geen kaarten gespeeld in de voorgespeelde kleur');
  }

  let hoogste = voorgespeeld[0];
  for (let i = 1; i < voorgespeeld.length; i++) {
    if (rangWaarde(voorgespeeld[i].kaart.rang) > rangWaarde(hoogste.kaart.rang)) {
      hoogste = voorgespeeld[i];
    }
  }

  return {
    winnaar: hoogste.speler,
    winnendeKaart: hoogste.kaart,
    reden: 'hoogste_voorgespeelde_kleur',
  };
}

/**
 * Bundelt 4 speelbeurten tot een SlagVoltooid object conform Law 44B.
 *
 * // Law 44B: Subsequent Plays — each player plays in turn, 4 cards = 1 trick.
 */
export function voltooideSlag(
  slagen: SlagSpeelbeurt[],
  troef?: Kleur
): SlagVoltooid {
  if (slagen.length !== 4) {
    throw new Error(`Een voltooide slag vereist exact 4 speelbeurten, ontvangen: ${slagen.length}`);
  }

  const voorgespeeldeKleur = slagen[0].kaart.kleur;

  const bieders: SlagVoltooid['bieders'] = {
    north: null,
    south: null,
    east: null,
    west: null,
  };

  for (const beurt of slagen) {
    bieders[beurt.speler] = beurt.kaart;
  }

  const { winnaar, winnendeKaart, reden } = determineSlagWinnaar(
    bieders,
    voorgespeeldeKleur,
    troef
  );

  return {
    bieders,
    voorgespeeldeKleur,
    troef,
    winnaar,
    winnendeKaart,
    reden,
  };
}

/**
 * Bepaalt de volgende speler in speelvolgorde conform Law 44B (met de klok mee).
 * // Law 44B: north -> east -> south -> west -> north.
 */
export function volgendeSpeler(speler: Speler): Speler {
  return VOLGENDE_SPELER_MAP[speler];
}
