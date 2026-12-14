/**
 * Sessie 371 — Tactische Verdelingsdeductie (Uittellen van verdeling).
 *
 * Pure, deterministische analysemodule (Grondregel B10) die uitsluitend publiek
 * zichtbare spelinformatie verwerkt (eigen hand, open dummy, biedverloop,
 * uitkomst, gespeelde slagen en gebleken renonces — NOOIT verborgen handen uit
 * `context.deal`):
 * 1. Sluitende 13-kaarts verdelingspropagatie (`min` / `max` per onbekende speler × kleur).
 * 2. Uitkomst-deductie (Regel van 11 bij 4e van boven in SA, serie-ontkenning,
 *    kortheid-indicatie in troefcontracten).
 * 3. Publiek verdedigers-down-doel (`downDoelVerdediging`) voor down-scenario-keuzes.
 */

import { Kleur, Rang, type Kaart, type Speler } from '../../types/cards';
import { getPartnerSeat, inferPlayRole } from '../bridge/playTracing';
import { leidProfielenAfUitBiedverloop } from './handCounting';
import type { GespeeldeSlagInfo, SpeelContext } from './playPipeline';

export interface KleurLengteGrenzen {
  min: number;
  max: number;
}

export interface UitkomstDeductie {
  uitkomer: Speler;
  kleur: Kleur;
  uitkomstKaart: Kaart;
  /** Bij 4e-van-boven uitkomst in SA: 11 - rangWaarde(uitkomst) min zichtbare hogere kaarten. */
  regelVanElfHogereBijPartnerVanUitkomer?: number;
  /** Minimale oorspronkelijke kleurlengte van de uitkomer op basis van de uitkomst. */
  minOrigineleLengteUitkomer?: number;
  /** Zachte ontkenning van direct hogere honneur bij serie-uitkomst (bijv. Vrouw ontkent vaak Heer). */
  waarschijnlijkOntbrekendeHogereRang?: Rang;
  /** Indicatie dat een hoge spotkaart (7–10) in een troefcontract uit kortheid (1–2 kaarten) kan komen. */
  mogelijkeKorteUitkomst?: boolean;
}

export interface UitgeteldeVerdeling {
  aanZet: Speler;
  leiderSeat: Speler;
  dummySeat: Speler;
  bekendeSpelers: readonly Speler[];
  onbekendeSpelers: readonly Speler[];
  /** Sluitende resterende kleurlengte-grenzen per speler × kleur (na aftrek gespeelde kaarten). */
  bounds: Record<Speler, Record<Kleur, KleurLengteGrenzen>>;
  /** Aantal nog onbekende kaarten per kleur. */
  onbekendInKleur: Record<Kleur, number>;
  /** Aantal resterende kaarten in totaal per speler. */
  resterendeKaartenPerSpeler: Record<Speler, number>;
  /** Gebleken renonces uit gespeelde slagen en lopende slag. */
  renonces: Record<Speler, Record<Kleur, boolean>>;
  /** Aantal kaarten dat iedere speler al gespeeld heeft per kleur. */
  gespeeldPerSpelerKleur: Record<Speler, Record<Kleur, number>>;
  /** Aantal benodigde slagen voor de leider (6 + contractniveau). */
  contractDoelLeider: number;
  /** Aantal reeds door leider/dummy gewonnen slagen. */
  behaaldeSlagenLeider: number;
  /** Aantal reeds door verdedigers gewonnen slagen. */
  behaaldeSlagenVerdediging: number;
  /** Resterend aantal slagen dat de verdediging nodig heeft om het contract down te spelen. */
  downDoelVerdediging: number;
  /** Optionele deductie op basis van de openingsuitkomst (Slag 1). */
  uitkomstDeductie?: UitkomstDeductie;
  /** True wanneer biedconstraints botsten met waargenomen spel en veilig op spel-bounds is teruggevallen. */
  biedConstraintFallbackGebruikt: boolean;
}

const ALLE_SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];
const ALLE_RANGEN: readonly Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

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

