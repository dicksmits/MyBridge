import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

/**
 * Exacte spelsituatie uit Sessie 306 (na alpha v0.302.0):
 * - Deal "N:Q54.AT52.A32.AT6 J3.K763.KJ76.J85 AK872.8.QT8.Q732 T96.QJ94.954.K94"
 * - Contract: 2SA door Noord (dummy Zuid)
 * - Bieden: N 1♣ - O Pas - Z 1♠ - W Pas - N 1SA - O Pas - Z 2♣ - W Pas - N 2SA - Pas - Pas - Pas
 * - Slagen 1 t/m 9 exact volgens PBN; in slag 9 wint West met ♣H.
 * - Slag 10 (West aan slag):
 *     West (4): ♥V, ♥9, ♥4, ♦9
 *     Dummy Zuid (4): ♦V, ♦10, ♣7, ♣3
 *     Oost (partner) kwam in slag 1 uit met ♥3 (vierde van boven uit ♥H763).
 */
function bouwSessie306Slag10Context(
  overrides: Partial<SpeelContext> = {}
): SpeelContext {
  const westHand: Kaart[] = [
    kaart(Kleur.Harten, Rang.Vrouw),
    kaart(Kleur.Harten, Rang.Negen),
    kaart(Kleur.Harten, Rang.Vier),
    kaart(Kleur.Ruiten, Rang.Negen),
  ];

  const dummyZuidHand: Kaart[] = [
    kaart(Kleur.Ruiten, Rang.Vrouw),
    kaart(Kleur.Ruiten, Rang.Tien),
    kaart(Kleur.Klaveren, Rang.Zeven),
    kaart(Kleur.Klaveren, Rang.Drie),
  ];

  const gespeeldeSlagen: GespeeldeSlagInfo[] = [
    {
      uitkomer: 'east',
      voorgespeeldeKleur: Kleur.Harten,
      winnaar: 'north',
      winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
      kaarten: [
        { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Drie) },
        { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Acht) },
        { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Boer) },
        { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Aas) },
      ],
    },
    {
      uitkomer: 'north',
      voorgespeeldeKleur: Kleur.Schoppen,
      winnaar: 'north',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Vrouw),
      kaarten: [
        { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
        { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
        { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Zes) },
      ],
    },
    {
      uitkomer: 'north',
      voorgespeeldeKleur: Kleur.Schoppen,
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
      kaarten: [
        { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
        { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
        { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Negen) },
      ],
    },
    {
      uitkomer: 'south',
      voorgespeeldeKleur: Kleur.Schoppen,
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
        { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
        { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
        { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Zeven) },
      ],
    },
    {
      uitkomer: 'south',
      voorgespeeldeKleur: Kleur.Schoppen,
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Acht),
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
        { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Negen) },
        { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Twee) },
        { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Zes) },
      ],
    },
    {
      uitkomer: 'south',
      voorgespeeldeKleur: Kleur.Schoppen,
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Zeven),
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Zeven) },
        { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
        { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Vijf) },
        { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
      ],
    },
    {
      uitkomer: 'south',
      voorgespeeldeKleur: Kleur.Ruiten,
      winnaar: 'north',
      winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Acht) },
        { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
        { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
        { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Zes) },
      ],
    },
    {
      uitkomer: 'north',
      voorgespeeldeKleur: Kleur.Klaveren,
      winnaar: 'north',
      winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
      kaarten: [
        { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
        { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
        { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
        { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
      ],
    },
    {
      uitkomer: 'north',
      voorgespeeldeKleur: Kleur.Klaveren,
      winnaar: 'west',
      winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
      kaarten: [
        { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Zes) },
        { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Boer) },
        { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
        { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
      ],
    },
  ];

  const biedverloop: Bid[] = [
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
    { type: BodType.Pas, speler: 'west' },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
    { type: BodType.Pas, speler: 'west' },
    { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Pas, speler: 'south' },
    { type: BodType.Pas, speler: 'west' },
  ];

  return {
    positie: 'west',
    leiderPositie: 'north',
    dummyPositie: 'south',
    contract: '2NT',
    troef: undefined,
    trickNumber: 10,
    huidigeSlag: [],
    huidigeSlagSpelers: [],
    hand: westHand,
    legaleKaarten: westHand,
    dummy: dummyZuidHand,
    gespeeldeSlagen,
    biedverloop,
    ...overrides,
  };
}

describe('Sessie 306 (na alpha v0.302.0) — Tegenspel vervolgspel na slagwinst in 2SA', () => {
  it('1. West speelt in slag 10 (na slagwinst met ♣H) harten terug (♥V/♥9) richting Oosts ♥3-uitkomst en nooit ♦9 of ♣', async () => {
    const res = await evalueerSpeelKaartMetTrace(bouwSessie306Slag10Context());

    expect(res.kaart.kleur).toBe(Kleur.Harten);
    expect([Rang.Vrouw, Rang.Negen]).toContain(res.kaart.rang);
    expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    expect(res.kaart.kleur).not.toBe(Kleur.Klaveren);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('2. West speelt ook bij alternatieve signaalstijlen (laag-aan, Schiedams, oneven-aan) harten na in slag 10', async () => {
    const stijlen = ['hoog-aan', 'laag-aan', 'schiedams', 'oneven-aan'] as const;
    for (const stijl of stijlen) {
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: stijl,
        afwerpStijl: stijl,
      });
      const res = await evalueerSpeelKaartMetTrace(
        bouwSessie306Slag10Context({ uitkomenEnSignaleren: cfg })
      );
      expect(res.kaart.kleur, `Verwachtte ♥ bij stijl ${stijl}, kreeg ${res.kaart.kleur} ${res.kaart.rang} (${res.trace.matchedRuleId})`).toBe(
        Kleur.Harten
      );
      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    }
  });

  it('3. guardrail: zet partners uitkomstkleur (♥) niet blind voort als partner in ♥ inmiddels renonce heeft getoond', async () => {
    const slagenMetOostRenonceInHarten: GespeeldeSlagInfo[] = [
      {
        uitkomer: 'east',
        voorgespeeldeKleur: Kleur.Harten,
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
        kaarten: [
          { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Drie) },
          { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Acht) },
          { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Boer) },
          { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Aas) },
        ],
      },
      {
        uitkomer: 'north',
        voorgespeeldeKleur: Kleur.Harten,
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Harten, Rang.Heer),
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Tien) },
          { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Twee) }, // Oost is renonce in ♥!
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Heer) },
        ],
      },
    ];

    const westHand: Kaart[] = [
      kaart(Kleur.Harten, Rang.Negen),
      kaart(Kleur.Harten, Rang.Vier),
      kaart(Kleur.Klaveren, Rang.Vrouw),
      kaart(Kleur.Klaveren, Rang.Boer),
      kaart(Kleur.Klaveren, Rang.Tien),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'north',
      dummyPositie: 'south',
      contract: '2NT',
      troef: undefined,
      trickNumber: 3,
      huidigeSlag: [],
      hand: westHand,
      legaleKaarten: westHand,
      gespeeldeSlagen: slagenMetOostRenonceInHarten,
    });

    expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Vrouw));
    expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('4. guardrail: zet partners uitkomstkleur tegen SA niet voort bij negatieve Smith-echo van partner', async () => {
    const smithCfg = normaliseerUitkomenEnSignaleren({
      smithEcho: true,
      aanloopStijl: 'hoog-aan',
      afwerpStijl: 'hoog-aan',
    });

    const slagenMetNegatieveSmith: GespeeldeSlagInfo[] = [
      {
        uitkomer: 'east',
        voorgespeeldeKleur: Kleur.Harten,
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
        kaarten: [
          { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Drie) },
          { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Acht) },
          { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Boer) },
          { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Aas) },
        ],
      },
      {
        uitkomer: 'north',
        voorgespeeldeKleur: Kleur.Schoppen,
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
          // Lage ♠3 op leider's werkkleur = negatieve Smith-echo tegen ♥!
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
        ],
      },
    ];

    const westHand: Kaart[] = [
      kaart(Kleur.Harten, Rang.Negen),
      kaart(Kleur.Harten, Rang.Vier),
      kaart(Kleur.Klaveren, Rang.Vrouw),
      kaart(Kleur.Klaveren, Rang.Boer),
      kaart(Kleur.Klaveren, Rang.Tien),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'north',
      dummyPositie: 'south',
      contract: '2NT',
      troef: undefined,
      trickNumber: 3,
      uitkomenEnSignaleren: smithCfg,
      huidigeSlag: [],
      hand: westHand,
      legaleKaarten: westHand,
      gespeeldeSlagen: slagenMetNegatieveSmith,
    });

    expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Vrouw));
    expect(res.trace.matchedRuleId).toBe('LEAD_TOP_OF_SEQUENCE');
  });
});
