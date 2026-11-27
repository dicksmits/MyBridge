#!/usr/bin/env node
// tools/maak-spellenboekje.mjs
// Gebruik:
//   node tools/maak-spellenboekje.mjs bestand.rrs [--taal nl|en|fr] [--pdf] [uitvoer.html]
//   node tools/maak-spellenboekje.mjs bestand.pbn [--pdf] [uitvoer.html]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log('Gebruik:');
  console.log('  node tools/maak-spellenboekje.mjs <bestand.rrs|bestand.pbn> [--taal nl|en|fr] [--pdf] [uitvoer.html]');
  process.exit(0);
}

let inputFile = null;
let explicitOut = null;
let langArg = null;
let makePdf = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--taal' || a === '--lang') {
    langArg = (args[++i] || '').toLowerCase();
  } else if (a.startsWith('--taal=')) {
    langArg = a.split('=')[1].toLowerCase();
  } else if (a === '--pdf') {
    makePdf = true;
  } else if (!inputFile) {
    inputFile = a;
  } else if (!explicitOut) {
    explicitOut = a;
  }
}

if (!inputFile || !fs.existsSync(inputFile)) {
  console.error(`Bestand niet gevonden: ${inputFile || '(geen bestand opgegeven)'}`);
  process.exit(1);
}

const ext = path.extname(inputFile).toLowerCase();
if (ext !== '.rrs' && ext !== '.pbn') {
  console.error('Ondersteunde formaten: .rrs en .pbn');
  process.exit(1);
}

if (ext === '.pbn' && langArg) {
  console.warn('Let op: --taal geldt alleen voor .rrs-bestanden en wordt bij .pbn genegeerd.');
}

const lang = ext === '.rrs' && ['nl', 'en', 'fr'].includes(langArg) ? langArg : 'nl';

const I18N = {
  nl: {
    seats: { N: 'Noord', E: 'Oost', S: 'Zuid', W: 'West' },
    compass: { N: 'N', E: 'O', S: 'Z', W: 'W' },
    biddingCols: ['Zuid', 'West', 'Noord', 'Oost'],
    vul: { None: '--', NS: 'NZ', EW: 'OW', All: 'All' },
    ranks: { A: 'A', K: 'H', Q: 'V', J: 'B', T: '10' },
    nt: 'SA',
    pass: 'p',
    dbl: 'X',
    rdbl: 'XX',
    lead: 'Uitk.',
    result: 'Result',
    par: 'Par NZ',
    dat: 'Dat NZ',
    bidding: 'Biedverloop',
    comment: 'Commentaar',
    freqTitle: 'Veldresultaten',
    freqCols: ['Fr.', 'Score NZ', '%', 'IMP'],
    pairs: 'paren',
    boards: 'spellen',
    printBtn: 'Afdrukken / Opslaan als PDF',
  },
  en: {
    seats: { N: 'North', E: 'East', S: 'South', W: 'West' },
    compass: { N: 'N', E: 'E', S: 'S', W: 'W' },
    biddingCols: ['South', 'West', 'North', 'East'],
    vul: { None: '--', NS: 'NS', EW: 'EW', All: 'All' },
    ranks: { A: 'A', K: 'K', Q: 'Q', J: 'J', T: '10' },
    nt: 'NT',
    pass: 'p',
    dbl: 'X',
    rdbl: 'XX',
    lead: 'Lead',
    result: 'Result',
    par: 'Par NS',
    dat: 'Dat NS',
    bidding: 'Bidding',
    comment: 'Commentary',
    freqTitle: 'Frequencies',
    freqCols: ['Fr.', 'Score NS', '%', 'IMP'],
    pairs: 'pairs',
    boards: 'boards',
    printBtn: 'Print / Save as PDF',
  },
  fr: {
    seats: { N: 'Nord', E: 'Est', S: 'Sud', W: 'Ouest' },
    compass: { N: 'N', E: 'E', S: 'S', O: 'O', W: 'O' },
    biddingCols: ['Sud', 'Ouest', 'Nord', 'Est'],
    vul: { None: '--', NS: 'NS', EW: 'EO', All: 'Tous' },
    ranks: { A: 'A', K: 'R', Q: 'D', J: 'V', T: '10' },
    nt: 'SA',
    pass: 'p',
    dbl: 'X',
    rdbl: 'XX',
    lead: 'Ent.',
    result: 'Résultat',
    par: 'Par NS',
    dat: 'Moy. NS',
    bidding: 'Enchères',
    comment: 'Commentaire',
    freqTitle: 'Fréquences',
    freqCols: ['Fr.', 'Score NS', '%', 'IMP'],
    pairs: 'paires',
    boards: 'donnes',
    printBtn: 'Imprimer / Enregistrer en PDF',
  },
};

