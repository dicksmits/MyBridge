import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { type Deal, Kaart, Kleur, Rang } from '../src/types/cards';
import type { Speler } from '../src/types/bidding';

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const RANG_CHAR: Record<string, Rang> = {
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

function parsePbnDeal(pbn: string): Deal {
  const [startChar, handsStr] = pbn.split(':');
  const order: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = { N: 0, E: 1, S: 2, W: 3 }[startChar as 'N' | 'E' | 'S' | 'W'] ?? 0;
  const suits = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const deal: Deal = { north: [], east: [], south: [], west: [] };
  const parts = handsStr.trim().split(/\s+/);
  for (let i = 0; i < 4; i++) {
    const speler = order[(startIdx + i) % 4];
    const suitParts = parts[i].split('.');
    const hand: Kaart[] = [];
    for (let s = 0; s < 4; s++) {
      for (const ch of suitParts[s] ?? '') {
        const rang = RANG_CHAR[ch];
        if (rang) hand.push({ kleur: suits[s], rang });
      }
    }
    deal[speler] = hand;
  }
  return deal;
}

function maakSlag(
  uitkomer: Speler,
  k0: Kaart,
  k1: Kaart,
  k2: Kaart,
  k3: Kaart,
  winnaar: Speler = uitkomer
): GespeeldeSlagInfo {
  const volgorde: Record<Speler, [Speler, Speler, Speler, Speler]> = {
    north: ['north', 'east', 'south', 'west'],
    east: ['east', 'south', 'west', 'north'],
    south: ['south', 'west', 'north', 'east'],
    west: ['west', 'north', 'east', 'south'],
  };
  const [p0, p1, p2, p3] = volgorde[uitkomer];
  const kaarten = [
    { speler: p0, kaart: k0 },
    { speler: p1, kaart: k1 },
    { speler: p2, kaart: k2 },
    { speler: p3, kaart: k3 },
  ];
  const winEntry = kaarten.find((x) => x.speler === winnaar) ?? kaarten[0];
  return {
    uitkomer,
    voorgespeeldeKleur: k0.kleur,
    kaarten,
    winnaar,
    winnendeKaart: winEntry.kaart,
  };
}

function restHand(
  deal: Deal,
  speler: Speler,
  slagen: GespeeldeSlagInfo[],
  extraGespeeld: Kaart[] = []
): Kaart[] {
  const played = new Set<string>(extraGespeeld.map((k) => `${k.kleur}:${k.rang}`));
  for (const s of slagen) {
    for (const item of s.kaarten ?? []) {
      if (item.speler === speler) played.add(`${item.kaart.kleur}:${item.kaart.rang}`);
    }
  }
  return deal[speler].filter((k) => !played.has(`${k.kleur}:${k.rang}`));
}

describe('Sessie 349 — Gericht onderzoek & verbetering tegenspel', () => {
  describe('A. Meestertroef incasseren & niet onder meestertroef uitkomen', () => {
    it('1. db2 #6 Slag 8 (6♠ O): Noord incasseert direct de down-slag meestertroef ♠B i.p.v. ♣9 in leiders klaverenkleur', async () => {
      const deal = parsePbnDeal(
        'N:J982.KT9.8432.92 KQT7.85.A.KQJT75 4.7643.QJT95.643 A653.AQJ2.K76.A8'
      );
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Aas), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Harten, Rang.Drie), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Ruiten, Rang.Vijf), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Heer), 'north'),
      ];
      const handN = restHand(deal, 'north', slagen);
      const dummyW = restHand(deal, 'west', slagen);

      const ctx: SpeelContext = {
        legaleKaarten: handN,
        hand: handN,
        huidigeSlag: [],
        troef: Kleur.Schoppen,
        contract: '6♠',
        positie: 'north',
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: dummyW,
        gespeeldeSlagen: slagen,
        trickNumber: 8,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Boer));
    });

    it('2. s321 #29 Slag 9 (5♥ N): West incasseert direct de down-slag meestertroef ♥B i.p.v. doubleton ♠V', async () => {
      const handW = [
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
      ];
      const dummyS = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Vijf),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('east', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Aas), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Aas), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Acht), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Boer), c(Kleur.Harten, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Tien), 'west'),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handW,
        hand: handW,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '5♥',
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        dummy: dummyS,
        gespeeldeSlagen: slagen,
        trickNumber: 9,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Harten, Rang.Boer));
    });

    it('3. db3 #18 Slag 10 (1♥ O): Zuid speelt de meestertroef ♥H uit ♥H-10 i.p.v. onder de ♥H uit te komen met ♥10', async () => {
      const deal = parsePbnDeal(
        'N:KJ9743.5.742.965 .QJ983.J.AKQJ742 AT5.AKT642.AKQ8. Q862.7.T9653.T83'
      );
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Boer), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Harten, Rang.Drie), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Heer), c(Kleur.Harten, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Harten, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Klaveren, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Harten, Rang.Negen), c(Kleur.Ruiten, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Harten, Rang.Zes), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Negen), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Boer), 'south'),
      ];
      const handS = restHand(deal, 'south', slagen);
      const dummyW = restHand(deal, 'west', slagen);

      const ctx: SpeelContext = {
        legaleKaarten: handS,
        hand: handS,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '1♥',
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: dummyW,
        gespeeldeSlagen: slagen,
        trickNumber: 10,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Harten, Rang.Heer));
    });
  });

  describe('B. Niet voorspelen in bekende leidersrenonce of lopende dummykleur & aan-signaal deblokkeren', () => {
    it('4. db3 #18 Slag 6 (1♥ O): Zuid speelt NIET ♠10 in Oosts bekende ♠-renonce (na T4 aftroever)', async () => {
      const deal = parsePbnDeal(
        'N:KJ9743.5.742.965 .QJ983.J.AKQJ742 AT5.AKT642.AKQ8. Q862.7.T9653.T83'
      );
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Boer), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Harten, Rang.Drie), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Heer), c(Kleur.Harten, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Harten, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Zes), 'south'),
      ];
      const handS = restHand(deal, 'south', slagen);
      const dummyW = restHand(deal, 'west', slagen);

      const ctx: SpeelContext = {
        legaleKaarten: handS,
        hand: handS,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '1♥',
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: dummyW,
        gespeeldeSlagen: slagen,
        trickNumber: 6,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Schoppen);
    });

    it('5. s325 #8 Slag 9 (3♥ O): Noord speelt NIET ♦4 in dummy’s vaste ♦AHV109 maar kiest veilige ♠2', async () => {
      const handN = [
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyW = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Negen),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Boer), c(Kleur.Harten, Rang.Vrouw), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Boer), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Tien), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Vijf), c(Kleur.Schoppen, Rang.Tien), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Heer), 'north'),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handN,
        hand: handN,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '3♥',
        positie: 'north',
        leiderPositie: 'east',
        dummyPositie: 'west',
        dummy: dummyW,
        gespeeldeSlagen: slagen,
        trickNumber: 9,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    });

    it('6. db2 #23 Slag 7 (3♥X W): Zuid speelt na partners ♦8 aan-signaal de ♦V (of ♣7 aftroever) i.p.v. onder ♦V-10-5 met ♦5 uit te komen', async () => {
      const deal = parsePbnDeal(
        'N:KQT4.A73.A862.K6 875.95.J74.QJ943 AJ962.4.KQT5.A87 3.KQJT862.93.T52'
      );
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('north', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Harten, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Vier), 'south'),
      ];
      const handS = restHand(deal, 'south', slagen);
      const dummyE = restHand(deal, 'east', slagen);

      const ctx: SpeelContext = {
        legaleKaarten: handS,
        hand: handS,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '3♥X',
        positie: 'south',
        leiderPositie: 'west',
        dummyPositie: 'east',
        dummy: dummyE,
        gespeeldeSlagen: slagen,
        trickNumber: 7,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect([
        `${Kleur.Ruiten}:${Rang.Vrouw}`,
        `${Kleur.Klaveren}:${Rang.Zeven}`,
      ]).toContain(`${res.kaart.kleur}:${res.kaart.rang}`);
    });

    it('6b. db2 #23 Slag 8 (3♥X W): Zuid geeft partner na bewezen dubbelton ♣H-♣6 (met ♣V zichtbaar in dummy) de ♣7-aftroever i.p.v. ♦10', async () => {
      const deal = parsePbnDeal(
        'N:KQT4.A73.A862.K6 875.95.J74.QJ943 AJ962.4.KQT5.A87 3.KQJT862.93.T52'
      );
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('north', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Harten, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Zeven), 'south'),
      ];
      const handS = restHand(deal, 'south', slagen);
      const dummyE = restHand(deal, 'east', slagen);

      const ctx: SpeelContext = {
        legaleKaarten: handS,
        hand: handS,
        huidigeSlag: [],
        troef: Kleur.Harten,
        contract: '3♥X',
        positie: 'south',
        leiderPositie: 'west',
        dummyPositie: 'east',
        dummy: dummyE,
        gespeeldeSlagen: slagen,
        trickNumber: 8,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Zeven));
    });
  });

  describe('C. 3e hand tegen zichtbare dummy (zuinig winnen & gelijke honneurs via dummy)', () => {
    it('7. s322 #25 Slag 8 (4♥ W): Noord (3e hand vóór dummy Oost ♣B) wint zuinig met ♣V uit ♣AV43 i.p.v. ♣A', async () => {
      const handN = [
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyE = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Boer),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handN,
        hand: [
          c(Kleur.Schoppen, Rang.Aas),
          c(Kleur.Schoppen, Rang.Negen),
          ...handN,
        ],
        huidigeSlag: [c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Tien)],
        troef: Kleur.Harten,
        contract: '4♥',
        positie: 'north',
        leiderPositie: 'west',
        dummyPositie: 'east',
        dummy: dummyE,
        gespeeldeSlagen: [],
        trickNumber: 8,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Vrouw));
    });

    it('8. s322 #17 Slag 7 (4♠ Z): Oost (3e hand achter dummy Noord ♣V-8 -> ♣8) legt ♣10/♣B uit ♣HB102 om dummy’s ♣V te vangen', async () => {
      const handE = [
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyN = [
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vrouw),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handE,
        hand: [
          c(Kleur.Schoppen, Rang.Tien),
          c(Kleur.Ruiten, Rang.Zeven),
          c(Kleur.Ruiten, Rang.Vijf),
          ...handE,
        ],
        huidigeSlag: [c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Acht)],
        troef: Kleur.Schoppen,
        contract: '4♠',
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        dummy: dummyN,
        gespeeldeSlagen: [],
        trickNumber: 7,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect([Rang.Boer, Rang.Tien]).toContain(res.kaart.rang);
    });
  });

  describe('D. 2e hand meesterkaart pakken in laat troefeindspel & verdedigend hoog introeven', () => {
    it('9. s322 #15 Slag 9 (4♥ N): West pakt in 2e hand direct ♠A uit ♠AVB als dummy zijn laatste ♠6 voorspeelt in troefcontract', async () => {
      const handW = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Boer),
      ];
      const dummyS = [
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Twee),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handW,
        hand: [
          ...handW,
          c(Kleur.Harten, Rang.Vrouw),
          c(Kleur.Ruiten, Rang.Negen),
        ],
        huidigeSlag: [c(Kleur.Schoppen, Rang.Zes)],
        troef: Kleur.Harten,
        contract: '4♥',
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        dummy: dummyS,
        gespeeldeSlagen: [],
        trickNumber: 9,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Aas));
    });

    it('10. s325 #32 Slag 8 (4♥ N): Oost (2e hand renonce vóór renonce-dummy Zuid ♥H-6) troeft in met ♥8 om dummy’s ♥H te forceren', async () => {
      const handE = [
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyS = [
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handE,
        hand: handE,
        huidigeSlag: [c(Kleur.Schoppen, Rang.Vijf)],
        troef: Kleur.Harten,
        contract: '4♥',
        positie: 'east',
        leiderPositie: 'north',
        dummyPositie: 'south',
        dummy: dummyS,
        gespeeldeSlagen: [],
        trickNumber: 8,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect([Rang.Acht, Rang.Negen]).toContain(res.kaart.rang);
    });

    it('11. s322 #25 Slag 10 (4♥ W): Noord pakt in 2e hand laat in het spel direct ♠A uit ♠A-9 vóór dummy’s korte ♠H-10', async () => {
      const handN = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Negen),
      ];
      const dummyE = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        legaleKaarten: handN,
        hand: [
          ...handN,
          c(Kleur.Klaveren, Rang.Vrouw),
          c(Kleur.Klaveren, Rang.Vier),
        ],
        huidigeSlag: [c(Kleur.Schoppen, Rang.Zes)],
        troef: Kleur.Harten,
        contract: '4♥',
        positie: 'north',
        leiderPositie: 'west',
        dummyPositie: 'east',
        dummy: dummyE,
        gespeeldeSlagen: [],
        trickNumber: 10,
      };
      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Aas));
    });
  });
});
