import { createElement } from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { stelActieveTaalIn } from '../src/i18n';
import {
  CUSTOM_MOVEMENTS_STORAGE_KEY,
  buildCustomMovementsExportFilename,
  deleteCustomMovement,
  exportCustomMovementsBundleJson,
  importCustomMovementsBundleJson,
  loadCustomMovements,
  parseCustomMovementInput,
  renameCustomMovement,
  upsertCustomMovement,
} from '../src/storage/customMovementsStore';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function installMockStorage(): Map<string, string> {
  const map = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
    key: (idx: number) => Array.from(map.keys())[idx] ?? null,
    get length() {
      return map.size;
    },
  };
  (globalThis as { window?: unknown }).window = {
    localStorage: mockLocalStorage,
    location: { origin: 'https://mybridge.test', pathname: '/', search: '', hash: '' },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  };
  return map;
}

describe('Sessie 473 — Eigen loopschema’s in localStorage, JSON-backup/delen & NBB-import', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    installMockStorage();
  });

  it('1. gebruikt mybridge.td.customMovements.v1 en ondersteunt opslaan, hernoemen en verwijderen met tableCount/boardsPerRound intact', () => {
    expect(CUSTOM_MOVEMENTS_STORAGE_KEY).toBe('mybridge.td.customMovements.v1');
    const saved = upsertCustomMovement(loadCustomMovements(), {
      name: 'Clubavond 10 paren',
      schema: {
        type: 'CUSTOM_JSON',
        name: 'Clubavond 10 paren',
        totalPairs: 10,
        isOdd: false,
        rounds: 5,
        boardsPerRound: 4,
        tableCount: 5,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 'A' },
        ],
      },
    });
    expect(saved.list).toHaveLength(1);
    const raw = window.localStorage.getItem(CUSTOM_MOVEMENTS_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const loaded = loadCustomMovements();
    expect(loaded[0]).toMatchObject({
      id: saved.record.id,
      name: 'Clubavond 10 paren',
      schema: {
        type: 'CUSTOM_JSON',
        totalPairs: 10,
        rounds: 5,
        boardsPerRound: 4,
        tableCount: 5,
      },
    });
    expect(typeof loaded[0].updatedAt).toBe('string');

    const renamed = renameCustomMovement(saved.record.id, 'Maandagavond 10 paren');
    expect(renamed[0].name).toBe('Maandagavond 10 paren');
    expect(renamed[0].schema.name).toBe('Maandagavond 10 paren');
    expect(renamed[0].schema.tableCount).toBe(5);
    expect(renamed[0].schema.boardsPerRound).toBe(4);

    const remaining = deleteCustomMovement(saved.record.id);
    expect(remaining).toHaveLength(0);
  });

  it('2. parseCustomMovementInput accepteert zowel JSON als NBB-tekst (compact & uitgeschreven) en waarschuwt bij ontbrekende velden', () => {
    const jsonInput = JSON.stringify({
      type: 'CUSTOM_JSON',
      name: 'Deelbaar schema',
      totalPairs: 8,
      isOdd: false,
      rounds: 7,
      boardsPerRound: 3,
      tableCount: 4,
      assignments: [
        { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
      ],
    });
    const parsedJson = parseCustomMovementInput(jsonInput, undefined, 'nl');
    expect(parsedJson.sourceFormat).toBe('json');
    expect(parsedJson.schema.tableCount).toBe(4);
    expect(parsedJson.schema.boardsPerRound).toBe(3);

    const compactNbb = [
      'Naam: NBB Compact Test',
      '4 2 3 3 howell 4',
      '1-2 1  3-4 2',
      '1-3 2  2-4 3',
      '1-4 3  2-3 1',
    ].join('\n');
    const parsedNbb = parseCustomMovementInput(compactNbb, undefined, 'nl');
    expect(parsedNbb.sourceFormat).toBe('nbb');
    expect(parsedNbb.schema.type).toBe('CUSTOM_JSON');
    expect(parsedNbb.schema.name).toBe('NBB Compact Test');
    expect(parsedNbb.schema.totalPairs).toBe(4);
    expect(parsedNbb.schema.tableCount).toBe(2);
    expect(parsedNbb.schema.rounds).toBe(3);
    expect(parsedNbb.schema.boardsPerRound).toBe(4);
    expect(parsedNbb.schema.assignments.length).toBeGreaterThanOrEqual(6);

    const writtenNbb = [
      'Naam: NBB Uitgeschreven',
      'Ronde 1',
      'Tafel 1: NZ 1 - OW 2 (Spellen 1-4)',
      'Tafel 2: NZ 3 - OW 4 (Spellen 5-8)',
    ].join('\n');
    const parsedWritten = parseCustomMovementInput(writtenNbb, undefined, 'nl');
    expect(parsedWritten.sourceFormat).toBe('nbb');
    expect(parsedWritten.schema.tableCount).toBe(2);
    expect(parsedWritten.schema.boardsPerRound).toBe(4);

    expect(() => parseCustomMovementInput('   ', undefined, 'nl')).toThrow();
    expect(() => parseCustomMovementInput('{invalid', undefined, 'nl')).toThrow();
  });

  it('3. exporteert en importeert JSON-bundels met datum in bestandsnaam, merge op id/naam en optie kopie', () => {
    const filename = buildCustomMovementsExportFilename(new Date('2026-12-31T10:00:00.000Z'));
    expect(filename).toBe('mybridge-eigen-loopschemas-2026-12-31.json');

    upsertCustomMovement(loadCustomMovements(), {
      id: 'schema-club-1',
      name: 'Clubschema 1',
      schema: {
        type: 'CUSTOM_JSON',
        name: 'Clubschema 1',
        totalPairs: 6,
        isOdd: false,
        rounds: 5,
        boardsPerRound: 4,
        tableCount: 3,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
        ],
      },
    });

    const bundleJson = exportCustomMovementsBundleJson(loadCustomMovements());
    const bundleParsed = JSON.parse(bundleJson) as {
      movements: Array<{ id: string; schema: { tableCount?: number; boardsPerRound: number } }>;
    };
    expect(bundleParsed.movements).toHaveLength(1);
    expect(bundleParsed.movements[0].schema.tableCount).toBe(3);
    expect(bundleParsed.movements[0].schema.boardsPerRound).toBe(4);

    // Merge op bestaand ID werkt record bij zonder duplicaat
    const modifiedBundle = JSON.stringify({
      schemaVersion: 1,
      movements: [
        {
          id: 'schema-club-1',
          name: 'Clubschema 1',
          schema: {
            type: 'CUSTOM_JSON',
            name: 'Clubschema 1',
            totalPairs: 6,
            isOdd: false,
            rounds: 5,
            boardsPerRound: 5,
            tableCount: 3,
            assignments: [
              { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
            ],
          },
        },
        {
          id: 'schema-club-2',
          name: 'Clubschema 2',
          schema: {
            type: 'CUSTOM_JSON',
            name: 'Clubschema 2',
            totalPairs: 8,
            isOdd: false,
            rounds: 7,
            boardsPerRound: 4,
            tableCount: 4,
            assignments: [],
          },
        },
      ],
    });

    const merged = importCustomMovementsBundleJson(modifiedBundle, { mode: 'merge' });
    expect(merged.updated).toBe(1);
    expect(merged.added).toBe(1);
    expect(merged.list).toHaveLength(2);
    expect(merged.list.find((m) => m.id === 'schema-club-1')?.schema.boardsPerRound).toBe(5);
    expect(merged.list.find((m) => m.id === 'schema-club-2')?.schema.tableCount).toBe(4);

    // Opslaan als kopie behoudt bestaande en voegt kopie toe
    const copied = importCustomMovementsBundleJson(bundleJson, { mode: 'copy' });
    expect(copied.copied).toBe(1);
    expect(copied.list).toHaveLength(3);

    expect(() => importCustomMovementsBundleJson('{"movements":[{"bad":true}]}')).toThrow();
  });

  it('4. TdOnlineTournamentPanel Stap 2 toont beheer voor eigen schema’s naast ongewijzigde HOWELL/MITCHELL/MULTIPLEX (NL/EN/FR)', () => {
    upsertCustomMovement(loadCustomMovements(), {
      id: 'saved-1',
      name: 'Maandagavond Howell',
      schema: {
        type: 'CUSTOM_JSON',
        name: 'Maandagavond Howell',
        totalPairs: 6,
        isOdd: false,
        rounds: 5,
        boardsPerRound: 4,
        tableCount: 3,
        assignments: [],
      },
    });

    const makePanel = () =>
      renderToStaticMarkup(
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-473',
          tdToken: 'tok-473',
          initialStep: 2,
          initialDetail: {
            id: 't-473',
            title: 'Test 473',
            format: 'MP',
            rounds: 5,
            boardsPerRound: 4,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 0,
            registrations: [],
            movement: {
              type: 'CUSTOM_JSON',
              pairCount: 6,
              hasBye: false,
              rounds: 5,
              boardsPerRound: 4,
              tableCount: 3,
              assignments: [],
            },
          },
        })
      );

    stelActieveTaalIn('nl');
    const nlHtml = makePanel();
    expect(nlHtml).toContain('data-testid="td-movement-type-HOWELL"');
    expect(nlHtml).toContain('data-testid="td-movement-type-MITCHELL"');
    expect(nlHtml).toContain('data-testid="td-movement-type-MULTIPLEX"');
    expect(nlHtml).toContain('data-testid="td-custom-movements-bar"');
    expect(nlHtml).toContain('data-testid="td-custom-movements-select"');
    expect(nlHtml).toContain('Maandagavond Howell');
    expect(nlHtml).toContain('data-testid="td-custom-movement-save-btn"');
    expect(nlHtml).toContain('data-testid="td-custom-movement-rename-btn"');
    expect(nlHtml).toContain('data-testid="td-custom-movement-delete-btn"');
    expect(nlHtml).toContain('data-testid="td-custom-movement-export-btn"');
    expect(nlHtml).toContain('data-testid="td-custom-movement-import-btn"');
    expect(nlHtml).toContain('.nbb');

    stelActieveTaalIn('en');
    const enHtml = makePanel();
    expect(enHtml).toContain('Save as custom movement');
    expect(enHtml).toContain('Export JSON');

    stelActieveTaalIn('fr');
    const frHtml = makePanel();
    expect(frHtml).toContain('Enregistrer comme schéma personnalisé');
    expect(frHtml).toContain('Exporter JSON');
  });
});
