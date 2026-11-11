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

// ==========================================
// Contract-extractie functies (WBF Law 19, Law 22, Law 40)
// ==========================================

import type {
  Speler,
  BiedCall,
  Bod,
  BodKleur,
  BodNiveau,
  FinalContract,
} from '../types/bidding';

const SPELER_MAP: Readonly<Record<string, Speler>> = {
  n: 'north',
  north: 'north',
  noord: 'north',
  e: 'east',
  east: 'east',
  oost: 'east',
  s: 'south',
  south: 'south',
  zuid: 'south',
  w: 'west',
  west: 'west',
};

const KLEUR_CODE_MAP: Readonly<Record<string, BodKleur>> = {
  c: 'clubs',
  clubs: 'clubs',
  klaveren: 'clubs',
  d: 'diamonds',
  diamonds: 'diamonds',
  ruiten: 'diamonds',
  h: 'hearts',
  hearts: 'hearts',
  harten: 'hearts',
  s: 'spades',
  spades: 'spades',
  schoppen: 'spades',
  nt: 'notrump',
  sa: 'notrump',
  notrump: 'notrump',
  sansatout: 'notrump',
};

/**
 * Parset een afzonderlijke biedcall-string (bijv. "1C", "Pass", "Double", "Redouble" of "North: 1C").
 */
export function parseCall(call: string, defaultBieder: Speler = 'north'): BiedCall {
  let bieder = defaultBieder;
  let rawCall = call.trim();

  // Ondersteun "North: 1C" of "N: 1C"
  if (rawCall.includes(':')) {
    const [spelerPart, restPart] = rawCall.split(':', 2);
    const lookup = SPELER_MAP[spelerPart.trim().toLowerCase()];
    if (lookup) {
      bieder = lookup;
    }
    rawCall = restPart.trim();
  }

  const normalized = rawCall.toLowerCase();

  if (normalized === 'pass' || normalized === 'p' || normalized === 'pas') {
    return { callType: 'pass', bieder };
  }

  if (normalized === 'double' || normalized === 'd' || normalized === 'x') {
    return { callType: 'double', bieder };
  }

  if (normalized === 'redouble' || normalized === 'rd' || normalized === 'xx') {
    return { callType: 'redouble', bieder };
  }

  // Contractbod: bijv. "1C", "3NT", "7SA", "4H"
  const match = normalized.match(/^([1-7])\s*([a-z]+)$/);
  if (match) {
    const niveau = parseInt(match[1], 10) as BodNiveau;
    const kleurKey = match[2];
    const kleur = KLEUR_CODE_MAP[kleurKey];
    if (kleur) {
      const bod: Bod = { bieder, niveau, kleur };
      return { callType: 'bid', bieder, bod };
    }
  }

  throw new Error(`Ongeldige biedcall: "${call}"`);
}

/**
 * Controleert of de veiling voltooid is conform WBF Law 22.
 * // Law 22: Auction concluded — 3 consecutive passes after a call
 */
export function isContractCompleted(bids: BiedCall[]): boolean {
  if (bids.length < 4) {
    return false;
  }

  const last3 = bids.slice(-3);
  const last3ArePass = last3.every((b) => b.callType === 'pass');
  if (!last3ArePass) {
    return false;
  }

  // Er moet minstens één bod zijn uitgebracht voorafgaand aan de 3 passen
  const hadBid = bids.slice(0, -3).some((b) => b.callType === 'bid');
  return hadBid;
}

/**
 * Retourneert het laatste contractbod (exclusief passen, doubles en redoubles).
 */
export function getLastBid(bids: BiedCall[]): Bod | null {
  for (let i = bids.length - 1; i >= 0; i--) {
    if (bids[i].callType === 'bid' && bids[i].bod) {
      return bids[i].bod!;
    }
  }
  return null;
}

/**
 * Zoekt de laatste actie vóór de eerste van de 3 achtereenvolgende passen.
 * Bepaalt of het contract gedoubleerd of geredoubleerd is.
 */
export function getLastActionBeforeThreePasses(bids: BiedCall[]): BiedCall | null {
  if (!isContractCompleted(bids)) {
    return null;
  }
  return bids[bids.length - 4];
}

/**
 * Bepaalt de leider (declarer) conform WBF Law 40 / WBF Definitions:
 * De leider is de eerste speler van het winnende partnerschap die de speelsoort van het contract noemde.
 *
 * // Law 40: Partnership understandings — declarer determination
 */
export function determineDeclarer(
  bids: BiedCall[],
  contractSuit: BodKleur,
  partnerships: { ns: [Speler, Speler]; ew: [Speler, Speler] }
): Speler {
  const lastBid = getLastBid(bids);
  if (!lastBid) {
    throw new Error('Geen contractbod gevonden om leider te bepalen');
  }

  const isNs = partnerships.ns.includes(lastBid.bieder);
  const declaringSide = isNs ? partnerships.ns : partnerships.ew;

  // Zoek de eerste bieder van die partij die de troef/NT-kleur bood
  for (const call of bids) {
    if (
      call.callType === 'bid' &&
      call.bod &&
      call.bod.kleur === contractSuit &&
      declaringSide.includes(call.bieder)
    ) {
      return call.bieder;
    }
  }

  return lastBid.bieder;
}

/**
 * Extraheert het finale contract uit een voltooid biedverloop.
 *
 * // Law 19: Doubling and redoubling — affects scoring but not contract
 * // Law 22: Auction concluded — 3 consecutive passes after a call
 */
export function extractFinalContract(bids: BiedCall[]): FinalContract {
  if (!isContractCompleted(bids)) {
    throw new Error('Veiling is niet voltooid (vereist 3 opeenvolgende passen na een bod conform Law 22)');
  }

  const lastBid = getLastBid(bids);
  if (!lastBid) {
    throw new Error('Geen contractbod uitgebracht in deze veiling');
  }

  const lastAction = getLastActionBeforeThreePasses(bids);
  const isDouble = lastAction?.callType === 'double';
  const isRedouble = lastAction?.callType === 'redouble';

  const defaultPartnerships: { ns: [Speler, Speler]; ew: [Speler, Speler] } = {
    ns: ['north', 'south'],
    ew: ['east', 'west'],
  };

  const declarer = determineDeclarer(bids, lastBid.kleur, defaultPartnerships);

  return {
    bod: lastBid,
    declarer,
    isDouble,
    isRedouble,
    level: lastBid.niveau,
    suit: lastBid.kleur,
  };
}


