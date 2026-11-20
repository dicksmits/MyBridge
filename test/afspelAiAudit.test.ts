import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

describe('Opdracht 192 — Audit Afspel-AI: Kaarttelling, Troefgeheugen & Gespeelde Sleutelkaarten', () => {
  const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

  it('1. Troeven tellen: tegenpartij had 4 troeven; na 2 troefronden zijn ze alle 4 gevallen -> robot trekt geen 3e troefronde maar speelt zijn vrijgespeelde zijkleur', async () => {
    // Contract: 4♠ door Zuid.
    // Bij aanvang hadden Zuid (5 troeven: ♠A,H,V,8,4) en Noord/dummy (4 troeven: ♠B,10,3,2) samen 9 troeven.
    // Oost en West hadden samen 4 troeven (West: ♠9,7; Oost: ♠6,5).
    const initieleLeiderHand: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Aas),
      kaart(Kleur.Schoppen, Rang.Heer),
      kaart(Kleur.Schoppen, Rang.Vrouw),
      kaart(Kleur.Schoppen, Rang.Acht),
      kaart(Kleur.Schoppen, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Aas),
      kaart(Kleur.Ruiten, Rang.Heer),
      kaart(Kleur.Ruiten, Rang.Vrouw),
    ];
    const initieleDummyHand: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Tien),
      kaart(Kleur.Schoppen, Rang.Drie),
      kaart(Kleur.Schoppen, Rang.Twee),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Drie),
      kaart(Kleur.Klaveren, Rang.Drie),
      kaart(Kleur.Klaveren, Rang.Twee),
    ];

    // Plan van Aanpak werd bij het openen van de dummy in slag 1 gegenereerd (troefTrekkenNodig = true)
    const planBijStart = await genereerPlanVanAanpak({
      contract: {
        niveau: 4,
        kleur: Kleur.Schoppen,
        isSansAtout: false,
        leider: 'south',
      },
      leiderHand: initieleLeiderHand,
      dummyHand: initieleDummyHand,
      dummyPositie: 'north',
    });
    expect(planBijStart.troefTrekkenNodig).toBe(true);

    // Slag 1 en Slag 2: 2 troefronden gespeeld waarin alle 4 vijandelijke troeven (♠7, ♠5, ♠9, ♠6) zijn gevallen
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Zeven) },
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
        ],
      },
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Negen) },
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Zes) },
        ],
      },
    ];

    // Resterende handen bij start van Slag 3: Zuid heeft nog 3 troeven (♠V,8,4), Noord heeft nog 2 troeven (♠B,10).
    // Samen 5 troeven in eigen bezit + 8 reeds gespeelde troeven = alle 13 troeven verklaard (0 bij OW!).
    const leiderHandSlag3: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Vrouw),
      kaart(Kleur.Schoppen, Rang.Acht),
      kaart(Kleur.Schoppen, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Aas),
      kaart(Kleur.Ruiten, Rang.Heer),
      kaart(Kleur.Ruiten, Rang.Vrouw),
    ];
    const dummyHandSlag3: Kaart[] = [
      kaart(Kleur.Schoppen, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Tien),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Ruiten, Rang.Drie),
      kaart(Kleur.Klaveren, Rang.Drie),
      kaart(Kleur.Klaveren, Rang.Twee),
    ];

    const ctxSlag3: SpeelContext = {
      positie: 'south',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 3,
      huidigeSlag: [],
      legaleKaarten: leiderHandSlag3,
      hand: leiderHandSlag3,
      dummy: dummyHandSlag3,
      gespeeldeSlagen,
      planVanAanpak: planBijStart,
    };

    const res = await evalueerSpeelKaartMetTrace(ctxSlag3);

    // Robot mag GEEN 3e troefronde (♠V) trekken, maar moet zijn vrijgespeelde ruiten-zijkleur (♦A) spelen
    expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    expect(res.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Aas));
    expect(res.trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');
    expect(res.trace.context.remainingTrumpsEstimate).toBe(0);
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('2. Sleutelkaart onthouden: ♣A en ♣H zijn in slag 1 en 2 al gevallen -> robot ziet ♣V als hoogste kaart en speelt die vol vertrouwen uit', async () => {
    // In slag 1 en 2 zijn ♣A en ♣H al gespeeld.
    // Zuid (leider, nadat troeven al uit zijn) heeft ♣V (nu de hoogste klaveren in het spel!) en kleine verliezers ♥4, ♥2, ♦5, ♦3.
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'east',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
        voorgespeeldeKleur: Kleur.Klaveren,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Zeven) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
        ],
      },
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Heer),
        voorgespeeldeKleur: Kleur.Klaveren,
        uitkomer: 'east',
        kaarten: [
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Acht) },
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Heer) },
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Negen) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Vijf) },
        ],
      },
    ];

    const leiderHandSlag3: Kaart[] = [
      kaart(Kleur.Klaveren, Rang.Vrouw),
      kaart(Kleur.Harten, Rang.Vier),
      kaart(Kleur.Harten, Rang.Twee),
      kaart(Kleur.Ruiten, Rang.Vijf),
      kaart(Kleur.Ruiten, Rang.Drie),
    ];
    const dummyHandSlag3: Kaart[] = [
      kaart(Kleur.Klaveren, Rang.Zes),
      kaart(Kleur.Harten, Rang.Zeven),
      kaart(Kleur.Harten, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Acht),
      kaart(Kleur.Ruiten, Rang.Zeven),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'south',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 3,
      huidigeSlag: [],
      legaleKaarten: leiderHandSlag3,
      hand: leiderHandSlag3,
      dummy: dummyHandSlag3,
      gespeeldeSlagen,
    });

    // Omdat ♣A en ♣H al gevallen zijn, herkent de robot ♣V als hoogste kaart (master card) en incasseert die direct
    expect(res.kaart).toEqual(kaart(Kleur.Klaveren, Rang.Vrouw));
    expect(res.trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('3. Renonce onthouden: Oost heeft in slag 1 geen ♦ bekend -> robot speelt in slag 5 niet meer voor een snit op ♦H bij Oost', async () => {
    // Noord (dummy) is in slag 5 aan slag.
    // Zuid (leider) heeft ♦A-V-4 (een A-V vork waarvoor een snit vanuit Noord over Oost zou lopen).
    // Maar in slag 1 werd ♦ gespeeld en bekende Oost géén ♦ (Oost wierp ♠7 af -> renonce in ♦!).
    // Daardoor kan Oost onmogelijk ♦H bezitten en mag Noord in slag 5 NIET voor de snit op ♦H bij Oost spelen.
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Tien),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'north',
        kaarten: [
          { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Zeven) }, // Oost renonceert in ♦!
          { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Tien) },
          { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Vijf) },
        ],
      },
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Aas) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Twee) },
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Acht) },
        ],
      },
      {
        winnaar: 'south',
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Schoppen, Rang.Heer) },
          { speler: 'west', kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: kaart(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'east', kaart: kaart(Kleur.Schoppen, Rang.Negen) },
        ],
      },
      {
        winnaar: 'north',
        winnendeKaart: kaart(Kleur.Klaveren, Rang.Aas),
        voorgespeeldeKleur: Kleur.Klaveren,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: kaart(Kleur.Klaveren, Rang.Twee) },
          { speler: 'west', kaart: kaart(Kleur.Klaveren, Rang.Drie) },
          { speler: 'north', kaart: kaart(Kleur.Klaveren, Rang.Aas) },
          { speler: 'east', kaart: kaart(Kleur.Klaveren, Rang.Vier) },
        ],
      },
    ];

    const dummyHandSlag5: Kaart[] = [
      kaart(Kleur.Ruiten, Rang.Zes),
      kaart(Kleur.Ruiten, Rang.Drie),
      kaart(Kleur.Harten, Rang.Aas),
      kaart(Kleur.Harten, Rang.Heer),
    ];
    const leiderHandSlag5: Kaart[] = [
      kaart(Kleur.Ruiten, Rang.Aas),
      kaart(Kleur.Ruiten, Rang.Vrouw),
      kaart(Kleur.Ruiten, Rang.Vier),
      kaart(Kleur.Harten, Rang.Twee),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'north',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 5,
      huidigeSlag: [],
      legaleKaarten: dummyHandSlag5,
      hand: dummyHandSlag5,
      dummy: leiderHandSlag5,
      gespeeldeSlagen,
    });

    // Noord mag in slag 5 NIET ♦3 spelen voor een snit op ♦H bij Oost (DEC_FINESSE), maar incasseert ♥A
    expect(res.trace.matchedRuleId).not.toBe('DEC_FINESSE');
    expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Aas));
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });

  it('4. Partner-signaal: partner geeft hoog aan (♦9) op ♦A -> robot vervolgt ♦ in plaats van te switchen', async () => {
    const cfg = normaliseerUitkomenEnSignaleren({
      aanloopStijl: 'hoog-aan',
      afwerpStijl: 'hoog-aan',
      tellenStijl: 'hoog-even',
    });

    // Slag 1: West komt uit met ♦A, Noord (dummy) speelt ♦2, Oost (partner) seint hoog aan met ♦9, Zuid speelt ♦4
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'west',
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Aas) },
          { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Twee) },
          { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Negen) },
          { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Vier) },
        ],
      },
    ];

    // West heeft in slag 2 nog ♦7-5 én een verleidelijke honneurserie ♠V-B-10-8 (die zonder signaal voorrang zou krijgen)
    const westHandSlag2: Kaart[] = [
      kaart(Kleur.Ruiten, Rang.Zeven),
      kaart(Kleur.Ruiten, Rang.Vijf),
      kaart(Kleur.Schoppen, Rang.Vrouw),
      kaart(Kleur.Schoppen, Rang.Boer),
      kaart(Kleur.Schoppen, Rang.Tien),
      kaart(Kleur.Schoppen, Rang.Acht),
    ];

    const res = await evalueerSpeelKaartMetTrace({
      positie: 'west',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♥',
      troef: Kleur.Harten,
      trickNumber: 2,
      uitkomenEnSignaleren: cfg,
      huidigeSlag: [],
      legaleKaarten: westHandSlag2,
      hand: westHandSlag2,
      gespeeldeSlagen,
    });

    expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
    expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
  });
});
