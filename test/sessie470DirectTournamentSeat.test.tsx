import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  evaluateDirectTournamentJoin,
  fetchOnlineTournamentDetail,
  joinDirectTournamentSeat,
  onlineSeatToTableSeat,
  resolveDirectTournamentJoinPlan,
  resolveParticipantTableForRound,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { buildLiveSessionHash, joinCasualTable } from '../src/network/casualTableClient';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { createInitialLiveTableState } from '../src/network/liveTableState';

describe('Sessie 470 — Direct op de juiste toernooistoel aan tafel (bypass vrije lobby)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
  });

  it('1. vertaalt OnlineSeatCode naar TableDO Seat (N/O/Z/W) en bouwt direct join-plan met exacte spelernaam', () => {
    expect(onlineSeatToTableSeat('N')).toBe('N');
    expect(onlineSeatToTableSeat('E')).toBe('O');
    expect(onlineSeatToTableSeat('S')).toBe('Z');
    expect(onlineSeatToTableSeat('W')).toBe('W');

    const detail: OnlineTournamentDetail = {
      id: 'tour-470',
      title: 'Clubavond 470',
      format: 'MP',
      rounds: 2,
      boardsPerRound: 2,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'RUNNING',
      currentRound: 2,
      approvedCount: 4,
      role: 'participant',
      myRegistration: {
        id: 'r-2',
        pairId: 'p-2',
        playerName: 'Anna Jansen',
        partnerName: 'Ben Pieters',
        status: 'APPROVED',
      },
      registrations: [],
      movement: {
        type: 'MITCHELL',
        pairCount: 4,
        hasBye: false,
        rounds: 2,
        boardsPerRound: 2,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          { round: 2, tableId: 'T2', nsPairId: '2', ewPairId: '3', boardGroup: 2 },
        ],
      },
      seating: [
        { pairNo: 1, pairId: 'p-1' },
        { pairNo: 2, pairId: 'p-2' },
        { pairNo: 3, pairId: 'p-3' },
        { pairNo: 4, pairId: 'p-4' },
      ],
    };

    // Ronde 2: paar 2 zit op NZ aan T2 -> player1 = N (Anna Jansen), player2 = Z (Ben Pieters)
    expect(resolveDirectTournamentJoinPlan(detail, 'player1')).toEqual({
      tournamentId: 'tour-470',
      tableId: 'T2',
      round: 2,
      seat: 'N',
      onlineSeat: 'N',
      direction: 'NS',
      playerName: 'Anna Jansen',
    });
    expect(resolveDirectTournamentJoinPlan(detail, 'player2')).toEqual({
      tournamentId: 'tour-470',
      tableId: 'T2',
      round: 2,
      seat: 'Z',
      onlineSeat: 'S',
      direction: 'NS',
      playerName: 'Ben Pieters',
    });

    // Ronde 1: paar 2 zit op OW aan T1 -> player1 = O (Anna Jansen), player2 = W (Ben Pieters)
    const round1Detail: OnlineTournamentDetail = { ...detail, currentRound: 1 };
    expect(resolveDirectTournamentJoinPlan(round1Detail, 'player1')).toEqual({
      tournamentId: 'tour-470',
      tableId: 'T1',
      round: 1,
      seat: 'O',
      onlineSeat: 'E',
      direction: 'EW',
      playerName: 'Anna Jansen',
    });
    expect(resolveDirectTournamentJoinPlan(round1Detail, 'player2')).toEqual({
      tournamentId: 'tour-470',
      tableId: 'T1',
      round: 1,
      seat: 'W',
      onlineSeat: 'W',
      direction: 'EW',
      playerName: 'Ben Pieters',
    });
  });

  it('2. joint direct de toegewezen stoel met exacte naam en neemt tournamentId op in buildLiveSessionHash', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      expect(url).toBe('https://worker.test/tables/T2/join');
      expect(init?.method).toBe('POST');
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers['X-Participant-Token']).toBe('pt-470');
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body).toEqual({ name: 'Ben Pieters', seat: 'Z', tournamentId: 'tour-470' });
      return new Response(
        JSON.stringify({
          ok: true,
          tableId: 'T2',
          seat: 'Z',
          token: 'seat-tok-z',
          title: 'Tafel 2',
          isOpen: false,
          managedByTournament: true,
          boardNo: 3,
          seats: {
            N: { occupied: true, isRobot: false, name: 'Anna Jansen' },
            O: { occupied: false, isRobot: false },
            Z: { occupied: true, isRobot: false, name: 'Ben Pieters' },
            W: { occupied: false, isRobot: false },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await joinDirectTournamentSeat({
      tournamentId: 'tour-470',
      participantToken: 'pt-470',
      tableId: 'T2',
      round: 2,
      seat: 'Z',
      playerName: 'Ben Pieters',
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.launch).toEqual({
        serverUrl: 'https://worker.test',
        tableId: 'T2',
        token: 'seat-tok-z',
        seat: 'Z',
        name: 'Ben Pieters',
        tournamentId: 'tour-470',
        participantToken: 'pt-470',
        round: 2,
      });

      const hash = buildLiveSessionHash(res.launch);
      expect(hash).toContain('table=T2');
      expect(hash).toContain('role=Z');
      expect(hash).toContain('token=seat-tok-z');
      expect(hash).toContain('tournament=tour-470');
      expect(hash).toContain('name=Ben+Pieters');
    }
  });

  it('3. toernooi-modus in LiveBridgeTable verbergt bot-, stoelwissel-, vrijgeef-, uitnodigings- en lobby-terugknoppen en toont alleen Wissel speler', () => {
    const state = {
      ...createInitialLiveTableState('T2'),
      role: 'Z' as const,
      isOpen: true,
      managedByTournament: false,
      seats: [
        { seat: 'N' as const, connected: true, name: 'Anna Jansen', isRobot: false },
        { seat: 'O' as const, connected: false, isRobot: false },
        { seat: 'Z' as const, connected: true, name: 'Ben Pieters', isRobot: false },
        { seat: 'W' as const, connected: false, name: 'Klaas', isRobot: false },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(LiveBridgeTable, {
          initialUrlHash: '#server=https%3A%2F%2Fworker.test&table=T2&token=seat-tok-z&role=Z&name=Ben+Pieters&tournament=tour-470',
          initialState: state,
          initialConnectionStatus: 'open',
          participantToken: 'pt-470',
          onExit: () => undefined,
          onSwitchPlayer: () => undefined,
        })
      )
    );

    expect(html).toContain('data-testid="live-switch-player-btn"');
    expect(html).toContain('Wissel speler');
    expect(html).not.toContain('data-testid="live-exit-btn"');
    expect(html).not.toContain('data-testid="live-leave-table-btn"');
    expect(html).not.toContain('data-testid="live-copy-invite-link-btn"');
    expect(html).not.toContain('data-testid="live-visibility-toggle-btn"');
    expect(html).not.toContain('data-testid="live-seat-add-bot-O"');
    expect(html).not.toContain('data-testid="live-seat-release-W"');
  });

  it('4. houdt vrije-tafelmodus (zonder tournamentId/participantToken) intact met terug-, bot- en verlaatknop', () => {
    const state = {
      ...createInitialLiveTableState('casual-1'),
      role: 'Z' as const,
      isOpen: true,
      managedByTournament: false,
      seats: [
        { seat: 'N' as const, connected: true, name: 'Anna', isRobot: false },
        { seat: 'O' as const, connected: false, isRobot: false },
        { seat: 'Z' as const, connected: true, name: 'Ben', isRobot: false },
        { seat: 'W' as const, connected: false, isRobot: false },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(LiveBridgeTable, {
          initialUrlHash: '#server=https%3A%2F%2Fworker.test&table=casual-1&token=cas-tok&role=Z&name=Ben',
          initialState: state,
          initialConnectionStatus: 'open',
          onExit: () => undefined,
        })
      )
    );

    expect(html).toContain('data-testid="live-exit-btn"');
    expect(html).toContain('data-testid="live-leave-table-btn"');
    expect(html).toContain('data-testid="live-seat-add-bot-O"');
    expect(html).not.toContain('data-testid="live-switch-player-btn"');
  });

  it('5. houdt alle nieuwe NL/EN/FR vertaalsleutels in pariteit', () => {
    const keys = [
      'directTafelVerbindenBezig',
      'directTafelStoelBezetFout',
      'directTafelVerbindenFout',
      'directTafelGeenToewijzingFout',
      'directTafelByeFout',
      'directTafelGeenTokenFout',
      'directTafelKiesSpelerFout',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.onlineTournaments[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });

  it('6. parst string-nummers en veldaliassen (pairNumber, round, currentRound, nsPair/ewPair, geneste tournament/runtime) in fetchOnlineTournamentDetail', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          tournament: {
            id: 'tour-str',
            title: 'String Types Cup',
            status: 'RUNNING',
            rounds: '3',
            boardsPerRound: '2',
            currentRound: '2',
          },
          role: 'participant',
          myRegistration: {
            pairId: 'pair-2',
            player1Name: 'Klaas',
            player2Name: 'Marie',
            status: 'APPROVED',
          },
          pairSeating: [
            { pairNumber: '1', pairId: 'pair-1' },
            { pairNumber: '2', pairId: 'pair-2' },
          ],
          movement: {
            assignments: [
              { round: '1', tableId: 'T1', nsPair: '1', ewPair: '2' },
              { round: '2', tableId: 'T3', nsPair: 2, ewPair: 1 },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineTournamentDetail('tour-str', {
      workerUrl: 'https://worker.test',
      participantToken: 'pt-str',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(detail.currentRound).toBe(2);
    expect(detail.seating).toEqual([
      { pairNo: 1, pairId: 'pair-1' },
      { pairNo: 2, pairId: 'pair-2' },
    ]);
    expect(detail.movement?.assignments).toHaveLength(2);
    expect(detail.movement?.assignments?.[1]).toMatchObject({
      round: 2,
      tableId: 'T3',
      nsPairId: '2',
      ewPairId: '1',
    });

    const resolved = resolveParticipantTableForRound(detail);
    expect(resolved).toEqual({
      round: 2,
      pairNo: 2,
      tableId: 'T3',
      direction: 'NS',
    });

    // NZ -> player1 = N, player2 = Z
    expect(resolveDirectTournamentJoinPlan(detail, 'player1')).toMatchObject({
      tableId: 'T3',
      round: 2,
      seat: 'N',
      playerName: 'Klaas',
    });
    expect(resolveDirectTournamentJoinPlan(detail, 'player2')).toMatchObject({
      tableId: 'T3',
      round: 2,
      seat: 'Z',
      playerName: 'Marie',
    });
  });

  it('7. lost een directe paar-match op ook als assignments direct pairId gebruiken of round een string is', () => {
    const rawDetail = {
      id: 'tour-direct-id',
      title: 'Direct PairId Cup',
      format: 'MP' as const,
      rounds: 2,
      boardsPerRound: 2,
      admissionMode: 'open' as const,
      requiresJoinCode: false,
      status: 'RUNNING' as const,
      currentRound: '2' as unknown as number,
      approvedCount: 2,
      role: 'participant' as const,
      myRegistration: {
        id: 'p-alpha',
        pairId: 'p-alpha',
        playerName: 'Eva',
        partnerName: 'Tom',
        status: 'APPROVED' as const,
      },
      registrations: [],
      movement: {
        type: 'HOWELL' as const,
        pairCount: 2,
        hasBye: false,
        rounds: 2,
        boardsPerRound: 2,
        assignments: [
          {
            round: '2' as unknown as number,
            tableId: 'T4',
            nsPairId: 'p-beta',
            ewPairId: 'p-alpha',
            boardGroup: 2,
          },
        ],
      },
    } satisfies OnlineTournamentDetail;

    const resolved = resolveParticipantTableForRound(rawDetail);
    expect(resolved).toMatchObject({
      round: 2,
      tableId: 'T4',
      direction: 'EW',
    });
    // OW -> player1 = O, player2 = W
    expect(resolveDirectTournamentJoinPlan(rawDetail, 'player1')).toMatchObject({
      tableId: 'T4',
      round: 2,
      seat: 'O',
      playerName: 'Eva',
    });
    expect(resolveDirectTournamentJoinPlan(rawDetail, 'player2')).toMatchObject({
      tableId: 'T4',
      round: 2,
      seat: 'W',
      playerName: 'Tom',
    });
  });

  it('8. evaluateDirectTournamentJoin geeft altijd een expliciete blokkeerreden i.p.v. stil te falen', () => {
    // Ontbrekende tafeltoewijzing (bijv. lege seating/assignments)
    const missingAssignment = evaluateDirectTournamentJoin({
      tournamentId: 'tour-470',
      participantToken: 'pt-470',
      selectedMember: 'player1',
      currentRound: 1,
      pairId: 'p-2',
      pairNo: null,
      tableId: null,
      direction: null,
      player1Name: 'Anna',
      player2Name: 'Ben',
      pairLabel: 'Anna & Ben',
      seatingCount: 0,
      assignmentsCount: 0,
      hasLaunchHandler: true,
    });
    expect(missingAssignment.ok).toBe(false);
    if (!missingAssignment.ok) {
      expect(missingAssignment.diagnostic.reason).toBe('MISSING_SEATING_OR_ASSIGNMENT');
      expect(missingAssignment.diagnostic.currentRound).toBe(1);
    }

    // BYE-ronde
    const byeCheck = evaluateDirectTournamentJoin({
      tournamentId: 'tour-470',
      participantToken: 'pt-470',
      selectedMember: 'player1',
      currentRound: 2,
      pairId: 'p-2',
      pairNo: 2,
      tableId: 'T2',
      direction: 'BYE',
      player1Name: 'Anna',
      player2Name: 'Ben',
      pairLabel: 'Anna & Ben',
      seatingCount: 3,
      assignmentsCount: 2,
      hasLaunchHandler: true,
    });
    expect(byeCheck.ok).toBe(false);
    if (!byeCheck.ok) {
      expect(byeCheck.diagnostic.reason).toBe('BYE_ROUND');
    }

    // Ontbrekende spelerkeuze
    const noMember = evaluateDirectTournamentJoin({
      tournamentId: 'tour-470',
      participantToken: 'pt-470',
      selectedMember: null,
      currentRound: 1,
      pairId: 'p-2',
      pairNo: 2,
      tableId: 'T1',
      direction: 'NS',
      player1Name: 'Anna',
      player2Name: 'Ben',
      pairLabel: 'Anna & Ben',
      seatingCount: 4,
      assignmentsCount: 4,
      hasLaunchHandler: true,
    });
    expect(noMember.ok).toBe(false);
    if (!noMember.ok) {
      expect(noMember.diagnostic.reason).toBe('MISSING_PLAYER_SLOT');
    }

    // Compleet & geldig -> geeft exacte stoel + naam terug (OW + player2 = W)
    const valid = evaluateDirectTournamentJoin({
      tournamentId: 'tour-470',
      participantToken: 'pt-470',
      selectedMember: 'player2',
      currentRound: 1,
      pairId: 'p-2',
      pairNo: 2,
      tableId: 'T1',
      direction: 'EW',
      player1Name: 'Anna',
      player2Name: 'Ben',
      pairLabel: 'Anna & Ben',
      seatingCount: 4,
      assignmentsCount: 4,
      hasLaunchHandler: true,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.plan).toEqual({
        tournamentId: 'tour-470',
        participantToken: 'pt-470',
        tableId: 'T1',
        round: 1,
        seat: 'W',
        onlineSeat: 'W',
        direction: 'EW',
        playerName: 'Ben',
      });
    }
  });

  it('9. gebruikt currentAssignment en approvedRegistrations[].pairNumber als primaire bron zonder movement/pairSeating', async () => {
    // Paar 1 (UUID) zit op NZ (nsPairId: "1") aan T1
    const mockFetchNs = vi.fn(async () =>
      new Response(
        JSON.stringify({
          tournament: {
            id: 'tour-live-470',
            title: 'Live Backend Cup',
            status: 'RUNNING',
            rounds: 3,
            boardsPerRound: 2,
          },
          role: 'participant',
          myRegistration: {
            pairId: '0bc5bb80-1111-4444-8888-aaaaaaaaaaaa',
            player1Name: 'Anna Jansen',
            player2Name: 'Ben Pieters',
            status: 'APPROVED',
          },
          approvedRegistrations: [
            {
              pairId: '0bc5bb80-1111-4444-8888-aaaaaaaaaaaa',
              pairNumber: 1,
              player1Name: 'Anna Jansen',
              player2Name: 'Ben Pieters',
              status: 'APPROVED',
            },
            {
              pairId: '1dd6cc90-2222-4444-8888-bbbbbbbbbbbb',
              pairNumber: 2,
              player1Name: 'Clara Vos',
              player2Name: 'Dirk Bakker',
              status: 'APPROVED',
            },
          ],
          currentAssignment: {
            round: 2,
            tableId: 'T1',
            nsPairId: '1',
            ewPairId: '2',
            boardGroup: 2,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const detailNs = await fetchOnlineTournamentDetail('tour-live-470', {
      workerUrl: 'https://worker.test',
      participantToken: 'pt-live-1',
      fetchImpl: mockFetchNs as unknown as typeof fetch,
    });

    expect(detailNs.currentAssignment).toEqual({
      round: 2,
      tableId: 'T1',
      nsPairId: '1',
      ewPairId: '2',
      boardGroup: 2,
    });
    expect(detailNs.approvedRegistrations?.[0]?.pairNumber).toBe(1);
    expect(resolveParticipantTableForRound(detailNs)).toEqual({
      round: 2,
      pairNo: 1,
      tableId: 'T1',
      direction: 'NS',
    });
    // NZ -> player1 = N, player2 = Z
    expect(resolveDirectTournamentJoinPlan(detailNs, 'player1')).toMatchObject({
      tableId: 'T1',
      round: 2,
      seat: 'N',
      direction: 'NS',
      playerName: 'Anna Jansen',
    });
    expect(resolveDirectTournamentJoinPlan(detailNs, 'player2')).toMatchObject({
      tableId: 'T1',
      round: 2,
      seat: 'Z',
      direction: 'NS',
      playerName: 'Ben Pieters',
    });

    // Paar 2 (UUID) zit op OW (ewPairId: "2") aan T1 -> player1 = O, player2 = W
    const detailEw: OnlineTournamentDetail = {
      ...detailNs,
      myRegistration: {
        id: '1dd6cc90-2222-4444-8888-bbbbbbbbbbbb',
        pairId: '1dd6cc90-2222-4444-8888-bbbbbbbbbbbb',
        playerName: 'Clara Vos',
        partnerName: 'Dirk Bakker',
        status: 'APPROVED',
      },
    };
    expect(resolveParticipantTableForRound(detailEw)).toEqual({
      round: 2,
      pairNo: 2,
      tableId: 'T1',
      direction: 'EW',
    });
    expect(resolveDirectTournamentJoinPlan(detailEw, 'player1')).toMatchObject({
      tableId: 'T1',
      round: 2,
      seat: 'O',
      direction: 'EW',
      playerName: 'Clara Vos',
    });
    expect(resolveDirectTournamentJoinPlan(detailEw, 'player2')).toMatchObject({
      tableId: 'T1',
      round: 2,
      seat: 'W',
      direction: 'EW',
      playerName: 'Dirk Bakker',
    });
  });

  it('10. laat vrije netwerktafel-joins ongemoeid (geen X-Participant-Token en geen tournamentId)', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://worker.test/tables/casual-9/join');
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers['X-Participant-Token']).toBeUndefined();
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body).toEqual({ name: 'Sander', seat: 'N' });
      return new Response(
        JSON.stringify({
          ok: true,
          tableId: 'casual-9',
          seat: 'N',
          token: 'seat-tok-n',
          title: 'Vrije tafel',
          isOpen: true,
          managedByTournament: false,
          boardNo: 1,
          seats: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await joinCasualTable(
      'casual-9',
      { name: 'Sander', seat: 'N' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch as unknown as typeof fetch }
    );
    expect(res.ok).toBe(true);
  });

  it('11. zet X-Participant-Token altijd als HTTP-header op /tables/:tableId/join (via opts, payload of stored token) zonder token in JSON-body', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://worker.test/tables/T5/join');
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers['X-Participant-Token']).toBe('pt-via-payload');
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body).toEqual({ name: 'Anna', seat: 'N', tournamentId: 'tour-55' });
      expect(body.participantToken).toBeUndefined();
      return new Response(
        JSON.stringify({
          ok: true,
          tableId: 'T5',
          seat: 'N',
          token: 'seat-tok-5',
          title: 'Tafel 5',
          isOpen: false,
          managedByTournament: true,
          boardNo: 1,
          seats: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await joinCasualTable(
      'T5',
      { name: 'Anna', seat: 'N', tournamentId: 'tour-55', participantToken: 'pt-via-payload' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch as unknown as typeof fetch }
    );
    expect(res.ok).toBe(true);
  });

  it('12. joinDirectTournamentSeat weigert fail-fast met MISSING_PARTICIPANT_TOKEN als er nergens een token is', async () => {
    const mockFetch = vi.fn();
    const res = await joinDirectTournamentSeat({
      tournamentId: 'tour-no-tok',
      participantToken: '',
      tableId: 'T1',
      round: 1,
      seat: 'N',
      playerName: 'Anna',
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('MISSING_PARTICIPANT_TOKEN');
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
