/**
 * Zar-partnerschatting & grensgeval-tie-breaker voor `biedAgressiviteit` (Sessie 397).
 *
 * Gebruikt de Zar-ladder uitsluitend als objectief en verklaarbaar criterium op
 * twijfelgevallen ("net iets doorbieden vs. passen") zonder harde conventies,
 * forcerende biedingen of het liftprincipe te overschrijven:
 * - 52–56 gecombineerde Zar-punten -> 4-niveau (manche / 3SA)
 * - 57–61 gecombineerde Zar-punten -> 5-niveau
 * - 62–66 gecombineerde Zar-punten -> 6-niveau (klein slem)
 * - 67+   gecombineerde Zar-punten -> 7-niveau (groot slem)
 */

import type { BiedRegel } from '../biddingSchema';
import type { BiedContext, Bieding } from '../../types/bidding';
import type { RobotBiedAgressiviteit } from './robotGedrag';

export const ZAR_DREMPELS = {
  MANCHE_4_NIVEAU: 52,
  VIJF_NIVEAU: 57,
  KLEIN_SLEM_6_NIVEAU: 62,
  GROOT_SLEM_7_NIVEAU: 67,
} as const;

export type ZarDoelNiveau = 3 | 4 | 5 | 6 | 7;
export type ZarTieBreakerNiveau = 4 | 5 | 6 | 7;
export type ZarNiveauCategorie =
  | 'deelscore'
  | 'manche'
  | 'vijf_niveau'
  | 'klein_slem'
  | 'groot_slem';

export interface ZarLadderBeoordeling {
  readonly gecombineerdeZar: number;
  readonly doelNiveau: ZarDoelNiveau;
  readonly categorie: ZarNiveauCategorie;
}

export type PartnerVerdelingType =
  | 'evenwichtig'
  | 'standaard'
  | 'fit'
  | 'tweekleuren'
  | 'splinter'
  | 'eenkleur';

export interface PartnerHandProfiel {
  readonly minHcp: number;
  readonly maxHcp: number;
  readonly verdeling: PartnerVerdelingType;
  /** Optionele extra fit-waardering in Zar-punten (standaard 0). */
  readonly fitBonus?: number;
  /** Korte herkenbare duiding van het afgeleide profiel (bijv. '1SA-opening'). */
  readonly bron?: string;
}

export interface PartnerZarSchatting {
  readonly minZar: number;
  readonly middenZar: number;
  readonly optimistischZar: number;
  readonly maxZar: number;
  readonly profiel: PartnerHandProfiel;
}

export interface ZarGrensgevalBeslissing {
  readonly beslissing: 'doorbieden' | 'passen';
  readonly eigenZar: number;
  readonly partnerZar: number;
  readonly gecombineerdeZar: number;
  readonly vereisteZar: number;
  readonly doelNiveau: ZarTieBreakerNiveau;
  readonly marge: number;
  readonly agressiviteit: RobotBiedAgressiviteit;
}

interface DistributieZarBand {
  readonly min: number;
  readonly mid: number;
  readonly max: number;
}

/**
 * Typische Zar-distributiebijdrage `(L1 + L2) + (L1 - L4)` per handtype:
 * - evenwichtig: 4333 (8) / 4432 (10) / 5332 (11)
 * - standaard:   4432 (10) / 5332 (11) / 5431 (13)
 * - fit:         4432 (10) / 5422 (12) / 5431-6331 (13-14)
 * - tweekleuren: 5431 (13) / 5521 (14) / 5530-6430 (15-16)
 * - splinter:    5431 (13) / 5440 (14) / 6430 (16)
 * - eenkleur:    6322 (13) / 6331 (14) / 6421-7321 (15-16)
 */
const DISTRIBUTIE_ZAR_BANDEN: Readonly<Record<PartnerVerdelingType, DistributieZarBand>> = {
  evenwichtig: { min: 8, mid: 10, max: 11 },
  standaard: { min: 10, mid: 11, max: 13 },
  fit: { min: 10, mid: 12, max: 14 },
  tweekleuren: { min: 13, mid: 14, max: 16 },
  splinter: { min: 13, mid: 14, max: 16 },
  eenkleur: { min: 13, mid: 14, max: 16 },
};

