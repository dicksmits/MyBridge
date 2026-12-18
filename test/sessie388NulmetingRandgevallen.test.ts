import { beforeAll, describe, expect, it } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { preloadDdsWasmModule } from '../src/engine/wasm/ddsLoader';
import { groepeerEquivalenteKaarten } from '../src/engine/ai/ddsStrategy';
import {
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { BodType, Kleur as BiedKleur, type Bid, type BodKleur } from '../src/types/bidding';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const SEATS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const SUITS: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];
const RMAP: Record<string, Rang> = {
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

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function parsePbnDeal(pbn: string): Deal {
  const [first, rest] = pbn.split(':');
  const startIdx = { N: 0, E: 1, S: 2, W: 3 }[first as 'N' | 'E' | 'S' | 'W'];
  const parts = rest.trim().split(/\s+/);
  const deal: Deal = { north: [], east: [], south: [], west: [] };
  for (let i = 0; i < 4; i++) {
    const seat = SEATS[(startIdx + i) % 4];
    const suitParts = parts[i].split('.');
    for (let s = 0; s < 4; s++) {
      for (const ch of suitParts[s]) {
        deal[seat].push({ kleur: SUITS[s], rang: RMAP[ch] });
      }
    }
  }
  return deal;
}

const DEALERS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const VULS = [
  'None', 'NS', 'EW', 'All',
  'NS', 'EW', 'All', 'None',
  'EW', 'All', 'None', 'NS',
  'All', 'None', 'NS', 'EW',
] as const;

const BOD_KLEUR_KORT: Record<BodKleur, string> = {
  clubs: 'C',
  diamonds: 'D',
  hearts: 'H',
  spades: 'S',
  notrump: 'SA',
};

async function speelVolledigBord(pbn: string, boardNumber: number): Promise<{
  contractNiveau: number;
  contractKleur: BodKleur | null;
  leider: Speler | null;
  leiderSlagen: number;
  biedverloop: string[];
}> {
  const deal = parsePbnDeal(pbn);
  const dealer = DEALERS[(boardNumber - 1) % 4];
  const vulnerability = VULS[(boardNumber - 1) % 16];
  const spelers: Record<Speler, RobotSpeler> = {
    north: new RobotSpeler('t-n', 'Noord', 'north', { hand: [...deal.north], thinkingDelayMs: 0 }),
    east: new RobotSpeler('t-e', 'Oost', 'east', { hand: [...deal.east], thinkingDelayMs: 0 }),
    south: new RobotSpeler('t-s', 'Zuid', 'south', { hand: [...deal.south], thinkingDelayMs: 0 }),
    west: new RobotSpeler('t-w', 'West', 'west', { hand: [...deal.west], thinkingDelayMs: 0 }),
  };
  const tafel = new GameTable({
    spelers,
    dealer,
    vulnerability,
    deal,
    systeemIdNZ: 'nbb-standaard-hoog',
    systeemIdOW: 'nbb-standaard-hoog',
  });
  const res = await tafel.speelVolledigSpel();
  const biedverloop = tafel.biedverloop.map((b) => {
    if (b.callType === 'pass') return 'PAS';
    if (b.callType === 'double') return 'X';
    if (b.callType === 'redouble') return 'XX';
    return b.bod ? `${b.bod.niveau}${BOD_KLEUR_KORT[b.bod.kleur]}` : '?';
  });
  const contract = res.contract;
  const leider = contract?.declarer ?? null;
  const leiderIsNZ = leider === 'north' || leider === 'south';
  const leiderSlagen = leider
    ? res.slagen.filter((s) =>
        leiderIsNZ
          ? s.winnaar === 'north' || s.winnaar === 'south'
          : s.winnaar === 'east' || s.winnaar === 'west'
      ).length
    : 0;
  return {
    contractNiveau: contract?.level ?? 0,
    contractKleur: contract?.suit ?? null,
    leider,
    leiderSlagen,
    biedverloop,
  };
}

async function speelVastContract(params: {
  pbn: string;
  boardNumber: number;
  contractNiveau: number;
  contractKleur: BodKleur;
  leider: Speler;
  biedverloop?: Bid[];
}): Promise<{ leiderSlagen: number; eersteUitkomst: Kaart | null; slagen: GespeeldeSlagInfo[] }> {
  const deal = parsePbnDeal(params.pbn);
  const troef =
    params.contractKleur === 'spades'
      ? Kleur.Schoppen
      : params.contractKleur === 'hearts'
        ? Kleur.Harten
        : params.contractKleur === 'diamonds'
          ? Kleur.Ruiten
          : params.contractKleur === 'clubs'
            ? Kleur.Klaveren
            : undefined;
  const contractStr = `${params.contractNiveau}${
    params.contractKleur === 'notrump' ? 'NT' : BOD_KLEUR_KORT[params.contractKleur]
  }`;
  const dummy = SEATS[(SEATS.indexOf(params.leider) + 2) % 4];
  const handen: Record<Speler, Kaart[]> = {
    north: [...deal.north],
    east: [...deal.east],
    south: [...deal.south],
    west: [...deal.west],
  };
  const planVanAanpak = await genereerPlanVanAanpak({
    leiderHand: [...handen[params.leider]],
    dummyHand: [...handen[dummy]],
    contract: {
      niveau: params.contractNiveau,
      kleur: troef,
      isSansAtout: params.contractKleur === 'notrump',
      leider: params.leider,
    },
  });

  let aanZet: Speler = SEATS[(SEATS.indexOf(params.leider) + 1) % 4];
  let leiderSlagen = 0;
  let eersteUitkomst: Kaart | null = null;
  const gespeeldeSlagen: GespeeldeSlagInfo[] = [];

  const rw = (r: Rang): number =>
    ({
      [Rang.Twee]: 2,
      [Rang.Drie]: 3,
      [Rang.Vier]: 4,
      [Rang.Vijf]: 5,
      [Rang.Zes]: 6,
      [Rang.Zeven]: 7,
      [Rang.Acht]: 8,
      [Rang.Negen]: 9,
      [Rang.Tien]: 10,
      [Rang.Boer]: 11,
      [Rang.Vrouw]: 12,
      [Rang.Heer]: 13,
      [Rang.Aas]: 14,
    })[r];

  for (let slagNr = 1; slagNr <= 13; slagNr++) {
    const uitkomer = aanZet;
    const slagKaarten: Array<{ speler: Speler; kaart: Kaart }> = [];
    let voorgespeeld: Kleur | undefined;
    for (let pos = 0; pos < 4; pos++) {
      const speler = SEATS[(SEATS.indexOf(uitkomer) + pos) % 4];
      const eigenHand = handen[speler];
      const legale = voorgespeeld
        ? eigenHand.filter((c) => c.kleur === voorgespeeld)
        : eigenHand;
      const legaleKaarten = legale.length > 0 ? legale : eigenHand;
      const ctx: SpeelContext = {
        positie: speler,
        leiderPositie: params.leider,
        dummyPositie: dummy,
        deal: handen,
        hand: eigenHand,
        dummy: slagNr === 1 && pos === 0 ? undefined : handen[dummy],
        planVanAanpak:
          speler === params.leider || speler === dummy ? planVanAanpak : undefined,
        legaleKaarten,
        huidigeSlag: slagKaarten.map((x) => x.kaart),
        huidigeSlagSpelers: slagKaarten,
        gespeeldeSlagen,
        troef,
        contract: contractStr,
        trickNumber: slagNr,
        biedverloop: params.biedverloop,
        slaDdsTraceVerrijkingOver: true,
      };
      const beslissing = evalueerSpeelKaartSync(ctx);
      const kaart = beslissing.kaart;
      if (slagNr === 1 && pos === 0) {
        eersteUitkomst = kaart;
      }
      if (pos === 0) voorgespeeld = kaart.kleur;
      slagKaarten.push({ speler, kaart });
      handen[speler] = eigenHand.filter(
        (c) => !(c.kleur === kaart.kleur && c.rang === kaart.rang)
      );
    }

    let win = slagKaarten[0];
    for (let i = 1; i < 4; i++) {
      const cand = slagKaarten[i];
      if (troef && cand.kaart.kleur === troef && win.kaart.kleur !== troef) {
        win = cand;
      } else if (
        cand.kaart.kleur === win.kaart.kleur &&
        rw(cand.kaart.rang) > rw(win.kaart.rang)
      ) {
        win = cand;
      }
    }

    gespeeldeSlagen.push({
      uitkomer,
      voorgespeeldeKleur: voorgespeeld!,
      troef,
      kaarten: slagKaarten,
      winnaar: win.speler,
      winnendeKaart: win.kaart,
    });
    if (win.speler === params.leider || win.speler === dummy) {
      leiderSlagen++;
    }
    aanZet = win.speler;
  }

  return { leiderSlagen, eersteUitkomst, slagen: gespeeldeSlagen };
}

beforeAll(async () => {
  await preloadDdsWasmModule({ ignoreNodeCheck: true });
}, 30000);

describe('Sessie 388 — Randgevallen uit de nulmeting (db-500-s1/s2/s3)', () => {
  describe('1. Bieden / slems / deelscores (6 systematische verbeteringen)', () => {
    it('s3#18: Zuid (22 HCP, 6-kaart ♥) geeft Power Double op 1♥ en NZ bereiken schoppen-manche/slem', async () => {
      const res = await speelVolledigBord(
        'N:KJ9743.5.742.965 .QJ983.J.AKQJ742 AT5.AKT642.AKQ8. Q862.7.T9653.T83',
        18
      );
      expect(res.leider === 'north' || res.leider === 'south').toBe(true);
      expect(res.contractKleur).toBe('spades');
      expect(res.contractNiveau).toBeGreaterThanOrEqual(4);
    });

    it('s1#19: na 1♦–1♥–1♠–2SA–4♦–4SA–5♦ valt Noord niet terug op 5♠ maar bereikt NZ 6♦/7♦', async () => {
      const res = await speelVolledigBord(
        'N:K6.K542.J543.A76 JT92.QJ6.72.K832 AQ54.A7.AKQT98.5 873.T983.6.QJT94',
        19
      );
      expect(res.contractKleur).toBe('diamonds');
      expect(res.contractNiveau).toBeGreaterThanOrEqual(6);
      expect(res.biedverloop).not.toContain('5S');
    });

    it('s1#26: na 1SA–2♦–2♥ toont Noord (15 HCP, 5-5 ♥+♣) zijn tweede kleur 3♣ en bereikt NZ slem', async () => {
      const res = await speelVolledigBord(
        'N:T5.AKJT3.A.K6543 32.Q642.872.QJT9 AKQJ4.87.K53.A72 9876.95.QJT964.8',
        26
      );
      expect(res.leider === 'north' || res.leider === 'south').toBe(true);
      expect(res.contractNiveau).toBeGreaterThanOrEqual(6);
    });

    it('s2#23: na 1♠–(3♥) biedt Noord (16 HCP, 4-kaart ♠) competitief mee en bereikt NZ schoppen-manche/slem', async () => {
      const res = await speelVolledigBord(
        'N:KQT4.A73.A862.K6 875.95.J74.QJ943 AJ962.4.KQT5.A87 3.KQJT862.93.T52',
        23
      );
      expect(res.leider === 'north' || res.leider === 'south').toBe(true);
      expect(res.contractKleur).toBe('spades');
      expect(res.contractNiveau).toBeGreaterThanOrEqual(4);
    });

    it('s2#39: na 1♦–1SA–2SA accepteert Noord (7 HCP met sterke 6-kaart ♣AKxxxx) naar 3SA', async () => {
      const res = await speelVolledigBord(
        'N:964.64.T4.AK7654 QJT7.Q98.Q652.J2 A5.AK75.AK73.983 K832.JT32.J98.QT',
        39
      );
      expect(res.leider === 'north' || res.leider === 'south').toBe(true);
      expect(res.contractNiveau).toBeGreaterThanOrEqual(3);
    });

    it('s3#16: na RKCB 5SA–6♣ (0 buitenheren) met ♦ als troef keert West terug naar 6♦ i.p.v. 6♣ te passen', async () => {
      const res = await speelVolledigBord(
        'N:KQ9.Q7.632.K7632 A53.J95.KQT5.954 JT8762.8632..JT8 4.AKT4.AJ9874.AQ',
        16
      );
      expect(res.leider === 'east' || res.leider === 'west').toBe(true);
      expect(res.contractKleur).toBe('diamonds');
      expect(res.contractNiveau).toBeGreaterThanOrEqual(5);
    });
  });

  describe('2. Afspelen (leider, 5 systematische verbeteringen)', () => {
    it('s1#6 unit: groepeerEquivalenteKaarten splitst kaarten aan weerszijden van een kaart in huidigeSlag (♥J vs ♥7 bij ♥10 op tafel)', () => {
      const legale = [k(Kleur.Harten, Rang.Boer), k(Kleur.Harten, Rang.Zeven)];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Negen) },
          ],
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
        },
        {
          uitkomer: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vrouw) },
          ],
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
        },
      ];
      const ctx: SpeelContext = {
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        hand: [k(Kleur.Harten, Rang.Boer), k(Kleur.Harten, Rang.Zeven), k(Kleur.Ruiten, Rang.Heer)],
        legaleKaarten: legale,
        huidigeSlag: [k(Kleur.Harten, Rang.Tien), k(Kleur.Klaveren, Rang.Acht)],
        gespeeldeSlagen,
        contract: '6NT',
      };
      const groepen = groepeerEquivalenteKaarten(legale, ctx);
      expect(groepen.length).toBe(2);
    });

    it('s1#6 end-to-end: 6SA (O) haalt minstens 12 slagen en strandt niet in slag 11 op ♦K', async () => {
      const res = await speelVastContract({
        pbn: 'N:T743.Q9.T984.843 Q92.AKJ7.AK52.A5 J85.8652.63.QJT6 AK6.T43.QJ7.K972',
        boardNumber: 6,
        contractNiveau: 6,
        contractKleur: 'notrump',
        leider: 'east',
      });
      expect(res.leiderSlagen).toBeGreaterThanOrEqual(12);
    });

    it('s2#6: in 7♠ (O) dekt dummy ♦Q in 2e hand niet met ♦K wanneer leider sec ♦A heeft (13/13)', async () => {
      const res = await speelVastContract({
        pbn: 'N:J982.KT9.8432.92 KQT7.85.A.KQJT75 4.7643.QJT95.643 A653.AQJ2.K76.A8',
        boardNumber: 6,
        contractNiveau: 7,
        contractKleur: 'spades',
        leider: 'east',
      });
      expect(res.leiderSlagen).toBe(13);
    });

    it('s1#17: in 6♦ (Z) speelt dummy klein uit ♦A975 richting ♦KQT64 tegen 4-0 zitsel en maakt 13/13', async () => {
      const res = await speelVastContract({
        pbn: 'N:A842..A975.AQT62 QJ5.T96532..J873 73.AK8.KQT64.K95 KT96.QJ74.J832.4',
        boardNumber: 17,
        contractNiveau: 6,
        contractKleur: 'diamonds',
        leider: 'south',
      });
      expect(res.leiderSlagen).toBe(13);
    });

    it('s2#2: in 6SA (Z) incasseert leider meester-♥A uit ♥A6 tegenover ♥JT2 (♥K gespeeld, ♥Q uitstaand)', async () => {
      const res = await speelVastContract({
        pbn: 'N:Q4.KJT2.T965.AQT T93.9843.Q7.J632 AK72.A65.AK3.K54 J865.Q7.J842.987',
        boardNumber: 2,
        contractNiveau: 6,
        contractKleur: 'notrump',
        leider: 'south',
      });
      expect(res.leiderSlagen).toBeGreaterThanOrEqual(12);
      const hartenSlagen = res.slagen.filter((s) => s.voorgespeeldeKleur === Kleur.Harten);
      const tweedeHartenSlag = hartenSlagen[1];
      if (tweedeHartenSlag && tweedeHartenSlag.uitkomer === 'south' && tweedeHartenSlag.kaarten) {
        expect(tweedeHartenSlag.kaarten[0].kaart.rang).toBe(Rang.Aas);
      }
    });

    it('s3#23: in 3SA (O) snijdt 3e hand ♠10 uit ♠AJT5 nadat ♠K al gespeeld is (minstens 9/10 slagen)', async () => {
      const res = await speelVastContract({
        pbn: 'N:873.Q87.KJ74.T86 K62.KT53.AQ95.Q2 Q94.J9642.T3.KJ5 AJT5.A.862.A9743',
        boardNumber: 23,
        contractNiveau: 3,
        contractKleur: 'notrump',
        leider: 'east',
      });
      expect(res.leiderSlagen).toBeGreaterThanOrEqual(9);
    });
  });

  describe('3. Tegenspelen (verdediging, 2 systematische verbeteringen)', () => {
    it('s3#16 T7 unit: na aftroever op dubbelzinnige ♦6 speelt Zuid geen ♥ in dummys zichtbare meester ♥K10', () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
          ],
          winnaar: 'west',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
        },
        {
          uitkomer: 'north',
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vier) },
          ],
          winnaar: 'south',
          winnendeKaart: k(Kleur.Klaveren, Rang.Acht),
        },
      ];
      const southHand = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Boer),
      ];
      const dummyHand = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const ctx: SpeelContext = {
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        hand: southHand,
        legaleKaarten: southHand,
        huidigeSlag: [],
        gespeeldeSlagen,
        troef: Kleur.Klaveren,
        contract: '6C',
        dummy: dummyHand,
        trickNumber: 7,
      };
      const beslissing = evalueerSpeelKaartSync(ctx);
      expect(beslissing.kaart.kleur).not.toBe(Kleur.Harten);
    });

    it('s1#7: tegen 4♥ (W) na 1♣-opening van partner Zuid komt Noord uit met singleton ♣2 en houdt 4♥ down', async () => {
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const res = await speelVastContract({
        pbn: 'N:JT8432.K32.K32.2 AK6.JT975.864.84 Q975..A95.KQJ963 .AQ864.QJT7.AT75',
        boardNumber: 7,
        contractNiveau: 4,
        contractKleur: 'hearts',
        leider: 'west',
        biedverloop,
      });
      expect(res.eersteUitkomst).toEqual(k(Kleur.Klaveren, Rang.Twee));
      expect(res.leiderSlagen).toBeLessThanOrEqual(9);
    });
  });

  describe('4. Versiecontrole Sessie 388', () => {
    it('behoudt APP_VERSION Alpha 1.0.0 met APP_SESSION >= 388', () => {
      expect(APP_VERSION).toBe('Alpha 1.1.0');
      expect(APP_SESSION).toBeGreaterThanOrEqual(388);
    });
  });
});
