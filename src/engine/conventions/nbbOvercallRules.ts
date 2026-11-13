/**
 * Sessie 99 — NBB Biedregels: Volgbiedingen en Antwoorden (NBB Biedermeijer Groen 3)
 * WBF Laws of Duplicate Bridge 2017: Law 18A / Law 18E (Rank of the Denominations) & Law 40B.
 * NBB Biedermeijer Groen 3: Volgbiedingen en de Regel van Twee en Drie.
 *
 * Bevat:
 * - Evaluatie van speelslagenkracht (berekenSpeelslagen).
 * - De Regel van Twee en Drie:
 *   * Niet-kwetsbaar: max 3 down geoorloofd (vereist speelslagen >= niveau + 3).
 *   * Kwetsbaar: max 2 down geoorloofd (vereist speelslagen >= niveau + 4).
 * - Volgbod 1-niveau (8-16 HCP, 5+ kaart, voldoet aan regel van 2 en 3).
 * - Volgbod 2-niveau (10-16 HCP, 5+ kaart, voldoet aan regel van 2 en 3).
 * - Sprongvolgbod (Intermediate: 12-15 HCP en goede 6-kaart).
 * - Antwoorden op een volgbod (Advancer):
 *   * Directe steun op 2-niveau (6-9 steunpunten met 3+ fit).
 *   * Inviterende steun op 3-niveau (10-11 punten met 3+ fit).
 *   * Manchebod op 4-niveau (12+ punten met 3+ fit).
 *   * 1SA / 2SA / 3SA met stop in de geopende kleur van tegenpartij.
 *   * Nieuwe kleur (constructief 8-11 HCP, 5+ kaart, niet-forcing).
 *   * Cuebid in openingskleur van tegenpartij (mancheforcing / sterk vraagbod, 11+ punten).
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type ConventieFamilie,
  type EnkeleBiedRegel,
} from '../../types/bidding';
import {
  Kleur as CardsKleur,
  Rang,
  type Hand,
} from '../../types/cards';
import {
  berekenHcp,
  berekenKleurlengtes,
  evaluerenHand,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';

export const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | undefined> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

export const CARDS_NAAR_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

export const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

const KLEUR_SYMBOLEN: Record<BiedKleur, string> = {
  [BiedKleur.Schoppen]: '♠',
  [BiedKleur.Harten]: '♥',
  [BiedKleur.Ruiten]: '♦',
  [BiedKleur.Klaveren]: '♣',
  [BiedKleur.SansAtout]: 'SA',
};

const RANG_VOLGORDE: Record<Rang, number> = {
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

const KLEUR_NAMEN: Record<BiedKleur, string> = {
  [BiedKleur.Schoppen]: 'schoppen',
  [BiedKleur.Harten]: 'harten',
  [BiedKleur.Ruiten]: 'ruiten',
  [BiedKleur.Klaveren]: 'klaveren',
  [BiedKleur.SansAtout]: 'sans atout',
};

/**
 * Maakt een Bieding object met verborgen (non-enumerable) `uitleg` eigenschap.
 * Hierdoor is `bod.uitleg` beschikbaar voor inspectie en educatieve tests,
 * zonder dat `toEqual({ type: 'bod', niveau: 1, kleur: 'schoppen' })` in
 * bestaande tests faalt.
 */
function maakBod(
  bod: Bieding,
  uitlegTekst?: string
): Bieding {
  const result: Bieding = { ...bod };
  if (uitlegTekst) {
    Object.defineProperty(result, 'uitleg', {
      value: uitlegTekst,
      enumerable: false,
      writable: true,
      configurable: true,
    });
  }
  return result;
}

/**
 * Berekent de speelslagenkracht (playing tricks) van een hand,
 * uitgaande van een bepaalde kandidaat-troefkleur.
 * // Law 18E (Rank of the Denominations) & NBB Biedermeijer Groen 3.
 */
