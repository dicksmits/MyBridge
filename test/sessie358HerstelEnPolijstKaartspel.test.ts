import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart, type Deal, type Speler } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { DEFAULT_BIDDING_SYSTEM_ID, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const maakDealVanPbn = (pbn: string): Deal => {
  const rankMap: Record<string, Rang> = {
    A: Rang.Aas,
    K: Rang.Heer,
    Q: Rang.Vrouw,
    J: Rang.Boer,
    T: Rang.Tien,
    '9': Rang.Negen,
    '8': Rang.Acht,
    '7': Rang.Zeven,
    '6': Rang.Zes,
    '5': Rang.Vijf,
    '4': Rang.Vier,
    '3': Rang.Drie,
    '2': Rang.Twee,
  };
  const suits: Kleur[] = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const seats: Speler[] = ['north', 'east', 'south', 'west'];
  const hands = pbn.replace(/^N:/, '').trim().split(/\s+/);
  const deal: Deal = { north: [], east: [], south: [], west: [] };
  hands.forEach((hStr, idx) => {
    const parts = hStr.split('.');
    parts.forEach((p, sIdx) => {
      for (const ch of p) {
        deal[seats[idx]].push(k(suits[sIdx], rankMap[ch]));
      }
    });
  });
  return deal;
};

async function speelVolledige4BotsDeal(
  pbn: string,
  dealer: Speler
): Promise<{
  contractLevel?: number;
  contractSuit?: string;
  declarer?: Speler;
  declarerTricks: number;
  slagen: readonly { kaarten?: readonly { speler: Speler; kaart: Kaart }[] }[];
}> {
  const deal = maakDealVanPbn(pbn);
  const sys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === DEFAULT_BIDDING_SYSTEM_ID)!;
  const leads = bepaalStandaardUitkomenEnSignaleren(sys);
  const uitkomsten = bepaalStandaardUitkomsten(sys);

  const mk = (sp: Speler) =>
    new RobotSpeler(`s358-${sp}`, sp, sp, {
      hand: [...deal[sp]],
      thinkingDelayMs: 0,
      uitkomenEnSignaleren: leads,
      uitkomsten,
      slaBiedTraceOver: true,
      slaDdsTraceVerrijkingOver: true,
    });

  const tafel = new GameTable({
    spelers: {
      north: mk('north'),
      east: mk('east'),
      south: mk('south'),
      west: mk('west'),
    },
    dealer,
    vulnerability: 'None',
    deal,
    systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
    systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
  });

  const res = await tafel.speelVolledigSpel();
  const declarer = res.contract?.declarer;
  const declarerIsNs = declarer === 'north' || declarer === 'south';
  const declarerTricks = res.slagen.filter(
    (s) => (s.winnaar === 'north' || s.winnaar === 'south') === declarerIsNs
  ).length;
  return {
    contractLevel: res.contract?.level,
    contractSuit: res.contract?.suit,
    declarer,
    declarerTricks,
    slagen: res.slagen,
  };
}

