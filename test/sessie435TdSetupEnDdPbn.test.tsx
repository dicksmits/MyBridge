import { createElement } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  converteerStandaardBewegingNaarLoopschema,
  type LoopschemaData,
} from '../src/utils/importers/loopschemaImporter';
import {
  berekenAantalSpellenVoorLoopschema,
  sorteerLoopschemaPerSpelgroepVoorOnline,
} from '../src/components/tdTournamentSetup';
import {
  TdDashboard,
  computeDdResultsFromPbn,
  enrichPbnWithDdResults,
  formatOptimumResultTablePbn,
  formatOptimumScorePbnTag,
  parsePbnForImport,
  saveMovementAndRefresh,
  type TdBoardDdPayload,
  type TdTournamentMode,
} from '../src/components/TdDashboard';

function renderTd(opts: {
  lang?: 'nl' | 'en' | 'fr';
  mode?: TdTournamentMode;
  movement?: LoopschemaData;
}) {
  const lang = opts.lang ?? 'nl';
  stelActieveTaalIn(lang);
  try {
    return renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: lang },
        createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.example.com',
          initialTournamentId: 'club-435',
          initialTdToken: 'td_token_435',
          initialMovement: opts.movement,
          initialStatus: opts.mode ? { mode: opts.mode, status: 'active' } : null,
        })
      )
    );
  } finally {
    stelActieveTaalIn('nl');
  }
}

const VALID_DEAL_1 =
  'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6';

const SAMPLE_DD_1: TdBoardDdPayload = {
  boardNo: 1,
  tricks: {
    N: { C: 9, D: 6, H: 5, S: 6, NT: 6 },
    E: { C: 3, D: 7, H: 8, S: 7, NT: 6 },
    S: { C: 9, D: 6, H: 5, S: 6, NT: 6 },
    W: { C: 3, D: 7, H: 8, S: 7, NT: 7 },
  },
  parScoreNs: '+100',
  engine: 'MyBridge-DD',
};

