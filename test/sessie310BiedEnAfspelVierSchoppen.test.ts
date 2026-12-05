import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActiefJsonSysteem,
} from '../src/engine/biddingEngine';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { evalueerSpeelKaartSync } from '../src/engine/ai/playPipeline';
import { getCardPlayRuleById } from '../src/engine/play/cardPlayRuleCatalog';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';

type BiedingMetSpeler = Bieding & { speler: Speler };

const BOARD6_PBN =
  'N:9.Q753.JT98.KJ52 84.8642.AK73.874 K63.AJT.6542.QT9 AQJT752.K9.Q.A63';

const BRIDGE_TV_SYSTEEM: BiedSysteem = JSON.parse(
  fs.readFileSync(
    path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json'),
    'utf-8'
  )
) as BiedSysteem;

const ALLE_ZES_SYSTEMEN: ReadonlyArray<{ id: string; systeem: string | BiedSysteem }> = [
  { id: 'nbb-biedermeijer-groen', systeem: 'nbb-biedermeijer-groen' },
  { id: 'nbb-biedermeijer-blauw', systeem: 'nbb-biedermeijer-blauw' },
  { id: 'standaard-vijfkaart-hoog', systeem: 'standaard-vijfkaart-hoog' },
  { id: 'nbb-standaard-hoog-clubspelers', systeem: 'nbb-standaard-hoog-clubspelers' },
  { id: 'acol-standaard', systeem: 'acol-standaard' },
  { id: 'bridge-tv', systeem: BRIDGE_TV_SYSTEEM },
];

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function simuleerVolledigeVeiling(
  deal: Deal,
  dealer: Speler,
  systeem: string | BiedSysteem
): {
  calls: BiedingMetSpeler[];
  contract: { niveau: number; kleur: BiedKleur; leider: Speler } | null;
} {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(dealer);
  const calls: BiedingMetSpeler[] = [];
  let pasStreak = 0;
  let heeftBod = false;

  for (let stap = 0; stap < 40; stap++) {
    const sp = volgorde[(startIdx + stap) % 4];
    const ctx = bepaalBiedContext(calls, { speler: sp, dealer });
    const res = bepaalBieding(deal[sp], ctx, systeem);
    calls.push({ ...res.bod, speler: sp });
    if (res.bod.type === BodType.Pas) {
      pasStreak++;
      if ((heeftBod && pasStreak >= 3) || (!heeftBod && pasStreak >= 4)) break;
    } else {
      heeftBod = true;
      pasStreak = 0;
    }
  }

  let laatsteBod: { niveau: number; kleur: BiedKleur; speler: Speler } | null = null;
  for (const c of calls) {
    if (c.type === BodType.Bod && c.niveau !== undefined && c.kleur !== undefined) {
      laatsteBod = { niveau: c.niveau, kleur: c.kleur, speler: c.speler };
    }
  }
  if (!laatsteBod) return { calls, contract: null };

  const isNs = laatsteBod.speler === 'north' || laatsteBod.speler === 'south';
  const eersteInKleur = calls.find(
    (c) =>
      c.type === BodType.Bod &&
      c.kleur === laatsteBod.kleur &&
      (c.speler === 'north' || c.speler === 'south') === isNs
  );

  return {
    calls,
    contract: {
      niveau: laatsteBod.niveau,
      kleur: laatsteBod.kleur,
      leider: eersteInKleur?.speler ?? laatsteBod.speler,
    },
  };
}

