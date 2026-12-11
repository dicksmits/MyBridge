import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding, parseJsonBodNaarBieding } from '../src/engine/biddingEngine';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding, type Speler } from '../src/types/bidding';
import type { Hand } from '../src/types/cards';

const NBB_HOOG = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
const BIEDERMEIJER = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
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

function vraagBodCode(
  pbnHand: string,
  seq: string[],
  opener: Speler = 'north',
  systeem = NBB_HOOG
): { bod: string; regelId?: string } {
  const hand: Hand = parseHandNaarKaarten(pbnHand);
  const ctx = maakContext(seq, opener);
  const res = bepaalBieding(hand, ctx, systeem);
  return { bod: bodCode(res.bod), regelId: res.analyse?.herkomst?.regelId };
}

describe('Sessie 352 — Overboden contracten & slembalans in het bieden', () => {
  describe('1. Checkback Stayman 2♣ opener-antwoorden & NMF 4-kaart eigen-kleur guard', () => {
    it('toont 3-kaart ♠-steun (2♠) na 1♣ – 1♠ – 1SA – 2♣ i.p.v. 2♦-ontkenning (db2 #9)', () => {
      const opener = vraagBodCode(
        'JT7.K3.AKJ7.J643',
        ['1C', 'PAS', '1S', 'PAS', '1SA', 'PAS', '2C', 'PAS'],
        'east'
      );
      expect(opener.bod).toBe('2S');
      expect(opener.regelId).toBe('club-checkback-opener-2s-steun');
    });

    it('toont 3-kaart ♥-steun (2♥) en ongeboden 4-kaart ♠/♥ na Checkback 2♣ in NBB Standaard Hoog', () => {
      const steun2h = vraagBodCode(
        'Q6.JT7.AKJ7.J643',
        ['1C', 'PAS', '1H', 'PAS', '1SA', 'PAS', '2C', 'PAS'],
        'east'
      );
      expect(steun2h.bod).toBe('2H');
      expect(steun2h.regelId).toBe('club-checkback-opener-2h-steun');

      const vierSna1H = vraagBodCode(
        'KJ74.Q6.AJ73.J64',
        ['1C', 'PAS', '1H', 'PAS', '1SA', 'PAS', '2C', 'PAS'],
        'east'
      );
      expect(vierSna1H.bod).toBe('2S');
      expect(vierSna1H.regelId).toBe('club-checkback-opener-2s-4krt-na-1h');

      const vierHna1S = vraagBodCode(
        'Q6.KJ74.AJ73.J64',
        ['1C', 'PAS', '1S', 'PAS', '1SA', 'PAS', '2C', 'PAS'],
        'east'
      );
      expect(vierHna1S.bod).toBe('2H');
      expect(vierHna1S.regelId).toBe('club-checkback-opener-2h-4krt-na-1s');
    });

    it('vraagt geen NMF 2♦/2♣ met alleen 4-kaart eigen hoge kleur na 1♣/1♦ – 1♥ – 1SA (db2 #12)', () => {
      const resp = vraagBodCode(
        'A4.KQ84.83.K9543',
        ['1C', 'PAS', '1H', 'PAS', '1SA', 'PAS'],
        'south',
        BIEDERMEIJER
      );
      expect(resp.regelId).not.toBe('nmf-2d-na-1c-1m-1sa');
      expect(resp.bod).toBe('3SA');
    });
  });

  describe('2. RKCB 4SA-drempel na inviterende 3♥/3♠ & sprong-herhaling', () => {
    it('biedt gedisciplineerd 4♠ i.p.v. 4SA RKCB met 16 HCP na inviterende 1♣ – 1♥ – 1♠ – 3♠ (s325 #23)', () => {
      const res = vraagBodCode(
        'KJ95.A4.Q6.AQJT5',
        ['1C', 'PAS', '1H', 'PAS', '1S', 'PAS', '3S', 'PAS'],
        'south'
      );
      expect(res.regelId).not.toBe('rkcb-4sa-vraag-vervolg');
      expect(res.bod).toBe('4S');
    });

    it('biedt geen 4SA RKCB na 1♥ – 1♠ – 3♣ – 3♠ (minimumherhaling) met 19 HCP', () => {
      const res = vraagBodCode(
        'AK4.AKQ73.6.KQ72',
        ['1H', 'PAS', '1S', 'PAS', '3C', 'PAS', '3S', 'PAS'],
        'north'
      );
      expect(res.regelId).not.toBe('rkcb-4sa-vraag-vervolg');
      expect(res.bod).toBe('4S');
    });

    it('behoudt 4SA RKCB met 15+ HCP na een controlebod (cuebid) op 4-niveau', () => {
      const res = vraagBodCode(
        'KQ84.AK4.Q92.AT3',
        ['1C', 'PAS', '1S', 'PAS', '2S', 'PAS', '4C', 'PAS', '4D', 'PAS'],
        'north'
      );
      expect(res.bod).toBe('4SA');
      expect(res.regelId).toBe('rkcb-4sa-vraag-vervolg');
    });
  });

  describe('3. Jacoby 2SA afscherming tegen Unusual 2SA van tegenpartij (s324 #19)', () => {
    it('vuurt jacoby-resp-4h-signoff nooit na 1♥ – (2SA Unusual) – PAS – (3♣)', () => {
      const res = vraagBodCode(
        'AT63.AQT542.A74.',
        ['1H', '2SA', 'PAS', '3C'],
        'north'
      );
      expect(res.regelId).not.toBe('jacoby-resp-4h-signoff');
      expect(res.regelId?.startsWith('jacoby-')).toBe(false);
    });

    it('steunt partners 1♥ competitief naar 3♥ na 1♥ – (2SA Unusual) met 4+ ♥ en 7–11 HCP', () => {
      const res = vraagBodCode(
        'KJ9.KJ76.52.9654',
        ['1H', '2SA'],
        'north'
      );
      expect(res.bod).toBe('3H');
    });
  });

  describe('4. 1♣ – (1♦) volgbod-bescherming (db1 #38) & forcing-vangnet bij 2e kleur', () => {
    it('laat vkh-rebid-opener-1s-na-1c-1d niet vuren op antwoorder na 1♣ – (1♦) (db1 #38)', () => {
      const resp = vraagBodCode('KJ74.92.K83.Q652', ['1C', '1D'], 'east');
      expect(resp.regelId).not.toBe('vkh-rebid-opener-1s-na-1c-1d');
      expect(resp.bod).not.toBe('PAS');
    });

    it('steunt openaars 2e kleur (2♥ na 1♠ – 2♣) in forcing-vangnet niet met slechts 3-kaart ♥ (s325 #32)', () => {
      const resp = vraagBodCode(
        '7.K64.A7653.KJ65',
        ['1S', 'PAS', '2C', 'PAS', '2H', 'PAS'],
        'north'
      );
      expect(resp.regelId).not.toBe('forcing-vangnet-troefsteun');
      expect(resp.bod).not.toBe('3H');
    });
  });

  describe('5. Competitieve redding na 1x – (1SA) & 1♣ – (1♥) – 1♠ – (3♥)', () => {
    it('ontsnapt uit 1♣ – (1SA) met 7-kaart ♠ (3♠) en neemt 4♠ aan (s325 #32)', () => {
      const resp = vraagBodCode('AJT8752.43.K54.4', ['1C', '1SA'], 'east');
      expect(['2S', '3S']).toContain(resp.bod);

      const opener = vraagBodCode('K.KJ2.A76.A87632', ['1C', '1SA', '3S', 'PAS'], 'east');
      expect(opener.bod).toBe('4S');
    });

    it('biedt 4♠ met 18 HCP en 3-kaart ♠-steun (en 3♠/4♠ met 7-kaart ♠) na 1♣ – (1♥) – 1♠ – (3♥) (s324 #12)', () => {
      const opener = vraagBodCode('QJ8.AQ.KQ2.A9873', ['1C', '1H', '1S', '3H'], 'north');
      expect(['3S', '4S']).toContain(opener.bod);

      const resp = vraagBodCode(
        'AKT7632.87.J96.2',
        ['1C', '1H', '1S', '3H', 'PAS', 'PAS'],
        'north'
      );
      expect(['3S', '4S']).toContain(resp.bod);
    });
  });

  describe('6. 2-over-1 slemverkenning met 16–17 HCP (geen fast-arrival naar 4♠/4♥)', () => {
    it('verkent slem via forcing 3♠ met 17 HCP en 3-kaart ♠ na 1♠ – 2♦ – 2♥, maar blijft op 4♠ met 13 HCP', () => {
      const sterk = vraagBodCode(
        'Q94.92.AKJT8.AQJ',
        ['1S', 'PAS', '2D', 'PAS', '2H', 'PAS'],
        'north'
      );
      expect(sterk.bod).toBe('3S');

      const minManche = vraagBodCode(
        'Q94.K8.KQJT6.Q42',
        ['1S', 'PAS', '2D', 'PAS', '2H', 'PAS'],
        'north'
      );
      expect(minManche.bod).toBe('4S');
    });
  });

  describe('7. Protocol B16 meertaligheid (NL / EN / FR met NT in EN en SA in NL/FR)', () => {
    it('alle nieuwe Sessie-352 regels hebben complete NL, EN en FR vertalingen zonder taallekken', () => {
      const nbbClubJson = JSON.parse(
        fs.readFileSync(
          path.resolve(__dirname, '../bidding-systems/nbb-standaard-hoog-clubspelers.json'),
          'utf8'
        )
      ) as { customRules?: Array<{ id: string; naam: unknown; beschrijving: unknown }> };
      const allRules = [
        ...ALLE_BASIS_REGELS,
        ...(nbbClubJson.customRules ?? []),
      ];
      const byId = new Map(allRules.map((r) => [r.id, r]));

      const nieuweRegelIds = [
        'club-checkback-opener-2h-steun',
        'club-checkback-opener-2s-steun',
        'club-checkback-opener-2h-4krt-na-1s',
        'club-checkback-opener-2s-4krt-na-1h',
        'comp-resp-3h-na-unusual-2sa',
        'comp-resp-4h-na-unusual-2sa',
        'comp-resp-3s-na-unusual-2sa',
        'comp-resp-4s-na-unusual-2sa',
        'comp-resp-2h-na-overcall-1sa',
        'comp-resp-2s-na-overcall-1sa',
        'comp-resp-3h-na-overcall-1sa',
        'comp-resp-3s-na-overcall-1sa',
        'comp-opener-accept-3h-4h-na-1sa',
        'comp-opener-accept-3s-4s-na-1sa',
        'comp-opener-3s-na-1s-3h',
        'comp-opener-4s-na-1s-3h',
        'comp-resp-3s-na-1s-3h',
        'rebid-responder-2o1-3s-slem',
        'rebid-responder-2o1-3h-slem',
        'rebid-responder-2o1-3h-tweede-kleur-slem',
      ];

      for (const id of nieuweRegelIds) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const lang of ['nl', 'en', 'fr'] as const) {
          expect(naam[lang].trim().length, `${id}.naam.${lang}`).toBeGreaterThan(0);
          expect(beschr[lang].trim().length, `${id}.beschrijving.${lang}`).toBeGreaterThan(0);
        }
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(naam.nl).not.toMatch(/\b[1-7]?NT\b/);
        expect(naam.fr).not.toMatch(/\b[1-7]?NT\b/);
      }
    });
  });
});
