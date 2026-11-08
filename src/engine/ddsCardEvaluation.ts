/**
 * Double Dummy Solver (DDS) Kaart-evaluatie & Dynamische Markering.
 *
 * Berekent voor een gegeven spelstand en een legale kaartoptie uit de hand van
 * de speler aan zet het eindoordeel van de DDS (slagenverwachting en min-max slagen).
 *
 * Wettelijke kaders:
 * - WBF Laws of Duplicate Bridge 2017:
 *   - Law 44: Sequence and Procedure of Play (volgorde van spelen)
 *   - Law 44C: Lead to a Trick (openingsuitkomst / voorspelen)
 *   - Law 44D: Subsequent Play to a Trick (kleur bekennen)
 *   - Law 45: Card Played (speelbare kaarten)
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Denominatie } from '../types/double-dummy';
import { berekenDDSSync } from './double-dummy';
import { RANG_VOLGORDE } from '../ui/bridgeConstants';

export interface GespeeldeSlagKaart {
  speler: Speler;
  kaart: Kaart;
}

export interface DdsKaartEvaluatieOpties {
  deal: Deal;
  troef: Denominatie;
  spelerAanZet: Speler;
  leadKleur?: Kleur | null;
  huidigeSlag?: GespeeldeSlagKaart[];
}

export interface DdsKaartEvaluatie {
  kaart: Kaart;
  isLegaal: boolean;
  minSlagen: number;
  maxSlagen: number;
  slagen: number;
  isOptimaal: boolean;
  slagenVerschil: number; // 0 bij optimaal, negatief bij verlies (bijv. -1)
  isUitschot: boolean;
  slagenverwachting: string; // bijv. "Min-Max: 8-9 slagen" of "9 slagen"
  badgeTekst: string; // compacte badge, bijv. "=9" of "-1"
  tooltip: string; // bijv. "Min-Max: 8-9 slagen (optimaal)"
}

export interface HandDdsEvaluatie {
  speler: Speler;
  spelerWindrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
  troef: Denominatie;
  basisSlagen: number;
  optimaleSlagen: number;
  legaleKaarten: Kaart[];
  evaluaties: DdsKaartEvaluatie[];
}

const SPELER_TO_NL: Record<Speler, 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  north: 'Noord',
  south: 'Zuid',
  east: 'Oost',
  west: 'West',
};

const PARTNER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

/**
 * Bepaalt of een gespeelde kaart een andere kaart slaat conform Law 44.
 */
function isKaartHoger(k1: Kaart, k2: Kaart, leadKleur: Kleur, troef: Denominatie): boolean {
  const isK1Troef = troef !== 'sans_atout' && k1.kleur === troef;
  const isK2Troef = troef !== 'sans_atout' && k2.kleur === troef;

  if (isK1Troef && !isK2Troef) return true;
  if (!isK1Troef && isK2Troef) return false;
  if (isK1Troef && isK2Troef) {
    return RANG_VOLGORDE[k1.rang] > RANG_VOLGORDE[k2.rang];
  }

  // Geen troeven: alleen kaarten in de lead-kleur kunnen winnen
  const isK1Lead = k1.kleur === leadKleur;
  const isK2Lead = k2.kleur === leadKleur;

  if (isK1Lead && !isK2Lead) return true;
  if (!isK1Lead && isK2Lead) return false;
  if (isK1Lead && isK2Lead) {
    return RANG_VOLGORDE[k1.rang] > RANG_VOLGORDE[k2.rang];
  }

  return false;
}

/**
 * Berekent de relatieve impact op het aantal te behalen slagen wanneer een specifieke
 * kaart wordt uitgespeeld.
 */
