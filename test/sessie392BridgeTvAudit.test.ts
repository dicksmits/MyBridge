import { describe, expect, it } from 'vitest';
import bridgeTvJsonRaw from '../examples/bridge-tv/bridge-tv.json';
import { ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS } from '../src/data/bidding';
import { haalVoorbeeldBiedSysteem } from '../src/data/examplesRegistry';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { resolveBiedTekst, type BiedSysteem, type BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

type Kwetsbaarheid = 'geen' | 'wij' | 'zij' | 'allen';
type BiedingMetSpeler = Bieding & { speler: Speler };

const BRIDGE_TV = bridgeTvJsonRaw as unknown as BiedSysteem;
const BRIDGE_TV_PROFIEL = bridgeTvJsonRaw as unknown as BiedSysteemProfiel;

const P = (speler: Speler): BiedingMetSpeler => ({ type: BodType.Pas, speler });
const B = (niveau: number, kleur: BiedKleur, speler: Speler): BiedingMetSpeler => ({
  type: BodType.Bod,
  niveau,
  kleur,
  speler,
});
const X = (speler: Speler): BiedingMetSpeler => ({ type: BodType.Double, speler });
const XX = (speler: Speler): BiedingMetSpeler => ({ type: BodType.Redouble, speler });

function kwetsbaarheidObject(kw: Kwetsbaarheid): { wij: boolean; zij: boolean } {
  if (kw === 'allen') return { wij: true, zij: true };
  if (kw === 'wij') return { wij: true, zij: false };
  if (kw === 'zij') return { wij: false, zij: true };
  return { wij: false, zij: false };
}

function bied(
  pbn: string,
  calls: BiedingMetSpeler[],
  speler: Speler,
  dealer: Speler,
  kwetsbaarheid: Kwetsbaarheid = 'geen'
) {
  const ctx = bepaalBiedContext(calls, {
    speler,
    dealer,
    kwetsbaarheid: kwetsbaarheidObject(kwetsbaarheid),
  });
  return bepaalBieding(parseHandNaarKaarten(pbn), ctx, BRIDGE_TV);
}

describe('Sessie 392 — Volledige audit en opschoning van Bridge TV (v1.12) & voorbeeldsystemen-tooltip', () => {
  describe('1. Tooltips & systeembeschrijvingen (NL / EN / FR)', () => {
    it('bevat geen Muiderberg meer in de Voorbeeldsystemen-tooltip en beschrijft Amersfoort (1♦/1♥-transfers, 4-4-3-2 1♣) & inverted minors accuraat', () => {
      const btvVoorbeeld = haalVoorbeeldBiedSysteem('bridge-tv-v1-12');
      expect(btvVoorbeeld).toBeDefined();
      expect(btvVoorbeeld!.naam).toBe('Bridge TV (v1.12)');
      expect(btvVoorbeeld!.korteBeschrijving).not.toMatch(/Muiderberg/i);
      expect(btvVoorbeeld!.korteBeschrijving).toMatch(/Amersfoort/i);
      expect(btvVoorbeeld!.korteBeschrijving).toMatch(/inverted minors/i);

      const beschrNl = resolveBiedTekst(BRIDGE_TV.beschrijving, 'nl');
      const beschrEn = resolveBiedTekst(BRIDGE_TV.beschrijving, 'en');
      const beschrFr = resolveBiedTekst(BRIDGE_TV.beschrijving, 'fr');

      expect(beschrNl).not.toMatch(/Muiderberg/i);
      expect(beschrNl).not.toMatch(/Transfer Walsh/i);
      expect(beschrNl).toMatch(/Amersfoort/i);
      expect(beschrNl).toMatch(/4♠-4♥-3♦-2♣|inverted minors/i);

      expect(beschrEn).not.toMatch(/Muiderberg|Transfer Walsh/i);
      expect(beschrEn).toMatch(/Amersfoort/i);
      expect(beschrEn).toMatch(/inverted minors/i);

      expect(beschrFr).not.toMatch(/Muiderberg|Transfer Walsh/i);
      expect(beschrFr).toMatch(/Amersfoort/i);
      expect(beschrFr).toMatch(/mineures inversées|inverted minors/i);
    });
  });

  describe('2. Uitkomen & signaleren volgens Bridge TV (v1.12)', () => {
    it('heeft geen ongedocumenteerde Smith-echo, behoudt laag=even telling en beschrijft SA-uitkomsten conform document', () => {
      const leads = bepaalStandaardUitkomenEnSignaleren(BRIDGE_TV_PROFIEL);
      expect(leads.smithEcho).toBe(false);
      expect(leads.tellenStijl).toBe('laag-even');
      expect(leads.aanloopStijl).toBe('laag-aan');
      expect(leads.uitkomstKleurStijl).toBe('1-3-5');
      expect(leads.uitkomstSAStijl).toBe('kleintje-plaatje-2e-slecht');

      const uitkomsten = bepaalStandaardUitkomsten(BRIDGE_TV_PROFIEL);
      // In de engine is 'laag-hoog-even' de canonieke mapping voor tellenStijl 'laag-even' (laag = even, hoog = oneven)
      expect(uitkomsten.signaleren.aanAf).toBe('laag-aan');
      expect(uitkomsten.signaleren.distributie).toBe('laag-hoog-even');

      // SA-combinatieregels mogen niet meer ten onrechte "4e van boven" / "4th best" / "4e meilleure" vermelden
      const regels = uitkomsten.combinatieRegels ?? [];
      const axxxRegel = regels.find((r) => r.id === 'axxx-ab85');
      const ahxRegel = regels.find((r) => r.id === 'ahx');
      expect(axxxRegel).toBeDefined();
      expect(ahxRegel).toBeDefined();
      for (const r of [axxxRegel!, ahxRegel!]) {
        expect(resolveBiedTekst(r.saUitkomst, 'nl')).not.toMatch(/4e van boven/i);
        expect(resolveBiedTekst(r.saUitkomst, 'en')).not.toMatch(/4th best/i);
        expect(resolveBiedTekst(r.saUitkomst, 'fr')).not.toMatch(/4e meilleure/i);
      }
    });
  });

  describe('3. Herstel foutieve & tegenstrijdige regels in bridge-tv.json', () => {
    it('Gambling 3SA opent op dichte 7+ ♣/♦ zonder zij-A/H, weigert elke zij-A of zij-H, en gebruikt canonieke Rang-waarden ["A","K","Q"]', () => {
      const override = BRIDGE_TV.ruleOverrides?.['GAMBLING_3NT_OPEN_C'];
      expect(override).toBeDefined();
      const anyOf = override!.condities?.anyOf ?? [];
      expect(anyOf.length).toBe(2);
      expect(anyOf[0].honourKwaliteit?.klaveren?.vereistePlaatjes).toEqual(['A', 'K', 'Q']);
      expect(anyOf[1].honourKwaliteit?.ruiten?.vereistePlaatjes).toEqual(['A', 'K', 'Q']);

      // Pure dichte 7-kaart ♣ / ♦ zonder zij-Aas of -Heer -> 3SA
      expect(bied('84.97.Q6.AKQJ842', [], 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(bied('84.97.AKQJ842.Q6', [], 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });

      // Met zij-Aas of zij-Heer -> GEEN 3SA
      expect(bied('A4.97.86.AKQJ842', [], 'north', 'north').bod).not.toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
      expect(bied('K4.97.86.AKQJ842', [], 'north', 'north').bod).not.toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('lijnt labels & beschrijvingen (NL/EN/FR) uit met condities voor 2/1 2♣ (12+), Fit-Invite 2SA, Inverted Minor splinters en 3♠ na 1♣–1♥–2♦–3♦', () => {
      const custom = BRIDGE_TV.customRules ?? [];
      const vind = (id: string) => custom.find((r) => r.id === id);

      // 2/1 GF 2♣ regels: titel & beschrijving 12+ HCP in NL/EN/FR (geen 10+ HCP)
      for (const id of ['btv-antw-1d-2c-mf', 'btv-antw-1h-2c-fit', 'btv-antw-1s-2c-fit']) {
        const regel = vind(id);
        expect(regel, `${id} moet bestaan`).toBeDefined();
        expect(regel!.condities.hcp?.min).toBe(12);
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(resolveBiedTekst(regel!.naam, taal)).toMatch(/12\+/);
          expect(resolveBiedTekst(regel!.naam, taal)).not.toMatch(/10\+/);
          expect(resolveBiedTekst(regel!.beschrijving, taal)).toMatch(/12\+/);
          expect(resolveBiedTekst(regel!.beschrijving, taal)).not.toMatch(/10\+/);
        }
      }

      // 1♥/1♠ – 2SA: Fit-Invite (GEEN Jacoby 2SA, GEEN 12+ HCP)
      for (const id of ['btv-antw-1h-2sa', 'btv-antw-1s-2sa']) {
        const regel = vind(id);
        expect(regel, `${id} moet bestaan`).toBeDefined();
        expect(regel!.forcingStatus).toBe('inviterend');
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(resolveBiedTekst(regel!.naam, taal)).not.toMatch(/Jacoby|12\+/i);
          expect(resolveBiedTekst(regel!.beschrijving, taal)).not.toMatch(/Jacoby|12\+/i);
        }
      }

      // Inverted minor splinters: 1♣–2♣–3♠ en 1♦–2♦–3♣ (geen Amersfoort / 1♦–1♥/1♠ copy-paste)
      const spl1c = vind('btv-inv-rebid-1c-splinter-3s');
      const spl1d = vind('btv-inv-rebid-1d-splinter-3c');
      expect(spl1c).toBeDefined();
      expect(spl1d).toBeDefined();
      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(resolveBiedTekst(spl1c!.naam, taal)).not.toMatch(/Amersfoort|1♥/i);
        expect(resolveBiedTekst(spl1c!.naam, taal)).toMatch(/1♣.*2♣|2♣/);
        expect(resolveBiedTekst(spl1d!.naam, taal)).not.toMatch(/1♥\/1♠/i);
        expect(resolveBiedTekst(spl1d!.naam, taal)).toMatch(/1♦.*2♦|2♦/);
      }

      // btv-rev-1c-1h-2d-3d-3s: bod is 3S en naam/beschrijving spreken over 3♠ (niet 3♥)
      const rev3s = vind('btv-rev-1c-1h-2d-3d-3s');
      expect(rev3s).toBeDefined();
      expect(rev3s!.bod).toBe('3S');
      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(resolveBiedTekst(rev3s!.naam, taal)).toContain('3♠');
        expect(resolveBiedTekst(rev3s!.naam, taal)).not.toContain('3♥');
        expect(resolveBiedTekst(rev3s!.beschrijving, taal)).toContain('3♠');
        expect(resolveBiedTekst(rev3s!.beschrijving, taal)).not.toContain('3♥');
      }
    });

    it('1SA–(X)–XX–(PAS)–2♣–(PAS): zwak met 5+ ♣ past, zwak met 5+ ♦ biedt 2♦, en 8+ HCP biedt door (2SA / 3SA)', () => {
      const basisCalls = [
        B(1, BiedKleur.SansAtout, 'north'),
        X('east'),
        XX('south'),
        P('west'),
        B(2, BiedKleur.Klaveren, 'north'),
        P('east'),
      ];

      // 0–7 HCP met 5+ ♣ -> PAS
      expect(bied('984.763.84.Q9762', basisCalls, 'south', 'north').bod.type).toBe(BodType.Pas);
      // 0–7 HCP met 5+ ♦ -> 2♦
      expect(bied('984.763.Q9762.84', basisCalls, 'south', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
      });
      // 8–9 HCP zonder 5M -> 2SA invite
      expect(bied('KJ4.Q84.K962.873', basisCalls, 'south', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
      // 10+ HCP zonder 5M -> 3SA manche
      expect(bied('KJ4.A84.K962.873', basisCalls, 'south', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('Zwakke 2 (2♦/2♥/2♠): 6-kaart opent in elke positie en kwetsbaarheid; 5-kaart alléén 1e/3e hand NV tegen Wel', () => {
      // 6-kaart ♥ (7 HCP): MOET 2♥ openen in 2e hand en wanneer kwetsbaar
      const hand6H = '84.KQJ974.863.J4';
      expect(bied(hand6H, [P('west')], 'north', 'west', 'geen').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
      expect(bied(hand6H, [], 'north', 'north', 'allen').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });

      // 5-kaart ♥ (8 HCP): opent 2♥ in 1e/3e hand NV-tegen-Wel ('zij'), maar PAST in 2e hand zelfs NV-tegen-Wel
      const hand5H = '83.QJ964.832.KT5';
      expect(bied(hand5H, [], 'north', 'north', 'zij').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
      expect(bied(hand5H, [P('west')], 'north', 'west', 'zij').bod.type).toBe(BodType.Pas);

      // 5-kaart ♠ (8 HCP): opent 2♠ in 1e hand NV-tegen-Wel ('zij'), maar PAST in 2e hand
      const hand5S = 'QJ964.83.832.KT5';
      expect(bied(hand5S, [], 'north', 'north', 'zij').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
      expect(bied(hand5S, [P('west')], 'north', 'west', 'zij').bod.type).toBe(BodType.Pas);
    });

    it('Regel van 20 opent vanaf 10 HCP (niet op 9 HCP)', () => {
      // 9 HCP, 6-5 (6+5+9 = 20): geen 1-niveau opening in Bridge TV v1.12 (document: 10–11 HCP)
      const hand9Hcp65 = '8.KQJ974.KT965.4';
      const bod9 = bied(hand9Hcp65, [], 'north', 'north', 'allen').bod;
      expect(bod9).not.toMatchObject({ type: BodType.Bod, niveau: 1 });

      // 10 HCP, 5-5 (5+5+10 = 20): opent wel 1♠
      const hand10Hcp55 = 'KQJ94.KJ965.84.4';
      expect(bied(hand10Hcp55, [], 'north', 'north', 'allen').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });
  });

  describe('4. Ontbrekende conventievervolgen uit Bridge TV (v1.12)', () => {
    it('Stayman 1SA–2♣–2♦ gebruikt echte Stayman-regels voor 2SA-invite (8–9) en 3SA (10–15), niet het forcing-vangnet', () => {
      const calls = [
        B(1, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(2, BiedKleur.Klaveren, 'south'),
        P('west'),
        B(2, BiedKleur.Ruiten, 'north'),
        P('east'),
      ];
      // 8 HCP, 4♥-3♠ -> 2SA via Stayman-regel (niet forcing-vangnet)
      const res2sa = bied('K84.Q762.K84.763', calls, 'south', 'north');
      expect(res2sa.bod).toMatchObject({ type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout });
      expect(res2sa.bod.analyse?.herkomst?.familieId).not.toBe('forcing-vangnet');

      // 11 HCP, 4♥-3♠ -> 3SA via Stayman-regel
      const res3sa = bied('K84.AQ62.K84.763', calls, 'south', 'north');
      expect(res3sa.bod).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout });
      expect(res3sa.bod.analyse?.herkomst?.familieId).not.toBe('forcing-vangnet');
    });

    it('2SA–3♠ (beide lage kleuren) heeft 4♣/4♦ fitvastlegging en 4SA afwijzing (geen 4♠ vangnet), en 2SA–4♠ heeft 5♣ positief', () => {
      const calls2sa3s = [
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(3, BiedKleur.Schoppen, 'south'),
        P('west'),
      ];
      // Opener 21 HCP met 4♣ -> 4♣
      expect(bied('AK4.AK7.Q64.AJ83', calls2sa3s, 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Klaveren,
      });
      // Opener 21 HCP met 4♦ -> 4♦
      expect(bied('AK4.AK7.AJ83.Q64', calls2sa3s, 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Ruiten,
      });
      // Opener 20 HCP minimum met 2-2 in de lage kleuren -> 4SA afwijzend
      expect(bied('AKQ4.AKJ7.Q6.A83', calls2sa3s, 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.SansAtout,
      });

      // 2SA–4♠ (6+ ♦ sleminvite) -> opener met 4♦ (of 3♦ + 21-22 HCP) biedt positief 5♣ (alert)
      const calls2sa4s = [
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(4, BiedKleur.Schoppen, 'south'),
        P('west'),
      ];
      expect(bied('AK4.AK7.AQ64.K83', calls2sa4s, 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 5,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });

    it('Michaels (1♦)–3♦ (5–5 ♣+♠) heeft partnerantwoorden 3♠, 4♣ en 4♠', () => {
      const calls = [
        B(1, BiedKleur.Ruiten, 'west'),
        B(3, BiedKleur.Ruiten, 'north'),
        P('east'),
      ];
      // 3-kaart ♠, zwak -> 3♠ voorkeur
      expect(bied('Q84.K962.743.962', calls, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
      // 4-kaart ♣, 2-kaart ♠, zwak -> 4♣ voorkeur
      expect(bied('84.K962.743.Q962', calls, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Klaveren,
      });
      // 3-kaart ♠ en 11 HCP -> 4♠ manche
      expect(bied('A84.KQ62.743.K62', calls, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('Landy (1SA)–X doubleert met sterke eigen 1SA (16+ HCP, conform BM-075) en ondersteunt system-on Stayman', () => {
      // 16 HCP gebalanceerd -> Landy X (alert)
      expect(
        bied('AK4.KJ7.Q964.K83', [B(1, BiedKleur.SansAtout, 'west')], 'north', 'west').bod
      ).toMatchObject({
        type: BodType.Double,
        alert: true,
      });
      // System-on 2♣ Stayman na (1SA)–X–(PAS) met 8 HCP en 4-4 hoog
      expect(
        bied(
          'KJ84.Q976.K42.73',
          [B(1, BiedKleur.SansAtout, 'west'), X('north'), P('east')],
          'south',
          'west'
        ).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('Fit-invite cuebids in competitie werken ook over 1♥–(2♦) en 1♠–(2♣/2♦/2♥)', () => {
      // 1♥ – (2♦) – 3♦ (10+ HCP, 3+ ♥)
      expect(
        bied('J73.K84.73.AQ842', [B(1, BiedKleur.Harten, 'north'), B(2, BiedKleur.Ruiten, 'east')], 'south', 'north').bod
      ).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten, alert: true });

      // 1♠ – (2♣) – 3♣ (10+ HCP, 3+ ♠)
      expect(
        bied('K84.AQ84.J762.73', [B(1, BiedKleur.Schoppen, 'north'), B(2, BiedKleur.Klaveren, 'east')], 'south', 'north').bod
      ).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, alert: true });

      // 1♠ – (2♦) – 3♦ (10+ HCP, 3+ ♠)
      expect(
        bied('K84.AQ84.73.J762', [B(1, BiedKleur.Schoppen, 'north'), B(2, BiedKleur.Ruiten, 'east')], 'south', 'north').bod
      ).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten, alert: true });

      // 1♠ – (2♥) – 3♥ (10+ HCP, 3+ ♠)
      expect(
        bied('K84.73.AQ84.J762', [B(1, BiedKleur.Schoppen, 'north'), B(2, BiedKleur.Harten, 'east')], 'south', 'north').bod
      ).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, alert: true });
    });

    it('Lebensohl na (Zwakke 2)–X–(PAS): verplicht 3♣-relais door doubleerder, zwak afzwaaien na 3♣ en directe constructieve 3-biedingen (8–11 HCP)', () => {
      // Doubleerder biedt verplicht 3♣ via Lebensohl-regel (niet forcing-vangnet) na (2♥)–X–PAS–2SA–PAS
      const callsNa2sa = [
        B(2, BiedKleur.Harten, 'west'),
        X('north'),
        P('east'),
        B(2, BiedKleur.SansAtout, 'south'),
        P('west'),
      ];
      const res3c = bied('AQ84.7.KJ94.K863', callsNa2sa, 'north', 'west');
      expect(res3c.bod).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, alert: true });
      expect(res3c.bod.analyse?.herkomst?.familieId).not.toBe('forcing-vangnet');

      // Antwoorder met zwakke ♣-hand (0–7 HCP) past op 3♣
      const callsNa3c = [...callsNa2sa, B(3, BiedKleur.Klaveren, 'north'), P('east')];
      expect(bied('974.863.74.Q9862', callsNa3c, 'south', 'west').bod.type).toBe(BodType.Pas);
      // Antwoorder met zwakke ♦-hand (0–7 HCP) zwaait af in 3♦
      expect(bied('974.863.Q9862.74', callsNa3c, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
      });

      // Direct constructief 3♣ / 3♦ / 3♠ (8–11 HCP) na (2♥)–X–PAS
      const callsNaX = [B(2, BiedKleur.Harten, 'west'), X('north'), P('east')];
      expect(bied('974.86.K74.AQ862', callsNaX, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Klaveren,
      });
      expect(bied('974.86.AQ862.K74', callsNaX, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
      });
      expect(bied('AQ862.86.K74.974', callsNaX, 'south', 'west').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('blijft structureel geldig, conflictvrij en onder de 120 customRules', () => {
      const validatie = valideerBiedSysteemData({
        systeem: BRIDGE_TV,
        regels: ALLE_BASIS_REGELS,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(validatie.isGeldig, validatie.fouten.join('; ')).toBe(true);
      expect(detecteerSysteemConflicten(BRIDGE_TV_PROFIEL)).toEqual([]);
      expect((BRIDGE_TV.customRules ?? []).length).toBeLessThan(120);
    });
  });
});
