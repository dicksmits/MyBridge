import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { determineSlagWinnaar } from '../src/engine/play';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

/**
 * Exacte spelsituatie uit Sessie 307 (na alpha v0.302.0):
 * - Deal "N:K65.K74.KQJ65.Q6 AQ92.QJ98.843.43 743.65.A7.AKJT95 JT8.AT32.T92.872"
 * - Contract: 3SA door Noord (dummy Zuid)
 * - Veiling: N 1♦ - O Pas - Z 2♣ - W Pas - N 2SA - O Pas - Z 3SA - Pas - Pas - Pas
 * - Oost komt uit met ♥V (HQ).
 * - Dummy Zuid (♠743 ♥65 ♦A7 ♣AKJT95) toont een gevaarlijke 6-kaart klaveren + ♦A-entree en zwakke ♠743.
 * - West (♠JT8 ♥AT32 ♦T92 ♣872) moet in slag 1 overnemen met ♥A en in slag 2 direct naar ♠B switchen
 *   zodat OW 5 slagen (♥A + 4 schoppenslagen) binnenhaalt en 3SA één down gaat (max. 8 slagen voor NZ).
 */
const PBN_DEAL =
  'N:K65.K74.KQJ65.Q6 AQ92.QJ98.843.43 743.65.A7.AKJT95 JT8.AT32.T92.872';

const BIEDVERLOOP_307: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

function normaliseerHand(kaarten: readonly Kaart[]): Kaart[] {
  return kaarten.map((k) => ({
    kleur: k.kleur,
    rang: (k.rang as string) === 'T' ? Rang.Tien : k.rang,
  }));
}

function bouwWestSlag1Context(overrides: Partial<SpeelContext> = {}): SpeelContext {
  const deal = parseDealFromPbn(PBN_DEAL);
  const westHand = normaliseerHand(deal.west);
  const dummyZuid = normaliseerHand(deal.south).filter(
    (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Vijf)
  );
  const legaleHarten = westHand.filter((k) => k.kleur === Kleur.Harten);

  return {
    positie: 'west',
    leiderPositie: 'north',
    dummyPositie: 'south',
    contract: '3NT',
    troef: undefined,
    trickNumber: 1,
    huidigeSlag: [
      kaart(Kleur.Harten, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Vijf),
    ],
    huidigeSlagSpelers: [
      { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vrouw) },
      { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
    ],
    hand: westHand,
    legaleKaarten: legaleHarten,
    dummy: dummyZuid,
    gespeeldeSlagen: [],
    biedverloop: BIEDVERLOOP_307,
    ...overrides,
  };
}

function bouwWestSlag2Context(overrides: Partial<SpeelContext> = {}): SpeelContext {
  const deal = parseDealFromPbn(PBN_DEAL);
  const westHand = normaliseerHand(deal.west).filter(
    (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Aas)
  );
  const dummyZuid = normaliseerHand(deal.south).filter(
    (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Vijf)
  );

  const slag1: GespeeldeSlagInfo = {
    uitkomer: 'east',
    voorgespeeldeKleur: Kleur.Harten,
    winnaar: 'west',
    winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
    kaarten: [
      { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vrouw) },
      { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vijf) },
      { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Aas) },
      { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Vier) },
    ],
  };

  return {
    positie: 'west',
    leiderPositie: 'north',
    dummyPositie: 'south',
    contract: '3NT',
    troef: undefined,
    trickNumber: 2,
    huidigeSlag: [],
    huidigeSlagSpelers: [],
    hand: westHand,
    legaleKaarten: westHand,
    dummy: dummyZuid,
    gespeeldeSlagen: [slag1],
    biedverloop: BIEDVERLOOP_307,
    ...overrides,
  };
}

