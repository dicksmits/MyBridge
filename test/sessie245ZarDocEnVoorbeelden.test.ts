import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { getBiddingRuleCatalog } from '../src/engine/bridge/biddingRuleCatalog';
import { ALLE_BASIS_FAMILIES } from '../src/data/bidding';
import { resolveBiedTekst } from '../src/engine/biddingSchema';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { importeerPbnVoorWerkplaats } from '../src/engine/composer/pbnWorkshop';
import { evaluerenHand } from '../src/engine/evaluator';
import {
  parsePbnDealNaarHanden,
  simuleerBenchmarkDeal,
  type BenchmarkDeal,
} from '../src/engine/biddingBenchmark';
import clubspelersSys from '../bidding-systems/nbb-standaard-hoog-clubspelers.json';
import { APP_SESSION, APP_VERSION } from '../src/config/version';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';

function vindFamilie(id: string) {
  const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === id);
  if (!fam) {
    throw new Error(`Ontbrekende conventiefamilie: ${id}`);
  }
  return fam;
}

function dealNaarPbnString(deal: Deal): string {
  const rangVolgorde: Rang[] = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  const kleuren: Kleur[] = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const formatHand = (hand: Kaart[]) =>
    kleuren
      .map((k) =>
        hand
          .filter((c) => c.kleur === k)
          .sort((a, b) => rangVolgorde.indexOf(a.rang) - rangVolgorde.indexOf(b.rang))
          .map((c) => (c.rang === Rang.Tien ? 'T' : c.rang))
          .join('')
      )
      .join('.');

  return `N:${formatHand(deal.north)} ${formatHand(deal.east)} ${formatHand(deal.south)} ${formatHand(deal.west)}`;
}