const VORIGE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'west',
  east: 'north',
  south: 'east',
  west: 'south',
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

function normaliseerSpelerWind(waarde: unknown): Speler | undefined {
  if (typeof waarde !== 'string') return undefined;
  const v = waarde.trim().toLowerCase();
  if (v === 'north' || v === 'noord' || v === 'n') return 'north';
  if (v === 'east' || v === 'oost' || v === 'e' || v === 'o') return 'east';
  if (v === 'south' || v === 'zuid' || v === 's' || v === 'z') return 'south';
  if (v === 'west' || v === 'w') return 'west';
  return undefined;
}

function isZelfdeZijde(a: Speler, b: Speler): boolean {
  return (a === 'north' || a === 'south') === (b === 'north' || b === 'south');
}

function maakLegeKleurTeller(): Record<Kleur, number> {
  return {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };
}

function maakLegeRenonceMap(): Record<Kleur, boolean> {
  return {
    [Kleur.Schoppen]: false,
    [Kleur.Harten]: false,
    [Kleur.Ruiten]: false,
    [Kleur.Klaveren]: false,
  };
}

function maakInitieleBounds(): Record<Speler, Record<Kleur, KleurLengteGrenzen>> {
  const maakSpelerBounds = (): Record<Kleur, KleurLengteGrenzen> => ({
    [Kleur.Schoppen]: { min: 0, max: 13 },
    [Kleur.Harten]: { min: 0, max: 13 },
    [Kleur.Ruiten]: { min: 0, max: 13 },
    [Kleur.Klaveren]: { min: 0, max: 13 },
  });
  return {
    north: maakSpelerBounds(),
    east: maakSpelerBounds(),
    south: maakSpelerBounds(),
    west: maakSpelerBounds(),
  };
}

function bouwHuidigeSlagSpelers(
  context: SpeelContext,
  aanZet: Speler
): Array<{ speler: Speler; kaart: Kaart }> {
  if (
    context.huidigeSlagSpelers &&
    context.huidigeSlagSpelers.length === context.huidigeSlag.length
  ) {
    return context.huidigeSlagSpelers.map((item) => ({
      speler: normaliseerSpelerWind(item.speler) ?? item.speler,
      kaart: item.kaart,
    }));
  }
  if (context.huidigeSlag.length === 0) {
    return [];
  }
  const spelers: Speler[] = [];
  let cursor = aanZet;
  for (let i = 0; i < context.huidigeSlag.length; i++) {
    cursor = VORIGE_SPELER_MAP[cursor];
    spelers.unshift(cursor);
  }
  return context.huidigeSlag.map((kaart, idx) => ({
    speler: spelers[idx] ?? aanZet,
    kaart,
  }));
}

function extraheerContractDoelLeider(contract?: string): number {
  const match = contract?.match(/^([1-7])/);
  const niveau = match ? Number(match[1]) : 3;
  return 6 + niveau;
}

function leidSlagWinnaarAf(
  slag: GespeeldeSlagInfo,
  troef?: Kleur
): Speler | undefined {
  const direct = normaliseerSpelerWind(slag.winnaar);
  if (direct) return direct;
  if (!slag.kaarten || slag.kaarten.length === 0) return undefined;
  const voorgespeeld = slag.voorgespeeldeKleur ?? slag.kaarten[0].kaart.kleur;
  let beste = slag.kaarten[0];
  for (let i = 1; i < slag.kaarten.length; i++) {
    const kand = slag.kaarten[i];
    const besteIsTroef = Boolean(troef && beste.kaart.kleur === troef);
    const kandIsTroef = Boolean(troef && kand.kaart.kleur === troef);
    if (kandIsTroef && !besteIsTroef) {
      beste = kand;
    } else if (kandIsTroef && besteIsTroef) {
      if (rangWaarde(kand.kaart.rang) > rangWaarde(beste.kaart.rang)) {
        beste = kand;
      }
    } else if (!besteIsTroef && kand.kaart.kleur === voorgespeeld) {
      if (
        beste.kaart.kleur !== voorgespeeld ||
        rangWaarde(kand.kaart.rang) > rangWaarde(beste.kaart.rang)
      ) {
        beste = kand;
      }
    }
  }
  return normaliseerSpelerWind(beste.speler) ?? beste.speler;
}

