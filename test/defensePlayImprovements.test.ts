import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

describe('Opdracht 168 — Beter Tegenspelen (Verdediging): Dummy-Inzicht, Tellen & Verdedigend Ophouden, en Smith-Echo', () => {
  const kaart = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

  describe('1. Slim honneur dekken (DEF_COVER_HONOR_WITH_HONOR)', () => {
    it('duikt in 2e hand met H-x-x wanneer dummy V voorspeelt uit V-B-10, en dekt pas wanneer de laatste gelijke honneur (B) wordt voorgespeeld', async () => {
      // Dummy (Noord) heeft ♠V-B-10 en speelt in ronde 1 de ♠V voor.
      // Oost (2e hand, achter Noord) heeft ♠H-4-2.
      const dummyRonde1: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Tien),
      ];

      const oostHandRonde1: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Schoppen, Rang.Twee),
      ];

      const ctxRonde1: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [kaart(Kleur.Schoppen, Rang.Vrouw)],
        legaleKaarten: oostHandRonde1,
        hand: oostHandRonde1,
        dummy: dummyRonde1,
      };

      const resRonde1 = await evalueerSpeelKaartMetTrace(ctxRonde1);
      // Oost mag nog NIET dekken op de eerste honneur van V-B-10, maar duikt met ♠2
      expect(resRonde1.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Twee));
      expect(resRonde1.trace.matchedRuleId).not.toBe('DEF_COVER_HONOR_WITH_HONOR');
      expect(verifyCardPlayTraceCatalogIntegrity(resRonde1.trace)).toBe(true);

      // Ronde 2: Dummy heeft nu nog ♠B-10 over en speelt ♠B voor; Oost heeft nog ♠H-4 -> nu wél dekken met ♠H!
      const dummyRonde2: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Tien),
      ];
      const oostHandRonde2: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vier),
      ];

      const ctxRonde2: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        huidigeSlag: [kaart(Kleur.Schoppen, Rang.Boer)],
        legaleKaarten: oostHandRonde2,
        hand: oostHandRonde2,
        dummy: dummyRonde2,
      };

      const resRonde2 = await evalueerSpeelKaartMetTrace(ctxRonde2);
      expect(resRonde2.kaart).toEqual(kaart(Kleur.Schoppen, Rang.Heer));
      expect(resRonde2.trace.matchedRuleId).toBe('DEF_COVER_HONOR_WITH_HONOR');
      expect(verifyCardPlayTraceCatalogIntegrity(resRonde2.trace)).toBe(true);
    });
  });

  describe('2. Voorspelen richting zwakke/kwetsbare dummy (DEF_LEAD_TO_WEAKNESS & DEF_LEAD_THROUGH_STRENGTH)', () => {
    it('vermijdt als tegenspeler rechts van dummy (Oost -> Noord) dummy’s A-V-x tenace en speelt naar dummy’s zwakke 8-4-2', async () => {
      // Zuid is leider, Noord is dummy. Oost komt aan slag (dummy zit rechts van Oost: Oost speelt als 1e hand, Zuid 2e, West 3e, Noord/dummy 4e).
      // Dummy (Noord) heeft in ♠ een sterke vork (♠A-V-5) en in ♥ een zwakke bezetting (♥8-4-2).
      const dummyHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Acht),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      // Oost heeft ♠10-7-3 en ♥9-6-3
      const oostHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: dummyHand,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.trace.matchedRuleId).toBe('DEF_LEAD_TO_WEAKNESS');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('speelt als tegenspeler links van dummy (West -> door Noord heen) door dummy’s kwetsbare H-x heen (DEF_LEAD_THROUGH_STRENGTH)', async () => {
      // Zuid is leider, Noord is dummy. West is aan slag (Noord/dummy zit links van West in 2e hand).
      // Dummy heeft ♥H-3 (kwetsbare honneur) en ♣A-H-V (dichte kleur).
      const dummyHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Heer),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Vrouw),
      ];

      const westHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Twee),
        kaart(Kleur.Klaveren, Rang.Acht),
        kaart(Kleur.Klaveren, Rang.Vijf),
        kaart(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: dummyHand,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.trace.matchedRuleId).toBe('DEF_LEAD_THROUGH_STRENGTH');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('3. Tellen bij kleurontwikkeling leider & Verdedigend Ophouden (DEF_DEFENSIVE_HOLD_UP)', () => {
    it('houdt het Aas op in ronde 1 wanneer dummy H-V-B-x-x zonder zij-entrees heeft en partner hoog-laag (2-kaart) telt, en neemt pas in ronde 2', async () => {
      // Zuid (leider) speelt in 3SA ♦3 voor naar dummy's ♦H-V-B-6-5 (dummy heeft geen enkele zij-entree: alleen lage schoppen/harten).
      // West (2e hand) heeft ♦8-2 (2-kaart) en telt standaard hoog-even met ♦8.
      // Oost (4e hand) heeft ♦A-7-4 en ziet na dummy's ♦H dat Zuid nog een ruiten heeft -> Oost duikt in ronde 1 (DEF_DEFENSIVE_HOLD_UP) en neemt pas in ronde 2!
      const dummyRonde1: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Ruiten, Rang.Vrouw),
        kaart(Kleur.Ruiten, Rang.Boer),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Vijf),
        kaart(Kleur.Schoppen, Rang.Vier),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      const cfg = normaliseerUitkomenEnSignaleren({
        tellenStijl: 'hoog-even',
      });

      // Stap A: West (2e hand) met ♦8-2 legt conform NBB Standaard Hoog zuinig ♦2 bij (DEF_SECOND_HAND_LOW, niet signaleren op voorspel van leider)
      const westRes = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [kaart(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: [
          kaart(Kleur.Ruiten, Rang.Acht),
          kaart(Kleur.Ruiten, Rang.Twee),
        ],
        dummy: dummyRonde1,
      });
      expect(westRes.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Twee));
      expect(westRes.trace.matchedRuleId).toBe('DEF_SECOND_HAND_LOW');

      // Stap B: Dummy speelt ♦H, Oost (4e hand) met ♦A-7-4 houdt het Aas op (DEF_DEFENSIVE_HOLD_UP)
      const oostHandRonde1: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Zeven),
        kaart(Kleur.Ruiten, Rang.Vier),
      ];

      const oostRonde1 = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [
          kaart(Kleur.Ruiten, Rang.Drie),
          kaart(Kleur.Ruiten, Rang.Acht),
          kaart(Kleur.Ruiten, Rang.Heer),
        ],
        legaleKaarten: oostHandRonde1,
        hand: oostHandRonde1,
        dummy: dummyRonde1,
        gespeeldeSlagen: [],
      });

      expect(oostRonde1.kaart).not.toEqual(kaart(Kleur.Ruiten, Rang.Aas));
      expect(oostRonde1.trace.matchedRuleId).toBe('DEF_DEFENSIVE_HOLD_UP');
      expect(verifyCardPlayTraceCatalogIntegrity(oostRonde1.trace)).toBe(true);

      // Stap C: Ronde 2 van ruiten: dummy/leider speelt opnieuw ♦, nu neemt Oost wél met ♦A zodat dummy dood blijft
      const dummyRonde2 = dummyRonde1.filter(
        (k) => !(k.kleur === Kleur.Ruiten && k.rang === Rang.Heer)
      );
      const oostHandRonde2: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Aas),
        kaart(Kleur.Ruiten, Rang.Vier),
      ];

      const oostRonde2 = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [
          kaart(Kleur.Ruiten, Rang.Negen),
          kaart(Kleur.Ruiten, Rang.Twee),
          kaart(Kleur.Ruiten, Rang.Vrouw),
        ],
        legaleKaarten: oostHandRonde2,
        hand: oostHandRonde2,
        dummy: dummyRonde2,
        gespeeldeSlagen: [
          {
            winnaar: 'north',
            winnendeKaart: kaart(Kleur.Ruiten, Rang.Heer),
            voorgespeeldeKleur: Kleur.Ruiten,
            kaarten: [
              { speler: 'south', kaart: kaart(Kleur.Ruiten, Rang.Drie) },
              { speler: 'west', kaart: kaart(Kleur.Ruiten, Rang.Acht) },
              { speler: 'north', kaart: kaart(Kleur.Ruiten, Rang.Heer) },
              { speler: 'east', kaart: kaart(Kleur.Ruiten, Rang.Zeven) },
            ],
          },
        ],
      });

      expect(oostRonde2.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Aas));
    });
  });

  describe('4. Modulaire Conventie: Smith-Echo tegen SA (SIG_SMITH_ECHO)', () => {
    it('geeft in slag 2 een positieve Smith-echo (hoge ♦8) op leider’s werkkleur wanneer verdediger ♠H-x heeft in partners uitkomstkleur, waarna partner ♠ doorspeelt', async () => {
      // Slag 1: West kwam uit met ♠4, Noord ♠3, Oost ♠10, Zuid (leider) won met ♠A.
      // Slag 2: Zuid speelt ♦B voor. Oost heeft nog ♠H-2 (wil dat West ♠ doorspeelt!) en in ♦ heeft Oost ♦8-3.
      const cfg = normaliseerUitkomenEnSignaleren({
        smithEcho: true,
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
      });

      const slag1 = {
        winnaar: 'south' as const,
        winnendeKaart: kaart(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west' as const,
        kaarten: [
          { speler: 'west' as const, kaart: kaart(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north' as const, kaart: kaart(Kleur.Schoppen, Rang.Drie) },
          { speler: 'east' as const, kaart: kaart(Kleur.Schoppen, Rang.Tien) },
          { speler: 'south' as const, kaart: kaart(Kleur.Schoppen, Rang.Aas) },
        ],
      };

      const oostVolledigeHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Twee),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Klaveren, Rang.Zes),
      ];

      // Oost zit in 4e hand in slag 2 (Zuid ♦B, West ♦4, Noord ♦V, Oost heeft ♦8-3)
      const oostSlag2 = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [
          kaart(Kleur.Ruiten, Rang.Boer),
          kaart(Kleur.Ruiten, Rang.Vier),
          kaart(Kleur.Ruiten, Rang.Vrouw),
        ],
        legaleKaarten: [
          kaart(Kleur.Ruiten, Rang.Acht),
          kaart(Kleur.Ruiten, Rang.Drie),
        ],
        hand: oostVolledigeHand,
        gespeeldeSlagen: [slag1],
      });

      // Oost geeft een positieve Smith-echo met de hoge ♦8!
      expect(oostSlag2.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Acht));
      expect(oostSlag2.trace.matchedRuleId).toBe('SIG_SMITH_ECHO');
      expect(oostSlag2.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(verifyCardPlayTraceCatalogIntegrity(oostSlag2.trace)).toBe(true);

      // Slag 3: West komt aan slag (won bijv. een latere ruiten met ♦A) en leest Oost's Smith-echo (♦8 in slag 2) uit -> speelt ♠ door!
      const slag2 = {
        winnaar: 'west' as const,
        winnendeKaart: kaart(Kleur.Ruiten, Rang.Aas),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'south' as const,
        kaarten: [
          { speler: 'south' as const, kaart: kaart(Kleur.Ruiten, Rang.Boer) },
          { speler: 'west' as const, kaart: kaart(Kleur.Ruiten, Rang.Aas) },
          { speler: 'north' as const, kaart: kaart(Kleur.Ruiten, Rang.Vrouw) },
          { speler: 'east' as const, kaart: kaart(Kleur.Ruiten, Rang.Acht) },
        ],
      };

      const westHandSlag3: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Negen),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Harten, Rang.Boer),
        kaart(Kleur.Harten, Rang.Tien),
        kaart(Kleur.Harten, Rang.Negen),
      ];

      const westSlag3 = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 3,
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [],
        legaleKaarten: westHandSlag3,
        hand: westHandSlag3,
        gespeeldeSlagen: [slag1, slag2],
      });

      expect(westSlag3.kaart.kleur).toBe(Kleur.Schoppen);
      expect(westSlag3.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
    });
  });

  describe('5. Fix 2e hand: niet signaleren op voorspel van dummy/leider & bescherming middenkaarten (Opdracht 200)', () => {
    it('speelt in 2e hand rustig ♦2 bij uit ♦9 6 3 2 op voorspel van dummy (♦4) naar leider (♦A) en verspilt geen ♦9 als lengtesignaal', async () => {
      // SA-contract: Noord (dummy) speelt ♦4 voor.
      // Oost zit in 2e hand met ♦9-6-3-2.
      // Zuid (leider in 4e hand) heeft ♦A.
      // Oost mag conform NBB Standaard Hoog GEEN hoog-laag lengtesignaal geven op voorspel van dummy/leider,
      // maar legt zuinig ♦2 bij (DEF_SECOND_HAND_LOW) om kaartkracht en informatie te beschermen.
      const cfg = normaliseerUitkomenEnSignaleren({
        tellenStijl: 'hoog-even',
      });

      const oostHand: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Negen),
        kaart(Kleur.Ruiten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Drie),
        kaart(Kleur.Ruiten, Rang.Twee),
      ];

      const dummyHand: Kaart[] = [
        kaart(Kleur.Ruiten, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [kaart(Kleur.Ruiten, Rang.Vier)],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: dummyHand,
      });

      expect(res.kaart).toEqual(kaart(Kleur.Ruiten, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEF_SECOND_HAND_LOW');
      expect(res.trace.signalMeaning).toBe('NONE');
      expect(res.trace.trainerExplanation).toContain('geen kaartkracht of informatie');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('beschermt middenkaarten (♥9 uit ♥9 6 3 2) bij een legitiem telsignaal in 3e hand en kiest veilige lagere spotkaart ♥6', async () => {
      // West (partner) kwam uit met ♥5; dummy (Noord) speelt onverslaanbare ♥Aas;
      // Oost (3e hand) heeft 4-kaart ♥9-6-3-2 en kan niet winnen -> telt even aantal.
      // Conform eis 2 sluit Oost Rang >= 9 (de ♥9) uit en kiest veilige lagere spotkaart ♥6 (nooit de ♥9!).
      const cfg = normaliseerUitkomenEnSignaleren({
        tellenStijl: 'hoog-even',
      });

      const oostHand: Kaart[] = [
        kaart(Kleur.Harten, Rang.Negen),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Harten, Rang.Drie),
        kaart(Kleur.Harten, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
        huidigeSlag: [
          kaart(Kleur.Harten, Rang.Vijf),
          kaart(Kleur.Harten, Rang.Aas),
        ],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: [kaart(Kleur.Harten, Rang.Aas)],
      });

      expect(res.kaart).toEqual(kaart(Kleur.Harten, Rang.Zes));
      expect(res.trace.matchedRuleId).toBe('SIG_STD_COUNT_EVEN');
      expect(res.trace.signalMeaning).toBe('COUNT_EVEN');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });
});

