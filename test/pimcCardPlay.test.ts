import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import { BodType, type Bid } from '../src/types/bidding';
import {
  genereerConsistenteWerelden,
  berekenWereldGewicht,
  groepeerEquivalenteKaarten,
  evalueerMetPimc,
  ddsAnalytischeKiezer,
} from '../src/engine/ai/ddsStrategy';
import {
  evalueerSpeelKaartMetTrace,
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 229 — Afspeel-AI Deel 2: PIMC (Monte Carlo + DDS), Vacant Places & Restricted Choice (Monty Hall)', () => {
  it('1. Eerlijkheid (Geen gluren in gesloten handen): verwisselen van verborgen kaarten tussen Oost en West in context.deal wijzigt de AI-keuze niet', async () => {
    // Zuid (leider) speelt 3SA en moet in ruiten snijden of slaan.
    // Noord (dummy): ♦ A, V, 9, 4
    // Zuid (leider): ♦ 5, 3, 2
    const noordHand: Kaart[] = [
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const zuidHand: Kaart[] = [
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Heer),
    ];
    const handMetHeer: Kaart[] = [
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
    ];
    const handZonderHeer: Kaart[] = [
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Drie),
    ];

    // Deal A: West heeft ♦H (snit met ♦V vanuit Noord wint)
    const dealWestHeer: Deal = {
      north: noordHand,
      south: zuidHand,
      west: handMetHeer,
      east: handZonderHeer,
    };

    // Deal B: Oost heeft ♦H (exact dezelfde publieke informatie, maar verborgen handen omgewisseld!)
    const dealOostHeer: Deal = {
      north: noordHand,
      south: zuidHand,
      west: handZonderHeer,
      east: handMetHeer,
    };

    // Zuid speelde ♦2 voor, West legde ♦6 bij, Noord (dummy) is nu in 3e hand aan zet met ♦A,V,9,4
    const basisContext: Omit<SpeelContext, 'deal'> = {
      positie: 'north',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 2,
      huidigeSlag: [k(Kleur.Ruiten, Rang.Twee), k(Kleur.Ruiten, Rang.Zes)],
      huidigeSlagSpelers: [
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
      ],
      legaleKaarten: [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vier),
      ],
      hand: noordHand,
      dummy: zuidHand,
      gespeeldeSlagen: [],
    };

    const pimcA = evalueerMetPimc({ ...basisContext, deal: dealWestHeer });
    const pimcB = evalueerMetPimc({ ...basisContext, deal: dealOostHeer });

    // Omdat de publieke informatie identiek is, MOET de PIMC-evaluatie en kaartkeuze exact gelijk zijn!
    expect(pimcA.aanbevolenKaart).toEqual(pimcB.aanbevolenKaart);
    expect(pimcA.kandidaten.map((c) => c.verwachteSlagen)).toEqual(
      pimcB.kandidaten.map((c) => c.verwachteSlagen)
    );

    const ddsKeuzeA = await ddsAnalytischeKiezer({ ...basisContext, deal: dealWestHeer });
    const ddsKeuzeB = await ddsAnalytischeKiezer({ ...basisContext, deal: dealOostHeer });
    expect(ddsKeuzeA).toEqual(ddsKeuzeB);
  });

  it('2. Restricted Choice (Monty Hall): nadat ♠V (van ontbrekende ♠V-B) in ronde 1 valt bij Oost, halveert berekenWereldGewicht VB-doubleton en snijdt de AI in ronde 2 op ♠B bij West', async () => {
    // 9-kaart fit schoppen zonder V en B:
    // Noord (dummy) had: ♠ H, 10, 9, 5
    // Zuid (leider) had: ♠ A, 8, 7, 4, 3
    // Ontbrekend: ♠ V, B, 6, 2
    // In slag 1 speelde Zuid ♠A, West ♠2, Noord ♠5, en Oost liet ♠V vallen!
    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'south',
        winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
        ],
      },
    ];

    const noordRest: Kaart[] = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Klaveren, Rang.Aas),
    ];
    const zuidRest: Kaart[] = [
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
    ];

    // In slag 2 speelt Zuid ♠3 voor, West volgt met ♠6. Noord (dummy) moet kiezen tussen ♠H (slaan op 2-2) of ♠10/♠9 (snijden op ♠B bij West).
    const contextSlag2: SpeelContext = {
      positie: 'north',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 2,
      huidigeSlag: [k(Kleur.Schoppen, Rang.Drie), k(Kleur.Schoppen, Rang.Zes)],
      huidigeSlagSpelers: [
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zes) },
      ],
      legaleKaarten: [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
      ],
      hand: noordRest,
      dummy: zuidRest,
      gespeeldeSlagen,
    };

    // Verifieer wereldgewichten: wereld met ♠B bij Oost (oorspronkelijk ♠V-B doubleton) weegt exact 0.5 t.o.v. ♠B bij West (1.0)
    const wereldBoerBijWest: Deal = {
      north: noordRest,
      south: [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vier),
      ],
      west: [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
      ],
      east: [
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Zeven),
      ],
    };
    const wereldBoerBijOost: Deal = {
      north: noordRest,
      south: [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vier),
      ],
      west: [
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Acht),
      ],
      east: [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Zes),
      ],
    };

    const gewichtWest = berekenWereldGewicht(wereldBoerBijWest, contextSlag2);
    const gewichtOost = berekenWereldGewicht(wereldBoerBijOost, contextSlag2);
    expect(gewichtOost).toBeCloseTo(gewichtWest * 0.5, 5);

    // Verifieer dat PIMC én de afspeel-pipeline snijden (♠10 of ♠9) verkiezen boven slaan met ♠H
    const pimcRes = evalueerMetPimc(contextSlag2);
    expect([Rang.Tien, Rang.Negen]).toContain(pimcRes.aanbevolenKaart.rang);

    const pipelineRes = await evalueerSpeelKaartMetTrace(contextSlag2);
    expect([Rang.Tien, Rang.Negen]).toContain(pipelineRes.kaart.rang);
  });

  it('3. 9-kaart troef zonder Vrouw (8-ever, 9-never): met 9 troeven slaat de AI A en H (geen snit), met 8 troeven snijdt de AI wél', async () => {
    // 9-kaart troef: Noord had ♠ H, B, 9, 5 en Zuid had ♠ A, 10, 8, 4, 3 (ontbrekend: ♠ V, 7, 6, 2).
    // Slag 1: Zuid speelde ♠A, West ♠2, Noord ♠5, Oost ♠6 (géén honneur gevallen!).
    const gespeeldeSlagen9Kaart: GespeeldeSlagInfo[] = [
      {
        winnaar: 'south',
        winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        troef: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
        ],
      },
    ];

    const noord9Rest: Kaart[] = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Klaveren, Rang.Aas),
    ];
    const zuid9Rest: Kaart[] = [
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
    ];

    // Slag 2: Zuid speelt ♠3 voor, West volgt met ♠7. Noord (met ♠H, B, 9) kiest in 9-kaart fit voor slaan met ♠H (9-never ~52.2% > 47.8%)!
    const context9Never: SpeelContext = {
      positie: 'north',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 2,
      huidigeSlag: [k(Kleur.Schoppen, Rang.Drie), k(Kleur.Schoppen, Rang.Zeven)],
      huidigeSlagSpelers: [
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
      ],
      legaleKaarten: [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
      ],
      hand: noord9Rest,
      dummy: zuid9Rest,
      gespeeldeSlagen: gespeeldeSlagen9Kaart,
    };

    const pimc9Never = evalueerMetPimc(context9Never);
    expect(pimc9Never.aanbevolenKaart).toEqual(k(Kleur.Schoppen, Rang.Heer));

    const sync9Never = evalueerSpeelKaartSync(context9Never);
    expect(sync9Never.kaart).toEqual(k(Kleur.Schoppen, Rang.Heer));

    // Vergelijk met 8-kaart fit (8-ever): Zuid heeft 1 troef minder (♣2 i.p.v. ♠10), dus ♠V, 10, 7 zijn nog buiten na slag 1
    const zuid8Rest: Kaart[] = [
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const context8Ever: SpeelContext = {
      ...context9Never,
      dummy: zuid8Rest,
    };

    const pimc8Ever = evalueerMetPimc(context8Ever);
    expect(pimc8Ever.aanbevolenKaart).toEqual(k(Kleur.Schoppen, Rang.Boer));
  });

  it('4. Biedconstraint (1SA 15-17 HCP) & Gebleken Renonce: genereerConsistenteWerelden plaatst 0 kaarten in renonce-kleur en lokaliseert honneurs bij 1SA-openaar', () => {
    // West opende 1SA (15-17 HCP), Noord bood 2♠, Oost paste (0-5 HCP).
    // In slag 1 toonde Oost een renonce in Harten (♥).
    const biedverloop: Bid[] = [
      { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
      { type: BodType.Bod, niveau: 2, kleur: Kleur.Schoppen, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 4, kleur: Kleur.Schoppen, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    const gespeeldeSlagen: GespeeldeSlagInfo[] = [
      {
        winnaar: 'south',
        winnendeKaart: k(Kleur.Harten, Rang.Aas),
        voorgespeeldeKleur: Kleur.Harten,
        troef: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) }, // Oost renonceert in ♥!
        ],
      },
    ];

    const zuidHand: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Harten, Rang.Vier),
    ];
    const noordDummy: Kaart[] = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Klaveren, Rang.Aas),
    ];

    const context: SpeelContext = {
      positie: 'south',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '4♠',
      troef: Kleur.Schoppen,
      trickNumber: 2,
      huidigeSlag: [],
      legaleKaarten: zuidHand,
      hand: zuidHand,
      dummy: noordDummy,
      gespeeldeSlagen,
      biedverloop,
    };

    const werelden = genereerConsistenteWerelden(context, { aantalWerelden: 24 });
    expect(werelden.length).toBe(24);

    for (const wereld of werelden) {
      // Harde constraint 1: exact 5 kaarten per speler
      expect(wereld.north.length).toBe(5);
      expect(wereld.south.length).toBe(5);
      expect(wereld.west.length).toBe(5);
      expect(wereld.east.length).toBe(5);

      // Harde constraint 2: Oost toonde renonce in ♥ -> 0 harten bij Oost, alle resterende ♥ bij West
      const oostHarten = wereld.east.filter((c) => c.kleur === Kleur.Harten);
      expect(oostHarten.length).toBe(0);
    }

    // Harde constraint 3: West opende 1SA (15-17 HCP), dus West heeft in vrijwel alle werelden meer HCP dan Oost
    const hcpVan = (hand: readonly Kaart[]) =>
      hand.reduce(
        (sum, c) =>
          sum +
          (c.rang === Rang.Aas
            ? 4
            : c.rang === Rang.Heer
              ? 3
              : c.rang === Rang.Vrouw
                ? 2
                : c.rang === Rang.Boer
                  ? 1
                  : 0),
        0
      );

    const gemWestHcp =
      werelden.reduce((s, w) => s + hcpVan(w.west), 0) / werelden.length;
    const gemOostHcp =
      werelden.reduce((s, w) => s + hcpVan(w.east), 0) / werelden.length;
    expect(gemWestHcp).toBeGreaterThan(gemOostHcp + 4);
  });

  it('5. Equivalente kaarten, Scoretactiek (IMP vs MP), Meertaligheid (NL/EN/FR) & Prestaties (< 120ms)', () => {
    const handMetEquivalenten: Kaart[] = [
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Drie),
    ];

    // H en V zijn aaneengesloten gelijkwaardig; 8 en 7 ook -> 3 groepen i.p.v. 5 losse evaluaties
    const groepen = groepeerEquivalenteKaarten(handMetEquivalenten);
    expect(groepen.length).toBe(3);

    const dummyHand: Kaart[] = [
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Vrouw),
    ];

    const context: SpeelContext = {
      positie: 'south',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '3SA',
      trickNumber: 9,
      huidigeSlag: [],
      legaleKaarten: handMetEquivalenten,
      hand: handMetEquivalenten,
      dummy: dummyHand,
      gespeeldeSlagen: [],
    };

    const t0 = performance.now();
    const resNl = evalueerMetPimc(context, { scoreVorm: 'imp', taal: 'nl', aantalWerelden: 24 });
    const resEn = evalueerMetPimc(context, { scoreVorm: 'mp', taal: 'en', aantalWerelden: 24 });
    const resFr = evalueerMetPimc(context, { scoreVorm: 'imp', taal: 'fr', aantalWerelden: 24 });
    const gemDuurMs = (performance.now() - t0) / 3;

    // Prestatie-eis: ruim onder 120ms per zet
    expect(gemDuurMs).toBeLessThan(120);
    expect(resNl.duurMs).toBeLessThan(120);

    // Volledige meertaligheid (Grondregel B16): NL, EN en FR aanwezig en onderscheidend
    expect(resNl.uitleg.nl.length).toBeGreaterThan(10);
    expect(resNl.uitleg.en.length).toBeGreaterThan(10);
    expect(resNl.uitleg.fr.length).toBeGreaterThan(10);
    expect(resNl.uitlegTekst).toBe(resNl.uitleg.nl);
    expect(resEn.uitlegTekst).toBe(resEn.uitleg.en);
    expect(resFr.uitlegTekst).toBe(resFr.uitleg.fr);
  });
});
