import { describe, expect, it } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { Denominatie } from '../src/types/double-dummy';
import {
  isSlemContract,
  extraheerSlemNiveau,
  beoordeelSlemOverrule,
  bepaalSlemPimcBudget,
  evalueerSlemTroefVeiligheid,
  STANDAARD_SLEM_OPTIES,
} from '../src/engine/ai/slemAfspel';
import {
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { loadDdsWasmModule } from '../src/engine/wasm/ddsLoader';
import { buildCanonicalDdsPosition } from '../src/engine/dds/canonicalDdsPosition';
import { evaluateCanonicalPlayableCards } from '../src/engine/dds/canonicalDdsSolver';
import {
  getCardPlayRuleById,
  getCardPlayRuleCatalog,
} from '../src/engine/play/cardPlayRuleCatalog';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
const SEATS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const nextSeat = (s: Speler): Speler => SEATS[(SEATS.indexOf(s) + 1) % 4];
const partnerSeat = (s: Speler): Speler => SEATS[(SEATS.indexOf(s) + 2) % 4];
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
const RW: Record<Rang, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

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

interface SlemBordSpec {
  label: string;
  contract: string;
  troef?: Kleur;
  declarer: Speler;
  pbn: string;
  minSlagen: number;
}

const SLEM_BORDEN: readonly SlemBordSpec[] = [
  {
    label: 's1 #13 (6H Z)',
    contract: '6H',
    troef: Kleur.Harten,
    declarer: 'south',
    pbn: 'N:6.KT87.AQ765.AKJ QT92.32.JT92.Q42 A743.AQJ9.4.7653 KJ85.654.K83.T98',
    minSlagen: 12,
  },
  {
    label: 's1 #14 (7S O)',
    contract: '7S',
    troef: Kleur.Schoppen,
    declarer: 'east',
    pbn: 'N:96.T4.T864.K9832 AKQ53.AQ83.KQ2.A JT8.J975.J73.QJT 742.K62.A95.7654',
    minSlagen: 13,
  },
  {
    label: 's1 #17 (6D Z)',
    contract: '6D',
    troef: Kleur.Ruiten,
    declarer: 'south',
    pbn: 'N:A842..A975.AQT62 QJ5.T96532..J873 73.AK8.KQT64.K95 KT96.QJ74.J832.4',
    minSlagen: 12,
  },
  {
    label: 's1 #18 (7S O)',
    contract: '7S',
    troef: Kleur.Schoppen,
    declarer: 'east',
    pbn: 'N:J.K932.KT987.Q32 AQ873.Q6.AQJ.AT4 92.JT854.5432.98 KT654.A7.6.KJ765',
    minSlagen: 13,
  },
  {
    label: 's1 #29 (6S O)',
    contract: '6S',
    troef: Kleur.Schoppen,
    declarer: 'east',
    pbn: 'N:43.AJT8754.4.K64 KQJT65.K6.AJ65.5 2.Q932.QT82.QJT8 A987..K973.A9732',
    minSlagen: 11,
  },
  {
    label: 's2 #2 (6SA Z)',
    contract: '6NT',
    declarer: 'south',
    pbn: 'N:Q4.KJT2.T965.AQT T93.9843.Q7.J632 AK72.A65.AK3.K54 J865.Q7.J842.987',
    minSlagen: 12,
  },
  {
    label: 's2 #10 (6SA Z)',
    contract: '6NT',
    declarer: 'south',
    pbn: 'N:K93.AT7.QJ92.Q65 765.Q984.54.JT97 AQT4.KJ5.AKT.A43 J82.632.8763.K82',
    minSlagen: 12,
  },
  {
    label: 's2 #14 (6D Z)',
    contract: '6D',
    troef: Kleur.Ruiten,
    declarer: 'south',
    pbn: 'N:A862..QJ5.AQJ942 973.QT95.864.T63 J4.AKJ73.AKT72.7 KQT5.8642.93.K85',
    minSlagen: 12,
  },
  {
    label: 's2 #17 (6SA O)',
    contract: '6NT',
    declarer: 'east',
    pbn: 'N:8763.97.763.JT95 AK4.AK43.Q5.A876 T92.QJT82.KT2.32 QJ5.65.AJ984.KQ4',
    minSlagen: 12,
  },
  {
    label: 's2 #28 (6SA Z)',
    contract: '6NT',
    declarer: 'south',
    pbn: 'N:AKQT.86.AQJ.AKQ8 972.JT92.T985.62 J53.AQ74.K62.754 864.K53.743.JT93',
    minSlagen: 11,
  },
  {
    label: 's3 #21 (6SA N)',
    contract: '6NT',
    declarer: 'north',
    pbn: 'N:KT8.AQJ95.KJ9.K3 A97.T864.Q52.T54 QJ.K73.AT6.AQJ82 65432.2.8743.976',
    minSlagen: 12,
  },
];

function speelSlemBord(spec: SlemBordSpec): { declSlagen: number; ddsSlagen: number } {
  const deal = parsePbnDeal(spec.pbn);
  const handen: Record<Speler, Kaart[]> = {
    north: [...deal.north],
    east: [...deal.east],
    south: [...deal.south],
    west: [...deal.west],
  };
  const dummy = partnerSeat(spec.declarer);
  const denom: Denominatie = spec.troef ?? 'sans_atout';
  let uitkomer = nextSeat(spec.declarer);
  const gespeeld: GespeeldeSlagInfo[] = [];
  let declSlagen = 0;

  const ev0 = evaluateCanonicalPlayableCards(
    buildCanonicalDdsPosition({
      deal: handen,
      troef: denom,
      declarer: spec.declarer,
      aanZet: uitkomer,
      huidigeSlag: [],
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
    })
  );
  const ddsSlagen = Math.min(...ev0.cards.map((c) => c.declarerTricks ?? 13));

  for (let t = 1; t <= 13; t++) {
    const slag: Kaart[] = [];
    const slagSp: { speler: Speler; kaart: Kaart }[] = [];
    let sp = uitkomer;

    for (let i = 0; i < 4; i++) {
      const hand = handen[sp];
      const voor = slag[0]?.kleur;
      const inKl = voor ? hand.filter((c) => c.kleur === voor) : [];
      const legaal = inKl.length > 0 ? inKl : hand;
      const res = evalueerSpeelKaartSync({
        positie: sp,
        leiderPositie: spec.declarer,
        dummyPositie: dummy,
        deal: handen,
        hand,
        dummy: handen[dummy],
        legaleKaarten: legaal,
        huidigeSlag: slag,
        huidigeSlagSpelers: slagSp,
        gespeeldeSlagen: gespeeld,
        troef: spec.troef,
        contract: spec.contract,
        trickNumber: t,
      });
      slag.push(res.kaart);
      slagSp.push({ speler: sp, kaart: res.kaart });
      handen[sp] = hand.filter(
        (c) => !(c.kleur === res.kaart.kleur && c.rang === res.kaart.rang)
      );
      sp = nextSeat(sp);
    }

    const leadSuit = slag[0].kleur;
    let win = slagSp[0];
    for (const e of slagSp) {
      const eTr = Boolean(spec.troef && e.kaart.kleur === spec.troef);
      const wTr = Boolean(spec.troef && win.kaart.kleur === spec.troef);
      if (eTr && !wTr) win = e;
      else if (
        eTr === wTr &&
        e.kaart.kleur === win.kaart.kleur &&
        RW[e.kaart.rang] > RW[win.kaart.rang]
      ) {
        win = e;
      }
    }
    if (win.speler === spec.declarer || win.speler === dummy) declSlagen++;
    gespeeld.push({
      winnaar: win.speler,
      winnendeKaart: win.kaart,
      voorgespeeldeKleur: leadSuit,
      troef: spec.troef,
      kaarten: slagSp,
      uitkomer,
    });
    uitkomer = win.speler;
  }

  return { declSlagen, ddsSlagen };
}

describe('Sessie 372 — Slem-afspel Analyse & Verbetering (6- en 7-niveau)', () => {
  describe('1. Strikte slem-scope & budgettering', () => {
    it('herkent uitsluitend 6- en 7-contracten als slem en laat deelscores/manches ongemoeid', () => {
      expect(isSlemContract({ contract: '6S' })).toBe(true);
      expect(isSlemContract({ contract: '6♥' })).toBe(true);
      expect(isSlemContract({ contract: '6SA' })).toBe(true);
      expect(isSlemContract({ contract: '7NTX' })).toBe(true);
      expect(extraheerSlemNiveau({ contract: '7♠' })).toBe(7);
      expect(extraheerSlemNiveau({ contract: '6♦' })).toBe(6);

      expect(isSlemContract({ contract: '1NT' })).toBe(false);
      expect(isSlemContract({ contract: '3SA' })).toBe(false);
      expect(isSlemContract({ contract: '4♠' })).toBe(false);
      expect(isSlemContract({ contract: '5♣' })).toBe(false);
      expect(extraheerSlemNiveau({ contract: '4♥' })).toBeNull();
    });

    it('hanteert ruisluwe drempels in slag 2-3, contractkans-primair in middenspel en strakke sturing in eindspel', () => {
      // Slag 2–3: gelijke contractkans + slagruis mag NIET overrulen (voorkomt s1 #18 T2 ruis)
      expect(
        beoordeelSlemOverrule({
          trickNumber: 2,
          slemNiveau: 7,
          kansVoordeel: 0,
          slagVoordeel: 0.5,
        })
      ).toBe(false);

      // Slag 3: duidelijke contractkanswinst mag wél overrulen
      expect(
        beoordeelSlemOverrule({
          trickNumber: 3,
          slemNiveau: 6,
          kansVoordeel: 0.25,
          slagVoordeel: 0.2,
        })
      ).toBe(true);

      // Middenspel (slag 5, bijv. s1 #14 7♠): +26% contractkans (+0.26 slag) -> overrule!
      expect(
        beoordeelSlemOverrule({
          trickNumber: 5,
          slemNiveau: 7,
          kansVoordeel: 0.26,
          slagVoordeel: 0.26,
        })
      ).toBe(true);

      // Eindspel (slag 10): +0.18 slag bij gelijke kans -> overrule!
      expect(
        beoordeelSlemOverrule({
          trickNumber: 10,
          slemNiveau: 6,
          kansVoordeel: 0,
          slagVoordeel: 0.18,
        })
      ).toBe(true);

      // Adaptief tijd- en wereldbudget
      const b3 = bepaalSlemPimcBudget(3, STANDAARD_SLEM_OPTIES);
      const b6 = bepaalSlemPimcBudget(6, STANDAARD_SLEM_OPTIES);
      const b10 = bepaalSlemPimcBudget(10, STANDAARD_SLEM_OPTIES);
      expect(b3.aantalWerelden).toBeLessThanOrEqual(b6.aantalWerelden);
      expect(b10.maxTijdMs).toBeLessThanOrEqual(b3.maxTijdMs);
    });
  });

  describe('2. Slem-troefveiligheid (SLAM_TRUMP_SAFETY)', () => {
    it('kiest bij 7♠ met 10-kaart troeffit en uitstaande troeven eerst troefcontrole i.p.v. vroege zijkleursnit (s1 #18)', () => {
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const ctx: SpeelContext = {
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        hand: oostHand,
        dummy: westDummy,
        legaleKaarten: oostHand,
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        troef: Kleur.Schoppen,
        contract: '7S',
        trickNumber: 4,
        gespeeldeSlagen: [],
      };

      const res = evalueerSlemTroefVeiligheid(
        ctx,
        'DECLARER',
        k(Kleur.Klaveren, Rang.Vier),
        'DEC_FINESSE'
      );
      expect(res).toBeDefined();
      expect(res!.kaart.kleur).toBe(Kleur.Schoppen);
      expect(res!.regelId).toBe('SLAM_TRUMP_SAFETY');
    });
  });

  describe('3. End-to-end verbetering op de 11 gediagnosticeerde slemborden (WASM DDS)', () => {
    it('verbetert het slem-afspel substantieel op de 11 benchmark-slems (totaal >= 132/138, 7♠ #14 & #18 gehaald)', async () => {
      await loadDdsWasmModule({ ignoreNodeCheck: true });

      let totaalBehaald = 0;
      let totaalDds = 0;
      const resultaten: Record<string, { declSlagen: number; ddsSlagen: number }> = {};

      for (const bord of SLEM_BORDEN) {
        const res = speelSlemBord(bord);
        totaalBehaald += res.declSlagen;
        totaalDds += res.ddsSlagen;
        resultaten[bord.label] = res;
      }

      // Belangrijkste individuele slem-doorbraken
      expect(resultaten['s1 #14 (7S O)'].declSlagen).toBe(13);
      expect(resultaten['s1 #18 (7S O)'].declSlagen).toBe(13);
      expect(resultaten['s2 #2 (6SA Z)'].declSlagen).toBeGreaterThanOrEqual(12);
      expect(resultaten['s2 #10 (6SA Z)'].declSlagen).toBe(12);
      expect(resultaten['s2 #14 (6D Z)'].declSlagen).toBeGreaterThanOrEqual(12);
      expect(resultaten['s2 #17 (6SA O)'].declSlagen).toBeGreaterThanOrEqual(12);
      expect(resultaten['s3 #21 (6SA N)'].declSlagen).toBeGreaterThanOrEqual(12);

      // Totale winst t.o.v. Alpha 0.371 baseline (122/138 -> >= 132/138)
      expect(totaalDds).toBe(138);
      expect(totaalBehaald).toBeGreaterThanOrEqual(132);
    }, 30000);
  });

  describe('4. Drietalige registratie in CARD_PLAY_RULE_CATALOG (NL / EN / FR — B16)', () => {
    const nieuweRegels = ['SLAM_PIMC_PLAN_OPTIMAL', 'SLAM_TRUMP_SAFETY'] as const;

    it('registreert de nieuwe slemregels volledig en onderscheidend in NL, EN en FR', () => {
      for (const id of nieuweRegels) {
        const nl = getCardPlayRuleById(id, 'nl');
        const en = getCardPlayRuleById(id, 'en');
        const fr = getCardPlayRuleById(id, 'fr');

        expect(nl, `${id} ontbreekt in NL`).toBeDefined();
        expect(en, `${id} ontbreekt in EN`).toBeDefined();
        expect(fr, `${id} ontbreekt in FR`).toBeDefined();

        expect(nl!.status).toBe('implemented');
        expect(nl!.implementedSession).toBe(372);
        expect(en!.name).not.toBe(nl!.name);
        expect(fr!.name).not.toBe(nl!.name);
        expect(en!.description).not.toBe(nl!.description);
        expect(fr!.description).not.toBe(nl!.description);
      }

      expect(getCardPlayRuleCatalog('en').length).toBe(getCardPlayRuleCatalog('nl').length);
      expect(getCardPlayRuleCatalog('fr').length).toBe(getCardPlayRuleCatalog('nl').length);
    });
  });
});
