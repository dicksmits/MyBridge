import { describe, expect, it } from 'vitest';
import bridgeTvJsonRaw from '../examples/bridge-tv/bridge-tv.json';
import { ALLE_BASIS_REGELS } from '../src/data/bidding';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

type BiedingMetSpeler = Bieding & { speler: Speler };

const NBB_CLUB = 'nbb-standaard-hoog-clubspelers';
const BIEDERMEIJER_GROEN = 'nbb-biedermeijer-groen';
const ACOL = 'acol-standaard';
const BRIDGE_TV = bridgeTvJsonRaw as unknown as BiedSysteem;

const ALLE_VIER_SYSTEMEN: Array<{ label: string; systeem: string | BiedSysteem }> = [
  { label: 'NBB Standaard Hoog', systeem: NBB_CLUB },
  { label: 'Biedermeijer Groen', systeem: BIEDERMEIJER_GROEN },
  { label: 'Acol', systeem: ACOL },
  { label: 'Bridge TV', systeem: BRIDGE_TV },
];

const STERKE_1SA_SYSTEMEN: Array<{ label: string; systeem: string | BiedSysteem }> = [
  { label: 'NBB Standaard Hoog', systeem: NBB_CLUB },
  { label: 'Biedermeijer Groen', systeem: BIEDERMEIJER_GROEN },
  { label: 'Bridge TV', systeem: BRIDGE_TV },
];

