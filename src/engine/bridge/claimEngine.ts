/**
 * WBF Laws of Duplicate Bridge 2017 — Claim & Concession Engine
 *
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * // Law 69 (Concession of Tricks): A concession is an agreement to give remaining tricks to opponents.
 * // Law 70 (Contested Claim): Contested claims are adjudicated objectively by the DDS tournament director.
 * // Law 71 (Concession Cancelled): Concessions made under clear misconception can be cancelled.
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';

export type RobotClaimRedenCode =
  | 'top_winners_no_trump'
  | 'top_winners_trump_control'
  | 'concession';

export interface ClaimVerzoek {
  claimendeSpeler: Speler; // 'north' | 'south' | 'east' | 'west'
  geclaimdeSlagen: number; // Aantal geclaimde resterende slagen (0 t/m R)
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie; // 'schoppen' | 'harten' | 'ruiten' | 'klaveren' | 'sans_atout'
  aanZet: Speler;
  resterendeHanden: Deal;
  redenCode?: RobotClaimRedenCode;
  topKaarten?: Kaart[];
}

export interface ClaimEvaluatieResultaat {
  isGoedgekeurd: boolean;
  claimendeSpeler: Speler;
  geclaimdeSlagen: number;
  geaccepteerdeSlagen: number;
  ddsGarandeertSlagen: number;
  toelichting: string;
  reden: 'watertight_claim' | 'insufficient_tricks' | 'concession_accepted';
  eindSlagenNs: number;
  eindSlagenEw: number;
}

const RANG_WAARDE: Record<Rang, number> = {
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

const VOLGENDE_SPELER_MAP: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

function isNsSpeler(speler: Speler): boolean {
  return speler === 'north' || speler === 'south';
}

function bepaalSlagWinnaarLocal(
  slag: { speler: Speler; kaart: Kaart }[],
  troef: Denominatie
): Speler {
  const voorgespeeldeKleur = slag[0].kaart.kleur;
  let beste = slag[0];

  for (let i = 1; i < slag.length; i++) {
    const kandidaat = slag[i];
    const besteIsTroef = troef !== 'sans_atout' && beste.kaart.kleur === troef;
    const kandidaatIsTroef = troef !== 'sans_atout' && kandidaat.kaart.kleur === troef;

    if (kandidaatIsTroef && !besteIsTroef) {
      beste = kandidaat;
    } else if (kandidaatIsTroef && besteIsTroef) {
      if (RANG_WAARDE[kandidaat.kaart.rang] > RANG_WAARDE[beste.kaart.rang]) {
        beste = kandidaat;
      }
    } else if (!besteIsTroef && kandidaat.kaart.kleur === voorgespeeldeKleur) {
      if (RANG_WAARDE[kandidaat.kaart.rang] > RANG_WAARDE[beste.kaart.rang]) {
        beste = kandidaat;
      }
    }
  }

  return beste.speler;
}

function geefLegaleKaartenLocal(hand: Kaart[], voorgespeeldeKleur?: Kleur): Kaart[] {
  if (!voorgespeeldeKleur) return hand;
  const bekennend = hand.filter((k) => k.kleur === voorgespeeldeKleur);
  return bekennend.length > 0 ? bekennend : hand;
}

/**
 * Exacte Double Dummy Solver met Alpha-Beta Pruning voor R resterende slagen.
 * Berekent het exacte aantal resterende slagen dat Noord-Zuid kan garanderen.
 */
