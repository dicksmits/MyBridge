#!/usr/bin/env node
/**
 * End-to-end simulatiescript voor de online 7-stappen toernooiflow van MyBridge-tables.
 *
 * Puur Node.js (geen externe dependencies, uitsluitend native `fetch`).
 * Gebruikt de exacte endpoint-contracten van TournamentDO / `src/network/onlineTournamentClient.ts`.
 *
 * Configuratie via environment variables en/of CLI-vlaggen (--key=value):
 *   API_BASE_URL      (default: http://127.0.0.1:8787)
 *   PAIRS             (default: 8, integer >= 2; bij oneven wordt BYE toegevoegd)
 *   ROUNDS            (default: 3, integer >= 1)
 *   BOARDS_PER_ROUND  (default: 2, integer >= 1)
 *   FORMAT            (default: MP | IMP)
 *   ADMIN_KEY         (optioneel: stuurt X-Admin-Key mee op POST /tournaments)
 *   TD_AUTH_TOKEN     (optioneel: stuurt Authorization: Bearer ... mee op POST /tournaments)
 *   TITLE             (optioneel: toernooititel)
 *   SEED              (optioneel: integer seed voor reproduceerbare PBN-spellen & uitslagen)
 *
 * Voorbeeld:
 *   API_BASE_URL=http://127.0.0.1:8787 PAIRS=7 ROUNDS=3 BOARDS_PER_ROUND=2 \
 *     node scripts/simulate-online-tournament.mjs
 */

const DEALER_CYCLE = ['N', 'E', 'S', 'W'];
// WBF Law 2: The duplicate boards — 16-board vulnerability rotation
const VULNERABILITY_CYCLE_16 = [
  'None',
  'NS',
  'EW',
  'All',
  'NS',
  'EW',
  'All',
  'None',
  'EW',
  'All',
  'None',
  'NS',
  'All',
  'None',
  'NS',
  'EW',
];

const SUIT_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

const SAMPLE_CONTRACTS = [
  { level: 0, suit: 'PASS' },
  { level: 1, suit: 'NT' },
  { level: 2, suit: 'C' },
  { level: 2, suit: 'D' },
  { level: 2, suit: 'H' },
  { level: 2, suit: 'S' },
  { level: 2, suit: 'NT' },
  { level: 3, suit: 'C' },
  { level: 3, suit: 'D' },
  { level: 3, suit: 'H' },
  { level: 3, suit: 'S' },
  { level: 3, suit: 'NT' },
  { level: 4, suit: 'H' },
  { level: 4, suit: 'S' },
  { level: 5, suit: 'C' },
  { level: 5, suit: 'D' },
];

const DECLARERS = ['N', 'O', 'Z', 'W'];

function parseArgs(argv) {
  const flags = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    if (eqIdx === -1) {
      flags[arg.slice(2).toUpperCase().replace(/-/g, '_')] = 'true';
    } else {
      const key = arg.slice(2, eqIdx).toUpperCase().replace(/-/g, '_');
      flags[key] = arg.slice(eqIdx + 1);
    }
  }
  return flags;
}

