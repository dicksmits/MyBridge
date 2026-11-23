import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const PORT = 4322;
const ROOT = process.cwd();
const DEFAULT_OUT = path.join(ROOT, 'test', 'fixtures', 'bidding-benchmark-100.json');

const HONOR_POINTS = { A: 4, K: 3, Q: 2, J: 1 };
const SUITS = ['S', 'H', 'D', 'C'];
const SEATS = ['N', 'E', 'S', 'W'];

function calcHcp(hand) {
  let pts = 0;
  for (const s of SUITS) {
    for (const c of hand[s] || '') pts += HONOR_POINTS[c] || 0;
  }
  return pts;
}

function parseDeal(dealStr) {
  const m = String(dealStr || '').trim().match(/^([NESW]):(.*)$/);
  if (!m) return null;
  const startIdx = SEATS.indexOf(m[1]);
  const parts = m[2].trim().split(/\s+/);
  if (parts.length !== 4) return null;
  const hands = {};
  for (let i = 0; i < 4; i++) {
    const seat = SEATS[(startIdx + i) % 4];
    const suits = parts[i].split('.');
    if (suits.length !== 4) return null;
    hands[seat] = { S: suits[0], H: suits[1], D: suits[2], C: suits[3] };
  }
  return hands;
}

function analyzeHands(hands) {
  const hcp = {};
  for (const seat of SEATS) hcp[seat] = calcHcp(hands[seat]);
  hcp.NS = hcp.N + hcp.S;
  hcp.EW = hcp.E + hcp.W;

  const lengths = {};
  const balanced = {};
  const twoSuiter = {};
  for (const seat of SEATS) {
    lengths[seat] = {
      S: hands[seat].S.length,
      H: hands[seat].H.length,
      D: hands[seat].D.length,
      C: hands[seat].C.length,
    };
    const lens = Object.values(lengths[seat]).sort((a, b) => b - a);
    balanced[seat] =
      (lens[0] === 4 && lens[1] === 3 && lens[2] === 3 && lens[3] === 3) ||
      (lens[0] === 4 && lens[1] === 4 && lens[2] === 3 && lens[3] === 2) ||
      (lens[0] === 5 && lens[1] === 3 && lens[2] === 3 && lens[3] === 2);
    twoSuiter[seat] = (lens[0] >= 5 && lens[1] >= 5) || (lens[0] >= 6 && lens[1] >= 4);
  }

  const fits = { NS: [], EW: [] };
  for (const s of SUITS) {
    const ns = lengths.N[s] + lengths.S[s];
    const ew = lengths.E[s] + lengths.W[s];
    if (ns >= 8) fits.NS.push(`${s}:${ns}`);
    if (ew >= 8) fits.EW.push(`${s}:${ew}`);
  }

  return { hcp, lengths, balanced, twoSuiter, fits };
}

function walkPbnFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      walkPbnFiles(full, acc);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.pbn')) {
      acc.push(full);
    }
  }
  return acc;
}

function parsePbnFile(filepath) {
  const content = fs.readFileSync(filepath, 'utf8');
  const boards = [];
  let current = {};
  let inAuction = false;
  let auctionTokens = [];

  const flush = () => {
    if (current.Deal) {
      const hands = parseDeal(current.Deal);
      if (hands) {
        const contract = current.Contract || '';
        const lvlMatch = contract.match(/^([1-7])/);
        boards.push({
          file: path.basename(filepath),
          filepath,
          board: current.Board || '?',
          event: current.Event || path.basename(filepath),
          dealer: current.Dealer || 'N',
          vulnerable: current.Vulnerable || 'None',
          deal: current.Deal,
          hands,
          declarer: current.Declarer || '',
          contract,
          level: lvlMatch ? Number(lvlMatch[1]) : 0,
          result: current.Result || '',
          auction: [...auctionTokens],
          analysis: analyzeHands(hands),
        });
      }
    }
    current = {};
    inAuction = false;
    auctionTokens = [];
  };

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      inAuction = false;
      continue;
    }
    if (line.startsWith('%')) continue;
    const m = line.match(/^\[([A-Za-z0-9_]+)\s+"(.*)"\]$/);
    if (m) {
      const [, tag, val] = m;
      if ((tag === 'Board' || tag === 'Event') && current.Deal) flush();
      current[tag] = val;
      inAuction = tag === 'Auction';
    } else if (inAuction) {
      const cleaned = line.replace(/\{[^}]*\}/g, '').replace(/=[^=]*=/g, '');
      for (const tok of cleaned.split(/\s+/)) {
        if (tok && tok !== '*' && tok !== 'AP') auctionTokens.push(tok);
      }
    }
  }
  flush();
  return boards;
}

