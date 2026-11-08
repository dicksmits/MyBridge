/**
 * Berekening van het optimale contract en maakbare contracten op basis van de
 * Double Dummy Solver (DDS) matrix conform WBF Laws of Duplicate Bridge 2017 (Law 77 & 78).
 */

import { Kleur, type Deal, type Speler } from '../types/cards';
import type { BodKleur, FinalContract } from '../types/bidding';
import type { Vulnerability } from '../types/dealer';
import type { Denominatie, DoubleDummyResultaat } from '../types/double-dummy';
import { berekenDoubleDummySlagen } from './double-dummy';
import { calculateScore } from './scoring';

export type Partij = 'Noord-Zuid' | 'Oost-West';
export type SpelerWindrichting = 'Noord' | 'Oost' | 'Zuid' | 'West';

export const DENOMINATIE_INFO: Record<
  Denominatie,
  { symbool: string; naam: string; bodKleur: BodKleur }
> = {
  [Kleur.Schoppen]: { symbool: '♠', naam: 'Schoppen', bodKleur: 'spades' },
  [Kleur.Harten]: { symbool: '♥', naam: 'Harten', bodKleur: 'hearts' },
  [Kleur.Ruiten]: { symbool: '♦', naam: 'Ruiten', bodKleur: 'diamonds' },
  [Kleur.Klaveren]: { symbool: '♣', naam: 'Klaveren', bodKleur: 'clubs' },
  sans_atout: { symbool: 'SA', naam: 'Sans Atout', bodKleur: 'notrump' },
};

export const DENOMINATIES_VOLGORDE: readonly Denominatie[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
  'sans_atout',
];

const SPELER_EN_TO_NL: Record<Speler, SpelerWindrichting> = {
  north: 'Noord',
  south: 'Zuid',
  east: 'Oost',
  west: 'West',
};

export interface MaakbaarContract {
  partij: Partij;
  denominatie: Denominatie;
  symbool: string;
  naam: string;
  leider: SpelerWindrichting;
  leiderEn: Speler;
  slagen: number; // 0..13
  niveau: number; // 0 als slagen < 7; 1..7 als slagen >= 7
  isMaakbaar: boolean;
  contractTekst: string; // bijv. "4♥ door Noord", "-" als slagen < 7
  score: number; // Officiële Law 77/78 duplicate bridge score
}

export interface PartijOptimaalContract {
  partij: Partij;
  besteContract: MaakbaarContract | null;
  samenvatting: string; // bijv. "4♥ door Noord (10 slagen, +620)" of "Geen contract maakbaar (< 7 slagen)"
  contractenPerKleur: Record<Denominatie, MaakbaarContract>;
}

export interface AlgemeenOptimum {
  partij: Partij | 'Niemand';
  contractTekst: string;
  score: number;
  samenvatting: string;
}

export interface DealOptimaalResultaat {
  noordZuid: PartijOptimaalContract;
  oostWest: PartijOptimaalContract;
  algemeenOptimum: AlgemeenOptimum;
}

/**
 * Evalueert de maximaal maakbare contracten voor een partij (Noord-Zuid of Oost-West)
 * over alle 5 denominaties (♠, ♥, ♦, ♣, SA) conform WBF Law 77 scoring.
 */
