import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';

const NATUURLIJKE_SYSTEMEN = [
  'nbb-biedermeijer-groen',
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

const FSF_SYSTEMEN = [
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;

const FSF_REGELS = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, '../src/data/bidding/rules/reverse-and-fourth-suit.json'),
    'utf8'
  )
) as Array<{
  id: string;
  naam: string | { nl: string; en: string; fr: string };
  beschrijving: string | { nl: string; en: string; fr: string };
}>;

// Exacte PBN-handen uit Sessie 304:
// [Deal "N:AK9.Q753.AT2.753 876.42.Q98653.98 J3.AKJT9.J74.KT4 QT542.86.K.AQJ62"]
const PBN_NOORD_4H = parseHandNaarKaarten('AK9.Q753.AT2.753'); // 13 HCP, 4-3-3-3, 4♥ + 3♠
const PBN_ZUID_5H = parseHandNaarKaarten('J3.AKJT9.J74.KT4'); // 13 HCP, 5-3-3-2, 5♥
const PBN_OOST = parseHandNaarKaarten('876.42.Q98653.98');
const PBN_WEST = parseHandNaarKaarten('QT542.86.K.AQJ62');

// Variaties voor 3-kaart steun / geen steun / 4-4 hoog:
const NOORD_3H = parseHandNaarKaarten('AK94.Q75.AT2.753'); // 13 HCP, 4♠ + 3♥ + ♦-stop
const NOORD_2H_MET_D_STOP = parseHandNaarKaarten('AK94.Q7.AT52.753'); // 13 HCP, 4♠ + 2♥ + ♦-stop
const NOORD_4S_4H_1D = parseHandNaarKaarten('AK94.Q753.AT2.75'); // 13 HCP, 4♠ + 4♥ na 1♦ – 1♥

function pas(bieder: 'north' | 'east' | 'south' | 'west'): BiedCall {
  return { callType: 'pass', bieder };
}

function bod(
  bieder: 'north' | 'east' | 'south' | 'west',
  niveau: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  kleur: 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump'
): BiedCall {
  return {
    callType: 'bid',
    bieder,
    bod: { bieder, niveau, kleur },
  };
}

function biedKleurNaarCallKleur(
  kleur: BiedKleur
): 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump' {
  switch (kleur) {
    case BiedKleur.Klaveren:
      return 'clubs';
    case BiedKleur.Ruiten:
      return 'diamonds';
    case BiedKleur.Harten:
      return 'hearts';
    case BiedKleur.Schoppen:
      return 'spades';
    case BiedKleur.SansAtout:
      return 'notrump';
  }
}