describe('Sessie 307 (na alpha v0.302.0) — Tegenspel 3SA: overnemen met ♥A & ♠B-switch tegen lopende klaveren', () => {
  it('1. Oost komt tegen 3SA uit met ♥V (en niet met ♠ uit ♠AV92)', async () => {
    const deal = parseDealFromPbn(PBN_DEAL);
    const oostHand = normaliseerHand(deal.east);

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'east',
      leiderPositie: 'north',
      dummyPositie: 'south',
      contract: '3NT',
      troef: undefined,
      trickNumber: 1,
      huidigeSlag: [],
      huidigeSlagSpelers: [],
      hand: oostHand,
      legaleKaarten: oostHand,
      gespeeldeSlagen: [],
      biedverloop: BIEDVERLOOP_307,
    });

    expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Vrouw));
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('2. West neemt in slag 1 over met ♥A tegen de gevaarlijke 6-kaart ♣ + ♦A in dummy', async () => {
    const res = await evalueerSpeelKaartMetTrace(bouwWestSlag1Context());

    expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Aas));
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('3. West switcht in slag 2 direct naar ♠B (SJ) na slagwinst met ♥A en speelt geen harten na', async () => {
    const res = await evalueerSpeelKaartMetTrace(bouwWestSlag2Context());

    expect(res.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Boer));
    expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('4. Volledige simulatie van het spel: de verdediging klopt 3SA (max. 8 slagen voor NZ, nooit 12 slagen)', async () => {
    const deal = parseDealFromPbn(PBN_DEAL);
    const handen: Record<'north' | 'east' | 'south' | 'west', Kaart[]> = {
      north: normaliseerHand(deal.north),
      east: normaliseerHand(deal.east),
      south: normaliseerHand(deal.south),
      west: normaliseerHand(deal.west),
    };
    const volgorde: Array<'north' | 'east' | 'south' | 'west'> = [
      'north',
      'east',
      'south',
      'west',
    ];

    let uitkomer: 'north' | 'east' | 'south' | 'west' = 'east';
    let nzSlagen = 0;
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [];

    for (let slagNr = 1; slagNr <= 13; slagNr++) {
      const huidigeSlag: Kaart[] = [];
      const huidigeSlagSpelers: Array<{
        speler: 'north' | 'east' | 'south' | 'west';
        kaart: Kaart;
      }> = [];
      const startIdx = volgorde.indexOf(uitkomer);

      for (let i = 0; i < 4; i++) {
        const speler = volgorde[(startIdx + i) % 4];
        const hand = handen[speler];
        const gevraagdeKleur = huidigeSlag[0]?.kleur;
        const inKleur = gevraagdeKleur
          ? hand.filter((k) => k.kleur === gevraagdeKleur)
          : [];
        const legaleKaarten = inKleur.length > 0 ? inKleur : hand;

        const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
          positie: speler,
          leiderPositie: 'north',
          dummyPositie: 'south',
          contract: '3NT',
          troef: undefined,
          trickNumber: slagNr,
          huidigeSlag,
          huidigeSlagSpelers,
          hand,
          legaleKaarten,
          dummy: slagNr === 1 && i === 0 ? undefined : handen.south,
          gespeeldeSlagen,
          biedverloop: BIEDVERLOOP_307,
        });

        huidigeSlag.push(gekozen);
        huidigeSlagSpelers.push({ speler, kaart: gekozen });
        handen[speler] = hand.filter(
          (k) => !(k.kleur === gekozen.kleur && k.rang === gekozen.rang)
        );
      }

      const naarPlayKaart = (k: Kaart) => ({
        kleur: k.kleur,
        rang: (k.rang === Rang.Tien ? 'T' : k.rang) as import('../src/types/play').Rang,
      });
      const slagObj = {
        north: (() => {
          const c = huidigeSlagSpelers.find((x) => x.speler === 'north')?.kaart;
          return c ? naarPlayKaart(c) : null;
        })(),
        east: (() => {
          const c = huidigeSlagSpelers.find((x) => x.speler === 'east')?.kaart;
          return c ? naarPlayKaart(c) : null;
        })(),
        south: (() => {
          const c = huidigeSlagSpelers.find((x) => x.speler === 'south')?.kaart;
          return c ? naarPlayKaart(c) : null;
        })(),
        west: (() => {
          const c = huidigeSlagSpelers.find((x) => x.speler === 'west')?.kaart;
          return c ? naarPlayKaart(c) : null;
        })(),
      };
      const { winnaar } = determineSlagWinnaar(
        slagObj,
        huidigeSlag[0].kleur,
        undefined
      );
      const winnendeKaart = huidigeSlagSpelers.find(
        (x) => x.speler === winnaar
      )!.kaart;
      if (winnaar === 'north' || winnaar === 'south') {
        nzSlagen++;
      }
      gespeeldeSlagen.push({
        uitkomer,
        voorgespeeldeKleur: huidigeSlag[0].kleur,
        winnaar,
        winnendeKaart,
        kaarten: huidigeSlagSpelers,
      });
      uitkomer = winnaar;
    }

    expect(gespeeldeSlagen[0].kaarten?.find((x) => x.speler === 'east')?.kaart).toEqual(
      kaart(Kleur.Harten, Rang.Vrouw)
    );
    expect(gespeeldeSlagen[0].kaarten?.find((x) => x.speler === 'west')?.kaart).toEqual(
      kaart(Kleur.Harten, Rang.Aas)
    );
    expect(gespeeldeSlagen[1].kaarten?.find((x) => x.speler === 'west')?.kaart).toEqual(
      kaart(Kleur.Schoppen, Rang.Boer)
    );
    expect(nzSlagen).toBeLessThanOrEqual(8);
  });

  it('5. guardrail: blijft partners uitkomstkleur (♥) wel gewoon voortzetten wanneer dummy geen gevaarlijke lopende 5+ kaart toont', async () => {
    const rustigeDummy: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Zeven),
      kaart(Kleur.Schoppen, Rang.Vier),
      kaart(Kleur.Schoppen, Rang.Drie),
      kaart(Kleur.Harten, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Aas),
      kaart(Kleur.Ruiten, Rang.Zeven),
      kaart(Kleur.Ruiten, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Klaveren, Rang.Aas),
      kaart(Kleur.Klaveren, Rang.Tien),
      kaart(Kleur.Klaveren, Rang.Negen),
      kaart(Kleur.Klaveren, Rang.Vijf),
    ];

    const res = await evalueerSpeelKaartMetTrace(
      bouwWestSlag2Context({ dummy: rustigeDummy })
    );

    expect(res.kaart.kleur).toBe(Kleur.Harten);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });
});