export function berekenSpeelslagen(hand: Hand, troefkleur: CardsKleur): number {
  let slagen = 0;
  const kaartenPerKleur: Record<CardsKleur, Rang[]> = {
    [CardsKleur.Schoppen]: [],
    [CardsKleur.Harten]: [],
    [CardsKleur.Ruiten]: [],
    [CardsKleur.Klaveren]: [],
  };

  for (const k of hand) {
    kaartenPerKleur[k.kleur].push(k.rang);
  }

  for (const kleurStr of [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren]) {
    const rangen = kaartenPerKleur[kleurStr].sort((a, b) => RANG_VOLGORDE[b] - RANG_VOLGORDE[a]);
    const isTroef = kleurStr === troefkleur;
    const len = rangen.length;
    if (len === 0) continue;

    const hasA = rangen.includes(Rang.Aas);
    const hasK = rangen.includes(Rang.Heer);
    const hasQ = rangen.includes(Rang.Vrouw);
    const hasJ = rangen.includes(Rang.Boer);
    const has10 = rangen.includes(Rang.Tien);

    let kleurSlagen = 0;

    if (hasA && hasK && hasQ) {
      kleurSlagen = 3;
    } else if (hasA && hasK && hasJ) {
      kleurSlagen = 2.5;
    } else if (hasA && hasK) {
      kleurSlagen = 2;
    } else if (hasA && hasQ && hasJ) {
      kleurSlagen = 2.5;
    } else if (hasA && hasQ) {
      kleurSlagen = 2;
    } else if (hasK && hasQ && (hasJ || has10)) {
      kleurSlagen = 2;
    } else if (hasK && hasQ) {
      kleurSlagen = 1;
    } else if (hasA) {
      kleurSlagen = 1;
    } else if (hasK && len >= 2) {
      kleurSlagen = 0.5;
    } else if (hasQ && hasJ && len >= 3) {
      kleurSlagen = 0.5;
    }

    if (isTroef) {
      // In troefkleur leveren kaarten boven de 3e kaart extra lengteslagen op
      // mits de kleur over tophonneurs beschikt (A, K, Q of J+10)
      if (len > 3) {
        if (hasA || hasK || hasQ || (hasJ && has10)) {
          kleurSlagen += (len - 3);
        }
      }
    }

    slagen += kleurSlagen;
  }

  return slagen;
}

/**
 * Toetst of een hand met het gegeven aantal speelslagen voldoet aan
 * de Regel van Twee en Drie voor het geboden niveau.
 * - Niet-kwetsbaar: max 3 down geoorloofd -> speelslagen >= niveau + 3
 * - Kwetsbaar: max 2 down geoorloofd -> speelslagen >= niveau + 4
 */
export function voldoetAanRegelVanTweeEnDrie(
  speelslagen: number,
  niveau: number,
  isKwetsbaar: boolean
): boolean {
  const vereist = isKwetsbaar ? niveau + 4 : niveau + 3;
  return speelslagen >= vereist;
}

/**
 * Controleert of een hand een dekking / stopper heeft in de kleur van de tegenpartij.
 * Aas, Kx, Qxx, J10xx of QJx.
 */
export function heeftDekkingInKleur(hand: Hand, kleur: CardsKleur): boolean {
  const kaarten = hand.filter((k) => k.kleur === kleur);
  const len = kaarten.length;
  if (len === 0) return false;

  const hasA = kaarten.some((k) => k.rang === Rang.Aas);
  const hasK = kaarten.some((k) => k.rang === Rang.Heer);
  const hasQ = kaarten.some((k) => k.rang === Rang.Vrouw);
  const hasJ = kaarten.some((k) => k.rang === Rang.Boer);
  const has10 = kaarten.some((k) => k.rang === Rang.Tien);

  if (hasA) return true;
  if (hasK && len >= 2) return true;
  if (hasQ && hasJ && len >= 2) return true;
  if (hasQ && len >= 3) return true;
  if (hasJ && has10 && len >= 4) return true;

  return false;
}

export interface VolgbodSituatieDetails {
  isVolgbieder: boolean;
  isAdvancer: boolean;
  oppBod: Bieding;
  oppKleur: BiedKleur;
  oppCardsKleur?: CardsKleur;
  partnerVolgbod?: Bieding;
  partnerKleur?: BiedKleur;
  partnerCardsKleur?: CardsKleur;
}

/**
 * Analyseert de biedcontext om vast te stellen of we in een volgbod-situatie
 * of advancer-situatie (partner van volgbieder) verkeren.
 */
