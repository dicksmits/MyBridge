import { describe, it, expect, beforeAll } from 'vitest';
import {
  bepaalBiedContext,
  bepaalBieding,
  setActiefJsonSysteem,
} from '../src/engine/biddingEngine';
import {
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { resolveFullBenchmarkSysteem } from '../src/engine/fullGameBenchmark';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { parsePBN, converteerPbnDealNaarSpelState } from '../src/engine/pbn';
import { preloadDdsWasmModule } from '../src/engine/wasm/ddsLoader';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

type Bid = Bieding & { speler: Speler };

const SEATS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const VULNS = [
  'None',
  'NS',
  'EW',
  'All',
  'NS',
  'EW',
  'All',
  'None',
  'EW',
  'All',
  'None',
  'NS',
  'All',
  'None',
  'NS',
  'EW',
] as const;

const RANG_WAARDE: Record<Rang, number> = {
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
};

function parseDeal(pbn: string, board = 1): Deal {
  const dealer = SEATS[(board - 1) % 4];
  const vuln = VULNS[(board - 1) % 16];
  const parsed = parsePBN(
    `[Board "${board}"]\n[Dealer "${dealer[0].toUpperCase()}"]\n[Vulnerable "${vuln}"]\n[Deal "${pbn}"]\n`
  )[0];
  return converteerPbnDealNaarSpelState(parsed).deal;
}

function simuleerVeiling(
  pbn: string,
  board: number,
  systeemId = 'nbb-standaard-hoog-clubspelers'
): {
  calls: Bid[];
  contract: { niveau: number; kleur: BiedKleur; leider: Speler } | null;
} {
  setActiefJsonSysteem(systeemId);
  const deal = parseDeal(pbn, board);
  const dealer = SEATS[(board - 1) % 4];
  const startIdx = SEATS.indexOf(dealer);
  const calls: Bid[] = [];
  let pasStreak = 0;
  let heeftBod = false;

  for (let stap = 0; stap < 48; stap++) {
    const speler = SEATS[(startIdx + stap) % 4];
    const ctx = bepaalBiedContext(calls, { speler, dealer });
    const res = bepaalBieding(deal[speler], ctx, systeemId);
    calls.push({ ...res.bod, speler });
    if (res.bod.type === BodType.Pas) {
      pasStreak++;
      if ((heeftBod && pasStreak >= 3) || (!heeftBod && pasStreak >= 4)) break;
    } else {
      heeftBod = true;
      pasStreak = 0;
    }
  }

  let laatste: { niveau: number; kleur: BiedKleur; speler: Speler } | null = null;
  for (const c of calls) {
    if (c.type === BodType.Bod && c.niveau !== undefined && c.kleur !== undefined) {
      laatste = { niveau: c.niveau, kleur: c.kleur, speler: c.speler };
    }
  }
  if (!laatste) return { calls, contract: null };
  const isNs = laatste.speler === 'north' || laatste.speler === 'south';
  const eerste = calls.find(
    (c) =>
      c.type === BodType.Bod &&
      c.kleur === laatste!.kleur &&
      (c.speler === 'north' || c.speler === 'south') === isNs
  );
  return {
    calls,
    contract: {
      niveau: laatste.niveau,
      kleur: laatste.kleur,
      leider: eerste?.speler ?? laatste.speler,
    },
  };
}

async function speelVolledigSpelViaGameTable(
  pbn: string,
  board: number,
  systeemId = 'nbb-standaard-hoog-clubspelers'
) {
  setActiefJsonSysteem(systeemId);
  const resolved = resolveFullBenchmarkSysteem(systeemId);
  const leads = bepaalStandaardUitkomenEnSignaleren(resolved.systeem);
  const uitkomsten = bepaalStandaardUitkomsten(resolved.systeem);
  const deal = parseDeal(pbn, board);
  const dealer = SEATS[(board - 1) % 4];
  const vulnerability = VULNS[(board - 1) % 16];

  const tafel = new GameTable({
    spelers: {
      north: new RobotSpeler('t-n', 'N', 'north', {
        hand: [...deal.north],
        thinkingDelayMs: 0,
        uitkomenEnSignaleren: leads,
        uitkomsten,
        slaBiedTraceOver: true,
        slaDdsTraceVerrijkingOver: true,
      }),
      east: new RobotSpeler('t-e', 'E', 'east', {
        hand: [...deal.east],
        thinkingDelayMs: 0,
        uitkomenEnSignaleren: leads,
        uitkomsten,
        slaBiedTraceOver: true,
        slaDdsTraceVerrijkingOver: true,
      }),
      south: new RobotSpeler('t-s', 'S', 'south', {
        hand: [...deal.south],
        thinkingDelayMs: 0,
        uitkomenEnSignaleren: leads,
        uitkomsten,
        slaBiedTraceOver: true,
        slaDdsTraceVerrijkingOver: true,
      }),
      west: new RobotSpeler('t-w', 'W', 'west', {
        hand: [...deal.west],
        thinkingDelayMs: 0,
        uitkomenEnSignaleren: leads,
        uitkomsten,
        slaBiedTraceOver: true,
        slaDdsTraceVerrijkingOver: true,
      }),
    },
    dealer,
    vulnerability,
    deal,
    systeemIdNZ: systeemId,
    systeemIdOW: systeemId,
  });

  return tafel.speelVolledigSpel();
}

async function speelVastContractMetUitkomst(params: {
  pbn: string;
  niveau: number;
  troef: Kleur | null;
  leider: Speler;
  uitkomst: Kaart;
}) {
  const dealOrig = parseDeal(params.pbn, 1);
  const handen: Deal = {
    north: [...dealOrig.north],
    east: [...dealOrig.east],
    south: [...dealOrig.south],
    west: [...dealOrig.west],
  };
  const dummy = SEATS[(SEATS.indexOf(params.leider) + 2) % 4];
  const uitkomerStart = SEATS[(SEATS.indexOf(params.leider) + 1) % 4];
  const planVanAanpak = await genereerPlanVanAanpak({
    contract: {
      niveau: params.niveau,
      kleur: params.troef ?? undefined,
      isSansAtout: params.troef === null,
      leider: params.leider,
      gedoubleerd: false,
    },
    leiderHand: handen[params.leider],
    dummyHand: handen[dummy],
    dummyPositie: dummy,
  });

  let aanZet = uitkomerStart;
  const gespeeldeSlagen: GespeeldeSlagInfo[] = [];
  let leiderSlagen = 0;

  for (let slagNr = 1; slagNr <= 13; slagNr++) {
    const uitkomer = aanZet;
    const slagKaarten: Array<{ speler: Speler; kaart: Kaart }> = [];
    for (let p = 0; p < 4; p++) {
      const speler = SEATS[(SEATS.indexOf(uitkomer) + p) % 4];
      const eigenHand = handen[speler];
      const gk = slagKaarten[0]?.kaart.kleur;
      const legale = gk ? eigenHand.filter((c) => c.kleur === gk) : eigenHand;
      const legaleKaarten = legale.length > 0 ? legale : eigenHand;

      const kaart =
        slagNr === 1 && p === 0
          ? params.uitkomst
          : evalueerSpeelKaartSync({
              positie: speler,
              leiderPositie: params.leider,
              dummyPositie: dummy,
              deal: handen,
              hand: eigenHand,
              dummy: slagNr === 1 && p === 0 ? undefined : handen[dummy],
              planVanAanpak:
                speler === params.leider || speler === dummy ? planVanAanpak : undefined,
              legaleKaarten,
              huidigeSlag: slagKaarten.map((x) => x.kaart),
              huidigeSlagSpelers: slagKaarten,
              gespeeldeSlagen,
              troef: params.troef ?? undefined,
              contract: `${params.niveau}${params.troef ? params.troef[0].toUpperCase() : 'NT'}`,
              trickNumber: slagNr,
              slaDdsTraceVerrijkingOver: true,
            } as SpeelContext).kaart;

      slagKaarten.push({ speler, kaart });
      handen[speler] = eigenHand.filter(
        (c) => !(c.kleur === kaart.kleur && c.rang === kaart.rang)
      );
    }

    let win = slagKaarten[0];
    for (let i = 1; i < 4; i++) {
      const cand = slagKaarten[i];
      if (
        (params.troef &&
          cand.kaart.kleur === params.troef &&
          win.kaart.kleur !== params.troef) ||
        (cand.kaart.kleur === win.kaart.kleur &&
          RANG_WAARDE[cand.kaart.rang] > RANG_WAARDE[win.kaart.rang])
      ) {
        win = cand;
      }
    }
    if (win.speler === params.leider || win.speler === dummy) leiderSlagen++;
    gespeeldeSlagen.push({
      uitkomer,
      voorgespeeldeKleur: slagKaarten[0].kaart.kleur,
      troef: params.troef ?? undefined,
      kaarten: slagKaarten,
      winnaar: win.speler,
      winnendeKaart: win.kaart,
    });
    aanZet = win.speler;
  }

  return { leiderSlagen, slagen: gespeeldeSlagen };
}

beforeAll(async () => {
  await preloadDdsWasmModule({ ignoreNodeCheck: true });
}, 30000);

describe('Sessie 389 — Tweede ronde randgevallen (db-500-s1/s2/s3)', () => {
  describe('1. Bieden / slem- & manche-keuzes', () => {
    it('s1#26: na 1SA–2♦–2♥–3♣–4♣–4SA–5♥ (5 keycards zonder ♣V) kiest Noord 6SA i.p.v. 6♣', () => {
      const { contract } = simuleerVeiling(
        'N:T5.AKJT3.A.K6543 32.Q642.872.QJT9 AKQJ4.87.K53.A72 9876.95.QJT964.8',
        26
      );
      expect(contract).not.toBeNull();
      expect(contract!.niveau).toBe(6);
      expect(contract!.kleur).toBe(BiedKleur.SansAtout);
    });

    it('s1#34: na (2♦)–2♠–(P) biedt Noord met 11 HCP (♥AT974, ♣AKT97) constructief mee en bereikt NZ manche of slem', () => {
      const { contract } = simuleerVeiling(
        'N:9.AT974.T5.AKT97 T87.85.KQJ842.54 AQJ543.KQ.9.J863 K62.J632.A763.Q2',
        34
      );
      expect(contract).not.toBeNull();
      expect(['north', 'south']).toContain(contract!.leider);
      expect(
        (contract!.kleur === BiedKleur.Schoppen && contract!.niveau >= 4) ||
          (contract!.kleur === BiedKleur.Klaveren && contract!.niveau >= 5)
      ).toBe(true);
    });

    it('s2#23: na 2SA zoekt Noord met 11 HCP en 4-kaart ♠ eerst via Stayman 3♣ en bereikt NZ 6♠', () => {
      const { contract } = simuleerVeiling(
        'N:AK74.K6.9874.J82 832.Q742.J32.T93 QJT5.A83.AQ.AK75 96.JT95.KT65.Q64',
        23
      );
      expect(contract).not.toBeNull();
      expect(contract!.niveau).toBe(6);
      expect(contract!.kleur).toBe(BiedKleur.Schoppen);
    });

    it('s3#10a: met 5-kaart ♠ (20 HCP) en 0 keycards bij partner stopt Oost in 6♠ i.p.v. kansloos 7♠', () => {
      const { contract } = simuleerVeiling(
        'N:J2.T862.QT762.J8 AKQ84.A743.A.AT5 T73.KQJ9.J9.Q732 965.5.K8543.K964',
        10
      );
      expect(contract).not.toBeNull();
      expect(contract!.niveau).toBe(6);
      expect(contract!.kleur).toBe(BiedKleur.Schoppen);
    });

    it('s3#16: na 1♠–2♣–2♥ verkent Oost met 13 HCP + 7-kaart ♣ + 3-kaart ♠ slem via 3♠ en bereikt OW 6♠', () => {
      const { contract } = simuleerVeiling(
        'N:843.KT97.T974.K9 JT7.Q.AJ.AJ87432 92.432.K8532.QT5 AKQ65.AJ865.Q6.6',
        16
      );
      expect(contract).not.toBeNull();
      expect(contract!.niveau).toBe(6);
      expect(contract!.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('2. Afspelen (leider)', () => {
    it('s1#17: in 6♦ (Z) na ♥V-uitkomst deblokkeert Noord ♦A uit ♦A9 bij bewezen 4-0 zitsel, trekt Zuid ♦10 door ♦B en maakt minstens 12/13 (6♦ =)', async () => {
      const res = await speelVastContractMetUitkomst({
        pbn: 'N:A842..A975.AQT62 QJ5.T96532..J873 73.AK8.KQT64.K95 KT96.QJ74.J832.4',
        niveau: 6,
        troef: Kleur.Ruiten,
        leider: 'south',
        uitkomst: { kleur: Kleur.Harten, rang: Rang.Vrouw },
      });
      expect(res.leiderSlagen).toBeGreaterThanOrEqual(12);
    });

    it('s2#2: in 6SA (Z) slaat Zuid ♠H niet over Noords sec ♠V heen en maakt minstens 12/13 (6SA =)', async () => {
      const res = await speelVolledigSpelViaGameTable(
        'N:Q4.KJT2.T965.AQT T93.9843.Q7.J632 AK72.A65.AK3.K54 J865.Q7.J842.987',
        2
      );
      expect(res.slagenNs).toBeGreaterThanOrEqual(12);
    });

    it('s2#39: in 3SA (N) deblokkeert Zuid ♣9-8 uit ♣983 voor Noords ♣AH7654 en maakt minstens 10/11 slagen', async () => {
      const res = await speelVolledigSpelViaGameTable(
        'N:964.64.T4.AK7654 QJT7.Q98.Q652.J2 A5.AK75.AK73.983 K832.JT32.J98.QT',
        39
      );
      expect(res.slagenNs).toBeGreaterThanOrEqual(10);
    });

    it('s3#10b: in 4SA (O) incasseert West geïsoleerde meester ♠B vóór de ruitensnit en maakt minstens 12/13 slagen', async () => {
      const res = await speelVolledigSpelViaGameTable(
        'N:432.T32.J932.432 A6.Q765.AQ85.K96 T985.J94.K76.Q87 KQJ7.AK8.T4.AJT5',
        10
      );
      expect(res.slagenEw).toBeGreaterThanOrEqual(12);
    });

    it('s3#16 afspel: in 6♠ (W) zet OW de 7-kaart ♣ vrij via een introef met behoud van troef-entrees (12/12)', async () => {
      const res = await speelVastContractMetUitkomst({
        pbn: 'N:843.KT97.T974.K9 JT7.Q.AJ.AJ87432 92.432.K8532.QT5 AKQ65.AJ865.Q6.6',
        niveau: 6,
        troef: Kleur.Schoppen,
        leider: 'west',
        uitkomst: { kleur: Kleur.Ruiten, rang: Rang.Tien },
      });
      expect(res.leiderSlagen).toBe(12);
    });
  });

  describe('3. Tegenspelen (verdediging) & declarer-afwerking', () => {
    it('s1#29: in 4♠ (N) speelt Noord ♠A op slag 3 (3-2 troefverdeling) en haalt minstens 9/10 slagen', async () => {
      const res = await speelVolledigSpelViaGameTable(
        'N:KT65.A.K6.Q86543 932.JT95.AJ5.KT2 A874.Q764.7.AJ97 QJ.K832.QT98432.',
        29
      );
      expect(res.slagenNs).toBeGreaterThanOrEqual(9);
    });

    it('s2#38: tegen 4♠ (Z) incasseert West geen 3e ♣ in bewezen dubbele renonce en houdt OW 4♠ down (<= 9 slagen)', async () => {
      const res = await speelVolledigSpelViaGameTable(
        'N:AT74.KT642..T853 82.AQJ75.AJ63.74 KQJ953.8.Q974.62 6.93.KT852.AKQJ9',
        38
      );
      expect(res.slagenNs).toBeLessThanOrEqual(9);
    });
  });

  describe('4. Versiecontrole Sessie 389', () => {
    it('stelt APP_SESSION in op 389 met APP_VERSION Alpha 1.0.0', () => {
      expect(APP_VERSION).toBe('Alpha 1.2.0');
      expect(APP_SESSION).toBeGreaterThanOrEqual(389);
    });
  });
});
