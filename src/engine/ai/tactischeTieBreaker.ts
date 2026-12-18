/**
 * Sessie 371 — Tactische Tie-Breaker voor PIMC & Equivalente Kaarten
 * (Kaart bijspelen, Uittellen van verdeling & False cards).
 *
 * Vaste ontwerpprincipes:
 * 1. DDS/PIMC blijft altijd leidend op bewezen slagen (tie-breaker werkt uitsluitend
 *    binnen een strikte slag- en contractkansmarge: standaard <= 0.03 slag / <= 0.015 kans).
 * 2. False cards scoren alleen na 5 harde vangrails (o.a. geen verdedigers-false-card
 *    zolang partner nog een aanloop-/tel-/kleurvoorkeursignaal nodig heeft of entree/
 *    troefcontrole in gevaar komt).
 * 3. Volledig puur, deterministisch, schakelbaar en meertalig (NL / EN / FR — B16).
 */

import { Kleur, Rang, type Kaart, type Speler } from '../../types/cards';
import type { PlayRole } from '../../types/cardPlayTracing';
import type { MeertaligeBiedTekst } from '../biddingSchema';
import {
  formatCardToTraceString,
  formatSuitSymbol,
  inferPlayRole,
} from '../bridge/playTracing';
import type { PimcKandidaatScore } from './ddsStrategy';
import type { SpeelContext } from './playPipeline';
import type { UitgeteldeVerdeling } from './tactischeVerdeling';
import {
  evalueerRood0910TieBreakerVoorKandidaat,
  isRood0910HeuristiekenActief,
  type Rood0910RegelId,
} from './rood0910Heuristieken';

export type TactischeRegelId =
  | 'TAC_BIJSPEL_HONNEUR_REDDEN'
  | 'TAC_BIJSPEL_TEMPO_ENTREE'
  | 'TAC_BIJSPEL_DOWN_SCENARIO'
  | 'TAC_UITTELLEN_VERDELING'
  | 'TAC_FALSE_CARD';

export interface TactischeHeuristiekOpties {
  /** Hoofdschakelaar (standaard: true). */
  actief?: boolean;
  /** Pijler 1: Kaart bijspelen (honneurs redden, tempo/entree, down-scenario). */
  kaartBijspelen?: boolean;
  /** Pijler 2: Uittellen van verdeling (open plaatsen & renonce-risico). */
  uittellen?: boolean;
  /** Pijler 3: Gecontroleerde false cards (F1–F3 onder strikte vangrails). */
  falseCards?: boolean;
  /** Sessie 401: Biedermeijer Rood 09 & 10 uitkomst-, naspel-, 3SA-tempo- en open-plekken-heuristieken (standaard: actieve globale schakelaar). */
  rood0910Heuristieken?: boolean;
  /** Maximale PIMC-slagmarge waarbinnen de tie-breaker mag ingrijpen (standaard: 0.03). */
  maxSlagMarge?: number;
  /** Maximale IMP-contractkansmarge waarbinnen de tie-breaker mag ingrijpen (standaard: 0.015). */
  maxKansMarge?: number;
}

export const STANDAARD_TACTISCHE_OPTIES: Required<TactischeHeuristiekOpties> = {
  actief: true,
  kaartBijspelen: true,
  uittellen: true,
  falseCards: true,
  rood0910Heuristieken: true,
  maxSlagMarge: 0.03,
  maxKansMarge: 0.015,
};

export interface TactischeScoreBreakdown {
  kaartBijspelen: number;
  uittellen: number;
  falseCard: number;
  rood0910?: number;
  rood0910RegelId?: Rood0910RegelId;
  totaal: number;
  dominanteRegelId?: TactischeRegelId;
  reden?: Required<MeertaligeBiedTekst>;
}

export interface TactischeTieBreakerResultaat {
  gekozen: PimcKandidaatScore;
  heeftTieBreakGewijzigd: boolean;
  toegepasteRegelId?: TactischeRegelId;
  reden?: Required<MeertaligeBiedTekst>;
  beoordeeldeKandidaten: number;
}

export interface KostelozeFalseCardResultaat {
  kaart: Kaart;
  regelId: 'TAC_FALSE_CARD';
  reden: Required<MeertaligeBiedTekst>;
}

