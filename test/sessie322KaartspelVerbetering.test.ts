import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang, type Deal } from '../src/types/cards';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 322 — Structurele verbeteringen in het kaartspel (afspel & tegenspel)', () => {
  describe('1. Dummy-hand synchronisatie & Plan van Aanpak voor dummy', () => {
    it('filtert reeds gespeelde kaarten van de leider uit context.deal bij dummy-evaluatie (geen spookkaarten of valse deblokkade)', async () => {
      // Zuid had ♠A-H-V-5-4-3 (6 schoppen!), maar ♠A, ♠H, ♠V zijn al gespeeld en Zuid heeft alleen ♠5-4-3 over (3 kaarten, GEEN topwinnaar!), terwijl Noord ♣A (winnaar!) en ♠V-2 (2 kaarten) heeft!
      // Zonder filtering ziet Noord ♠A-H-V-5-4-3 bij Zuid (6 kaarten met A-H-V!) en speelt ♠V (DEC_UNBLOCK_ENTRIES) i.p.v. ♣A te incasseren!
      const dealUnblock: Deal = {
        north: [
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Schoppen, Rang.Twee),
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Ruiten, Rang.Vijf),
        ],
        east: [
          k(Kleur.Schoppen, Rang.Tien),
          k(Kleur.Schoppen, Rang.Negen),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Ruiten, Rang.Heer),
        ],
        south: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Boer),
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Klaveren, Rang.Twee),
          k(Kleur.Ruiten, Rang.Zes),
        ],
        west: [
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Zes),
          k(Kleur.Klaveren, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vrouw),
        ],
      };

      const slagenUnblock: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Negen) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Boer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          ],
        },
      ];

      const dummyActueel = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Aas),
      ];

      const ctx: SpeelContext = {
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: dummyActueel,
        hand: dummyActueel,
        dummy: dummyActueel,
        deal: dealUnblock,
        gespeeldeSlagen: slagenUnblock,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      // ♠A, ♠H, ♠V zijn al uit -> ♠B is hoogste overgebleven schoppen OF ♣A, maar zeker NIET DEC_UNBLOCK_ENTRIES
      // omdat Zuid helemaal geen 4+ schoppen (en geen A/H/V) meer over heeft!
      expect(res.trace.matchedRuleId).not.toBe('DEC_UNBLOCK_ENTRIES');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('laat dummy via RobotSpeler een Plan van Aanpak opbouwen en troef trekken wanneer vijandelijke troeven uitstaan', async () => {
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const deal: Deal = {
        north: dummyHand,
        east: [
          k(Kleur.Schoppen, Rang.Tien),
          k(Kleur.Schoppen, Rang.Negen),
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Aas),
        ],
        south: leiderHand,
        west: [
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Harten, Rang.Vrouw),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Klaveren, Rang.Heer),
        ],
      };

      const dummyRobot = new RobotSpeler('bot-noord', 'Robot Noord', 'north', {
        hand: dummyHand,
        troef: Kleur.Schoppen,
      });

      const gekozen = await dummyRobot.kiesSpeelKaart([], dummyHand, {
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        dummy: dummyHand,
        deal,
        gespeeldeSlagen: [],
      });

      expect(dummyRobot.getPlanVanAanpak()).toBeDefined();
      expect(gekozen.kleur).toBe(Kleur.Schoppen);
    });
  });

  describe('2. Renonce in 2e hand: introeven i.p.v. meesterkaart afwerpen', () => {
    it('troeft als leider in 2e hand een verloren nevenkleur in wanneer overkant geen zekere winnaar heeft (en gooit geen master ♠V weg)', async () => {
      // Gebaseerd op AF25 #35 slag 10:
      // Contract 4♥ door West. Zuid (1e hand) speelt ♦B voor.
      // West (2e hand, renonce in ♦) heeft nog ♠V (vrije master!) en ♥H-9-6 (troeven).
      // Oost (dummy, 4e hand) heeft ♦10-8 en ♣5-4 (kan ♦B dus NIET verslaan!).
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
          ],
        },
      ];

      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 10,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Boer)],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Zes));
      expect(res.trace.matchedRuleId).toBe('DEF_RUFF_OR_OVERRUFF');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('3. Leider/Dummy 2e- en 3e-hand honneurbescherming & snit', () => {
    it('duikt in 2e hand als leider in 3SA met ♠H-7 op ♠B nadat ♠A in slag 1 gevallen is (dekt niet met DEF_COVER_HONOR_WITH_HONOR)', async () => {
      // Gebaseerd op GM40 #39 slag 2:
      // Slag 1: ♠10 - ♠4 - ♠A - ♠6.
      // Slag 2: Noord speelt ♠B voor. Oost (leider, 2e hand) heeft ♠H-7 -> moet duiken met ♠7 om stop in ♠ te houden!
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Tien) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
        ],
      };

      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Boer)],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Zeven),
        ],
        hand: oostHand,
        dummy: westDummy,
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Zeven));
      expect(res.trace.matchedRuleId).not.toBe('DEF_COVER_HONOR_WITH_HONOR');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('overtroeft partners snit-Vrouw (♠V uit ♠V-4) als dummy in 3e hand NIET met ♠A uit ♠A-B-10-9-7-5 wanneer ♠H nog uitstaat', async () => {
      // Gebaseerd op AF25 #28 slag 2:
      // Zuid (1e hand) speelt ♠V voor voor de troefsnit op ♠H.
      // West (2e hand) speelt ♠2 bij.
      // Noord (dummy, 3e hand) heeft ♠A-B-10-9-7-5 -> mag ♠V NIET met ♠A overnemen, maar moet klein bijspelen (♠5)!
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 2,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        legaleKaarten: noordDummy,
        hand: noordDummy,
        dummy: noordDummy,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Vijf));
      expect(res.trace.matchedRuleId).toBe('DEF_THIRD_HAND_ECONOMICAL');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('4. SA-Speelplan, Deblokkeren & Veilig Incasseren', () => {
    it('deblokkeert ♥H-8-5 tegenover ♥A-B-9-7 (missing ♥V) NIET met ♥H (verliest slag aan ♥V), maar snijdt of ontwikkelt de echte werkkleur', async () => {
      // Gebaseerd op GM40 #5 slag 2:
      // West (leider) heeft ♥H-8-5 en ♣V-B-10-5; Oost (dummy) heeft ♥A-B-9-7 en ♣A-H-9-4.
      const westHand: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vier),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
      });

      expect(res.kaart).not.toEqual(k(Kleur.Harten, Rang.Heer));
      expect(res.kaart.kleur).not.toBe(Kleur.Schoppen);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('ontwikkelt in SA de werkkleur met A+H verdeeld (♣H-B-10-8-4 vs ♣A-2) i.p.v. een losse stopper-Aas (♥A) in de kleur van de tegenstander te incasseren', async () => {
      // Gebaseerd op GM40 #14 slag 2:
      // Slag 1: Zuid kwam uit met ♥B, West won met ♥V (of ♥A-3 over, 2e ronde):
      // West heeft ♥A-3 en ♣H-B-10-8-4 en ♦H-4; dummy Oost heeft ♥6-2 en ♣A-2 en ♦A-7-3.
      const slag1: GespeeldeSlagInfo = {
        winnaar: 'west',
        winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
        voorgespeeldeKleur: Kleur.Harten,
        uitkomer: 'south',
        kaarten: [
          { speler: 'south', kaart: k(Kleur.Harten, Rang.Boer) },
          { speler: 'west', kaart: k(Kleur.Harten, Rang.Vrouw) },
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
        ],
      };

      const westHand: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart.kleur).toBe(Kleur.Klaveren);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('speelt in DEC_SA_PLAN klein (♠2) vanuit ♠A-10-2 richting ♠V-9-8-5-3 i.p.v. het Aas in de lucht te slaan', async () => {
      // Gebaseerd op AF25 #36 slag 2:
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(res.trace.matchedRuleId).toBe('DEC_SA_PLAN');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('incasseert in een troefcontract geen niet-Aas nevenkleur-winnaar (♠10) terwijl dummy/overkant renonce is en vijandelijke troeven nog niet zijn getrokken', async () => {
      // Gebaseerd op AF25 #27 slag 7:
      // Zuid (dummy) heeft ♠10 (na ♠A-H), ♦9, ♥8-7 (troef); Noord (leider) is al renonce in ♠ en heeft ♥A-H-B.
      // Tegenpartij heeft nog 1 troef (♥5) over -> Zuid mag ♠10 niet incasseren, want tegenstander troeft in!
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
      ];

      const zuidDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Negen),
      ];
      const noordLeider: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vier),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 7,
        huidigeSlag: [],
        legaleKaarten: zuidDummy,
        hand: zuidDummy,
        dummy: noordLeider,
        gespeeldeSlagen,
      });

      expect(res.kaart).not.toEqual(k(Kleur.Schoppen, Rang.Tien));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('5. Tegenspel voorspelen (DEF_LEAD_THROUGH_STRENGTH / DEF_LEAD_TO_WEAKNESS)', () => {
    it('speelt bij DEF_LEAD_THROUGH_STRENGTH nooit een ongedekte losse honneur (♦V uit ♦V-7-3) door dummy heen, maar speelt klein (♦3)', async () => {
      // West (1e hand, links van dummy Noord) speelt door dummy's ♦H-8 heen.
      // West heeft ♦V-7-3 (geen ♦B of ♦10!) -> mag ♦V niet verspelen, maar speelt ♦3.
      const dummyHand: Kaart[] = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ];
      const westHand: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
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

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Drie));
      expect(res.trace.matchedRuleId).toBe('DEF_LEAD_THROUGH_STRENGTH');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('6. Leider/Dummy 2e- en 3e-hand snit & veilige Aas-volgorde (Board 11 / 10 / gm40 #35 patronen)', () => {
    it('speelt in 2e hand met A-V-x-x (zonder H) tegenover singleton 5 de Vrouw op laag voorspel van de uitkomer', async () => {
      const southHand: Kaart[] = [
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
      ];
      const northDummy: Kaart[] = [
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '6♥',
        troef: Kleur.Harten,
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Drie)],
        huidigeSlagSpelers: [{ speler: 'east', kaart: k(Kleur.Klaveren, Rang.Drie) }],
        legaleKaarten: southHand.filter((c) => c.kleur === Kleur.Klaveren),
        hand: southHand,
        dummy: northDummy,
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('neemt in 3e hand met ♥H-10-7 (zonder Aas, nadat ♥A al gespeeld is) partners ♥B wel over met ♥H', async () => {
      const northDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Boer),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          winnaar: 'north',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Zes) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 10,
        huidigeSlag: [k(Kleur.Harten, Rang.Boer), k(Kleur.Harten, Rang.Drie)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Harten, Rang.Boer) },
          { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
        ],
        legaleKaarten: northDummy.filter((c) => c.kleur === Kleur.Harten),
        hand: northDummy,
        dummy: northDummy,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('incasseert in een troefcontract met nog een vijandelijke troef eerst het Aas in een ongespeelde kleur (♣A) vóór een kleur waarin de overkant renonce is en al 2 ronden zijn gespeeld (♦A)', async () => {
      const southDummy: Kaart[] = [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
      ];
      const northLeider: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'west',
          voorgespeeldeKleur: Kleur.Ruiten,
          winnendeKaart: k(Kleur.Ruiten, Rang.Negen),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'south',
          voorgespeeldeKleur: Kleur.Ruiten,
          winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Heer) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 6,
        huidigeSlag: [],
        legaleKaarten: southDummy,
        hand: southDummy,
        dummy: northLeider,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });
});