/**
 * Geeft de vereiste gecombineerde Zar-punten voor een doelniveau op de Zar-ladder.
 */
export function minimaleZarVoorDoelNiveau(doelNiveau: ZarTieBreakerNiveau): number {
  switch (doelNiveau) {
    case 4:
      return ZAR_DREMPELS.MANCHE_4_NIVEAU;
    case 5:
      return ZAR_DREMPELS.VIJF_NIVEAU;
    case 6:
      return ZAR_DREMPELS.KLEIN_SLEM_6_NIVEAU;
    case 7:
      return ZAR_DREMPELS.GROOT_SLEM_7_NIVEAU;
  }
}

/**
 * Classificeert gecombineerde Zar-punten volgens de Zar-ladder:
 * - <52   -> deelscore (niveau 3)
 * - 52–56 -> manche (4-niveau)
 * - 57–61 -> 5-niveau
 * - 62–66 -> klein slem (6-niveau)
 * - 67+   -> groot slem (7-niveau)
 */
export function bepaalZarDoelNiveau(gecombineerdeZar: number): ZarLadderBeoordeling {
  if (gecombineerdeZar >= ZAR_DREMPELS.GROOT_SLEM_7_NIVEAU) {
    return { gecombineerdeZar, doelNiveau: 7, categorie: 'groot_slem' };
  }
  if (gecombineerdeZar >= ZAR_DREMPELS.KLEIN_SLEM_6_NIVEAU) {
    return { gecombineerdeZar, doelNiveau: 6, categorie: 'klein_slem' };
  }
  if (gecombineerdeZar >= ZAR_DREMPELS.VIJF_NIVEAU) {
    return { gecombineerdeZar, doelNiveau: 5, categorie: 'vijf_niveau' };
  }
  if (gecombineerdeZar >= ZAR_DREMPELS.MANCHE_4_NIVEAU) {
    return { gecombineerdeZar, doelNiveau: 4, categorie: 'manche' };
  }
  return { gecombineerdeZar, doelNiveau: 3, categorie: 'deelscore' };
}

/**
 * Schat de bandbreedte van partners Zar-punten op basis van getoonde HCP-bandbreedte en verdeling.
 *
 * Gebruikt de gemiddelde controleverhouding uit het kaartspel (12 controles / 40 HCP = 0,30 per HCP):
 * - ondergrens (`minZar`):      voorzichtige controles (0,25 * minHcp) + vlakste distributie in band
 * - midden (`middenZar`):       gemiddelde HCP + controles (1,30 * midHcp) + typische distributie
 * - licht optimistisch:         ca. 45% boven het midden richting bovengrens (nooit boven `maxZar`)
 * - bovengrens (`maxZar`):      prime controles (0,35 * maxHcp) + rijkste distributie in band
 */
export function berekenPartnerZarBandbreedte(
  profiel: PartnerHandProfiel
): PartnerZarSchatting {
  const minHcp = Math.max(0, Math.min(profiel.minHcp, profiel.maxHcp));
  const maxHcp = Math.max(minHcp, profiel.maxHcp);
  const midHcp = (minHcp + maxHcp) / 2;
  const dist = DISTRIBUTIE_ZAR_BANDEN[profiel.verdeling];
  const fitBonus = Math.max(0, Math.round(profiel.fitBonus ?? 0));

  const minZar = Math.round(minHcp) + Math.floor(minHcp * 0.25) + dist.min + fitBonus;
  const maxZar = Math.max(
    minZar,
    Math.round(maxHcp) + Math.ceil(maxHcp * 0.35) + dist.max + fitBonus
  );

  const ruwMidden = Math.round(midHcp * 1.3) + dist.mid + fitBonus;
  const middenZar = Math.max(minZar, Math.min(maxZar, ruwMidden));

  const optimistischZar =
    maxZar > middenZar
      ? Math.min(
          maxZar,
          middenZar + Math.max(1, Math.round((maxZar - middenZar) * 0.45))
        )
      : maxZar;

  return {
    minZar,
    middenZar,
    optimistischZar,
    maxZar,
    profiel: {
      ...profiel,
      minHcp,
      maxHcp,
      fitBonus,
    },
  };
}