export function berekenExacteDoubleDummySlagen(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler
): number {
  function solve(
    curHanden: Record<Speler, Kaart[]>,
    curAanZet: Speler,
    curSlag: { speler: Speler; kaart: Kaart }[],
    alpha: number,
    beta: number
  ): number {
    if (curSlag.length === 4) {
      const winnaar = bepaalSlagWinnaarLocal(curSlag, troef);
      const nsPunt = isNsSpeler(winnaar) ? 1 : 0;
      const isLeeg = curHanden.north.length === 0;

      if (isLeeg) {
        return nsPunt;
      }

      return nsPunt + solve(curHanden, winnaar, [], alpha - nsPunt, beta - nsPunt);
    }

    const voorgespeeldeKleur = curSlag.length > 0 ? curSlag[0].kaart.kleur : undefined;
    const hand = curHanden[curAanZet] ?? [];
    const legaleKaarten = geefLegaleKaartenLocal(hand, voorgespeeldeKleur);

    if (legaleKaarten.length === 0) {
      return 0;
    }

    const isNs = isNsSpeler(curAanZet);

    if (isNs) {
      let maxVal = alpha;
      for (const k of legaleKaarten) {
        const nextHanden = {
          north: curHanden.north === hand ? hand.filter((c) => c !== k) : curHanden.north,
          east: curHanden.east === hand ? hand.filter((c) => c !== k) : curHanden.east,
          south: curHanden.south === hand ? hand.filter((c) => c !== k) : curHanden.south,
          west: curHanden.west === hand ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          maxVal,
          beta
        );
        if (val > maxVal) maxVal = val;
        if (maxVal >= beta) break;
      }
      return maxVal;
    } else {
      let minVal = beta;
      for (const k of legaleKaarten) {
        const nextHanden = {
          north: curHanden.north === hand ? hand.filter((c) => c !== k) : curHanden.north,
          east: curHanden.east === hand ? hand.filter((c) => c !== k) : curHanden.east,
          south: curHanden.south === hand ? hand.filter((c) => c !== k) : curHanden.south,
          west: curHanden.west === hand ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          alpha,
          minVal
        );
        if (val < minVal) minVal = val;
        if (minVal <= alpha) break;
      }
      return minVal;
    }
  }

  const R = (handen.north ?? []).length;
  return solve(handen, aanZet, [], -1, R + 1);
}

/**
 * Berekent het aantal gegarandeerde slagen voor 'NS' of 'EW' op een partiële deal.
 */
export function berekenGarandeerdeSlagen(
  resterendeHanden: Deal,
  troef: Denominatie,
  claimendePartij: 'NS' | 'EW',
  aanZet: Speler = 'north'
): number {
  const R = (resterendeHanden.north ?? []).length;
  if (R === 0) return 0;

  const ddsNsSlagen = berekenExacteDoubleDummySlagen(resterendeHanden, troef, aanZet);
  return claimendePartij === 'NS' ? ddsNsSlagen : R - ddsNsSlagen;
}

/**
 * Adjudiceert een claim/concessie verzoek conform WBF Law 68-71.
 */