const T = I18N[lang];

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatCards(cardsStr) {
  if (!cardsStr) return '—';
  return cardsStr
    .split('')
    .map((ch) => T.ranks[ch.toUpperCase()] || ch)
    .join('');
}

function parseDealString(dealStr) {
  const clean = (dealStr || '').trim();
  const colonIdx = clean.indexOf(':');
  const startSeat = colonIdx !== -1 ? clean.slice(0, colonIdx).trim().toUpperCase() : 'N';
  const handsPart = colonIdx !== -1 ? clean.slice(colonIdx + 1).trim() : clean;
  const parts = handsPart.split(/\s+/);
  const order = ['N', 'E', 'S', 'W'];
  const startIdx = Math.max(0, order.indexOf(startSeat));
  const result = { N: ['', '', '', ''], E: ['', '', '', ''], S: ['', '', '', ''], W: ['', '', '', ''] };

  for (let i = 0; i < 4 && i < parts.length; i++) {
    const seat = order[(startIdx + i) % 4];
    const suits = parts[i].split('.');
    result[seat] = [
      formatCards(suits[0] || ''),
      formatCards(suits[1] || ''),
      formatCards(suits[2] || ''),
      formatCards(suits[3] || ''),
    ];
  }
  return result;
}

function suitHtml(sym) {
  if (sym === '♠' || sym === 'S') return '<span class="suit s">♠</span>';
  if (sym === '♥' || sym === 'H') return '<span class="suit h">♥</span>';
  if (sym === '♦' || sym === 'D') return '<span class="suit d">♦</span>';
  if (sym === '♣' || sym === 'C') return '<span class="suit c">♣</span>';
  return escHtml(sym);
}

function formatContract(contract, declarer) {
  const c = (contract || '').trim().toUpperCase();
  if (!c) return '';
  if (c === 'PASS') return T.pass;
  const seatName = T.seats[declarer] || declarer || '';
  const m = c.match(/^([1-7])(NT|SA|[SHDC])(X{0,2})$/);
  if (!m) return `${seatName} ${escHtml(c)}`;
  const level = m[1];
  const strain = m[2] === 'NT' || m[2] === 'SA' ? T.nt : suitHtml(m[2]);
  const dbl = m[3] || '';
  return `${escHtml(seatName)} ${level}${strain}${dbl}`;
}

function formatLead(lead) {
  const l = (lead || '').trim().toUpperCase();
  if (!l) return '';
  const m = l.match(/^([SHDC])([2-9TJQKA])$/);
  if (!m) return escHtml(l);
  const rank = T.ranks[m[2]] || m[2];
  return `${suitHtml(m[1])}${rank}`;
}