function evalueerPartijContracten(
  dd: DoubleDummyResultaat,
  partij: Partij,
  kwetsbaarheid: Vulnerability
): PartijOptimaalContract {
  const spelers: readonly Speler[] =
    partij === 'Noord-Zuid' ? ['north', 'south'] : ['east', 'west'];

  const contractenPerKleur = {} as Record<Denominatie, MaakbaarContract>;
  const maakbareLijst: MaakbaarContract[] = [];

  for (const denom of DENOMINATIES_VOLGORDE) {
    const info = DENOMINATIE_INFO[denom];

    // Bepaal welke partner de meeste slagen haalt
    let besteSpeler = spelers[0];
    let maxSlagen = dd.slagen[spelers[0]][denom];

    if (dd.slagen[spelers[1]][denom] > maxSlagen) {
      maxSlagen = dd.slagen[spelers[1]][denom];
      besteSpeler = spelers[1];
    }

    const isMaakbaar = maxSlagen >= 7;
    const niveau = isMaakbaar ? maxSlagen - 6 : 0;
    const leiderNl = SPELER_EN_TO_NL[besteSpeler];

    let score = 0;
    let contractTekst = '-';

    if (isMaakbaar && niveau >= 1 && niveau <= 7) {
      contractTekst = `${niveau}${info.symbool} door ${leiderNl}`;
      const contractObj: FinalContract = {
        bod: {
          bieder: besteSpeler,
          niveau: niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7,
          kleur: info.bodKleur,
        },
        declarer: besteSpeler,
        level: niveau,
        suit: info.bodKleur,
        isDouble: false,
        isRedouble: false,
      };

      try {
        const scoreObj = calculateScore(contractObj, maxSlagen, kwetsbaarheid);
        score = scoreObj.score;
      } catch {
        score = 0;
      }
    }

    const mc: MaakbaarContract = {
      partij,
      denominatie: denom,
      symbool: info.symbool,
      naam: info.naam,
      leider: leiderNl,
      leiderEn: besteSpeler,
      slagen: maxSlagen,
      niveau,
      isMaakbaar,
      contractTekst,
      score,
    };

    contractenPerKleur[denom] = mc;
    if (isMaakbaar) {
      maakbareLijst.push(mc);
    }
  }

  if (maakbareLijst.length === 0) {
    return {
      partij,
      besteContract: null,
      samenvatting: `Geen contract maakbaar (< 7 slagen)`,
      contractenPerKleur,
    };
  }

  // Sorteer op hoogste score; bij gelijke score op hoogste denominatie (SA > ♠ > ♥ > ♦ > ♣)
  const denomRangorde: Record<Denominatie, number> = {
    sans_atout: 5,
    [Kleur.Schoppen]: 4,
    [Kleur.Harten]: 3,
    [Kleur.Ruiten]: 2,
    [Kleur.Klaveren]: 1,
  };

  maakbareLijst.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return denomRangorde[b.denominatie] - denomRangorde[a.denominatie];
  });

  const besteContract = maakbareLijst[0];
  const samenvatting = `${besteContract.contractTekst} (${besteContract.slagen} slagen, +${besteContract.score})`;

  return {
    partij,
    besteContract,
    samenvatting,
    contractenPerKleur,
  };
}

/**
 * Berekent het optimale contract voor zowel Noord-Zuid als Oost-West en
 * het algemene optimum van de deal op basis van een Double Dummy Solver matrix.
 */
export function bepaalOptimaalContract(
  dd: DoubleDummyResultaat,
  kwetsbaarheid: Vulnerability = 'None'
): DealOptimaalResultaat {
  const noordZuid = evalueerPartijContracten(dd, 'Noord-Zuid', kwetsbaarheid);
  const oostWest = evalueerPartijContracten(dd, 'Oost-West', kwetsbaarheid);

  let algemeenOptimum: AlgemeenOptimum;

  if (!noordZuid.besteContract && !oostWest.besteContract) {
    algemeenOptimum = {
      partij: 'Niemand',
      contractTekst: 'Rondgepast',
      score: 0,
      samenvatting: 'Rondgepast / Geen contract maakbaar',
    };
  } else if (!oostWest.besteContract && noordZuid.besteContract) {
    algemeenOptimum = {
      partij: 'Noord-Zuid',
      contractTekst: noordZuid.besteContract.contractTekst,
      score: noordZuid.besteContract.score,
      samenvatting: `Optimaal contract: ${noordZuid.samenvatting}`,
    };
  } else if (!noordZuid.besteContract && oostWest.besteContract) {
    algemeenOptimum = {
      partij: 'Oost-West',
      contractTekst: oostWest.besteContract.contractTekst,
      score: oostWest.besteContract.score,
      samenvatting: `Optimaal contract: ${oostWest.samenvatting}`,
    };
  } else {
    // Beide partijen hebben maakbare opties: vergelijk de duplicate score
    const nzScore = noordZuid.besteContract!.score;
    const owScore = oostWest.besteContract!.score;

    if (nzScore >= owScore) {
      algemeenOptimum = {
        partij: 'Noord-Zuid',
        contractTekst: noordZuid.besteContract!.contractTekst,
        score: nzScore,
        samenvatting: `Optimaal contract: ${noordZuid.samenvatting}`,
      };
    } else {
      algemeenOptimum = {
        partij: 'Oost-West',
        contractTekst: oostWest.besteContract!.contractTekst,
        score: owScore,
        samenvatting: `Optimaal contract: ${oostWest.samenvatting}`,
      };
    }
  }

  return {
    noordZuid,
    oostWest,
    algemeenOptimum,
  };
}

/**
 * Berekent het optimale contract rechtstreeks vanuit een Deal.
 */
export function bepaalOptimaalContractVanDeal(
  deal: Deal,
  kwetsbaarheid: Vulnerability = 'None'
): DealOptimaalResultaat {
  const dd = berekenDoubleDummySlagen(deal);
  return bepaalOptimaalContract(dd, kwetsbaarheid);
}