describe('Sessie 304 (na alpha v0.302.0) — Biedregressie 4e kleur forcing, ♥-steun en 4SA na 3SA', () => {
  it('1. Directe 4-kaart ♥-steun: na 1♣ – 1♥ biedt Noord direct 2♥ en eindigt het PBN-spel in 4♥ (natuurlijke systemen)', () => {
    const veiling1C1H: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
    ];
    const ctxN = bepaalBiedContext(veiling1C1H, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    for (const systeemId of NATUURLIJKE_SYSTEMEN) {
      const rebidN = bepaalBieding(PBN_NOORD_4H, ctxN, systeemId);
      expect(rebidN.bod.type, `Systeem ${systeemId}`).toBe(BodType.Bod);
      expect(rebidN.bod.niveau, `Systeem ${systeemId}`).toBe(2);
      expect(rebidN.bod.kleur, `Systeem ${systeemId}`).toBe(BiedKleur.Harten);

      // Volledige veiling simuleren vanaf 1♣ – Pas – 1♥ – Pas
      const veiling: BiedCall[] = [...veiling1C1H];
      const handen = {
        north: PBN_NOORD_4H,
        east: PBN_OOST,
        south: PBN_ZUID_5H,
        west: PBN_WEST,
      };
      const volgorde: Array<'north' | 'east' | 'south' | 'west'> = [
        'north',
        'east',
        'south',
        'west',
      ];
      let beurtIdx = 0; // north is nu aan bod
      let opeenvolgendePassen = 0;

      for (let stap = 0; stap < 16; stap++) {
        const speler = volgorde[beurtIdx % 4];
        const ctx = bepaalBiedContext(veiling, {
          speler,
          dealer: 'north',
          kwetsbaarheid: 'None',
        });
        const res = bepaalBieding(handen[speler], ctx, systeemId);
        if (res.bod.type === BodType.Pas) {
          veiling.push(pas(speler));
          opeenvolgendePassen++;
          if (opeenvolgendePassen >= 3) break;
        } else if (res.bod.type === BodType.Bod && res.bod.niveau && res.bod.kleur) {
          const niveau = res.bod.niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7;
          veiling.push(bod(speler, niveau, biedKleurNaarCallKleur(res.bod.kleur)));
          opeenvolgendePassen = 0;
        } else {
          break;
        }
        beurtIdx++;
      }

      const laatsteBod = [...veiling].reverse().find((c) => c.callType === 'bid');
      expect(laatsteBod?.bod, `Eindcontract ${systeemId} moet 4♥ zijn`).toMatchObject({
        niveau: 4,
        kleur: 'hearts',
      });
    }
  });

  it('2. Directe 4-kaart ♥-steun na 1♦ – 1♥: met 4♠ + 4♥ krijgt 2♥ voorrang boven 1♠ (natuurlijke systemen en Bridge TV)', () => {
    const veiling1D1H: BiedCall[] = [
      bod('north', 1, 'diamonds'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
    ];
    const ctxN = bepaalBiedContext(veiling1D1H, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    for (const systeem of [...NATUURLIJKE_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;
      const res = bepaalBieding(NOORD_4S_4H_1D, ctxN, systeem);
      expect(res.bod.type, `Systeem ${id}`).toBe(BodType.Bod);
      expect(res.bod.niveau, `Systeem ${id} moet 2♥ bieden met 4-4 hoog`).toBe(2);
      expect(res.bod.kleur, `Systeem ${id} moet 2♥ bieden met 4-4 hoog`).toBe(BiedKleur.Harten);
    }
  });

  it('3. Vertraagde steun na 4e kleur forcing (1♣ – 1♥ – 1♠ – 2♦): 3+ ♥ toont eerst 2♥, nooit 2SA of forcing-vangnet', () => {
    const veilingNa2D: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 1, 'spades'),
      pas('east'),
      bod('south', 2, 'diamonds'),
      pas('west'),
    ];
    const ctxN = bepaalBiedContext(veilingNa2D, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;

      // Met 4-kaart ♥ (exacte PBN-hand Noord)
      const res4H = bepaalBieding(PBN_NOORD_4H, ctxN, systeem);
      expect(res4H.bod.type, `4♥ in ${id}`).toBe(BodType.Bod);
      expect(res4H.bod.niveau, `4♥ in ${id} moet 2♥ bieden`).toBe(2);
      expect(res4H.bod.kleur, `4♥ in ${id} moet 2♥ bieden`).toBe(BiedKleur.Harten);
      expect(res4H.analyse?.herkomst.regelId, `4♥ in ${id} geen vangnet`).toBe(
        'fsf-opener-2h-na-1c-1h-1s-2d'
      );

      // Met 3-kaart ♥
      const res3H = bepaalBieding(NOORD_3H, ctxN, systeem);
      expect(res3H.bod.type, `3♥ in ${id}`).toBe(BodType.Bod);
      expect(res3H.bod.niveau, `3♥ in ${id} moet 2♥ bieden`).toBe(2);
      expect(res3H.bod.kleur, `3♥ in ${id} moet 2♥ bieden`).toBe(BiedKleur.Harten);
      expect(res3H.analyse?.herkomst.regelId, `3♥ in ${id} geen vangnet`).toBe(
        'fsf-opener-2h-na-1c-1h-1s-2d'
      );

      // Zonder 3-kaart ♥, met ♦-dekking → 2SA (geen 3♦ vangnet!)
      const res2H = bepaalBieding(NOORD_2H_MET_D_STOP, ctxN, systeem);
      expect(res2H.bod.type, `2♥+♦-stop in ${id}`).toBe(BodType.Bod);
      expect(res2H.bod.niveau, `2♥+♦-stop in ${id} moet 2SA bieden`).toBe(2);
      expect(res2H.bod.kleur, `2♥+♦-stop in ${id} moet 2SA bieden`).toBe(BiedKleur.SansAtout);
      expect(res2H.analyse?.herkomst.regelId, `2♥+♦-stop in ${id}`).toBe(
        'fsf-opener-2sa-na-1c-1h-1s-2d'
      );
    }
  });

  it('4. Vervolg na vertraagde 2♥-steun (1♣ – 1♥ – 1♠ – 2♦ – 2♥): Zuid biedt 4♥ en Noord past', () => {
    const veilingNa2H: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 1, 'spades'),
      pas('east'),
      bod('south', 2, 'diamonds'),
      pas('west'),
      bod('north', 2, 'hearts'),
      pas('east'),
    ];
    const ctxZ = bepaalBiedContext(veilingNa2H, {
      speler: 'south',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;
      const resZ = bepaalBieding(PBN_ZUID_5H, ctxZ, systeem);
      expect(resZ.bod.type, `Zuid in ${id}`).toBe(BodType.Bod);
      expect(resZ.bod.niveau, `Zuid in ${id} sluit af in 4♥`).toBe(4);
      expect(resZ.bod.kleur, `Zuid in ${id} sluit af in 4♥`).toBe(BiedKleur.Harten);

      const veilingNa4H: BiedCall[] = [...veilingNa2H, bod('south', 4, 'hearts'), pas('west')];
      const ctxNNa4H = bepaalBiedContext(veilingNa4H, {
        speler: 'north',
        dealer: 'north',
        kwetsbaarheid: 'None',
      });
      const resN = bepaalBieding(PBN_NOORD_4H, ctxNNa4H, systeem);
      expect(resN.bod.type, `Noord in ${id} past op 4♥`).toBe(BodType.Pas);
    }
  });

  it('5. Symmetrische 4e kleur forcing op 2-niveau (2♠ na 1♣–1♥–2♦ en 2♥ na 1♣–1♠–2♦): steun vóór 2SA', () => {
    const v2S: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
      bod('south', 2, 'spades'),
      pas('west'),
    ];
    const ctx2S = bepaalBiedContext(v2S, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });
    const handMet3H = parseHandNaarKaarten('K9.Q75.AJ84.KQ73'); // 16 HCP, 3♥ + ♠-stop → toch 3♥!
    const handZonder3H = parseHandNaarKaarten('AK9.Q7.AJ84.Q753'); // 16 HCP, 2♥ + ♠-stop → 2SA

    for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;
      const rSteun = bepaalBieding(handMet3H, ctx2S, systeem);
      expect(rSteun.bod, `3♥ steun in ${id}`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });

      const rStop = bepaalBieding(handZonder3H, ctx2S, systeem);
      expect(rStop.bod, `2SA stop in ${id}`).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    }

    const v2H: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'spades'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
      bod('south', 2, 'hearts'),
      pas('west'),
    ];
    const ctx2H = bepaalBiedContext(v2H, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });
    const handMet3S = parseHandNaarKaarten('K95.AQ.AJ84.K753'); // 16 HCP, 3♠ + ♥-stop → 2♠!
    const handZonder3S = parseHandNaarKaarten('95.AQ7.AJ84.K753'); // 15 HCP, 2♠ + ♥-stop → 2SA

    for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;
      const rSteun = bepaalBieding(handMet3S, ctx2H, systeem);
      expect(rSteun.bod, `2♠ steun in ${id}`).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });

      const rStop = bepaalBieding(handZonder3S, ctx2H, systeem);
      expect(rStop.bod, `2SA stop in ${id}`).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    }
  });

  it('6. Na 1♣ – 1♥ – 1♠ – 2♦ – 2SA – 3SA: nooit onterecht 4SA; met 3+ ♥ corrigeren naar 4♥, zonder fit met 13 HCP passen', () => {
    const veilingNa3SA: BiedCall[] = [
      bod('north', 1, 'clubs'),
      pas('east'),
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 1, 'spades'),
      pas('east'),
      bod('south', 2, 'diamonds'),
      pas('west'),
      bod('north', 2, 'notrump'),
      pas('east'),
      bod('south', 3, 'notrump'),
      pas('west'),
    ];
    const ctxN = bepaalBiedContext(veilingNa3SA, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    for (const systeem of [...FSF_SYSTEMEN, BTV_PROFIEL] as const) {
      const id = typeof systeem === 'string' ? systeem : systeem.id;

      // Met 4-kaart ♥ (PBN-hand Noord): corrigeer 3SA → 4♥, nooit 4SA!
      const res4H = bepaalBieding(PBN_NOORD_4H, ctxN, systeem);
      expect(res4H.bod.type, `4♥ correctie in ${id}`).toBe(BodType.Bod);
      expect(res4H.bod.niveau, `4♥ correctie in ${id}`).toBe(4);
      expect(res4H.bod.kleur, `4♥ correctie in ${id}`).toBe(BiedKleur.Harten);

      // Met 3-kaart ♥: corrigeer 3SA → 4♥, nooit 4SA!
      const res3H = bepaalBieding(NOORD_3H, ctxN, systeem);
      expect(res3H.bod.type, `3♥ correctie in ${id}`).toBe(BodType.Bod);
      expect(res3H.bod.niveau, `3♥ correctie in ${id}`).toBe(4);
      expect(res3H.bod.kleur, `3♥ correctie in ${id}`).toBe(BiedKleur.Harten);

      // Met ≤ 2 ♥ en 13 HCP (minimum): PAS op 3SA, nooit 4SA!
      const res2H = bepaalBieding(NOORD_2H_MET_D_STOP, ctxN, systeem);
      expect(res2H.bod.type, `Minimum zonder fit in ${id} moet passen op 3SA`).toBe(BodType.Pas);
    }
  });

  it('7. Compatibiliteit: Transfer Walsh (1♣–1♥→1♠) en kwantitatief 4SA zonder fit (1♣–1♥–1SA–3SA→4SA) blijven werken', () => {
    // Transfer Walsh in Bridge TV
    const ctxTw = bepaalBiedContext(
      [bod('north', 1, 'clubs'), pas('east'), bod('south', 1, 'hearts'), pas('west')],
      { speler: 'north', dealer: 'north', kwetsbaarheid: 'None' }
    );
    const resTw = bepaalBieding(PBN_NOORD_4H, ctxTw, BTV_PROFIEL);
    expect(resTw.bod).toMatchObject({ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen });
    expect(resTw.analyse?.herkomst.regelId).toBe('tw1c-rebid-1h-1s-accept');

    // Kwantitatief 4SA in Bridge TV na 1♣ – 1♥ – 1SA – 3SA (zonder 4e kleur)
    const ctxKwant = bepaalBiedContext(
      [
        bod('north', 1, 'clubs'),
        pas('east'),
        bod('south', 1, 'hearts'),
        pas('west'),
        bod('north', 1, 'notrump'),
        pas('east'),
        bod('south', 3, 'notrump'),
        pas('west'),
      ],
      { speler: 'north', dealer: 'north', kwetsbaarheid: 'None' }
    );
    const hand13Kwant = parseHandNaarKaarten('AT3.K95.QJ84.K62');
    const resKwant = bepaalBieding(hand13Kwant, ctxKwant, BTV_PROFIEL);
    expect(resKwant.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.SansAtout,
    });
    expect(resKwant.bod.alert).toBeFalsy();
  });

  it('8. Volledige meertaligheid (B16): nieuwe FSF-regels hebben NL/EN/FR naam en beschrijving zonder SA in EN', () => {
    const verwachteNieuweRegels = [
      'fsf-opener-2h-na-1c-1h-1s-2d',
      'fsf-opener-2sa-na-1c-1h-1s-2d',
      'fsf-opener-3h-na-2s-fsf',
      'fsf-opener-2sa-na-2s-fsf',
      'fsf-opener-2s-na-1cdh-1s-fsf',
      'fsf-opener-2sa-na-1cd-1s-fsf',
      'fsf-resp-4h-na-2h-steun',
      'fsf-opener-4h-na-2sa-3sa',
      'fsf-opener-4s-na-2sa-3sa',
      'fsf-opener-pas-na-2sa-3sa-min',
    ];

    for (const regelId of verwachteNieuweRegels) {
      const regel = FSF_REGELS.find((r) => r.id === regelId);
      expect(regel, `Regel ${regelId} moet bestaan`).toBeDefined();
      expect(typeof regel?.naam, `naam van ${regelId} moet drietalig zijn`).toBe('object');
      expect(typeof regel?.beschrijving, `beschrijving van ${regelId} moet drietalig zijn`).toBe(
        'object'
      );

      const naam = regel!.naam as { nl: string; en: string; fr: string };
      const beschrijving = regel!.beschrijving as { nl: string; en: string; fr: string };
      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(naam[taal].trim().length, `${regelId}.naam.${taal}`).toBeGreaterThan(0);
        expect(beschrijving[taal].trim().length, `${regelId}.beschrijving.${taal}`).toBeGreaterThan(
          0
        );
      }
      expect(naam.en, `${regelId}.naam.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
      expect(beschrijving.en, `${regelId}.beschrijving.en mag geen SA bevatten`).not.toMatch(
        /\b[1-7]?SA\b/
      );
    }
  });
});
