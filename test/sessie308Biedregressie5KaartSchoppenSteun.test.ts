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

const VIERKAART_HOOG_SYSTEMEN = ['nbb-biedermeijer-groen', 'acol-standaard'] as const;

const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;

const ALLE_SYSTEMEN = [...NATUURLIJKE_SYSTEMEN, BTV_PROFIEL] as const;

const REBID_REGELS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../src/data/bidding/rules/rebids.json'), 'utf8')
) as Array<{
  id: string;
  naam: string | { nl: string; en: string; fr: string };
  beschrijving: string | { nl: string; en: string; fr: string };
}>;

// Exacte PBN-handen uit Sessie 308 (Board 3):
// [Dealer "S"] [Vulnerable "EW"]
// [Deal "N:QT2.84.AKJ73.Q74 95.AKQT3.Q84.AJT AKJ74.J62.95.K83 863.975.T62.9652"]
const PBN_NOORD = parseHandNaarKaarten('QT2.84.AKJ73.Q74'); // 12 HCP, 3♠-2♥-5♦-3♣
const PBN_OOST = parseHandNaarKaarten('95.AKQT3.Q84.AJT'); // 16 HCP, 2♠-5♥-3♦-3♣
const PBN_ZUID = parseHandNaarKaarten('AKJ74.J62.95.K83'); // 12 HCP, 5♠-3♥-2♦-3♣
const PBN_WEST = parseHandNaarKaarten('863.975.T62.9652'); // 0 HCP

// Variaties voor guardrails & symmetrie:
const NOORD_11HCP_3S = parseHandNaarKaarten('QT2.84.AKJ73.J74'); // 11 HCP, 3♠-2♥-5♦-3♣ (5332)
const NOORD_12HCP_2S_GEEN_FIT = parseHandNaarKaarten('T2.KQ4.AKJ73.874'); // 13 HCP, 2♠-3♥-5♦-3♣ (5332)
const ZUID_4S_BAL = parseHandNaarKaarten('AKJ7.Q62.952.K83'); // 13 HCP, 4♠-3♥-3♦-3♣
const NOORD_12HCP_3H = parseHandNaarKaarten('84.QT2.AKJ73.Q74'); // 12 HCP, 2♠-3♥-5♦-3♣
const ZUID_5H = parseHandNaarKaarten('J62.AKJ74.95.K83'); // 12 HCP, 3♠-5♥-2♦-3♣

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

function systeemLabel(systeem: (typeof ALLE_SYSTEMEN)[number]): string {
  return typeof systeem === 'string' ? systeem : systeem.id;
}

function simuleerVeilingVanaf(
  startVeiling: BiedCall[],
  handen: Record<'north' | 'east' | 'south' | 'west', ReturnType<typeof parseHandNaarKaarten>>,
  startSpeler: 'north' | 'east' | 'south' | 'west',
  dealer: 'north' | 'east' | 'south' | 'west',
  kwetsbaarheid: 'None' | 'NS' | 'EW' | 'All',
  systeem: (typeof ALLE_SYSTEMEN)[number]
): BiedCall[] {
  const volgorde: Array<'north' | 'east' | 'south' | 'west'> = ['north', 'east', 'south', 'west'];
  const veiling: BiedCall[] = [...startVeiling];
  let beurtIdx = volgorde.indexOf(startSpeler);
  let opeenvolgendePassen = 0;
  for (let i = veiling.length - 1; i >= 0; i--) {
    if (veiling[i].callType === 'pass') opeenvolgendePassen++;
    else break;
  }

  for (let stap = 0; stap < 20; stap++) {
    const speler = volgorde[beurtIdx % 4];
    const ctx = bepaalBiedContext(veiling, { speler, dealer, kwetsbaarheid });
    const res = bepaalBieding(handen[speler], ctx, systeem);
    if (res.bod.type === BodType.Pas) {
      veiling.push(pas(speler));
      opeenvolgendePassen++;
      const heeftEchtBod = veiling.some((c) => c.callType === 'bid');
      if ((heeftEchtBod && opeenvolgendePassen >= 3) || (!heeftEchtBod && opeenvolgendePassen >= 4)) {
        break;
      }
    } else if (res.bod.type === BodType.Bod && res.bod.niveau && res.bod.kleur) {
      veiling.push(
        bod(speler, res.bod.niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7, biedKleurNaarCallKleur(res.bod.kleur))
      );
      opeenvolgendePassen = 0;
    } else {
      break;
    }
    beurtIdx++;
  }

  return veiling;
}