function formatResult(contract, nrTricks) {
  const c = (contract || '').trim().toUpperCase();
  if (!c || c === 'PASS' || nrTricks === null || Number.isNaN(nrTricks)) return '';
  const level = parseInt(c[0], 10);
  if (Number.isNaN(level)) return '';
  const diff = nrTricks - (6 + level);
  if (diff === 0) return '=';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function formatBidCell(bid) {
  const b = (bid || '').trim().toUpperCase();
  if (!b) return '';
  if (b === 'P' || b === 'PASS') return T.pass;
  if (b === 'X' || b === 'DBL') return T.dbl;
  if (b === 'XX' || b === 'RDBL') return T.rdbl;
  const m = b.match(/^([1-7])(NT|SA|[SHDC])$/);
  if (!m) return escHtml(b);
  const strain = m[2] === 'NT' || m[2] === 'SA' ? T.nt : suitHtml(m[2]);
  return `${m[1]}${strain}`;
}

function formatCommentHtml(raw) {
  if (!raw) return '';
  let txt = raw
    .replace(/\^+/g, '\n')
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/(?<=[1-7AKQJT98765432])!/g, '♣')
    .replace(/[{}]/g, '')
    .trim();

  txt = escHtml(txt)
    .replace(/♠/g, '<span class="suit s">♠</span>')
    .replace(/♥/g, '<span class="suit h">♥</span>')
    .replace(/♦/g, '<span class="suit d">♦</span>')
    .replace(/♣/g, '<span class="suit c">♣</span>')
    .replace(/\n/g, '<br/>');
  return txt;
}

function parseRrs(content, filePath) {
  const lines = content.split(/\r?\n/);
  const tour = {};
  const rawBoards = [];
  let cur = null;
  let inTour = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^\[Tour\]/i.test(trimmed)) {
      inTour = true;
      cur = null;
      continue;
    }
    const bm = trimmed.match(/^\[Board\s+(\d+)\]/i);
    if (bm) {
      inTour = false;
      cur = { number: parseInt(bm[1], 10), data: {}, freqs: [] };
      rawBoards.push(cur);
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (inTour) tour[k] = v;
    else if (cur) {
      if (/^fr\d+$/i.test(k) && k.toLowerCase() !== 'fr0' && k.toLowerCase() !== 'fr99') {
        cur.freqs.push(v);
      } else {
        cur.data[k] = v;
      }
    }
  }

  const eventName = tour.Event || path.basename(filePath, path.extname(filePath));
  const eventDate = (tour.Date || '').replace(/-/g, '.');
  const nrPairs = tour.NrPairs || tour.Pairs || '';
  const headerParts = [eventName, eventDate, nrPairs ? `${nrPairs} ${T.pairs}` : '', `${rawBoards.length} ${T.boards}`].filter(Boolean);

  const boards = rawBoards.map((b) => {
    const d = b.data;
    const vulRaw = (d.vulnab || '').toLowerCase();
    const vul =
      vulRaw === 'all' || vulRaw === 'both' ? 'All' : vulRaw === 'ns' ? 'NS' : vulRaw === 'ew' ? 'EW' : 'None';

    const rawTokens = (d.Bidding || '').replace(/^\^+/, '').split('^').map((s) => s.trim()).filter(Boolean);
    const commentKey = `comment_${lang.toUpperCase()}`;
    const comment = d[commentKey] || d.comment || d.comment_NL || d.comment_FR || d.comment_EN || '';

    const freqs = b.freqs
      .map((row) => {
        const p = row.split('^').map((x) => x.trim());
        if (p.length < 5) return null;
        return {
          sc: p[0],
          scoreNS: p[1] || '0',
          scoreEW: p[2] || '0',
          pctNS: p[3] || '',
          dimpNS: p[5] ?? '',
          pimpNS: p[7] ?? '',
        };
      })
      .filter(Boolean);

    let datNS = d.DatNS ?? d.DatumNS ?? '';
    if (!datNS && d.fr99) {
      const p99 = d.fr99.split('^').map((x) => x.trim());
      if (p99.length >= 2 && /^-?\d+$/.test(p99[1])) datNS = p99[1];
    }

    return {
      number: b.number,
      dealer: (d.Dealer || 'N').toUpperCase(),
      vul,
      deal: d.deal || '',
      declarer: (d.Declarer || '').toUpperCase(),
      contract: (d.Contract || '').toUpperCase(),
      nrTricks: d.NrTricks !== undefined && d.NrTricks !== '' ? parseInt(d.NrTricks, 10) : null,
      lead: (d.Lead || '').toUpperCase(),
      parNS: d.ParScNS ?? '',
      datNS,
      bids: rawTokens,
      comment,
      freqs,
    };
  });

  return { headerLine: headerParts.join(', '), boards };
}

