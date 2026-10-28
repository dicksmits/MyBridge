import {
  BodType,
  Kleur,
  type Bieding,
  type BiedContext,
  type BodLegaliteit,
} from '../types/bidding';

/**
 * Rangorde van de denominaties (kleuren en sans atout).
 * // Law 18E: rank of the denominations
 * The rank of the denominations, from lowest to highest, is:
 * clubs, diamonds, hearts, spades, no trump.
 */
const KLEUR_RANG_ORDE: Readonly<Record<Kleur, number>> = {
  [Kleur.Klaveren]: 0,
  [Kleur.Ruiten]: 1,
  [Kleur.Harten]: 2,
  [Kleur.Schoppen]: 3,
  [Kleur.SansAtout]: 4,
};

const VOLGORDE_VAN_KLEUREN: ReadonlyArray<Kleur> = [
  Kleur.Klaveren,
  Kleur.Ruiten,
  Kleur.Harten,
  Kleur.Schoppen,
  Kleur.SansAtout,
];

/**
 * Geeft de WBF-conforme rangorde van de speelsoorten terug van laag naar hoog.
 * // Law 18E: rank of the denominations
 */
export function getVolgordeVanKleuren(): Kleur[] {
  return [...VOLGORDE_VAN_KLEUREN];
}

/**
 * Controleert of een bod voldoende hoog is om een vorig bod te overtreffen.
 * // Law 18B: a bid supersedes a previous bid if it designates either the same
 * number of odd tricks in a higher-ranking denomination, or a greater number of
 * odd tricks in any denomination.
 * // Law 18C: a bid that does not supersede the previous bid is an insufficient bid.
 * // Law 18D: a bid that supersedes the previous bid is a sufficient bid.
 */
export function isBodHoogGenoeg(huidig: Bieding, vorige: Bieding): boolean {
  if (
    huidig.type !== BodType.Bod ||
    huidig.niveau === undefined ||
    huidig.kleur === undefined
  ) {
    return false;
  }

  if (
    vorige.type !== BodType.Bod ||
    vorige.niveau === undefined ||
    vorige.kleur === undefined
  ) {
    // Een geldig bod overtreft altijd een niet-contractbod (pas, double, redouble)
    return true;
  }

  // Vergelijk niveau (1-7)
  if (huidig.niveau > vorige.niveau) {
    return true;
  }
  if (huidig.niveau < vorige.niveau) {
    return false;
  }

  // Bij gelijk niveau: vergelijk denominatierang
  // // Law 18E: rank of the denominations
  return KLEUR_RANG_ORDE[huidig.kleur] > KLEUR_RANG_ORDE[vorige.kleur];
}

/**
 * Vindt het laatste contractbod (type === 'bod') in het biedverloop.
 */
function vindLaatsteContractBod(biedverloop: Bieding[]): Bieding | null {
  for (let i = biedverloop.length - 1; i >= 0; i--) {
    if (biedverloop[i].type === BodType.Bod) {
      return biedverloop[i];
    }
  }
  return null;
}

/**
 * Vindt de index van de laatste actie die geen pas was.
 */
function vindLaatsteNietPasIndex(biedverloop: Bieding[]): number {
  for (let i = biedverloop.length - 1; i >= 0; i--) {
    if (biedverloop[i].type !== BodType.Pas) {
      return i;
    }
  }
  return -1;
}

/**
 * Controleert de legaliteit van een voorgesteld bod in de gegeven veilingcontext.
 * // Law 18: bids, sufficient and insufficient bids
 * // Law 19A: double (only last preceding bid by opponent)
 * // Law 19B: redouble (only last preceding double by opponent)
 * // Law 36: inadmissible double or redouble
 */
