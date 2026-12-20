import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { HandComposer } from '../src/ui/components/HandComposer';
import { GameTable } from '../src/ui/components/GameTable';
import {
  MIN_BATCH_AANTAL,
  MAX_BATCH_AANTAL,
  begrensBatchAantal,
  genereerWerkplaatsBatch,
  maakWerkplaatsPbnBestandsnaam,
  exporteerWerkplaatsSpellenNaarPbn,
  importeerPbnVoorWerkplaats,
  bouwCriteriaOmschrijvingMetSymbolen,
} from '../src/engine/composer/pbnWorkshop';
import { dealerForBoard, vulnerabilityForBoard } from '../src/engine/dealer';
import { berekenHcp, berekenKleurlengtes } from '../src/engine/evaluator';
import { Kleur } from '../src/types/cards';
import { generateDeal } from '../src/engine/composer/handComposerEngine';

describe('Sessie 414 — Handwerkplaats: batch-generatie (1–100 spellen) & PBN-export', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Validatie & begrenzing aantal spellen (1–100)', () => {
    it('begrenst aantallen strikt tussen 1 en 100 met fallback op 1', () => {
      expect(MIN_BATCH_AANTAL).toBe(1);
      expect(MAX_BATCH_AANTAL).toBe(100);
      expect(begrensBatchAantal(1)).toBe(1);
      expect(begrensBatchAantal(16)).toBe(16);
      expect(begrensBatchAantal(100)).toBe(100);
      expect(begrensBatchAantal(0)).toBe(1);
      expect(begrensBatchAantal(-5)).toBe(1);
      expect(begrensBatchAantal(101)).toBe(100);
      expect(begrensBatchAantal(999)).toBe(100);
      expect(begrensBatchAantal(Number.NaN)).toBe(1);
      expect(begrensBatchAantal(12.8)).toBe(12);
    });
  });

  describe('2. Batch-generatie, 16-spellen-cyclus & vangnet', () => {
    it('genereert opeenvolgende spellen met correcte gever en kwetsbaarheid over een volledige 16-spellen-cyclus', () => {
      const startBord = 5;
      const res = genereerWerkplaatsBatch({
        aantalSpellen: 16,
        startBordNummer: startBord,
        constraints: {
          players: {
            south: {
              hcpRange: { min: 10, max: 20 },
              suitLength: { [Kleur.Schoppen]: { min: 4 } },
            },
          },
          maxAttempts: 2000,
        },
        event: 'Clubtraining',
        date: '2026.12.20',
      });

      expect(res.aangevraagd).toBe(16);
      expect(res.gegenereerd).toBe(16);
      expect(res.gestoptDoorLimiet).toBe(false);
      expect(res.spellen).toHaveLength(16);

      for (let i = 0; i < 16; i++) {
        const spel = res.spellen[i];
        const verwachtBord = startBord + i;
        expect(spel.boardNumber).toBe(verwachtBord);
        expect(spel.dealer).toBe(dealerForBoard(verwachtBord));
        expect(spel.vulnerable).toBe(vulnerabilityForBoard(verwachtBord));
        expect(spel.event).toBe('Clubtraining');
        expect(spel.date).toBe('2026.12.20');

        // Criteria worden per spel opnieuw gecontroleerd
        const hcpZuid = berekenHcp(spel.deal.south);
        const lengtesZuid = berekenKleurlengtes(spel.deal.south);
        expect(hcpZuid).toBeGreaterThanOrEqual(10);
        expect(hcpZuid).toBeLessThanOrEqual(20);
        expect(lengtesZuid[Kleur.Schoppen]).toBeGreaterThanOrEqual(4);
      }
    });

    it('vangt te strenge criteria en time-outs netjes af met deelresultaat', () => {
      let teller = 0;
      const criteriaRes = genereerWerkplaatsBatch({
        aantalSpellen: 5,
        startBordNummer: 1,
        constraints: {},
        dealGenerator: () => {
          teller++;
          if (teller <= 2) return generateDeal({});
          throw new Error('Te streng');
        },
      });
      expect(criteriaRes.gestoptDoorLimiet).toBe(true);
      expect(criteriaRes.reden).toBe('criteria');
      expect(criteriaRes.gegenereerd).toBe(2);
      expect(criteriaRes.spellen).toHaveLength(2);

      let klok = 0;
      const timeoutRes = genereerWerkplaatsBatch({
        aantalSpellen: 10,
        startBordNummer: 1,
        constraints: {},
        maxDuurMs: 100,
        now: () => {
          klok += 60;
          return klok;
        },
      });
      expect(timeoutRes.gestoptDoorLimiet).toBe(true);
      expect(timeoutRes.reden).toBe('timeout');
      expect(timeoutRes.gegenereerd).toBeGreaterThanOrEqual(1);
      expect(timeoutRes.gegenereerd).toBeLessThan(10);
    });
  });

  describe('3. PBN-export, bestandsnaam & round-trip', () => {
    it('maakt een herkenbare bestandsnaam met startnummer, eindnummer en datum', () => {
      const datum = new Date('2026-12-20T12:00:00Z');
      expect(maakWerkplaatsPbnBestandsnaam([{ boardNumber: 3 }], datum)).toBe(
        'mybridge-handwerkplaats-bord-3-2026-12-20.pbn'
      );
      expect(
        maakWerkplaatsPbnBestandsnaam(
          [{ boardNumber: 5 }, { boardNumber: 6 }, { boardNumber: 20 }],
          datum
        )
      ).toBe('mybridge-handwerkplaats-borden-5-20-2026-12-20.pbn');
    });

    it('exporteert standaard PBN-tags, houdt ♠ ♥ ♦ ♣ in omschrijving en leest 1-op-1 terug', () => {
      const constraints = {
        players: {
          south: {
            hcpRange: { min: 15, max: 17 },
            suitLength: {
              [Kleur.Schoppen]: { min: 5 },
              [Kleur.Harten]: { max: 3 },
            },
          },
        },
      };
      const omschrijving = bouwCriteriaOmschrijvingMetSymbolen(constraints, 'nl');
      expect(omschrijving).toContain('♠');
      expect(omschrijving).toContain('♥');
      expect(omschrijving).toContain('15–17 HCP');

      const batch = genereerWerkplaatsBatch({
        aantalSpellen: 4,
        startBordNummer: 9,
        constraints,
        event: 'Batch Test',
        date: '2026.12.20',
        comment: omschrijving,
      });

      const pbn = exporteerWerkplaatsSpellenNaarPbn(batch.spellen);
      expect(pbn).toContain('[Event "Batch Test"]');
      expect(pbn).toContain('[Board "9"]');
      expect(pbn).toContain('[Board "12"]');
      expect(pbn).toContain('[Dealer "');
      expect(pbn).toContain('[Vulnerable "');
      expect(pbn).toContain('[Deal "N:');
      expect(pbn).toContain('♠');
      expect(pbn).toContain('♥');

      // Round-trip: opnieuw inleesbaar in de app in exacte volgorde
      const herladen = importeerPbnVoorWerkplaats(pbn);
      expect(herladen).toHaveLength(4);
      for (let i = 0; i < 4; i++) {
        expect(herladen[i].boardNumber).toBe(9 + i);
        expect(herladen[i].dealer).toBe(batch.spellen[i].dealer);
        expect(herladen[i].vulnerable).toBe(batch.spellen[i].vulnerable);
        expect(herladen[i].deal.north).toHaveLength(13);
        expect(herladen[i].deal.east).toHaveLength(13);
        expect(herladen[i].deal.south).toHaveLength(13);
        expect(herladen[i].deal.west).toHaveLength(13);
      }
    });
  });

  describe('4. UI & meertaligheid (NL/EN/FR, B16)', () => {
    it('toont Aantal spellen (standaard 1, 1–100) en knop Opslaan als PBN in NL/EN/FR', () => {
      expect(nlVertalingen.handWerkplaats.aantalSpellenLabel).toBe('Aantal spellen:');
      expect(nlVertalingen.handWerkplaats.opslaanAlsPbn).toBe('Opslaan als PBN');
      expect(enVertalingen.handWerkplaats?.aantalSpellenLabel).toBe('Deals:');
      expect(enVertalingen.handWerkplaats?.opslaanAlsPbn).toBe('Save as PBN');
      expect(frVertalingen.handWerkplaats?.aantalSpellenLabel).toBe('Donnes :');
      expect(frVertalingen.handWerkplaats?.opslaanAlsPbn).toBe('Enregistrer en PBN');

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandComposer />
        </I18nProvider>
      );
      const countInput =
        html.match(/<input[^>]*data-testid="composer-batch-count-input"[^>]*>/)?.[0] ?? '';
      expect(countInput).toContain('value="1"');
      expect(countInput).toContain('min="1"');
      expect(countInput).toContain('max="100"');
      expect(html).toContain('data-testid="composer-save-pbn-btn"');
      expect(html).toContain('Opslaan als PBN');
    });
  });

  describe('5. PBN-reeks navigatie aan de speeltafel (NL/EN/FR)', () => {
    it('rendert de compacte teller ‹ Bord X/Y › en de uitgang Nieuwe deal met juiste disabled-status', () => {
      const speeltafelNl = nlVertalingen.speeltafel as Record<string, string>;
      const speeltafelEn = enVertalingen.speeltafel as Record<string, string>;
      const speeltafelFr = frVertalingen.speeltafel as Record<string, string>;
      expect(speeltafelNl.pbnReeksVolgendSpelKnop).toBe('Volgend spel ({nr}/{totaal})');
      expect(speeltafelEn.pbnReeksVolgendSpelKnop).toBe('Next deal ({nr}/{totaal})');
      expect(speeltafelFr.pbnReeksVolgendSpelKnop).toBe('Donne suivante ({nr}/{totaal})');

      const deal = generateDeal({});
      const handen = {
        Noord: deal.north,
        Oost: deal.east,
        Zuid: deal.south,
        West: deal.west,
      };
      const noop = () => {};

      // Midden in de reeks (bord 2 van 5)
      const middenHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            boardNumber={2}
            pbnReeks={{
              huidigIndex: 1,
              totaal: 5,
              onVorig: noop,
              onVolgend: noop,
              onNieuweDeal: noop,
            }}
          />
        </I18nProvider>
      );
      expect(middenHtml).toContain('data-testid="pbn-reeks-teller"');
      expect(middenHtml).toContain('Bord 2/5');
      expect(middenHtml).toContain('data-testid="pbn-reeks-vorig-btn"');
      expect(middenHtml).toContain('data-testid="pbn-reeks-volgend-btn"');
      expect(middenHtml).toContain('data-testid="pbn-reeks-nieuwe-deal-btn"');

      // Begin van de reeks (index 0): vorige uitgeschakeld
      const startHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            boardNumber={1}
            pbnReeks={{
              huidigIndex: 0,
              totaal: 5,
              onVorig: noop,
              onVolgend: noop,
              onNieuweDeal: noop,
            }}
          />
        </I18nProvider>
      );
      const vorigBtn = startHtml.match(/<button[^>]*data-testid="pbn-reeks-vorig-btn"[^>]*>/)?.[0] ?? '';
      expect(vorigBtn).toContain('disabled=""');

      // Einde van de reeks (index 4): volgende uitgeschakeld
      const eindHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            boardNumber={5}
            pbnReeks={{
              huidigIndex: 4,
              totaal: 5,
              onVorig: noop,
              onVolgend: noop,
              onNieuweDeal: noop,
            }}
          />
        </I18nProvider>
      );
      const volgendBtn = eindHtml.match(/<button[^>]*data-testid="pbn-reeks-volgend-btn"[^>]*>/)?.[0] ?? '';
      expect(volgendBtn).toContain('disabled=""');
    });

    it('toont Volgend spel (X/Y) als hoofdknop op het eindscherm en schakelt op het laatste bord over naar Nieuwe deal', () => {
      const deal = generateDeal({});
      const handen = {
        Noord: deal.north,
        Oost: deal.east,
        Zuid: deal.south,
        West: deal.west,
      };
      const contract = {
        bod: { bieder: 'south' as const, niveau: 4 as const, kleur: 'spades' as const },
        level: 4 as const,
        suit: 'spades' as const,
        declarer: 'south' as const,
        isDouble: false,
        isRedouble: false,
      };
      const noop = () => {};

      const middenResultaatHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            boardNumber={2}
            initialFinalContract={contract}
            initialSlagenStand={{ nz: 10, ow: 3 }}
            initialResultaatGeopend={true}
            pbnReeks={{
              huidigIndex: 1,
              totaal: 5,
              onVorig: noop,
              onVolgend: noop,
              onNieuweDeal: noop,
            }}
          />
        </I18nProvider>
      );
      expect(middenResultaatHtml).toContain('Volgend spel (3/5)');
      expect(middenResultaatHtml).toContain('data-testid="eindscore-nieuwe-deal-btn"');

      const laatsteResultaatHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            boardNumber={5}
            initialFinalContract={contract}
            initialSlagenStand={{ nz: 10, ow: 3 }}
            initialResultaatGeopend={true}
            pbnReeks={{
              huidigIndex: 4,
              totaal: 5,
              onVorig: noop,
              onVolgend: noop,
              onNieuweDeal: noop,
            }}
          />
        </I18nProvider>
      );
      expect(laatsteResultaatHtml).not.toContain('Volgend spel (6/5)');
      expect(laatsteResultaatHtml).toContain('Nieuwe deal');
      expect(laatsteResultaatHtml).not.toContain('data-testid="eindscore-nieuwe-deal-btn"');
    });
  });
});