function parsePbn(content, filePath) {
  const lines = content.split(/\r?\n/);
  const boards = [];
  let cur = null;
  let mode = null;
  let commentBuf = [];

  function ensureBoard() {
    if (!cur) {
      cur = {
        number: boards.length + 1,
        dealer: 'N',
        vul: 'None',
        deal: '',
        declarer: '',
        contract: '',
        nrTricks: null,
        lead: '',
        parNS: '',
        datNS: '',
        bids: [],
        comment: '',
        freqs: [],
        event: '',
        date: '',
      };
      boards.push(cur);
    }
    return cur;
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('%')) {
      if (line === '' && mode !== 'Comment') mode = null;
      continue;
    }

    if (mode === 'Comment') {
      const endIdx = line.indexOf('}');
      if (endIdx !== -1) {
        commentBuf.push(line.slice(0, endIdx));
        ensureBoard().comment = commentBuf.join('\n').trim();
        commentBuf = [];
        mode = null;
      } else {
        commentBuf.push(line);
      }
      continue;
    }

    if (line.startsWith('{')) {
      const endIdx = line.indexOf('}');
      if (endIdx !== -1) {
        ensureBoard().comment = line.slice(1, endIdx).trim();
      } else {
        mode = 'Comment';
        commentBuf = [line.slice(1)];
      }
      continue;
    }

    const tagM = line.match(/^\[([A-Za-z0-9_]+)\s+"(.*)"\]$/);
    if (tagM) {
      const [, tag, val] = tagM;
      if (tag === 'Event' && cur && cur.deal) {
        cur = null;
      }
      const b = ensureBoard();
      mode = null;
      if (tag === 'Event') b.event = val;
      else if (tag === 'Date') b.date = val;
      else if (tag === 'Board') b.number = parseInt(val, 10) || b.number;
      else if (tag === 'Dealer') b.dealer = val.toUpperCase();
      else if (tag === 'Vulnerable') {
        const v = val.toLowerCase();
        b.vul = v === 'all' || v === 'both' ? 'All' : v === 'ns' ? 'NS' : v === 'ew' ? 'EW' : 'None';
      } else if (tag === 'Deal') b.deal = val;
      else if (tag === 'Declarer') b.declarer = val.toUpperCase();
      else if (tag === 'Contract') b.contract = val.toUpperCase();
      else if (tag === 'Result') b.nrTricks = parseInt(val, 10);
      else if (tag === 'Score') {
        const sm = val.match(/NS\s*(-?\d+)/i);
        if (sm) b.parNS = sm[1];
      } else if (tag === 'Auction') mode = 'Auction';
      else if (tag === 'Play') mode = 'Play';
      else if (tag === 'ScoreTable') mode = 'ScoreTable';
      continue;
    }

    if (mode === 'Auction' && cur) {
      const tokens = line.split(/\s+/).filter((t) => t && !t.startsWith('=') && t !== '*');
      cur.bids.push(...tokens);
    } else if (mode === 'Play' && cur && !cur.lead) {
      const firstCard = line.split(/\s+/)[0];
      if (/^[SHDC][2-9TJQKA]$/i.test(firstCard)) cur.lead = firstCard.toUpperCase();
    } else if (mode === 'ScoreTable' && cur) {
      const cols = line.split(/\s+/);
      if (cols.length >= 4 && /^\d+$/.test(cols[0])) {
        const sc = cols[0];
        const signed = parseInt(cols[1], 10) || 0;
        cur.freqs.push({
          sc,
          scoreNS: signed >= 0 ? String(signed) : '0',
          scoreEW: signed < 0 ? String(Math.abs(signed)) : '0',
          pctNS: cols[2] || '',
          dimpNS: cols[4] ?? '',
          pimpNS: '',
        });
      }
    }
  }

  const first = boards[0] || {};
  const eventName = first.event || path.basename(filePath, path.extname(filePath));
  const headerLine = [eventName, first.date, `${boards.length} ${T.boards}`].filter(Boolean).join(', ');
  return { headerLine, boards };
}