describe('Sessie 435 — TD spellen voorinvullen, online spelgroepsortering & PBN DD-matrix', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    stelActieveTaalIn('nl');
  });

  it('1. berekenAantalSpellenVoorLoopschema berekent het totaal aantal spellen en vult het TD-invoerveld voor', () => {
    const mitchell4x4 = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);
    const mitchell3x3 = converteerStandaardBewegingNaarLoopschema('mitchell', 3, 3);
    const howell3x4 = converteerStandaardBewegingNaarLoopschema('howell', 3, 4);
    const multiplex12x4 = converteerStandaardBewegingNaarLoopschema('multiplex-nbb-93', 6, 4);

    expect(berekenAantalSpellenVoorLoopschema(mitchell4x4)).toBe(16);
    expect(berekenAantalSpellenVoorLoopschema(mitchell3x3)).toBe(9);
    expect(berekenAantalSpellenVoorLoopschema(howell3x4)).toBe(20);
    expect(berekenAantalSpellenVoorLoopschema(multiplex12x4)).toBe(24);
    expect(berekenAantalSpellenVoorLoopschema(null)).toBeNull();

    const html = renderTd({ movement: multiplex12x4, mode: 'online' });
    expect(html).toContain('data-testid="td-boards-generate-count-input"');
    expect(html).toMatch(/data-testid="td-boards-generate-count-input"[^>]*value="24"/);
  });

  it('2. sorteerLoopschemaPerSpelgroepVoorOnline groepeert alle paren per spelgroep in ronde 1=A, ronde 2=B, etc.', () => {
    // Multiplex 8, 10, 12, 14, 16 moeten allemaal conflictvrij per spelgroep gesorteerd kunnen worden
    for (const tafels of [4, 5, 6, 7, 8]) {
      const schema = converteerStandaardBewegingNaarLoopschema('multiplex-nbb-93', tafels, 4);
      const res = sorteerLoopschemaPerSpelgroepVoorOnline(schema);

      expect(res.toegepast).toBe(true);
      expect(res.conflictReason).toBeUndefined();
      expect(res.schema.ronden.length).toBe(6);

      // Controleer dat ronde 1=spelgroep 1 (A), ronde 2=spelgroep 2 (B), ..., en geen enkel paar dubbel speelt
      res.schema.ronden.forEach((ronde, idx) => {
        expect(ronde.rondeNummer).toBe(idx + 1);
        const verwachteSet = idx + 1;
        const gezieneParen = new Set<number>();
        const gezieneTafels = new Set<number>();

        for (const tafel of ronde.tafels) {
          expect(tafel.isDoorgeeftafel).toBeFalsy();
          expect(tafel.spelSetNummer).toBe(verwachteSet);
          expect(gezieneTafels.has(tafel.tafelNummer)).toBe(false);
          gezieneTafels.add(tafel.tafelNummer);
          if (tafel.nsPaar !== null) {
            expect(gezieneParen.has(tafel.nsPaar)).toBe(false);
            gezieneParen.add(tafel.nsPaar);
          }
          if (tafel.ewPaar !== null) {
            expect(gezieneParen.has(tafel.ewPaar)).toBe(false);
            gezieneParen.add(tafel.ewPaar);
          }
        }
        // Elke speler speelt exact 1 keer in deze ronde (tafels * 2 paren)
        expect(gezieneParen.size).toBe(tafels * 2);
      });
    }

    // Oneven Mitchell (3 tafels) werkt ook 100% conflictvrij per spelgroep
    const mitchell3 = converteerStandaardBewegingNaarLoopschema('mitchell', 3, 4);
    const m3Res = sorteerLoopschemaPerSpelgroepVoorOnline(mitchell3);
    expect(m3Res.toegepast).toBe(true);
    expect(m3Res.schema.ronden).toHaveLength(3);
    m3Res.schema.ronden.forEach((ronde, idx) => {
      expect(ronde.rondeNummer).toBe(idx + 1);
      expect(ronde.tafels).toHaveLength(3);
      for (const tafel of ronde.tafels) {
        expect(tafel.spelSetNummer).toBe(idx + 1);
      }
      expect(new Set(ronde.tafels.map((t) => t.nsPaar)).size).toBe(3);
      expect(new Set(ronde.tafels.map((t) => t.ewPaar)).size).toBe(3);
    });
  });

  it('3. sorteerLoopschemaPerSpelgroepVoorOnline voorkomt dubbele paren in dezelfde ronde bij Mitchell 4 / Howell 3', () => {
    const mitchell4 = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);
    const m4Res = sorteerLoopschemaPerSpelgroepVoorOnline(mitchell4);
    expect(m4Res.toegepast).toBe(false);
    expect(m4Res.conflictReason).toBeTruthy();
    expect(m4Res.schema).toEqual(mitchell4);

    const howell3 = converteerStandaardBewegingNaarLoopschema('howell', 3, 4);
    const h3Res = sorteerLoopschemaPerSpelgroepVoorOnline(howell3);
    expect(h3Res.toegepast).toBe(false);
    expect(h3Res.conflictReason).toBeTruthy();
    expect(h3Res.schema).toEqual(howell3);
  });

  it('4. saveMovementAndRefresh sorteert alleen in online modus en laat physical modus ongemoeid', async () => {
    const multiplex8 = converteerStandaardBewegingNaarLoopschema('multiplex-nbb-93', 4, 4);
    const capturedBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/movement')) {
        capturedBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, hasMovement: true }), { status: 200 });
    });

    await saveMovementAndRefresh({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_token_435',
      tournamentId: 'online-435',
      movement: multiplex8,
      mode: 'online',
      fetchImpl: fetchMock,
    });
    await saveMovementAndRefresh({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_token_435',
      tournamentId: 'physical-435',
      movement: multiplex8,
      mode: 'physical',
      fetchImpl: fetchMock,
    });

    expect(capturedBodies).toHaveLength(2);
    const onlineR1 = (capturedBodies[0].movement as LoopschemaData).ronden[0];
    const physicalR1 = (capturedBodies[1].movement as LoopschemaData).ronden[0];

    expect(onlineR1.tafels.every((t) => t.spelSetNummer === 1)).toBe(true);
    expect(physicalR1.tafels.map((t) => t.spelSetNummer)).toEqual([1, 2, 3, 4]);
  });

  it('5. formatOptimumResultTablePbn, formatOptimumScorePbnTag en enrichPbnWithDdResults volgen het exacte PBN-formaat', () => {
    expect(formatOptimumScorePbnTag('+100')).toBe('[OptimumScore "NS 100"]');
    expect(formatOptimumScorePbnTag('-110')).toBe('[OptimumScore "NS -110"]');
    expect(formatOptimumScorePbnTag('0')).toBe('[OptimumScore "NS 0"]');
    expect(formatOptimumScorePbnTag('EW 140')).toBe('[OptimumScore "EW 140"]');

    const tableText = formatOptimumResultTablePbn(SAMPLE_DD_1.tricks);
    expect(tableText.split('\n')).toEqual([
      '[OptimumResultTable "Declarer;Denomination\\2R;Result\\2R"]',
      'N  C  9',
      'N  D  6',
      'N  H  5',
      'N  S  6',
      'N NT  6',
      'E  C  3',
      'E  D  7',
      'E  H  8',
      'E  S  7',
      'E NT  6',
      'S  C  9',
      'S  D  6',
      'S  H  5',
      'S  S  6',
      'S NT  6',
      'W  C  3',
      'W  D  7',
      'W  H  8',
      'W  S  7',
      'W NT  7',
    ]);

    const sourcePbn = [
      '[Event "Online clubavond"]',
      '[Board "1"]',
      '[Dealer "N"]',
      '[Vulnerable "None"]',
      `[Deal "${VALID_DEAL_1}"]`,
      '',
      '[Event "Online clubavond"]',
      '[Board "2"]',
      '[Dealer "E"]',
      '[Vulnerable "NS"]',
      `[Deal "${VALID_DEAL_1}"]`,
    ].join('\n');

    const enrichedOnce = enrichPbnWithDdResults(sourcePbn, [SAMPLE_DD_1]);
    expect(enrichedOnce).toContain('[OptimumScore "NS 100"]');
    expect(enrichedOnce).toContain('[OptimumResultTable "Declarer;Denomination\\2R;Result\\2R"]');
    expect(enrichedOnce).toContain('N  C  9');
    expect(enrichedOnce).toContain('W NT  7');

    // Bord 2 zonder DD-entry blijft ongemoeid
    const blocks = enrichedOnce.split(/\n{2,}/);
    expect(blocks).toHaveLength(2);
    expect(blocks[1]).not.toContain('OptimumResultTable');

    // Idempotent: nogmaals verrijken mag niets dupliceren
    const enrichedTwice = enrichPbnWithDdResults(enrichedOnce, [SAMPLE_DD_1]);
    expect(enrichedTwice).toBe(enrichedOnce);
    expect(enrichedTwice.match(/\[OptimumResultTable\b/g)).toHaveLength(1);
    expect(enrichedTwice.match(/\[OptimumScore\b/g)).toHaveLength(1);

    // Round-trip via parsePbnForImport
    const reimported = parsePbnForImport(enrichedTwice);
    expect(reimported[0].dd?.optimumScore).toBe('NS 100');
    expect(reimported[0].dd?.optimumResultTable?.NC).toBe(9);
    expect(reimported[0].dd?.optimumResultTable?.WNT).toBe(7);
    expect(Object.keys(reimported[0].dd?.optimumResultTable ?? {})).toHaveLength(20);

    // Werkt ook rechtstreeks met computeDdResultsFromPbn
    const computed = computeDdResultsFromPbn(sourcePbn);
    const enrichedComputed = enrichPbnWithDdResults(sourcePbn, computed);
    expect(enrichedComputed.match(/\[OptimumResultTable\b/g)).toHaveLength(2);
  });

  it('6. TD-scherm toont online groeperingsmelding en houdt NL/EN/FR sleutels in pariteit', () => {
    const multiplex8 = converteerStandaardBewegingNaarLoopschema('multiplex-nbb-93', 4, 4);
    const mitchell4 = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);

    for (const lang of ['nl', 'en', 'fr'] as const) {
      const sortedHtml = renderTd({ lang, mode: 'online', movement: multiplex8 });
      expect(sortedHtml).toContain('data-testid="td-online-movement-sorted-notice"');

      const conflictHtml = renderTd({ lang, mode: 'online', movement: mitchell4 });
      expect(conflictHtml).toContain('data-testid="td-online-movement-conflict-notice"');

      const physicalHtml = renderTd({ lang, mode: 'physical', movement: multiplex8 });
      expect(physicalHtml).not.toContain('data-testid="td-online-movement-sorted-notice"');
      expect(physicalHtml).not.toContain('data-testid="td-online-movement-conflict-notice"');
    }

    const keys = [
      'onlineSchemaGesorteerdMelding',
      'onlineSchemaConflictMelding',
      'pbnVoorbeeldSamenvatting',
      'pbnMatrixToegevoegdMelding',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.tdDashboard[k]).toBeTruthy();
      expect(enVertalingen.tdDashboard?.[k]).toBeTruthy();
      expect(frVertalingen.tdDashboard?.[k]).toBeTruthy();
    }
  });
});
