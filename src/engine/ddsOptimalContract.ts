/**
 * Berekening van het optimale contract en maakbare contracten op basis van de
 * Double Dummy Solver (DDS) matrix conform WBF Laws of Duplicate Bridge 2017 (Law 77 & 78).
 */

import { Kleur, type Deal, type Speler } from '../types/cards';
import type { BodKleur, FinalContract } from '../types/bidding';
import type { Vulnerability } from '../types/dealer';
import type { Denominatie, DoubleDummyResultaat } from '../types/double-dummy';
import {
  berekenDoubleDummySlagen,
  berekenGedetailleerdeParVanMatrix,
} from './double-dummy';
import { calculateScore } from './scoring';
import { formatWindrichting } from '../i18n/bridgeFormat';
import type { OndersteundeTaal } from '../i18n';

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

export interface ParOptimumContractInfo {
  niveau: number;
  denominatie: Denominatie;
  leiderEn: Speler;
  partij: 'NS' | 'EW';
  isDouble: boolean;
  slagen: number;
  tricksDiff: number;
  scoreNs: number;
  contractTekst: string;
}

export interface AlgemeenOptimum {
  partij: Partij | 'Niemand';
  contractTekst: string;
  score: number; // Positief getal vanuit winnende partij (of NZ bij >= 0); zie parScoreNs voor exact NZ-teken
  parScoreNs: number; // Exacte Par-score vanuit NZ-perspectief (+ of -)
  isOffer: boolean;
  isRondgepast: boolean;
  parContracten: readonly ParOptimumContractInfo[];
  samenvatting: string;
}

export interface DealOptimaalResultaat {
  noordZuid: PartijOptimaalContract;
  oostWest: PartijOptimaalContract;
  algemeenOptimum: AlgemeenOptimum;
}

function getDenomSymboolPerTaal(denom: Denominatie, taal: OndersteundeTaal): string {
  if (denom === 'sans_atout') {
    return taal === 'en' ? 'NT' : 'SA';
  }
  return DENOMINATIE_INFO[denom].symbool;
}

function getDoorWoordPerTaal(taal: OndersteundeTaal): string {
  if (taal === 'en') return 'by';
  if (taal === 'fr') return 'par';
  return 'door';
}

export function formatMaakbaarContractTekst(
  mc: MaakbaarContract,
  taal: OndersteundeTaal = 'nl'
): string {
  if (!mc.isMaakbaar || mc.niveau < 1) return '-';
  const sym = getDenomSymboolPerTaal(mc.denominatie, taal);
  const door = getDoorWoordPerTaal(taal);
  const leiderNaam = formatWindrichting(mc.leiderEn, taal, { volledig: true });
  return `${mc.niveau}${sym} ${door} ${leiderNaam}`;
}

export function formatPartijOptimumSamenvatting(
  partijOpt: PartijOptimaalContract,
  taal: OndersteundeTaal = 'nl'
): string {
  const c = partijOpt.besteContract;
  if (!c) {
    if (taal === 'en') return 'No makeable contract (< 7 tricks)';
    if (taal === 'fr') return 'Aucun contrat faisable (< 7 levées)';
    return 'Geen contract maakbaar (< 7 slagen)';
  }
  const tekst = formatMaakbaarContractTekst(c, taal);
  const slagenWoord =
    taal === 'en' ? 'tricks' : taal === 'fr' ? 'levées' : 'slagen';
  return `${tekst} (${c.slagen} ${slagenWoord}, +${c.score})`;
}

export function formatParContractKort(
  info: ParOptimumContractInfo,
  taal: OndersteundeTaal = 'nl'
): string {
  const sym = getDenomSymboolPerTaal(info.denominatie, taal);
  const dbl = info.isDouble ? 'X' : '';
  const door = getDoorWoordPerTaal(taal);
  const leider = formatWindrichting(info.leiderEn, taal, { volledig: true });
  const diffStr =
    info.tricksDiff > 0
      ? ` +${info.tricksDiff}`
      : info.tricksDiff < 0
        ? ` ${info.tricksDiff}`
        : '';
  return `${info.niveau}${sym}${dbl}${diffStr} ${door} ${leider}`;
}

export function formatParOptimumSamenvatting(
  opt: AlgemeenOptimum,
  taal: OndersteundeTaal = 'nl'
): string {
  if (opt.isRondgepast || opt.parContracten.length === 0) {
    if (taal === 'en') return 'Passed out / No makeable contract (0)';
    if (taal === 'fr') return 'Passe générale / Aucun contrat faisable (0)';
    return 'Rondgepast / Geen contract maakbaar (0)';
  }
  const primair = opt.parContracten[0];
  const contractStr = formatParContractKort(primair, taal);
  const scoreStr = opt.parScoreNs > 0 ? `+${opt.parScoreNs}` : `${opt.parScoreNs}`;
  const partijKort = taal === 'fr' ? 'NS' : taal === 'en' ? 'NS' : 'NZ';
  return `${contractStr} (${scoreStr} ${partijKort})`;
}

/**
 * Evalueert de maximaal maakbare contracten voor een partij (Noord-Zuid of Oost-West)
 * over alle 5 denominaties (♠, ♥, ♦, ♣, SA) conform WBF Law 77 scoring.
 */