const RANG_WAARDEN: Readonly<Record<Rang, number>> = {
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

function normaliseerRang(rang: Rang | string): Rang {
  return (rang as string) === 'T' ? Rang.Tien : (rang as Rang);
}

function rangWaarde(rang: Rang | string): number {
  return RANG_WAARDEN[normaliseerRang(rang)] ?? 0;
}

function kaartSleutel(kaart: Kaart): string {
  return `${kaart.kleur}:${rangWaarde(kaart.rang)}`;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && rangWaarde(a.rang) === rangWaarde(b.rang);
}

function verzamelGespeeldeSleutels(context: SpeelContext): Set<string> {
  const set = new Set<string>();
  for (const slag of context.gespeeldeSlagen ?? []) {
    for (const item of slag.kaarten ?? []) {
      set.add(kaartSleutel(item.kaart));
    }
    if (slag.winnendeKaart) {
      set.add(kaartSleutel(slag.winnendeKaart));
    }
  }
  for (const k of context.huidigeSlag ?? []) {
    set.add(kaartSleutel(k));
  }
  return set;
}

function isMeesterKaartInKleur(
  kaart: Kaart,
  gespeeldeSleutels: ReadonlySet<string>
): boolean {
  const w = rangWaarde(kaart.rang);
  for (let r = 14; r > w; r--) {
    if (!gespeeldeSleutels.has(`${kaart.kleur}:${r}`)) {
      return false;
    }
  }
  return true;
}

/**
 * Controleert of twee kaarten in dezelfde kleur strategisch gelijkwaardig zijn
 * (direct aaneengesloten of uitsluitend gescheiden door reeds gespeelde kaarten).
 */
function zijnStrategischGelijkwaardig(
  a: Kaart,
  b: Kaart,
  gespeeldeSleutels: ReadonlySet<string>
): boolean {
  if (a.kleur !== b.kleur) return false;
  const rA = rangWaarde(a.rang);
  const rB = rangWaarde(b.rang);
  if (rA === rB) return true;
  const laag = Math.min(rA, rB);
  const hoog = Math.max(rA, rB);
  for (let r = laag + 1; r < hoog; r++) {
    if (!gespeeldeSleutels.has(`${a.kleur}:${r}`)) {
      return false;
    }
  }
  return true;
}

/**
 * Detecteert of een kleur in eigen hand een kwetsbare gedekte honneur bevat
 * (zoals H-x, V-x-x of B-x-x-x) die bij afwerpen van een dekkaart direct bloot komt te liggen.
 */
function heeftKwetsbareGedekteHonneur(
  kaartenInKleur: readonly Kaart[],
  gespeeldeSleutels: ReadonlySet<string>
): boolean {
  if (kaartenInKleur.length === 0) return false;
  const gesorteerd = [...kaartenInKleur].sort(
    (a, b) => rangWaarde(b.rang) - rangWaarde(a.rang)
  );
  const top = gesorteerd[0];
  if (isMeesterKaartInKleur(top, gespeeldeSleutels)) {
    return false;
  }
  const topW = rangWaarde(top.rang);
  // H-x (lengte 2), V-x-x (lengte 2..3), B-x-x-x (lengte 3..4)
  if (topW === 13 && gesorteerd.length === 2) return true;
  if (topW === 12 && gesorteerd.length >= 2 && gesorteerd.length <= 3) return true;
  if (topW === 11 && gesorteerd.length >= 3 && gesorteerd.length <= 4) return true;
  return false;
}

function bepaalHuidigeSlagWinnaarKaart(
  huidigeSlag: readonly Kaart[],
  troef?: Kleur
): Kaart | undefined {
  if (huidigeSlag.length === 0) return undefined;
  const voorgespeeld = huidigeSlag[0].kleur;
  if (troef) {
    const troeven = huidigeSlag.filter((k) => k.kleur === troef);
    if (troeven.length > 0) {
      return troeven.reduce((best, k) =>
        rangWaarde(k.rang) > rangWaarde(best.rang) ? k : best
      );
    }
  }
  const inKleur = huidigeSlag.filter((k) => k.kleur === voorgespeeld);
  if (inKleur.length === 0) return huidigeSlag[0];
  return inKleur.reduce((best, k) =>
    rangWaarde(k.rang) > rangWaarde(best.rang) ? k : best
  );
}

function verslaatKaartInSlag(
  kandidaat: Kaart,
  huidigeWinnaar: Kaart,
  voorgespeeld: Kleur,
  troef?: Kleur
): boolean {
  const kandTroef = Boolean(troef && kandidaat.kleur === troef);
  const winTroef = Boolean(troef && huidigeWinnaar.kleur === troef);
  if (kandTroef && !winTroef) return true;
  if (!kandTroef && winTroef) return false;
  if (kandTroef && winTroef) {
    return rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang);
  }
  if (kandidaat.kleur !== voorgespeeld) return false;
  if (huidigeWinnaar.kleur !== voorgespeeld) return true;
  return rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang);
}

/**
 * Strenge vangrail voor verdedigers: retourneert `true` als een false card voor
 * deze verdediger verboden is (partner heeft nog signaal nodig, vroege slag,
 * eerste afwerp, of troefcontrole/entree dreigt verstoord te worden).
 */
