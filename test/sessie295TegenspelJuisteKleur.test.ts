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
 * Exacte spelsituatie uit test/ai-regressie/tegenspel/002-robot-speelt-voor-in-de-verkeerde-kleur.pbn:
 * - Deal "N:T4.AKQJT3.9742.7 K7.2.QJT83.AJ532 QJ98652.8754.A5. A3.96.K6.KQT9864"
 * - Contract: 5C door Oost (dummy West), Kwetsbaarheid: NS
 * - Bieden: N Pass, E 1C, S 3S, W 5C, Pass, Pass, Pass
 * - Slag 1 (uitkomst Z): ♠V, ♠3, ♠10, ♠H -> Oost wint
 * - Slag 2 (O): ♣2, ♠2 (Z renonce in ♣!), ♣H, ♣7 -> West wint
 * - Slag 3 (W): ♠A, ♠4, ♠7, ♠5 -> West wint
 * - Slag 4 (W): ♦H, ♦2, ♦3, ♦A -> Zuid wint
 * - Slag 5 (Zuid aan slag):
 *     Zuid (9): ♠B-9-8-6, ♥8-7-5-4, ♦5 (0 troeven)
 *     Dummy West (9): ♥9-6, ♦6, ♣V-10-9-8-6-4 (renonce ♠, 6 troeven!)
 *     Alle 13 schoppens zijn bekend (9 gespeeld + 4 in eigen hand) -> dubbelrenonce bij O/W!
 */