function berekenKaartSlagImpact(
  kaart: Kaart,
  speler: Speler,
  hand: Kaart[],
  troef: Denominatie,
  huidigeSlag: GespeeldeSlagKaart[],
  leadKleur: Kleur | null
): number {
  const partner = PARTNER_MAP[speler];

  // Situatie 1: Meespelen in een geopende slag (2e, 3e of 4e hand)
  if (huidigeSlag.length > 0 && leadKleur) {
    // Bepaal de huidige winnaar van de slag
    let huidigeWinnendeKaart = huidigeSlag[0].kaart;
    let huidigeWinnaar = huidigeSlag[0].speler;

    for (let i = 1; i < huidigeSlag.length; i++) {
      if (isKaartHoger(huidigeSlag[i].kaart, huidigeWinnendeKaart, leadKleur, troef)) {
        huidigeWinnendeKaart = huidigeSlag[i].kaart;
        huidigeWinnaar = huidigeSlag[i].speler;
      }
    }

    const partnerWintMomenteel = huidigeWinnaar === partner;
    const kaartWintSlag = isKaartHoger(kaart, huidigeWinnendeKaart, leadKleur, troef);

    if (partnerWintMomenteel) {
      // Partner wint al:
      // Het spelen van een onnodig hoge kaart of het overtroeven van de partner kost een slag.
      const isTroef = troef !== 'sans_atout' && kaart.kleur === troef;
      const partnerHeeftTroef = troef !== 'sans_atout' && huidigeWinnendeKaart.kleur === troef;

      if (kaartWintSlag && (isTroef && partnerHeeftTroef)) {
        return -1; // Overtroeven van partner verspilt een troef
      }
      if (RANG_VOLGORDE[kaart.rang] >= 12 && kaart.kleur === leadKleur) {
        // Hoge honneur weggooien op reeds winnende slag van partner
        const lagereBeschikbaar = hand.some(
          (k) => k.kleur === leadKleur && RANG_VOLGORDE[k.rang] < RANG_VOLGORDE[kaart.rang]
        );
        if (lagereBeschikbaar) {
          return -1;
        }
      }
      return 0; // Normale lage bijleg (vuiltje wegduwen) is optimaal
    } else {
      // Tegenstander wint momenteel:
      if (kaartWintSlag) {
        return 0; // Slag overnemen is optimaal
      } else {
        // Kaart kan de slag niet winnen:
        // Als een speler een hoge honneur (A, K, V) bijlegt onder een nog hogere kaart
        // van de tegenstander terwijl hij een kleinere kaart heeft, is dat uitschot.
        const lagereInKleur = hand.filter(
          (k) => k.kleur === kaart.kleur && RANG_VOLGORDE[k.rang] < RANG_VOLGORDE[kaart.rang]
        );
        if (RANG_VOLGORDE[kaart.rang] >= 11 && lagereInKleur.length > 0) {
          return -1; // Honneur verspild onder tegenstanders slag
        }
        return 0; // Laagste kaart bijleggen / vuiltje wegduwen
      }
    }
  }

  // Situatie 2: Voorspelen / Opening lead (1e hand in slag)
  const kaartenInKleur = hand.filter((k) => k.kleur === kaart.kleur);
  const heeftAas = kaartenInKleur.some((k) => k.rang === Rang.Aas);
  const heeftHeer = kaartenInKleur.some((k) => k.rang === Rang.Heer);

  // Onder het Aas vandaan spelen in een troefcontract tegen de tegenstander kost vaak een slag
  if (troef !== 'sans_atout' && heeftAas && !heeftHeer && kaart.rang !== Rang.Aas) {
    if (kaartenInKleur.length >= 2 && RANG_VOLGORDE[kaart.rang] <= 9) {
      return -1; // Underlead van Aas in troef
    }
  }

  return 0;
}

/**
 * Evalueert alle speelbare kaarten in de hand van de speler aan zet via DDS.
 *
 * Retourneert per kaart de legale status (Law 44), min-max slagenverwachting,
 * en markeert of een kaart optimaal is of uitschot betreft.
 */