describe('Sessie 245 (Alpha 0.245) — Documentatie & Voorbeeldspellen voor Zar-punten weging', () => {
  it('1. Versie volgt sessienummer (minimaal Alpha 0.245) conform Grondregel B17', () => {
    expect(APP_SESSION).toBeGreaterThanOrEqual(245);
    expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
  });

  describe('2. Systeemoverzichten & helpteksten nuanceren 1-openingen en cuebids drietalig (NL / EN / FR)', () => {
    it('nuanceert BiddingRuleCatalog voor 1-openingen, controlebiedingen en Zar-evaluatie in NL, EN en FR', () => {
      const nl = getBiddingRuleCatalog(undefined, 'nl');
      const en = getBiddingRuleCatalog(undefined, 'en');
      const fr = getBiddingRuleCatalog(undefined, 'fr');

      const nlOpen = nl.find((r) => r.id === 'NBB_GROEN_1_OPENING')!.description;
      const enOpen = en.find((r) => r.id === 'NBB_GROEN_1_OPENING')!.description;
      const frOpen = fr.find((r) => r.id === 'NBB_GROEN_1_OPENING')!.description;

      expect(nlOpen).toContain('11 HCP');
      expect(nlOpen).toContain('28 Zar');
      expect(enOpen).toContain('11 HCP');
      expect(enOpen).toContain('28 Zar');
      expect(frOpen).toContain('11 H');
      expect(frOpen).toContain('28');
      expect(frOpen.toLowerCase()).toContain('zar');

      const nlCue = nl.find((r) => r.id === 'NBB_GROEN_5_CONTROLEBIEDINGEN')!.description;
      const enCue = en.find((r) => r.id === 'NBB_GROEN_5_CONTROLEBIEDINGEN')!.description;
      const frCue = fr.find((r) => r.id === 'NBB_GROEN_5_CONTROLEBIEDINGEN')!.description;

      expect(nlCue).toContain('15+ HCP');
      expect(nlCue).toContain('13–14 HCP');
      expect(nlCue).toContain('31 Zar');
      expect(enCue).toContain('15+ HCP');
      expect(enCue).toContain('13–14 HCP');
      expect(enCue).toContain('31 Zar');
      expect(frCue).toContain('15+ H');
      expect(frCue).toContain('13–14 H');
      expect(frCue).toContain('31');

      const nlZar = nl.find((r) => r.id === 'ZAR_POINTS_EVAL')!.description;
      const enZar = en.find((r) => r.id === 'ZAR_POINTS_EVAL')!.description;
      const frZar = fr.find((r) => r.id === 'ZAR_POINTS_EVAL')!.description;
      expect(nlZar).toContain('28');
      expect(nlZar).toContain('31');
      expect(enZar).toContain('28');
      expect(enZar).toContain('31');
      expect(frZar).toContain('28');
      expect(frZar).toContain('31');
    });

    it('nuanceert families.json (1-openingen & gemengde-cuebids) en clubspelers ruleOverrides in NL, EN en FR', () => {
      for (const famId of [
        'opening-1-vijfkaart-hoog',
        'opening-1-montreal-4432',
        'opening-1-vierkaart-hoog',
      ]) {
        const fam = vindFamilie(famId);
        expect(resolveBiedTekst(fam.beschrijving, 'nl')).toContain('11 HCP');
        expect(resolveBiedTekst(fam.beschrijving, 'nl')).toContain('28 Zar');
        expect(resolveBiedTekst(fam.beschrijving, 'en')).toContain('11 HCP');
        expect(resolveBiedTekst(fam.beschrijving, 'en')).toContain('28 Zar');
        expect(resolveBiedTekst(fam.beschrijving, 'fr')).toContain('11 H');
        expect(resolveBiedTekst(fam.beschrijving, 'fr')).toContain('28');
      }

      const cueFam = vindFamilie('gemengde-cuebids');
      expect(resolveBiedTekst(cueFam.beschrijving, 'nl')).toContain('15+ HCP');
      expect(resolveBiedTekst(cueFam.beschrijving, 'nl')).toContain('13–14 HCP');
      expect(resolveBiedTekst(cueFam.beschrijving, 'nl')).toContain('31 Zar');
      expect(resolveBiedTekst(cueFam.beschrijving, 'en')).toContain('15+ HCP');
      expect(resolveBiedTekst(cueFam.beschrijving, 'en')).toContain('13–14 HCP');
      expect(resolveBiedTekst(cueFam.beschrijving, 'en')).toContain('31 Zar');
      expect(resolveBiedTekst(cueFam.beschrijving, 'fr')).toContain('15+ H');
      expect(resolveBiedTekst(cueFam.beschrijving, 'fr')).toContain('13–14 H');
      expect(resolveBiedTekst(cueFam.beschrijving, 'fr')).toContain('31');

      const overrides = clubspelersSys.ruleOverrides as Record<
        string,
        { beschrijving?: { nl?: string; en?: string; fr?: string } }
      >;
      for (const id of [
        'cuebid-4c-na-major-fit',
        'cuebid-4d-na-major-fit',
        'cuebid-4h-na-schoppen-fit',
      ]) {
        const desc = overrides[id]?.beschrijving;
        expect(desc?.nl).toContain('13–14 HCP');
        expect(desc?.nl).toContain('31 Zar');
        expect(desc?.en).toContain('13–14 HCP');
        expect(desc?.en).toContain('31 Zar');
        expect(desc?.fr).toContain('13–14 H');
        expect(desc?.fr).toContain('31');
      }
    });

    it('toont de genuanceerde openingskracht-tekst in ConventionManagerView voor NL, EN en FR', () => {
      const nlHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(ConventionManagerView, { initieleWeergave: 'volledig' })
        )
      );
      expect(nlHtml).toContain('12+ HCP');
      expect(nlHtml).toContain('11 HCP');
      expect(nlHtml).toContain('28 Zar');

      const enHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'en' },
          createElement(ConventionManagerView, { initieleWeergave: 'volledig' })
        )
      );
      expect(enHtml).toContain('12+ HCP');
      expect(enHtml).toContain('11 HCP');
      expect(enHtml).toContain('28 Zar');

      const frHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'fr' },
          createElement(ConventionManagerView, { initieleWeergave: 'volledig' })
        )
      );
      expect(frHtml).toContain('12+ H');
      expect(frHtml).toContain('11 H');
      expect(frHtml).toContain('28');
    });
  });

  describe('3. Verrijkte voorbeeldspellen voor NBB Standaard Hoog en 5-kaart Hoog / 2/1', () => {
    it('bevat in voorbeeld-paren-clubavond.pbn de oude borden 1-5 én 2 geldige nieuwe Zar-borden (6 & 7)', () => {
      const parenPad = path.resolve(
        process.cwd(),
        'examples/tournaments/voorbeeld-paren-clubavond.pbn'
      );
      const raw = fs.readFileSync(parenPad, 'utf-8');
      const tour = createHistoricalTournamentFromPbn(raw, 'voorbeeld-paren-clubavond');
      const workshopSpellen = importeerPbnVoorWerkplaats(raw);

      expect(tour.boards).toHaveLength(7);
      expect(workshopSpellen).toHaveLength(7);
      expect(tour.boards.slice(0, 5).map((b) => b.boardNumber)).toEqual([1, 2, 3, 4, 5]);

      for (const board of tour.boards) {
        const kaarten = [
          ...board.deal.north,
          ...board.deal.east,
          ...board.deal.south,
          ...board.deal.west,
        ];
        expect(kaarten).toHaveLength(52);
        expect(new Set(kaarten.map((k) => `${k.kleur}-${k.rang}`)).size).toBe(52);
      }

      // Board 6: 11 HCP, >= 28 Zar (6-5) opent op 1-niveau in NBB Standaard Hoog en 5-kaart Hoog / 2/1
      const b6 = tour.boards[5];
      const b6Eval = evaluerenHand(b6.deal.north);
      expect(b6Eval.hcp).toBe(11);
      expect(b6Eval.zarPunten).toBeGreaterThanOrEqual(28);
      const b6Pbn = dealNaarPbnString(b6.deal);
      expect(parsePbnDealNaarHanden(b6Pbn).north).toHaveLength(13);

      const b6Deal: BenchmarkDeal = {
        id: 'paren-b6',
        categorie: 'zar',
        bron: 'voorbeeld-paren-clubavond.pbn',
        pbnDeal: b6Pbn,
        gever: 'N',
        kwetsbaar: 'None',
        verwachting: { acceptabeleContracten: ['4S'] },
      };
      const b6Nbb = simuleerBenchmarkDeal(b6Deal, 'standaard-vijfkaart-hoog');
      const b6Btv = simuleerBenchmarkDeal(b6Deal, 'bridge-tv-v1-12');
      expect(b6Nbb.stappen[0].bodPbn).toBe('1S');
      expect(b6Btv.stappen[0].bodPbn).toBe('1S');
      expect(b6Nbb.gebodenContract).toBe('4S');
      expect(b6Btv.gebodenContract).toBe('4S');

      // Board 7: 13 HCP, >= 31 Zar doet na vastgestelde troef-fit een 4-niveau controlebod in NBB Standaard Hoog
      const b7 = tour.boards[6];
      const b7Eval = evaluerenHand(b7.deal.north);
      expect(b7Eval.hcp).toBe(13);
      expect(b7Eval.zarPunten).toBeGreaterThanOrEqual(31);
      const b7Deal: BenchmarkDeal = {
        id: 'paren-b7',
        categorie: 'zar',
        bron: 'voorbeeld-paren-clubavond.pbn',
        pbnDeal: dealNaarPbnString(b7.deal),
        gever: 'N',
        kwetsbaar: 'EW',
        verwachting: { acceptabeleContracten: ['4H'] },
      };
      const b7Nbb = simuleerBenchmarkDeal(b7Deal, 'standaard-vijfkaart-hoog');
      expect(b7Nbb.biedverloop).toContain('4C');
      expect(b7Nbb.regelIds).toContain('cuebid-4c-na-major-fit');
      expect(b7Nbb.gebodenContract).toBe('4H');
    });

    it('bevat in voorbeeld-viertallen-imp.pbn de oude borden 1-4 én 2 geldige nieuwe Zar-borden (5 & 6)', () => {
      const impPad = path.resolve(
        process.cwd(),
        'examples/tournaments/voorbeeld-viertallen-imp.pbn'
      );
      const raw = fs.readFileSync(impPad, 'utf-8');
      const tour = createHistoricalTournamentFromPbn(raw, 'voorbeeld-viertallen-imp');
      const workshopSpellen = importeerPbnVoorWerkplaats(raw);

      expect(tour.boards).toHaveLength(6);
      expect(workshopSpellen).toHaveLength(6);
      expect(tour.boards.slice(0, 4).map((b) => b.boardNumber)).toEqual([1, 2, 3, 4]);

      for (const board of tour.boards) {
        const kaarten = [
          ...board.deal.north,
          ...board.deal.east,
          ...board.deal.south,
          ...board.deal.west,
        ];
        expect(kaarten).toHaveLength(52);
        expect(new Set(kaarten.map((k) => `${k.kleur}-${k.rang}`)).size).toBe(52);
      }

      // Board 5: 11 HCP, >= 28 Zar (6-4-3-0 met renonce) opent 1♥ in zowel NBB Standaard Hoog als 5-kaart Hoog / 2/1
      const b5 = tour.boards[4];
      const b5Eval = evaluerenHand(b5.deal.north);
      expect(b5Eval.hcp).toBe(11);
      expect(b5Eval.zarPunten).toBeGreaterThanOrEqual(28);
      const b5Deal: BenchmarkDeal = {
        id: 'imp-b5',
        categorie: 'zar',
        bron: 'voorbeeld-viertallen-imp.pbn',
        pbnDeal: dealNaarPbnString(b5.deal),
        gever: 'N',
        kwetsbaar: 'NS',
        verwachting: { acceptabeleContracten: ['4H'] },
      };
      const b5Nbb = simuleerBenchmarkDeal(b5Deal, 'standaard-vijfkaart-hoog');
      const b5Btv = simuleerBenchmarkDeal(b5Deal, 'bridge-tv-v1-12');
      expect(b5Nbb.stappen[0].bodPbn).toBe('1H');
      expect(b5Btv.stappen[0].bodPbn).toBe('1H');
      expect(b5Nbb.gebodenContract).toBe('4H');
      expect(b5Btv.gebodenContract).toBe('4H');

      // Board 6: 14 HCP, >= 31 Zar doet in zowel 5-kaart Hoog / 2/1 als NBB Standaard Hoog een 4-niveau cuebid naar 6♠
      const b6 = tour.boards[5];
      const b6Eval = evaluerenHand(b6.deal.north);
      expect(b6Eval.hcp).toBe(14);
      expect(b6Eval.zarPunten).toBeGreaterThanOrEqual(31);
      const b6Deal: BenchmarkDeal = {
        id: 'imp-b6',
        categorie: 'zar',
        bron: 'voorbeeld-viertallen-imp.pbn',
        pbnDeal: dealNaarPbnString(b6.deal),
        gever: 'N',
        kwetsbaar: 'None',
        verwachting: { acceptabeleContracten: ['6S'] },
      };
      const b6Nbb = simuleerBenchmarkDeal(b6Deal, 'standaard-vijfkaart-hoog');
      const b6Btv = simuleerBenchmarkDeal(b6Deal, 'bridge-tv-v1-12');
      expect(b6Nbb.biedverloop).toContain('4D');
      expect(b6Btv.biedverloop).toContain('4C');
      expect(b6Nbb.gebodenContract).toBe('6S');
      expect(b6Btv.gebodenContract).toBe('6S');
    });
  });
});