/**
 * Koppelt `biedAgressiviteit` direct aan partners geschatte Zar-punten:
 * - `defensive`:  ondergrens (`minZar`)
 * - `normal`:     midden (`middenZar`)
 * - `aggressive`: licht optimistische schatting binnen partners bandbreedte (`optimistischZar`)
 */
export function kiesPartnerZarVoorAgressiviteit(
  schatting: PartnerZarSchatting,
  agressiviteit: RobotBiedAgressiviteit = 'normal'
): number {
  if (agressiviteit === 'defensive') {
    return schatting.minZar;
  }
  if (agressiviteit === 'aggressive') {
    return schatting.optimistischZar;
  }
  return schatting.middenZar;
}

/**
 * Evalueert een grensgeval tussen doorbieden en passen op basis van
 * `eigenZar + geschattePartnerZar(agressiviteit)` tegen de Zar-ladder.
 */
export function evalueerZarGrensgevalTieBreaker(
  eigenZar: number,
  schatting: PartnerZarSchatting,
  doelNiveau: ZarTieBreakerNiveau,
  agressiviteit: RobotBiedAgressiviteit = 'normal'
): ZarGrensgevalBeslissing {
  const partnerZar = kiesPartnerZarVoorAgressiviteit(schatting, agressiviteit);
  const gecombineerdeZar = eigenZar + partnerZar;
  const vereisteZar = minimaleZarVoorDoelNiveau(doelNiveau);
  const marge = gecombineerdeZar - vereisteZar;

  return {
    beslissing: gecombineerdeZar >= vereisteZar ? 'doorbieden' : 'passen',
    eigenZar,
    partnerZar,
    gecombineerdeZar,
    vereisteZar,
    doelNiveau,
    marge,
    agressiviteit,
  };
}

interface GenormaliseerdVerloopBod {
  readonly index: number;
  readonly code: string;
  readonly niveau: number;
  readonly kleur: 'C' | 'D' | 'H' | 'S' | 'SA' | null;
  readonly isPas: boolean;
  readonly isDouble: boolean;
  readonly isContract: boolean;
}

function normaliseerVerloopBod(raw: Bieding, index: number): GenormaliseerdVerloopBod {
  const obj = raw as unknown as {
    type?: unknown;
    niveau?: unknown;
    kleur?: unknown;
    bod?: { type?: unknown; niveau?: unknown; kleur?: unknown };
  };
  const bron = obj.bod ?? obj;
  const rawType = String(bron.type ?? '').toUpperCase();

  if (rawType.startsWith('PAS')) {
    return {
      index,
      code: 'PAS',
      niveau: 0,
      kleur: null,
      isPas: true,
      isDouble: false,
      isContract: false,
    };
  }
  if (rawType === 'DOUBLE' || rawType === 'X') {
    return {
      index,
      code: 'X',
      niveau: 0,
      kleur: null,
      isPas: false,
      isDouble: true,
      isContract: false,
    };
  }
  if (rawType === 'REDOUBLE' || rawType === 'XX') {
    return {
      index,
      code: 'XX',
      niveau: 0,
      kleur: null,
      isPas: false,
      isDouble: false,
      isContract: false,
    };
  }

  const niveau = typeof bron.niveau === 'number' ? bron.niveau : 0;
  const rawKleur = String(bron.kleur ?? '').toLowerCase();
  let kleur: 'C' | 'D' | 'H' | 'S' | 'SA' | null = null;
  if (rawKleur === 'klaveren' || rawKleur === 'clubs' || rawKleur === 'c') kleur = 'C';
  else if (rawKleur === 'ruiten' || rawKleur === 'diamonds' || rawKleur === 'd' || rawKleur === 'r') kleur = 'D';
  else if (rawKleur === 'harten' || rawKleur === 'hearts' || rawKleur === 'h') kleur = 'H';
  else if (rawKleur === 'schoppen' || rawKleur === 'spades' || rawKleur === 's') kleur = 'S';
  else if (rawKleur === 'sans_atout' || rawKleur === 'sansatout' || rawKleur === 'notrump' || rawKleur === 'sa' || rawKleur === 'nt') {
    kleur = 'SA';
  }

  const code = niveau > 0 && kleur ? `${niveau}${kleur}` : 'PAS';
  return {
    index,
    code,
    niveau,
    kleur,
    isPas: false,
    isDouble: false,
    isContract: niveau > 0 && kleur !== null,
  };
}