export function analyseerVolgbodSituatie(
  context: BiedContext
): VolgbodSituatieDetails | null {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length === 0) return null;

  const ronde = context.ronde ?? context.fase;
  // Sluit situaties uit waarin de eigen partij opende of herhaalde
  if (ronde === 'opening' || ronde === 'eerste_antwoord' || ronde === 'herbieding') {
    return null;
  }

  // Vind de openingsbieding in het biedverloop
  const openIndex = verloop.findIndex((b) => b.type === BodType.Bod && b.kleur && b.niveau);
  if (openIndex === -1) return null;

  const openBod = verloop[openIndex];
  // NBB Groen 3 behandelt volgbiedingen na een 1-in-kleur opening van de tegenpartij
  if (openBod.niveau !== 1 || !openBod.kleur || openBod.kleur === BiedKleur.SansAtout) {
    return null;
  }

  // Situatie 1: Advancer (partner van de volgbieder)
  // Partner deed een volgbod na de opening van tegenpartij
  if (ronde === 'competitief') {
    const partnerBod = context.laatsteBiedingPartner;
    if (
      partnerBod &&
      partnerBod.type === BodType.Bod &&
      partnerBod.kleur &&
      partnerBod.kleur !== openBod.kleur
    ) {
      const oppCardsKleur = BIED_NAAR_CARDS_KLEUR[openBod.kleur];
      const partnerCardsKleur = BIED_NAAR_CARDS_KLEUR[partnerBod.kleur];
      return {
        isVolgbieder: false,
        isAdvancer: true,
        oppBod: openBod,
        oppKleur: openBod.kleur,
        oppCardsKleur,
        partnerVolgbod: partnerBod,
        partnerKleur: partnerBod.kleur,
        partnerCardsKleur,
      };
    }
  }

  // Situatie 2: Volgbieder (speler is zelf aan beurt om te volgen na tegenpartij opening)
  if (ronde === 'volgbod') {
    const oppCardsKleur = BIED_NAAR_CARDS_KLEUR[openBod.kleur];
    return {
      isVolgbieder: true,
      isAdvancer: false,
      oppBod: openBod,
      oppKleur: openBod.kleur,
      oppCardsKleur,
    };
  }

  return null;
}

/**
 * Controleert of de hand geschikt is voor een Informatiedoublet (NBB Biedermeijer Groen 4).
 * Eisen:
 * - Openingskracht: 13+ HCP.
 * - Kort in de geopende kleur van tegenpartij (singleton of doubleton, <= 2 kaarten).
 * - Geen lange eigen kleur (geen 5+-kaart, want daarmee wordt natuurlijk gevolgd).
 * - Tolerantie voor alle ongeboden kleuren (minimaal een 3-kaart in elke ongeboden kleur).
 */
export function kanInformatiedoubletPlaatsen(
  hand: Hand,
  oppKleur: BiedKleur
): boolean {
  const oppCardsKleur = BIED_NAAR_CARDS_KLEUR[oppKleur];
  if (!oppCardsKleur) return false;

  const hcp = berekenHcp(hand);
  if (hcp < 13) return false;

  const lengtes = berekenKleurlengtes(hand);

  // 1. Kortheid in de geopende kleur (singleton of doubleton)
  if ((lengtes[oppCardsKleur] ?? 0) > 2) return false;

  const alleKleuren: CardsKleur[] = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];

  // 2. Geen lange eigen kleur (>= 5 kaarten -> natuurlijk volgbod)
  for (const k of alleKleuren) {
    if ((lengtes[k] ?? 0) >= 5) {
      return false;
    }
  }

  // 3. Tolerantie voor alle ongeboden kleuren (minstens 3 kaarten in elke ongeboden kleur)
  const ongeboden = alleKleuren.filter((k) => k !== oppCardsKleur);
  for (const k of ongeboden) {
    if ((lengtes[k] ?? 0) < 3) {
      return false;
    }
  }

  return true;
}

/**
 * Bepaalt het volgbod voor de volgbieder conform NBB Biedermeijer Groen 3 & 4:
 * 1. 1SA-volgbod (15-17 HCP, evenwichtig, met dekking / stop in de openingskleur).
 * 2. Informatiedoublet (13+ punten, kort in openingskleur, tolerantie voor ongeboden kleuren).
 * 3. Sprongvolgbod (Intermediate: 12-15 HCP, goede 6-kaart op niveau 2).
 * 4. Volgbod in een kleur op niveau 1 of 2 (evaluatie volgens Regel van Twee en Drie).
 * 5. Pas indien onvoldoende speelslagen of geen geschikte 5+ kaart.
 */