describe('Sessie 329 — Structureel terugdringen van overboden contracten', () => {
  describe('1. 2-over-1 (1-ronde-forcing vs. manche-forcing) na 1M – 2m – 2M – 3M', () => {
    it('1a. Vlakke 12 HCP openaar (3 azen, 5-3-3-2) past op 3♠-invite in 1-ronde-forcing, maar werkt mee in 2/1 MF', () => {
      // N: AT954.A8.843.A83 (12 HCP, 5-3-3-2, 3 keycards)
      const hand = parseHandNaarKaarten('AT954.A8.843.A83');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'north' });

      // 1-ronde-forcing (NBB Club & Biedermeijer Groen): 3♠ is inviterend -> vlakke 12 HCP past
      for (const sys of [NBB_CLUB, BIEDERMEIJER_GROEN]) {
        const res = bepaalBieding(hand, ctx, sys);
        expect(res.bod.type, `${sys}: vlakke 12 HCP moet passen op 3♠-invite (geen 4♣ cue-bid)`).toBe(
          BodType.Pas
        );
      }

      // 2/1 manche-forcing (Bridge TV): 3♠ is forcing slempoging -> past NIET (cue 4♣ of 4♠)
      const resBtv = bepaalBieding(hand, ctx, BRIDGE_TV);
      expect(resBtv.bod.type, 'Bridge TV (2/1 MF): mag niet passen op forcing 3♠').toBe(BodType.Bod);
      expect(resBtv.bod.niveau).toBe(4);
    });

    it('1b. Sterke 16 HCP openaar (3 keycards, ♣A) blijft wél meewerken met 4♣ na 1♠ – 2♣ – 2♠ – 3♠ in 1-ronde-forcing', () => {
      const hand = parseHandNaarKaarten('AK954.A8.Q43.A83'); // 17 HCP, 3 keycards + ♣A
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'north' });
      const res = bepaalBieding(hand, ctx, NBB_CLUB);
      expect(res.bod).toMatchObject({ type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren });
    });

    it('1c. Sterke 17 HCP antwoorder (3+ ♥) blijft in de manche na 1♥ – 2♦ – 2♥ in 1-ronde-forcing (geen misvatting als 3♥-invite)', () => {
      // S324 #26: E (652.KJ963.AJ4.A7, 13 HCP) opent 1♥, W (KJ9.AQ4.KQT62.95, 17 HCP) biedt 2♦
      const west = parseHandNaarKaarten('KJ9.AQ4.KQT62.95');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'west', dealer: 'east', kwetsbaarheid: 'All' });

      // In 1-ronde-forcing (NBB Club & Biedermeijer Groen): antwoorder biedt direct 4♥ (manche), niet dubbelzinnig 3♥
      for (const sys of [NBB_CLUB, BIEDERMEIJER_GROEN]) {
        const res = bepaalBieding(west, ctx, sys);
        expect(res.bod, `${sys}: 17 HCP in 1-ronde-forcing kiest 4♥ i.p.v. inviterend 3♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }

      // In 2/1 manche-forcing (Bridge TV): 3♥ slempoging blijft actief
      const resBtv = bepaalBieding(west, ctx, BRIDGE_TV);
      expect(resBtv.bod, 'Bridge TV (2/1 MF): 17 HCP doet forcing 3♥ slempoging').toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
    });
  });

  describe('2. Truscott 1M – (X) – 3M (preëmptief vs. inviterend op basis van systeemkaart)', () => {
    it('2a. Met 13 HCP past openaar op preëmptieve Truscott 1♠ – (X) – 3♠, maar accepteert 4♠ zonder Truscott', () => {
      // E: AT964.KT8.J6.KQ4 (13 HCP, 5-3-2-3)
      const hand = parseHandNaarKaarten('AT964.KT8.J6.KQ4');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Double, speler: 'south' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'east', dealer: 'east' });

      // Truscott actief (NBB Standaard Hoog & Biedermeijer Blauw): 3♠ is 0–7 HCP preëmpt -> 13 HCP past
      for (const { label, systeem } of [
        { label: 'NBB Standaard Hoog', systeem: NBB_CLUB },
        { label: 'Biedermeijer Blauw', systeem: 'nbb-biedermeijer-blauw' },
      ]) {
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod.type, `${label}: 13 HCP moet passen op preëmptieve Truscott 3♠`).toBe(
          BodType.Pas
        );
      }

      // Truscott inactief (Biedermeijer Groen, Acol & Bridge TV): 3♠ is 11–12 HCP invite -> 13 HCP biedt 4♠
      for (const { label, systeem } of [
        { label: 'Biedermeijer Groen', systeem: BIEDERMEIJER_GROEN },
        { label: 'Acol', systeem: ACOL },
        { label: 'Bridge TV', systeem: BRIDGE_TV },
      ]) {
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod, `${label}: zonder Truscott is 3♠ inviterend -> 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('2b. Guardrail: na kleur-tussenbod 1♠ – (2♦) – 3♠ accepteert 13 HCP wél naar 4♠ in alle vier de systemen', () => {
      const hand = parseHandNaarKaarten('AT964.KT8.J6.KQ4');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'east', dealer: 'east' });

      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod, `${label}: na 2♦-tussenbod is 3♠ inviterend -> 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('2c. Guardrail: 18+ HCP openaar biedt wél 4♠ over preëmptieve Truscott 1♠ – (X) – 3♠', () => {
      const hand = parseHandNaarKaarten('AKQ64.AQ8.K6.K94'); // 21 HCP -> zelfstandig 4♠
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Double, speler: 'south' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'east', dealer: 'east' });
      const res = bepaalBieding(hand, ctx, NBB_CLUB);
      expect(res.bod).toMatchObject({ type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen });
    });
  });

  describe('3. 1SA – 2SA met 5-kaart hoge kleur (3♠/3♥ → 4♠/4♥ of 3SA i.p.v. blind 3SA)', () => {
    it('3a. Sterke 1SA-openaar met 16–17 HCP en 5-kaart ♠ biedt 3♠ na 1SA – 2SA; antwoorder kiest 4♠ (3+ ♠) of 3SA (≤2 ♠)', () => {
      // S: AKQ62.95.AQ4.Q73 (17 HCP, 5-2-3-3)
      const opener = parseHandNaarKaarten('AKQ62.95.AQ4.Q73');
      const respFit = parseHandNaarKaarten('T87.T73.75.AKJT2'); // 8 HCP, 3 ♠ -> 4♠
      const respGeenFit = parseHandNaarKaarten('T8.K732.75.AQJ82'); // 9 HCP, 2 ♠ -> 3SA

      const callsOpener: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const callsResp: BiedingMetSpeler[] = [
        ...callsOpener,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];

      for (const { label, systeem } of STERKE_1SA_SYSTEMEN) {
        const resOp = bepaalBieding(
          opener,
          bepaalBiedContext(callsOpener, { speler: 'south', dealer: 'south' }),
          systeem
        );
        expect(resOp.bod, `${label}: 17 HCP met 5♠ toont 3♠ na 1SA – 2SA`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Schoppen,
        });

        const resFit = bepaalBieding(
          respFit,
          bepaalBiedContext(callsResp, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(resFit.bod, `${label}: 3-kaart ♠ kiest 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });

        const resGeenFit = bepaalBieding(
          respGeenFit,
          bepaalBiedContext(callsResp, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(resGeenFit.bod, `${label}: 2-kaart ♠ kiest 3SA`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.SansAtout,
        });
      }
    });

    it('3b. Guardrail: 15 HCP minimum met 5-kaart ♠ blijft passen op 1SA – 2SA', () => {
      const openerMin = parseHandNaarKaarten('KQ642.95.AQ4.Q73'); // 15 HCP, 5♠
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const res = bepaalBieding(
        openerMin,
        bepaalBiedContext(calls, { speler: 'south', dealer: 'south' }),
        NBB_CLUB
      );
      expect(res.bod.type).toBe(BodType.Pas);
    });
  });

  describe('4. Volgbod 1M – 2M: vlakke 6-3-2-2 (15 HCP) inviteert 3M; vlakke 4-3-3-3 advancer (8 HCP) past', () => {
    it('4a. Vlakke 6-3-2-2 volgbieder (15 HCP, geen kortheid) biedt 3♥-invite i.p.v. direct 4♥ na 1♦ – (1♥) – Pas – 2♥', () => {
      // S: AQ5.KQJ843.86.K5 (15 HCP, 3-6-2-2)
      const hand = parseHandNaarKaarten('AQ5.KQJ843.86.K5');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'south', dealer: 'east' }),
          systeem
        );
        expect(res.bod, `${label}: vlakke 6-3-2-2 15 HCP moet 3♥ inviteren`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('4b. Vlakke 4-3-3-3 advancer met 8 HCP en 3 kleine troeven past op 3♥; 9 HCP of 4-kaart troef accepteert 4♥', () => {
      // N: T76.765.Q74.AQ76 (8 HCP, 3-3-3-4, 9 verliezers)
      const vlak8 = parseHandNaarKaarten('T76.765.Q74.AQ76');
      const max9 = parseHandNaarKaarten('K76.765.Q74.AQ76'); // 9 HCP -> 4♥
      const vierTroef8 = parseHandNaarKaarten('T6.9765.Q74.AQ76'); // 8 HCP, 4♥ -> 4♥

      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'east' });
        expect(bepaalBieding(vlak8, ctx, systeem).bod.type, `${label}: vlakke 4333 8 HCP past`).toBe(
          BodType.Pas
        );
        expect(bepaalBieding(max9, ctx, systeem).bod, `${label}: 9 HCP accepteert 4♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
        expect(
          bepaalBieding(vierTroef8, ctx, systeem).bod,
          `${label}: 8 HCP met 4♥ accepteert 4♥`
        ).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }
    });
  });

  describe('5. Checkback / NMF: vlakke 4-3-3-3 openaar (14 HCP, 8 verliezers) past op 3♠/3♥-invite', () => {
    it('5a. 4-3-3-3 openaar met 14 HCP past op 1♦ – 1♠ – 1SA – 2♣ – 2♠ – 3♠, terwijl 5-3-3-2 14 HCP (7 verliezers) accepteert', () => {
      // N: AT2.K63.KJ64.K54 (14 HCP, 4-3-3-3, 8 verliezers) -> PAS
      const vlak4333 = parseHandNaarKaarten('AT2.K63.KJ64.K54');
      // N: AK3.T72.KQT94.Q8 (14 HCP, 5-3-3-2, 7 verliezers, S328-guardrail) -> 4♠
      const speelbaar14 = parseHandNaarKaarten('AK3.T72.KQT94.Q8');

      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'north' });

      const systeemMetNmf: BiedSysteem = {
        id: 'test-nmf-systeem',
        naam: 'Test NMF',
        versie: '1.0',
        beschrijving: 'Systeem met checkback-nmf actief',
        standaard: false,
        actieveFamilies: {
          openingen: true,
          antwoorden: true,
          herbiedingen: true,
          'checkback-nmf': true,
        },
        extraRegels: [],
        uitgeschakeldeRegels: [],
      } as unknown as BiedSysteem;

      const nmfSystemen: Array<{ label: string; systeem: string | BiedSysteem }> = [
        { label: 'NBB Standaard Hoog', systeem: NBB_CLUB },
        { label: 'Basis Checkback/NMF', systeem: systeemMetNmf },
      ];

      for (const { label, systeem } of nmfSystemen) {
        expect(
          bepaalBieding(vlak4333, ctx, systeem).bod.type,
          `${label}: 4-3-3-3 14 HCP moet passen op NMF 3♠`
        ).toBe(BodType.Pas);
        expect(
          bepaalBieding(speelbaar14, ctx, systeem).bod,
          `${label}: 5-3-3-2 14 HCP (7 verliezers) blijft 4♠ bieden`
        ).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });
  });

  describe('6. Opener 1M – 2M zonder kortheid (6-3-2-2) & vlakke 4-3-3-3 antwoorder op 3M', () => {
    it('6a. Vlakke 6-3-2-2 openaar (17 HCP, twee Kx-doubletons, geen singleton) inviteert 3♠ i.p.v. direct 4♠', () => {
      // E: AQT754.K4.KQ7.K6 (17 HCP, 6-2-3-2, geen kortheid)
      const hand = parseHandNaarKaarten('AQT754.K4.KQ7.K6');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'east', dealer: 'east' }),
          systeem
        );
        expect(res.bod, `${label}: 6-3-2-2 17 HCP zonder kortheid inviteert 3♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('6b. Vlakke 4-3-3-3 antwoorder met 8 HCP en 3 troeven past op 1♠ – 2♠ – 3♠; 9 HCP of 4-kaart troef accepteert 4♠', () => {
      // W: KJ6.965.A65.8754 (8 HCP, 3-3-3-4, 9 verliezers)
      const vlak8 = parseHandNaarKaarten('KJ6.965.A65.8754');
      const max9 = parseHandNaarKaarten('KJ6.965.A65.Q754'); // 10 HCP -> 4♠
      const vierTroef8 = parseHandNaarKaarten('KJ62.96.A65.8754'); // 8 HCP, 4♠ -> 4♠

      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'west', dealer: 'east' });
        expect(bepaalBieding(vlak8, ctx, systeem).bod.type, `${label}: vlakke 4333 8 HCP past op 3♠`).toBe(
          BodType.Pas
        );
        expect(bepaalBieding(max9, ctx, systeem).bod, `${label}: 9+ HCP accepteert 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
        expect(
          bepaalBieding(vierTroef8, ctx, systeem).bod,
          `${label}: 8 HCP met 4♠ accepteert 4♠`
        ).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });
  });

  describe('7. Volgbodkwaliteit op 1-niveau: geen kwetsbaar 8–9 HCP volgbod op Boer-hoge 5-kaart (Jxxxx)', () => {
    it('7a. Kwetsbare 8 HCP hand met ♥J6532 past na 1♣; met goede 5-kaart (KJxxx) volgt de hand wél 1♥', () => {
      // W: AQ6.J6532.74.J75 (8 HCP, 3-5-2-3, zwakke J-hoge 5-kaart, kwetsbaar)
      const zwakkeKleur = parseHandNaarKaarten('AQ6.J6532.74.J75');
      // Goede 5-kaart met K+J: A76.KJ532.74.875 (8 HCP)
      const goedeKleur = parseHandNaarKaarten('A76.KJ532.74.875');

      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
      ];
      const ctxKwetsbaar = bepaalBiedContext(calls, {
        speler: 'west',
        dealer: 'south',
        kwetsbaarheid: 'EW',
      });

      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        expect(
          bepaalBieding(zwakkeKleur, ctxKwetsbaar, systeem).bod.type,
          `${label}: kwetsbare 8 HCP met ♥J6532 moet passen`
        ).toBe(BodType.Pas);
        expect(
          bepaalBieding(goedeKleur, ctxKwetsbaar, systeem).bod,
          `${label}: 8 HCP met goede 5-kaart ♥KJ532 volgt wél 1♥`
        ).toMatchObject({
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('7b. Uitpaspositie met 18 HCP en 5-kaart ♠ (na 1♣ – Pas – Pas) doubleert (X) i.p.v. te passen', () => {
      // E: KJT95.AK9.AK.962 (18 HCP, 5-3-2-3)
      const hand = parseHandNaarKaarten('KJT95.AK9.AK.962');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctx = bepaalBiedContext(calls, {
        speler: 'east',
        dealer: 'south',
        kwetsbaarheid: 'EW',
      });

      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        expect(
          bepaalBieding(hand, ctx, systeem).bod.type,
          `${label}: 18 HCP in uitpaspositie na 1♣ – Pas – Pas mag nooit passen`
        ).toBe(BodType.Double);
      }
    });
  });

  describe('8. Volledige meertaligheid (B16) van alle nieuwe Sessie-329 basisregels', () => {
    it('Alle nieuwe Sessie-329 basisregels hebben niet-lege NL, EN en FR naam & beschrijving zonder SA in EN', () => {
      const nieuweRegelIds = [
        'TRUSCOTT_OPENER_4S_OVER_PREEMPT_3S',
        'TRUSCOTT_OPENER_4H_OVER_PREEMPT_3H',
        'TRUSCOTT_OPENER_PAS_OVER_PREEMPT_3S',
        'TRUSCOTT_OPENER_PAS_OVER_PREEMPT_3H',
        'competitief-opener-accept-3s-4s-na-x-zonder-truscott',
        'competitief-opener-accept-3h-4h-na-x-zonder-truscott',
        'rebid-1sa-na-2sa-3s-5kaart',
        'rebid-1sa-na-2sa-3h-5kaart',
        'rebid-resp-1sa-2sa-3s-4s',
        'rebid-resp-1sa-2sa-3s-3sa',
        'rebid-resp-1sa-2sa-3h-4h',
        'rebid-resp-1sa-2sa-3h-3sa',
        'rebid-opener-pas-3s-na-2o1-2s-min',
        'rebid-opener-pas-3h-na-2o1-2h-min',
        'nmf-opener-pas-3h-min',
        'nmf-opener-pas-3s-min',
      ];

      for (const id of nieuweRegelIds) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Basisregel ${id} moet bestaan`).toBeDefined();
        expect(typeof regel?.naam, `${id}.naam moet drietalig object zijn`).toBe('object');
        expect(typeof regel?.beschrijving, `${id}.beschrijving moet drietalig object zijn`).toBe(
          'object'
        );

        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschrijving = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(naam[taal].trim().length, `${id}.naam.${taal}`).toBeGreaterThan(0);
          expect(beschrijving[taal].trim().length, `${id}.beschrijving.${taal}`).toBeGreaterThan(0);
        }
        expect(naam.en, `${id}.naam.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschrijving.en, `${id}.beschrijving.en mag geen SA bevatten`).not.toMatch(
          /\b[1-7]?SA\b/
        );
      }
    });
  });
});
