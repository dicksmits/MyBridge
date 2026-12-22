import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { TdDashboard, tdAdminRequest } from '../src/components/TdDashboard';
import {
  genereerStandaardParenLijst,
  buildPairsPayload,
  normaliseerMovementVoorApi,
  buildGenerateRoundPayload,
  buildGenerateRoundPath,
  parsePairsSaveFeedback,
  extractMovementStatusSummary,
  isLoopschemaWeergaveKlaar,
} from '../src/components/tdTournamentSetup';
import { converteerStandaardBewegingNaarLoopschema } from '../src/utils/importers/loopschemaImporter';
import type { LoopschemaData } from '../src/utils/importers/loopschemaImporter';

describe('Sessie 426 — TdDashboard koppeling aan /pairs, /movement en /rounds/:n/generate', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. genereert botsingsvrije standaardparen voor Mitchell (NZ-/OW-) en Howell/Multiplex (P-)', () => {
    const mitchellParen = genereerStandaardParenLijst('mitchell', 4, 'nl');
    expect(mitchellParen.map((p) => p.pairKey)).toEqual([
      'NZ-1',
      'NZ-2',
      'NZ-3',
      'NZ-4',
      'OW-1',
      'OW-2',
      'OW-3',
      'OW-4',
    ]);
    expect(new Set(mitchellParen.map((p) => p.pairKey)).size).toBe(8);
    expect(mitchellParen[0].label).toBe('NZ 1');
    expect(mitchellParen[4].label).toBe('OW 1');

    const howellParen = genereerStandaardParenLijst('howell', 3, 'nl');
    expect(howellParen.map((p) => p.pairKey)).toEqual([
      'P-1',
      'P-2',
      'P-3',
      'P-4',
      'P-5',
      'P-6',
    ]);
    expect(howellParen[0].label).toBe('Paar 1');

    const multiplexParen = genereerStandaardParenLijst('multiplex', 2, 'en');
    expect(multiplexParen.map((p) => p.pairKey)).toEqual(['P-1', 'P-2', 'P-3', 'P-4']);
    expect(multiplexParen[0].label).toBe('Pair 1');
  });

  it('2. bouwt de /pairs payload, trimt velden, laat lege spelersnamen weg en weigert dubbele pairKey', () => {
    const payload = buildPairsPayload([
      { pairKey: ' NZ-1 ', label: ' NZ 1 ', northName: ' Jan ', southName: '  ' },
      { pairKey: 'OW-1', label: 'OW 1', northName: '', southName: 'Anja' },
    ]);

    expect(payload).toEqual({
      pairs: [
        { pairKey: 'NZ-1', label: 'NZ 1', northName: 'Jan' },
        { pairKey: 'OW-1', label: 'OW 1', southName: 'Anja' },
      ],
    });

    expect(() => buildPairsPayload([])).toThrow();
    expect(() =>
      buildPairsPayload([
        { pairKey: 'NZ-1', label: 'NZ 1' },
        { pairKey: ' nz-1 ', label: 'Dubbel' },
      ])
    ).toThrow(/NZ-1/i);
  });

  it('3. normaliseert isDoorgeefTafel naar isDoorgeeftafel en weigert ongeldige of dubbele rondes', () => {
    const legacySchema = {
      id: 'legacy-1',
      naam: 'Legacy schema',
      type: 'multiplex',
      aantalParen: 4,
      aantalTafels: 2,
      aantalRonden: 1,
      aantalSpelgroepen: 1,
      spellenPerRonde: 4,
      ronden: [
        {
          rondeNummer: 1,
          tafels: [
            {
              tafelNummer: 1,
              nsPaar: 1,
              ewPaar: 2,
              spelSetNummer: 1,
              borden: [1, 2, 3, 4],
            },
            {
              tafelNummer: 2,
              nsPaar: null,
              ewPaar: null,
              spelSetNummer: null,
              borden: [],
              isDoorgeefTafel: true,
            },
          ],
        },
      ],
    } as unknown as LoopschemaData;

    const normalized = normaliseerMovementVoorApi(legacySchema);
    const tafel2 = normalized.ronden[0].tafels[1] as unknown as Record<string, unknown>;
    expect(tafel2.isDoorgeeftafel).toBe(true);
    expect('isDoorgeefTafel' in tafel2).toBe(false);
    expect(normalized.ronden[0].tafels[0].isDoorgeeftafel).toBe(false);

    const dupSchema: LoopschemaData = {
      ...converteerStandaardBewegingNaarLoopschema('howell', 3, 4),
      ronden: [
        { rondeNummer: 1, tafels: [] },
        { rondeNummer: 1, tafels: [] },
      ],
    };
    expect(() => normaliseerMovementVoorApi(dupSchema)).toThrow(/1/);

    const badRoundSchema: LoopschemaData = {
      ...converteerStandaardBewegingNaarLoopschema('howell', 3, 4),
      ronden: [{ rondeNummer: 0, tafels: [] }],
    };
    expect(() => normaliseerMovementVoorApi(badRoundSchema)).toThrow(/0/);
  });

  it('4. bouwt /rounds/:n/generate payload en pad met standaard tablePrefix=T en initTables=true', () => {
    expect(buildGenerateRoundPayload()).toEqual({ tablePrefix: 'T', initTables: true });
    expect(buildGenerateRoundPayload('   ', false)).toEqual({
      tablePrefix: 'T',
      initTables: false,
    });
    expect(buildGenerateRoundPayload(' A ', true)).toEqual({
      tablePrefix: 'A',
      initTables: true,
    });

    expect(buildGenerateRoundPath('club 2026', 2)).toBe(
      '/tournaments/club%202026/rounds/2/generate'
    );
    expect(() => buildGenerateRoundPath('club-2026', 0)).toThrow();
    expect(() => buildGenerateRoundPath('', 1)).toThrow();
  });

  it('5. leest pairCount-feedback en movement-statussamenvatting veilig uit de backendrespons', () => {
    expect(parsePairsSaveFeedback({ ok: true, pairCount: 12 })).toBe(12);
    expect(parsePairsSaveFeedback({ ok: true, pairs: [{}, {}, {}] })).toBe(3);
    expect(parsePairsSaveFeedback({})).toBeNull();

    expect(
      extractMovementStatusSummary({
        pairCount: 8,
        movement: {
          naam: 'Mitchell (4 tafels)',
          aantalRonden: 3,
          ronden: [{}, {}, {}],
        },
      })
    ).toEqual({
      pairCount: 8,
      hasMovement: true,
      movementName: 'Mitchell (4 tafels)',
      movementRoundCount: 3,
    });

    expect(extractMovementStatusSummary({ pairs: [{}, {}] })).toEqual({
      pairCount: 2,
      hasMovement: false,
    });
  });

  it('6. onderscheidt HTTP 400, 401, 404 en 502 netjes in tdAdminRequest zonder geheimen te lekken', async () => {
    const cases: Array<{
      status: number;
      body: Record<string, unknown>;
      expectedCode: string;
      expectedMsg?: string;
    }> = [
      {
        status: 400,
        body: { error: 'Duplicate pairKey: NZ-1' },
        expectedCode: 'BAD_REQUEST',
        expectedMsg: 'Duplicate pairKey: NZ-1',
      },
      {
        status: 401,
        body: { error: 'Unauthorized' },
        expectedCode: 'UNAUTHORIZED',
      },
      {
        status: 404,
        body: { error: 'Tournament not found' },
        expectedCode: 'NOT_FOUND',
        expectedMsg: 'Tournament not found',
      },
      {
        status: 502,
        body: { error: 'Table initialization failed' },
        expectedCode: 'BAD_GATEWAY',
        expectedMsg: 'Table initialization failed',
      },
    ];

    for (const c of cases) {
      const fakeFetch = vi.fn(
        async () => new Response(JSON.stringify(c.body), { status: c.status })
      ) as unknown as typeof fetch;

      const res = await tdAdminRequest({
        workerUrl: 'https://tables.example.com',
        path: '/tournaments/club-2026/pairs',
        method: 'POST',
        adminKey: 'geheime-td-sleutel',
        body: { pairs: [] },
        fetchImpl: fakeFetch,
      });

      expect(res.ok).toBe(false);
      expect(res.status).toBe(c.status);
      expect(res.errorCode).toBe(c.expectedCode);
      if (c.expectedMsg) {
        expect(res.errorMessage).toBe(c.expectedMsg);
      }
    }
  });

  it('7. rendert de setup-sectie (schema, paren, ronde genereren) en statusvelden in TdDashboard', () => {
    const movement = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="club-2026"
          initialStatus={{
            title: 'Clubavond',
            status: 'active',
            currentRound: 1,
            totalRounds: 3,
            tableCount: 4,
            flagCount: 0,
            pairCount: 8,
            hasMovement: true,
            movementName: 'Mitchell (4 tafels)',
            movementRoundCount: 3,
          }}
          initialMovement={movement}
          initialPairs={genereerStandaardParenLijst('mitchell', 4, 'nl')}
          initialGenerateRound="2"
          initialTablePrefix="T"
          initialInitTables={true}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-setup-section"');
    expect(html).toContain('data-testid="loopschema-importer-paneel"');
    expect(html).toContain('data-testid="toggle-loopschema-import-btn"');
    // Zonder ingevulde spelernamen blijven loopbriefje en tafelschema gesloten
    expect(html).not.toContain('data-testid="paar-loopbriefje-sectie"');
    expect(html).not.toContain('data-testid="td-standings-section"');
    expect(html).not.toContain('Eindstand');
    expect(html).toContain('data-testid="td-loopschema-niet-klaar-hint"');
    expect(html).toContain('data-testid="td-save-movement-btn"');
    expect(html).toContain('data-testid="td-save-pairs-btn"');
    expect(html).toContain('data-testid="td-generate-round-btn"');
    expect(html).toContain('data-testid="td-generate-round-input"');
    expect(html).toContain('data-testid="td-generate-prefix-input"');
    expect(html).toContain('data-testid="td-generate-init-tables-checkbox"');
    expect(html).toContain('Mitchell (4 tafels)');
    expect(html).toContain('NZ-1');
    expect(html).toContain('OW-1');
    expect(html).toContain('Genereer ronde 2');
    expect(html).toContain('data-testid="td-status-pairs"');
    expect(html).toContain('data-testid="td-status-movement"');
  });

  it('8. bewaakt NL/EN/FR sleutelpariteit voor tdDashboard', () => {
    const nlKeys = Object.keys(nlVertalingen.tdDashboard).sort();
    const enKeys = Object.keys(enVertalingen.tdDashboard ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.tdDashboard ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });

  it('9. geeft loopbriefje & tafelschema pas vrij zodra toernooi, schema en alle spelernamen bekend zijn (geen eindstand)', () => {
    const volledigeParen = genereerStandaardParenLijst('mitchell', 4, 'nl').map((p, idx) => ({
      ...p,
      northName: `Speler ${idx + 1}A`,
      southName: `Speler ${idx + 1}B`,
    }));

    expect(
      isLoopschemaWeergaveKlaar({
        tournamentId: '',
        hasMovement: true,
        pairs: volledigeParen,
        expectedPairCount: 8,
      })
    ).toBe(false);

    expect(
      isLoopschemaWeergaveKlaar({
        tournamentId: 'club-2026',
        hasMovement: false,
        pairs: volledigeParen,
        expectedPairCount: 8,
      })
    ).toBe(false);

    expect(
      isLoopschemaWeergaveKlaar({
        tournamentId: 'club-2026',
        hasMovement: true,
        pairs: volledigeParen.slice(0, 7),
        expectedPairCount: 8,
      })
    ).toBe(false);

    expect(
      isLoopschemaWeergaveKlaar({
        tournamentId: 'club-2026',
        hasMovement: true,
        pairs: volledigeParen.map((p, i) => (i === 2 ? { ...p, southName: '  ' } : p)),
        expectedPairCount: 8,
      })
    ).toBe(false);

    expect(
      isLoopschemaWeergaveKlaar({
        tournamentId: 'club-2026',
        hasMovement: true,
        pairs: volledigeParen,
        expectedPairCount: 8,
      })
    ).toBe(true);

    const readyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="club-2026"
          initialMovement={converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4)}
          initialPairs={volledigeParen}
        />
      </I18nProvider>
    );

    expect(readyHtml).toContain('data-testid="td-open-loopbriefje-btn"');
    expect(readyHtml).toContain('data-testid="td-open-tafelschema-btn"');
    expect(readyHtml).not.toContain('data-testid="td-loopschema-niet-klaar-hint"');
    expect(readyHtml).not.toContain('data-testid="td-standings-section"');
    expect(readyHtml).not.toContain('Eindstand');
  });
});
