import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  addPairsToTdAddressBookGroup,
  createEmptyTdAddressBook,
  exportTdAddressBookJson,
  importTdAddressBookJson,
  resolveGroupPairs,
  upsertTdAddressBookGroup,
  type TdAddressBookData,
} from '../src/storage/tdAddressBook';
import {
  buildOnlinePairShareUrl,
  getStoredTdPairToken,
  resolveParticipantTableForRound,
  saveStoredTdPairToken,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { isPairAlreadyRegistered } from '../src/components/GroupBulkRegistrationSection';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Sessie 469 — TD-adresboek groepen, bulk inschrijven & unieke paar-links', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    const memStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: memStorage,
        location: { origin: 'https://mybridge.app', pathname: '/', search: '', hash: '' },
        dispatchEvent: () => true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
  });

  it('1. TD-adresboek ondersteunt genormaliseerde players/pairs/groups (veel-op-veel) én migreert oud formaat veilig', () => {
    const legacyJson = JSON.stringify({
      version: 1,
      players: [{ name: 'Anna Jansen', lastUsedIso: '2026-12-01T10:00:00.000Z' }],
      pairs: [
        {
          player1Name: 'Anna Jansen',
          player2Name: 'Ben Pieters',
          lastUsedIso: '2026-12-02T10:00:00.000Z',
        },
        {
          player1Name: 'Anna Jansen',
          player2Name: 'Cora Smit',
          lastUsedIso: '2026-12-03T10:00:00.000Z',
        },
      ],
    });

    const migrated: TdAddressBookData = importTdAddressBookJson(legacyJson);
    expect(migrated.players.length).toBe(3);
    expect(migrated.pairs.length).toBe(2);
    expect(migrated.groups).toEqual([]);
    // Zelfde speler (Anna) zit in 2 verschillende paren met hetzelfde player1Id
    expect(migrated.pairs[0].player1Id).toBeTruthy();
    expect(migrated.pairs[0].player1Id).toBe(migrated.pairs[1].player1Id);
    expect(migrated.pairs[0].id).toBeTruthy();
    expect(migrated.pairs[1].id).toBeTruthy();
    expect(migrated.pairs[0].id).not.toBe(migrated.pairs[1].id);

    // Eén paar kan in meerdere groepen zitten
    let book = upsertTdAddressBookGroup(migrated, { name: 'Dinsdaggroep' });
    book = upsertTdAddressBookGroup(book, { name: 'Toernooikern' });
    const p0Id = book.pairs[0].id as string;
    const p1Id = book.pairs[1].id as string;
    book = addPairsToTdAddressBookGroup(book, book.groups[0].id, [p0Id, p1Id]);
    book = addPairsToTdAddressBookGroup(book, book.groups[1].id, [p0Id]);

    expect(resolveGroupPairs(book, book.groups[0].id)).toHaveLength(2);
    expect(resolveGroupPairs(book, book.groups[1].id)).toHaveLength(1);

    // Round-trip export/import behoudt players, pairs en groups inclusief extra velden
    const customV2 = JSON.stringify({
      version: 2,
      players: [
        { id: 'pl-1', name: 'Daan Bos', email: 'daan@example.com', phone: '061234', nbbNumber: '123456', archived: false },
        { id: 'pl-2', name: 'Eva Vos', archived: false },
      ],
      pairs: [{ id: 'pr-1', player1Id: 'pl-1', player2Id: 'pl-2', label: 'Team Noord', archived: false }],
      groups: [{ id: 'gr-1', name: 'A-lijn', pairIds: ['pr-1'], archived: false }],
    });
    const importedV2 = importTdAddressBookJson(customV2);
    expect(importedV2.players[0].email).toBe('daan@example.com');
    expect(importedV2.players[0].nbbNumber).toBe('123456');
    expect(importedV2.pairs[0].player1Name).toBe('Daan Bos');
    expect(importedV2.pairs[0].player2Name).toBe('Eva Vos');
    expect(importedV2.pairs[0].label).toBe('Team Noord');
    expect(importedV2.groups).toHaveLength(1);

    const exported = exportTdAddressBookJson(importedV2);
    const reimported = importTdAddressBookJson(exported);
    expect(reimported.groups[0].pairIds).toEqual(['pr-1']);
    expect(createEmptyTdAddressBook().groups).toEqual([]);
  });

  it('2. detecteert al-ingeschreven paren ongeacht hoofdletters en spelervolgorde', () => {
    const regs = [
      { id: 'r-1', pairId: 'p-1', playerName: 'Anna Jansen', partnerName: 'Ben Pieters', status: 'APPROVED' as const },
    ];
    expect(
      isPairAlreadyRegistered(
        { player1Name: 'ben pieters', player2Name: 'anna jansen', lastUsedIso: '2026-12-30T10:00:00.000Z' },
        regs
      )
    ).toBe(true);
    expect(
      isPairAlreadyRegistered(
        { player1Name: 'Anna Jansen', player2Name: 'Cora Smit', lastUsedIso: '2026-12-30T10:00:00.000Z' },
        regs
      )
    ).toBe(false);
  });

  it('3. splitst algemene inschrijflink en unieke paar-link met persistent token in localStorage', () => {
    saveStoredTdPairToken('tour-469', 'p-1', 'pt-secret-469');
    expect(getStoredTdPairToken('tour-469', 'p-1')).toBe('pt-secret-469');
    expect(getStoredTdPairToken('tour-469', 'p-2')).toBeNull();

    const pairUrl = buildOnlinePairShareUrl('tour-469', 'pt-secret-469', 'https://mybridge.app/');
    expect(pairUrl).toBe('https://mybridge.app/?onlineTournament=tour-469&token=pt-secret-469');

    const detail: OnlineTournamentDetail = {
      id: 'tour-469',
      title: 'Clubavond 469',
      format: 'MP',
      rounds: 2,
      boardsPerRound: 2,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'OPEN',
      approvedCount: 1,
      role: 'td',
      registrations: [
        { id: 'r-1', pairId: 'p-1', playerName: 'Anna Jansen', partnerName: 'Ben Pieters', status: 'APPROVED' },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'tour-469',
          tdToken: 'td-tok',
          playerBaseUrl: 'https://mybridge.app/',
          initialDetail: detail,
          initialStep: 1,
        })
      )
    );

    expect(html).toContain('data-testid="td-general-share-link"');
    expect(html).toContain('?onlineTournament=tour-469');
    expect(html).toContain('data-testid="td-group-bulk-section"');
    expect(html).toContain('data-testid="td-online-copy-link-p-1"');
    expect(html).toContain('data-testid="td-online-open-table-p-1"');
    expect(html).toContain('token=pt-secret-469');
  });

  it('4. resolveParticipantTableForRound leidt tafel en windrichting (NS/EW/BYE) af uit pairSeating + movement.assignments', () => {
    const detail: OnlineTournamentDetail = {
      id: 'tour-469',
      title: 'Clubavond 469',
      format: 'MP',
      rounds: 2,
      boardsPerRound: 2,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'RUNNING',
      currentRound: 2,
      approvedCount: 3,
      role: 'participant',
      myRegistration: {
        id: 'r-2',
        pairId: 'p-2',
        playerName: 'Clara',
        partnerName: 'Daan',
        status: 'APPROVED',
      },
      registrations: [],
      movement: {
        type: 'MITCHELL',
        pairCount: 3,
        hasBye: true,
        rounds: 2,
        boardsPerRound: 2,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          { round: 2, tableId: 'T1', nsPairId: '2', ewPairId: '3', boardGroup: 2 },
        ],
      },
      seating: [
        { pairNo: 1, pairId: 'p-1' },
        { pairNo: 2, pairId: 'p-2' },
        { pairNo: 3, pairId: 'p-3' },
      ],
    };

    expect(resolveParticipantTableForRound(detail)).toEqual({
      round: 2,
      pairNo: 2,
      tableId: 'T1',
      direction: 'NS',
    });

    const viewHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(OnlineTournamentsView, {
          workerUrl: 'https://worker.test',
          initialTournaments: [],
          initialParticipantSeat: {
            tournamentId: 'tour-469',
            tournamentTitle: 'Clubavond 469',
            pairLabel: 'Clara & Daan',
            round: 2,
            tableId: 'T1',
            direction: 'NS',
            pairNo: 2,
          },
        })
      )
    );
    expect(viewHtml).toContain('data-testid="online-participant-seat-banner"');
    expect(viewHtml).toContain('Clara &amp; Daan');
    expect(viewHtml).toContain('T1');
    expect(viewHtml).toContain('NZ');
  });

  it('5. houdt alle nieuwe NL/EN/FR vertaalsleutels in pariteit', () => {
    const keys = [
      'tdAlgemeneInschrijflinkLabel',
      'tdOpenTafelKnop',
      'tdGroepInschrijvenTitel',
      'tdGroepKiesLabel',
      'tdGroepGeenGroepenMelding',
      'tdGroepNieuweKnop',
      'tdGroepNaamPlaceholder',
      'tdGroepOpslaanKnop',
      'tdGroepAllesSelecterenKnop',
      'tdGroepWissenKnop',
      'tdGroepAlIngeschrevenLabel',
      'tdGroepBulkSubmitKnop',
      'tdGroepVoortgangTekst',
      'tdGroepSamenvattingTekst',
      'tdDeelnemerslinkNietOpgeslagen',
      'deelnemerTafelBannerTitel',
      'deelnemerRichtingNz',
      'deelnemerRichtingOw',
      'deelnemerRichtingBye',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.onlineTournaments[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