export function checkBiedLegaliteit(bod: Bieding, context: BiedContext): BodLegaliteit {
  if (!context.isAanBod) {
    return 'illegal_bekent_plicht';
  }

  // // Law 17A / Law 18A: Pas is altijd toegestaan tijdens de veiling
  if (bod.type === BodType.Pas) {
    return 'legaal';
  }

  // Contractbod (1C t/m 7SA)
  if (bod.type === BodType.Bod) {
    if (
      bod.niveau === undefined ||
      bod.kleur === undefined ||
      bod.niveau < 1 ||
      bod.niveau > 7
    ) {
      return 'illegal_bekent_plicht';
    }

    const laatsteBod = vindLaatsteContractBod(context.biedverloop);
    if (!laatsteBod) {
      // Openingsbod: elk bod van niveau 1 t/m 7 is voldoende (Law 18D)
      return 'legaal';
    }

    // Exact hetzelfde bod herhalen is redundant
    if (bod.niveau === laatsteBod.niveau && bod.kleur === laatsteBod.kleur) {
      return 'redundant';
    }

    // // Law 18B & 18C: bod moet het eerdere bod overtreffen
    if (isBodHoogGenoeg(bod, laatsteBod)) {
      return 'legaal';
    }

    return 'onvoldoende';
  }

  // Double
  // // Law 19A: a player may double only the last preceding bid made by an opponent.
  // // Law 36A: inadmissible double must be cancelled.
  if (bod.type === BodType.Double) {
    if (context.isGedoubleerd || context.isRegedoubleerd) {
      return 'redundant';
    }

    const laatsteNietPasIndex = vindLaatsteNietPasIndex(context.biedverloop);
    if (laatsteNietPasIndex === -1) {
      // Er is nog geen bod gedaan om te dubbleren
      return 'illegal_bekent_plicht';
    }

    const laatsteCall = context.biedverloop[laatsteNietPasIndex];
    if (laatsteCall.type !== BodType.Bod) {
      return 'redundant';
    }

    // Afstand in beurten: 1 of 3 = tegenstander, 2 = partner
    const afstand = context.biedverloop.length - laatsteNietPasIndex;
    if (afstand % 2 === 0) {
      // Bod was van partner: dubbleren van partner is ontoelaatbaar (Law 19A / Law 36)
      return 'illegal_bekent_plicht';
    }

    return 'legaal';
  }

  // Redouble
  // // Law 19B: a player may redouble only the last preceding double made by an opponent.
  // // Law 36A: inadmissible redouble must be cancelled.
  if (bod.type === BodType.Redouble) {
    if (context.isRegedoubleerd) {
      return 'redundant';
    }

    if (!context.isGedoubleerd) {
      return 'illegal_bekent_plicht';
    }

    const laatsteNietPasIndex = vindLaatsteNietPasIndex(context.biedverloop);
    if (laatsteNietPasIndex === -1) {
      return 'illegal_bekent_plicht';
    }

    const laatsteCall = context.biedverloop[laatsteNietPasIndex];
    if (laatsteCall.type !== BodType.Double) {
      return 'illegal_bekent_plicht';
    }

    // De doubleer moet van een tegenstander zijn (afstand 1 of 3)
    const afstand = context.biedverloop.length - laatsteNietPasIndex;
    if (afstand % 2 === 0) {
      return 'illegal_bekent_plicht';
    }

    return 'legaal';
  }

  return 'illegal_bekent_plicht';
}

/**
 * Retourneert alle strikt legale biedingen in de huidige biedcontext.
 * Gebruikt door de biedmotor en UI om ontoelaatbare biedopties uit te sluiten.
 */
export function geefLegaleBiedingen(context: BiedContext): Bieding[] {
  if (!context.isAanBod) {
    return [];
  }

  const legaleBiedingen: Bieding[] = [];

  // Pas is altijd legaal
  const pasBod: Bieding = { type: BodType.Pas };
  if (checkBiedLegaliteit(pasBod, context) === 'legaal') {
    legaleBiedingen.push(pasBod);
  }

  // Double
  const dblBod: Bieding = { type: BodType.Double };
  if (checkBiedLegaliteit(dblBod, context) === 'legaal') {
    legaleBiedingen.push(dblBod);
  }

  // Redouble
  const rdblBod: Bieding = { type: BodType.Redouble };
  if (checkBiedLegaliteit(rdblBod, context) === 'legaal') {
    legaleBiedingen.push(rdblBod);
  }

  // Contractbiedingen: niveau 1 t/m 7, alle denominaties in rangorde
  // // Law 18B & 18E
  for (let niveau = 1; niveau <= 7; niveau++) {
    for (const kleur of VOLGORDE_VAN_KLEUREN) {
      const contractBod: Bieding = {
        type: BodType.Bod,
        niveau,
        kleur,
      };
      if (checkBiedLegaliteit(contractBod, context) === 'legaal') {
        legaleBiedingen.push(contractBod);
      }
    }
  }

  return legaleBiedingen;
}