export function bepaalNbbVolgbod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  const situatie = analyseerVolgbodSituatie(context);
  if (!situatie || !situatie.isVolgbieder) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const isKwetsbaar = context.kwetsbaarheid?.wij === true;

  const oppBod = situatie.oppBod;
  const oppKleur = situatie.oppKleur;
  const oppCardsKleur = situatie.oppCardsKleur;
  const oppNiveau = oppBod.niveau ?? 1;
  const oppRang = KLEUR_RANG[oppKleur] ?? 1;

  // 1. 1SA-volgbod (NBB Groen 4): 15-17 HCP, evenwichtige verdeling, mét stop in de geopende kleur
  if (oppNiveau === 1 && oppCardsKleur) {
    const beoordeling = evaluerenHand(hand);
    if (
      beoordeling.evenwichtig &&
      hcp >= 15 &&
      hcp <= 17 &&
      heeftDekkingInKleur(hand, oppCardsKleur)
    ) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.SansAtout,
        },
        '1SA-volgbod (15-17 HCP, evenwichtig, met stop in de geopende kleur)'
      );
    }
  }

  // 2. Het Informatiedoublet (NBB Groen 4): 13+ punten, kort in openingskleur, tolerantie
  if (oppNiveau === 1 && kanInformatiedoubletPlaatsen(hand, oppKleur)) {
    const kleurNaam = KLEUR_NAMEN[oppKleur] ?? 'openingskleur';
    return maakBod(
      {
        type: BodType.Double,
      },
      `Informatiedoublet (13+ punten, openingskracht, kort in ${kleurNaam}, tolerantie)`
    );
  }

  // 3. Sprongvolgbod (Intermediate): 12-15 HCP en een goede 6-kaart op niveau 2
  // (bijv. 1♣-2♦/2♥/2♠, 1♦-2♥/2♠, 1♥-2♠)
  if (hcp >= 12 && hcp <= 15) {
    for (const cardsKleur of [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren]) {
      const l = lengtes[cardsKleur] ?? 0;
      if (l >= 6) {
        // Goede 6-kaart: ten minste 2 tophonneurs (A, K, Q, J)
        const kaartenInKleur = hand.filter((k) => k.kleur === cardsKleur);
        const honneurs = kaartenInKleur.filter(
          (k) => k.rang === Rang.Aas || k.rang === Rang.Heer || k.rang === Rang.Vrouw || k.rang === Rang.Boer
        );
        if (honneurs.length >= 2) {
          const biedKleur = CARDS_NAAR_BIED_KLEUR[cardsKleur];
          const myRang = KLEUR_RANG[biedKleur];
          // Sprongvolgbod op niveau 2 (hoger in rang dan openingsbod op niveau 1)
          if (myRang > oppRang && oppNiveau === 1) {
            return maakBod(
              {
                type: BodType.Bod,
                niveau: 2,
                kleur: biedKleur,
              },
              `Sprongvolgbod (12-15 punten, goede 6-kaart ${KLEUR_SYMBOLEN[biedKleur]})`
            );
          }
        }
      }
    }
  }

  // 2. Regulier volgbod in een kleur (niveau 1 of 2)
  interface Kandidaat {
    cardsKleur: CardsKleur;
    biedKleur: BiedKleur;
    lengte: number;
    minNiveau: number;
    rang: number;
    speelslagen: number;
  }

  const kandidaten: Kandidaat[] = [];

  for (const cardsKleur of [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren]) {
    const l = lengtes[cardsKleur] ?? 0;
    if (l >= 5) {
      const biedKleur = CARDS_NAAR_BIED_KLEUR[cardsKleur];
      const myRang = KLEUR_RANG[biedKleur];
      const minNiveau = myRang > oppRang ? oppNiveau : oppNiveau + 1;

      // Volgboden standaard op niveau 1 of 2
      if (minNiveau <= 2) {
        const speelslagen = berekenSpeelslagen(hand, cardsKleur);
        const minHcp = minNiveau === 1 ? 8 : 10;
        const maxHcp = 16;

        if (hcp >= minHcp && hcp <= maxHcp) {
          if (voldoetAanRegelVanTweeEnDrie(speelslagen, minNiveau, isKwetsbaar)) {
            kandidaten.push({
              cardsKleur,
              biedKleur,
              lengte: l,
              minNiveau,
              rang: myRang,
              speelslagen,
            });
          }
        }
      }
    }
  }

  if (kandidaten.length === 0) {
    return maakBod(
      { type: BodType.Pas },
      'Pas (onvoldoende speelslagenkracht volgens de regel van twee en drie)'
    );
  }

  // Sortering van kandidaten:
  // 1. Laagste minNiveau eerst (1-niveau heeft voorkeur)
  // 2. Langste lengte eerst
  // 3. Hoogste rang eerst (Majors voor Minors)
  kandidaten.sort((a, b) => {
    if (a.minNiveau !== b.minNiveau) return a.minNiveau - b.minNiveau;
    if (b.lengte !== a.lengte) return b.lengte - a.lengte;
    return b.rang - a.rang;
  });

  const beste = kandidaten[0];
  return maakBod(
    {
      type: BodType.Bod,
      niveau: beste.minNiveau,
      kleur: beste.biedKleur,
    },
    `Volgbod ${beste.minNiveau}${KLEUR_SYMBOLEN[beste.biedKleur]} (regel van twee en drie, speelslagenkracht: ${beste.speelslagen})`
  );
}

