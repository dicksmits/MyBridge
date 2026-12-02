import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { parseDealFromPbn } from '../src/engine/double-dummy';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({
  kleur,
  rang,
  id: `${kleur}-${rang}`,
});

function verwijderKaarten(hand: readonly Kaart[], gespeeld: readonly Kaart[]): Kaart[] {
  return hand
    .map((k) => {
      const rang = (k.rang as string) === 'T' ? Rang.Tien : k.rang;
      return kaart(k.kleur, rang);
    })
    .filter(
      (k) => !gespeeld.some((g) => g.kleur === k.kleur && g.rang === k.rang)
    );
}

describe('Opdracht 280 — Partner-switch naspelen in 3SA (001-3sa-partner-switch-naspeel.pbn)', () => {
  // Exacte deal uit test/ai-regressie/tegenspel/001-3sa-partner-switch-naspeel.pbn
  // S (leider): ♠AQ3 ♥K92 ♦AK853 ♣Q4
  // W (LHO):    ♠KJ87 ♥QT753 ♦94 ♣72
  // N (dummy):  ♠64 ♥J4 ♦QJT72 ♣K963
  // E (RHO):    ♠T952 ♥A86 ♦6 ♣AJT85
  const pbnDeal =
    'S:AQ3.K92.AK853.Q4 KJ87.QT753.94.72 64.J4.QJT72.K963 T952.A86.6.AJT85';

  const basisSlagen1Tot3 = (): GespeeldeSlagInfo[] => [
    // Slag 1: W ♥5, N ♥4, O ♥A, Z ♥2
    {
      uitkomer: 'west',
      winnaar: 'east',
      winnendeKaart: kaart(Kleur.Harten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Harten,
      kaarten: [
        { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Vijf) },
        { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Vier) },
        { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Aas) },
        { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Twee) },
      ],
    },
    // Slag 2: O ♣5 (switch!), Z ♣V, W ♣2, N ♣3
    {
      uitkomer: 'east',
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Klaveren, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Klaveren,
      kaarten: [
        { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
        { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
        { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
        { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
      ],
    },
    // Slag 3: Z ♦3, W ♦4, N ♦V, O ♦6
    {
      uitkomer: 'south',
      winnaar: 'north',
      winnendeKaart: kaart(Kleur.Ruiten, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Ruiten,
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Drie) },
        { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
        { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Vrouw) },
        { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Zes) },
      ],
    },
  ];

  it('0. verifieert dat het regressie-PBN 001-3sa-partner-switch-naspeel.pbn intact aanwezig is', () => {
    const pbnPath = resolve(
      process.cwd(),
      'test/ai-regressie/tegenspel/001-3sa-partner-switch-naspeel.pbn'
    );
    const inhoud = readFileSync(pbnPath, 'utf-8');
    expect(inhoud).toContain('[Contract "3NT"]');
    expect(inhoud).toContain('[Declarer "S"]');
    expect(inhoud).toContain('H5 H4 HA H2');
    expect(inhoud).toContain('C5 CQ C2 C3');
    expect(inhoud).toContain('D3 D4 DQ D6');
  });

  it('1. speelt in 3SA partners ♣-switch (♣7) na nadat Oost in slag 4 een hoge ♥8 afgooit op ♦B (Standaard Hoog / hoog-aan)', async () => {
    const deal = parseDealFromPbn(pbnDeal);
    const westHand = verwijderKaarten(deal.west, [
      kaart(Kleur.Harten, Rang.Vijf),
      kaart(Kleur.Klaveren, Rang.Twee),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Negen),
      kaart(Kleur.Schoppen, Rang.Boer),
    ]);
    const dummyHand = verwijderKaarten(deal.north, [
      kaart(Kleur.Harten, Rang.Vier),
      kaart(Kleur.Klaveren, Rang.Drie),
      kaart(Kleur.Ruiten, Rang.Vrouw),
      kaart(Kleur.Ruiten, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Vier),
    ]);

    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      ...basisSlagen1Tot3(),
      // Slag 4: N ♦B, O gooit ♥8 af (renonce in ♦), Z ♦5, W ♦9
      {
        uitkomer: 'north',
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Boer),
        voorgespeeldeKleur: Kleur.Ruiten,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Boer) },
          { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Acht) },
          { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Negen) },
        ],
      },
      // Slag 5: N ♠4, O ♠2, Z ♠3, W wint met ♠B
      {
        uitkomer: 'north',
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
        voorgespeeldeKleur: Kleur.Schoppen,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
        ],
      },
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 6,
      huidigeSlag: [],
      gespeeldeSlagen,
      legaleKaarten: westHand,
      hand: westHand,
      dummy: dummyHand,
    });

    expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Zeven));
    expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('2. laat partners ♣-switch in 3SA niet blokkeren door een latere ♣8-afwerp (discouragedSuits onder laag-aan / oneven-aan)', async () => {
    const deal = parseDealFromPbn(pbnDeal);
    const westHand = verwijderKaarten(deal.west, [
      kaart(Kleur.Harten, Rang.Vijf),
      kaart(Kleur.Klaveren, Rang.Twee),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Negen),
      kaart(Kleur.Schoppen, Rang.Boer),
    ]);
    const dummyHand = verwijderKaarten(deal.north, [
      kaart(Kleur.Harten, Rang.Vier),
      kaart(Kleur.Klaveren, Rang.Drie),
      kaart(Kleur.Ruiten, Rang.Vrouw),
      kaart(Kleur.Ruiten, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Vier),
    ]);

    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      ...basisSlagen1Tot3(),
      // Slag 4: N ♦B, O gooit ♣8 af op ♦ (onder laag-aan/oneven-aan komt ♣ in discouragedSuits!)
      {
        uitkomer: 'north',
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Boer),
        voorgespeeldeKleur: Kleur.Ruiten,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Boer) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
          { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Negen) },
        ],
      },
      // Slag 5: N ♠4, O ♠2, Z ♠3, W wint met ♠B
      {
        uitkomer: 'north',
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
        voorgespeeldeKleur: Kleur.Schoppen,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
        ],
      },
    ];

    for (const afwerpStijl of ['laag-aan', 'oneven-aan', 'schiedams'] as const) {
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 6,
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({ afwerpStijl }),
        huidigeSlag: [],
        gespeeldeSlagen,
        legaleKaarten: westHand,
        hand: westHand,
        dummy: dummyHand,
      });

      expect(res.kaart, `afwerpStijl=${afwerpStijl}`).toEqual(
        kaart(Kleur.Klaveren, Rang.Zeven)
      );
      expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    }
  });

  it('3. kiest bij naspelen van partners switchkleur de juiste kaart (dubbelton hoog, <=10 hoog, honneur+2 laag)', async () => {
    const slagenMetSwitch: GespeeldeSlagInfo[] = [
      ...basisSlagen1Tot3(),
      {
        uitkomer: 'north',
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
        voorgespeeldeKleur: Kleur.Schoppen,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
        ],
      },
    ];

    const basisNeven = [
      kaart(Kleur.Harten, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Tien),
      kaart(Kleur.Harten, Rang.Zeven),
    ];

    // a) Dubbelton ♣H-7 -> ♣H
    const resDubbelton = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 5,
      huidigeSlag: [],
      gespeeldeSlagen: slagenMetSwitch,
      legaleKaarten: [
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zeven),
        ...basisNeven,
      ],
      hand: [
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zeven),
        ...basisNeven,
      ],
    });
    expect(resDubbelton.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Heer));

    // b) Drie kleine kaarten ♣9-7-2 -> ♣9
    const resSpots = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 5,
      huidigeSlag: [],
      gespeeldeSlagen: slagenMetSwitch,
      legaleKaarten: [
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Twee),
        ...basisNeven,
      ],
      hand: [
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Twee),
        ...basisNeven,
      ],
    });
    expect(resSpots.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Negen));

    // c) Drie kaarten met honneur ♣H-7-2 -> ♣2
    const resHonneur = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 5,
      huidigeSlag: [],
      gespeeldeSlagen: slagenMetSwitch,
      legaleKaarten: [
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Twee),
        ...basisNeven,
      ],
      hand: [
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Zeven),
        kaart(Kleur.Klaveren, Rang.Twee),
        ...basisNeven,
      ],
    });
    expect(resHonneur.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Twee));
  });

  it('4. guardrail: speelt ♣ NIET na zodra partner Oost inmiddels renonce heeft getoond in ♣', async () => {
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      ...basisSlagen1Tot3(),
      // Slag 4: N speelt ♣H, O gooit ♥6 af (renonce in ♣!), Z ♣4, W ♣7
      {
        uitkomer: 'north',
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
        voorgespeeldeKleur: Kleur.Klaveren,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
          { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Zes) },
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Zeven) },
        ],
      },
      // Slag 5: N ♠4, O ♠2, Z ♠3, W wint ♠B
      {
        uitkomer: 'north',
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Boer),
        voorgespeeldeKleur: Kleur.Schoppen,
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Boer) },
        ],
      },
    ];

    const westHand: Kaart[] = [
      kaart(Kleur.Klaveren, Rang.Zes),
      kaart(Kleur.Harten, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Boer),
      kaart(Kleur.Harten, Rang.Tien),
      kaart(Kleur.Harten, Rang.Zeven),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 6,
      huidigeSlag: [],
      gespeeldeSlagen,
      legaleKaarten: westHand,
      hand: westHand,
    });

    expect(res.kaart.kleur).not.toBe(Kleur.Klaveren);
  });
});
