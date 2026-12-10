import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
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

function restHand(deal: Deal, speler: Speler, slagen: GespeeldeSlagInfo[], extraGespeeld: Kaart[] = []): Kaart[] {
  const played = new Set<string>(extraGespeeld.map((k) => `${k.kleur}:${k.rang}`));
  for (const s of slagen) {
    for (const item of s.kaarten ?? []) {
      if (item.speler === speler) played.add(`${item.kaart.kleur}:${item.kaart.rang}`);
    }
  }
  return deal[speler].filter((k) => !played.has(`${k.kleur}:${k.rang}`));
}

describe('Sessie 347 — Gericht onderzoek & verbetering af- en tegenspel', () => {
  describe('A. 3e hand leider/dummy: partner-winnaar niet dood-overnemen & geen snit bij 2e-hand-renonce', () => {
    it('1. db1 #12 Slag 4 (6SA Z): Noord overneemt Zuids winnende ♦B (met ♦V in Zuid en ♦A gespeeld) niet met ♦H', async () => {
      const deal = parsePbnDeal('N:KQ32.K65.KT85.32 76.J987.9643.QJ6 A54.A32.AQJ.AKT9 JT98.QT4.72.8754');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Zes), 'south'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen, [c(Kleur.Ruiten, Rang.Boer)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, isSansAtout: true, leider: 'south' },
        leiderHand: zuidRest,
        dummyHand: noordRest,
        dummyPositie: 'north',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Twee)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Twee)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: c(Kleur.Ruiten, Rang.Boer) },
          { speler: 'west', kaart: c(Kleur.Ruiten, Rang.Twee) },
        ],
        legaleKaarten: noordRest.filter((k) => k.kleur === Kleur.Ruiten),
        hand: noordRest,
        dummy: noordRest,
        deal,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'north',
        contract: '6SA',
        trickNumber: 4,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.kaart.rang).toBe(Rang.Acht);
      expect(res.trace.matchedRuleId).toBe('DEF_THIRD_HAND_ECONOMICAL');
    });

    it('2. db3 #6 Slag 4 (4♠ O): Oost overneemt Wests winnende ♠9 niet met ♠H (♠V reeds gevallen, ♠AHB10 in Oost)', async () => {
      const deal = parsePbnDeal('N:5.T8763.KQT3.KT8 AKJT8632.4.5.763 74.KQJ95.96.J942 Q9.A2.AJ8742.AQ5');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Vier), 'west'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen, [c(Kleur.Schoppen, Rang.Negen)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Schoppen, Rang.Negen), c(Kleur.Ruiten, Rang.Tien)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Negen), c(Kleur.Ruiten, Rang.Tien)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: c(Kleur.Schoppen, Rang.Negen) },
          { speler: 'north', kaart: c(Kleur.Ruiten, Rang.Tien) },
        ],
        legaleKaarten: oostRest.filter((k) => k.kleur === Kleur.Schoppen),
        hand: oostRest,
        dummy: westRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'east',
        contract: '4♠',
        trickNumber: 4,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Drie));
      expect(res.trace.matchedRuleId).toBe('DEF_THIRD_HAND_ECONOMICAL');
    });

    it('3. db1 #25 Slag 3 (6♠ N): Noord laat Zuids ♠9 niet lopen nadat West in 2e hand renonce (♣9) toonde', async () => {
      const deal = parsePbnDeal('N:AQT54.85.AQJ95.8 J832.QJ96.84.KT4 K976.A43.K76.A65 .KT72.T32.QJ9732');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('east', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Harten, Rang.Tien), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Twee), 'south'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen, [c(Kleur.Schoppen, Rang.Negen)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'north' },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Schoppen, Rang.Negen), c(Kleur.Klaveren, Rang.Negen)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Negen), c(Kleur.Klaveren, Rang.Negen)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: c(Kleur.Schoppen, Rang.Negen) },
          { speler: 'west', kaart: c(Kleur.Klaveren, Rang.Negen) },
        ],
        legaleKaarten: noordRest.filter((k) => k.kleur === Kleur.Schoppen),
        hand: noordRest,
        dummy: zuidRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'north',
        dummyPositie: 'south',
        positie: 'north',
        contract: '6♠',
        trickNumber: 3,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect([Rang.Vrouw, Rang.Aas]).toContain(res.kaart.rang);
    });

    it('4. db3 #32 Slag 5 (3SA O): West snijdt niet met ♦B naar Noord nadat Zuid in 2e hand renonce (♠10) toonde', async () => {
      const deal = parsePbnDeal('N:5432.432.Q97.JT8 AQ8.T6.A643.AK73 KJT7.KQJ98.8.952 96.A75.KJT52.Q64');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Heer), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Acht), 'east'),
      ];
      const westRest = restHand(deal, 'west', slagen);
      const oostRest = restHand(deal, 'east', slagen, [c(Kleur.Ruiten, Rang.Drie)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 3, isSansAtout: true, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Ruiten, Rang.Drie), c(Kleur.Schoppen, Rang.Tien)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Drie), c(Kleur.Schoppen, Rang.Tien)],
        huidigeSlagSpelers: [
          { speler: 'east', kaart: c(Kleur.Ruiten, Rang.Drie) },
          { speler: 'south', kaart: c(Kleur.Schoppen, Rang.Tien) },
        ],
        legaleKaarten: westRest.filter((k) => k.kleur === Kleur.Ruiten),
        hand: westRest,
        dummy: westRest,
        deal,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'west',
        contract: '3SA',
        trickNumber: 5,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
        ddsOpties: { aantalWerelden: 1 },
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Ruiten, Rang.Heer));
    });
  });

  describe('B. DEC_FINESSE & DEC_SA_PLAN (entree-stopper, oversteek & werkkleur-honneurs)', () => {
    it('5. db3 #32 Slag 3 (3SA O): steekt niet over via laatste ♥-stopper (♥10 -> ♥A) voor een ♠-snit zolang ♦-entree beschikbaar is', async () => {
      const deal = parsePbnDeal('N:5432.432.Q97.JT8 AQ8.T6.A643.AK73 KJT7.KQJ98.8.952 96.A75.KJT52.Q64');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Heer), 'east'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 3, isSansAtout: true, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostRest,
        hand: oostRest,
        dummy: westRest,
        deal,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'east',
        contract: '3SA',
        trickNumber: 3,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    });

    it('6. db2 #17 Slag 6 (6SA O): steekt vanuit West niet met singleton ♥6 over naar ♥A43 (niet-vrije 3-kaart)', async () => {
      const deal = parsePbnDeal('N:8763.97.763.JT95 AK4.AK43.Q5.A876 T92.QJT82.KT2.32 QJ5.65.AJ984.KQ4');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Heer), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Zeven), 'west'),
      ];
      const westRest = restHand(deal, 'west', slagen);
      const oostRest = restHand(deal, 'east', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, isSansAtout: true, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westRest,
        hand: westRest,
        dummy: westRest,
        deal,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'west',
        contract: '6SA',
        trickNumber: 6,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    });

    it('7. db1 #6 Slag 3 (6SA O): Oost speelt niet klein ♥7 uit ♥AB7 richting ♥10-4 (incasseert ♥A of spaart ♥)', async () => {
      const deal = parsePbnDeal('N:T743.Q9.T984.843 Q92.AKJ7.AK52.A5 J85.8652.63.QJT6 AK6.T43.QJ7.K972');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Acht), 'east'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, isSansAtout: true, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostRest,
        hand: oostRest,
        dummy: westRest,
        deal,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'east',
        contract: '6SA',
        trickNumber: 3,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).not.toEqual(c(Kleur.Harten, Rang.Zeven));
    });

    it('8. db2 #28 Slag 11 (6SA Z): Noord speelt meester ♣H uit ♣H8 tegenover ♣7 i.p.v. klein ♣8', async () => {
      const deal = parsePbnDeal('N:AKQT.86.AQJ.AKQ8 972.JT92.T985.62 J53.AQ74.K62.754 864.K53.743.JT93');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Heer), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Zes), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Zeven), 'north'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, isSansAtout: true, leider: 'south' },
        leiderHand: zuidRest,
        dummyHand: noordRest,
        dummyPositie: 'north',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: noordRest,
        hand: noordRest,
        dummy: noordRest,
        deal,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'north',
        contract: '6SA',
        trickNumber: 11,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Heer));
    });

    it('9. db2 #9 Slag 6 (3SA W): Oost speelt niet blind klein ♣5 uit ♣H1075 naar ♣B643 in de gevaarlijke Noord-hand (met vrije ♥)', async () => {
      const deal = parsePbnDeal('N:6.JT6542.9542.Q9 AKQ85.AQ.63.KT75 9432.987.QT8.A82 JT7.K3.AKJ7.J643');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('north', c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Drie), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Vier), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Harten, Rang.Vier), 'east'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 3, isSansAtout: true, leider: 'west' },
        leiderHand: westRest,
        dummyHand: oostRest,
        dummyPositie: 'east',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostRest,
        hand: oostRest,
        dummy: oostRest,
        deal,
        leiderPositie: 'west',
        dummyPositie: 'east',
        positie: 'east',
        contract: '3SA',
        trickNumber: 6,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).not.toEqual(c(Kleur.Klaveren, Rang.Vijf));
    });
  });

  describe('C. Cross-ruff pre-cash & Tegenspel dummy-renonce', () => {
    it('10. db3 #10 Slag 5 (6♠ O): West incasseert eerst meester ♦H vóórdat een kleine ♦ voor Oost wordt ingetroefd', async () => {
      const deal = parsePbnDeal('N:J2.T862.QT762.J8 AKQ84.A743.A.AT5 T73.KQJ9.J9.Q732 965.5.K8543.K964');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Boer), 'west'),
      ];
      const westRest = restHand(deal, 'west', slagen);
      const oostRest = restHand(deal, 'east', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westRest,
        hand: westRest,
        dummy: westRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'west',
        contract: '6♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Ruiten, Rang.Heer));
    });

    it('11. s325 #15 Slag 4 (3♠ Z): West speelt géén ♥ in terwijl dummy Noord zichtbaar renonce is in ♥ en nog troeven heeft', async () => {
      const westRest = [
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
      ];
      const noordDummy = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Boer),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Drie), 'east'),
        maakSlag('east', c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Acht), 'west'),
      ];
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westRest,
        hand: westRest,
        dummy: noordDummy,
        troef: Kleur.Schoppen,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'west',
        contract: '3♠',
        trickNumber: 4,
        gespeeldeSlagen: slagen,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Harten);
    });

    it('12. s321 #29 Slag 9 (5♥ N): West volgt ♦-aanmoediging niet blindelings terwijl dummy Zuid zichtbaar renonce is in ♦ met ♥5', async () => {
      const deal = parsePbnDeal('N:KT6.K73.A8542.85 73.T6.KQJT.Q7642 AJ982.Q854.7.AK3 Q54.AJ92.963.JT9');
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
      const westRest = restHand(deal, 'west', slagen);
      const zuidDummy = restHand(deal, 'south', slagen);
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westRest,
        hand: westRest,
        dummy: zuidDummy,
        troef: Kleur.Harten,
        leiderPositie: 'north',
        dummyPositie: 'south',
        positie: 'west',
        contract: '5♥',
        trickNumber: 9,
        gespeeldeSlagen: slagen,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    });

    it('13. db3 #10 Slag 5 (6♠ O): Oost werpt op Wests ♦H de singleton-verliezer ♣10 af (creëert ♣-introever) i.p.v. ♥3', async () => {
      const deal = parsePbnDeal('N:J2.T862.QT762.J8 AKQ84.A743.A.AT5 T73.KQJ9.J9.Q732 965.5.K8543.K964');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Boer), 'west'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen, [c(Kleur.Ruiten, Rang.Heer)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Zes)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Zes)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: c(Kleur.Ruiten, Rang.Heer) },
          { speler: 'north', kaart: c(Kleur.Ruiten, Rang.Zes) },
        ],
        legaleKaarten: oostRest,
        hand: oostRest,
        dummy: westRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'east',
        contract: '6♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Tien));
    });

    it('14. db3 #10 Slag 6 (6♠ O): Oost troeft op de 3e ♦-ronde hoog in met ♠V (uit ♠AKV84) tegen overtroefgevaar', async () => {
      const deal = parsePbnDeal('N:J2.T862.QT762.J8 AKQ84.A743.A.AT5 T73.KQJ9.J9.Q732 965.5.K8543.K964');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Boer), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Ruiten, Rang.Boer), 'west'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen, [c(Kleur.Ruiten, Rang.Vier)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Zeven)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Zeven)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: c(Kleur.Ruiten, Rang.Vier) },
          { speler: 'north', kaart: c(Kleur.Ruiten, Rang.Zeven) },
        ],
        legaleKaarten: oostRest,
        hand: oostRest,
        dummy: westRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'east',
        dummyPositie: 'west',
        positie: 'east',
        contract: '6♠',
        trickNumber: 6,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Vrouw));
    });
  });
});