function isVerdedigerFalseCardGeblokkeerd(
  context: SpeelContext,
  kaart: Kaart,
  verdeling?: UitgeteldeVerdeling
): boolean {
  const trickNumber =
    context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);
  const positieInSlag = context.huidigeSlag.length; // 0=uitkomst, 1=2e, 2=3e, 3=4e
  const voorgespeeld = context.huidigeSlag[0]?.kleur;

  // 1. Nooit op een uitkomst (1e hand): systeem-uitkomsten blijven heilig
  if (positieInSlag === 0) return true;

  // 2. Nooit bij een troefkaart als tegenstanders nog troeven kunnen hebben
  if (context.troef && kaart.kleur === context.troef) {
    return true;
  }

  // 3. Nooit in 3e hand onder partners uitkomst/voorspel (partner verwacht aan-/af- of telsignaal)
  if (positieInSlag === 2 && trickNumber <= 8) {
    return true;
  }

  // 4. Nooit bij afwerpen in de eerste 8 slagen (partner leest aan-/af- of kleurvoorkeursignaal)
  if (voorgespeeld && kaart.kleur !== voorgespeeld && trickNumber <= 8) {
    return true;
  }

  // 5. Als expliciet een signaalsysteem actief is en partner nog aan slag kan komen in slag 1..5
  if (context.signalSystem && trickNumber <= 5) {
    return true;
  }

  // 6. Als partner mogelijk nog een down-beslissing moet nemen met > 1 slag nodig
  if (verdeling && verdeling.downDoelVerdediging >= 2 && trickNumber <= 6) {
    return true;
  }

  return false;
}

function losOptiesOp(
  opties?: TactischeHeuristiekOpties
): Required<TactischeHeuristiekOpties> {
  return {
    actief: opties?.actief ?? STANDAARD_TACTISCHE_OPTIES.actief,
    kaartBijspelen:
      opties?.kaartBijspelen ?? STANDAARD_TACTISCHE_OPTIES.kaartBijspelen,
    uittellen: opties?.uittellen ?? STANDAARD_TACTISCHE_OPTIES.uittellen,
    falseCards: opties?.falseCards ?? STANDAARD_TACTISCHE_OPTIES.falseCards,
    rood0910Heuristieken: isRood0910HeuristiekenActief(opties),
    maxSlagMarge:
      opties?.maxSlagMarge ?? STANDAARD_TACTISCHE_OPTIES.maxSlagMarge,
    maxKansMarge:
      opties?.maxKansMarge ?? STANDAARD_TACTISCHE_OPTIES.maxKansMarge,
  };
}

function maakMeertaligeReden(
  regelId: TactischeRegelId,
  kaart: Kaart
): Required<MeertaligeBiedTekst> {
  const kStr = formatCardToTraceString(kaart);
  const sym = formatSuitSymbol(kaart.kleur);
  switch (regelId) {
    case 'TAC_BIJSPEL_HONNEUR_REDDEN':
      return {
        nl: `Kaart bijspelen (honneurs redden): kies ${kStr} om kwetsbare honneurs gedekt te houden bij gelijke slagverwachting.`,
        en: `Card play (save honors): choose ${kStr} to keep vulnerable honors guarded at equal expected tricks.`,
        fr: `Jeu de la carte (protéger les honneurs) : choisit ${kStr} pour garder les honneurs vulnérables protégés à levées égales.`,
      };
    case 'TAC_BIJSPEL_TEMPO_ENTREE':
      return {
        nl: `Kaart bijspelen (tempo & entrees): kies ${kStr} om communicatie en entrees te bewaken bij gelijke slagverwachting.`,
        en: `Card play (tempo & entries): choose ${kStr} to preserve communication and entries at equal expected tricks.`,
        fr: `Jeu de la carte (tempo & rentrées) : choisit ${kStr} pour préserver les communications et rentrées à levées égales.`,
      };
    case 'TAC_BIJSPEL_DOWN_SCENARIO':
      return {
        nl: `Kaart bijspelen (down-scenario): kies ${kStr} om de benodigde down-slag veilig te stellen.`,
        en: `Card play (defeating scenario): choose ${kStr} to secure the required setting trick.`,
        fr: `Jeu de la carte (plan de chute) : choisit ${kStr} pour assurer la levée de chute nécessaire.`,
      };
    case 'TAC_UITTELLEN_VERDELING':
      return {
        nl: `Uittellen van verdeling: kies ${kStr} in ${sym} op basis van uitgetelde lengtes en open plaatsen.`,
        en: `Counting distribution: choose ${kStr} in ${sym} based on counted suit lengths and vacant places.`,
        fr: `Comptage de la distribution : choisit ${kStr} à ${sym} selon les longueurs comptées et les places vacantes.`,
      };
    case 'TAC_FALSE_CARD':
      return {
        nl: `False card: speel kosteloos ${kStr} uit gelijkwaardige kaarten om de tegenstander minder informatie te geven.`,
        en: `False card: play ${kStr} from equivalent cards at zero trick cost to obscure the layout for opponents.`,
        fr: `Fausse carte : joue ${kStr} parmi des cartes équivalentes sans perte de levée pour masquer la distribution.`,
      };
  }
}