/**
 * Bepaalt het antwoord van de advancer (partner van de volgbieder) conform NBB Groen 3:
 * 1. Cuebid in de geopende kleur van tegenpartij (mancheforcing / sterk vraagbod, 11+ HCP).
 * 2. Steun aan partner's volgbodkleur (vanaf 3-kaart fit):
 *    - 6-9 punten: 2-niveau steun
 *    - 10-11 punten: 3-niveau inviterende steun
 *    - 12+ punten: 4-niveau manchesteun
 * 3. SA-bod met dekking / stop in tegenpartijkleur (en geen 3+ fit in partners major):
 *    - 8-11 HCP: 1SA
 *    - 12-14 HCP: 2SA (invitatie voor 3SA)
 *    - 15+ HCP: 3SA
 * 4. Nieuwe kleur (constructief 8-11 HCP, 5+ kaart, niet-forcing).
 * 5. Pas.
 */
export function bepaalNbbAdvancerBod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  const situatie = analyseerVolgbodSituatie(context);
  if (!situatie || !situatie.isAdvancer) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const partnerKleur = situatie.partnerKleur!;
  const partnerCardsKleur = situatie.partnerCardsKleur;
  const partnerNiveau = situatie.partnerVolgbod?.niveau ?? 1;
  const oppKleur = situatie.oppKleur;
  const oppCardsKleur = situatie.oppCardsKleur;

  // 0. Reacties op 1SA-volgbod van partner (NBB Biedermeijer Groen 4)
  if (partnerKleur === BiedKleur.SansAtout && partnerNiveau === 1) {
    // 0a. Cuebod als Stayman bij 8+ HCP en een 4-kaart major (♠ of ♥)
    const heeftVierKaartHoog =
      (lengtes[CardsKleur.Schoppen] ?? 0) >= 4 ||
      (lengtes[CardsKleur.Harten] ?? 0) >= 4;

    if (hcp >= 8 && heeftVierKaartHoog) {
      const cueNiveau = situatie.oppBod.niveau ? situatie.oppBod.niveau + 1 : 2;
      return maakBod(
        {
          type: BodType.Bod,
          niveau: cueNiveau,
          kleur: oppKleur,
          alert: true,
        },
        `Cuebod als Stayman na 1SA-volgbod (8+ HCP, 4-kaart hoog)`
      );
    }

    // 0b. 2SA invitatie bij 8-9 HCP (evenwichtig zonder 4-kaart hoog)
    if (hcp >= 8 && hcp <= 9) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.SansAtout,
        },
        `2SA invitatie na 1SA-volgbod (8-9 HCP, evenwichtig)`
      );
    }

    // 0c. 3SA manche bij 10+ HCP
    if (hcp >= 10) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.SansAtout,
        },
        `3SA manche na 1SA-volgbod (10+ HCP, evenwichtig)`
      );
    }

    // 0d. Pas bij < 8 HCP
    return maakBod(
      { type: BodType.Pas },
      `Pas na 1SA-volgbod (< 8 HCP)`
    );
  }

  const partnerFitLengte = partnerCardsKleur ? (lengtes[partnerCardsKleur] ?? 0) : 0;
  const heeftFit = partnerFitLengte >= 3;

  // Bepaal fitpunten (HCP + Goren kortepunten in zijkleuren bij fit)
  const evaluatie = evaluerenHand(hand, (heeftFit && partnerCardsKleur) ? { fitKleur: partnerCardsKleur } : undefined);
  const fitPunten = (heeftFit ? evaluatie.gorenPunten : hcp) ?? hcp;

  // Law 18E: rank of the denominations — bepaal het minimale niveau om het huidige hoogste bod in de veiling te overbieden
  const laatsteBodInVeiling = context.biedverloop
    ?.filter((b) => b.type === BodType.Bod && b.kleur && b.niveau)
    .pop();

  const minNiveauOmTeOverbieden = (gewensteKleur: BiedKleur): number => {
    if (!laatsteBodInVeiling || !laatsteBodInVeiling.niveau || !laatsteBodInVeiling.kleur) {
      return 1;
    }
    const refRang = KLEUR_RANG[laatsteBodInVeiling.kleur] ?? 1;
    const myRang = KLEUR_RANG[gewensteKleur] ?? 1;
    return myRang > refRang ? laatsteBodInVeiling.niveau : laatsteBodInVeiling.niveau + 1;
  };

  // 1. Cuebid in de geopende kleur van tegenpartij (15+ HCP mancheforcing of 11+ met sterke tweekleuren)
  if (oppCardsKleur && (hcp >= 15 || (hcp >= 11 && !heeftFit && lengtes[oppCardsKleur] <= 2))) {
    const oppRang = KLEUR_RANG[oppKleur] ?? 1;
    const partnerRang = KLEUR_RANG[partnerKleur] ?? 1;

    let cueNiveau = 2;
    if (oppRang <= partnerRang && partnerNiveau >= 1) {
      cueNiveau = 2;
    }
    // Zorg dat het bod hoger is dan het partnerbod en het laatste bod in de veiling (Law 18E)
    if (partnerNiveau === 1) {
      cueNiveau = oppRang > partnerRang ? 1 : 2;
    } else {
      cueNiveau = oppRang > partnerRang ? partnerNiveau : partnerNiveau + 1;
    }
    cueNiveau = Math.max(cueNiveau, minNiveauOmTeOverbieden(oppKleur));

    if (cueNiveau <= 4) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: cueNiveau,
          kleur: oppKleur,
          alert: true,
        },
        `Cuebid in de openingskleur van tegenpartij (mancheforcing / sterk vraagbod, 11+ punten)`
      );
    }
  }

  // 2. Directe steun aan partner's volgbodkleur (met 3+ fit)
  if (heeftFit) {
    const minSteunNiveau = minNiveauOmTeOverbieden(partnerKleur);

    if (fitPunten <= 9) {
      // 6-9 steunpunten: 2-niveau
      const gewenstNiveau = partnerNiveau === 1 ? 2 : 3;
      if (gewenstNiveau >= minSteunNiveau) {
        return maakBod(
          {
            type: BodType.Bod,
            niveau: gewenstNiveau,
            kleur: partnerKleur,
          },
          `Steun aan volgbod op 2-niveau (6-9 punten, 3+ fit)`
        );
      }
      // Als de veiling al boven het 2-niveau is, past advancer met slechts 6-9 punten
    } else if (fitPunten <= 11) {
      // 10-11 steunpunten: inviterende steun op 3-niveau
      if (minSteunNiveau <= 3) {
        return maakBod(
          {
            type: BodType.Bod,
            niveau: 3,
            kleur: partnerKleur,
          },
          `Inviterende steun aan volgbod op 3-niveau (10-11 punten, 3+ fit)`
        );
      }
    } else {
      // 12+ steunpunten: manchebod
      const mancheNiveau =
        partnerKleur === BiedKleur.Schoppen || partnerKleur === BiedKleur.Harten ? 4 : 5;
      if (minSteunNiveau <= mancheNiveau) {
        return maakBod(
          {
            type: BodType.Bod,
            niveau: mancheNiveau,
            kleur: partnerKleur,
          },
          `Manchebod ter ondersteuning van volgbod (12+ punten, 3+ fit)`
        );
      }
    }
  }

  // 3. SA-biedingen met stop in de geopende kleur van tegenpartij (zonder 3-kaart major fit)
  if (oppCardsKleur && heeftDekkingInKleur(hand, oppCardsKleur)) {
    const minSaNiveau = minNiveauOmTeOverbieden(BiedKleur.SansAtout);

    if (hcp >= 8 && hcp <= 11 && minSaNiveau <= 1) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.SansAtout,
        },
        `1SA antwoord op volgbod (8-11 HCP, stop in de geopende kleur)`
      );
    }
    if (hcp >= 12 && hcp <= 14 && minSaNiveau <= 2) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.SansAtout,
        },
        `2SA antwoord op volgbod (12-14 HCP, stop in de geopende kleur, inviterend)`
      );
    }
    if (hcp >= 15 && minSaNiveau <= 3) {
      return maakBod(
        {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.SansAtout,
        },
        `3SA antwoord op volgbod (15+ HCP, stop in de geopende kleur)`
      );
    }
  }

  // 4. Nieuwe kleur (constructief 8-11 HCP, 5+ kaart, niet-forcing)
  if (hcp >= 8 && hcp <= 11) {
    for (const cardsKleur of [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren]) {
      if (cardsKleur === partnerCardsKleur || cardsKleur === oppCardsKleur) continue;
      const l = lengtes[cardsKleur] ?? 0;
      if (l >= 5) {
        const biedKleur = CARDS_NAAR_BIED_KLEUR[cardsKleur];
        const myRang = KLEUR_RANG[biedKleur];
        const partnerRang = KLEUR_RANG[partnerKleur];
        const basisMin = myRang > partnerRang ? partnerNiveau : partnerNiveau + 1;
        const minNiveau = Math.max(basisMin, minNiveauOmTeOverbieden(biedKleur));
        if (minNiveau <= 3) {
          return maakBod(
            {
              type: BodType.Bod,
              niveau: minNiveau,
              kleur: biedKleur,
            },
            `Nieuwe kleur na volgbod (8-11 HCP, 5+ kaart, constructief niet-forcing)`
          );
        }
      }
    }
  }

  // 5. Pas als advancer
  return maakBod(
    { type: BodType.Pas },
    'Pas als antwoord op volgbod (onvoldoende waarden)'
  );
}