function renderBiddingTable(dealer, bids) {
  const colOrder = ['S', 'W', 'N', 'E'];
  const startOffset = Math.max(0, colOrder.indexOf(dealer));
  const cells = Array(startOffset).fill('');
  for (const b of bids) cells.push(formatBidCell(b));
  while (cells.length % 4 !== 0) cells.push('');

  const rowsHtml = [];
  for (let i = 0; i < cells.length; i += 4) {
    rowsHtml.push(
      `<tr><td>${cells[i]}</td><td>${cells[i + 1]}</td><td>${cells[i + 2]}</td><td>${cells[i + 3]}</td></tr>`
    );
  }

  return `
    <table class="bid-table">
      <thead>
        <tr>${T.biddingCols.map((c) => `<th>${c}</th>`).join('')}</tr>
      </thead>
      <tbody>${rowsHtml.join('')}</tbody>
    </table>
  `;
}

function calcDealHcp(dealStr) {
  const hcp = { N: 0, E: 0, S: 0, W: 0 };
  const clean = (dealStr || "").trim();
  if (!clean) return hcp;
  const colonIdx = clean.indexOf(":");
  const startSeat = colonIdx !== -1 ? clean.slice(0, colonIdx).trim().toUpperCase() : "N";
  const handsPart = colonIdx !== -1 ? clean.slice(colonIdx + 1).trim() : clean;
  const parts = handsPart.split(/\s+/);
  const order = ["N", "E", "S", "W"];
  const startIdx = Math.max(0, order.indexOf(startSeat));
  const pts = { A: 4, K: 3, Q: 2, J: 1 };

  for (let i = 0; i < 4 && i < parts.length; i++) {
    const seat = order[(startIdx + i) % 4];
    let sum = 0;
    for (const ch of parts[i].toUpperCase()) {
      if (pts[ch]) sum += pts[ch];
    }
    hcp[seat] = sum;
  }
  return hcp;
}

function renderHcpCompass(hcp) {
  return `
    <div class="hcp-compass" title="HCP">
      <div class="hc-top">${hcp.N}</div>
      <div class="hc-mid">
        <span>${hcp.W}</span>
        <span>${hcp.E}</span>
      </div>
      <div class="hc-bot">${hcp.S}</div>
    </div>
  `;
}

function renderCompass(dealer, vul) {
  const nsVul = vul === 'NS' || vul === 'All' ? 'vul' : 'nvul';
  const ewVul = vul === 'EW' || vul === 'All' ? 'vul' : 'nvul';
  const d = dealer;
  return `
    <div class="compass">
      <div class="c-top ${nsVul} ${d === 'N' ? 'dealer' : ''}">${T.compass.N}</div>
      <div class="c-mid">
        <span class="c-left ${ewVul} ${d === 'W' ? 'dealer' : ''}">${T.compass.W}</span>
        <span class="c-center"></span>
        <span class="c-right ${ewVul} ${d === 'E' ? 'dealer' : ''}">${T.compass.E}</span>
      </div>
      <div class="c-bot ${nsVul} ${d === 'S' ? 'dealer' : ''}">${T.compass.S}</div>
    </div>
  `;
}

function renderHandBlock(suits, extraClass = '') {
  return `
    <div class="hand ${extraClass}">
      <div><span class="suit s">♠</span> ${escHtml(suits[0])}</div>
      <div><span class="suit h">♥</span> ${escHtml(suits[1])}</div>
      <div><span class="suit d">♦</span> ${escHtml(suits[2])}</div>
      <div><span class="suit c">♣</span> ${escHtml(suits[3])}</div>
    </div>
  `;
}

