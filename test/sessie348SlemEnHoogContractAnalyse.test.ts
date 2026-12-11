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

describe('Sessie 348 — Slem-, hoog-contract- & uitschieter-analyse in kaartspel', () => {
  describe('A. 3e & 2e hand honneur- en renonce-discipline in slems', () => {
    it('1. db1 #7 Slag 4 (6♠ Z): Zuid speelt in 3e hand zuinig ♠8 onder Noords winnende ♠6 (over O:♠4) nu 4e hand West bekend renonce is in ♠', async () => {
      const deal = parsePbnDeal('N:Q65.J86.AQT.6543 T9432.52.2.JT872 AKJ87.A.K65.AKQ9 .KQT9743.J98743.');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Harten, Rang.Drie), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Drie), 'north'),
      ];
      const zuidRest = restHand(deal, 'south', slagen);
      const noordRest = restHand(deal, 'north', slagen, [c(Kleur.Schoppen, Rang.Zes)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
        leiderHand: zuidRest,
        dummyHand: noordRest,
        dummyPositie: 'north',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Vier)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Vier)],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: c(Kleur.Schoppen, Rang.Zes) },
          { speler: 'east', kaart: c(Kleur.Schoppen, Rang.Vier) },
        ],
        legaleKaarten: zuidRest.filter((k) => k.kleur === Kleur.Schoppen),
        hand: zuidRest,
        dummy: noordRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'south',
        contract: '6♠',
        trickNumber: 4,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Schoppen, Rang.Acht));
      expect(res.trace.matchedRuleId).toBe('DEF_THIRD_HAND_ECONOMICAL');
    });

    it('2. db1 #18 Slag 6 (6♠ O): Oost legt in 3e hand ♣10 uit ♣A104 wanneer West klein vorspeelt uit ♣HB765', async () => {
      const deal = parsePbnDeal('N:J.K932.KT987.Q32 AQT873.Q6.AQJ.AT 92.JT854.5432.98 K654.A7.6.KJ7654');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Harten, Rang.Boer), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Harten, Rang.Negen), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vijf), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Ruiten, Rang.Acht), 'west'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen, [c(Kleur.Klaveren, Rang.Vijf)]);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'east' },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Twee)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Twee)],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: c(Kleur.Klaveren, Rang.Vijf) },
          { speler: 'north', kaart: c(Kleur.Klaveren, Rang.Twee) },
        ],
        legaleKaarten: oostRest.filter((k) => k.kleur === Kleur.Klaveren),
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
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Tien));
    });

    it('3. db3 #16 Slag 2 (6♠ W): West legt in 2e hand meesterkaart ♦V uit ♦V6 tegenover singleton ♦4 in dummy Oost', async () => {
      const deal = parsePbnDeal('N:KT2.42.JT973.T74 AQ853.JT3.K4.AKQ .98765.A85.J6532 J9764.AKQ.Q62.98');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('north', c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), 'south'),
      ];
      const westRest = restHand(deal, 'west', slagen);
      const oostRest = restHand(deal, 'east', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'west' },
        leiderHand: westRest,
        dummyHand: oostRest,
        dummyPositie: 'east',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Ruiten, Rang.Acht)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Acht)],
        huidigeSlagSpelers: [{ speler: 'south', kaart: c(Kleur.Ruiten, Rang.Acht) }],
        legaleKaarten: westRest.filter((k) => k.kleur === Kleur.Ruiten),
        hand: westRest,
        dummy: oostRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'west',
        dummyPositie: 'east',
        positie: 'west',
        contract: '6♠',
        trickNumber: 2,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Ruiten, Rang.Vrouw));
    });

    it('4. db1 #25 Slag 8 (6♠ N): Zuid houdt niet op met ♣5 uit ♣A65 tegenover singleton ♣8 in leider Noord', async () => {
      const deal = parsePbnDeal('N:AQT54.85.AQJ95.8 J832.QJ96.84.KT4 K976.A43.K76.A65 .KT72.T32.QJ9732');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('east', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Harten, Rang.Tien), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Negen), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Klaveren, Rang.Zeven), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Boer), c(Kleur.Schoppen, Rang.Boer), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Tien), 'east'),
      ];
      const zuidRest = restHand(deal, 'south', slagen);
      const noordRest = restHand(deal, 'north', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'north' },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [c(Kleur.Klaveren, Rang.Vier)],
      });
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Klaveren, Rang.Vier)],
        huidigeSlagSpelers: [{ speler: 'east', kaart: c(Kleur.Klaveren, Rang.Vier) }],
        legaleKaarten: zuidRest.filter((k) => k.kleur === Kleur.Klaveren),
        hand: zuidRest,
        dummy: zuidRest,
        deal,
        troef: Kleur.Schoppen,
        leiderPositie: 'north',
        dummyPositie: 'south',
        positie: 'south',
        contract: '6♠',
        trickNumber: 8,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Aas));
    });
  });

  describe('B. Troefcontrole, deblokkade & introefdiscipline in troefslems', () => {
    it('5. db2 #6 Slag 5 (6♠ O): West deblokkeert ♣A uit ♣A8 tegenover ♣KQJT75 i.p.v. Oosts laatste troef ♠7 weg te troeven op ♦6', async () => {
      const deal = parsePbnDeal('N:J982.KT9.8432.92 KQT7.85.A.KQJT75 4.7643.QJT95.643 A653.AQJ2.K76.A8');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Aas), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Harten, Rang.Drie), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Negen), 'west'),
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
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Aas));
    });

    it('6. db1 #7 Slag 10 (6♠ Z): Noord speelt niet ♥B om Zuids enige resterende troef ♠8 te verbruiken zolang Oost nog meestertroef ♠10 heeft', async () => {
      const deal = parsePbnDeal('N:Q65.J86.AQT.6543 T9432.52.2.JT872 AKJ87.A.K65.AKQ9 .KQT9743.J98743.');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Harten, Rang.Drie), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Heer), c(Kleur.Harten, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Harten, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Harten, Rang.Zeven), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Acht), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), 'north'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Schoppen, isSansAtout: false, leider: 'south' },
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
        troef: Kleur.Schoppen,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'north',
        contract: '6♠',
        trickNumber: 10,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    });

    it('7. db3 #10 Slag 4 (6♦ W): korte troefhand Oost trekt niet zijn laatste troef ♦9 terwijl leider West nog ♥9-verliezer heeft om in Oost in te troeven', async () => {
      const deal = parsePbnDeal('N:953.KQJ852.T4.T2 A87.4.A96.AJ9763 QJT64.T73.52.Q84 K2.A96.KQJ873.K5');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('north', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Aas), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Vier), 'east'),
      ];
      const oostRest = restHand(deal, 'east', slagen);
      const westRest = restHand(deal, 'west', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Ruiten, isSansAtout: false, leider: 'west' },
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
        troef: Kleur.Ruiten,
        leiderPositie: 'west',
        dummyPositie: 'east',
        positie: 'east',
        contract: '6♦',
        trickNumber: 4,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    });

    it('8. db3 #1 Slag 5 (6♥ Z): Noord incasseert geen 3e ronde ♦ (♦3 naar singleton ♦V) vóórdat troef is getrokken nu nog slechts 2 ♦ bij tegenpartij zitten', async () => {
      const deal = parsePbnDeal('N:A962.KJ74.AK63.K QT.963.J742.9653 4.AQT2.Q85.AQT73 KJ8753.85.T9.J84');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Acht), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Negen), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Tien), 'north'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Harten, isSansAtout: false, leider: 'south' },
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
        troef: Kleur.Harten,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'north',
        contract: '6♥',
        trickNumber: 5,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).not.toBe(Kleur.Ruiten);
    });
  });

  describe('C. Geïsoleerde vrije winnaars incasseren & SA-oversteek naar koude topslagen', () => {
    it('9. db3 #1 Slag 10 (6♥ Z): Zuid incasseert eerst meester ♣V vóórdat hij met zijn laatste troef ♥10 oversteekt naar Noords ♥HB zonder terugkeer-entree', async () => {
      const deal = parsePbnDeal('N:A962.KJ74.AK63.K QT.963.J742.9653 4.AQT2.Q85.AQT73 KJ8753.85.T9.J84');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Acht), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Negen), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Tien), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Harten, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Boer), c(Kleur.Harten, Rang.Twee), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Klaveren, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Drie), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Zes), 'south'),
      ];
      const zuidRest = restHand(deal, 'south', slagen);
      const noordRest = restHand(deal, 'north', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, kleur: Kleur.Harten, isSansAtout: false, leider: 'south' },
        leiderHand: zuidRest,
        dummyHand: noordRest,
        dummyPositie: 'north',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidRest,
        hand: zuidRest,
        dummy: noordRest,
        deal,
        troef: Kleur.Harten,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'south',
        contract: '6♥',
        trickNumber: 10,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart).toEqual(c(Kleur.Klaveren, Rang.Vrouw));
    });

    it('10. db3 #4 Slag 7 (7♦ Z): Noord (zonder troef/zij-entree) incasseert eerst zijn vrije ♥-reeks (♥HBVT) vóórdat hij ♠ speelt', async () => {
      const deal = parsePbnDeal('N:AQ7.AKQJT.AT62.A KT95.6.84.T76532 864.98742.KQ7.94 J32.53.J953.KQJ8');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Tien), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Schoppen, Rang.Tien), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Klaveren, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vijf), 'north'),
      ];
      const noordRest = restHand(deal, 'north', slagen);
      const zuidRest = restHand(deal, 'south', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 7, kleur: Kleur.Ruiten, isSansAtout: false, leider: 'south' },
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
        troef: Kleur.Ruiten,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'north',
        contract: '7♦',
        trickNumber: 7,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Harten);
    });

    it('11. db2 #28 Slag 8 (6SA Z): Zuid steekt met ♣5/♣7 over naar Noords koude topslagen (♣AH, ♦AV, ♠10) i.p.v. ♥4 weg te geven', async () => {
      const deal = parsePbnDeal('N:AKQT.86.AQJ.AKQ8 972.JT92.T985.62 J53.AQ74.K62.754 864.K53.743.JT93');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Heer), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Acht), c(Kleur.Ruiten, Rang.Twee), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Zes), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), 'south'),
      ];
      const zuidRest = restHand(deal, 'south', slagen);
      const noordRest = restHand(deal, 'north', slagen);
      const plan = await genereerPlanVanAanpak({
        contract: { niveau: 6, isSansAtout: true, leider: 'south' },
        leiderHand: zuidRest,
        dummyHand: noordRest,
        dummyPositie: 'north',
        gespeeldeSlagen: slagen,
      });
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidRest,
        hand: zuidRest,
        dummy: noordRest,
        deal,
        leiderPositie: 'south',
        dummyPositie: 'north',
        positie: 'south',
        contract: '6SA',
        trickNumber: 8,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Klaveren);
    });

    it('12. db2 #17 Slag 8 (6SA O): West speelt niet singleton ♥6 naar Oosts niet-vrije ♥A43 maar ontwikkelt ♦984 met behoud van ♠VB-entrees', async () => {
      const deal = parsePbnDeal('N:8763.97.763.JT95 AK4.AK43.Q5.A876 T92.QJT82.KT2.32 QJ5.65.AJ984.KQ4');
      const slagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Heer), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), 'east'),
        maakSlag('east', c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Harten, Rang.Tien), c(Kleur.Klaveren, Rang.Vrouw), c(Kleur.Klaveren, Rang.Tien), 'west'),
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
        trickNumber: 8,
        gespeeldeSlagen: slagen,
        planVanAanpak: plan,
      };

      const res = await evalueerSpeelKaartMetTrace(ctx);
      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
    });
  });
});