function evalueerKandidaatTactisch(
  kand: PimcKandidaatScore,
  beste: PimcKandidaatScore,
  inMarge: readonly PimcKandidaatScore[],
  context: SpeelContext,
  role: PlayRole,
  verdeling: UitgeteldeVerdeling,
  gespeeldeSleutels: ReadonlySet<string>,
  eigenHand: readonly Kaart[],
  opties: Required<TactischeHeuristiekOpties>
): TactischeScoreBreakdown {
  const kaart = kand.kaart;
  const rW = rangWaarde(kaart.rang);
  const positieInSlag = context.huidigeSlag.length;
  const voorgespeeld = context.huidigeSlag[0]?.kleur;
  const isAfwerp = Boolean(
    voorgespeeld &&
      kaart.kleur !== voorgespeeld &&
      (!context.troef || kaart.kleur !== context.troef)
  );
  const isVerdediger = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
  const eigenInKleur = eigenHand.filter((c) => c.kleur === kaart.kleur);
  const huidigeWinnaar = bepaalHuidigeSlagWinnaarKaart(
    context.huidigeSlag,
    context.troef
  );
  const wintSlagNu = Boolean(
    positieInSlag > 0 &&
      voorgespeeld &&
      huidigeWinnaar &&
      verslaatKaartInSlag(kaart, huidigeWinnaar, voorgespeeld, context.troef)
  );

  let bijspelScore = 0;
  let bijspelSubRegel:
    | 'TAC_BIJSPEL_HONNEUR_REDDEN'
    | 'TAC_BIJSPEL_TEMPO_ENTREE'
    | 'TAC_BIJSPEL_DOWN_SCENARIO' = 'TAC_BIJSPEL_HONNEUR_REDDEN';
  let maxBijspelImpact = 0;

  const registreerBijspel = (
    delta: number,
    regel:
      | 'TAC_BIJSPEL_HONNEUR_REDDEN'
      | 'TAC_BIJSPEL_TEMPO_ENTREE'
      | 'TAC_BIJSPEL_DOWN_SCENARIO'
  ) => {
    bijspelScore += delta;
    if (Math.abs(delta) > maxBijspelImpact) {
      maxBijspelImpact = Math.abs(delta);
      bijspelSubRegel = regel;
    }
  };

  // =========================================================================
  // PIJLER 1 — Kaart bijspelen (honneurs redden, tempo/entree, down-scenario)
  // =========================================================================
  if (opties.kaartBijspelen) {
    // 1A. Honneurs redden bij afwerpen of verloren slag
    if (isAfwerp) {
      const kleurKwetsbaar = heeftKwetsbareGedekteHonneur(
        eigenInKleur,
        gespeeldeSleutels
      );
      if (kleurKwetsbaar) {
        registreerBijspel(-4.5, 'TAC_BIJSPEL_HONNEUR_REDDEN');
      } else if (
        rW <= 9 &&
        !isMeesterKaartInKleur(kaart, gespeeldeSleutels) &&
        !eigenInKleur.some((c) => rangWaarde(c.rang) >= 12)
      ) {
        // Veilig vuiltje uit een dode/ongevaarlijke kleur
        registreerBijspel(3.5, 'TAC_BIJSPEL_HONNEUR_REDDEN');
      } else if (rW >= 12 && !isMeesterKaartInKleur(kaart, gespeeldeSleutels)) {
        registreerBijspel(-3.0, 'TAC_BIJSPEL_HONNEUR_REDDEN');
      }
    } else if (
      positieInSlag > 0 &&
      voorgespeeld &&
      kaart.kleur === voorgespeeld &&
      !wintSlagNu &&
      rW >= 12 &&
      eigenInKleur.some((c) => rangWaarde(c.rang) <= 9)
    ) {
      // Niet zinloos een losse H/V opofferen in een al verloren slag terwijl er een spotkaart is
      registreerBijspel(-3.0, 'TAC_BIJSPEL_HONNEUR_REDDEN');
    }

    // 1B. Tempo & entrees bewaken
    if (!isVerdediger && context.dummy && context.dummy.length > 0) {
      const dummyInKleur = context.dummy.filter((c) => c.kleur === kaart.kleur);
      // Behoud brugkaart naar lange dummykleur met meesterkaart (bijv. niet de enige kleine oversteek weggooien)
      if (
        isAfwerp &&
        eigenInKleur.length === 1 &&
        dummyInKleur.length >= 3 &&
        dummyInKleur.some((c) => isMeesterKaartInKleur(c, gespeeldeSleutels))
      ) {
        registreerBijspel(-3.5, 'TAC_BIJSPEL_TEMPO_ENTREE');
      }
      // Bij voorspelen: voorkeur voor het vrijmaken/deblokkeren van een hoge singleton in korte hand
      if (
        positieInSlag === 0 &&
        eigenInKleur.length === 1 &&
        rW >= 12 &&
        dummyInKleur.length >= 3 &&
        isMeesterKaartInKleur(kaart, gespeeldeSleutels)
      ) {
        registreerBijspel(2.5, 'TAC_BIJSPEL_TEMPO_ENTREE');
      }
    } else if (isVerdediger && positieInSlag === 0) {
      // Verdediger aan slag: niet onnodig onder een kwetsbare vork (A-V, H-B, H-x) uitkomen
      const heeftAas = eigenInKleur.some((c) => c.rang === Rang.Aas);
      const heeftHeer = eigenInKleur.some((c) => c.rang === Rang.Heer);
      const heeftVrouw = eigenInKleur.some((c) => c.rang === Rang.Vrouw);
      const heeftBoer = eigenInKleur.some((c) => c.rang === Rang.Boer);
      const isTenace =
        (heeftAas && heeftVrouw && !heeftHeer) ||
        (heeftHeer && heeftBoer && !heeftVrouw && !heeftAas);
      if (isTenace && rW <= 10) {
        registreerBijspel(-2.5, 'TAC_BIJSPEL_TEMPO_ENTREE');
      }
    }

    // 1C. Spelen op het juiste down-scenario (verdediger)
    if (isVerdediger) {
      const kaartIsMeester = isMeesterKaartInKleur(kaart, gespeeldeSleutels);
      const kaartIsTroef = Boolean(context.troef && kaart.kleur === context.troef);
      const kanAfgetroefdWorden =
        Boolean(context.troef && !kaartIsTroef) &&
        verdeling.onbekendeSpelers.some(
          (sp) =>
            (sp === verdeling.leiderSeat || sp === verdeling.dummySeat) &&
            verdeling.bounds[sp][kaart.kleur].min === 0 &&
            verdeling.bounds[sp][kaart.kleur].max === 0 &&
            verdeling.bounds[sp][context.troef!].max > 0
        );

      if (verdeling.downDoelVerdediging === 1) {
        // Nog precies 1 slag nodig voor down: incasseer een zekere meesterkaart direct!
        if (kaartIsMeester && !kanAfgetroefdWorden && (positieInSlag === 0 || wintSlagNu)) {
          registreerBijspel(4.5, 'TAC_BIJSPEL_DOWN_SCENARIO');
        } else if (positieInSlag === 0 && rW <= 9 && !kaartIsMeester) {
          registreerBijspel(-1.5, 'TAC_BIJSPEL_DOWN_SCENARIO');
        }
      } else if (verdeling.downDoelVerdediging >= 2 && isAfwerp) {
        // Nog 2+ slagen nodig: gooi geen potentieel aanvals-/entree-honneur weg
        if (rW >= 11) {
          registreerBijspel(-2.0, 'TAC_BIJSPEL_DOWN_SCENARIO');
        }
      }
    }
  }

  // =========================================================================
  // PIJLER 2 — Uittellen van verdeling (open plaatsen & renonce-risico)
  // =========================================================================
  let uittelScore = 0;
  if (opties.uittellen) {
    const kleur = kaart.kleur;
    const isTroefKleur = Boolean(context.troef && kleur === context.troef);

    if (positieInSlag === 0 && context.troef && !isTroefKleur) {
      // Controleer of een tegenstander bewezen renonce is in deze kleur én nog troef heeft
      const tegenpartijRenonceMetTroef = verdeling.onbekendeSpelers.some((sp) => {
        const isTegen = isVerdediger
          ? sp === verdeling.leiderSeat || sp === verdeling.dummySeat
          : sp !== verdeling.leiderSeat && sp !== verdeling.dummySeat;
        if (!isTegen) return false;
        return (
          verdeling.bounds[sp][kleur].max === 0 &&
          verdeling.bounds[sp][context.troef!].max > 0
        );
      });
      if (tegenpartijRenonceMetTroef) {
        uittelScore -= 3.0;
      }
    }

    // Als een kleur van een onbekende speler exact uitgeteld is (min === max) en wij veilig kunnen uitspelen
    if (positieInSlag === 0 && !isVerdediger && verdeling.onbekendeSpelers.length === 2) {
      const [o1, o2] = verdeling.onbekendeSpelers;
      const b1 = verdeling.bounds[o1][kleur];
      const b2 = verdeling.bounds[o2][kleur];
      if (b1.max === 0 && b2.min > 0 && isMeesterKaartInKleur(kaart, gespeeldeSleutels)) {
        // Bekende verdeling geeft heldere route zonder verrassing
        uittelScore += 1.5;
      }
    }

    // Regel van 11 bij SA: als we als leider in slag 1 op een 4e-van-boven uitkomst zitten
    if (
      !isVerdediger &&
      !context.troef &&
      verdeling.uitkomstDeductie &&
      verdeling.uitkomstDeductie.kleur === kleur &&
      verdeling.uitkomstDeductie.regelVanElfHogereBijPartnerVanUitkomer === 0 &&
      positieInSlag === 1 &&
      rW <= 9
    ) {
      // 3e hand heeft 0 kaarten hoger dan de uitkomstkaart -> laag bijspelen wint goedkoop of dwingt niets weg
      uittelScore += 2.0;
    }
  }

  // =========================================================================
  // PIJLER 3 — False cards (F1–F3 onder 5 strikte vangrails)
  // =========================================================================
  let falseCardScore = 0;
  if (opties.falseCards) {
    // Vangrail 1: strikt slag-neutraal t.o.v. beste PIMC-kandidaat
    const isStriktSlagNeutraal =
      beste.verwachteSlagen - kand.verwachteSlagen <= 0.015 &&
      beste.kansContract - kand.kansContract <= 0.01;

    // Vangrail 2: er moet een andere gelijkwaardige kandidaat in dezelfde kleur binnen inMarge zijn
    const gelijkeKandidatenInKleur = inMarge.filter(
      (c) =>
        c.kaart.kleur === kaart.kleur &&
        zijnStrategischGelijkwaardig(c.kaart, kaart, gespeeldeSleutels)
    );

    // Vangrail 3: verdedigers-signaal/communicatie-check
    const verdedigerGeblokkeerd =
      isVerdediger && isVerdedigerFalseCardGeblokkeerd(context, kaart, verdeling);

    if (
      isStriktSlagNeutraal &&
      gelijkeKandidatenInKleur.length >= 2 &&
      !verdedigerGeblokkeerd
    ) {
      const hoogsteGelijkeW = Math.max(
        ...gelijkeKandidatenInKleur.map((c) => rangWaarde(c.kaart.rang))
      );
      const laagsteGelijkeW = Math.min(
        ...gelijkeKandidatenInKleur.map((c) => rangWaarde(c.kaart.rang))
      );

      // F1: Winnen in 4e hand (of als leider) met de HOOGSTE van gelijke honneurs (bijv. ♠H uit ♠H-V)
      if (
        !isVerdediger &&
        positieInSlag === 3 &&
        wintSlagNu &&
        rW === hoogsteGelijkeW &&
        laagsteGelijkeW >= 10 &&
        hoogsteGelijkeW > laagsteGelijkeW
      ) {
        falseCardScore += 2.8;
      }
      // F2: Onder onvermijdelijk verlies in een al verloren slag met gelijke tussen-honneurs (V-B, B-10, 10-9)
      else if (
        positieInSlag > 0 &&
        voorgespeeld === kaart.kleur &&
        !wintSlagNu &&
        rW === hoogsteGelijkeW &&
        laagsteGelijkeW >= 9 &&
        hoogsteGelijkeW <= 12 &&
        hoogsteGelijkeW > laagsteGelijkeW
      ) {
        falseCardScore += 1.6;
      }
      // F3: Leider maskeert spotkaart-telling met hogere gelijkwaardige middenkaart (6..9)
      else if (
        !isVerdediger &&
        positieInSlag > 0 &&
        voorgespeeld === kaart.kleur &&
        !wintSlagNu &&
        rW === hoogsteGelijkeW &&
        laagsteGelijkeW >= 6 &&
        hoogsteGelijkeW <= 9 &&
        hoogsteGelijkeW > laagsteGelijkeW
      ) {
        falseCardScore += 1.2;
      }
    }
  }

  // =========================================================================
  // PIJLER 4 — Sessie 401: Biedermeijer Rood 09 & 10 lichte tie-breakers
  // (uitkomstplan troef/bijkleur, Lavinthal-spotkaart bij introever,
  // 3SA tempo-switch/hold-up, open plekken & gevaarlijke hand)
  // =========================================================================
  const rood0910Eval = opties.rood0910Heuristieken
    ? evalueerRood0910TieBreakerVoorKandidaat({
        kaart,
        inMarge,
        context,
        isVerdediger,
        verdeling,
        gespeeldeSleutels,
        eigenHand,
        wintSlagNu,
      })
    : { score: 0 };

  const gewogenBijspel = bijspelScore * 1.0;
  const gewogenUittel = uittelScore * 0.85;
  const gewogenFalseCard = falseCardScore * 0.45;
  const gewogenRood0910 = rood0910Eval.score * 0.9;
  const totaal = gewogenBijspel + gewogenUittel + gewogenFalseCard + gewogenRood0910;

  let dominanteRegelId: TactischeRegelId | undefined;
  let dominanteReden: Required<MeertaligeBiedTekst> | undefined;
  const absBijspel = Math.abs(gewogenBijspel);
  const absUittel = Math.abs(gewogenUittel);
  const absFalse = Math.abs(gewogenFalseCard);
  const absRood = Math.abs(gewogenRood0910);
  const maxAbs = Math.max(absBijspel, absUittel, absFalse, absRood);

  if (maxAbs > 0.01) {
    if (absRood >= absBijspel && absRood >= absUittel && absRood >= absFalse && rood0910Eval.regelId) {
      dominanteRegelId =
        rood0910Eval.regelId === 'ROOD09_OPEN_PLEKKEN_SNIT' ||
        rood0910Eval.regelId === 'ROOD09_GEVAARLIJKE_HAND'
          ? 'TAC_UITTELLEN_VERDELING'
          : 'TAC_BIJSPEL_TEMPO_ENTREE';
      dominanteReden = rood0910Eval.reden;
    } else if (absBijspel >= absUittel && absBijspel >= absFalse) {
      dominanteRegelId = bijspelSubRegel;
    } else if (absUittel >= absFalse) {
      dominanteRegelId = 'TAC_UITTELLEN_VERDELING';
    } else {
      dominanteRegelId = 'TAC_FALSE_CARD';
    }
  }

  return {
    kaartBijspelen: gewogenBijspel,
    uittellen: gewogenUittel,
    falseCard: gewogenFalseCard,
    ...(gewogenRood0910 !== 0 ? { rood0910: gewogenRood0910 } : {}),
    ...(rood0910Eval.regelId ? { rood0910RegelId: rood0910Eval.regelId } : {}),
    totaal,
    dominanteRegelId,
    reden:
      dominanteReden ??
      (dominanteRegelId ? maakMeertaligeReden(dominanteRegelId, kaart) : undefined),
  };
}