function formatSignedScore(f) {
  const ns = parseInt(f.scoreNS, 10) || 0;
  const ew = parseInt(f.scoreEW, 10) || 0;
  if (ns > 0) return `+${ns}`;
  if (ew > 0) return `-${ew}`;
  return "0";
}

function renderFreqRows(rows) {
  return rows
    .map(
      (f) => `
      <tr>
        <td>${escHtml(f.sc)}</td>
        <td>${escHtml(formatSignedScore(f))}</td>
        <td>${escHtml(String(f.pctNS).replace(".", ","))}</td>
        <td>${escHtml(f.dimpNS)}</td>
      </tr>`
    )
    .join("");
}

function renderFreqSection(freqs) {
  if (!freqs || freqs.length === 0) return "";
  const thead = `<thead><tr>${T.freqCols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`;

  if (freqs.length > 16) {
    const mid = Math.ceil(freqs.length / 2);
    return `
      <div class="sec-title">${T.freqTitle}</div>
      <div class="freq-split">
        <table class="freq-table">
          ${thead}
          <tbody>${renderFreqRows(freqs.slice(0, mid))}</tbody>
        </table>
        <table class="freq-table">
          ${thead}
          <tbody>${renderFreqRows(freqs.slice(mid))}</tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="sec-title">${T.freqTitle}</div>
    <table class="freq-table">
      ${thead}
      <tbody>${renderFreqRows(freqs)}</tbody>
    </table>
  `;
}

function renderBoardCard(board) {
  const hands = parseDealString(board.deal);
  const hcp = calcDealHcp(board.deal);
  const dealerLabel = T.compass[board.dealer] || board.dealer;
  const vulLabel = T.vul[board.vul] || "--";
  const contractHtml = formatContract(board.contract, board.declarer);
  const leadHtml = formatLead(board.lead);
  const resStr = formatResult(board.contract, board.nrTricks);

  return `
    <section class="board-box">
      <div class="top-grid">
        <div class="board-badge">
          <span class="b-num">${board.number}</span>
          <span class="b-vul">${dealerLabel}/${vulLabel}</span>
        </div>
        <div class="diagram-grid">
          <div class="cell-empty"></div>
          <div class="cell-n">${renderHandBlock(hands.N)}</div>
          <div class="cell-empty"></div>

          <div class="cell-w">${renderHandBlock(hands.W)}</div>
          <div class="cell-c">${renderCompass(board.dealer, board.vul)}</div>
          <div class="cell-e">${renderHandBlock(hands.E)}</div>

          <div class="cell-hcp">${renderHcpCompass(hcp)}</div>
          <div class="cell-s">${renderHandBlock(hands.S)}</div>
          <div class="cell-empty"></div>
        </div>
        <div class="meta-box">
          ${contractHtml ? `<div class="m-contract">${contractHtml}</div>` : ""}
          ${leadHtml ? `<div>${T.lead} ${leadHtml}</div>` : ""}
          ${resStr ? `<div class="m-res">${T.result}: ${escHtml(resStr)}</div>` : ""}
          ${board.parNS !== "" ? `<div>${T.par}: ${escHtml(board.parNS)}</div>` : ""}
          ${board.datNS !== "" ? `<div>${T.dat}: ${escHtml(board.datNS)}</div>` : ""}
        </div>
      </div>

      <div class="bottom-grid">
        <div class="col-left">
          <div class="bidding-section">
            <div class="sec-title">${T.bidding}</div>
            ${renderBiddingTable(board.dealer, board.bids)}
          </div>
          ${
            board.comment
              ? `<div class="comment-section">
                   <div class="sec-title">${T.comment}</div>
                   <div class="comment-text">${formatCommentHtml(board.comment)}</div>
                 </div>`
              : ""
          }
        </div>
        <div class="col-freq">
          ${renderFreqSection(board.freqs)}
        </div>
      </div>
    </section>
  `;
}

function buildHtml(parsed) {
  const totalPages = Math.ceil(parsed.boards.length / 2);
  const pages = [];
  for (let i = 0; i < parsed.boards.length; i += 2) {
    const pageNum = Math.floor(i / 2) + 1;
    const b1 = renderBoardCard(parsed.boards[i]);
    const b2 = parsed.boards[i + 1] ? renderBoardCard(parsed.boards[i + 1]) : "";
    pages.push(`
      <div class="page">
        <header class="page-header">
          <span>${escHtml(parsed.headerLine)}</span>
          <span>${pageNum} / ${totalPages}</span>
        </header>
        <div class="boards-stack">
          ${b1}
          ${b2}
        </div>
      </div>
    `);
  }

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(parsed.headerLine)}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9pt;
      color: #111;
      margin: 0;
      padding: 0;
      background: #e5e7eb;
    }
    .toolbar {
      position: sticky;
      top: 0;
      background: #1f2937;
      color: #fff;
      padding: 10px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      z-index: 10;
    }
    .toolbar button {
      background: #10b981;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 5px;
      font-weight: bold;
      cursor: pointer;
    }
    .page {
      width: 210mm;
      height: 297mm;
      margin: 10px auto;
      background: #fff;
      padding: 6mm 7mm;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      display: flex;
      flex-direction: column;
      page-break-after: always;
    }
    .page:last-child { page-break-after: auto; }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.5pt;
      color: #4b5563;
      padding-bottom: 1.5mm;
      margin-bottom: 1.5mm;
      border-bottom: 1px solid #9ca3af;
      flex-shrink: 0;
    }
    .boards-stack {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 0;
    }
    .board-box {
      height: 138.5mm;
      border-top: 1.5px solid #6b7280;
      padding-top: 2.5mm;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .board-box:first-child {
      border-top: none;
      padding-top: 1mm;
    }
    .top-grid {
      display: grid;
      grid-template-columns: 22mm 1fr 34mm;
      align-items: start;
      gap: 2mm;
      padding-bottom: 2.5mm;
      border-bottom: 1px solid #cbd5e1;
      margin-bottom: 2.5mm;
      flex-shrink: 0;
    }
    .board-badge {
      font-size: 11pt;
      font-weight: bold;
    }
    .b-num { font-size: 13pt; margin-right: 4px; }
    .diagram-grid {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      justify-items: center;
      column-gap: 1.8mm;
      row-gap: 0.4mm;
      font-size: 8.6pt;
      line-height: 1.22;
      margin: 0 auto;
    }
    .cell-w { justify-self: end; }
    .cell-e { justify-self: start; }
    .cell-n, .cell-s, .cell-c { justify-self: center; }
    .hand {
      min-width: 0;
      text-align: left;
    }
    .hand div { white-space: nowrap; font-weight: 600; }
    .suit { font-weight: bold; display: inline-block; width: 3.2mm; text-align: center; }
    .suit.s { color: #111; }
    .suit.h { color: #dc2626; }
    .suit.d { color: #ea580c; }
    .suit.c { color: #15803d; }
    .compass {
      width: 15mm;
      height: 15mm;
      border: 1.2px solid #4b5563;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      font-size: 7.5pt;
      font-weight: bold;
      padding: 1px;
    }
    .c-mid { width: 100%; display: flex; justify-content: space-between; padding: 0 2px; }
    .vul { color: #dc2626; }
    .nvul { color: #15803d; }
    .dealer { text-decoration: underline; }
    .cell-hcp { justify-self: end; align-self: end; padding-right: 1.5mm; }
    .hcp-compass {
      width: 11.5mm;
      height: 11.5mm;
      border: 1px solid #cbd5e1;
      border-radius: 2px;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      font-size: 6.5pt;
      font-weight: 600;
      color: #475569;
      line-height: 1;
      padding: 1px;
    }
    .hc-mid { width: 100%; display: flex; justify-content: space-between; padding: 0 1.5px; }
    .meta-box {
      font-size: 8.5pt;
      line-height: 1.35;
      text-align: right;
    }
    .m-contract { font-weight: bold; font-size: 9.5pt; }
    .m-res { margin-top: 2px; }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 84mm;
      gap: 0;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    .col-left {
      padding-right: 3.5mm;
      border-right: 1px solid #cbd5e1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    .col-freq {
      padding-left: 3.5mm;
      padding-right: 0.5mm;
      min-height: 0;
      overflow: hidden;
    }
    .sec-title {
      font-weight: bold;
      font-size: 8.2pt;
      color: #1f2937;
      margin-bottom: 1.5mm;
      padding-bottom: 1px;
      border-bottom: 1px solid #94a3b8;
    }
    .bidding-section {
      margin-bottom: 2.5mm;
      flex-shrink: 0;
    }
    .bid-table {
      width: 58mm;
      border-collapse: collapse;
      font-size: 8.2pt;
      border: 1px solid #cbd5e1;
    }
    .bid-table th {
      background: #f1f5f9;
      font-weight: bold;
      text-align: center;
      padding: 1.5px 3px;
      border-bottom: 1px solid #94a3b8;
      border-right: 1px solid #e2e8f0;
    }
    .bid-table td {
      text-align: center;
      padding: 1px 3px;
      border-right: 1px solid #f1f5f9;
      border-bottom: 1px solid #f1f5f9;
    }
    .comment-section {
      border-top: 1px solid #cbd5e1;
      padding-top: 1.8mm;
      flex-shrink: 0;
    }
    .freq-split {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2.5mm;
      align-items: start;
    }
    .comment-text {
      font-size: 7.8pt;
      line-height: 1.26;
      text-align: justify;
    }
    .freq-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 6.9pt;
      border: 1px solid #94a3b8;
    }
    .freq-table th {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-bottom: 1px solid #94a3b8;
      padding: 1.4px 3px;
      text-align: right;
    }
    .freq-table td {
      padding: 0.8px 3px;
      text-align: right;
      border: 1px solid #e2e8f0;
    }
    .freq-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    .freq-split {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2mm;
      align-items: start;
    }
    .freq-table.compact {
      font-size: 6.3pt;
    }
    .freq-table.compact th,
    .freq-table.compact td {
      padding: 0.8px 1.2px;
      white-space: nowrap;
    }
    @media print {
      body { background: #fff; }
      .toolbar { display: none; }
      .page {
        margin: 0;
        box-shadow: none;
        width: 100%;
        height: 283mm;
        padding: 0;
      }
      .board-box {
        height: 136mm;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>MyBridge Spellenboekje</strong> — ${escHtml(parsed.headerLine)}</span>
    <button onclick="window.print()">🖨️ ${escHtml(T.printBtn)}</button>
  </div>
  ${pages.join("\n")}
</body>
</html>`;
}

const raw = fs.readFileSync(inputFile, 'utf8');
const parsed = ext === '.rrs' ? parseRrs(raw, inputFile) : parsePbn(raw, inputFile);
const html = buildHtml(parsed);

const suffix = ext === '.rrs' ? `-${lang.toUpperCase()}` : '';
const baseName = path.basename(inputFile, ext);
const outHtml = explicitOut || path.join(path.dirname(inputFile), `${baseName}${suffix}.html`);

fs.writeFileSync(outHtml, html, 'utf8');
console.log(`Spellenboekje aangemaakt: ${outHtml} (${parsed.boards.length} spellen)`);

if (makePdf) {
  const outPdf = outHtml.replace(/\.html?$/i, '.pdf');
  const browsers = ['google-chrome', 'chromium', 'chromium-browser'];
  let converted = false;
  for (const bin of browsers) {
    try {
      execFileSync(bin, ['--headless', '--disable-gpu', `--print-to-pdf=${outPdf}`, path.resolve(outHtml)], {
        stdio: 'ignore',
      });
      console.log(`PDF aangemaakt: ${outPdf}`);
      converted = true;
      break;
    } catch {
      // probeer volgende browser
    }
  }
  if (!converted) {
    console.warn('Geen Chrome/Chromium gevonden voor --pdf. Open de HTML in je browser en kies Afdrukken -> Opslaan als PDF.');
  }
}