function bouwTegenspel002Slag5Context(
  overrides: Partial<SpeelContext> = {}
): SpeelContext {
  const zuidHand: Kaart[] = [
    kaart(Kleur.Schoppen, Rang.Boer),
    kaart(Kleur.Schoppen, Rang.Negen),
    kaart(Kleur.Schoppen, Rang.Acht),
    kaart(Kleur.Schoppen, Rang.Zes),
    kaart(Kleur.Harten, Rang.Acht),
    kaart(Kleur.Harten, Rang.Zeven),
    kaart(Kleur.Harten, Rang.Vijf),
    kaart(Kleur.Harten, Rang.Vier),
    kaart(Kleur.Ruiten, Rang.Vijf),
  ];

  const dummyWestHand: Kaart[] = [
    kaart(Kleur.Harten, Rang.Negen),
    kaart(Kleur.Harten, Rang.Zes),
    kaart(Kleur.Ruiten, Rang.Zes),
    kaart(Kleur.Klaveren, Rang.Vrouw),
    kaart(Kleur.Klaveren, Rang.Tien),
    kaart(Kleur.Klaveren, Rang.Negen),
    kaart(Kleur.Klaveren, Rang.Acht),
    kaart(Kleur.Klaveren, Rang.Zes),
    kaart(Kleur.Klaveren, Rang.Vier),
  ];

  const gespeeldeSlagen: GespeeldeSlagInfo[] = [
    {
      uitkomer: 'south',
      voorgespeeldeKleur: Kleur.Schoppen,
      troef: Kleur.Klaveren,
      winnaar: 'east',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
      kaarten: [
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
        { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
        { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
        { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
      ],
    },
    {
      uitkomer: 'east',
      voorgespeeldeKleur: Kleur.Klaveren,
      troef: Kleur.Klaveren,
      winnaar: 'west',
      winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
      kaarten: [
        { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
        { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
        { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Zeven) },
      ],
    },
    {
      uitkomer: 'west',
      voorgespeeldeKleur: Kleur.Schoppen,
      troef: Kleur.Klaveren,
      winnaar: 'west',
      winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
      kaarten: [
        { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
        { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
        { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Zeven) },
        { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
      ],
    },
    {
      uitkomer: 'west',
      voorgespeeldeKleur: Kleur.Ruiten,
      troef: Kleur.Klaveren,
      winnaar: 'south',
      winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
      kaarten: [
        { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
        { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
        { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Drie) },
        { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
      ],
    },
  ];

  const biedverloop: Bid[] = [
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'east' },
    { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
    { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren, speler: 'west' },
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Pas, speler: 'south' },
  ];

  return {
    positie: 'south',
    leiderPositie: 'east',
    dummyPositie: 'west',
    contract: '5C',
    troef: Kleur.Klaveren,
    trickNumber: 5,
    huidigeSlag: [],
    huidigeSlagSpelers: [],
    hand: zuidHand,
    legaleKaarten: zuidHand,
    dummy: dummyWestHand,
    gespeeldeSlagen,
    biedverloop,
    ...overrides,
  };
}

describe('Sessie 295 — Tegenspel: juiste kleur kiezen na ♦A in 5♣ (tegenspel/002)', () => {
  it('speelt als Zuid in slag 5 een harten (♥8/♥7/♥5/♥4) en nooit schoppen (dubbelrenonce) of ♦5', async () => {
    const res = await evalueerSpeelKaartMetTrace(bouwTegenspel002Slag5Context());

    expect(res.kaart.kleur).toBe(Kleur.Harten);
    expect([Rang.Acht, Rang.Zeven, Rang.Vijf, Rang.Vier]).toContain(res.kaart.rang);
    expect(res.kaart.kleur).not.toBe(Kleur.Schoppen);
    expect(res.kaart).not.toEqual(kaart(Kleur.Ruiten, Rang.Vijf));
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('kiest ook bij alternatieve uitkomst-/signaalinstellingen (1-3-5 en laag-aan) een harten in slag 5', async () => {
    const cfg135 = normaliseerUitkomenEnSignaleren({
      uitkomstKleurStijl: '1-3-5',
      aanloopStijl: 'laag-aan',
    });
    const res135 = await evalueerSpeelKaartMetTrace(
      bouwTegenspel002Slag5Context({ uitkomenEnSignaleren: cfg135 })
    );
    expect(res135.kaart.kleur).toBe(Kleur.Harten);
    expect([Rang.Acht, Rang.Zeven, Rang.Vijf, Rang.Vier]).toContain(res135.kaart.rang);

    const cfgHoogste = normaliseerUitkomenEnSignaleren({
      uitkomstKleurStijl: 'hoogste-kleintje-plaatje',
      aanloopStijl: 'hoog-aan',
    });
    const resHoogste = await evalueerSpeelKaartMetTrace(
      bouwTegenspel002Slag5Context({ uitkomenEnSignaleren: cfgHoogste })
    );
    expect(resHoogste.kaart.kleur).toBe(Kleur.Harten);
    expect([Rang.Acht, Rang.Zeven, Rang.Vijf, Rang.Vier]).toContain(resHoogste.kaart.rang);
  });

  it('voorkomt de dubbelrenonce-weggever zodat Noord slag 5 in harten wint (OW blijft beperkt tot 5♣ C)', async () => {
    const resZuid = await evalueerSpeelKaartMetTrace(bouwTegenspel002Slag5Context());
    expect(resZuid.kaart.kleur).toBe(Kleur.Harten);

    // Dummy West speelt ♥6 bij; Noord kan slag 5 met ♥A (of hoogste honneur) winnen
    const noordHand: Kaart[] = [
      kaart(Kleur.Harten, Rang.Aas),
      kaart(Kleur.Harten, Rang.Heer),
      kaart(Kleur.Harten, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Boer),
      kaart(Kleur.Harten, Rang.Tien),
      kaart(Kleur.Harten, Rang.Drie),
      kaart(Kleur.Ruiten, Rang.Negen),
      kaart(Kleur.Ruiten, Rang.Zeven),
      kaart(Kleur.Ruiten, Rang.Vier),
    ];
    const noordLegale = noordHand.filter((k) => k.kleur === Kleur.Harten);

    const slag5TotNoord = [resZuid.kaart, kaart(Kleur.Harten, Rang.Zes)];
    const resNoord = await evalueerSpeelKaartMetTrace({
      ...bouwTegenspel002Slag5Context(),
      positie: 'north',
      hand: noordHand,
      legaleKaarten: noordLegale,
      huidigeSlag: slag5TotNoord,
      huidigeSlagSpelers: [
        { speler: 'south', kaart: resZuid.kaart },
        { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Zes) },
      ],
    });

    // Noord wint met een hartenhonneur boven ♥9/♥6 van dummy en ♥2 van Oost -> NS heeft nu 2 slagen (♦A + ♥slag)
    expect(resNoord.kaart.kleur).toBe(Kleur.Harten);
    expect([Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien]).toContain(resNoord.kaart.rang);
  });

  it('guardrail: vermijdt ook in een ander troefcontract (4♥) zowel een meesterkaart in dubbelrenonce (♣B) als een overgebleven singleton (♠5) uit leiders aangevallen kleur', async () => {
    // Contract 4♥ door Zuid (dummy Noord). West aan slag in slag 5 na winst van ♠A op dummy's ♠H.
    // Dummy (Noord) is zichtbaar renonce in ♣ met 3 troeven (♥).
    // Leider (Zuid) toonde renonce in ♣ op slag 3 -> ♣ is een bewezen dubbelrenonce!
    // West heeft: ♣B (vrijgespeelde meesterkaart!), ♠5 (overgebleven singleton, 0 troeven!), ♦9-7-4.
    const westHand: Kaart[] = [
      kaart(Kleur.Klaveren, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Vijf),
      kaart(Kleur.Ruiten, Rang.Negen),
      kaart(Kleur.Ruiten, Rang.Zeven),
      kaart(Kleur.Ruiten, Rang.Vier),
    ];

    const dummyNoord: Kaart[] = [
      kaart(Kleur.Harten, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Negen),
      kaart(Kleur.Harten, Rang.Zes),
      kaart(Kleur.Schoppen, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Acht),
    ];

    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        uitkomer: 'west',
        voorgespeeldeKleur: Kleur.Klaveren,
        troef: Kleur.Harten,
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Tien) },
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
        ],
      },
      {
        uitkomer: 'west',
        voorgespeeldeKleur: Kleur.Klaveren,
        troef: Kleur.Harten,
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
        ],
      },
      {
        uitkomer: 'west',
        voorgespeeldeKleur: Kleur.Klaveren,
        troef: Kleur.Harten,
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Harten, Rang.Twee),
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Zes) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Negen) },
          { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Twee) }, // Zuid troeft in -> renonce in ♣!
        ],
      },
      {
        uitkomer: 'north',
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Harten,
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
        ],
      },
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4H',
      troef: Kleur.Harten,
      trickNumber: 5,
      huidigeSlag: [],
      hand: westHand,
      legaleKaarten: westHand,
      dummy: dummyNoord,
      gespeeldeSlagen,
    });

    // Noch ♣B (dubbelrenonce) noch ♠5 (overgebleven singleton zonder eigen troeven in aangevallen kleur): moet ♦ kiezen
    expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('guardrail: blijft partners aanloopkleur gewoon naspelen wanneer dummy nog kaarten in die kleur heeft (geen dubbelrenonce)', async () => {
    const zuidHand: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Zes),
      kaart(Kleur.Harten, Rang.Acht),
      kaart(Kleur.Harten, Rang.Zeven),
      kaart(Kleur.Harten, Rang.Vijf),
      kaart(Kleur.Harten, Rang.Vier),
    ];

    // Dummy West heeft nog ♠9 in schoppen -> géén dubbelrenonce!
    const dummyWestMetSchoppen: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Negen),
      kaart(Kleur.Harten, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Zes),
      kaart(Kleur.Klaveren, Rang.Vrouw),
      kaart(Kleur.Klaveren, Rang.Tien),
      kaart(Kleur.Klaveren, Rang.Acht),
    ];

    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        uitkomer: 'south',
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Klaveren,
        winnaar: 'east',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Vrouw) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Tien) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
        ],
      },
      {
        uitkomer: 'west',
        voorgespeeldeKleur: Kleur.Ruiten,
        troef: Kleur.Klaveren,
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
          { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Drie) },
          { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
        ],
      },
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'south',
      leiderPositie: 'east',
      dummyPositie: 'west',
      contract: '5C',
      troef: Kleur.Klaveren,
      trickNumber: 3,
      huidigeSlag: [],
      hand: zuidHand,
      legaleKaarten: zuidHand,
      dummy: dummyWestMetSchoppen,
      gespeeldeSlagen,
    });

    expect(res.kaart.kleur).toBe(Kleur.Schoppen);
    expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
  });
});
