import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding, parseJsonBodNaarBieding } from '../src/engine/biddingEngine';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding, type Speler } from '../src/types/bidding';
import type { Hand } from '../src/types/cards';

const NBB_HOOG = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
const SPELERS: Speler[] = ['north', 'east', 'south', 'west'];

function maakContext(
  seq: string[],
  opener: Speler = 'north',
  kwetsbaarheid: BiedContext['kwetsbaarheid'] = { wij: false, zij: false }
): BiedContext {
  let idx = SPELERS.indexOf(opener);
  const biedverloop: Bieding[] = seq.map((code) => {
    const speler = SPELERS[idx % 4]!;
    idx++;
    return { ...parseJsonBodNaarBieding(code), speler };
  });
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid,
    speler: SPELERS[idx % 4]!,
  };
}

function bodCode(b: Bieding): string {
  if (b.type === BodType.Pas) return 'PAS';
  if (b.type === BodType.Double) return 'X';
  if (b.type === BodType.Redouble) return 'XX';
  if (b.isSansAtout || b.kleur === BiedKleur.SansAtout) return `${b.niveau}SA`;
  const letter: Record<string, string> = {
    klaveren: 'C',
    ruiten: 'D',
    harten: 'H',
    schoppen: 'S',
  };
  return `${b.niveau}${letter[b.kleur!]}`;
}

function simuleerVeiling(
  pbnDeal: string,
  dealer: Speler,
  systeem = NBB_HOOG
): { calls: string[]; regelIds: string[]; laatsteBod: string | null } {
  const parts = pbnDeal.replace(/^[NESW]:/, '').trim().split(/\s+/);
  const hands: Record<Speler, Hand> = {
    north: parseHandNaarKaarten(parts[0]!),
    east: parseHandNaarKaarten(parts[1]!),
    south: parseHandNaarKaarten(parts[2]!),
    west: parseHandNaarKaarten(parts[3]!),
  };
  const biedverloop: Bieding[] = [];
  const calls: string[] = [];
  const regelIds: string[] = [];
  let idx = SPELERS.indexOf(dealer);
  let passes = 0;
  let laatsteBod: string | null = null;

  while (biedverloop.length < 36) {
    const speler = SPELERS[idx]!;
    const res = bepaalBieding(
      hands[speler],
      {
        biedverloop,
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        kwetsbaarheid: { wij: false, zij: false },
        speler,
      },
      systeem
    );
    const code = bodCode(res.bod);
    calls.push(code);
    regelIds.push(res.analyse.herkomst?.regelId ?? 'fallback');
    biedverloop.push({ ...res.bod, speler });
    if (res.bod.type === BodType.Pas) {
      passes++;
      if ((biedverloop.length >= 4 && passes >= 3) || passes === 4) break;
    } else {
      passes = 0;
      if (res.bod.type === BodType.Bod) {
        laatsteBod = code;
      }
    }
    idx = (idx + 1) % 4;
  }
  return { calls, regelIds, laatsteBod };
}