function loadBenchmark(outPath) {
  if (!fs.existsSync(outPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    return Array.isArray(parsed) ? parsed : parsed.deals || [];
  } catch {
    return [];
  }
}

function saveBenchmark(outPath, items) {
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(items, null, 2) + '\n', 'utf8');
}

function filterBoards(boards, q) {
  const contractPat = String(q.contractPattern || '').trim().toUpperCase();
  const minLevel = Number(q.minLevel || 0);
  const maxLevel = Number(q.maxLevel || 7);
  const minLineHcp = Number(q.minLineHcp || 0);
  const maxLineHcp = Number(q.maxLineHcp || 40);
  const minSingleHcp = Number(q.minSingleHcp || 0);
  const minSuitLen = Number(q.minSuitLen || 0);
  const suitFilter = String(q.suitFilter || '').trim().toUpperCase();
  const minFitMajor = Number(q.minFitMajor || 0);
  const balancedAny = Boolean(q.balancedAny);
  const twoSuiterAny = Boolean(q.twoSuiterAny);
  const auctionHas = String(q.auctionHas || '').trim().toUpperCase();
  const maxDown = q.maxDown;

  return boards.filter((b) => {
    const c = b.contract.toUpperCase();
    if (contractPat && !c.includes(contractPat)) return false;
    if (b.level > 0) {
      if (b.level < minLevel || b.level > maxLevel) return false;
    } else if (minLevel > 0) {
      return false;
    }

    const an = b.analysis;
    const bestLine = Math.max(an.hcp.NS, an.hcp.EW);
    if (bestLine < minLineHcp || bestLine > maxLineHcp) return false;

    if (minSingleHcp > 0 && Math.max(an.hcp.N, an.hcp.E, an.hcp.S, an.hcp.W) < minSingleHcp) {
      return false;
    }

    if (minSuitLen > 0) {
      const suitsToCheck = SUITS.includes(suitFilter) ? [suitFilter] : SUITS;
      const ok = SEATS.some((seat) => suitsToCheck.some((s) => an.lengths[seat][s] >= minSuitLen));
      if (!ok) return false;
    }

    if (minFitMajor > 0) {
      const majorFits = [...an.fits.NS, ...an.fits.EW]
        .filter((f) => f.startsWith('S:') || f.startsWith('H:'))
        .map((f) => Number(f.split(':')[1]));
      if (!majorFits.length || Math.max(...majorFits) < minFitMajor) return false;
    }

    if (balancedAny && !Object.values(an.balanced).some(Boolean)) return false;
    if (twoSuiterAny && !Object.values(an.twoSuiter).some(Boolean)) return false;
    if (auctionHas && !b.auction.some((tok) => tok.toUpperCase().includes(auctionHas))) return false;

    if (maxDown !== '' && maxDown !== undefined && b.level > 0 && /^\d+$/.test(b.result)) {
      const target = 6 + b.level;
      if (target - Number(b.result) > Number(maxDown)) return false;
    }
    return true;
  });
}