function isHogeKleur(kleur: GenormaliseerdVerloopBod['kleur']): boolean {
  return kleur === 'H' || kleur === 'S';
}

function isKleur(kleur: GenormaliseerdVerloopBod['kleur']): boolean {
  return kleur === 'C' || kleur === 'D' || kleur === 'H' || kleur === 'S';
}

function kleurRang(kleur: 'C' | 'D' | 'H' | 'S'): number {
  switch (kleur) {
    case 'C':
      return 1;
    case 'D':
      return 2;
    case 'H':
      return 3;
    case 'S':
      return 4;
  }
}

/**
 * Leidt partners meest informatieve handprofiel af uit het actuele biedverloop
 * en vertaalt dit naar een Zar-bandbreedte (`minZar`, `middenZar`, `optimistischZar`, `maxZar`).
 *
 * Retourneert `null` wanneer partner nog geen informatief bod heeft gedaan.
 */
export function schatPartnerZarUitBiedverloop(
  context: BiedContext
): PartnerZarSchatting | null {
  const verloop = (context.biedverloop ?? []).map((b, i) => normaliseerVerloopBod(b, i));
  if (verloop.length < 2) {
    return null;
  }

  const huidigeIndex = verloop.length;
  const partnerMod = (huidigeIndex - 2) % 4;
  const eigenMod = huidigeIndex % 4;

  const partnerBiedingen = verloop.filter((b) => b.index % 4 === partnerMod);
  const partnerActies = partnerBiedingen.filter((b) => !b.isPas);
  if (partnerActies.length === 0) {
    return null;
  }

  const eigenBiedingen = verloop.filter((b) => b.index % 4 === eigenMod && !b.isPas);
  const tegenBiedingen = verloop.filter(
    (b) => b.index % 4 !== partnerMod && b.index % 4 !== eigenMod && !b.isPas
  );
  const eersteContract = verloop.find((b) => b.isContract);
  const partnerOpende = eersteContract !== undefined && eersteContract.index % 4 === partnerMod;
  const ikOpende = eersteContract !== undefined && eersteContract.index % 4 === eigenMod;
  const tegenOpende =
    eersteContract !== undefined && !partnerOpende && !ikOpende;

  const eerstePartner = partnerActies[0];
  const laatstePartner = partnerActies[partnerActies.length - 1];
  const eersteEigen = eigenBiedingen[0];

  // 1. Partner gaf een splinter na onze 1♥/1♠-opening (bijv. 1♥ – 3♠/4♣/4♦ of 1♠ – 4♣/4♦/4♥)
  if (
    ikOpende &&
    eersteEigen &&
    eersteEigen.niveau === 1 &&
    isHogeKleur(eersteEigen.kleur) &&
    partnerActies.length === 1 &&
    laatstePartner.isContract &&
    isKleur(laatstePartner.kleur) &&
    laatstePartner.kleur !== eersteEigen.kleur &&
    (laatstePartner.niveau === 4 ||
      (eersteEigen.kleur === 'H' && laatstePartner.code === '3S'))
  ) {
    return berekenPartnerZarBandbreedte({
      minHcp: 12,
      maxHcp: 16,
      verdeling: 'splinter',
      bron: `splinter-${laatstePartner.code}`,
    });
  }

  // 2. Partner bood Unusual 2SA / Michaels cuebid (2-kleurenspel tegen opening van tegenpartij)
  if (
    tegenOpende &&
    eersteContract &&
    eersteContract.niveau === 1 &&
    isKleur(eersteContract.kleur) &&
    (eerstePartner.code === '2SA' ||
      (eerstePartner.niveau === 2 && eerstePartner.kleur === eersteContract.kleur))
  ) {
    return berekenPartnerZarBandbreedte({
      minHcp: 10,
      maxHcp: 15,
      verdeling: 'tweekleuren',
      bron: eerstePartner.code === '2SA' ? 'unusual-2sa' : 'michaels-cuebid',
    });
  }

  // 3. Ik opende 1SA: partner antwoordde 2SA (invite 8–9), 4SA (kwantitatief 16–17) of 5SA (20–21)
  if (ikOpende && eersteEigen?.code === '1SA') {
    if (laatstePartner.code === '2SA') {
      return berekenPartnerZarBandbreedte({
        minHcp: 8,
        maxHcp: 9,
        verdeling: 'evenwichtig',
        bron: '1sa-2sa-invite',
      });
    }
    if (laatstePartner.code === '4SA') {
      return berekenPartnerZarBandbreedte({
        minHcp: 16,
        maxHcp: 17,
        verdeling: 'evenwichtig',
        bron: '1sa-4sa-kwantitatief',
      });
    }
    if (laatstePartner.code === '5SA') {
      return berekenPartnerZarBandbreedte({
        minHcp: 20,
        maxHcp: 21,
        verdeling: 'evenwichtig',
        bron: '1sa-5sa-grootslempoging',
      });
    }
  }

  // 4. Partner opende 1SA (15–17 evenwichtig) of 2SA (20–21 evenwichtig)
  if (partnerOpende && eerstePartner.code === '1SA') {
    return berekenPartnerZarBandbreedte({
      minHcp: 15,
      maxHcp: 17,
      verdeling: 'evenwichtig',
      bron: '1sa-opening',
    });
  }
  if (partnerOpende && eerstePartner.code === '2SA') {
    return berekenPartnerZarBandbreedte({
      minHcp: 20,
      maxHcp: 21,
      verdeling: 'evenwichtig',
      bron: '2sa-opening',
    });
  }

  // 5. Ik opende 1-kleur en partner steunde onze hoge kleur of nodigde uit
  if (ikOpende && eersteEigen && eersteEigen.niveau === 1 && isKleur(eersteEigen.kleur)) {
    // 5a. Directe steun op 1♥/1♠: 2♥/2♠ (6–9) of 3♥/3♠ limit raise (10–12)
    if (
      partnerActies.length === 1 &&
      isHogeKleur(eersteEigen.kleur) &&
      laatstePartner.kleur === eersteEigen.kleur
    ) {
      if (laatstePartner.niveau === 2) {
        return berekenPartnerZarBandbreedte({
          minHcp: 6,
          maxHcp: 9,
          verdeling: 'fit',
          bron: `enkelvoudige-steun-${laatstePartner.code}`,
        });
      }
      if (laatstePartner.niveau === 3) {
        return berekenPartnerZarBandbreedte({
          minHcp: 10,
          maxHcp: 12,
          verdeling: 'fit',
          bron: `limit-raise-${laatstePartner.code}`,
        });
      }
    }

    // 5b. Partner deed 1-over-1 antwoord en nodigde daarna uit met 2SA (10–11 evenwichtig) of 3♥/3♠ (10–11 fit)
    if (partnerActies.length >= 2) {
      if (laatstePartner.code === '2SA') {
        return berekenPartnerZarBandbreedte({
          minHcp: 10,
          maxHcp: 11,
          verdeling: 'evenwichtig',
          bron: 'antwoorder-2sa-invite',
        });
      }
      if (
        laatstePartner.niveau === 3 &&
        isHogeKleur(laatstePartner.kleur) &&
        eerstePartner.kleur === laatstePartner.kleur
      ) {
        return berekenPartnerZarBandbreedte({
          minHcp: 10,
          maxHcp: 11,
          verdeling: 'fit',
          bron: `antwoorder-3-invite-${laatstePartner.code}`,
        });
      }
    }

    // 5c. Partner deed 2-over-1 of 1-over-1 antwoord
    if (partnerActies.length === 1 && laatstePartner.isContract) {
      if (laatstePartner.code === '2SA' && isHogeKleur(eersteEigen.kleur)) {
        return berekenPartnerZarBandbreedte({
          minHcp: 13,
          maxHcp: 17,
          verdeling: 'fit',
          bron: 'jacoby-2sa',
        });
      }
      if (laatstePartner.niveau === 2 && isKleur(laatstePartner.kleur)) {
        return berekenPartnerZarBandbreedte({
          minHcp: 10,
          maxHcp: 16,
          verdeling: 'standaard',
          bron: `antwoord-2-over-1-${laatstePartner.code}`,
        });
      }
      if (laatstePartner.niveau === 1 && isKleur(laatstePartner.kleur)) {
        return berekenPartnerZarBandbreedte({
          minHcp: 6,
          maxHcp: 15,
          verdeling: 'standaard',
          bron: `antwoord-1-over-1-${laatstePartner.code}`,
        });
      }
    }
  }

  // 6. Partner opende op 1-niveau (1♣/1♦/1♥/1♠)
  if (partnerOpende && eerstePartner.niveau === 1 && isKleur(eerstePartner.kleur)) {
    // 6a. Partner nodigde uit na onze enkelvoudige steun (1♥–2♥–3♥ / 1♠–2♠–3♠)
    if (
      partnerActies.length >= 2 &&
      laatstePartner.niveau === 3 &&
      laatstePartner.kleur === eerstePartner.kleur &&
      isHogeKleur(eerstePartner.kleur)
    ) {
      return berekenPartnerZarBandbreedte({
        minHcp: 15,
        maxHcp: 17,
        verdeling: 'fit',
        bron: `opener-invite-${laatstePartner.code}`,
      });
    }

    // 6b. Partner deed een sprongsteun op onze hoge kleur (1♣–1♠–3♠): 16–18 HCP fit
    if (
      partnerActies.length >= 2 &&
      eersteEigen &&
      isHogeKleur(eersteEigen.kleur) &&
      laatstePartner.kleur === eersteEigen.kleur &&
      laatstePartner.niveau === 3
    ) {
      return berekenPartnerZarBandbreedte({
        minHcp: 16,
        maxHcp: 18,
        verdeling: 'fit',
        bron: `opener-sprongsteun-${laatstePartner.code}`,
      });
    }

    // 6c. Partner deed een enkelvoudige steun (1♣–1♠–2♠) of 1SA-herbieding: 12–15 HCP
    if (
      partnerActies.length >= 2 &&
      ((eersteEigen && laatstePartner.kleur === eersteEigen.kleur && laatstePartner.niveau === 2) ||
        laatstePartner.code === '1SA')
    ) {
      return berekenPartnerZarBandbreedte({
        minHcp: 12,
        maxHcp: 15,
        verdeling: laatstePartner.code === '1SA' ? 'evenwichtig' : 'fit',
        bron: `opener-minimum-${laatstePartner.code}`,
      });
    }

    // 6d. Partner toonde een 2-kleurenspel (reverse of nieuwe kleur op 2-niveau)
    if (
      partnerActies.length >= 2 &&
      isKleur(laatstePartner.kleur) &&
      laatstePartner.kleur !== eerstePartner.kleur &&
      laatstePartner.niveau >= 2
    ) {
      const isReverse =
        isKleur(eerstePartner.kleur) &&
        kleurRang(laatstePartner.kleur as 'C' | 'D' | 'H' | 'S') >
          kleurRang(eerstePartner.kleur as 'C' | 'D' | 'H' | 'S');
      return berekenPartnerZarBandbreedte({
        minHcp: isReverse ? 16 : 12,
        maxHcp: isReverse ? 20 : 16,
        verdeling: 'tweekleuren',
        bron: isReverse ? 'opener-reverse-tweekleuren' : 'opener-tweekleuren',
      });
    }

    // 6e. Partner opende 1-kleur (nog niet begrensd)
    return berekenPartnerZarBandbreedte({
      minHcp: 12,
      maxHcp: 19,
      verdeling: 'standaard',
      bron: `1-opening-${eerstePartner.code}`,
    });
  }

  // 7. Partner deed een 1- of 2-niveau volgbod
  if (tegenOpende && tegenBiedingen.length > 0 && eerstePartner.isContract && isKleur(eerstePartner.kleur)) {
    if (eerstePartner.niveau === 1) {
      return berekenPartnerZarBandbreedte({
        minHcp: 8,
        maxHcp: 15,
        verdeling: 'standaard',
        bron: `volgbod-${eerstePartner.code}`,
      });
    }
    if (eerstePartner.niveau === 2) {
      return berekenPartnerZarBandbreedte({
        minHcp: 10,
        maxHcp: 16,
        verdeling: 'eenkleur',
        bron: `volgbod-${eerstePartner.code}`,
      });
    }
  }

  return null;
}