function readConfig() {
  const cli = parseArgs(process.argv.slice(2));
  const pick = (key, fallback = '') => {
    const val = cli[key] ?? process.env[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
  };
  const parsePositiveInt = (key, fallback, min = 1) => {
    const raw = pick(key, String(fallback));
    const num = Number.parseInt(raw, 10);
    if (!Number.isInteger(num) || num < min) {
      throw new Error(`Ongeldige waarde voor ${key}: "${raw}". Verwacht integer >= ${min}.`);
    }
    return num;
  };

  const apiBaseUrl = pick('API_BASE_URL', 'http://127.0.0.1:8787').replace(/\/+$/, '');
  const pairs = parsePositiveInt('PAIRS', 8, 2);
  const rounds = parsePositiveInt('ROUNDS', 3, 1);
  const boardsPerRound = parsePositiveInt('BOARDS_PER_ROUND', 2, 1);
  const format = pick('FORMAT', 'MP').toUpperCase() === 'IMP' ? 'IMP' : 'MP';
  const adminKey = pick('ADMIN_KEY', '');
  const tdAuthToken = pick('TD_AUTH_TOKEN', '');
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const title = pick('TITLE', `Simulatie ${pairs}p ${rounds}x${boardsPerRound} (${stamp})`);
  const seedRaw = pick('SEED', '467');
  const seed = Number.parseInt(seedRaw, 10);

  return {
    apiBaseUrl,
    pairs,
    rounds,
    boardsPerRound,
    format,
    adminKey,
    tdAuthToken,
    title,
    seed: Number.isFinite(seed) ? seed : 467,
  };
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatHandPbn(cards) {
  const buckets = [[], [], [], []];
  for (const card of cards) {
    buckets[card.suit].push(card.rank);
  }
  return buckets
    .map((ranks) => ranks.sort((a, b) => a - b).map((r) => SUIT_RANKS[r]).join(''))
    .join('.');
}

function generatePbnBoards(totalBoards, seed) {
  const rng = createRng(seed);
  const deckTemplate = [];
  for (let suit = 0; suit < 4; suit += 1) {
    for (let rank = 0; rank < 13; rank += 1) {
      deckTemplate.push({ suit, rank });
    }
  }

  const blocks = [];
  for (let boardNo = 1; boardNo <= totalBoards; boardNo += 1) {
    const deck = [...deckTemplate];
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const north = formatHandPbn(deck.slice(0, 13));
    const east = formatHandPbn(deck.slice(13, 26));
    const south = formatHandPbn(deck.slice(26, 39));
    const west = formatHandPbn(deck.slice(39, 52));
    const dealer = DEALER_CYCLE[(boardNo - 1) % 4];
    const vulnerable = VULNERABILITY_CYCLE_16[(boardNo - 1) % 16];
    const deal = `N:${north} ${east} ${south} ${west}`;

    blocks.push(
      [
        `[Board "${boardNo}"]`,
        `[Dealer "${dealer}"]`,
        `[Vulnerable "${vulnerable}"]`,
        `[Deal "${deal}"]`,
      ].join('\n')
    );
  }
  return blocks.join('\n\n');
}

function boardResultVulnerability(boardNo) {
  const raw = VULNERABILITY_CYCLE_16[(boardNo - 1) % 16];
  if (raw === 'None') return 'none';
  if (raw === 'All') return 'both';
  return raw; // 'NS' | 'EW'
}

function computeDuplicateScoreNS(level, suit, declarer, tricksForDeclarer, vulnerable) {
  if (suit === 'PASS' || level === 0 || declarer === null) {
    return 0;
  }
  const isNS = declarer === 'N' || declarer === 'Z';
  const isVul =
    vulnerable === 'both' || (isNS ? vulnerable === 'NS' : vulnerable === 'EW');
  const needed = 6 + level;
  let score = 0;

  if (tricksForDeclarer >= needed) {
    const overtricks = tricksForDeclarer - needed;
    let trickValue = 0;
    if (suit === 'C' || suit === 'D') {
      trickValue = 20;
      score += level * 20;
    } else if (suit === 'H' || suit === 'S') {
      trickValue = 30;
      score += level * 30;
    } else {
      trickValue = 30;
      score += 40 + (level - 1) * 30;
    }
    const isGame = score >= 100;
    score += overtricks * trickValue;
    score += isGame ? (isVul ? 500 : 300) : 50;
  } else {
    const down = needed - tricksForDeclarer;
    score = -down * (isVul ? 100 : 50);
  }

  return isNS ? score : -score;
}

function generateValidBoardResult(rng, tableId, round, boardNo) {
  const picked = SAMPLE_CONTRACTS[Math.floor(rng() * SAMPLE_CONTRACTS.length)];
  const vulnerable = boardResultVulnerability(boardNo);
  const source = rng() < 0.75 ? 'tricks' : 'claim';

  if (picked.suit === 'PASS') {
    const nsTricks = Math.floor(rng() * 14);
    return {
      tableId,
      round,
      boardNo,
      contract: 'PASS',
      declarer: null,
      tricksWon: { NS: nsTricks, EW: 13 - nsTricks },
      vulnerable,
      scoreNS: 0,
      source,
    };
  }

  const declarer = DECLARERS[Math.floor(rng() * DECLARERS.length)];
  const isNS = declarer === 'N' || declarer === 'Z';
  const targetTricks = 6 + picked.level;
  const delta = Math.floor(rng() * 5) - 2; // -2 .. +2
  const tricksForDeclarer = Math.max(4, Math.min(13, targetTricks + delta));
  const nsTricks = isNS ? tricksForDeclarer : 13 - tricksForDeclarer;
  const ewTricks = 13 - nsTricks;
  const scoreNS = computeDuplicateScoreNS(
    picked.level,
    picked.suit,
    declarer,
    tricksForDeclarer,
    vulnerable
  );

  return {
    tableId,
    round,
    boardNo,
    contract: `${picked.level}${picked.suit}`,
    declarer,
    tricksWon: { NS: nsTricks, EW: ewTricks },
    vulnerable,
    scoreNS,
    source,
  };
}

function generateRoundRobinAssignments(pairCount, rounds) {
  const isOdd = pairCount % 2 === 1;
  const effectivePairs = isOdd ? pairCount + 1 : pairCount;
  const circle = Array.from({ length: effectivePairs }, (_, idx) => idx + 1);
  const half = effectivePairs / 2;
  const assignments = [];

  for (let r = 0; r < rounds; r += 1) {
    const roundNo = r + 1;
    const rot = r % (effectivePairs - 1);
    const rotated = [circle[0]];
    for (let i = 1; i < effectivePairs; i += 1) {
      const idx = 1 + ((i - 1 + rot) % (effectivePairs - 1));
      rotated.push(circle[idx]);
    }
    for (let t = 0; t < half; t += 1) {
      const pA = rotated[t];
      const pB = rotated[effectivePairs - 1 - t];
      const swap = (t === 0 && r % 2 === 1) || (t > 0 && t % 2 === 1);
      const nsNo = swap ? pB : pA;
      const ewNo = swap ? pA : pB;
      assignments.push({
        round: roundNo,
        tableId: `T${t + 1}`,
        nsPairId: nsNo > pairCount ? 'BYE' : String(nsNo),
        ewPairId: ewNo > pairCount ? 'BYE' : String(ewNo),
        boardGroup: roundNo,
      });
    }
  }
  return assignments;
}

function computeStandingsFromResults(pairs, recordedResults, format) {
  const stats = new Map();
  for (const pair of pairs) {
    stats.set(pair.pairId, {
      pairId: pair.pairId,
      pairLabel: pair.label,
      score: 0,
      boardsPlayed: 0,
      matchpoints: 0,
      possibleMatchpoints: 0,
    });
  }

  const byBoard = new Map();
  for (const rec of recordedResults) {
    const nsStat = stats.get(rec.nsPairId);
    const ewStat = stats.get(rec.ewPairId);
    if (nsStat) {
      nsStat.score += rec.payload.scoreNS;
      nsStat.boardsPlayed += 1;
    }
    if (ewStat) {
      ewStat.score -= rec.payload.scoreNS;
      ewStat.boardsPlayed += 1;
    }
    const list = byBoard.get(rec.payload.boardNo) ?? [];
    list.push(rec);
    byBoard.set(rec.payload.boardNo, list);
  }

  if (format === 'MP') {
    for (const boardList of byBoard.values()) {
      const comparisons = Math.max(0, boardList.length - 1);
      if (comparisons === 0) continue;
      for (const a of boardList) {
        let ptsNs = 0;
        for (const b of boardList) {
          if (a === b) continue;
          if (a.payload.scoreNS > b.payload.scoreNS) ptsNs += 2;
          else if (a.payload.scoreNS === b.payload.scoreNS) ptsNs += 1;
        }
        const maxPts = comparisons * 2;
        const nsStat = stats.get(a.nsPairId);
        const ewStat = stats.get(a.ewPairId);
        if (nsStat) {
          nsStat.matchpoints += ptsNs;
          nsStat.possibleMatchpoints += maxPts;
        }
        if (ewStat) {
          ewStat.matchpoints += maxPts - ptsNs;
          ewStat.possibleMatchpoints += maxPts;
        }
      }
    }
  }

  const rows = Array.from(stats.values()).map((s) => {
    const percentage =
      s.possibleMatchpoints > 0
        ? Math.round((s.matchpoints / s.possibleMatchpoints) * 1000) / 10
        : 50;
    return {
      pairId: s.pairId,
      pairLabel: s.pairLabel,
      score: s.score,
      boardsPlayed: s.boardsPlayed,
      ...(format === 'MP' ? { percentage } : {}),
    };
  });

  rows.sort((a, b) => {
    if (format === 'MP') {
      return (b.percentage ?? 0) - (a.percentage ?? 0) || b.score - a.score;
    }
    return b.score - a.score;
  });

  return rows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}

function maskToken(token) {
  if (!token || typeof token !== 'string') return '(ontbreekt)';
  if (token.length <= 8) return `${token.slice(0, 2)}…`;
  return `${token.slice(0, 4)}…${token.slice(-4)}`;
}

function failRequest(stepLabel, method, url, status, payload, responseBody) {
  console.error('\n[FOUT] Simulatie afgebroken.');
  console.error(`Stap:     ${stepLabel}`);
  console.error(`Endpoint: ${method} ${url}`);
  console.error(`Status:   ${status}`);
  console.error('Verzonden payload:');
  console.error(payload !== undefined ? JSON.stringify(payload, null, 2) : '(geen body)');
  console.error('Response-body:');
  console.error(
    typeof responseBody === 'string'
      ? responseBody || '(leeg)'
      : JSON.stringify(responseBody, null, 2)
  );
  process.exit(1);
}

async function apiRequest(config, stepLabel, method, path, options = {}) {
  const url = `${config.apiBaseUrl}${path}`;
  const headers = { ...(options.headers ?? {}) };
  const hasBody = options.body !== undefined;
  if (hasBody && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch (err) {
    failRequest(
      stepLabel,
      method,
      url,
      'NETWORK_ERROR',
      options.body,
      err instanceof Error ? err.message : String(err)
    );
  }

  const rawText = await response.text();
  let parsed = rawText;
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  } else {
    parsed = null;
  }

  if (!response.ok || (parsed && typeof parsed === 'object' && parsed.ok === false)) {
    failRequest(stepLabel, method, url, response.status, options.body, parsed);
  }

  return parsed && typeof parsed === 'object' ? parsed : {};
}

function resolveTournamentId(data) {
  return (
    data?.tournament?.id ??
    data?.tournament?.tournamentId ??
    data?.id ??
    data?.tournamentId ??
    ''
  );
}

function resolvePairId(data) {
  return (
    data?.registration?.pairId ??
    data?.registration?.id ??
    data?.pair?.pairId ??
    data?.pair?.id ??
    data?.pairId ??
    data?.id ??
    ''
  );
}

function resolveBoardNumbersForGroup(boardGroup, boardsPerRound) {
  const numericGroup =
    typeof boardGroup === 'number' && Number.isInteger(boardGroup) && boardGroup >= 1
      ? boardGroup
      : /^\d+$/.test(String(boardGroup))
        ? Number.parseInt(String(boardGroup), 10)
        : 1;
  const start = (numericGroup - 1) * boardsPerRound + 1;
  return Array.from({ length: boardsPerRound }, (_, idx) => start + idx);
}

function normalizePbnFlag(resultData, fallbackSessionPbn) {
  const raw =
    resultData?.pbnExport ??
    resultData?.pbn ??
    resultData?.sessionPbn ??
    fallbackSessionPbn ??
    '';
  return typeof raw === 'string' && raw.trim().length > 0;
}

async function main() {
  const config = readConfig();
  const totalBoards = config.rounds * config.boardsPerRound;
  const isOdd = config.pairs % 2 === 1;
  const rng = createRng(config.seed + 101);

  console.log('=== MyBridge Online 7-stappen Simulatie ===');
  console.log(`Backend:          ${config.apiBaseUrl}`);
  console.log(
    `Configuratie:     ${config.pairs} paren (${isOdd ? 'oneven + BYE' : 'even'}), ${config.rounds} ronden × ${config.boardsPerRound} spellen (${totalBoards} totaal), ${config.format}`
  );

  // ── Stap 1: Aanmaken (POST /tournaments) ──────────────────────────────────
  const createHeaders = {};
  if (config.adminKey) createHeaders['X-Admin-Key'] = config.adminKey;
  if (config.tdAuthToken) createHeaders['Authorization'] = `Bearer ${config.tdAuthToken}`;
  const createPayload = {
    title: config.title,
    dateIso: new Date().toISOString(),
    scoringFormat: config.format,
    rounds: config.rounds,
    boardsPerRound: config.boardsPerRound,
    tdDisplayName: 'Sim TD',
    admissionMode: 'OPEN',
  };
  const created = await apiRequest(config, 'Stap 1: Aanmaken', 'POST', '/tournaments', {
    headers: createHeaders,
    body: createPayload,
  });
  const tournamentId = String(resolveTournamentId(created)).trim();
  const tdToken = typeof created.tdToken === 'string' ? created.tdToken.trim() : '';
  if (!tournamentId || !tdToken) {
    failRequest(
      'Stap 1: Aanmaken (ontbrekend tournamentId of tdToken in respons)',
      'POST',
      `${config.apiBaseUrl}/tournaments`,
      200,
      createPayload,
      created
    );
  }
  const encodedId = encodeURIComponent(tournamentId);
  const tdHeaders = { 'X-TD-Token': tdToken };
  console.log(`[1/7] Toernooi aangemaakt: id=${tournamentId}, tdToken=${maskToken(tdToken)}`);

  // ── Stap 2: Inschrijven (POST /tournaments/:id/registrations/by-td) ───────
  const pairs = [];
  for (let i = 1; i <= config.pairs; i += 1) {
    const player1Name = `Speler ${i}A`;
    const player2Name = `Speler ${i}B`;
    const reg = await apiRequest(
      config,
      `Stap 2: Inschrijven paar ${i}/${config.pairs}`,
      'POST',
      `/tournaments/${encodedId}/registrations/by-td`,
      {
        headers: tdHeaders,
        body: { player1Name, player2Name },
      }
    );
    const pairId = String(resolvePairId(reg)).trim();
    const participantToken =
      typeof reg.participantToken === 'string' ? reg.participantToken.trim() : '';
    if (!pairId || !participantToken) {
      failRequest(
        `Stap 2: Inschrijven paar ${i} (ontbrekend pairId of participantToken)`,
        'POST',
        `${config.apiBaseUrl}/tournaments/${encodedId}/registrations/by-td`,
        200,
        { player1Name, player2Name },
        reg
      );
    }
    pairs.push({
      pairNumber: i,
      pairId,
      label: `${player1Name} & ${player2Name}`,
      participantToken,
    });
  }
  const pairByNumber = new Map(pairs.map((p) => [String(p.pairNumber), p]));
  console.log(`[2/7] ${pairs.length} paren ingeschreven via by-td (tokens opgeslagen).`);

  // ── Stap 3: Movement (PUT /tournaments/:id/movement) ──────────────────────
  const assignments = generateRoundRobinAssignments(config.pairs, config.rounds);
  const movementPayload = {
    type: 'CUSTOM_JSON',
    name: `Simulatie Round-Robin ${config.pairs}p (${config.rounds}x${config.boardsPerRound})`,
    totalPairs: config.pairs,
    isOdd,
    rounds: config.rounds,
    boardsPerRound: config.boardsPerRound,
    assignments,
  };
  await apiRequest(config, 'Stap 3: Movement opslaan', 'PUT', `/tournaments/${encodedId}/movement`, {
    headers: tdHeaders,
    body: movementPayload,
  });
  console.log(
    `[3/7] Movement opgeslagen: ${assignments.length} tafeltoewijzingen over ${config.rounds} ronden.`
  );

  // ── Stap 4: Spellen (PUT /tournaments/:id/boards) ─────────────────────────
  const pbnText = generatePbnBoards(totalBoards, config.seed);
  const boardsPayload = {
    source: 'GENERATED',
    count: totalBoards,
    pbnText,
  };
  await apiRequest(config, 'Stap 4: Spellen opslaan', 'PUT', `/tournaments/${encodedId}/boards`, {
    headers: tdHeaders,
    body: boardsPayload,
  });
  console.log(`[4/7] ${totalBoards} PBN-spellen geüpload (source=GENERATED).`);

  // ── Stap 5: Seating (PUT /tournaments/:id/seating) ────────────────────────
  const pairSeating = pairs.map((p) => ({
    pairNumber: p.pairNumber,
    pairId: p.pairId,
  }));
  if (isOdd) {
    pairSeating.push({
      pairNumber: pairs.length + 1,
      pairId: 'BYE',
    });
  }
  await apiRequest(config, 'Stap 5: Seating opslaan', 'PUT', `/tournaments/${encodedId}/seating`, {
    headers: tdHeaders,
    body: { pairSeating },
  });
  console.log(
    `[5/7] Seating opgeslagen: ${pairSeating.length} slots${isOdd ? ' (incl. BYE)' : ''}.`
  );

  // ── Stap 6: Starten, borduitslagen insturen & afronden ────────────────────
  const startRes = await apiRequest(
    config,
    'Stap 6: Toernooi starten',
    'POST',
    `/tournaments/${encodedId}/start`,
    {
      headers: tdHeaders,
      body: { round: 1 },
    }
  );
  console.log(
    `[6/7] Toernooi gestart: status=${startRes.status ?? 'RUNNING'}, currentRound=${startRes.currentRound ?? 1}.`
  );

  const recordedResults = [];
  let firstSubmission = null;
  let boardPostCount = 0;

  for (let round = 1; round <= config.rounds; round += 1) {
    const roundAssignments = assignments.filter((a) => a.round === round);
    let roundBoardCount = 0;

    for (const assignment of roundAssignments) {
      if (assignment.nsPairId === 'BYE' || assignment.ewPairId === 'BYE') {
        continue;
      }
      const nsPair = pairByNumber.get(String(assignment.nsPairId));
      const ewPair = pairByNumber.get(String(assignment.ewPairId));
      if (!nsPair || !ewPair) {
        failRequest(
          `Stap 6: Paarresolutie mislukt voor ${assignment.tableId} R${round}`,
          'LOCAL',
          `${config.apiBaseUrl}/tournaments/${encodedId}/board-results`,
          'INVALID_SEATING',
          assignment,
          { nsPairId: assignment.nsPairId, ewPairId: assignment.ewPairId }
        );
      }

      const boardNumbers = resolveBoardNumbersForGroup(assignment.boardGroup, config.boardsPerRound);
      for (const boardNo of boardNumbers) {
        const submitter = boardPostCount % 2 === 0 ? nsPair : ewPair;
        const idempotencyKey = `${assignment.tableId}:${round}:${boardNo}`;
        const payload = generateValidBoardResult(rng, assignment.tableId, round, boardNo);

        const res = await apiRequest(
          config,
          `Stap 6: Borduitslag ${idempotencyKey} (${submitter.label})`,
          'POST',
          `/tournaments/${encodedId}/board-results`,
          {
            headers: {
              'X-Participant-Token': submitter.participantToken,
              'Idempotency-Key': idempotencyKey,
            },
            body: payload,
          }
        );
        if (!firstSubmission) {
          firstSubmission = { idempotencyKey, submitter, payload };
        }
        recordedResults.push({
          nsPairId: nsPair.pairId,
          ewPairId: ewPair.pairId,
          payload,
          response: res,
        });
        boardPostCount += 1;
        roundBoardCount += 1;
      }
    }

    console.log(`  - Ronde ${round}/${config.rounds}: ${roundBoardCount} borduitslagen ingestuurd.`);

    if (round < config.rounds) {
      const adv = await apiRequest(
        config,
        `Stap 6: Naar ronde ${round + 1}`,
        'POST',
        `/tournaments/${encodedId}/rounds/${encodeURIComponent(String(round))}/advance`,
        {
          headers: tdHeaders,
          body: {},
        }
      );
      console.log(
        `    → Doorgeschakeld naar ronde ${adv.currentRound ?? round + 1} (status=${adv.status ?? 'RUNNING'}).`
      );
    }
  }

  // Idempotency-check: stuur het eerste bord opnieuw in met dezelfde Idempotency-Key
  if (firstSubmission) {
    const dupRes = await apiRequest(
      config,
      `Stap 6: Idempotency-check ${firstSubmission.idempotencyKey}`,
      'POST',
      `/tournaments/${encodedId}/board-results`,
      {
        headers: {
          'X-Participant-Token': firstSubmission.submitter.participantToken,
          'Idempotency-Key': firstSubmission.idempotencyKey,
        },
        body: firstSubmission.payload,
      }
    );
    if (dupRes.deduplicated !== true || dupRes.ok === false || !dupRes.boardResult) {
      failRequest(
        `Stap 6: Idempotency-check mislukt (verwacht { ok: true, deduplicated: true, boardResult })`,
        'POST',
        `${config.apiBaseUrl}/tournaments/${encodedId}/board-results`,
        200,
        firstSubmission.payload,
        dupRes
      );
    }
    console.log(
      `  - Idempotency-check OK (${firstSubmission.idempotencyKey} → deduplicated=true).`
    );
  }

  // Controle vóór finalize: GET /tournaments/:id/board-results
  const allBoardResults = await apiRequest(
    config,
    'Stap 6: Controle board-results vóór finalize',
    'GET',
    `/tournaments/${encodedId}/board-results`,
    { headers: tdHeaders }
  );
  const actualCount =
    typeof allBoardResults.count === 'number'
      ? allBoardResults.count
      : Array.isArray(allBoardResults.boardResults)
        ? allBoardResults.boardResults.length
        : -1;
  if (actualCount !== recordedResults.length) {
    failRequest(
      `Stap 6: Aantal board-results klopt niet (verwacht ${recordedResults.length}, ontvangen ${actualCount})`,
      'GET',
      `${config.apiBaseUrl}/tournaments/${encodedId}/board-results`,
      200,
      undefined,
      allBoardResults
    );
  }
  console.log(`  - Controle board-results OK: count=${actualCount} (exact gelijk aan verwacht).`);

  // Bereken simpele standings en finalize
  const computedStandings = computeStandingsFromResults(pairs, recordedResults, config.format);
  const finalized = await apiRequest(
    config,
    'Stap 6: Toernooi definitief afronden',
    'POST',
    `/tournaments/${encodedId}/finalize`,
    {
      headers: tdHeaders,
      body: { standings: computedStandings },
    }
  );
  const standingsByPairId = new Map();
  const effectiveStandings =
    Array.isArray(finalized.standings) && finalized.standings.length > 0
      ? finalized.standings
      : computedStandings;
  for (const row of effectiveStandings) {
    if (row && typeof row === 'object' && row.pairId) {
      standingsByPairId.set(String(row.pairId), row);
    }
  }
  const sessionPbn = typeof finalized.sessionPbn === 'string' ? finalized.sessionPbn : '';
  console.log(
    `  - Afgerond: status=${finalized.status ?? 'FINISHED'}, sessionPbn=${sessionPbn.trim().length > 0 ? 'ja' : 'nee'}.`
  );

  // ── Stap 7: Controleren & rapporteren (GET /tournaments/:id/results/:pairId)
  console.log('\n[7/7] Eindstand ophalen per paar:');
  const rows = [];
  for (const pair of pairs) {
    const res = await apiRequest(
      config,
      `Stap 7: Resultaat paar ${pair.pairNumber} (${pair.pairId})`,
      'GET',
      `/tournaments/${encodedId}/results/${encodeURIComponent(pair.pairId)}`,
      { headers: tdHeaders }
    );
    const standing = standingsByPairId.get(pair.pairId);
    const boardsPlayed =
      res.boardsPlayed ??
      res.playedBoards ??
      standing?.boardsPlayed ??
      0;
    const rank = res.rank ?? standing?.rank ?? '—';
    const score = res.score ?? standing?.score ?? '—';
    const metric =
      config.format === 'IMP'
        ? `${res.imps ?? standing?.imps ?? '—'} IMP`
        : `${res.percentage ?? standing?.percentage ?? '—'}%`;
    const hasPbnExport = normalizePbnFlag(res, sessionPbn);
    rows.push({
      pairNo: pair.pairNumber,
      pairLabel: res.pairLabel ?? pair.label,
      rank,
      score,
      metric,
      boardsPlayed,
      pbnExport: hasPbnExport ? 'ja' : 'nee',
    });
  }

  console.log('-------------------------------------------------------------------------------------');
  console.log('Nr  | Rang | Paar                     | Score | Resultaat  | Spellen | pbnExport');
  console.log('-------------------------------------------------------------------------------------');
  for (const r of rows) {
    const line = [
      String(r.pairNo).padEnd(3),
      String(r.rank).padEnd(4),
      String(r.pairLabel).slice(0, 24).padEnd(24),
      String(r.score).padEnd(5),
      String(r.metric).padEnd(10),
      String(r.boardsPlayed).padEnd(7),
      r.pbnExport,
    ].join(' | ');
    console.log(line);
  }
  console.log('-------------------------------------------------------------------------------------');
  console.log(`Klaar. tournamentId=${tournamentId}, boardResults=${actualCount}`);
}

main().catch((err) => {
  console.error('\n[FOUT]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
