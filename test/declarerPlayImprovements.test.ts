import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import { Bid, BodType } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { getCardPlayRuleById } from '../src/engine/play/cardPlayRuleCatalog';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

describe('Opdracht 167 — Beter Afspelen (Leider): SA-Speelplan (Hold-up), Deblokkeren (DEC_UNBLOCK_ENTRIES) & Entreebeheer (DEC_FINESSE)', () => {
  // Hulpfunctie voor kaarten
  const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

  describe('1. Koppeling analyseerSASpeelplan aan playPipeline.ts (DEC_HOLD_UP & DEC_SA_PLAN)', () => {
    it('houdt in 3SA met een enkelvoudige Aas-stopper (♠A-3-2 tegenover ♠5-4) in slag 1 en 2 op (DEC_HOLD_UP) en neemt pas in slag 3', async () => {
      // Zuid is leider in 3SA. West komt uit met ♠K (of kleine schoppen), Oost volgt.
      // Zuid heeft ♠A-3-2, ♥A-2, ♦4-3-2, ♣A-4-3-2
      // Dummy (Noord) heeft ♠5-4, ♥4-3, ♦H-V-B-10-9, ♣5-4-3
      // Vaste slagen: ♠A (1) + ♥A (1) + ♣A (1) = 3 vaste slagen -> tekort = 6 slagen, ♦ moet ontwikkeld worden (♦A ontbreekt).
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Negen),
      ];

      // Slag 1: West leidt ♠7, Noord speelt ♠4, Oost speelt ♠10, Zuid (4e hand) is aan zet
      const leiderHandSlag1: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Aas),
      ];

      const ctxSlag1: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 1,
        huidigeSlag: [
          kaart(Kleur.Schoppen, Rang.Zeven),
          kaart(Kleur.Schoppen, Rang.Vier),
          kaart(Kleur.Schoppen, Rang.Tien),
        ],
        legaleKaarten: [
          kaart(Kleur.Schoppen, Rang.Aas),
          kaart(Kleur.Schoppen, Rang.Drie),
          kaart(Kleur.Schoppen, Rang.Twee),
        ],
        hand: leiderHandSlag1,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      };

      const resSlag1 = await evalueerSpeelKaartMetTrace(ctxSlag1);
      expect(resSlag1.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Twee));
      expect(resSlag1.trace.matchedRuleId).toBe('DEC_HOLD_UP');
      expect(verifyCardPlayTraceCatalogIntegrity(resSlag1.trace)).toBe(true);

      // Slag 2: Oost speelt ♠H terug, Zuid zit nu in 2e hand met ♠A-3 (dummy heeft nog ♠5)
      const leiderHandSlag2: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHandSlag2: Kaart[] = dummyHand.filter(
        (k) => !(k.kleur === Kleur.Schoppen && k.rang === Rang.Vier)
      );

      const ctxSlag2: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [kaart(Kleur.Schoppen, Rang.Heer)],
        legaleKaarten: [
          kaart(Kleur.Schoppen, Rang.Aas),
          kaart(Kleur.Schoppen, Rang.Drie),
        ],
        hand: leiderHandSlag2,
        dummy: dummyHandSlag2,
        gespeeldeSlagen: [
          {
            winnaar: 'east',
            winnendeKaart: kaart(Kleur.Schoppen, Rang.Tien),
            voorgespeeldeKleur: Kleur.Schoppen,
          },
        ],
      };

      const resSlag2 = await evalueerSpeelKaartMetTrace(ctxSlag2);
      expect(resSlag2.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Drie));
      expect(resSlag2.trace.matchedRuleId).toBe('DEC_HOLD_UP');

      // Slag 3: Oost speelt ♠V, Zuid heeft nu alleen ♠A (en het is slag 3 -> nemen!)
      const leiderHandSlag3: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHandSlag3: Kaart[] = dummyHandSlag2.filter(
        (k) => !(k.kleur === Kleur.Schoppen && k.rang === Rang.Vijf)
      );

      const ctxSlag3: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 3,
        huidigeSlag: [
          kaart(Kleur.Schoppen, Rang.Vrouw),
          kaart(Kleur.Harten, Rang.Drie),
          kaart(Kleur.Schoppen, Rang.Acht),
        ],
        legaleKaarten: [
          kaart(Kleur.Schoppen, Rang.Aas),
          kaart(Kleur.Schoppen, Rang.Negen), // extra kaart om te bewijzen dat slag 3 ook bij keuze het Aas neemt
        ],
        hand: [...leiderHandSlag3, kaart(Kleur.Schoppen, Rang.Negen)],
        dummy: dummyHandSlag3,
        gespeeldeSlagen: [
          {
            winnaar: 'east',
            winnendeKaart: kaart(Kleur.Schoppen, Rang.Tien),
            voorgespeeldeKleur: Kleur.Schoppen,
          },
          {
            winnaar: 'east',
            winnendeKaart: kaart(Kleur.Schoppen, Rang.Heer),
            voorgespeeldeKleur: Kleur.Schoppen,
          },
        ],
      };

      const resSlag3 = await evalueerSpeelKaartMetTrace(ctxSlag3);
      expect(resSlag3.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Aas));
    });

    it('geeft in een SA-contract voorrang aan het ontwikkelen van de werkkleur (DEC_SA_PLAN) boven het incasseren van losse Azen', async () => {
      // Zuid aan slag in 3SA.
      // Zuid heeft ♥A-2, ♣A-2, ♦H-V-B-10-4 (werkkleur waarvan ♦A ontbreekt)
      // Dummy heeft ♥4-3, ♣4-3, ♦5-3-2
      const leiderHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Tien),
        kaart(Kleur.Ruiten, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Klaveren, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Vijf),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.trace.matchedRuleId).toBe('DEC_SA_PLAN');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('2. Deblokkeren (DEC_UNBLOCK_ENTRIES)', () => {
    it('registreert DEC_UNBLOCK_ENTRIES als status implemented in de regelcatalogus', () => {
      const rule = getCardPlayRuleById('DEC_UNBLOCK_ENTRIES');
      expect(rule).toBeDefined();
      expect(rule?.status).toBe('implemented');
    });

    it('speelt eerst H en V vrij uit de korte hand tegenover A-B-10-9-8 zonder nevenentrees voordat er wordt overgestoken', async () => {
      // Leider (Zuid) heeft in schoppen ♠H-V (of ♠H-V-10) in de korte hand, en alleen kleine verliezers elders.
      // Dummy (Noord) heeft ♠A-B-10-9-8 (of ♠A-B-9-8-7) en geen enkele nevenentree.
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      // Stap 1: Leider heeft ♠H, ♠V, ♠10 (en ♥5-4) -> moet eerst ♠H deblokkeren
      const leiderStap1: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
      ];

      const res1 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: leiderStap1,
        hand: leiderStap1,
        dummy: dummyHand,
      });

      expect(res1.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Heer));
      expect(res1.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
      expect(verifyCardPlayTraceCatalogIntegrity(res1.trace)).toBe(true);

      // Stap 2: Na ♠H heeft leider nog ♠V, ♠10 tegenover dummy's ♠A-B-9-8 -> moet ♠V deblokkeren
      const leiderStap2: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
      ];
      const dummyStap2: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Acht),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      const res2 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: leiderStap2,
        hand: leiderStap2,
        dummy: dummyStap2,
      });

      expect(res2.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Vrouw));
      expect(res2.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');

      // Stap 3: Nu resteert alleen ♠10 in leider's hand tegenover ♠A-B-9 -> steek nu over met ♠10
      const leiderStap3: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
      ];
      const dummyStap3: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      const res3 = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: leiderStap3,
        hand: leiderStap3,
        dummy: dummyStap3,
      });

      expect(res3.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Tien));
    });
  });

  describe('3. Entreebeheer & Biedinformatie bij Snijden (DEC_FINESSE + handCounting.ts)', () => {
    it('steekt eerst over naar de leider wanneer dummy met A-V-x zelf aan slag is, en snijdt pas vanuit de leider', async () => {
      // Dummy (Noord) is aan slag en heeft ♠A-V-5 en ♥2 (entree naar leider's ♥A).
      // Leider (Zuid) heeft ♠4-3-2 en ♥A-3.
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Twee),
      ];
      const leiderHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Drie),
      ];

      // Beurt 1: Dummy (north) is aan slag -> mag NIET ♠ spelen vanuit A-V-5, maar steekt met ♥2 over naar leider's ♥A
      const dummyBeurt = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: dummyHand,
        hand: dummyHand,
        dummy: leiderHand,
      });

      expect(dummyBeurt.kaart).toEqual(kaart(Kleur.Harten, Rang.Twee));
      expect(dummyBeurt.trace.matchedRuleId).toBe('DEC_FINESSE');

      // Beurt 2: Leider (south) is nu aan slag -> snijdt nu wél met ♠2 richting dummy's ♠A-V
      const leiderBeurt = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [],
        legaleKaarten: [
          kaart(Kleur.Schoppen, Rang.Vier),
          kaart(Kleur.Schoppen, Rang.Drie),
          kaart(Kleur.Schoppen, Rang.Twee),
          kaart(Kleur.Harten, Rang.Drie),
        ],
        hand: [
          kaart(Kleur.Schoppen, Rang.Vier),
          kaart(Kleur.Schoppen, Rang.Drie),
          kaart(Kleur.Schoppen, Rang.Twee),
          kaart(Kleur.Harten, Rang.Drie),
        ],
        dummy: [
          kaart(Kleur.Schoppen, Rang.Aas),
          kaart(Kleur.Schoppen, Rang.Vrouw),
          kaart(Kleur.Schoppen, Rang.Vijf),
        ],
      });

      expect(leiderBeurt.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Twee));
      expect(leiderBeurt.trace.matchedRuleId).toBe('DEC_FINESSE');
    });

    it('ziet af van een directe snit naar dummy A-V wanneer uit handCounting.ts blijkt dat de Heer achter de vork (bij Oost) zit', async () => {
      // Zuid (leider) overweegt snit naar Noord's ♠A-V-5.
      // Als Zuid voorspeelt naar Noord, zit West vóór de vork en Oost áchter de vork.
      // Uit het biedverloop blijkt echter dat Oost 1♠ (of 1SA) opende met alle punten en lengte, terwijl West paste.
      // Bovendien heeft West in een eerder gespeelde slag al laten zien geen schoppen/punten te hebben of heeft Oost alle HCP.
      const biedverloop: Bid[] = [
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' }, // Oost: 15-17 HCP (achter de vork!)
        { type: BodType.Bod, niveau: 3, isSansAtout: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const leiderHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Tien),
      ];
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Zeven),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        biedverloop,
        huidigeSlag: [],
        legaleKaarten: leiderHand,
        hand: leiderHand,
        dummy: dummyHand,
      });

      // Snit in schoppen wordt overgeslagen omdat ♠H volgens biedverloop bij Oost (achter Noord's A-V) zit;
      // de leider kiest in plaats daarvan voor de ruiten-werkkleur.
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.trace.matchedRuleId).not.toBe('DEC_FINESSE');
    });
  });
});
