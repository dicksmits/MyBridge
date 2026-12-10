import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 343 — Communicatie Deelblok C: Communicatie verstoren in het tegenspel (Rood 04)', () => {
  describe('A. Aanmoedigen voor introever zonder eigen entree (3e hand verdediging, troefcontract)', () => {
    const dummyMetHeer: Kaart[] = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    const oostZonderBuitenEntree: Kaart[] = [
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    it('Standaard hoog-aan: moedigt aan met ♦8 i.p.v. ♦A te nemen op partners dubbelton-uitkomst ♦9 wanneer dummy ♦H speelt en Oost geen buitenentree heeft', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' });
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: oostZonderBuitenEntree.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostZonderBuitenEntree,
        dummy: dummyMetHeer.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Heer)
        ),
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Acht));
      expect(res.trace.matchedRuleId).toBe('SIG_STD_ATTITUDE_ENCOURAGE');
      expect(res.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('Omgekeerd/laag-aan: moedigt aan met lage ♦4 i.p.v. ♦A te nemen bij laag-aan signaalstijl', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'laag-aan' });
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: oostZonderBuitenEntree.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostZonderBuitenEntree,
        dummy: dummyMetHeer.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Heer)
        ),
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vier));
      expect(res.trace.matchedRuleId).toBe('SIG_SCHIEDAMS_ENCOURAGE_LOW');
      expect(res.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('moedigt ook aan met ♦8 wanneer dummy laag bijlegt uit ♦H-6-3 op partners dubbelton-uitkomst ♦9 en Oost geen buitenentree heeft', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' });
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: oostZonderBuitenEntree.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostZonderBuitenEntree,
        dummy: dummyMetHeer.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Drie)
        ),
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Acht));
      expect(res.trace.matchedRuleId).toBe('SIG_STD_ATTITUDE_ENCOURAGE');
      expect(res.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
    });

    it('guard: mét eigen buitenentree (♣A of troef ♠A) neemt Oost wél direct ♦A in 3e hand', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' });
      const oostMetEntree = oostZonderBuitenEntree.map((c) =>
        c.kleur === Kleur.Klaveren && c.rang === Rang.Negen
          ? k(Kleur.Klaveren, Rang.Aas)
          : c
      );
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: oostMetEntree.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostMetEntree,
        dummy: dummyMetHeer.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Heer)
        ),
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(res.trace.matchedRuleId).toBe('DEF_THIRD_HAND_HIGH');
    });

    it('guard: zonder geschikte aanmoedigingskaart (♦A-4-2 in hoog-aan) of bij singleton ♦ in dummy pakt Oost direct ♦A', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' });
      const oostZonderHogeSpot = oostZonderBuitenEntree.map((c) =>
        c.kleur === Kleur.Ruiten && c.rang === Rang.Acht
          ? k(Kleur.Ruiten, Rang.Twee)
          : c
      );

      const resGeenSpot = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: oostZonderHogeSpot.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostZonderHogeSpot,
        dummy: dummyMetHeer.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Heer)
        ),
        gespeeldeSlagen: [],
      });
      expect(resGeenSpot.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));

      const dummyZonderRuitenOver = dummyMetHeer.filter(
        (c) => c.kleur !== Kleur.Ruiten
      );
      const resDummySingleton = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: oostZonderBuitenEntree.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostZonderBuitenEntree,
        dummy: dummyZonderRuitenOver,
        gespeeldeSlagen: [],
      });
      expect(resDummySingleton.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    });

    it('keten: na aanmoediging ♦8 in Slag 1 speelt West (met ♦2 en ♠A) in vervolgslag ♦2 terug naar Oost', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' });
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Heer) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Acht) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
        ],
      };
      const slag2: GespeeldeSlagInfo = {
        winnaar: 'west',
        winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'north',
        kaarten: [
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
        ],
      };
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: dummyMetHeer.filter(
          (c) =>
            !(c.kleur === Kleur.Ruiten && c.rang === Rang.Heer) &&
            !(c.kleur === Kleur.Schoppen && c.rang === Rang.Vrouw)
        ),
        gespeeldeSlagen: [slag1, slag2],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
    });
  });

  describe('B. Niet te vroeg de Aas nemen in SA zonder entree naast lange kleur (ronde 2, DEF_DEFENSIVE_HOLD_UP)', () => {
    const dummySA: Kaart[] = [
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];

    it('3e hand in ronde 2 (3SA): Oost met ♥A-10-7-6 zonder buitenentrees duikt ♥8 van West zodat West zijn 3e harten behoudt', async () => {
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'west',
        winnendeKaart: k(Kleur.Harten, Rang.Heer),
        voorgespeeldeKleur: Kleur.Harten,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Harten, Rang.Heer) },
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Harten, Rang.Vier) },
          { speler: 'south', kaart: k(Kleur.Harten, Rang.Negen) },
        ],
      };
      const oostHand: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Harten, Rang.Acht), k(Kleur.Harten, Rang.Twee)],
        legaleKaarten: oostHand.filter((c) => c.kleur === Kleur.Harten),
        hand: oostHand,
        dummy: dummySA.filter(
          (c) => !(c.kleur === Kleur.Harten && c.rang === Rang.Twee)
        ),
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Zes));
      expect(res.trace.matchedRuleId).toBe('DEF_DEFENSIVE_HOLD_UP');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('4e hand in ronde 2 (3SA): West met ♠A-10-8-6 zonder buitenentrees duikt als Noord ♠7 speelt, Oost ♠5 en Zuid ♠B (♠V nog uitstaand)', async () => {
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
      };
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Boer),
        ],
        legaleKaarten: westHand.filter((c) => c.kleur === Kleur.Schoppen),
        hand: westHand,
        dummy: dummySA.filter(
          (c) => !(c.kleur === Kleur.Schoppen && c.rang === Rang.Zeven)
        ),
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Zes));
      expect(res.trace.matchedRuleId).toBe('DEF_DEFENSIVE_HOLD_UP');
    });

    it('guard: mét eigen buitenentree (♦A) of als kleur al vrijloopt (♠A-V-B-10 na vallen van ♠H) neemt verdediger wél direct het Aas in ronde 2', async () => {
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
      };

      // Case 1: West heeft ♦A als buitenentree -> wél ♠A pakken
      const westMetBuitenEntree: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const resEntree = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Boer),
        ],
        legaleKaarten: westMetBuitenEntree.filter((c) => c.kleur === Kleur.Schoppen),
        hand: westMetBuitenEntree,
        dummy: dummySA,
        gespeeldeSlagen: [slag1],
      });
      expect(resEntree.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));

      // Case 2: West heeft ♠A-V-B-10 en Zuid legt ♠H in ronde 2 (kleur direct vrij na vangen van ♠H!) -> wél ♠A pakken
      const slag1ZonderHeer: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Schoppen, Rang.Negen),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Negen) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
      };
      const westSolide: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const resSolide = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Heer),
        ],
        legaleKaarten: westSolide.filter((c) => c.kleur === Kleur.Schoppen),
        hand: westSolide,
        dummy: dummySA,
        gespeeldeSlagen: [slag1ZonderHeer],
      });
      expect(resSolide.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
    });

    it('guard: als partner reeds renonce heeft getoond in de kleur, houdt verdediger het Aas NIET op in ronde 2', async () => {
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west',
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) }, // partner al renonce!
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
      };
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zes),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Klaveren, Rang.Vier),
          k(Kleur.Schoppen, Rang.Boer),
        ],
        legaleKaarten: westHand.filter((c) => c.kleur === Kleur.Schoppen),
        hand: westHand,
        dummy: dummySA,
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
    });
  });

  describe('C. Vrouw leggen om duiken van de leider te ontmoedigen (2e hand verdediging)', () => {
    const dummyLangeRuitenZonderEntree: Kaart[] = [
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    it('2e hand met sequentiële V (♦H-V-4 én ♦V-B-4) op laag voorspel ♦3 naar dummy ♦A-10-9-5-2 (0 zij-entrees) legt ♦V', async () => {
      const westHV: Kaart[] = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Acht),
      ];
      const resHV = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: westHV.filter((c) => c.kleur === Kleur.Ruiten),
        hand: westHV,
        dummy: dummyLangeRuitenZonderEntree,
        gespeeldeSlagen: [],
      });
      expect(resHV.kaart).toEqual(k(Kleur.Ruiten, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(resHV.trace)).toBe(true);

      const westVB: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Acht),
      ];
      const resVB = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: westVB.filter((c) => c.kleur === Kleur.Ruiten),
        hand: westVB,
        dummy: dummyLangeRuitenZonderEntree,
        gespeeldeSlagen: [],
      });
      expect(resVB.kaart).toEqual(k(Kleur.Ruiten, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(resVB.trace)).toBe(true);
    });

    it('2e hand met dubbelton ♦V-4 op laag voorspel ♦3 naar dummy ♦H-10-9-5-2 (0 zij-entrees) legt ♦V tegen duiken', async () => {
      const dummyMetHeerZonderEntree = dummyLangeRuitenZonderEntree.map((c) =>
        c.kleur === Kleur.Ruiten && c.rang === Rang.Aas
          ? k(Kleur.Ruiten, Rang.Heer)
          : c
      );
      const westVx: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Acht),
      ];
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: westVx.filter((c) => c.kleur === Kleur.Ruiten),
        hand: westVx,
        dummy: dummyMetHeerZonderEntree,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('2e hand achter dummy met ♦V-B-4 wanneer dummy laag voorspeelt (♦2) uit ♦A-10-9-5-2 zonder zij-entrees legt ♦V', async () => {
      const oostVB: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Acht),
      ];
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Ruiten, Rang.Twee)],
        legaleKaarten: oostVB.filter((c) => c.kleur === Kleur.Ruiten),
        hand: oostVB,
        dummy: dummyLangeRuitenZonderEntree.filter(
          (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Twee)
        ),
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('guard: kale ♦V-6-4 tegenover korte dummy ♦A-B-8 of dummy mét zij-entree (♠A) speelt rustig 2e man laag (DEF_SECOND_HAND_LOW)', async () => {
      const westVxx: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Schoppen, Rang.Zes),
      ];
      const dummyMetZijEntree: Kaart[] = [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zeven),
      ];
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [k(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: westVxx.filter((c) => c.kleur === Kleur.Ruiten),
        hand: westVxx,
        dummy: dummyMetZijEntree,
        gespeeldeSlagen: [],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Vier));
      expect(res.trace.matchedRuleId).toBe('DEF_SECOND_HAND_LOW');
    });
  });
});