/**
 * Voert iteratieve fixed-point constraint-propagatie uit over de onbekende spelers
 * zodat:
 *   som_k(len[sp][k]) === resterendeKaarten[sp]
 *   som_sp(len[sp][k]) === onbekendInKleur[k]
 * Retourneert `false` zodra een tegenstrijdigheid (`min > max`) wordt ontdekt.
 */
function propageerVerdelingsGrenzen(
  bounds: Record<Speler, Record<Kleur, KleurLengteGrenzen>>,
  onbekendeSpelers: readonly Speler[],
  onbekendInKleur: Record<Kleur, number>,
  resterendeKaarten: Record<Speler, number>
): boolean {
  if (onbekendeSpelers.length === 0) return true;

  for (let iter = 0; iter < 8; iter++) {
    let gewijzigd = false;

    // 1. Kolom-constraints (per kleur over alle onbekende spelers)
    for (const kl of ALLE_KLEUREN) {
      const totaalKleur = onbekendInKleur[kl];
      for (const sp of onbekendeSpelers) {
        let somMinAnders = 0;
        let somMaxAnders = 0;
        for (const ander of onbekendeSpelers) {
          if (ander === sp) continue;
          somMinAnders += bounds[ander][kl].min;
          somMaxAnders += bounds[ander][kl].max;
        }
        const nieuwMin = Math.max(bounds[sp][kl].min, totaalKleur - somMaxAnders);
        const nieuwMax = Math.min(bounds[sp][kl].max, totaalKleur - somMinAnders);
        if (nieuwMin > nieuwMax) {
          return false;
        }
        if (nieuwMin !== bounds[sp][kl].min || nieuwMax !== bounds[sp][kl].max) {
          bounds[sp][kl] = { min: nieuwMin, max: nieuwMax };
          gewijzigd = true;
        }
      }
    }

    // 2. Rij-constraints (per speler over alle 4 kleuren: som === resterendeKaarten[sp])
    for (const sp of onbekendeSpelers) {
      const totaalSpeler = resterendeKaarten[sp];
      for (const kl of ALLE_KLEUREN) {
        let somMinAnders = 0;
        let somMaxAnders = 0;
        for (const andereKl of ALLE_KLEUREN) {
          if (andereKl === kl) continue;
          somMinAnders += bounds[sp][andereKl].min;
          somMaxAnders += bounds[sp][andereKl].max;
        }
        const nieuwMin = Math.max(bounds[sp][kl].min, totaalSpeler - somMaxAnders);
        const nieuwMax = Math.min(bounds[sp][kl].max, totaalSpeler - somMinAnders);
        if (nieuwMin > nieuwMax) {
          return false;
        }
        if (nieuwMin !== bounds[sp][kl].min || nieuwMax !== bounds[sp][kl].max) {
          bounds[sp][kl] = { min: nieuwMin, max: nieuwMax };
          gewijzigd = true;
        }
      }
    }

    if (!gewijzigd) break;
  }

  return true;
}

function kloonBounds(
  bron: Record<Speler, Record<Kleur, KleurLengteGrenzen>>
): Record<Speler, Record<Kleur, KleurLengteGrenzen>> {
  const uit = maakInitieleBounds();
  for (const sp of ALLE_SPELERS) {
    for (const kl of ALLE_KLEUREN) {
      uit[sp][kl] = { ...bron[sp][kl] };
    }
  }
  return uit;
}

