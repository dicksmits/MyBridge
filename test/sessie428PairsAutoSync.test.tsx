import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  converteerStandaardBewegingNaarLoopschema,
  type LoopschemaData,
} from '../src/utils/importers/loopschemaImporter';
import {
  heeftPlaceholderSpelersNaam,
  planParenSyncVoorRonde,
  verzameltRondePaarSleutels,
} from '../src/components/tdTournamentSetup';
import {
  TdDashboard,
  generateRoundAndRefresh,
} from '../src/components/TdDashboard';

function makeJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 428 Aanvulling — Automatische paren-sync & pre-flight check (Howell & Mitchell)', () => {
  it('1. verzamelt nsPairKey, ewPairKey en stilzitPairKey voor een ronde', () => {
    const howellMetStilzit: LoopschemaData = {
      id: 'howell-5',
      naam: 'Howell 5 paren',
      type: 'howell',
      aantalParen: 5,
      aantalTafels: 2,
      aantalRonden: 1,
      aantalSpelgroepen: 1,
      spellenPerRonde: 4,
      ronden: [
        {
          rondeNummer: 1,
          stilzitPaar: 5,
          tafels: [
            { tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1, borden: [1, 2], isDoorgeeftafel: false },
            { tafelNummer: 2, nsPaar: 3, ewPaar: 4, spelSetNummer: 1, borden: [1, 2], isDoorgeeftafel: false },
          ],
        },
      ],
    };

    const keys = verzameltRondePaarSleutels(howellMetStilzit, 1);
    expect(keys.sort()).toEqual(['P-1', 'P-2', 'P-3', 'P-4', 'P-5']);
  });

  it('2. herkent placeholder- en lege spelernamen betrouwbaar', () => {
    expect(heeftPlaceholderSpelersNaam('')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('   ')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('Speler 1')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('Player 2')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('NZ-1')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('P-3')).toBe(true);
    expect(heeftPlaceholderSpelersNaam('Jan Jansen')).toBe(false);
    expect(heeftPlaceholderSpelersNaam('Maria de Vries')).toBe(false);
  });

  it('3. leidt voor Howell ontbrekende P-1..P-N automatisch af en behoudt handmatige spelersnamen', () => {
    const howell = converteerStandaardBewegingNaarLoopschema('howell', 3, 3);
    const plan = planParenSyncVoorRonde({
      movement: howell,
      roundNumber: 1,
      serverPairs: [],
      serverPairCount: 0,
      localPairs: [{ pairKey: 'P-1', label: 'Paar 1', player1: 'Anna', player2: 'Bram' }],
      taal: 'nl',
    });

    expect(plan.needsSync).toBe(true);
    expect(plan.mismatchWarning).toBe(false);
    expect(plan.pairsToSync.map((p) => p.pairKey)).toEqual([
      'P-1',
      'P-2',
      'P-3',
      'P-4',
      'P-5',
      'P-6',
    ]);
    expect(plan.pairsToSync[0]).toMatchObject({
      pairKey: 'P-1',
      label: 'Paar 1',
      status: 'active',
      player1: 'Anna',
      player2: 'Bram',
    });
    expect(plan.pairsToSync[1]).toMatchObject({
      pairKey: 'P-2',
      status: 'active',
    });
    expect(plan.placeholderPairs).toEqual(['P-2', 'P-3', 'P-4', 'P-5', 'P-6']);
  });

  it('4. leidt voor Mitchell NZ-1..NZ-N (NS) en OW-1..OW-N (EW) automatisch af bij lege backend', () => {
    const mitchell = converteerStandaardBewegingNaarLoopschema('mitchell', 3, 3);
    const plan = planParenSyncVoorRonde({
      movement: mitchell,
      roundNumber: 1,
      serverPairs: [],
      serverPairCount: 0,
      localPairs: [],
      taal: 'nl',
    });

    expect(plan.needsSync).toBe(true);
    expect(plan.mismatchWarning).toBe(false);
    expect(plan.pairsToSync.map((p) => p.pairKey)).toEqual([
      'NZ-1',
      'NZ-2',
      'NZ-3',
      'OW-1',
      'OW-2',
      'OW-3',
    ]);
    expect(plan.pairsToSync[0].direction).toBe('NS');
    expect(plan.pairsToSync[3].direction).toBe('EW');
  });

  it('5. detecteert mismatch tussen schema-keys en geregistreerde paren', () => {
    const howell = converteerStandaardBewegingNaarLoopschema('howell', 3, 3);
    const plan = planParenSyncVoorRonde({
      movement: howell,
      roundNumber: 1,
      serverPairs: [
        { pairKey: 'NZ-1', player1: 'Anna', player2: 'Bram' },
        { pairKey: 'OW-1', player1: 'Clara', player2: 'Daan' },
      ],
      serverPairCount: 2,
      localPairs: [
        { pairKey: 'NZ-1', player1: 'Anna', player2: 'Bram' },
        { pairKey: 'OW-1', player1: 'Clara', player2: 'Daan' },
      ],
      taal: 'nl',
    });

    expect(plan.mismatchWarning).toBe(true);
    expect(plan.mismatchedKeys).toEqual(['NZ-1', 'OW-1']);
  });

  it('6. voert bij pairCount === 0 eerst POST /pairs uit vóór POST /rounds/1/generate en stopt als /pairs faalt', async () => {
    const howell = converteerStandaardBewegingNaarLoopschema('howell', 3, 3);
    const calls: { url: string; method: string; body?: string }[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
      });
      if (url.endsWith('/status') && calls.length === 1) {
        return makeJsonResponse(200, {
          status: 'active',
          currentRound: 1,
          totalRounds: 3,
          pairCount: 0,
          pairs: [],
          movement: howell,
        });
      }
      if (url.endsWith('/pairs')) {
        return makeJsonResponse(200, { ok: true, pairCount: 6 });
      }
      if (url.endsWith('/rounds/1/generate')) {
        return makeJsonResponse(200, { ok: true, round: 1, tokensByTable: {} });
      }
      if (url.endsWith('/status')) {
        return makeJsonResponse(200, {
          status: 'active',
          currentRound: 1,
          totalRounds: 3,
          pairCount: 6,
          pairs: [
            { pairKey: 'P-1', player1: 'Anna', player2: 'Bram' },
            { pairKey: 'P-2' },
            { pairKey: 'P-3' },
            { pairKey: 'P-4' },
            { pairKey: 'P-5' },
            { pairKey: 'P-6' },
          ],
          tables: [{ tableId: 'T1', round: 1, status: 'assigned', nsPairKey: 'P-1', ewPairKey: 'P-2' }],
        });
      }
      return makeJsonResponse(404, { error: 'Not found' });
    });

    const result = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_secret_sync',
      tournamentId: 'howell-drive',
      round: 1,
      movement: howell,
      localPairs: [{ pairKey: 'P-1', label: 'Paar 1', player1: 'Anna', player2: 'Bram' }],
      taal: 'nl',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    expect(result.pairsSynced).toBe(true);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET https://tables.example.com/tournaments/howell-drive/status',
      'POST https://tables.example.com/tournaments/howell-drive/pairs',
      'POST https://tables.example.com/tournaments/howell-drive/rounds/1/generate',
      'GET https://tables.example.com/tournaments/howell-drive/status',
    ]);
    const pairsPayload = JSON.parse(calls[1].body ?? '{}') as { pairs: { pairKey: string; player1?: string }[] };
    expect(pairsPayload.pairs.map((p) => p.pairKey)).toEqual([
      'P-1',
      'P-2',
      'P-3',
      'P-4',
      'P-5',
      'P-6',
    ]);
    expect(pairsPayload.pairs[0].player1).toBe('Anna');
    expect(result.placeholderPairs).toEqual(['P-2', 'P-3', 'P-4', 'P-5', 'P-6']);

    // Als POST /pairs faalt mag POST /rounds/1/generate NIET worden aangeroepen
    const failCalls: string[] = [];
    const failFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      failCalls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url.endsWith('/status')) {
        return makeJsonResponse(200, { status: 'active', pairCount: 0, pairs: [], movement: howell });
      }
      if (url.endsWith('/pairs')) {
        return makeJsonResponse(500, { error: 'Pairs store unavailable' });
      }
      return makeJsonResponse(200, { ok: true });
    });

    const failRes = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_secret_sync',
      tournamentId: 'howell-drive',
      round: 1,
      movement: howell,
      fetchImpl: failFetch as unknown as typeof fetch,
    });
    expect(failRes.ok).toBe(false);
    expect(failCalls.some((c) => c.includes('/generate'))).toBe(false);
  });

  it('7. toont duidelijke waarschuwingen voor placeholder-namen en schema-mismatch in TdDashboard (NL/EN/FR)', () => {
    const howell = converteerStandaardBewegingNaarLoopschema('howell', 3, 3);
    const placeholderHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_sync"
          initialTournamentId="howell-drive"
          initialMovement={howell}
          initialPairs={[{ pairKey: 'P-1', player1: 'Speler 1', player2: 'Speler 2' }]}
        />
      </I18nProvider>
    );
    expect(placeholderHtml).toContain('data-testid="td-placeholder-pairs-warning"');

    const mismatchHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_sync"
          initialTournamentId="howell-drive"
          initialMovement={howell}
          initialPairs={[
            { pairKey: 'NZ-1', player1: 'Anna', player2: 'Bram' },
            { pairKey: 'OW-1', player1: 'Clara', player2: 'Daan' },
          ]}
        />
      </I18nProvider>
    );
    expect(mismatchHtml).toContain('data-testid="td-pairs-mismatch-warning"');

    const nlKeys = Object.keys(nlVertalingen.tdDashboard).sort();
    const enKeys = Object.keys(enVertalingen.tdDashboard ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.tdDashboard ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