/**
 * Past de tactische tie-breaker toe op een (op PIMC-kwaliteit voorgesorteerde)
 * kandidatenlijst. Garandeert dat bewezen DDS/PIMC-slagwinst buiten de marge
 * NOOIT wordt overruled.
 */
export function kiesTactischeTieBreakerVoorPimc(
  gesorteerdeKandidaten: readonly PimcKandidaatScore[],
  context: SpeelContext,
  verdeling: UitgeteldeVerdeling,
  opties?: TactischeHeuristiekOpties,
  scoreVorm: 'imp' | 'mp' = 'imp'
): TactischeTieBreakerResultaat {
  if (gesorteerdeKandidaten.length === 0) {
    throw new Error('kiesTactischeTieBreakerVoorPimc vereist minstens één kandidaat.');
  }

  const eff = losOptiesOp(opties);
  const standaardBeste = gesorteerdeKandidaten[0];

  if (!eff.actief || gesorteerdeKandidaten.length === 1) {
    return {
      gekozen: standaardBeste,
      heeftTieBreakGewijzigd: false,
      beoordeeldeKandidaten: 1,
    };
  }

  // Filter strikt naar opgeloste kandidaten binnen de strakke PIMC-marge van standaardBeste
  const inMarge = gesorteerdeKandidaten.filter((c) => {
    if (c.evaluatieStatus === 'incomplete') return false;
    const slagDiff = standaardBeste.verwachteSlagen - c.verwachteSlagen;
    if (slagDiff > eff.maxSlagMarge + 1e-9) return false;
    if (scoreVorm === 'imp') {
      const kansDiff = standaardBeste.kansContract - c.kansContract;
      if (kansDiff > eff.maxKansMarge + 1e-9) return false;
    }
    return true;
  });

  if (inMarge.length <= 1) {
    return {
      gekozen: standaardBeste,
      heeftTieBreakGewijzigd: false,
      beoordeeldeKandidaten: inMarge.length,
    };
  }

  const aanZet: Speler = context.positie ?? verdeling.aanZet;
  const role = inferPlayRole(
    aanZet,
    context.leiderPositie,
    context.dummyPositie,
    context.huidigeSlag.length + 1
  );
  const gespeeldeSleutels = verzamelGespeeldeSleutels(context);
  const eigenHand =
    context.hand && context.hand.length > 0
      ? context.hand.filter((c) => !gespeeldeSleutels.has(kaartSleutel(c)))
      : context.legaleKaarten;

  const beoordeeld = inMarge.map((kand, idx) => ({
    kand,
    idx,
    breakdown: evalueerKandidaatTactisch(
      kand,
      standaardBeste,
      inMarge,
      context,
      role,
      verdeling,
      gespeeldeSleutels,
      eigenHand,
      eff
    ),
  }));

  beoordeeld.sort((a, b) => {
    // 1. Tactische score (alleen als er een duidelijk verschil is > 0.25)
    if (Math.abs(b.breakdown.totaal - a.breakdown.totaal) > 0.25) {
      return b.breakdown.totaal - a.breakdown.totaal;
    }
    // 2. Terugval op PIMC-volgorde (behoudt hogere verwachte slagen / kans)
    return a.idx - b.idx;
  });

  const winnaar = beoordeeld[0];
  const gewijzigd = !zijnKaartenGelijk(winnaar.kand.kaart, standaardBeste.kaart);
  const heeftPositieveTactischeReden =
    winnaar.breakdown.dominanteRegelId !== undefined &&
    (gewijzigd || winnaar.breakdown.totaal >= 0.5);

  return {
    gekozen: winnaar.kand,
    heeftTieBreakGewijzigd: gewijzigd,
    toegepasteRegelId: heeftPositieveTactischeReden
      ? winnaar.breakdown.dominanteRegelId
      : undefined,
    reden: heeftPositieveTactischeReden ? winnaar.breakdown.reden : undefined,
    beoordeeldeKandidaten: inMarge.length,
  };
}