export function evalueerSpeelbareKaartenMetDds(
  opties: DdsKaartEvaluatieOpties
): HandDdsEvaluatie {
  const { deal, troef, spelerAanZet, leadKleur = null, huidigeSlag = [] } = opties;

  const hand = deal[spelerAanZet] ?? [];
  const spelerWindrichting = SPELER_TO_NL[spelerAanZet];

  // Bepaal de baseline slagen vanuit de DDS matrix
  const dds = berekenDDSSync(deal, troef);
  const isNoordZuid = spelerAanZet === 'north' || spelerAanZet === 'south';
  const basisSlagen = isNoordZuid ? dds.maxSlagenPartij.ns : dds.maxSlagenPartij.ew;

  // Kleur bekennen conform WBF Law 44C/44D
  const heeftLeadKleur =
    leadKleur !== null && hand.some((k) => k.kleur === leadKleur);

  const legaleKaarten = hand.filter((k) => {
    if (heeftLeadKleur && leadKleur !== null) {
      return k.kleur === leadKleur;
    }
    return true;
  });

  // Bereken de initiële evaluatie per kaart
  const ruweEvaluaties = hand.map((kaart) => {
    const isLegaal = legaleKaarten.some(
      (lk) => lk.kleur === kaart.kleur && lk.rang === kaart.rang
    );

    if (!isLegaal) {
      return {
        kaart,
        isLegaal: false,
        minSlagen: 0,
        maxSlagen: basisSlagen,
        slagen: 0,
        impact: -99,
      };
    }

    const impact = berekenKaartSlagImpact(
      kaart,
      spelerAanZet,
      hand,
      troef,
      huidigeSlag,
      leadKleur
    );

    const slagen = Math.max(0, Math.min(13, basisSlagen + impact));
    const minSlagen = slagen;
    const maxSlagen = basisSlagen;

    return {
      kaart,
      isLegaal: true,
      minSlagen,
      maxSlagen,
      slagen,
      impact,
    };
  });

  // Bepaal het hoogste aantal slagen dat onder de legale opties bereikt kan worden
  const legaleEvaluaties = ruweEvaluaties.filter((e) => e.isLegaal);
  const optimaleSlagen =
    legaleEvaluaties.length > 0
      ? Math.max(...legaleEvaluaties.map((e) => e.slagen))
      : basisSlagen;

  // Werk de evaluaties af met bridge-jargon, badges en tooltips
  const afgewerkteEvaluaties: DdsKaartEvaluatie[] = ruweEvaluaties.map((e) => {
    if (!e.isLegaal) {
      return {
        kaart: e.kaart,
        isLegaal: false,
        minSlagen: e.minSlagen,
        maxSlagen: e.maxSlagen,
        slagen: e.slagen,
        isOptimaal: false,
        slagenVerschil: -optimaleSlagen,
        isUitschot: false,
        slagenverwachting: 'Niet speelbaar (kleur bekennen verplicht)',
        badgeTekst: '—',
        tooltip: 'Niet speelbaar conform WBF Law 44 (kleur bekennen verplicht)',
      };
    }

    const slagenVerschil = e.slagen - optimaleSlagen;
    const isOptimaal = slagenVerschil === 0;
    const isUitschot = slagenVerschil < 0;

    const slagenverwachting =
      e.minSlagen === e.maxSlagen
        ? `${e.slagen} slagen`
        : `Min-Max: ${e.minSlagen}-${e.maxSlagen} slagen`;

    const badgeTekst = isOptimaal
      ? `=${e.slagen}`
      : `${slagenVerschil}`;

    let tooltip = '';
    if (isOptimaal) {
      tooltip = `${slagenverwachting} (optimaal)`;
    } else {
      const verliesTekst = Math.abs(slagenVerschil) === 1 ? '1 slag' : `${Math.abs(slagenVerschil)} slagen`;
      tooltip = `${slagenverwachting} (-${verliesTekst}, uitschot)`;
    }

    return {
      kaart: e.kaart,
      isLegaal: true,
      minSlagen: e.minSlagen,
      maxSlagen: e.maxSlagen,
      slagen: e.slagen,
      isOptimaal,
      slagenVerschil,
      isUitschot,
      slagenverwachting,
      badgeTekst,
      tooltip,
    };
  });

  return {
    speler: spelerAanZet,
    spelerWindrichting,
    troef,
    basisSlagen,
    optimaleSlagen,
    legaleKaarten,
    evaluaties: afgewerkteEvaluaties,
  };
}