describe('Sessie 308 (na alpha v0.302.0) — Biedregressie 5-kaart ♠ steunen naar 4♠ (hoge kleuren gaan voor)', () => {
  it('1. Exacte PBN (1♠ – Pas – 2♦ – Pas – 2SA – Pas): Noord past niet op 2SA maar steunt ♠ (3♠) en NZ eindigt in 4♠', () => {
    const veilingTot2SA: BiedCall[] = [
      bod('south', 1, 'spades'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
      bod('south', 2, 'notrump'),
      pas('west'),
    ];
    const ctxNoord = bepaalBiedContext(veilingTot2SA, {
      speler: 'north',
      dealer: 'south',
      kwetsbaarheid: 'EW',
    });

    for (const systeem of ALLE_SYSTEMEN) {
      const id = systeemLabel(systeem);
      const resN = bepaalBieding(PBN_NOORD, ctxNoord, systeem);
      expect(resN.bod.type, `Noord in ${id} mag niet passen op 2SA`).toBe(BodType.Bod);
      expect(resN.bod.kleur, `Noord in ${id} moet ♠ steunen`).toBe(BiedKleur.Schoppen);
      expect([3, 4], `Noord in ${id} moet 3♠ of 4♠ bieden`).toContain(resN.bod.niveau);

      const volledigeVeiling = simuleerVeilingVanaf(
        veilingTot2SA,
        { north: PBN_NOORD, east: PBN_OOST, south: PBN_ZUID, west: PBN_WEST },
        'north',
        'south',
        'EW',
        systeem
      );
      const laatsteBod = [...volledigeVeiling].reverse().find((c) => c.callType === 'bid');
      expect(laatsteBod?.bod, `Eindcontract in ${id} moet 4♠ zijn`).toMatchObject({
        niveau: 4,
        kleur: 'spades',
      });
    }
  });

  it('2. Volledige AI-veiling op Bord 3: na 1♠ – 2♦ herbiedt Zuid 2♠ (zonder vangnet) en plaatst Noord direct 4♠', () => {
    const veiling1S2D: BiedCall[] = [
      bod('south', 1, 'spades'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
    ];
    const ctxZuid = bepaalBiedContext(veiling1S2D, {
      speler: 'south',
      dealer: 'south',
      kwetsbaarheid: 'EW',
    });

    const veiling1S2D2S: BiedCall[] = [...veiling1S2D, bod('south', 2, 'spades'), pas('west')];
    const ctxNoord = bepaalBiedContext(veiling1S2D2S, {
      speler: 'north',
      dealer: 'south',
      kwetsbaarheid: 'EW',
    });

    for (const systeem of ALLE_SYSTEMEN) {
      const id = systeemLabel(systeem);

      // Zuid (5-kaart ♠, 12 HCP, zonder ♥-stop) herbiedt 2♠ via expliciete regel
      const resZ = bepaalBieding(PBN_ZUID, ctxZuid, systeem);
      expect(resZ.bod, `Zuid in ${id} herbiedt 2♠`).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
      expect(resZ.analyse?.herkomst.familieId, `Zuid in ${id} zonder forcing-vangnet`).not.toBe(
        'forcing-vangnet'
      );

      // Noord (12 HCP, 3-kaart ♠QT2) biedt direct 4♠
      const resN = bepaalBieding(PBN_NOORD, ctxNoord, systeem);
      expect(resN.bod, `Noord in ${id} biedt direct 4♠ op 2♠`).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });

      // Volledige AI-vs-AI veiling vanaf dealer Zuid eindigt in 4♠
      const volledigeVeiling = simuleerVeilingVanaf(
        [],
        { north: PBN_NOORD, east: PBN_OOST, south: PBN_ZUID, west: PBN_WEST },
        'south',
        'south',
        'EW',
        systeem
      );
      const laatsteBod = [...volledigeVeiling].reverse().find((c) => c.callType === 'bid');
      expect(laatsteBod?.bod, `Volledige AI-veiling in ${id} moet 4♠ zijn`).toMatchObject({
        niveau: 4,
        kleur: 'spades',
      });
    }
  });

  it('3. Hoge kleur gaat vóór 2SA: met 11 HCP en 3-kaart ♠ (5-3-3-2) kiest Noord 3♠ i.p.v. 2SA na 1♠ – 2♦ – 2♠ en 3♠ na 2SA', () => {
    const ctxNa2S = bepaalBiedContext(
      [
        bod('south', 1, 'spades'),
        pas('west'),
        bod('north', 2, 'diamonds'),
        pas('east'),
        bod('south', 2, 'spades'),
        pas('west'),
      ],
      { speler: 'north', dealer: 'south', kwetsbaarheid: 'EW' }
    );
    const ctxNa2SA = bepaalBiedContext(
      [
        bod('south', 1, 'spades'),
        pas('west'),
        bod('north', 2, 'diamonds'),
        pas('east'),
        bod('south', 2, 'notrump'),
        pas('west'),
      ],
      { speler: 'north', dealer: 'south', kwetsbaarheid: 'EW' }
    );

    for (const systeem of ALLE_SYSTEMEN) {
      const id = systeemLabel(systeem);

      const resNa2S = bepaalBieding(NOORD_11HCP_3S, ctxNa2S, systeem);
      expect(resNa2S.bod, `11 HCP 3♠ in ${id} kiest 3♠ boven 2SA`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });

      const resNa2SA = bepaalBieding(NOORD_11HCP_3S, ctxNa2SA, systeem);
      expect(resNa2SA.bod, `11 HCP 3♠ in ${id} kiest 3♠ na 2SA`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    }
  });

  it('4. Guardrails: zonder 3-kaart ♠ biedt Noord 3SA (geen ♠-steun op doubleton), en met 4-kaart ♠ corrigeert 4-kaart-hoog openaar 3♠ naar 3SA', () => {
    const ctxNa2SA = bepaalBiedContext(
      [
        bod('south', 1, 'spades'),
        pas('west'),
        bod('north', 2, 'diamonds'),
        pas('east'),
        bod('south', 2, 'notrump'),
        pas('west'),
      ],
      { speler: 'north', dealer: 'south', kwetsbaarheid: 'EW' }
    );
    const ctxNa2S = bepaalBiedContext(
      [
        bod('south', 1, 'spades'),
        pas('west'),
        bod('north', 2, 'diamonds'),
        pas('east'),
        bod('south', 2, 'spades'),
        pas('west'),
      ],
      { speler: 'north', dealer: 'south', kwetsbaarheid: 'EW' }
    );

    for (const systeem of ALLE_SYSTEMEN) {
      const id = systeemLabel(systeem);

      const res2SA = bepaalBieding(NOORD_12HCP_2S_GEEN_FIT, ctxNa2SA, systeem);
      expect(res2SA.bod, `Zonder ♠-fit in ${id} → 3SA na 2SA`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      const res2S = bepaalBieding(NOORD_12HCP_2S_GEEN_FIT, ctxNa2S, systeem);
      expect(res2S.bod, `Zonder ♠-fit in ${id} → 3SA na 2♠`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    }

    // In 4-kaart-hoog systemen: openaar met slechts 4-kaart ♠ kiest 3SA op partners 3♠ (geen 4-3 fit)
    const ctxOpener4S = bepaalBiedContext(
      [
        bod('south', 1, 'spades'),
        pas('west'),
        bod('north', 2, 'diamonds'),
        pas('east'),
        bod('south', 2, 'notrump'),
        pas('west'),
        bod('north', 3, 'spades'),
        pas('east'),
      ],
      { speler: 'south', dealer: 'south', kwetsbaarheid: 'EW' }
    );

    for (const systeemId of VIERKAART_HOOG_SYSTEMEN) {
      const resOpener = bepaalBieding(ZUID_4S_BAL, ctxOpener4S, systeemId);
      expect(resOpener.bod, `4-kaart ♠ openaar in ${systeemId} biedt 3SA op 3♠`).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    }
  });

  it('5. Symmetrie voor Harten: na 1♥ – 2♦ – 2SA (3♥ → 4♥) en 1♥ – 2♦ – 2♥ (direct 4♥) bereiken alle systemen 4♥', () => {
    const veilingNa2SA: BiedCall[] = [
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
      bod('south', 2, 'notrump'),
      pas('west'),
    ];
    const veilingNa2H: BiedCall[] = [
      bod('south', 1, 'hearts'),
      pas('west'),
      bod('north', 2, 'diamonds'),
      pas('east'),
      bod('south', 2, 'hearts'),
      pas('west'),
    ];

    for (const systeem of ALLE_SYSTEMEN) {
      const id = systeemLabel(systeem);

      const v2SA = simuleerVeilingVanaf(
        veilingNa2SA,
        { north: NOORD_12HCP_3H, east: PBN_WEST, south: ZUID_5H, west: PBN_WEST },
        'north',
        'south',
        'None',
        systeem
      );
      const eind2SA = [...v2SA].reverse().find((c) => c.callType === 'bid');
      expect(eind2SA?.bod, `1♥-2♦-2SA in ${id} eindigt in 4♥`).toMatchObject({
        niveau: 4,
        kleur: 'hearts',
      });

      const ctxNa2H = bepaalBiedContext(veilingNa2H, {
        speler: 'north',
        dealer: 'south',
        kwetsbaarheid: 'None',
      });
      const res2H = bepaalBieding(NOORD_12HCP_3H, ctxNa2H, systeem);
      expect(res2H.bod, `1♥-2♦-2♥ in ${id} biedt direct 4♥`).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
    }
  });

  it('6. Volledige meertaligheid (B16): nieuwe 2-over-1 herbiedingsregels hebben NL/EN/FR naam & beschrijving zonder SA in EN', () => {
    const verwachteRegels = [
      'rebid-opener-min-2s-na-2o1',
      'rebid-opener-min-2h-na-2o1',
      'rebid-responder-3s-na-2o1-2sa',
      'rebid-responder-3h-na-2o1-2sa',
      'rebid-responder-3sa-na-2o1-2sa-1s',
      'rebid-responder-3sa-na-2o1-2sa-1h',
      'rebid-opener-4s-na-2o1-2sa-3s',
      'rebid-opener-3sa-na-2o1-2sa-3s',
      'rebid-opener-4h-na-2o1-2sa-3h',
      'rebid-opener-3sa-na-2o1-2sa-3h',
      'rebid-responder-4s-na-2o1-2s',
      'rebid-responder-3s-invite-na-2o1-2s',
      'rebid-responder-3s-slem-na-2o1-2s',
      'rebid-responder-3sa-na-2o1-2s',
      'rebid-responder-4h-na-2o1-2h',
      'rebid-responder-3h-invite-na-2o1-2h',
      'rebid-responder-3h-slem-na-2o1-2h',
      'rebid-responder-3sa-na-2o1-2h',
      'rebid-opener-accept-3s-na-2o1-2s',
      'rebid-opener-accept-3h-na-2o1-2h',
    ];

    for (const regelId of verwachteRegels) {
      const regel = REBID_REGELS.find((r) => r.id === regelId);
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