/**
 * Lichtgewicht, 100% kosteloze false-card-hook voor Laag 2 (`playPipeline.ts`)
 * uitsluitend tussen strikt gelijkwaardige honneurs in dezelfde kleur.
 *
 * Momenteel bewust beperkt tot Patroon F1 (leider/dummy wint in 4e hand met
 * hoogste van gelijke honneurs, bijv. ♠H uit ♠H-V) zodat:
 * - de gekozen kleur en slagwinnaar van `Alpha 0.359` NOOIT veranderen,
 * - geen enkele verdedigers-signaalregel ooit verstoord wordt.
 */
export function evalueerKostelozeFalseCardBijGelijkeKaarten(
  standaardKaart: Kaart,
  legaleKaarten: readonly Kaart[],
  context: SpeelContext,
  role: PlayRole,
  opties?: TactischeHeuristiekOpties
): KostelozeFalseCardResultaat | undefined {
  const eff = losOptiesOp(opties);
  if (!eff.actief || !eff.falseCards) return undefined;

  // Strikte vangrail: nooit voor verdedigers wanneer partner nog een signaal nodig heeft
  const isVerdediger = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
  if (isVerdediger) {
    if (isVerdedigerFalseCardGeblokkeerd(context, standaardKaart)) {
      return undefined;
    }
    // In Laag 2 houden we verdedigers volledig op standaard signaal-/bijspelregels;
    // verdedigers-false-cards verlopen uitsluitend via bewezen slag-neutrale PIMC-evaluatie.
    return undefined;
  }

  // Patroon F1 voor leider/dummy: winnen in 4e hand met hoogste van gelijke honneurs (H uit H-V, A uit A-H, V uit V-B)
  if (context.huidigeSlag.length !== 3) return undefined;
  const voorgespeeld = context.huidigeSlag[0]?.kleur;
  if (!voorgespeeld || standaardKaart.kleur !== voorgespeeld) return undefined;
  // Geen false card in de troefkleur (troefcontrole en tellen zijn gevoeliger)
  if (context.troef && standaardKaart.kleur === context.troef) return undefined;

  const huidigeWinnaar = bepaalHuidigeSlagWinnaarKaart(
    context.huidigeSlag,
    context.troef
  );
  if (
    !huidigeWinnaar ||
    !verslaatKaartInSlag(standaardKaart, huidigeWinnaar, voorgespeeld, context.troef)
  ) {
    return undefined;
  }

  // Moet een honneur (10/B/V/H) zijn met een direct hogere gelijkwaardige honneur in hand
  const stdW = rangWaarde(standaardKaart.rang);
  if (stdW < 10) return undefined;

  const gespeeldeSleutels = verzamelGespeeldeSleutels(context);
  const hogereGelijke = legaleKaarten
    .filter(
      (c) =>
        c.kleur === standaardKaart.kleur &&
        rangWaarde(c.rang) > stdW &&
        zijnStrategischGelijkwaardig(c, standaardKaart, gespeeldeSleutels)
    )
    .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));

  if (hogereGelijke.length === 0) return undefined;

  const hoogste = hogereGelijke[0];
  return {
    kaart: hoogste,
    regelId: 'TAC_FALSE_CARD',
    reden: maakMeertaligeReden('TAC_FALSE_CARD', hoogste),
  };
}