function berekenUitkomstDeductie(
  context: SpeelContext,
  huidigeSlagSpelers: readonly { speler: Speler; kaart: Kaart }[],
  bekendeHanden: Partial<Record<Speler, readonly Kaart[]>>,
  leiderSeat: Speler,
  isOpeningLead: boolean
): UitkomstDeductie | undefined {
  if (isOpeningLead) return undefined;

  let slag1Kaarten: readonly { speler: Speler; kaart: Kaart }[] | undefined;
  let slag1Uitkomer: Speler | undefined;

  if (context.gespeeldeSlagen && context.gespeeldeSlagen.length > 0) {
    const s1 = context.gespeeldeSlagen[0];
    if (s1.kaarten && s1.kaarten.length > 0) {
      slag1Kaarten = s1.kaarten.map((x) => ({
        speler: normaliseerSpelerWind(x.speler) ?? x.speler,
        kaart: x.kaart,
      }));
      slag1Uitkomer = normaliseerSpelerWind(s1.uitkomer) ?? slag1Kaarten[0].speler;
    }
  } else if (
    (context.trickNumber ?? 1) === 1 &&
    huidigeSlagSpelers.length > 0
  ) {
    slag1Kaarten = huidigeSlagSpelers;
    slag1Uitkomer = huidigeSlagSpelers[0].speler;
  }

  if (!slag1Kaarten || slag1Kaarten.length === 0 || !slag1Uitkomer) {
    return undefined;
  }

  // Alleen openingsuitkomst van een verdediger (niet leider/dummy)
  if (isZelfdeZijde(slag1Uitkomer, leiderSeat)) {
    return undefined;
  }

  const uitkomstKaart = slag1Kaarten[0].kaart;
  const kleur = uitkomstKaart.kleur;
  const rUitkomst = rangWaarde(uitkomstKaart.rang);
  const partnerVanUitkomer = getPartnerSeat(slag1Uitkomer);

  const deductie: UitkomstDeductie = {
    uitkomer: slag1Uitkomer,
    kleur,
    uitkomstKaart,
  };

  // 1. Regel van 11 bij SA-contract op een 4e-van-boven spotkaart (2..9)
  if (!context.troef && rUitkomst >= 2 && rUitkomst <= 9) {
    const totaalHogereVolgensRegel11 = Math.max(0, 11 - rUitkomst);
    const geteldeHogereSleutels = new Set<string>();

    // Tel bekende hogere kaarten bij eigen hand en dummy (en eventueel gespeeld door bekende spelers in slag 1)
    for (const sp of ALLE_SPELERS) {
      if (sp === slag1Uitkomer || sp === partnerVanUitkomer) continue;
      const hand = bekendeHanden[sp];
      if (!hand) continue;
      for (const kaart of hand) {
        if (kaart.kleur === kleur && rangWaarde(kaart.rang) > rUitkomst) {
          geteldeHogereSleutels.add(kaartSleutel(kaart));
        }
      }
    }

    // Voeg ook kaarten toe die door leider/dummy in slag 1 al gespeeld zijn (nu uit hun hand verwijderd)
    for (let i = 1; i < slag1Kaarten.length; i++) {
      const item = slag1Kaarten[i];
      if (item.speler === partnerVanUitkomer || item.speler === slag1Uitkomer) continue;
      if (item.kaart.kleur === kleur && rangWaarde(item.kaart.rang) > rUitkomst) {
        geteldeHogereSleutels.add(kaartSleutel(item.kaart));
      }
    }

    // Als partner van uitkomer in slag 1 al een hogere kaart speelde, telt die mee in de overige hogere kaarten
    deductie.regelVanElfHogereBijPartnerVanUitkomer = Math.max(
      0,
      totaalHogereVolgensRegel11 - geteldeHogereSleutels.size
    );
    deductie.minOrigineleLengteUitkomer = 4;
  }

  // 2. Serie-uitkomst: Vrouw ontkent doorgaans Heer; Boer ontkent doorgaans Vrouw; Tien ontkent doorgaans Boer
  if (rUitkomst === 12) {
    deductie.waarschijnlijkOntbrekendeHogereRang = Rang.Heer;
  } else if (rUitkomst === 11) {
    deductie.waarschijnlijkOntbrekendeHogereRang = Rang.Vrouw;
  } else if (rUitkomst === 10) {
    deductie.waarschijnlijkOntbrekendeHogereRang = Rang.Boer;
  }

  // 3. Troefcontract: hoge spotkaart (7–10) in nevenkleur duidt vaak op kortheid (singleton/doubleton)
  if (context.troef && kleur !== context.troef && rUitkomst >= 7 && rUitkomst <= 10) {
    deductie.mogelijkeKorteUitkomst = true;
  }

  return deductie;
}

