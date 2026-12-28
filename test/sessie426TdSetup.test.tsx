import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TdDashboard,
  tdAdminRequest,
  saveMovementAndRefresh,
  generateRoundAndRefresh,
  extractTokensByTable,
  extractAssignTokens,
  resolveAssignmentSeatsWithPairs,
  buildPlayerInviteUrl,
  getDefaultPlayerBaseUrl,
} from '../src/components/TdDashboard';
import {
  leesVerbindingsParamsUitUrl,
  bouwLiveUitnodigingsUrl,
  applyLiveServerMessage,
  createInitialLiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import {
  RemoteTableTransport,
  bouwWebSocketUrl,
  formatWsTargetHost,
  CLOSE_CODE_AUTH_FAILED,
} from '../src/network/RemoteTableTransport';
import {
  genereerStandaardParenLijst,
  buildPairsPayload,
  normaliseerMovementVoorApi,
  buildMovementRequestBody,
  buildGenerateRoundPayload,
  buildGenerateRoundPath,
  parsePairsSaveFeedback,
  extractMovementStatusSummary,
  isLoopschemaWeergaveKlaar,
  movementHeeftRondePaarKoppelingen,
  movementHeeftServerPaarSleutels,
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

  it('2. bouwt de /pairs payload met player1/player2 (incl. pairKey/label/direction/status) en weigert dubbele pairKey', () => {
    const payload = buildPairsPayload([
      {
        pairKey: ' NZ-1 ',
        label: ' NZ 1 ',
        direction: 'NS',
        status: 'active',
        northName: ' Jan ',
        southName: '  ',
      },
      {
        pairKey: 'OW-1',
        label: 'OW 1',
        direction: 'EW',
        player1: ' Piet ',
        player2: ' Anja ',
      },
      {
        pairKey: 'OW-2',
        label: 'OW 2',
        northName: '',
        southName: 'Eva',
      },
    ]);

    expect(payload).toEqual({
      pairs: [
        { pairKey: 'NZ-1', label: 'NZ 1', direction: 'NS', status: 'active', player1: 'Jan' },
        { pairKey: 'OW-1', label: 'OW 1', direction: 'EW', player1: 'Piet', player2: 'Anja' },
        { pairKey: 'OW-2', label: 'OW 2', player2: 'Eva' },
      ],
    });
    const first = payload.pairs[0] as unknown as Record<string, unknown>;
    expect('northName' in first).toBe(false);
    expect('southName' in first).toBe(false);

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
        tdToken: 'td_geheim_426',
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
          initialTdToken="td_test_426"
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
          initialTdToken="td_test_426"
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

  it('10. wikkelt de movement-payload altijd in { movement: ... } met numerieke rondeNummer en blokkeert lege ronden', () => {
    const schemaMetStringRonde = {
      id: 'club-mitchell-4',
      naam: 'Mitchell (4 tafels)',
      type: 'mitchell',
      aantalParen: 8,
      aantalTafels: 4,
      aantalRonden: 1,
      aantalSpelgroepen: 4,
      spellenPerRonde: 4,
      ronden: [
        {
          rondeNummer: '1',
          tafels: [
            {
              tafelNummer: 1,
              nsPaar: 1,
              ewPaar: 1,
              spelSetNummer: 1,
              borden: [1, 2, 3, 4],
              isDoorgeefTafel: true,
            },
          ],
        },
      ],
    } as unknown as LoopschemaData;

    const body = buildMovementRequestBody(schemaMetStringRonde);
    expect(Object.keys(body)).toEqual(['movement']);
    expect(body.movement).toMatchObject({
      id: 'club-mitchell-4',
      naam: 'Mitchell (4 tafels)',
      type: 'mitchell',
      aantalParen: 8,
      aantalTafels: 4,
      aantalRonden: 1,
      aantalSpelgroepen: 4,
      spellenPerRonde: 4,
    });
    expect(body.movement.ronden).toHaveLength(1);
    expect(body.movement.ronden[0].rondeNummer).toBe(1);
    expect(typeof body.movement.ronden[0].rondeNummer).toBe('number');
    expect(body.movement.ronden[0].tafels[0].isDoorgeeftafel).toBe(true);
    expect('isDoorgeefTafel' in (body.movement.ronden[0].tafels[0] as unknown as Record<string, unknown>)).toBe(false);

    const leegSchema: LoopschemaData = {
      ...converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4),
      ronden: [],
    };
    expect(() => buildMovementRequestBody(leegSchema)).toThrow(/rondes/i);
  });

  it('11. saveMovementAndRefresh blokkeert lege ronden zonder fetch, toont response-tekst bij 400 en ververst /status na 200 OK', async () => {
    const baseSchema = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);

    // 1) Lege ronden: fetch mag niet worden aangeroepen
    const noCallFetch = vi.fn() as unknown as typeof fetch;
    const blocked = await saveMovementAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'club-2026',
      movement: { ...baseSchema, ronden: [] },
      fetchImpl: noCallFetch,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.validationError).toBeTruthy();
    expect(noCallFetch).not.toHaveBeenCalled();

    // 2) Plain-text 400 response-tekst moet behouden blijven
    const failFetch = vi.fn(
      async () => new Response('movement.ronden is verplicht en mag niet leeg zijn', { status: 400 })
    ) as unknown as typeof fetch;
    const failed = await saveMovementAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'club-2026',
      movement: baseSchema,
      fetchImpl: failFetch,
    });
    expect(failed.ok).toBe(false);
    expect(failed.saveRes?.status).toBe(400);
    expect(failed.saveRes?.errorCode).toBe('BAD_REQUEST');
    expect(failed.saveRes?.errorMessage).toContain('movement.ronden is verplicht');
    expect(failFetch).toHaveBeenCalledTimes(1);

    // 3) 200 OK verstuurt { movement: { ... } } en ververst direct GET /tournaments/<id>/status
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const okFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(url);
      calls.push({ url: urlStr, init });
      if (urlStr.endsWith('/movement')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          title: 'Clubavond',
          status: 'active',
          currentRound: 1,
          totalRounds: baseSchema.aantalRonden,
          pairCount: 8,
          movement: {
            naam: baseSchema.naam,
            aantalRonden: baseSchema.aantalRonden,
            ronden: baseSchema.ronden,
          },
          tables: [
            { tableId: 'T1', round: 1, seats: { N: 'Jan', Z: 'Anja' }, status: 'assigned' },
          ],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const saved = await saveMovementAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'club 2026',
      movement: baseSchema,
      fetchImpl: okFetch,
    });

    expect(saved.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://tables.example.com/tournaments/club%202026/movement');
    expect(calls[0].init?.method).toBe('POST');
    const sentBody = JSON.parse(String(calls[0].init?.body)) as Record<string, unknown>;
    expect(Object.keys(sentBody)).toEqual(['movement']);
    const sentMovement = sentBody.movement as Record<string, unknown>;
    expect(sentMovement.id).toBe(baseSchema.id);
    expect(Array.isArray(sentMovement.ronden)).toBe(true);
    expect((sentMovement.ronden as Array<{ rondeNummer: unknown }>)[0].rondeNummer).toBe(1);

    expect(calls[1].url).toBe('https://tables.example.com/tournaments/club%202026/status');
    expect(calls[1].init?.method).toBe('GET');
    expect(saved.status?.hasMovement).toBe(true);
    expect(saved.status?.movementName).toBe(baseSchema.naam);
    expect(saved.status?.movementRoundCount).toBe(baseSchema.aantalRonden);
    expect(saved.tables).toHaveLength(1);
    expect(saved.tables?.[0].tableId).toBe('T1');
  });

  it('12. vult nsPairKey/ewPairKey in voor Mitchell (NZ-/OW-), Howell/Multiplex (P-), behoudt bestaande keys en blokkeert ronde 1 zonder paarsleutels', async () => {
    // Mitchell: nsPaar -> NZ-n, ewPaar -> OW-n, bestaande keys behouden, null blijft null
    const mitchellSchema = converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4);
    const mitchellWithOverride = {
      ...mitchellSchema,
      ronden: mitchellSchema.ronden.map((r, rIdx) =>
        rIdx === 0
          ? {
              ...r,
              tafels: r.tafels.map((tafel, tIdx) =>
                tIdx === 1
                  ? { ...tafel, nsPairKey: ' CUSTOM-N ', ewPairKey: 'CUSTOM-E' }
                  : tIdx === 2
                    ? { ...tafel, nsPaar: null, ewPaar: null }
                    : tafel
              ),
            }
          : r
      ),
    } as unknown as LoopschemaData;

    const mitchellBody = buildMovementRequestBody(mitchellWithOverride);
    expect(mitchellBody.movement.ronden[0].tafels[0].nsPairKey).toBe('NZ-1');
    expect(mitchellBody.movement.ronden[0].tafels[0].ewPairKey).toBe('OW-1');
    expect(mitchellBody.movement.ronden[0].tafels[1].nsPairKey).toBe('CUSTOM-N');
    expect(mitchellBody.movement.ronden[0].tafels[1].ewPairKey).toBe('CUSTOM-E');
    expect(mitchellBody.movement.ronden[0].tafels[2].nsPairKey).toBeNull();
    expect(mitchellBody.movement.ronden[0].tafels[2].ewPairKey).toBeNull();

    // Howell: nsPaar -> P-n, ewPaar -> P-n
    const howellSchema = converteerStandaardBewegingNaarLoopschema('howell', 3, 4);
    const howellBody = buildMovementRequestBody(howellSchema);
    const hTafel1 = howellBody.movement.ronden[0].tafels[0];
    expect(hTafel1.nsPairKey).toBe(`P-${hTafel1.nsPaar}`);
    expect(hTafel1.ewPairKey).toBe(`P-${hTafel1.ewPaar}`);

    // Multiplex: expliciet nsPaar=1, ewPaar=2 -> P-1 / P-2 (en doorgeeftafel blijft null/null)
    const multiplexSchema: LoopschemaData = {
      id: 'mpx-1',
      naam: 'Multiplex test',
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
            { tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1, borden: [1, 2, 3, 4] },
            {
              tafelNummer: 2,
              nsPaar: null,
              ewPaar: null,
              spelSetNummer: null,
              borden: [],
              isDoorgeeftafel: true,
            },
          ],
        },
      ],
    };
    const mpxBody = buildMovementRequestBody(multiplexSchema);
    expect(mpxBody.movement.ronden[0].tafels[0].nsPairKey).toBe('P-1');
    expect(mpxBody.movement.ronden[0].tafels[0].ewPairKey).toBe('P-2');
    expect(mpxBody.movement.ronden[0].tafels[1].nsPairKey).toBeNull();
    expect(mpxBody.movement.ronden[0].tafels[1].ewPairKey).toBeNull();

    // Ronde 1 zonder enige niet-lege nsPairKey/ewPairKey moet geblokkeerd worden zonder fetch
    const emptyRound1: LoopschemaData = {
      ...multiplexSchema,
      ronden: [
        {
          rondeNummer: 1,
          tafels: [
            {
              tafelNummer: 1,
              nsPaar: null,
              ewPaar: null,
              spelSetNummer: null,
              borden: [],
              isDoorgeeftafel: true,
            },
          ],
        },
      ],
    };
    expect(() => buildMovementRequestBody(emptyRound1)).toThrow(/nsPairKey|ewPairKey/i);

    const noFetch = vi.fn() as unknown as typeof fetch;
    const blocked = await saveMovementAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'test-101',
      movement: emptyRound1,
      fetchImpl: noFetch,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.validationError).toMatch(/nsPairKey|ewPairKey/i);
    expect(noFetch).not.toHaveBeenCalled();
  });

  it('13. detecteert ontbrekende nsPairKey/ewPairKey op de server en toont waarschuwing + blokkeert Genereer ronde 1', () => {
    const mitchell = converteerStandaardBewegingNaarLoopschema('mitchell', 3, 4);
    expect(movementHeeftRondePaarKoppelingen(mitchell, 1)).toBe(true);

    const zonderParen: LoopschemaData = {
      ...mitchell,
      ronden: [
        {
          rondeNummer: 1,
          tafels: [
            {
              tafelNummer: 1,
              nsPaar: null,
              ewPaar: null,
              spelSetNummer: null,
              borden: [],
              isDoorgeeftafel: true,
            },
          ],
        },
      ],
    };
    expect(movementHeeftRondePaarKoppelingen(zonderParen, 1)).toBe(false);

    // Server case zoals test-101: nsPaar/ewPaar kunnen bestaan maar nsPairKey/ewPairKey zijn null
    expect(
      movementHeeftServerPaarSleutels(
        {
          ronden: [
            {
              rondeNummer: 1,
              tafels: [
                { tafelNummer: 1, nsPaar: 1, ewPaar: 1, nsPairKey: null, ewPairKey: null },
              ],
            },
          ],
        },
        1
      )
    ).toBe(false);

    expect(
      movementHeeftServerPaarSleutels(
        {
          ronden: [
            {
              rondeNummer: 1,
              tafels: [
                { tafelNummer: 1, nsPairKey: 'NZ-1', ewPairKey: 'OW-1' },
              ],
            },
          ],
        },
        1
      )
    ).toBe(true);

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="test-101"
          initialStatus={{
            title: 'Test 101',
            status: 'active',
            currentRound: 1,
            totalRounds: 3,
            pairCount: 6,
            hasMovement: true,
            movementName: 'Mitchell (3 tafels)',
            movementRoundCount: 3,
            movementRound1HasPairKeys: false,
          }}
          initialMovement={mitchell}
          initialGenerateRound="1"
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-missing-pairkeys-warning"');
    expect(html).toMatch(/data-testid="td-generate-round-btn"[^>]*disabled/);
  });

  it('14. generateRoundAndRefresh signaleert lege tables en toont gegenereerde tafels (N/Z/O/W + status)', async () => {
    const emptyFetch = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/generate')) {
        return new Response(JSON.stringify({ ok: true, generatedTables: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          title: 'Test 101',
          status: 'active',
          currentRound: 1,
          totalRounds: 3,
          pairCount: 6,
          movement: {
            naam: 'Mitchell (3 tafels)',
            ronden: [
              {
                rondeNummer: 1,
                tafels: [{ tafelNummer: 1, nsPairKey: null, ewPairKey: null }],
              },
            ],
          },
          tables: [],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const emptyRes = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'test-101',
      round: 1,
      tablePrefix: 'T',
      initTables: true,
      fetchImpl: emptyFetch,
    });

    expect(emptyRes.ok).toBe(true);
    expect(emptyRes.tables).toEqual([]);
    expect(emptyRes.tablesEmpty).toBe(true);
    expect(emptyRes.status?.movementRound1HasPairKeys).toBe(false);

    const populatedFetch = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/generate')) {
        return new Response(JSON.stringify({ ok: true, generatedTables: ['T1'] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          title: 'Test 101',
          status: 'active',
          currentRound: 1,
          totalRounds: 3,
          pairCount: 6,
          movement: {
            naam: 'Mitchell (3 tafels)',
            ronden: [
              {
                rondeNummer: 1,
                tafels: [{ tafelNummer: 1, nsPairKey: 'NZ-1', ewPairKey: 'OW-1' }],
              },
            ],
          },
          tables: [
            {
              tableId: 'T1',
              round: 1,
              status: 'assigned',
              seats: {
                N: { name: 'Jan' },
                Z: { name: 'Anja' },
                O: { pairKey: 'OW-1' },
                W: { name: 'Piet' },
              },
            },
          ],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const filledRes = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_geheim_426',
      tournamentId: 'test-101',
      round: 1,
      tablePrefix: 'T',
      initTables: true,
      fetchImpl: populatedFetch,
    });

    expect(filledRes.ok).toBe(true);
    expect(filledRes.tablesEmpty).toBe(false);
    expect(filledRes.status?.movementRound1HasPairKeys).toBe(true);
    expect(filledRes.tables).toHaveLength(1);
    expect(filledRes.tables?.[0]).toEqual({
      tableId: 'T1',
      round: 1,
      status: 'assigned',
      seats: {
        N: { name: 'Jan' },
        Z: { name: 'Anja' },
        O: { name: 'OW-1' },
        W: { name: 'Piet' },
      },
    });

    const tableHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="test-101"
          initialAssignments={filledRes.tables}
        />
      </I18nProvider>
    );
    expect(tableHtml).toContain('data-testid="td-assignment-row-T1"');
    expect(tableHtml).toContain('assigned');
    expect(tableHtml).toContain('Jan');
    expect(tableHtml).toContain('Anja');
    expect(tableHtml).toContain('OW-1');
    expect(tableHtml).toContain('Piet');
  });

  it('15. toont echte spelersnamen (N/Z en O/W) gescheiden in het tafeloverzicht via pairKey-koppeling', () => {
    const pairs = [
      { pairKey: 'NZ-1', label: 'NZ 1', direction: 'NS', player1: 'Jan', player2: 'Anja' },
      { pairKey: 'OW-1', label: 'OW 1', direction: 'EW', player1: 'Piet', player2: 'Klaas' },
    ];
    const resolved = resolveAssignmentSeatsWithPairs(
      {
        tableId: 'T1',
        round: 1,
        status: 'assigned',
        nsPairKey: 'NZ-1',
        ewPairKey: 'OW-1',
        seats: {
          N: { name: 'NZ-1' },
          Z: { name: 'NZ-1' },
          O: { name: 'OW-1' },
          W: { name: 'OW-1' },
        },
      },
      pairs
    );
    expect(resolved).toEqual({
      N: { name: 'Jan' },
      Z: { name: 'Anja' },
      O: { name: 'Piet' },
      W: { name: 'Klaas' },
    });

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="test-101"
          initialPairs={pairs}
          initialAssignments={[
            {
              tableId: 'T1',
              round: 1,
              status: 'assigned',
              nsPairKey: 'NZ-1',
              ewPairKey: 'OW-1',
              seats: { N: { name: 'NZ-1' }, Z: { name: 'NZ-1' } },
            },
          ]}
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="td-assignment-ns-T1"');
    expect(html).toContain('data-testid="td-assignment-ew-T1"');
    expect(html).toContain('Jan');
    expect(html).toContain('Anja');
    expect(html).toContain('Piet');
    expect(html).toContain('Klaas');
  });

  it('16. extraheert tokensByTable (N/O/Z/W/spec), rendert klikbare links, kopieerknoppen en QR-codes, en maskeert tokensByTable in ruwe respons', () => {
    const tables = [
      {
        tableId: 'T1',
        round: 1,
        status: 'assigned',
        seats: {
          N: { name: 'Jan' },
          Z: { name: 'Anja' },
          O: { name: 'Piet' },
          W: { name: 'Klaas' },
        },
      },
    ];
    const tableInvites = extractTokensByTable(
      {
        ok: true,
        tokensByTable: {
          T1: {
            N: 'tok_t1_n',
            O: 'tok_t1_o',
            Z: 'tok_t1_z',
            W: 'tok_t1_w',
            spec: 'tok_t1_spec',
          },
        },
      },
      tables
    );

    expect(tableInvites).toHaveLength(1);
    expect(Object.keys(tableInvites[0].invites).sort()).toEqual(['N', 'O', 'W', 'Z', 'spec']);
    expect(tableInvites[0].invites.N?.name).toBe('Jan');
    expect(tableInvites[0].invites.O?.name).toBe('Piet');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="test-101"
          initialPlayerBaseUrl="https://app.example.com/"
          initialTableInvites={tableInvites}
          initialLastResponse={{
            ok: true,
            tokensByTable: {
              T1: { N: 'geheim_token_n', spec: 'geheim_token_spec' },
            },
          }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-invites-by-table-panel"');
    for (const role of ['N', 'O', 'Z', 'W', 'spec']) {
      expect(html).toContain(`data-testid="td-table-invite-card-T1-${role}"`);
      expect(html).toContain(`<a `);
      expect(html).toContain(`data-testid="td-table-invite-link-T1-${role}"`);
      expect(html).toContain(`data-testid="td-table-copy-invite-T1-${role}"`);
      expect(html).toContain(`data-testid="td-table-invite-qr-T1-${role}"`);
    }
    expect(html).toContain(
      'href="https://app.example.com/#table=T1&amp;token=tok_t1_n&amp;role=N&amp;tournament=test-101&amp;server=https%3A%2F%2Ftables.example.com"'
    );
    expect(html).toContain(
      'href="https://app.example.com/#table=T1&amp;token=tok_t1_spec&amp;role=spec&amp;tournament=test-101&amp;server=https%3A%2F%2Ftables.example.com"'
    );

    // Ruwe JSON-respons moet tokensByTable altijd maskeren
    const rawPreMatch = html.match(/data-testid="td-last-response-json"[^>]*>([\s\S]*?)<\/pre>/);
    expect(rawPreMatch).not.toBeNull();
    expect(rawPreMatch?.[1]).not.toContain('geheim_token_n');
    expect(rawPreMatch?.[1]).not.toContain('geheim_token_spec');
    expect(rawPreMatch?.[1]).toContain('[redacted]');
  });

  it('17. neemt tournamentId op in uitnodigingslink-hash & QR-codes, leest tournament in join-flow uit en weert X-Admin-Key', () => {
    const withTournament = buildPlayerInviteUrl({
      baseUrl: 'http://localhost:5173/?X-Admin-Key=geheim&adminKey=geheim2&tournament=oud',
      tableId: 'T1',
      token: 'tok_O_123',
      role: 'O',
      tournamentId: 'test-101',
    });
    expect(withTournament).toBe(
      'http://localhost:5173/#table=T1&token=tok_O_123&role=O&tournament=test-101'
    );
    expect(withTournament.toLowerCase()).not.toContain('admin-key');
    expect(withTournament.toLowerCase()).not.toContain('adminkey');
    expect(withTournament).not.toContain('geheim');

    const withSpaces = buildPlayerInviteUrl({
      baseUrl: 'https://live.mybridge.example',
      tableId: 'T2',
      token: 'tok_N_abc',
      role: 'N',
      tournamentId: 'club avond/2026',
    });
    expect(withSpaces).toBe(
      'https://live.mybridge.example/#table=T2&token=tok_N_abc&role=N&tournament=club%20avond%2F2026'
    );

    // Backward-compatibel zonder tournamentId
    const withoutTournament = buildPlayerInviteUrl({
      baseUrl: 'http://localhost:5173',
      tableId: 'T1',
      token: 'tok_O_solo',
      role: 'O',
    });
    expect(withoutTournament).toBe('http://localhost:5173/#table=T1&token=tok_O_solo&role=O');

    // Enkelvoudig activeInvites-paneel neemt tournamentId ook op
    const singleInvites = extractAssignTokens(
      { ok: true, tokens: { N: 'tok_single_n', O: 'tok_single_o' } },
      'T3'
    );
    const tdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialTournamentId="test-101"
          initialPlayerBaseUrl="http://localhost:5173"
          initialInvites={singleInvites}
        />
      </I18nProvider>
    );
    expect(tdHtml).toContain(
      'href="http://localhost:5173/#table=T3&amp;token=tok_single_n&amp;role=N&amp;tournament=test-101"'
    );

    // getDefaultPlayerBaseUrl gebruikt window.location.origin
    const origWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { origin: 'https://club.example.com', pathname: '/td' } },
    });
    try {
      expect(getDefaultPlayerBaseUrl()).toBe('https://club.example.com');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: origWindow,
      });
    }

    // URL-hash uitlezen in join-flow (met en zonder tournament/role)
    const parsedWithTournament = leesVerbindingsParamsUitUrl(
      '',
      '#table=T1&token=tok_O_123&role=O&tournament=club%20avond%2F2026'
    );
    expect(parsedWithTournament).toEqual({
      tableId: 'T1',
      token: 'tok_O_123',
      role: 'O',
      tournamentId: 'club avond/2026',
    });

    const parsedStandalone = leesVerbindingsParamsUitUrl('', '#table=T1&token=tok_O_solo&role=O');
    expect(parsedStandalone).toEqual({
      tableId: 'T1',
      token: 'tok_O_solo',
      role: 'O',
    });

    const liveUrl = bouwLiveUitnodigingsUrl({
      baseUrl: 'http://localhost:5173/?X-Admin-Key=lek',
      tableId: 'T1',
      token: 'tok_O_123',
      tournamentId: 'test-101',
    });
    expect(liveUrl).toContain('#');
    expect(liveUrl).toContain('tournament=test-101');
    expect(liveUrl).not.toContain('lek');

    // LiveBridgeTable toont tournamentId uit hash en blijft backward-compatibel zonder
    const liveHtmlWithTournament = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash="#server=https://tables.example.com&table=T1&token=tok_O_123&role=O&tournament=test-101"
        />
      </I18nProvider>
    );
    expect(liveHtmlWithTournament).toContain('data-tournament-id="test-101"');
    expect(liveHtmlWithTournament).toContain('data-testid="live-tournament-badge"');
    expect(liveHtmlWithTournament).toContain('test-101');

    const liveHtmlStandalone = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash="#server=https://tables.example.com&table=T1&token=tok_O_solo&role=O"
        />
      </I18nProvider>
    );
    expect(liveHtmlStandalone).not.toContain('data-tournament-id=');
    expect(liveHtmlStandalone).not.toContain('data-testid="live-tournament-badge"');

    // WebSocket URL neemt tournamentId mee wanneer aanwezig
    expect(bouwWebSocketUrl('https://tables.example.com', 'T1', 'test-101')).toBe(
      'wss://tables.example.com/tables/T1/ws?tournament=test-101'
    );
    expect(bouwWebSocketUrl('https://tables.example.com', 'T1')).toBe(
      'wss://tables.example.com/tables/T1/ws'
    );
  });

  it('18. stuurt direct na ws.onopen join-velden (tournament, table, role, token), toont weigering/sluiting zichtbaar en verwerkt welcome (role/mySeat)', () => {
    class MockWs {
      static OPEN = 1;
      static CLOSED = 3;
      static instances: MockWs[] = [];
      url: string;
      readyState = MockWs.OPEN;
      sent: string[] = [];
      onopen: (() => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onclose: ((ev: { code: number; reason?: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(url: string) {
        this.url = url;
        MockWs.instances.push(this);
      }
      send(data: string) {
        this.sent.push(data);
      }
      close(code = 1000, reason = '') {
        this.readyState = MockWs.CLOSED;
        this.onclose?.({ code, reason });
      }
    }

    const origWs = globalThis.WebSocket;
    (globalThis as unknown as { WebSocket: typeof MockWs }).WebSocket = MockWs;
    const closeNotices: Array<{ code: number; reason: string }> = [];
    const logged: Array<{ direction: string; payload: unknown }> = [];
    try {
      const transport = new RemoteTableTransport({
        onConnectionChange: () => undefined,
        onWelcome: () => undefined,
        onSnapshot: () => undefined,
        onEvent: () => undefined,
        onError: () => undefined,
        onCloseNotice: (code, reason) => closeNotices.push({ code, reason }),
        onMessageLog: (entry) => logged.push({ direction: entry.direction, payload: entry.payload }),
      });

      transport.connect({
        url: 'https://tables.example.com',
        tableId: 'T1',
        token: 'tok_O_secret',
        clientName: 'Piet',
        tournamentId: 'test-101',
        role: 'O',
      });

      const ws = MockWs.instances[0];
      expect(ws).toBeDefined();
      ws.onopen?.();

      expect(ws.sent).toHaveLength(1);
      expect(JSON.parse(ws.sent[0])).toEqual({
        v: 1,
        type: 'hello',
        token: 'tok_O_secret',
        clientName: 'Piet',
        lastSeq: 0,
        table: 'T1',
        tournament: 'test-101',
        role: 'O',
      });
      // Token moet in de log altijd gemaskeerd zijn
      expect(JSON.stringify(logged[0])).not.toContain('tok_O_secret');

      // Ook auth_failed / overige non-manual close-codes worden gemeld via onCloseNotice
      ws.close(CLOSE_CODE_AUTH_FAILED, 'INVALID_TOKEN');
      expect(closeNotices).toEqual([{ code: CLOSE_CODE_AUTH_FAILED, reason: 'INVALID_TOKEN' }]);
    } finally {
      (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = origWs;
    }

    // applyLiveServerMessage verwerkt welcome met mySeat fallback en ontbrekende seats veilig
    const afterWelcome = applyLiveServerMessage(createInitialLiveTableState('T1'), {
      v: 1,
      seq: 1,
      type: 'welcome',
      tableId: 'T1',
      phase: 'WAITING_FOR_PLAYERS',
      mySeat: 'O',
      seats: [],
    } as unknown as Parameters<typeof applyLiveServerMessage>[1]);
    expect(afterWelcome.role).toBe('O');
    expect(afterWelcome.phase).toBe('WAITING_FOR_PLAYERS');
    expect(afterWelcome.seats.find((s) => s.seat === 'O')?.connected).toBe(true);

    // LiveBridgeTable toont auth_failed banner en gesloten verbinding zichtbaar zonder ?debug=1
    const authFailedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialConnectionStatus="auth_failed"
          initialCloseNotice={{ code: CLOSE_CODE_AUTH_FAILED, reason: 'INVALID_TOKEN' }}
          initialError={{
            v: 1,
            type: 'error',
            code: 'INVALID_TOKEN',
            message: 'Token geweigerd',
          }}
        />
      </I18nProvider>
    );
    expect(authFailedHtml).toContain('data-testid="live-auth-failed-banner"');
    expect(authFailedHtml).toContain('Token geweigerd');

    const closedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialConnectionStatus="closed"
          initialCloseNotice={{ code: 1008, reason: 'SEAT_TAKEN' }}
        />
      </I18nProvider>
    );
    expect(closedHtml).toContain('data-testid="live-closed-banner"');
    expect(closedHtml).toContain('1008');
    expect(closedHtml).toContain('SEAT_TAKEN');
  });

  it('19. neemt geconfigureerde Worker-URL (server=) op in uitnodigingslink en toont compacte verbindingsstatus zonder token', () => {
    const inviteWithServer = buildPlayerInviteUrl({
      baseUrl: 'http://localhost:5173',
      serverUrl: 'https://tables.example.com/',
      tableId: 'T1',
      token: 'tok_O_secret_19',
      role: 'O',
      tournamentId: 'test-106',
    });
    expect(inviteWithServer).toBe(
      'http://localhost:5173/#table=T1&token=tok_O_secret_19&role=O&tournament=test-106&server=https%3A%2F%2Ftables.example.com'
    );

    const tdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_426"
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="test-106"
          initialPlayerBaseUrl="http://localhost:5173"
          initialInvites={extractAssignTokens(
            { ok: true, tokens: { O: 'tok_O_single' } },
            'T1'
          )}
        />
      </I18nProvider>
    );
    expect(tdHtml).toContain(
      'href="http://localhost:5173/#table=T1&amp;token=tok_O_single&amp;role=O&amp;tournament=test-106&amp;server=https%3A%2F%2Ftables.example.com"'
    );

    // formatWsTargetHost strippt tokens/geheimen en valt nooit terug op Vite origin
    expect(
      formatWsTargetHost(
        'https://tables.example.com?token=LEK&X-Admin-Key=GEHEIM',
        'T1',
        'test-106'
      )
    ).toBe('wss://tables.example.com/tables/T1/ws?tournament=test-106');
    expect(formatWsTargetHost('', 'T1', 'test-106')).toBe('');

    // Compacte verbindingsstatus met doel-WS-host (zonder token), readyState, lastError en mySeat
    const statusHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash="#server=https://tables.example.com&table=T1&token=tok_secret_never_show&role=O&tournament=test-106"
          initialState={{
            ...createInitialLiveTableState('T1'),
            role: 'O',
            phase: 'WAITING_FOR_PLAYERS',
          }}
          initialConnectionStatus="open"
          initialError={{
            v: 1,
            type: 'error',
            code: 'WRONG_PHASE',
            message: 'Nog niet gestart',
          }}
        />
      </I18nProvider>
    );
    expect(statusHtml).toContain('data-testid="live-connection-status"');
    expect(statusHtml).toContain('data-testid="live-status-ws-host"');
    expect(statusHtml).toContain('wss://tables.example.com/tables/T1/ws?tournament=test-106');
    expect(statusHtml).not.toContain('tok_secret_never_show');
    expect(statusHtml).toContain('data-testid="live-status-readystate"');
    expect(statusHtml).toContain('OPEN (1)');
    expect(statusHtml).toContain('data-testid="live-status-myseat"');
    expect(statusHtml).toContain('data-testid="live-status-last-error"');
    expect(statusHtml).toContain('WRONG_PHASE');

    // Zonder server= en zonder geconfigureerde VITE_TABLES_WORKER_URL valt de client
    // terug op DEFAULT_TABLES_WORKER_URL (nooit op localhost:5173) zonder het token te lekken.
    vi.stubEnv('VITE_TABLES_WORKER_URL', '');
    let defaultServerHtml = '';
    try {
      defaultServerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <LiveBridgeTable
            initialUrlSearch=""
            initialUrlHash="#tournament=test-106&table=T1&token=tok_O_nosever&role=O"
          />
        </I18nProvider>
      );
    } finally {
      vi.unstubAllEnvs();
    }
    expect(defaultServerHtml).toContain('wss://tables.my-bridge.workers.dev/tables/T1/ws?tournament=test-106');
    expect(defaultServerHtml).not.toContain('ws://localhost:5173');
    expect(defaultServerHtml).not.toContain('tok_O_nosever');
  });
});