describe('Sessie 359 — Gerichte biedronde: manches, slems & overboden contracten', () => {
  describe('1. Opener accepteert/onderzoekt na 1m – 1x – 1♥/1♠ – 2SA (db1 #19)', () => {
    it('laat opener met 19 HCP en 6-kaart ♦ (AQ54.A7.AKQT98.5) niet passen op 2SA maar slempoging 4♦ bieden', () => {
      const zuid = parseHandNaarKaarten('AQ54.A7.AKQT98.5');
      const ctx = maakContext(['PAS', 'PAS', '1D', 'PAS', '1H', 'PAS', '1S', 'PAS', '2SA', 'PAS'], 'north');
      const res = bepaalBieding(zuid, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('4D');
      expect(res.analyse.herkomst?.regelId).toBe('rebid-opener-slam-4d-na-1d-2sa');
    });

    it('accepteert na 1♣ – 1♦ – 1♥ – 2SA met 15 HCP (zonder 6-krt minor) naar 3SA en past met 12 HCP', () => {
      const opener15 = parseHandNaarKaarten('AT3.KQ64.84.AJ92');
      const opener12 = parseHandNaarKaarten('KT3.QJ64.84.AJ92');
      const ctx = maakContext(['1C', 'PAS', '1D', 'PAS', '1H', 'PAS', '2SA', 'PAS'], 'north');
      expect(bodCode(bepaalBieding(opener15, ctx, NBB_HOOG).bod)).toBe('3SA');
      expect(bodCode(bepaalBieding(opener12, ctx, NBB_HOOG).bod)).toBe('PAS');
    });

    it('bereikt op 1♦ – 1♥ – 1♠ – 2SA – 4♦ met 4-krt ♦ en 11 HCP bij antwoorder via 4SA RKCB een ruitenslem', () => {
      const noord = parseHandNaarKaarten('K97.K865.J543.A4');
      const ctx = maakContext(
        ['PAS', 'PAS', '1D', 'PAS', '1H', 'PAS', '1S', 'PAS', '2SA', 'PAS', '4D', 'PAS'],
        'north'
      );
      const res = bepaalBieding(noord, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('4SA');
      expect(res.analyse.herkomst?.regelId).toBe('rebid-responder-4sa-rkcb-na-4m-slam');
    });
  });

  describe('2. Informatiedoublet op zwakke 2: 3SA met 4-kaart hoog en stopper (db2 #12)', () => {
    it('kiest 3SA (niet 4♥ op mogelijke 4-3 fit) met A4.KQ84.83.K9543 na 2♠ – X – Pas', () => {
      const zuid = parseHandNaarKaarten('A4.KQ84.83.K9543');
      const ctx = maakContext(['2S', 'X', 'PAS'], 'west');
      const res = bepaalBieding(zuid, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('3SA');
      expect(res.analyse.herkomst?.regelId).toBe('info-double-antwoord-na-2x-3sa');
    });

    it('blijft wel 4♥ bieden zonder ♠-stopper (43.KQ84.K3.K9543) of met 5-kaart ♥ (A4.KQ843.83.K954)', () => {
      const zonderStop = parseHandNaarKaarten('43.KQ84.K3.K9543');
      const vijfHarten = parseHandNaarKaarten('A4.KQ843.83.K954');
      const ctx = maakContext(['2S', 'X', 'PAS'], 'west');
      expect(bodCode(bepaalBieding(zonderStop, ctx, NBB_HOOG).bod)).toBe('4H');
      expect(bodCode(bepaalBieding(vijfHarten, ctx, NBB_HOOG).bod)).toBe('4H');
    });
  });

  describe('3. RKCB 5SA Herenvraag & 7♠ na 5♠ (2 kc + ♠V) op db2 #6', () => {
    it('stelt met 17 HCP, 3 keycards en alle 5 keycards + ♠V bevestigd (5♠) direct 5SA Herenvraag i.p.v. 6♠', () => {
      const west = parseHandNaarKaarten('A653.AQJ2.K76.A8');
      const ctx = maakContext(
        ['1C', 'PAS', '1H', 'PAS', '1S', 'PAS', '2D', 'PAS', '2SA', 'PAS', '3S', 'PAS', '4C', 'PAS', '4SA', 'PAS', '5S', 'PAS'],
        'east'
      );
      const res = bepaalBieding(west, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('5SA');
      expect(res.analyse.herkomst?.regelId).toBe('rkcb-5sa-heren-vraag');
    });

    it('biedt 7♠ na 5SA – 6♦ (1 buitenheer) met ♦H + ♥AV en rondt met 6♣ (0 buitenheren) af in 6♠', () => {
      const west = parseHandNaarKaarten('A653.AQJ2.K76.A8');
      const ctx6d = maakContext(
        ['1C', 'PAS', '1H', 'PAS', '1S', 'PAS', '2D', 'PAS', '2SA', 'PAS', '3S', 'PAS', '4C', 'PAS', '4SA', 'PAS', '5S', 'PAS', '5SA', 'PAS', '6D', 'PAS'],
        'east'
      );
      const res7s = bepaalBieding(west, ctx6d, NBB_HOOG);
      expect(bodCode(res7s.bod)).toBe('7S');
      expect(res7s.analyse.herkomst?.regelId).toBe('rkcb-7s-na-5sa-heren');

      const ctx6c = maakContext(
        ['1C', 'PAS', '1H', 'PAS', '1S', 'PAS', '2D', 'PAS', '2SA', 'PAS', '3S', 'PAS', '4C', 'PAS', '4SA', 'PAS', '5S', 'PAS', '5SA', 'PAS', '6C', 'PAS'],
        'east'
      );
      expect(bodCode(bepaalBieding(west, ctx6c, NBB_HOOG).bod)).toBe('6S');
    });
  });

  describe('4. Vierde kleur forcing 1♣ – 1♦ – 1♠ – 2♥ (db1 #17) en 1♥ – 1♠ – 2♣ – 2♦ – 2♥ (db1 #26)', () => {
    it('biedt op 1♣ – 1♦ – 1♠ – 2♥ met 4+ ♦ bij opener 3♦ (mancheforcing, geen vangnet) en bereikt met antwoorder een ruitenslem', () => {
      const noord = parseHandNaarKaarten('AK54..T832.AJT74');
      const ctx = maakContext(['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS'], 'north');
      const res = bepaalBieding(noord, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('3D');
      expect(res.analyse.herkomst?.regelId).toBe('fsf-opener-3d-na-1c-1d-1s-2h');

      const veiling = simuleerVeiling(
        'N:AK54..T832.AJT74 T762.KQT5.64.932 Q83.842.AKQJ7.K6 J9.AJ9763.95.Q85',
        'north'
      );
      expect(veiling.calls).toContain('4SA');
      expect(veiling.laatsteBod).toBe('6D');
    });

    it('biedt op 1♥ – 1♠ – 2♣ – 2♦ – 2♥ met 17 HCP evenwichtig kwantitatief 4SA waarna 15 HCP naar 6SA gaat en 12 HCP past', () => {
      const zuid17 = parseHandNaarKaarten('AKQJ4.87.K53.A72');
      const ctxResp = maakContext(['1H', 'PAS', '1S', 'PAS', '2C', 'PAS', '2D', 'PAS', '2H', 'PAS'], 'north');
      const resResp = bepaalBieding(zuid17, ctxResp, NBB_HOOG);
      expect(bodCode(resResp.bod)).toBe('4SA');
      expect(resResp.analyse.herkomst?.regelId).toBe('fsf-resp-4sa-kwant-na-1h-1s-2c-2d-2h');

      const noord15 = parseHandNaarKaarten('T3.AKJ62.Q8.KQ64');
      const noord12 = parseHandNaarKaarten('T3.KQJ62.Q2.KJ64');
      const ctxOp = maakContext(['1H', 'PAS', '1S', 'PAS', '2C', 'PAS', '2D', 'PAS', '2H', 'PAS', '4SA', 'PAS'], 'north');
      expect(bodCode(bepaalBieding(noord15, ctxOp, NBB_HOOG).bod)).toBe('6SA');
      expect(bodCode(bepaalBieding(noord12, ctxOp, NBB_HOOG).bod)).toBe('PAS');
    });
  });

  describe('5. Volgbieden: 8-5 monster springt naar 4♠ na 1♣ – 1♠ – Pas – 2♥ – Pas (db3 #19)', () => {
    it('laat West met QJT98742..AKQ83. na Pas – Pas – 1♣ – 1♠ – Pas – 2♥ – Pas direct 4♠ bieden', () => {
      const west = parseHandNaarKaarten('QJT98742..AKQ83.');
      const ctx = maakContext(['PAS', 'PAS', '1C', '1S', 'PAS', '2H', 'PAS'], 'north');
      const res = bepaalBieding(west, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('4S');
      expect(res.analyse.herkomst?.regelId).toBe('overcall-rebid-eigen-4s-monster');
    });
  });

  describe('6. Volledige meertaligheid (NL / EN / FR) op alle nieuwe en aangepaste S359-regels (Protocol B16)', () => {
    const s359Ids = [
      'rebid-opener-accept-2sa-3sa',
      'rebid-opener-pas-2sa-min',
      'rebid-opener-slam-4d-na-1d-2sa',
      'rebid-opener-slam-4c-na-1c-2sa',
      'rebid-responder-4sa-rkcb-na-4m-slam',
      'info-double-antwoord-na-2x-4h',
      'info-double-antwoord-na-2x-4s',
      'rkcb-5sa-heren-vraag',
      'rkcb-7s-na-5sa-heren',
      'rkcb-7h-na-5sa-heren',
      'fsf-opener-3d-na-1c-1d-1s-2h',
      'fsf-resp-4sa-rkcb-na-1c-1d-1s-2h-3d',
      'fsf-resp-3sa-na-1c-1d-1s-2h-3d',
      'fsf-resp-5d-na-1c-1d-1s-2h-3d',
      'fsf-resp-4sa-kwant-na-1h-1s-2c-2d-2h',
      'fsf-opener-accept-4sa-6sa-na-2h',
      'fsf-opener-pas-4sa-na-2h',
      'overcall-rebid-eigen-4s-monster',
      'overcall-rebid-eigen-4h-monster',
    ];

    it('heeft niet-lege NL, EN en FR vertalingen zonder SA-lek in EN', () => {
      for (const id of s359Ids) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        expect(typeof regel!.naam, `${id}.naam moet meertalig object zijn`).toBe('object');
        expect(typeof regel!.beschrijving, `${id}.beschrijving moet meertalig object zijn`).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(naam[taal]?.trim().length, `${id}.naam.${taal}`).toBeGreaterThan(0);
          expect(beschr[taal]?.trim().length, `${id}.beschrijving.${taal}`).toBeGreaterThan(0);
        }
        expect(naam.en, `${id}.naam.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en, `${id}.beschrijving.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