/**
 * Algemene beslisboom voor de modulaire Response Tree van NBB Volgbiedingen.
 */
export const NBB_VOLGBOD_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'nbb_volgbod_knoop',
    naam: 'NBB Volgbod of Advancer Antwoord',
    conditie: (_hand, context) => analyseerVolgbodSituatie(context) !== null,
    bod: { type: BodType.Pas },
  },
];

/**
 * Modulaire Conventiedefinitie voor NBB Volgbiedingen en Antwoorden (Groen 3).
 */
export const NBB_VOLGBOD_CONVENTIE: ModulaireConventie = {
  id: 'nbb_volgboden',
  naam: 'NBB Volgbiedingen en Antwoorden (Groen 3)',
  beschrijving: 'Volgbiedingen conform de Regel van Twee en Drie en antwoorden van de advancer',
  categorie: 'volgboden',
  appliesTo: (context: BiedContext): boolean => {
    return analyseerVolgbodSituatie(context) !== null;
  },
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    const situatie = analyseerVolgbodSituatie(context);
    if (!situatie) return null;
    if (situatie.isAdvancer) {
      return bepaalNbbAdvancerBod(hand, context);
    }
    return bepaalNbbVolgbod(hand, context);
  },
  responseTree: NBB_VOLGBOD_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => {
    const regels: EnkeleBiedRegel[] = [
      {
        id: 'nbb_volgbod_regel',
        naam: 'NBB Volgbod Regel van Twee en Drie',
        beschrijving: 'Volgbod conform NBB Biedermeijer Groen 3',
        prioriteit: 75,
        voorwaarden: { ronde: 'volgbod' },
        bod: {
          type: BodType.Bod,
          uitleg: 'NBB Volgbod conform de regel van twee en drie',
        },
        uitleg: 'NBB Volgbod conform de regel van twee en drie',
      },
    ];

    return {
      id: 'nbb_volgboden',
      naam: 'NBB Volgbiedingen en Antwoorden',
      beschrijving: 'Volgbiedingen en antwoorden uit NBB Biedermeijer Groen 3',
      categorie: 'volgboden',
      ingeschakeld: true,
      regels,
    };
  },
};
