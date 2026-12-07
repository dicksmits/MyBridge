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

describe('Sessie 328 — Structurele biedverbetering: overboden & gemiste manches in balans', () => {
  describe('A. Overboden contracten structureel terugdringen', () => {
    it('1. Volgbieder past met 13 HCP (6-kaart) op advancers preëmptieve 3♥-sprong na 1♣ – (1♥) – Pas – 3♥', () => {
      // N: A92.KQJT63.K6.84 (13 HCP, 3-6-2-2) na 1C – 1H – Pas – 3H (preëmptief 4-8 HCP)
      const hand = parseHandNaarKaarten('A92.KQJT63.K6.84');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'west' });
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod.type, `${label}: 13 HCP moet passen op preëmptieve 3♥`).toBe(BodType.Pas);
      }
    });

    it('2. Antwoorder met 10 HCP, 5-kaart ♥ en zonder ♣-stopper (Q7) herbiedt 2♥ i.p.v. 2SA na 1♦ – 1♥ – 1♠', () => {
      // N: 963.AQJ97.JT7.Q7 (10 HCP, 3-5-3-2, geen ♣-stopper)
      const hand = parseHandNaarKaarten('963.AQJ97.JT7.Q7');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'south' });
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod, `${label}: 5-kaart ♥ zonder ♣-stopper moet 2♥ bieden`).toMatchObject({
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('3. Antwoorder met 7 HCP en singleton ♠ past op 1♠ – 1SA – 3♠ (geen misfit-overbod 4♠)', () => {
      // W: 7.Q843.J962.KJ73 (7 HCP, 1-4-4-4, singleton ♠)
      const hand = parseHandNaarKaarten('7.Q843.J962.KJ73');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'west', dealer: 'east' });
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod.type, `${label}: 7 HCP met singleton ♠ moet passen op 3♠`).toBe(BodType.Pas);
      }
    });

    it('4. Antwoorder met vlakke 12 HCP (8 verliezers) inviteert 3♠ in 1-ronde-forcing 2/1 na 1♠ – 2♣ – 2♠, maar biedt 4♠ in 2/1 MF', () => {
      // S: K76.K765.AQ.T765 (12 HCP, 3-4-2-4, 8 verliezers)
      const hand = parseHandNaarKaarten('K76.K765.AQ.T765');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'south', dealer: 'north' });

      // NBB Standaard Hoog & Biedermeijer Groen (1-ronde-forcing 2/1): 3♠ invite
      for (const sys of [NBB_CLUB, BIEDERMEIJER_GROEN]) {
        const res = bepaalBieding(hand, ctx, sys);
        expect(res.bod, `${sys}: vlakke 12 HCP inviteert 3♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Schoppen,
        });
      }

      // Bridge TV (2/1 MF): 4♠ manche
      const resBtv = bepaalBieding(hand, ctx, BRIDGE_TV);
      expect(resBtv.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('5. Jacoby-antwoorder met vlakke 8 HCP (5-2-2-4, 8 verliezers) past op 1SA – 2♥ – 2♠ i.p.v. 2SA-overbod', () => {
      // S: KQT85.54.54.K876 (8 HCP, 5-2-2-4, 8 verliezers)
      const hand = parseHandNaarKaarten('KQT85.54.54.K876');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const ctx = bepaalBiedContext(calls, { speler: 'south', dealer: 'north' });
        const res = bepaalBieding(hand, ctx, systeem);
        expect(res.bod.type, `${label}: vlakke 8 HCP moet passen op 2♠`).toBe(BodType.Pas);
      }
    });

    it('6. Na 1♦ – (1♠) – X – Pas – 2♠(cue) toont antwoorder 5-kaart ♥ (3♥) en openaar verhoogt naar 4♥ i.p.v. 3SA', () => {
      // N: K9.J9652.T643.K7 (7 HCP, 5 ♥), S: 65.AK4.AQJ82.A93 (18 HCP, 3 ♥, geen ♠-stopper)
      const noord = parseHandNaarKaarten('K9.J9652.T643.K7');
      const zuid = parseHandNaarKaarten('65.AK4.AQJ82.A93');
      const callsNaCue: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const callsNa3H: BiedingMetSpeler[] = [
        ...callsNaCue,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const resN = bepaalBieding(
          noord,
          bepaalBiedContext(callsNaCue, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(resN.bod, `${label}: N toont 5♥ via 3♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Harten,
        });
        const resS = bepaalBieding(
          zuid,
          bepaalBiedContext(callsNa3H, { speler: 'south', dealer: 'south' }),
          systeem
        );
        expect(resS.bod, `${label}: S biedt 4♥ met 3-kaart ♥ en 18 HCP`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('7. Na 1♦ – (1♠) – X – Pas – 1SA haalt antwoorder met 6-kaart ♥ (7 HCP) uit naar 2♥', () => {
      // N: T72.AT8742.2.QJ7 (7 HCP, 3-6-1-3)
      const hand = parseHandNaarKaarten('T72.AT8742.2.QJ7');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(res.bod, `${label}: 6-kaart ♥ moet 1SA uitnemen naar 2♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Harten,
        });
      }
    });
  });

  describe('B. Gemiste manches & gemiste 8+ hoge-kleur fits structureel oplossen', () => {
    it('8. Opener met 19+ HCP en 4-kaart ♥ springt direct naar 4♥ na 1♣ – (1♦) – X', () => {
      // W: 6.AKJ4.J76.AKQJ9 (19 HCP, 1-4-3-5)
      const hand = parseHandNaarKaarten('6.AKJ4.J76.AKQJ9');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'west', dealer: 'west' }),
          systeem
        );
        expect(res.bod, `${label}: 19 HCP + 4♥ moet 4♥ bieden`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('9. Opener past NOOIT op partners negatieve doublet 1♠ – (2♦) – X zonder ♦-lengte maar herbiedt 2♠', () => {
      // E: AKJT5.KT7.643.Q8 (13 HCP, 5-3-3-2)
      const hand = parseHandNaarKaarten('AKJT5.KT7.643.Q8');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Double, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'east', dealer: 'west' }),
          systeem
        );
        expect(res.bod, `${label}: E moet 2♠ herbieden op negatief doublet`).toMatchObject({
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('10. Antwoorder met 13 HCP en 5-5 hoge kleuren biedt 4♠ na 1♣ – (1♦) – X – Pas – 1♠', () => {
      // W: KQ964.KQ765.K43. (13 HCP, 5-5-3-0)
      const hand = parseHandNaarKaarten('KQ964.KQ765.K43.');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Double, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'west', dealer: 'east' }),
          systeem
        );
        expect(res.bod, `${label}: 13 HCP + 5-5 moet 4♠ bieden`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('11. Doubleerder met 18 HCP en 4♠ verhoogt partners inviterende 2♠-sprong (1♣ – X – Pas – 2♠) naar 4♠', () => {
      // E: A763.KQ54.AKQ.65 (18 HCP, 4-4-3-2)
      const hand = parseHandNaarKaarten('A763.KQ54.AKQ.65');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'east', dealer: 'north' }),
          systeem
        );
        expect(res.bod, `${label}: 18 HCP + 4♠ moet 4♠ bieden op 2♠-sprong`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('12. Sterke hand met 17+ HCP zonder stopper (3-4-3-3) maakt een informatiedoublet op 1♦', () => {
      // N: AK6.KJT4.963.KQJ (17 HCP, 3-4-3-3, geen ♦-stopper)
      const hand = parseHandNaarKaarten('AK6.KJT4.963.KQJ');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'north', dealer: 'west' }),
          systeem
        );
        expect(res.bod.type, `${label}: 17 HCP zonder ♦-stopper moet X bieden`).toBe(
          BodType.Double
        );
      }
    });

    it('13. Opener met 5♠–4♥ (15 HCP) herbiedt 2♥ na 1♠ – 1SA en vindt de 9-kaart ♥-fit naar 4♥', () => {
      // S: AT876.KQ96.A4.Q3 (15 HCP, 5-4-2-2), N: 5.AT874.K653.JT4 (8 HCP, 1-5-4-3)
      const zuid = parseHandNaarKaarten('AT876.KQ96.A4.Q3');
      const noord = parseHandNaarKaarten('5.AT874.K653.JT4');
      const calls1: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const calls2: BiedingMetSpeler[] = [
        ...calls1,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const calls3: BiedingMetSpeler[] = [
        ...calls2,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const r1 = bepaalBieding(
          zuid,
          bepaalBiedContext(calls1, { speler: 'south', dealer: 'south' }),
          systeem
        );
        expect(r1.bod, `${label}: S herbiedt 2♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Harten,
        });
        const r2 = bepaalBieding(
          noord,
          bepaalBiedContext(calls2, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(r2.bod, `${label}: N inviteert 3♥ met 5♥ + singleton`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Harten,
        });
        const r3 = bepaalBieding(
          zuid,
          bepaalBiedContext(calls3, { speler: 'south', dealer: 'south' }),
          systeem
        );
        expect(r3.bod, `${label}: S accepteert naar 4♥`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('14. Antwoorder met 12 HCP biedt 4♠ na 1♦ – (X) – 1♠ – Pas – 2♠', () => {
      // N: A9843.K8.Q86.K54 (12 HCP, 5-2-3-3)
      const hand = parseHandNaarKaarten('A9843.K8.Q86.K54');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Double, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'north', dealer: 'south' }),
          systeem
        );
        expect(res.bod, `${label}: 12 HCP na 1♦-(X)-1♠-2♠ biedt 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('15. Sterke volgbieder (15 HCP, 6-4-2-1, 4 verliezers) biedt 4♥ na 1♣ – 1♥ – Pas – 2♥', () => {
      // W: 43.AKJT54.AK63.2 (15 HCP, 2-6-4-1, 4 verliezers)
      const hand = parseHandNaarKaarten('43.AKJT54.AK63.2');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'west', dealer: 'south' }),
          systeem
        );
        expect(res.bod, `${label}: 15 HCP + 6-4-2-1 biedt 4♥ op 2♥-steun`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
        });
      }
    });

    it('16. Advancer met 10 HCP en 4-kaart ♠ verhoogt partners 2♠-volgbod op zwakke 2♥ naar 4♠', () => {
      // N: K873.7642.A3.QJT (10 HCP, 4-4-2-3)
      const hand = parseHandNaarKaarten('K873.7642.A3.QJT');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'north', dealer: 'north' }),
          systeem
        );
        expect(res.bod, `${label}: 10 HCP + 4♠ verhoogt 2♠ na zwakke 2♥ naar 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('17. Monster-volgbieder met 8-kaart ♠ + renonce (≤4 verliezers) springt naar 4♠ i.p.v. 2♠', () => {
      // W: AKT86543..KQ65.6 (12 HCP, 8-0-4-1, 3 verliezers)
      const hand = parseHandNaarKaarten('AKT86543..KQ65.6');
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
      ];
      for (const { label, systeem } of ALLE_VIER_SYSTEMEN) {
        const res = bepaalBieding(
          hand,
          bepaalBiedContext(calls, { speler: 'west', dealer: 'south' }),
          systeem
        );
        expect(res.bod, `${label}: 8-kaart ♠ + renonce biedt 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });

    it('18. Checkback/NMF 10 HCP + 5♠ + singleton ♦ vindt 3-kaart ♠-fit en bereikt 4♠ tegen 14 HCP max', () => {
      // S: J8742.A95.J.A653 (10 HCP, 5-3-1-4), N: AK3.T72.KQT94.Q8 (14 HCP, 3-3-5-2)
      const zuid = parseHandNaarKaarten('J8742.A95.J.A653');
      const noord = parseHandNaarKaarten('AK3.T72.KQT94.Q8');
      const calls1: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const calls2: BiedingMetSpeler[] = [
        ...calls1,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const calls3: BiedingMetSpeler[] = [
        ...calls2,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const biedermeijerMetNmf: BiedSysteem = {
        ...({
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
        } as unknown as BiedSysteem),
      };
      for (const [label, sys] of [
        ['NBB Standaard Hoog', NBB_CLUB],
        ['Basis Checkback/NMF', biedermeijerMetNmf],
      ] as Array<[string, string | BiedSysteem]>) {
        const r1 = bepaalBieding(
          zuid,
          bepaalBiedContext(calls1, { speler: 'south', dealer: 'north' }),
          sys
        );
        expect(r1.bod, `${label}: 10 HCP + 5♠ + singleton opent Checkback/NMF 2♣`).toMatchObject({
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
        });
        const r2 = bepaalBieding(
          zuid,
          bepaalBiedContext(calls2, { speler: 'south', dealer: 'north' }),
          sys
        );
        expect(r2.bod, `${label}: S inviteert 3♠ na 2♠-fit`).toMatchObject({
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Schoppen,
        });
        const r3 = bepaalBieding(
          noord,
          bepaalBiedContext(calls3, { speler: 'north', dealer: 'north' }),
          sys
        );
        expect(r3.bod, `${label}: N (14 HCP max) accepteert 3♠ naar 4♠`).toMatchObject({
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Schoppen,
        });
      }
    });
  });

  describe('C. Volledige drietaligheid (Grondregel B16)', () => {
    it('19. Alle nieuwe Sessie 328-basisregels hebben NL, EN en FR naam en beschrijving', () => {
      const nieuweRegels = [
        'rebid-responder-2h-eigen-5kaart-na-1m-1h-1s',
        'negatief-doublet-resp-3h-5kaart-na-cue-2s',
        'negatief-doublet-opener-4h-na-cue-2s-3h',
        'negatief-doublet-resp-2h-6kaart-na-1sa',
        'negatief-doublet-rebid-4h-manche',
        'negatief-doublet-rebid-4s-manche',
        'negatief-doublet-rebid-eigen-5s-na-2niveau',
        'negatief-doublet-rebid-eigen-5h-na-2niveau',
        'negatief-doublet-resp-4s-na-1s',
        'negatief-doublet-resp-4h-na-1h',
        'info-double-opener-4s-na-2s',
        'info-double-opener-4h-na-2h',
        'takeout-double-sterk-17plus',
        'rebid-opener-tweede-kleur-2h-na-1s-1sa',
        'rebid-responder-3h-invite-na-1s-1sa-2h',
        'rebid-opener-accept-1s-1sa-2h-3h-4h',
        'overcall-rebid-4h-na-1h-2h',
        'overcall-rebid-4s-na-1s-2s',
        'advancer-4s-na-zwak-2dh-2s',
        'overcall-rebid-eigen-4s-monster',
        'nmf-resp-3s-invite-na-fit',
        'nmf-opener-accept-3s-4s',
      ];
      for (const id of nieuweRegels) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Basisregel ${id} ontbreekt`).toBeDefined();
        expect(typeof regel!.naam, `naam van ${id} moet meertalig object zijn`).toBe('object');
        expect(typeof regel!.beschrijving, `beschrijving van ${id} moet meertalig object zijn`).toBe('object');
        const naam = regel!.naam as { nl?: string; en?: string; fr?: string };
        const beschr = regel!.beschrijving as { nl?: string; en?: string; fr?: string };
        expect(naam.nl?.trim().length).toBeGreaterThan(0);
        expect(naam.en?.trim().length).toBeGreaterThan(0);
        expect(naam.fr?.trim().length).toBeGreaterThan(0);
        expect(beschr.nl?.trim().length).toBeGreaterThan(0);
        expect(beschr.en?.trim().length).toBeGreaterThan(0);
        expect(beschr.fr?.trim().length).toBeGreaterThan(0);
      }
    });
  });
});