export function evalueerClaim(verzoek: ClaimVerzoek): ClaimEvaluatieResultaat {
  const {
    claimendeSpeler,
    geclaimdeSlagen,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
  } = verzoek;

  const isNs = isNsSpeler(claimendeSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';
  const R = (resterendeHanden[claimendeSpeler] ?? []).length;

  // Law 69: Concession of Tricks
  if (geclaimdeSlagen <= 0) {
    const eindNs = isNs ? reedsBehaaldeSlagen.ns : reedsBehaaldeSlagen.ns + R;
    const eindEw = isNs ? reedsBehaaldeSlagen.ew + R : reedsBehaaldeSlagen.ew;
    return {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen: 0,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen: 0,
      toelichting: `Concessie geaccepteerd (Law 69): Speler ${claimendeSpeler.toUpperCase()} staat alle resterende ${R} slagen af aan de tegenpartij.`,
      reden: 'concession_accepted',
      eindSlagenNs: eindNs,
      eindSlagenEw: eindEw,
    };
  }

  const ddsGarandeertSlagen = berekenGarandeerdeSlagen(resterendeHanden, troef, claimendePartij, aanZet);

  if (geclaimdeSlagen <= ddsGarandeertSlagen) {
    // Law 68A & Law 70: Waterdichte claim
    const geaccepteerdeSlagen = geclaimdeSlagen;
    const nsBonus = isNs ? geaccepteerdeSlagen : R - geaccepteerdeSlagen;
    const ewBonus = isNs ? R - geaccepteerdeSlagen : geaccepteerdeSlagen;

    return {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen,
      ddsGarandeertSlagen,
      toelichting: `Claim goedgekeurd (Law 68A/70): DDS-adjudicator bevestigt dat ${claimendePartij} gegarandeerd minstens ${geclaimdeSlagen} van de ${R} resterende slagen haalt.`,
      reden: 'watertight_claim',
      eindSlagenNs: reedsBehaaldeSlagen.ns + nsBonus,
      eindSlagenEw: reedsBehaaldeSlagen.ew + ewBonus,
    };
  } else {
    // Law 70: Contested claim - insufficient tricks
    return {
      isGoedgekeurd: false,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen,
      toelichting: `Claim afgewezen (Law 70): DDS-adjudicator stelt vast dat de verdediging onder optimale tegenweer nog minstens ${R - ddsGarandeertSlagen} slagen kan incasseren (${claimendePartij} haalt max ${ddsGarandeertSlagen} slagen).`,
      reden: 'insufficient_tricks',
      eindSlagenNs: reedsBehaaldeSlagen.ns,
      eindSlagenEw: reedsBehaaldeSlagen.ew,
    };
  }
}

const PARTNER_SPELER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

/**
 * Controleert Single-Dummy (zonder "glazen bol") of de bekende hand(en) van de claimende robot
 * daadwerkelijk over voldoende onverslaanbare topkaarten en troefcontrole beschikken om alle R
 * resterende slagen van bovenaf te incasseren zonder op een snit of gunstige zitsel-gok te rekenen.
 */
function evalueerSingleDummyTopKaarten(opties: {
  robotSpeler: Speler;
  leider?: Speler;
  troef: Denominatie;
  resterendeHanden: Deal;
  R: number;
}): { isWaterdicht: boolean; topKaarten: Kaart[]; redenCode: RobotClaimRedenCode } {
  const { robotSpeler, leider, troef, resterendeHanden, R } = opties;
  const isNs = isNsSpeler(robotSpeler);
  const partner = PARTNER_SPELER_MAP[robotSpeler];
  const [opp1, opp2]: [Speler, Speler] = isNs ? ['east', 'west'] : ['north', 'south'];

  const isVerdediger = leider !== undefined && isNsSpeler(leider) !== isNs;

  // Een leider ziet eigen hand + dummy; een verdediger kan voor een topkaart-claim alleen op eigen hand bouwen
  const bekendeClaimKaarten: Kaart[] = isVerdediger
    ? [...(resterendeHanden[robotSpeler] ?? [])]
    : [...(resterendeHanden[robotSpeler] ?? []), ...(resterendeHanden[partner] ?? [])];

  const tegenstanderKaarten: Kaart[] = [
    ...(resterendeHanden[opp1] ?? []),
    ...(resterendeHanden[opp2] ?? []),
  ];

  // Controleer troefcontrole indien er een troefkleur is
  if (troef !== 'sans_atout') {
    const vijandTroeven = tegenstanderKaarten.filter((k) => k.kleur === troef);
    if (vijandTroeven.length > 0) {
      const hoogsteVijandTroef = Math.max(...vijandTroeven.map((k) => RANG_WAARDE[k.rang]));
      const eigenMasterTroeven = bekendeClaimKaarten.filter(
        (k) => k.kleur === troef && RANG_WAARDE[k.rang] > hoogsteVijandTroef
      );
      // Als de tegenpartij nog troeven heeft die niet allemaal van bovenaf met hogere troeven
      // getrokken kunnen worden (zelfs als ze 100% bij één tegenstander zitten), is er geen single-dummy zekerheid
      if (eigenMasterTroeven.length < vijandTroeven.length) {
        return {
          isWaterdicht: false,
          topKaarten: [],
          redenCode: 'top_winners_trump_control',
        };
      }
    }
  }

  const topKaarten: Kaart[] = [];
  let gegarandeerdeWinnaars = 0;

  for (const kleur of ALLE_KLEUREN) {
    const eigenInKleur = bekendeClaimKaarten
      .filter((k) => k.kleur === kleur)
      .sort((a, b) => RANG_WAARDE[b.rang] - RANG_WAARDE[a.rang]);

    if (eigenInKleur.length === 0) continue;

    const vijandInKleur = tegenstanderKaarten.filter((k) => k.kleur === kleur);
    const hoogsteVijandRang =
      vijandInKleur.length > 0
        ? Math.max(...vijandInKleur.map((k) => RANG_WAARDE[k.rang]))
        : 0;

    const masterKaarten = eigenInKleur.filter((k) => RANG_WAARDE[k.rang] > hoogsteVijandRang);

    if (masterKaarten.length > 0) {
      // Als we genoeg topkaarten hebben om ALLE vijandelijke kaarten in deze kleur te vangen
      // (zelfs in het slechtste geval dat één tegenstander ze allemaal vasthoudt), zijn ook
      // de resterende vrijgespeelde lengtekaarten in deze kleur onverslaanbaar.
      // Let op: als een enkele hand in een partner-combinatie maximaal min(eigenHand, partnerHand)
      // kaarten in één kleur kan incasseren, bewaakt DDS hierna eventuele blokkades.
      if (masterKaarten.length >= vijandInKleur.length) {
        topKaarten.push(...eigenInKleur);
        gegarandeerdeWinnaars += eigenInKleur.length;
      } else {
        topKaarten.push(...masterKaarten);
        gegarandeerdeWinnaars += masterKaarten.length;
      }
    }
  }

  // Bij een troefcontract tellen vrije troeven (nadat vijandelijke troeven getrokken zijn) ook mee
  const redenCode: RobotClaimRedenCode =
    troef === 'sans_atout' ? 'top_winners_no_trump' : 'top_winners_trump_control';

  if (gegarandeerdeWinnaars < R || topKaarten.length === 0) {
    return {
      isWaterdicht: false,
      topKaarten: [],
      redenCode,
    };
  }

  return {
    isWaterdicht: true,
    topKaarten: topKaarten.slice(0, Math.max(R, topKaarten.length)),
    redenCode,
  };
}

/**
 * // Law 68A (Claim of Tricks): Controleert of een robot-speler op een geldig moment
 * tussen twee slagen (2 <= R <= 6) een 100% waterdichte Single-Dummy + DDS claim kan indienen.
 */
export function detecteerRobotClaim(opties: {
  robotSpeler: Speler;
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie;
  aanZet: Speler;
  resterendeHanden: Deal;
  leider?: Speler;
  mensPositie?: Speler;
  huidigeSlagLengte?: number;
}): ClaimVerzoek | null {
  const {
    robotSpeler,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
    leider,
    huidigeSlagLengte,
  } = opties;

  // a) Alleen tussen twee slagen in en alleen wanneer er 2 t/m 6 slagen resteren
  if (huidigeSlagLengte !== undefined && huidigeSlagLengte !== 0) {
    return null;
  }

  const R = (resterendeHanden[robotSpeler] ?? []).length;
  if (R < 2 || R > 6) {
    return null;
  }

  const isNs = isNsSpeler(robotSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';

  // b) De claimende partij moet aan slag zijn; een robot-tegenspeler claimt alleen als hij zelf aan slag is.
  // Geen ongevraagde robot-concessie wanneer een andere speler (zoals de menselijke leider) alle slagen maakt.
  if (isNsSpeler(aanZet) !== isNs) {
    return null;
  }
  if (leider !== undefined && isNsSpeler(leider) !== isNs && aanZet !== robotSpeler) {
    return null;
  }

  // c) Single-Dummy bewijs: controleer topkaarten en troefcontrole zonder glazen bol
  const singleDummy = evalueerSingleDummyTopKaarten({
    robotSpeler,
    leider,
    troef,
    resterendeHanden,
    R,
  });
  if (!singleDummy.isWaterdicht) {
    return null;
  }

  // d) DDS-vangnet op de daadwerkelijke verdeling (bewijst dat er geen blokkade of overname-dwang is)
  const ddsGarandeertSlagen = berekenGarandeerdeSlagen(
    resterendeHanden,
    troef,
    claimendePartij,
    aanZet
  );
  if (ddsGarandeertSlagen !== R) {
    return null;
  }

  // e) Anti-snit ("Glazen Bol") vangnet: zelfs als de twee vijandelijke handen volledig
  // met elkaar worden verwisseld, moet DDS nog steeds alle R slagen garanderen.
  const [opp1, opp2]: [Speler, Speler] = isNs ? ['east', 'west'] : ['north', 'south'];
  const geswapteDeal: Deal = {
    ...resterendeHanden,
    [opp1]: resterendeHanden[opp2],
    [opp2]: resterendeHanden[opp1],
  };
  const ddsNaSwap = berekenGarandeerdeSlagen(geswapteDeal, troef, claimendePartij, aanZet);
  if (ddsNaSwap !== R) {
    return null;
  }

  return {
    claimendeSpeler: robotSpeler,
    geclaimdeSlagen: R,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
    redenCode: singleDummy.redenCode,
    topKaarten: singleDummy.topKaarten,
  };
}

/**
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * Berekent het aantal resterende slagen in het spel op basis van reeds voltooide slagen.
 * @param reedsGespeeldeSlagen Aantal reeds voltooide slagen (0 t/m 13) of slagenstand { nz, ow }.
 * @returns Aantal resterende slagen (0 t/m 13).
 */
export function berekenResterendeSlagen(
  reedsGespeeldeSlagen: number | { nz: number; ow: number }
): number {
  const gespeeld =
    typeof reedsGespeeldeSlagen === 'number'
      ? reedsGespeeldeSlagen
      : reedsGespeeldeSlagen.nz + reedsGespeeldeSlagen.ow;
  return Math.max(0, Math.min(13, 13 - gespeeld));
}