/**
 * Berekent een volledig publieke, sluitende verdelingsanalyse voor de speler aan zet.
 * Gebruikt uitsluitend publieke spelinformatie (nooit verborgen handen uit `context.deal`).
 */
export function berekenUitgeteldeVerdeling(
  context: SpeelContext
): UitgeteldeVerdeling {
  const aanZet: Speler = context.positie ?? 'south';
  const huidigeSlagSpelers = bouwHuidigeSlagSpelers(context, aanZet);
  const trickNumber =
    context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);
  const role = inferPlayRole(
    aanZet,
    context.leiderPositie,
    context.dummyPositie,
    huidigeSlagSpelers.length + 1
  );

  const leiderSeat: Speler =
    context.leiderPositie ??
    (role === 'DUMMY'
      ? getPartnerSeat(aanZet)
      : role === 'DECLARER'
        ? aanZet
        : 'south');
  const dummySeat: Speler = context.dummyPositie ?? getPartnerSeat(leiderSeat);
  const isOpeningLead =
    trickNumber === 1 &&
    huidigeSlagSpelers.length === 0 &&
    (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO');

  const gespeeldeSleutels = new Set<string>();
  const verwerkteSpelerKaart = new Set<string>();
  const renonces: Record<Speler, Record<Kleur, boolean>> = {
    north: maakLegeRenonceMap(),
    east: maakLegeRenonceMap(),
    south: maakLegeRenonceMap(),
    west: maakLegeRenonceMap(),
  };
  const gespeeldPerSpelerKleur: Record<Speler, Record<Kleur, number>> = {
    north: maakLegeKleurTeller(),
    east: maakLegeKleurTeller(),
    south: maakLegeKleurTeller(),
    west: maakLegeKleurTeller(),
  };

  let behaaldeSlagenLeider = 0;
  let behaaldeSlagenVerdediging = 0;

  for (const slag of context.gespeeldeSlagen ?? []) {
    const winnaar = leidSlagWinnaarAf(slag, context.troef);
    if (winnaar) {
      if (isZelfdeZijde(winnaar, leiderSeat)) {
        behaaldeSlagenLeider += 1;
      } else {
        behaaldeSlagenVerdediging += 1;
      }
    }

    if (slag.kaarten && slag.kaarten.length > 0) {
      const voorgespeeld = slag.voorgespeeldeKleur ?? slag.kaarten[0].kaart.kleur;
      for (const item of slag.kaarten) {
        const sp = normaliseerSpelerWind(item.speler) ?? item.speler;
        const sl = kaartSleutel(item.kaart);
        gespeeldeSleutels.add(sl);
        if (item.kaart.kleur !== voorgespeeld) {
          renonces[sp][voorgespeeld] = true;
        }
        const spSl = `${sp}:${sl}`;
        if (!verwerkteSpelerKaart.has(spSl)) {
          verwerkteSpelerKaart.add(spSl);
          gespeeldPerSpelerKleur[sp][item.kaart.kleur] += 1;
        }
      }
    } else if (slag.winnendeKaart) {
      gespeeldeSleutels.add(kaartSleutel(slag.winnendeKaart));
    }
  }

  if (huidigeSlagSpelers.length > 0) {
    const voorgespeeld = huidigeSlagSpelers[0].kaart.kleur;
    for (const item of huidigeSlagSpelers) {
      const sl = kaartSleutel(item.kaart);
      gespeeldeSleutels.add(sl);
      if (item.kaart.kleur !== voorgespeeld) {
        renonces[item.speler][voorgespeeld] = true;
      }
      const spSl = `${item.speler}:${sl}`;
      if (!verwerkteSpelerKaart.has(spSl)) {
        verwerkteSpelerKaart.add(spSl);
        gespeeldPerSpelerKleur[item.speler][item.kaart.kleur] += 1;
      }
    }
  }

  // Publiek bekende handen (NOOIT gluren in verborgen handen van context.deal)
  const ruweEigenHand =
    context.hand && context.hand.length > 0
      ? context.hand
      : aanZet === dummySeat && context.dummy && context.dummy.length > 0
        ? context.dummy
        : context.legaleKaarten;
  const eigenHand = ruweEigenHand.filter(
    (k) => !gespeeldeSleutels.has(kaartSleutel(k))
  );
  const remTricks = Math.max(1, eigenHand.length);
  const gespeeldInLopendeSlag = new Set(huidigeSlagSpelers.map((s) => s.speler));

  const resterendeKaartenPerSpeler: Record<Speler, number> = {
    north: gespeeldInLopendeSlag.has('north') ? Math.max(0, remTricks - 1) : remTricks,
    east: gespeeldInLopendeSlag.has('east') ? Math.max(0, remTricks - 1) : remTricks,
    south: gespeeldInLopendeSlag.has('south') ? Math.max(0, remTricks - 1) : remTricks,
    west: gespeeldInLopendeSlag.has('west') ? Math.max(0, remTricks - 1) : remTricks,
  };
  resterendeKaartenPerSpeler[aanZet] = eigenHand.length;

  const bekendeHanden: Partial<Record<Speler, Kaart[]>> = {
    [aanZet]: eigenHand,
  };
  const bekendeSleutels = new Set<string>(eigenHand.map(kaartSleutel));

  if (!isOpeningLead) {
    let tweedeSpeler: Speler | undefined;
    let ruweTweede: readonly Kaart[] | undefined;

    if (aanZet === leiderSeat) {
      tweedeSpeler = dummySeat;
      ruweTweede = context.dummy;
    } else if (aanZet === dummySeat) {
      tweedeSpeler = leiderSeat;
      if (context.deal?.[leiderSeat] && context.deal[leiderSeat].length > 0) {
        ruweTweede = context.deal[leiderSeat];
      } else if (
        context.dummy &&
        context.dummy.length > 0 &&
        context.dummy.some((k) => !bekendeSleutels.has(kaartSleutel(k)))
      ) {
        ruweTweede = context.dummy;
      }
    } else if (context.dummy && context.dummy.length > 0) {
      tweedeSpeler = dummySeat;
      ruweTweede = context.dummy;
    }

    if (tweedeSpeler && ruweTweede && ruweTweede.length > 0) {
      const gefilterd = ruweTweede.filter(
        (k) =>
          !gespeeldeSleutels.has(kaartSleutel(k)) &&
          !bekendeSleutels.has(kaartSleutel(k))
      );
      const doel = resterendeKaartenPerSpeler[tweedeSpeler];
      const passend = gefilterd.length > doel ? gefilterd.slice(0, doel) : gefilterd;
      if (passend.length === doel) {
        bekendeHanden[tweedeSpeler] = passend;
        for (const k of passend) {
          bekendeSleutels.add(kaartSleutel(k));
        }
      }
    }
  }

  const bekendeSpelers = ALLE_SPELERS.filter((sp) => bekendeHanden[sp] !== undefined);
  const onbekendeSpelers = ALLE_SPELERS.filter((sp) => bekendeHanden[sp] === undefined);

  // Tel exact hoeveel kaarten per kleur nog onbekend zijn
  const onbekendInKleur = maakLegeKleurTeller();
  for (const kl of ALLE_KLEUREN) {
    for (const r of ALLE_RANGEN) {
      const sl = `${kl}:${RANG_WAARDEN[r]}`;
      if (!gespeeldeSleutels.has(sl) && !bekendeSleutels.has(sl)) {
        onbekendInKleur[kl] += 1;
      }
    }
  }

  // Basis-bounds uit puur harde waarnemingen (bekende handen + renonces + kaartentotaal)
  const basisBounds = maakInitieleBounds();
  for (const sp of bekendeSpelers) {
    const hand = bekendeHanden[sp] ?? [];
    for (const kl of ALLE_KLEUREN) {
      const n = hand.filter((k) => k.kleur === kl).length;
      basisBounds[sp][kl] = { min: n, max: n };
    }
  }
  for (const sp of onbekendeSpelers) {
    const restSp = resterendeKaartenPerSpeler[sp];
    for (const kl of ALLE_KLEUREN) {
      if (renonces[sp][kl]) {
        basisBounds[sp][kl] = { min: 0, max: 0 };
      } else {
        basisBounds[sp][kl] = {
          min: 0,
          max: Math.min(onbekendInKleur[kl], restSp),
        };
      }
    }
  }

  // Propageer eerst de harde spel-bounds
  const basisSomOnbekend = ALLE_KLEUREN.reduce((s, kl) => s + onbekendInKleur[kl], 0);
  const somRestOnbekendeSpelers = onbekendeSpelers.reduce(
    (s, sp) => s + resterendeKaartenPerSpeler[sp],
    0
  );
  const kaartTellingConsistent = basisSomOnbekend === somRestOnbekendeSpelers;

  if (kaartTellingConsistent) {
    propageerVerdelingsGrenzen(
      basisBounds,
      onbekendeSpelers,
      onbekendInKleur,
      resterendeKaartenPerSpeler
    );
  }

  // Verfijn met biedverloop-bounds (alleen als ze niet botsen met het waargenomen spel!)
  let uiteindelijkeBounds = basisBounds;
  let biedConstraintFallbackGebruikt = false;

  if (kaartTellingConsistent && context.biedverloop && context.biedverloop.length > 0) {
    const profielen = leidProfielenAfUitBiedverloop(context.biedverloop);
    const metBiedBounds = kloonBounds(basisBounds);
    let biedConflict = false;

    for (const sp of onbekendeSpelers) {
      const profiel = profielen[sp];
      for (const kl of ALLE_KLEUREN) {
        if (renonces[sp][kl]) continue;
        const gespeeld = gespeeldPerSpelerKleur[sp][kl];
        const biedMinRest = Math.max(0, (profiel.minKleurlengtes[kl] ?? 0) - gespeeld);
        const biedMaxRest = Math.max(0, (profiel.maxKleurlengtes[kl] ?? 13) - gespeeld);

        const nieuwMin = Math.max(metBiedBounds[sp][kl].min, biedMinRest);
        const nieuwMax = Math.min(metBiedBounds[sp][kl].max, biedMaxRest);
        if (nieuwMin > nieuwMax) {
          biedConflict = true;
          break;
        }
        metBiedBounds[sp][kl] = { min: nieuwMin, max: nieuwMax };
      }
      if (biedConflict) break;
    }

    if (
      !biedConflict &&
      propageerVerdelingsGrenzen(
        metBiedBounds,
        onbekendeSpelers,
        onbekendInKleur,
        resterendeKaartenPerSpeler
      )
    ) {
      uiteindelijkeBounds = metBiedBounds;
    } else {
      biedConstraintFallbackGebruikt = true;
    }
  }

  const contractDoelLeider = extraheerContractDoelLeider(context.contract);
  const downDoelVerdediging = Math.max(
    0,
    14 - contractDoelLeider - behaaldeSlagenVerdediging
  );

  const uitkomstDeductie = berekenUitkomstDeductie(
    context,
    huidigeSlagSpelers,
    bekendeHanden,
    leiderSeat,
    isOpeningLead
  );

  return {
    aanZet,
    leiderSeat,
    dummySeat,
    bekendeSpelers,
    onbekendeSpelers,
    bounds: uiteindelijkeBounds,
    onbekendInKleur,
    resterendeKaartenPerSpeler,
    renonces,
    gespeeldPerSpelerKleur,
    contractDoelLeider,
    behaaldeSlagenLeider,
    behaaldeSlagenVerdediging,
    downDoelVerdediging,
    uitkomstDeductie,
    biedConstraintFallbackGebruikt,
  };
}