describe('Sessie 358 — Herstel & polijst: afspel- en tegenspeluitschieters', () => {
  describe('A. Afspel: 2e hand meesterkaart nemen tegenover 1-2 kleintjes (troefcontract)', () => {
    it('1. s321 #27 (4♥ N): Noord neemt in 2e hand direct met meester ♦H uit ♦H-B tegenover dummy ♦8-7 nadat ♦A al weg is', async () => {
      const noordHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const zuidDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Ruiten,
        winnaar: 'west',
        winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vier) },
        ],
      };

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Twee)],
        legaleKaarten: [k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Boer)],
        hand: noordHand,
        dummy: zuidDummy,
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('2. s325 #37 (3♠ N): Zuid (dummy) pakt in 2e hand direct met meester ♣A uit ♣A-3 tegenover Noord ♣6-5', async () => {
      const zuidDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const noordLeider: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Klaveren,
        winnaar: 'south',
        winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
        kaarten: [
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
          { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
          { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Twee) },
        ],
      };

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '3♠',
        troef: Kleur.Schoppen,
        trickNumber: 4,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Vier)],
        legaleKaarten: [k(Kleur.Klaveren, Rang.Aas), k(Kleur.Klaveren, Rang.Drie)],
        hand: zuidDummy,
        dummy: zuidDummy,
        deal: {
          north: noordLeider,
          east: [],
          south: zuidDummy,
          west: [],
        },
        gespeeldeSlagen: [slag1],
      });

      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('B. Afspel: A-V vork beschermen in DEC_CASH_WINNING_HONORS & troef/3e-hand snit + meestertroef', () => {
    it('3. s324 #4 (4♠ W): dummy Oost incasseert NIET ♥A uit ♥A-V-10-9-2 tegenover ♥B-4 wanneer ♥H nog uitstaat', async () => {
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vier),
      ];
      const westLeider: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          voorgespeeldeKleur: Kleur.Klaveren,
          winnaar: 'west',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Aas) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Schoppen,
          winnaar: 'west',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Schoppen,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Schoppen, Rang.Boer),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Schoppen,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Ruiten,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Zeven) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 6,
        huidigeSlag: [],
        legaleKaarten: oostDummy,
        hand: oostDummy,
        dummy: oostDummy,
        deal: {
          north: [],
          east: oostDummy,
          south: [],
          west: westLeider,
        },
        gespeeldeSlagen: slagen,
      });

      expect(res.kaart).not.toEqual(k(Kleur.Harten, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('4. s321 #28 (4♠ Z): Zuid speelt vanuit ♠V-4 richting dummy ♠A-B-10-9-7-5 de ♠V voor (niet ♠4)', async () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Klaveren,
        winnaar: 'south',
        winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Tien) },
          { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vier) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
        ],
      };

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
        },
        leiderHand: zuidHand,
        dummyHand: noordDummy,
        dummyPositie: 'north',
        gespeeldeSlagen: [slag1],
      });

      const res = await evalueerSpeelKaartMetTrace({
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
        gespeeldeSlagen: [slag1],
        planVanAanpak: plan,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('5. s325 #2 (1♠ N): Noord trekt de laatste meestertroef ♠H tegen 2 vijandelijke troeven en vrije ♥-kleur', async () => {
      const noordHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const zuidDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          voorgespeeldeKleur: Kleur.Ruiten,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Tien) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Negen) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Ruiten,
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Drie),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Schoppen,
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Negen) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Schoppen,
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Acht) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Ruiten,
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Vijf),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '1♠',
        troef: Kleur.Schoppen,
        trickNumber: 6,
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: zuidDummy,
        gespeeldeSlagen: slagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('6. s324 #8 (6♠ O): Oost in 3e hand met ♦H-B-9-4 snijdt met ♦B voor ♦V nadat ♦A al is gespeeld', async () => {
      const oostLeider: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
      ];
      const slagRuitenAas: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Ruiten,
        winnaar: 'west',
        winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
        kaarten: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Tien) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
        ],
      };

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '6♠',
        troef: Kleur.Schoppen,
        trickNumber: 7,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Zes), k(Kleur.Ruiten, Rang.Vijf)],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Ruiten, Rang.Negen),
        ],
        hand: oostLeider,
        dummy: westDummy,
        gespeeldeSlagen: [slagRuitenAas],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Boer));
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('7. s325 #14 (2♠ O): dummy West gooit troefentree ♠10 NIET weg onder ♠A wanneer West een lange ♣-kleur heeft', async () => {
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const oostLeider: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Vijf),
      ];
      const slag3: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Schoppen,
        winnaar: 'east',
        winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Boer) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vijf) },
        ],
      };

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '2♠',
        troef: Kleur.Schoppen,
        trickNumber: 4,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Harten, Rang.Zeven)],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Tien),
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Schoppen, Rang.Vier),
        ],
        hand: westDummy,
        dummy: westDummy,
        deal: {
          north: [],
          east: [k(Kleur.Schoppen, Rang.Aas), ...oostLeider],
          south: [],
          west: westDummy,
        },
        gespeeldeSlagen: [slag3],
      });

      expect(res.kaart).not.toEqual(k(Kleur.Schoppen, Rang.Tien));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('C. Tegenspel: geïsoleerd Aas, lopende dummykleur & 2e hand dekken met Aas', () => {
    it('8. Tegenspel: tegen 3SA incasseert Oost in slag 4 GEEN los ♦A in dummy ♦H-V-9-2, maar tegen 2♥ (troef) incasseert verdediger Aas wel', async () => {
      const oostHand: Kaart[] = [
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          voorgespeeldeKleur: Kleur.Klaveren,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Boer) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Harten,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Harten,
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Acht) },
          ],
        },
      ];

      const resSa = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: noordDummy,
        gespeeldeSlagen: slagen,
      });

      expect(resSa.kaart).not.toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(resSa.trace)).toBe(true);

      const resTroef = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '2♠',
        troef: Kleur.Schoppen,
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: noordDummy,
        gespeeldeSlagen: slagen,
      });

      expect(resTroef.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(resTroef.trace)).toBe(true);
    });

    it('9. s325 #8 (3♥ O): Zuid incasseert urgent ♠A uit ♠A-V-9-6-4 tegen dummy ♦A-H-V-10-9-8 + singleton ♠3', async () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Boer),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          voorgespeeldeKleur: Kleur.Klaveren,
          winnaar: 'west',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Harten,
          winnaar: 'south',
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
          ],
        },
        {
          voorgespeeldeKleur: Kleur.Klaveren,
          winnaar: 'south',
          winnendeKaart: k(Kleur.Klaveren, Rang.Vrouw),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vier) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: westDummy,
        gespeeldeSlagen: slagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('10. referentieset #2 (2♠ O): Noord in 2e hand dekt dummy ♠B-6 NIET met het blote Aas uit ♠A-8-4-3', async () => {
      const noordHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '2♠',
        troef: Kleur.Schoppen,
        trickNumber: 5,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Boer)],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Schoppen, Rang.Drie),
        ],
        hand: noordHand,
        dummy: westDummy,
      });

      expect(res.kaart).not.toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('D. 4-Bots integratiecontroles op volledige benchmarkdeals', () => {
    it('11. s321 #27 (4♥ N) haalt >= 10 slagen en s321 #28 (4♠ Z) speelt in slag 2 ♠V met 4 bots', async () => {
      const r27 = await speelVolledige4BotsDeal(
        'N:6.KJ983.KJ5.KQ97 J84.52.QT963.AT4 AKT95.AQ74.874.6 Q732.T6.A2.J8532',
        'south'
      );
      expect(r27.contractLevel).toBe(4);
      expect(r27.contractSuit).toBe('hearts');
      expect(r27.declarerTricks).toBeGreaterThanOrEqual(10);

      const r28 = await speelVolledige4BotsDeal(
        'N:AJT975.J62.K.874 8.AKQ9.87432.Q65 Q4.T53.AQJT.AKJ9 K632.874.965.T32',
        'north'
      );
      expect(r28.contractLevel).toBe(4);
      expect(r28.contractSuit).toBe('spades');
      expect(r28.declarerTricks).toBeGreaterThanOrEqual(9);
      const zuidSlag2 = r28.slagen[1]?.kaarten?.find((c) => c.speler === 'south')?.kaart;
      expect(zuidSlag2).toEqual(k(Kleur.Schoppen, Rang.Vrouw));
    });

    it('12. s325 #2 (1♠ N) trekt in slag 6 ♠H, s325 #15 (3♠ Z) <= 8 slagen, referentieset #2 (2♠ O) dekt geen ♠B met ♠A', async () => {
      const r2 = await speelVolledige4BotsDeal(
        'N:AK853.K8643.9.K9 J62.9.AKJ74.QJ85 Q9.AQT.8532.7643 T74.J752.QT6.AT2',
        'east'
      );
      expect(r2.contractSuit).toBe('spades');
      expect(r2.declarerTricks).toBeGreaterThanOrEqual(9);
      const noordSlag6 = r2.slagen[5]?.kaarten?.find((c) => c.speler === 'north')?.kaart;
      expect(noordSlag6).toEqual(k(Kleur.Schoppen, Rang.Heer));

      const r15 = await speelVolledige4BotsDeal(
        'N:K84.83.KQ92.KQJ3 6.KQ54.AJ65.A964 AQJT97.T6.8.T752 532.AJ972.T743.8',
        'south'
      );
      expect(r15.contractSuit).toBe('spades');
      expect(r15.declarerTricks).toBeLessThanOrEqual(8);

      const rRef2 = await speelVolledige4BotsDeal(
        'N:A843.QJ6.K.A6542 KQ9752.K74.8742. T.A93.QT93.KJ873 J6.T852.AJ65.QT9',
        'west'
      );
      expect(rRef2.contractLevel).toBe(2);
      expect(rRef2.contractSuit).toBe('spades');
      expect(rRef2.declarerTricks).toBeLessThanOrEqual(8);
      const slagMetWestBoer = rRef2.slagen.find((s) =>
        s.kaarten?.some(
          (c) => c.speler === 'west' && c.kaart.kleur === Kleur.Schoppen && c.kaart.rang === Rang.Boer
        )
      );
      const noordOpWestBoer = slagMetWestBoer?.kaarten?.find((c) => c.speler === 'north')?.kaart;
      expect(noordOpWestBoer).not.toEqual(k(Kleur.Schoppen, Rang.Aas));
    });
  });
});