const HARDE_CONVENTIE_PREFIXEN = [
  'stayman',
  'jacoby',
  'texas',
  'rkcb',
  'blackwood',
  'gerber',
  'splinter',
  'major-splinter',
  'bergen',
  'drury',
  'michaels',
  'unusual',
  'multi2d',
  'muiderberg',
  'benji',
  'sterke-2',
  'lebensohl',
  'cappelletti',
  'dont',
  'landy',
  'ghestem',
  'checkback',
  'xy-sa',
  'nmf',
  'roudi',
  'heropenings-doublet',
  'negatief-doublet',
  'uitnemen-',
  'overcall-',
];

/**
 * Herkent harde systeemconventies, forcerende biedingen en het liftprincipe / competitieve
 * redbiedingen (S396) die nooit door de Zar-grensgeval-tie-breaker mogen worden overschreven.
 */
export function isHardeConventieOfLiftprincipe(
  regel: BiedRegel,
  context: BiedContext
): boolean {
  if (regel.alert) return true;
  if (
    regel.forcingStatus === 'forcing-1-ronde' ||
    regel.forcingStatus === 'manche-forcing'
  ) {
    return true;
  }
  if (
    regel.biedFase === 'opening' ||
    regel.biedFase === 'volgbod' ||
    regel.biedFase === 'competitief'
  ) {
    return true;
  }

  const regelIdLower = regel.id.toLowerCase();
  const familieLower = regel.familieId.toLowerCase();
  for (const prefix of HARDE_CONVENTIE_PREFIXEN) {
    if (regelIdLower.startsWith(prefix) || familieLower.startsWith(prefix)) {
      return true;
    }
  }

  // Liftprincipe-bescherming (S396): wanneer wij niet openden en partner alleen heeft gepast
  // of wij eerder in uitpaspositie hebben gebalanceerd, grijpt de Zar-tie-breaker nooit in.
  const verloop = (context.biedverloop ?? []).map((b, i) => normaliseerVerloopBod(b, i));
  const huidigeIndex = verloop.length;
  const partnerMod = (huidigeIndex - 2) % 4;
  const partnerHeeftGeboden = verloop.some((b) => b.index % 4 === partnerMod && !b.isPas);
  if (!partnerHeeftGeboden) {
    return true;
  }

  return false;
}