const HTML = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MyBridge PBN Benchmark Selector</title>
  <style>
    :root {
      --bg: #f3f6f4; --card: #ffffff; --text: #1b2420; --muted: #5a6962;
      --accent: #1b6b46; --accent-dark: #134f33; --border: #d5dfd9; --red: #c81e1e;
    }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); margin: 0; padding: 20px; line-height: 1.4; }
    .container { max-width: 1280px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 1.4rem; color: var(--accent); }
    .tabs { display: flex; gap: 8px; }
    .tab { padding: 8px 16px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); cursor: pointer; font-weight: 600; }
    .tab.active { background: var(--accent); color: #fff; border-color: var(--accent); }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
    .grid-paths { display: grid; grid-template-columns: 1fr 1fr auto; gap: 10px; align-items: end; }
    .grid-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; align-items: end; }
    label { display: block; font-size: 0.78rem; font-weight: 600; color: var(--muted); margin-bottom: 4px; }
    input, select { width: 100%; padding: 7px 10px; border: 1px solid var(--border); border-radius: 6px; font: inherit; font-size: 0.88rem; }
    button { padding: 8px 14px; border-radius: 6px; border: 1px solid var(--border); background: #fff; cursor: pointer; font-weight: 600; font-size: 0.86rem; }
    button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
    button.primary:hover { background: var(--accent-dark); }
    button.danger { background: #fef2f2; color: #991b1b; border-color: #fecaca; }
    .deal-card { border: 1px solid var(--border); border-radius: 10px; padding: 14px; margin-bottom: 14px; background: #fff; display: grid; grid-template-columns: 340px 1fr 310px; gap: 16px; }
    .compass { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; background: #edf5f0; padding: 8px; border-radius: 8px; font-size: 0.82rem; }
    .seat-box { background: #fff; padding: 5px 7px; border-radius: 5px; border: 1px solid #dce6e0; }
    .seat-title { font-weight: 700; font-size: 0.76rem; color: var(--muted); display: flex; justify-content: space-between; }
    .suit-red { color: var(--red); }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: #e0f2fe; color: #075985; margin-right: 4px; }
    .badge.added { background: #d1fae5; color: #065f46; }
    .toast { position: fixed; bottom: 20px; right: 20px; background: #1b2420; color: #fff; padding: 10px 16px; border-radius: 8px; font-size: 0.88rem; opacity: 0; transition: opacity 0.2s; pointer-events: none; z-index: 99; }
    .toast.show { opacity: 1; }
    @media (max-width: 1020px) { .deal-card, .grid-paths { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>♠♥ MyBridge PBN Benchmark Selector (Ko Vijn → JSON)</h1>
      <div class="tabs">
        <button class="tab active" id="tab-search" onclick="switchTab('search')">1. PBN Zoeken & Selecteren</button>
        <button class="tab" id="tab-bench" onclick="switchTab('bench')">2. Benchmark Dataset (<span id="bench-count">0</span>)</button>
      </div>
    </header>

    <div class="card">
      <div class="grid-paths">
        <div>
          <label>PBN-map op schijf (wordt recursief doorzocht)</label>
          <input type="text" id="pbn-dir" placeholder="Bijv. C:\\Bridge\\KoVijn_PBN of ./pbn" />
        </div>
        <div>
          <label>Output JSON-bestand voor Bied-Benchmark</label>
          <input type="text" id="out-file" />
        </div>
        <div>
          <button class="primary" onclick="scanDir()">📂 PBN-map inlezen</button>
        </div>
      </div>
      <div id="scan-status" style="margin-top:8px; font-size:0.84rem; color:var(--muted);"></div>
    </div>

    <div id="view-search">
      <div class="card">
        <div class="grid-filters">
          <div>
            <label>Thema-preset (benchmark-categorie)</label>
            <select id="f-preset" onchange="applyPreset()">
              <option value="alle">Alle spellen (geen preset)</option>
              <option value="1sa">1SA / 2SA & Transfers</option>
              <option value="fit_hoog">5-kaart hoog & Fit (8+ troeven)</option>
              <option value="tweekleuren">2-kleurenspellen & Reverses</option>
              <option value="sterk">Sterke openingen (22+ HCP)</option>
              <option value="preempt">Zwakke tweeën & Preëmpts (7+ kaart)</option>
              <option value="doublet">Informatiedoublet / Competitief (X)</option>
              <option value="slem">Slemonderzoek & Aasvragen (6x/7x)</option>
            </select>
          </div>
          <div>
            <label>Contract bevat (bijv. NT, 4S, 6, X)</label>
            <input type="text" id="f-contract" placeholder="bijv. NT of 4H" />
          </div>
          <div>
            <label>Min / Max Contractniveau</label>
            <div style="display:flex; gap:6px;">
              <input type="number" id="f-minlvl" min="0" max="7" placeholder="Min" />
              <input type="number" id="f-maxlvl" min="0" max="7" placeholder="Max" />
            </div>
          </div>
          <div>
            <label>Min / Max Lijn-HCP (NZ of OW)</label>
            <div style="display:flex; gap:6px;">
              <input type="number" id="f-minhcp" min="0" max="40" placeholder="Min" />
              <input type="number" id="f-maxhcp" min="0" max="40" placeholder="Max" />
            </div>
          </div>
          <div>
            <label>Min. enkelvoudige hand HCP</label>
            <input type="number" id="f-singlehcp" min="0" max="37" placeholder="bijv. 15 of 22" />
          </div>
          <div>
            <label>Min. kleurlengte + kleur</label>
            <div style="display:flex; gap:6px;">
              <input type="number" id="f-suitlen" min="0" max="13" placeholder="Lengte" />
              <select id="f-suit">
                <option value="">Elke</option>
                <option value="S">♠</option>
                <option value="H">♥</option>
                <option value="D">♦</option>
                <option value="C">♣</option>
              </select>
            </div>
          </div>
          <div>
            <label>Min. hoge fit (♠/♥ samen)</label>
            <input type="number" id="f-majorfit" min="0" max="13" placeholder="bijv. 8 of 9" />
          </div>
          <div>
            <label>Bieden bevat (bijv. X, 2C, 4NT)</label>
            <input type="text" id="f-auction" placeholder="bijv. X" />
          </div>
          <div>
            <label>Max. downslagen in PBN</label>
            <select id="f-maxdown">
              <option value="">Alles</option>
              <option value="0" selected>0 (gehaald)</option>
              <option value="1">Max 1 down</option>
              <option value="2">Max 2 down</option>
            </select>
          </div>
          <div>
            <button class="primary" style="width:100%;" onclick="runSearch()">🔍 Filteren</button>
          </div>
        </div>
      </div>
      <div id="search-summary" style="margin-bottom:10px; font-weight:600;"></div>
      <div id="results-list"></div>
    </div>

    <div id="view-bench" style="display:none;">
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <strong>Opgeslagen benchmark-handen in JSON</strong>
          <button onclick="downloadJson()">⬇ Download JSON kopie</button>
        </div>
        <div id="bench-list"></div>
      </div>
    </div>
  </div>
  <div class="toast" id="toast"></div>

  <script>
    let benchmarkItems = [];
    let currentResults = [];

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 2600);
    }

    function switchTab(t) {
      document.getElementById('view-search').style.display = t === 'search' ? 'block' : 'none';
      document.getElementById('view-bench').style.display = t === 'bench' ? 'block' : 'none';
      document.getElementById('tab-search').classList.toggle('active', t === 'search');
      document.getElementById('tab-bench').classList.toggle('active', t === 'bench');
      if (t === 'bench') renderBenchmark();
    }

    async function api(url, body) {
      const res = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      });
      return await res.json();
    }

    function applyPreset() {
      const p = document.getElementById('f-preset').value;
      ['f-contract','f-minlvl','f-maxlvl','f-minhcp','f-maxhcp','f-singlehcp','f-suitlen','f-majorfit','f-auction']
        .forEach(id => document.getElementById(id).value = '');

      if (p === '1sa') { document.getElementById('f-contract').value = 'NT'; document.getElementById('f-singlehcp').value = '15'; }
      if (p === 'fit_hoog') { document.getElementById('f-majorfit').value = '8'; }
      if (p === 'sterk') { document.getElementById('f-singlehcp').value = '22'; }
      if (p === 'preempt') { document.getElementById('f-suitlen').value = '7'; }
      if (p === 'doublet') { document.getElementById('f-auction').value = 'X'; }
      if (p === 'slem') { document.getElementById('f-minlvl').value = '6'; }
      runSearch();
    }

    async function scanDir() {
      const dir = document.getElementById('pbn-dir').value.trim();
      const outFile = document.getElementById('out-file').value.trim();
      const res = await api('/api/scan', { dir, outFile });
      benchmarkItems = res.benchmark || [];
      document.getElementById('bench-count').textContent = benchmarkItems.length;
      document.getElementById('scan-status').textContent = \`Ingelezen: \${res.totalBoards} spellen uit map "\${res.dir}".\`;
      runSearch();
    }

    async function runSearch() {
      const preset = document.getElementById('f-preset').value;
      const query = {
        contractPattern: document.getElementById('f-contract').value,
        minLevel: document.getElementById('f-minlvl').value,
        maxLevel: document.getElementById('f-maxlvl').value,
        minLineHcp: document.getElementById('f-minhcp').value,
        maxLineHcp: document.getElementById('f-maxhcp').value,
        minSingleHcp: document.getElementById('f-singlehcp').value,
        minSuitLen: document.getElementById('f-suitlen').value,
        suitFilter: document.getElementById('f-suit').value,
        minFitMajor: document.getElementById('f-majorfit').value,
        auctionHas: document.getElementById('f-auction').value,
        maxDown: document.getElementById('f-maxdown').value,
        balancedAny: preset === '1sa',
        twoSuiterAny: preset === 'tweekleuren',
      };
      const res = await api('/api/search', query);
      currentResults = res.results || [];
      document.getElementById('search-summary').textContent = \`Gevonden: \${res.totalMatches} spellen (eerste \${currentResults.length} getoond)\`;
      renderResults();
    }

    function seatHtml(label, hand, hcp) {
      return \`<div class="seat-box">
        <div class="seat-title"><span>\${label}</span><span>\${hcp} HCP</span></div>
        <div>♠ \${hand.S || '-'}</div>
        <div><span class="suit-red">♥</span> \${hand.H || '-'}</div>
        <div><span class="suit-red">♦</span> \${hand.D || '-'}</div>
        <div>♣ \${hand.C || '-'}</div>
      </div>\`;
    }

    function renderResults() {
      const existingDeals = new Set(benchmarkItems.map(x => x.pbnDeal));
      const defaultCat = document.getElementById('f-preset').value || 'algemeen';

      document.getElementById('results-list').innerHTML = currentResults.map((b, idx) => {
        const isAdded = existingDeals.has(b.deal);
        const an = b.analysis;
        return \`<div class="deal-card">
          <div class="compass">
            <div></div>\${seatHtml('Noord', b.hands.N, an.hcp.N)}<div></div>
            \${seatHtml('West', b.hands.W, an.hcp.W)}
            <div style="display:flex; flex-direction:column; justify-content:center; align-items:center; font-size:0.75rem; color:var(--muted); text-align:center;">
              <strong>Bord \${b.board}</strong><span>Gever: \${b.dealer}</span><span>Kwetsb: \${b.vulnerable}</span>
            </div>
            \${seatHtml('Oost', b.hands.E, an.hcp.E)}
            <div></div>\${seatHtml('Zuid', b.hands.S, an.hcp.S)}<div></div>
          </div>
          <div>
            <div style="margin-bottom:6px;">
              <span class="badge">Contract: \${b.contract || '?'} (\${b.declarer || '?'})</span>
              <span class="badge">Slagen: \${b.result || '?'}</span>
              <span class="badge">NZ: \${an.hcp.NS} HCP · OW: \${an.hcp.EW} HCP</span>
              \${isAdded ? '<span class="badge added">✓ In Benchmark</span>' : ''}
            </div>
            <div style="font-size:0.8rem; color:var(--muted); margin-bottom:6px;">
              Bron: <strong>\${b.file}</strong> (\${b.event}) · Fits NZ: \${an.fits.NS.join(', ') || 'geen'} · OW: \${an.fits.EW.join(', ') || 'geen'}
            </div>
            <div style="font-size:0.82rem; background:#f8faf9; padding:8px; border-radius:6px; border:1px solid var(--border);">
              <strong>PBN Biedverloop:</strong> \${b.auction.length ? b.auction.join(' – ') : '<em>Geen biedverloop in PBN</em>'}
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div><label>Categorie</label><input type="text" id="cat-\${idx}" value="\${defaultCat}" /></div>
            <div><label>Acceptabele contracten (komma-gescheiden)</label><input type="text" id="acc-\${idx}" value="\${b.contract}" /></div>
            <div><label>Verboden contracten (optioneel)</label><input type="text" id="forb-\${idx}" placeholder="bijv. 2S, 6S" /></div>
            <div><label>Toelichting</label><input type="text" id="note-\${idx}" placeholder="Korte uitleg voor benchmark..." /></div>
            <button class="primary" onclick="addToBenchmark(\${idx})">+ Toevoegen aan Benchmark JSON</button>
          </div>
        </div>\`;
      }).join('');
    }

    async function addToBenchmark(idx) {
      const b = currentResults[idx];
      const outFile = document.getElementById('out-file').value.trim();
      const categorie = document.getElementById('cat-' + idx).value.trim() || 'algemeen';
      const acc = document.getElementById('acc-' + idx).value.split(',').map(s => s.trim()).filter(Boolean);
      const forb = document.getElementById('forb-' + idx).value.split(',').map(s => s.trim()).filter(Boolean);
      const toelichting = document.getElementById('note-' + idx).value.trim();

      const res = await api('/api/benchmark/add', { outFile, board: b, categorie, acceptabeleContracten: acc, verbodenContracten: forb, toelichting });
      benchmarkItems = res.benchmark;
      document.getElementById('bench-count').textContent = benchmarkItems.length;
      renderResults();
      toast(\`Toegevoegd als \${res.addedId} in \${outFile}\`);
    }

    function renderBenchmark() {
      document.getElementById('bench-list').innerHTML = benchmarkItems.map((item, i) => \`
        <div style="border-bottom:1px solid var(--border); padding:10px 0; display:flex; justify-content:space-between; gap:12px; align-items:center;">
          <div>
            <strong>\${item.id}</strong> <span class="badge">\${item.categorie}</span>
            <span class="badge">Acceptabel: \${(item.verwachting?.acceptabeleContracten || []).join(', ')}</span>
            <div style="font-size:0.82rem; color:var(--muted); margin-top:4px;">\${item.bron} · <code>\${item.pbnDeal}</code></div>
            \${item.verwachting?.toelichting ? \`<div style="font-size:0.84rem;">\${item.verwachting.toelichting}</div>\` : ''}
          </div>
          <button class="danger" onclick="removeBenchmark(\${i})">Verwijder</button>
        </div>
      \`).join('') || '<p>Nog geen handen opgeslagen.</p>';
    }

    async function removeBenchmark(index) {
      const outFile = document.getElementById('out-file').value.trim();
      const res = await api('/api/benchmark/remove', { outFile, index });
      benchmarkItems = res.benchmark;
      document.getElementById('bench-count').textContent = benchmarkItems.length;
      renderBenchmark();
      toast('Item verwijderd uit benchmark.');
    }

    function downloadJson() {
      const blob = new Blob([JSON.stringify(benchmarkItems, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'bidding-benchmark-100.json';
      a.click();
    }

    async function init() {
      const cfg = await api('/api/init');
      document.getElementById('pbn-dir').value = cfg.defaultDir;
      document.getElementById('out-file').value = cfg.defaultOut;
      benchmarkItems = cfg.benchmark || [];
      document.getElementById('bench-count').textContent = benchmarkItems.length;
    }

    init();
  </script>
</body>
</html>`;

let cachedBoards = [];
let currentDir = ROOT;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HTML);
      return;
    }
    if (req.method === 'GET' && req.url === '/api/init') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ defaultDir: currentDir, defaultOut: DEFAULT_OUT, benchmark: loadBenchmark(DEFAULT_OUT) }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/scan') {
      const body = await readBody(req);
      currentDir = body.dir || ROOT;
      const outFile = body.outFile || DEFAULT_OUT;
      cachedBoards = walkPbnFiles(currentDir).flatMap(parsePbnFile);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ dir: currentDir, totalBoards: cachedBoards.length, benchmark: loadBenchmark(outFile) }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/search') {
      const body = await readBody(req);
      const matches = filterBoards(cachedBoards, body);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ totalMatches: matches.length, results: matches.slice(0, 60) }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/benchmark/add') {
      const body = await readBody(req);
      const outFile = body.outFile || DEFAULT_OUT;
      const items = loadBenchmark(outFile);
      const b = body.board;
      const newId = `BM-${String(items.length + 1).padStart(3, '0')}`;
      items.push({
        id: newId,
        categorie: body.categorie || 'algemeen',
        bron: `${b.file} - Bord ${b.board}`,
        pbnDeal: b.deal,
        gever: b.dealer,
        kwetsbaar: b.vulnerable,
        kenmerken: { hcp: b.analysis.hcp, fits: b.analysis.fits },
        referentiePbn: { contract: b.contract, leider: b.declarer, biedverloop: b.auction || [] },
        verwachting: {
          acceptabeleContracten: body.acceptabeleContracten || [],
          verbodenContracten: body.verbodenContracten || [],
          toelichting: body.toelichting || '',
        },
      });
      saveBenchmark(outFile, items);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, addedId: newId, benchmark: items }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/benchmark/remove') {
      const body = await readBody(req);
      const outFile = body.outFile || DEFAULT_OUT;
      const items = loadBenchmark(outFile);
      const idx = Number(body.index);
      if (idx >= 0 && idx < items.length) {
        items.splice(idx, 1);
        items.forEach((it, i) => { it.id = `BM-${String(i + 1).padStart(3, '0')}`; });
        saveBenchmark(outFile, items);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, benchmark: items }));
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`MyBridge PBN Benchmark Selector draait op ${url}`);
  const cmd = process.platform === 'win32' ? `start ${url}` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`;
  exec(cmd);
});