function evalueerPartijContracten(
  dd: DoubleDummyResultaat,
  partij: Partij,
  kwetsbaarheid: Vulnerability,
  taal: OndersteundeTaal = 'nl'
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
      const sym = getDenomSymboolPerTaal(denom, taal);
      const door = getDoorWoordPerTaal(taal);
      const leiderNaam = formatWindrichting(besteSpeler, taal, { volledig: true });
      contractTekst = `${niveau}${sym} ${door} ${leiderNaam}`;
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
    const geenTekst =
      taal === 'en'
        ? 'No makeable contract (< 7 tricks)'
        : taal === 'fr'
          ? 'Aucun contrat faisable (< 7 levées)'
          : 'Geen contract maakbaar (< 7 slagen)';
    return {
      partij,
      besteContract: null,
      samenvatting: geenTekst,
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
  const slagenWoord =
    taal === 'en' ? 'tricks' : taal === 'fr' ? 'levées' : 'slagen';
  const samenvatting = `${besteContract.contractTekst} (${besteContract.slagen} ${slagenWoord}, +${besteContract.score})`;

  return {
    partij,
    besteContract,
    samenvatting,
    contractenPerKleur,
  };
}

/**
 * Berekent het optimale contract voor Noord-Zuid, Oost-West en het echte
 * Minimax Par-resultaat (inclusief offers en kwetsbaarheid) van de deal.
 */
export function bepaalOptimaalContract(
  dd: DoubleDummyResultaat,
  kwetsbaarheid: Vulnerability = 'None',
  taal: OndersteundeTaal = 'nl'
): DealOptimaalResultaat {
  const noordZuid = evalueerPartijContracten(dd, 'Noord-Zuid', kwetsbaarheid, taal);
  const oostWest = evalueerPartijContracten(dd, 'Oost-West', kwetsbaarheid, taal);
  const par = berekenGedetailleerdeParVanMatrix(dd, kwetsbaarheid);

  const parContracten: ParOptimumContractInfo[] = par.details.map((d) => {
    const sym = getDenomSymboolPerTaal(d.denom, taal);
    const dbl = d.isDouble ? 'X' : '';
    const diffStr =
      d.tricksDiff > 0
        ? ` +${d.tricksDiff}`
        : d.tricksDiff < 0
          ? ` ${d.tricksDiff}`
          : '';
    const door = getDoorWoordPerTaal(taal);
    const leider = formatWindrichting(d.declarer, taal, { volledig: true });
    return {
      niveau: d.level,
      denominatie: d.denom,
      leiderEn: d.declarer,
      partij: d.partij,
      isDouble: d.isDouble,
      slagen: d.tricksMade,
      tricksDiff: d.tricksDiff,
      scoreNs: d.scoreNs,
      contractTekst: `${d.level}${sym}${dbl}${diffStr} ${door} ${leider}`,
    };
  });

  let algemeenOptimum: AlgemeenOptimum;

  if (par.isRondgepast || parContracten.length === 0) {
    const rondTekst =
      taal === 'en'
        ? 'Passed out / No makeable contract (0)'
        : taal === 'fr'
          ? 'Passe générale / Aucun contrat faisable (0)'
          : 'Rondgepast / Geen contract maakbaar (0)';
    algemeenOptimum = {
      partij: 'Niemand',
      contractTekst: taal === 'en' ? 'Passed out' : taal === 'fr' ? 'Passe générale' : 'Rondgepast',
      score: 0,
      parScoreNs: 0,
      isOffer: false,
      isRondgepast: true,
      parContracten: [],
      samenvatting: rondTekst,
    };
  } else {
    const primair = parContracten[0];
    const winnendePartij: Partij =
      par.parScoreWaarde >= 0 ? 'Noord-Zuid' : 'Oost-West';
    const absScore = Math.abs(par.parScoreWaarde);
    const isOffer = primair.isDouble;
    const partijLabel = taal === 'nl' ? 'NZ' : 'NS';
    const scoreNsLabel =
      par.parScoreWaarde > 0
        ? `+${par.parScoreWaarde} ${partijLabel}`
        : `${par.parScoreWaarde} ${partijLabel}`;

    const samenvattingPrefix = isOffer
      ? (taal === 'en' ? 'Par contract (Sacrifice): ' : taal === 'fr' ? 'Contrat Par (Sacrifice) : ' : 'Par-contract (Offer): ')
      : (taal === 'en' ? 'Optimal contract: ' : taal === 'fr' ? 'Contrat optimal : ' : 'Optimaal contract: ');

    algemeenOptimum = {
      partij: winnendePartij,
      contractTekst: primair.contractTekst,
      score: absScore,
      parScoreNs: par.parScoreWaarde,
      isOffer,
      isRondgepast: false,
      parContracten,
      samenvatting: `${samenvattingPrefix}${primair.contractTekst} (${scoreNsLabel})`,
    };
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
  kwetsbaarheid: Vulnerability = 'None',
  taal: OndersteundeTaal = 'nl'
): DealOptimaalResultaat {
  const dd = berekenDoubleDummySlagen(deal);
  return bepaalOptimaalContract(dd, kwetsbaarheid, taal);
}