describe('Sessie 310 (na alpha v0.302.0) — Bied- & Afspelregressie: 4♠ door West na 1♠ – 1SA en ♥ naar Heer', () => {
  const deal = parseDealFromPbn(BOARD6_PBN);

  const veilingTotWestRebid: BiedingMetSpeler[] = [
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Pas, speler: 'south' },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'east' },
    { type: BodType.Pas, speler: 'south' },
  ];

  it('1. Exacte PBN (Bord 6): na Pass – Pass – 1♠ – 1SA blijft West niet in 1SA steken maar bereikt OW 4♠ met West als leider in alle 6 systemen', () => {
    for (const { id, systeem } of ALLE_ZES_SYSTEMEN) {
      const ctx = bepaalBiedContext(veilingTotWestRebid, {
        speler: 'west',
        dealer: 'east',
      });
      const rebid = bepaalBieding(deal.west, ctx, systeem);
      expect(rebid.bod.type, `${id}: West mag niet passen op 1SA`).toBe(BodType.Bod);
      if (rebid.bod.type === BodType.Bod) {
        expect(rebid.bod.kleur, `${id}: West herbiedt ♠`).toBe(BiedKleur.Schoppen);
        expect(rebid.bod.niveau, `${id}: West springt naar 3♠ of direct 4♠`).toBeGreaterThanOrEqual(3);
      }
      expect(rebid.analyse.herkomst.regelId, `${id}: geen fallback`).not.toMatch(
        /^(law-18a-pas-fallback|forcing-vangnet-)/
      );

      const { contract } = simuleerVolledigeVeiling(deal, 'east', systeem);
      expect(contract, `${id}: eindcontract moet 4♠ door West zijn`).toEqual({
        niveau: 4,
        kleur: BiedKleur.Schoppen,
        leider: 'west',
      });
    }
  });

  it('2. Sterke 7-kaart met 14 HCP (inviterend 3♠ -> 4♠) en guardrails voor minimum 6-kaart (2♠) en zwakke antwoorder', () => {
    // 14 HCP met 7-kaart ♠ (♦Q vervangen door ♦5) -> West inviteert 3♠ (of 4♠), Oost (7 HCP + 2♠) maakt 4♠
    const west14Met7Schoppen: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];

    const ctxWest = bepaalBiedContext(veilingTotWestRebid, {
      speler: 'west',
      dealer: 'east',
    });
    const rebid14 = bepaalBieding(west14Met7Schoppen, ctxWest, 'standaard-vijfkaart-hoog');
    expect(rebid14.bod.type).toBe(BodType.Bod);
    if (rebid14.bod.type === BodType.Bod) {
      expect(rebid14.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(rebid14.bod.niveau).toBeGreaterThanOrEqual(3);
    }

    // Na 1♠ – Pas – 1SA – Pas – 3♠ – Pas neemt Oost (7 HCP, ♠84, ♦AK) aan naar 4♠
    const veilingNa3S: BiedingMetSpeler[] = [
      ...veilingTotWestRebid,
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
    ];
    const ctxOost = bepaalBiedContext(veilingNa3S, { speler: 'east', dealer: 'east' });
    const oostAccept = bepaalBieding(deal.east, ctxOost, 'standaard-vijfkaart-hoog');
    expect(oostAccept.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Schoppen,
    });

    // Guardrail A: minimum 6-kaart ♠ (13 HCP) blijft gewoon 2♠ herbieden
    const westMin6Schoppen: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const rebidMin = bepaalBieding(westMin6Schoppen, ctxWest, 'standaard-vijfkaart-hoog');
    expect(rebidMin.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
    });

    // Guardrail B: minimale 6 HCP antwoorder met singleton ♠ past op 3♠-invite
    const oostZwak6Hcp: Kaart[] = [
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Vier),
    ];
    const oostPas = bepaalBieding(oostZwak6Hcp, ctxOost, 'standaard-vijfkaart-hoog');
    expect(oostPas.bod.type).toBe(BodType.Pas);
  });

  it('3. Symmetrie voor 1♥ – 1SA (4♥ met 7-kaart 16 HCP, 3♥ met 6-kaart 17 HCP) en B16 drietalige dekking (NL/EN/FR)', () => {
    const veiling1H1SA: BiedingMetSpeler[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
    ];
    const ctxH = bepaalBiedContext(veiling1H1SA, { speler: 'west', dealer: 'west' });

    const west7Harten16: Kaart[] = [
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const r4h = bepaalBieding(west7Harten16, ctxH, 'standaard-vijfkaart-hoog');
    expect(r4h.bod).toMatchObject({ type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten });

    const west6Harten17: Kaart[] = [
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const r3h = bepaalBieding(west6Harten17, ctxH, 'standaard-vijfkaart-hoog');
    expect(r3h.bod).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten });

    const nieuweRegelIds = [
      'rebid-opener-eigen-4s-manche',
      'rebid-opener-eigen-3s-invite',
      'rebid-responder-accept-3s-na-1sa',
      'rebid-opener-eigen-4h-manche',
      'rebid-opener-eigen-3h-invite',
      'rebid-responder-accept-3h-na-1sa',
    ];
    const standaardSysteem = getActiefJsonSysteem();
    for (const regelId of nieuweRegelIds) {
      const nl = resolveBiddingRuleAndFamilyInfo(regelId, standaardSysteem, 'nl');
      const en = resolveBiddingRuleAndFamilyInfo(regelId, standaardSysteem, 'en');
      const fr = resolveBiddingRuleAndFamilyInfo(regelId, standaardSysteem, 'fr');
      expect(nl, `NL ontbreekt voor ${regelId}`).not.toBeNull();
      expect(en, `EN ontbreekt voor ${regelId}`).not.toBeNull();
      expect(fr, `FR ontbreekt voor ${regelId}`).not.toBeNull();
      expect(en!.ruleName).toContain('NT');
      expect(en!.ruleName).not.toContain('SA');
      expect(nl!.ruleName).toContain('SA');
      expect(fr!.ruleName).toContain('SA');
    }
  });

  it('4. Afspel-AI in 4♠ door West (Bord 6): na ♦A in slag 1 speelt dummy ♦H (met ♣-afworp) en kiest in slag 3 ♥ naar de Heer boven ♠-snit of zinloos introeven in lange hand', () => {
    const D = Kleur.Ruiten;
    const C = Kleur.Klaveren;
    const S = Kleur.Schoppen;
    const H = Kleur.Harten;

    // Na Slag 1: N:♦J, E:♦A, S:♦2, W:♦Q -> Oost (dummy) aan slag
    const east2 = deal.east.filter((c) => !(c.kleur === D && c.rang === Rang.Aas));
    const west2 = deal.west.filter((c) => !(c.kleur === D && c.rang === Rang.Vrouw));
    const north2 = deal.north.filter((c) => !(c.kleur === D && c.rang === Rang.Boer));
    const south2 = deal.south.filter((c) => !(c.kleur === D && c.rang === Rang.Twee));
    const slag1 = {
      kaarten: [
        { speler: 'north' as Speler, kaart: k(D, Rang.Boer) },
        { speler: 'east' as Speler, kaart: k(D, Rang.Aas) },
        { speler: 'south' as Speler, kaart: k(D, Rang.Twee) },
        { speler: 'west' as Speler, kaart: k(D, Rang.Vrouw) },
      ],
      winnaar: 'east' as Speler,
      winnendeKaart: k(D, Rang.Aas),
      voorgespeeldeKleur: D,
    };

    // Slag 2: Oost (dummy) incasseert vrije ♦H zodat West een klaveren kan afwerpen (geen ♦3-introef in lange hand!)
    const r2E = evalueerSpeelKaartSync({
      huidigeSlag: [],
      huidigeSlagSpelers: [],
      legaleKaarten: east2,
      troef: S,
      hand: east2,
      positie: 'east',
      dummy: east2,
      dummyPositie: 'east',
      leiderPositie: 'west',
      deal: { north: north2, east: east2, south: south2, west: west2 },
      gespeeldeSlagen: [slag1],
      contract: '4S',
      trickNumber: 2,
    });
    expect(r2E.kaart).toMatchObject(k(D, Rang.Heer));
    expect(r2E.trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');
    expect(getCardPlayRuleById(r2E.trace.matchedRuleId!, 'nl')).toBeDefined();
    expect(getCardPlayRuleById(r2E.trace.matchedRuleId!, 'en')).toBeDefined();
    expect(getCardPlayRuleById(r2E.trace.matchedRuleId!, 'fr')).toBeDefined();

    // Slag 2b: Op E:♦H, S:♦4 werpt West een klaveren af (♣3)
    const east3 = east2.filter((c) => !(c.kleur === D && c.rang === Rang.Heer));
    const south3 = south2.filter((c) => !(c.kleur === D && c.rang === Rang.Vier));
    const r2W = evalueerSpeelKaartSync({
      huidigeSlag: [k(D, Rang.Heer), k(D, Rang.Vier)],
      huidigeSlagSpelers: [
        { speler: 'east', kaart: k(D, Rang.Heer) },
        { speler: 'south', kaart: k(D, Rang.Vier) },
      ],
      legaleKaarten: west2,
      troef: S,
      hand: west2,
      positie: 'west',
      dummy: east3,
      dummyPositie: 'east',
      leiderPositie: 'west',
      deal: { north: north2, east: east3, south: south3, west: west2 },
      gespeeldeSlagen: [slag1],
      contract: '4S',
      trickNumber: 2,
    });
    expect(r2W.kaart.kleur).toBe(C);

    // Slag 3: Na E:♦H S:♦4 W:♣3 N:♦8 is Oost (dummy) voor het laatst aan slag:
    // kies ♥ naar Wests gedekte ♥H (maakt 4♠ direct als ♥A bij Zuid zit) in plaats van ♠-snit of ♦-introef!
    const west3 = west2.filter((c) => !(c.kleur === C && c.rang === Rang.Drie));
    const north3 = north2.filter((c) => !(c.kleur === D && c.rang === Rang.Acht));
    const slag2 = {
      kaarten: [
        { speler: 'east' as Speler, kaart: k(D, Rang.Heer) },
        { speler: 'south' as Speler, kaart: k(D, Rang.Vier) },
        { speler: 'west' as Speler, kaart: k(C, Rang.Drie) },
        { speler: 'north' as Speler, kaart: k(D, Rang.Acht) },
      ],
      winnaar: 'east' as Speler,
      winnendeKaart: k(D, Rang.Heer),
      voorgespeeldeKleur: D,
    };

    const r3E = evalueerSpeelKaartSync({
      huidigeSlag: [],
      huidigeSlagSpelers: [],
      legaleKaarten: east3,
      troef: S,
      hand: east3,
      positie: 'east',
      dummy: east3,
      dummyPositie: 'east',
      leiderPositie: 'west',
      deal: { north: north3, east: east3, south: south3, west: west3 },
      gespeeldeSlagen: [slag1, slag2],
      contract: '4S',
      trickNumber: 3,
    });
    expect(r3E.kaart.kleur).toBe(H);
    expect(r3E.trace.matchedRuleId).toBe('DEC_FINESSE');
    expect(getCardPlayRuleById(r3E.trace.matchedRuleId!, 'nl')).toBeDefined();
    expect(getCardPlayRuleById(r3E.trace.matchedRuleId!, 'en')).toBeDefined();
    expect(getCardPlayRuleById(r3E.trace.matchedRuleId!, 'fr')).toBeDefined();
  });
});