/**
 * Bepaalt op welk Zar-ladder-doelniveau (4/5/6/7) een grensgeval-biedregel wordt getoetst.
 * - `3SA` (manche) en `4x` (4-niveau) en inviterende `2SA`/`3H`/`3S` (manchepoging) -> doelniveau 4 (52 Zar)
 * - `5x` -> doelniveau 5 (57 Zar)
 * - `6x` -> doelniveau 6 (62 Zar)
 * - `7x` -> doelniveau 7 (67 Zar)
 */
export function bepaalZarDoelNiveauVoorGrensgeval(
  regel: BiedRegel
): ZarTieBreakerNiveau | null {
  const bod = regel.bod.toUpperCase();
  if (bod === 'PAS' || bod === 'X' || bod === 'XX') {
    return null;
  }
  if (bod === '3SA' || bod === '3NT') {
    return 4;
  }
  if (bod.startsWith('4')) {
    return 4;
  }
  if (bod.startsWith('5')) {
    return 5;
  }
  if (bod.startsWith('6')) {
    return 6;
  }
  if (bod.startsWith('7')) {
    return 7;
  }
  // Inviterende manchepogingen (zoals 1♥ – 2♥ – 3♥, 1♠ – 2♠ – 3♠, 1SA – 2SA) toetsen aan manchegrens (52 Zar)
  if (
    regel.forcingStatus === 'inviterend' &&
    (bod === '2SA' || bod === '2NT' || bod === '3H' || bod === '3S')
  ) {
    return 4;
  }
  return null;
}
