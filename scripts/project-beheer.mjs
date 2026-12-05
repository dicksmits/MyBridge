import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const ROOT = process.cwd();
const BUGS_PATH = path.join(ROOT, 'docs', 'backlog', 'BUGS.md');
const BUGS_ARCHIVE_PATH = path.join(ROOT, 'docs', 'archive', 'BUGS_ARCHIVE.md');
const TODO_UI_PATH = path.join(ROOT, 'docs', 'backlog', 'TODO_UI.md');
const TODO_CONV_PATH = path.join(ROOT, 'docs', 'backlog', 'TODO_CONVENTIES.md');
const POST_ALPHA_PATH = path.join(ROOT, 'docs', 'backlog', 'post-alpha.md');
const POST_ALPHA_DIR = path.join(ROOT, 'docs', 'backlog', 'post-alpha');
const PORT = 4321;

function vandaag() {
  return new Date().toISOString().slice(0, 10);
}

function escapeCell(str) {
  return String(str ?? '')
    .trim()
    .replace(/\r?\n/g, '<br/>')
    .replace(/\|/g, '\\|');
}

function unescapeCell(str) {
  return String(str ?? '')
    .trim()
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\\|/g, '|');
}

function splitMarkdownRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return null;
  const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaped) {
      current += '\\' + ch;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isSeparatorRow(cells) {
  return cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s+/g, '')));
}

// --- BUGS.md PARSER & WRITER ---

function parseBugs() {
  if (!fs.existsSync(BUGS_PATH)) return [];
  const content = fs.readFileSync(BUGS_PATH, 'utf8');
  const lines = content.split(/\r?\n/);
  const bugs = [];
  let inTable = false;

  for (const line of lines) {
    const cells = splitMarkdownRow(line);
    if (!cells || cells.length < 4) {
      if (inTable && line.trim() === '') inTable = false;
      continue;
    }
    if (!inTable) {
      inTable = true;
      continue;
    }
    if (isSeparatorRow(cells)) continue;

    const datum = unescapeCell(cells[0]);
    const beschrijving = unescapeCell(cells[1]);
    const richting = unescapeCell(cells[2]);
    const ernst = Math.min(5, Math.max(1, parseInt(cells[3], 10) || 3));
    const isOpgelost = /\*\*Status:\*\*\s*opgelost|\(opgelost\b/i.test(
      `${beschrijving}\n${richting}`
    );

    bugs.push({
      id: bugs.length,
      datum,
      beschrijving,
      richting,
      ernst,
      opgelost: isOpgelost,
    });
  }
  return bugs;
}

function saveBugs(bugs) {
  const header = [
    '# BUGS',
    '',
    '| Datum      | beschrijvng                                                 | wat ik zag/oplossingsrichting       | ernst 1-5 |',
    '| ---------- | ----------------------------------------------------------- | ----------------------------------- | --------- |',
  ];
  const rows = bugs.map(
    (b) =>
      `| ${escapeCell(b.datum)} | ${escapeCell(b.beschrijving)} | ${escapeCell(b.richting)} | ${b.ernst} |`
  );
  const output = [...header, ...rows, ''].join('\n');
  if (!output.includes('# BUGS')) throw new Error('Ongeldige BUGS output');
  fs.mkdirSync(path.dirname(BUGS_PATH), { recursive: true });
  fs.writeFileSync(BUGS_PATH, output, 'utf8');
}

function archiveerOpgelosteBugs() {
  const bugs = parseBugs();
  const opgelost = bugs.filter((b) => b.opgelost);
  const open = bugs.filter((b) => !b.opgelost);
  if (opgelost.length === 0) return 0;

  fs.mkdirSync(path.dirname(BUGS_ARCHIVE_PATH), { recursive: true });
  const bestaand = fs.existsSync(BUGS_ARCHIVE_PATH)
    ? fs.readFileSync(BUGS_ARCHIVE_PATH, 'utf8').trimEnd()
    : '## BUGS opgelost/historie';

  const archiefBlok = [
    '',
    '',
    `### [${vandaag()}] Gearchiveerd vanuit BUGS.md`,
    '',
    '| Datum | Beschrijving | Oplossingsrichting / Toelichting | Ernst |',
    '| ----- | ------------ | -------------------------------- | :---: |',
    ...opgelost.map(
      (b) =>
        `| ${escapeCell(b.datum)} | ${escapeCell(b.beschrijving)} | ${escapeCell(b.richting)} | ${b.ernst} |`
    ),
    '',
  ].join('\n');

  fs.writeFileSync(BUGS_ARCHIVE_PATH, bestaand + archiefBlok, 'utf8');
  saveBugs(open);
  return opgelost.length;
}

// --- TODO_UI.md PARSER & WRITER ---

function parseTodoUi() {
  if (!fs.existsSync(TODO_UI_PATH)) return { open: [], klaar: [] };
  const content = fs.readFileSync(TODO_UI_PATH, 'utf8');
  const lines = content.split(/\r?\n/);
  const open = [];
  const klaar = [];
  let sectie = null;
  let sawHeader = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+Open/i.test(trimmed)) {
      sectie = 'open';
      sawHeader = false;
      continue;
    }
    if (/^##\s+Klaar/i.test(trimmed)) {
      sectie = 'klaar';
      sawHeader = false;
      continue;
    }
    const cells = splitMarkdownRow(line);
    if (!sectie || !cells) continue;
    if (!sawHeader) {
      sawHeader = true;
      continue;
    }
    if (isSeparatorRow(cells)) continue;

    if (sectie === 'open' && cells.length >= 3) {
      open.push({
        id: open.length,
        datum: unescapeCell(cells[0]),
        wens: unescapeCell(cells[1]),
        prio: Math.min(5, Math.max(1, parseInt(cells[2], 10) || 3)),
      });
    } else if (sectie === 'klaar' && cells.length >= 2) {
      klaar.push({
        id: klaar.length,
        datum: unescapeCell(cells[0]),
        wens: unescapeCell(cells[1]),
      });
    }
  }
  return { open, klaar };
}

function saveTodoUi({ open, klaar }) {
  const gesorteerdOpen = [...open].sort((a, b) => {
    if (a.prio !== b.prio) return a.prio - b.prio;
    return a.datum.localeCompare(b.datum);
  });

  const lines = [
    '# Grotere visuele veranderingen: wensenlijst',
    '',
    'Prio 1 = hoog, prio 5 = laag. Open items staan gesorteerd op prioriteit en daarbinnen op datum. Afgeronde items staan onderaan.',
    '',
    '## Open',
    '',
    '| Datum      | Wens | Prio |',
    '| ---------- | ---- | :--: |',
    ...gesorteerdOpen.map(
      (item) => `| ${escapeCell(item.datum)} | ${escapeCell(item.wens)} | ${item.prio} |`
    ),
    '',
    '## Klaar ✅',
    '',
    '| Datum      | Wens |',
    '| ---------- | ---- |',
    ...klaar.map((item) => `| ${escapeCell(item.datum)} | ${escapeCell(item.wens)} |`),
    '',
  ];

  fs.mkdirSync(path.dirname(TODO_UI_PATH), { recursive: true });
  fs.writeFileSync(TODO_UI_PATH, lines.join('\n'), 'utf8');
}

// --- TODO_CONVENTIES.md PARSER & WRITER ---

function parseTodoConventies() {
  if (!fs.existsSync(TODO_CONV_PATH)) return { open: [], klaar: [] };
  const content = fs.readFileSync(TODO_CONV_PATH, 'utf8');
  const lines = content.split(/\r?\n/);
  const open = [];
  const klaar = [];
  let sectie = null;
  let sawHeader = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+Open/i.test(trimmed)) {
      sectie = 'open';
      sawHeader = false;
      continue;
    }
    if (/^##\s+Klaar/i.test(trimmed)) {
      sectie = 'klaar';
      sawHeader = false;
      continue;
    }
    const cells = splitMarkdownRow(line);
    if (!sectie || !cells) continue;
    if (!sawHeader) {
      sawHeader = true;
      continue;
    }
    if (isSeparatorRow(cells)) continue;

    if (sectie === 'open' && cells.length >= 5) {
      open.push({
        id: open.length,
        datum: unescapeCell(cells[0]),
        conventie: unescapeCell(cells[1]),
        categorie: unescapeCell(cells[2]),
        specificatie: unescapeCell(cells[3]),
        prio: Math.min(5, Math.max(1, parseInt(cells[4], 10) || 3)),
      });
    } else if (sectie === 'klaar' && cells.length >= 4) {
      klaar.push({
        id: klaar.length,
        datum: unescapeCell(cells[0]),
        conventie: unescapeCell(cells[1]),
        categorie: unescapeCell(cells[2]),
        specificatie: unescapeCell(cells[3]),
      });
    }
  }
  return { open, klaar };
}

function saveTodoConventies({ open, klaar }) {
  const gesorteerdOpen = [...open].sort((a, b) => {
    if (a.prio !== b.prio) return a.prio - b.prio;
    return a.datum.localeCompare(b.datum);
  });

  const lines = [
    '# Backlog: Biedsysteem & Conventies (`TODO_CONVENTIES.md`)',
    '',
    'Prio 1 = hoog, prio 5 = laag. Open conventies staan gesorteerd op prioriteit en daarbinnen op datum. Elke nieuw toegevoegde conventie wordt opgeleverd met bied-engine logica, systeemkaart-toggle, volledige meertaligheid (`NL` / `EN` / `FR` — Grondregel B16) en unit-tests.',
    '',
    '## Open',
    '',
    '| Datum      | Conventie | Categorie | Specificatie & Bridge-regels | Prio |',
    '| ---------- | --------- | --------- | ---------------------------- | :--: |',
    ...gesorteerdOpen.map(
      (item) =>
        `| ${escapeCell(item.datum)} | ${escapeCell(item.conventie)} | ${escapeCell(item.categorie)} | ${escapeCell(item.specificatie)} | ${item.prio} |`
    ),
    '',
    '## Klaar ✅',
    '',
    '| Datum      | Conventie | Categorie | Specificatie & Bridge-regels |',
    '| ---------- | --------- | --------- | ---------------------------- |',
    ...klaar.map(
      (item) =>
        `| ${escapeCell(item.datum)} | ${escapeCell(item.conventie)} | ${escapeCell(item.categorie)} | ${escapeCell(item.specificatie)} |`
    ),
    '',
  ];

  fs.mkdirSync(path.dirname(TODO_CONV_PATH), { recursive: true });
  fs.writeFileSync(TODO_CONV_PATH, lines.join('\n'), 'utf8');
}

// --- post-alpha.md + docs/backlog/post-alpha/*.md PARSER & WRITER ---

function slugifyTitel(titel) {
  return (
    String(titel ?? 'item')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'item'
  );
}

function uniekDetailBestand(titel, gebruikteBestanden = new Set()) {
  const basis = slugifyTitel(titel);
  let kandidaat = `${basis}.md`;
  let teller = 2;
  while (gebruikteBestanden.has(kandidaat)) {
    kandidaat = `${basis}-${teller}.md`;
    teller++;
  }
  gebruikteBestanden.add(kandidaat);
  return kandidaat;
}

function parsePostAlpha() {
  if (!fs.existsSync(POST_ALPHA_PATH)) return [];
  const content = fs.readFileSync(POST_ALPHA_PATH, 'utf8');
  const lines = content.split(/\r?\n/);
  const rawItems = [];
  let current = null;

  for (const line of lines) {
    const m = line.match(/^\s*##\s+(?:(\d+)\.\s*)?(.+)$/);
    if (m) {
      if (current) rawItems.push(current);
      current = {
        id: rawItems.length,
        titel: m[2].trim(),
        rawBody: '',
      };
    } else if (current) {
      current.rawBody += (current.rawBody ? '\n' : '') + line;
    }
  }
  if (current) rawItems.push(current);

  return rawItems.map((item) => {
    const cleaned = item.rawBody.replace(/(?:\r?\n---\s*)+$/g, '').trim();
    const pointerMatch = cleaned.match(
      /^(?:📄\s*)?\*\*Uitwerking\s*\/\s*Prompt:\*\*\s*\[[^\]]+\]\(post-alpha\/([^)]+\.md)\)\s*$/m
    );

    let detailBestand = pointerMatch ? pointerMatch[1].trim() : '';
    let samenvatting = cleaned;
    let detailInhoud = '';

    if (pointerMatch) {
      samenvatting = cleaned.replace(pointerMatch[0], '').trim();
      const detailPad = path.join(POST_ALPHA_DIR, detailBestand);
      if (fs.existsSync(detailPad)) {
        detailInhoud = fs.readFileSync(detailPad, 'utf8').trim();
      }
    } else if (cleaned.split(/\r?\n/).length > 6 || /^###\s+/m.test(cleaned)) {
      const regels = cleaned.split(/\r?\n/).filter((r) => r.trim() !== '');
      samenvatting = regels.slice(0, 3).join('\n');
      detailInhoud = cleaned;
    }

    return {
      id: item.id,
      titel: item.titel,
      samenvatting,
      detailBestand,
      detailInhoud,
    };
  });
}

function savePostAlpha(items) {
  fs.mkdirSync(path.dirname(POST_ALPHA_PATH), { recursive: true });
  fs.mkdirSync(POST_ALPHA_DIR, { recursive: true });

  const gebruikteBestanden = new Set();
  const actievePadSet = new Set();

  const header = [
    '# Post-Alpha Backlog & Uitbreidingen',
    '',
    'Overzicht van geparkeerde functies voor **na de alpha-release**. Elk item bevat een korte samenvatting en verwijst voor de volledige specificatie en AI Studio-prompt naar een eigen bestand in `docs/backlog/post-alpha/`.',
  ];

  const blocks = items.map((item, idx) => {
    const schoneTitel = item.titel.replace(/^\d+\.\s*/, '').trim();
    const schoneSamenvatting = String(item.samenvatting ?? '')
      .replace(/(?:\r?\n---\s*)+$/g, '')
      .trim();
    const schoneDetail = String(item.detailInhoud ?? '').trim();

    let bestandsNaam = item.detailBestand;
    if (schoneDetail) {
      if (!bestandsNaam || gebruikteBestanden.has(bestandsNaam)) {
        bestandsNaam = uniekDetailBestand(schoneTitel, gebruikteBestanden);
      } else {
        gebruikteBestanden.add(bestandsNaam);
      }
      const detailPad = path.join(POST_ALPHA_DIR, bestandsNaam);
      actievePadSet.add(detailPad);
      fs.writeFileSync(detailPad, schoneDetail + '\n', 'utf8');
    } else {
      bestandsNaam = '';
    }

    const bodyParts = [schoneSamenvatting];
    if (bestandsNaam) {
      bodyParts.push('');
      bodyParts.push(
        `📄 **Uitwerking / Prompt:** [post-alpha/${bestandsNaam}](post-alpha/${bestandsNaam})`
      );
    }

    return ['', '---', '', `## ${idx + 1}. ${schoneTitel}`, '', ...bodyParts].join('\n');
  });

  for (const file of fs.readdirSync(POST_ALPHA_DIR)) {
    if (file.endsWith('.md')) {
      const full = path.join(POST_ALPHA_DIR, file);
      if (!actievePadSet.has(full)) {
        fs.unlinkSync(full);
      }
    }
  }

  const output = [...header, ...blocks, ''].join('\n');
  fs.writeFileSync(POST_ALPHA_PATH, output, 'utf8');
}

// --- HTTP SERVER & WEB UI ---

const HTML = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MyBridge Backlog Beheer</title>
  <style>
    :root {
      --bg: #f4f6f5;
      --card: #ffffff;
      --text: #1c2421;
      --muted: #5c6b65;
      --accent: #1b6b46;
      --accent-hover: #145235;
      --border: #d8e0dc;
      --done-bg: #eef7f2;
      --edit-bg: #f8fbf9;
    }
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      margin: 0;
      padding: 24px;
      line-height: 1.45;
    }
    .container { max-width: 1220px; margin: 0 auto; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
    }
    h1 { margin: 0; font-size: 1.45rem; color: var(--accent); }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .tab {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--card);
      cursor: pointer;
      font-weight: 600;
    }
    .tab.active {
      background: var(--accent);
      color: #fff;
      border-color: var(--accent);
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px;
      margin-bottom: 18px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .row-form {
      display: grid;
      grid-template-columns: 1fr 1fr 110px auto;
      gap: 10px;
      align-items: end;
    }
    .row-form.todo-form { grid-template-columns: 1fr 110px auto; }
    .row-form.conv-form { grid-template-columns: 220px 160px 1fr 110px auto; }
    .post-alpha-form {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
    }
    label { display: block; font-size: 0.8rem; font-weight: 600; color: var(--muted); margin-bottom: 4px; }
    input, textarea, select {
      width: 100%;
      padding: 8px 10px;
      border: 1px solid var(--border);
      border-radius: 6px;
      font: inherit;
      font-size: 0.92rem;
    }
    textarea { min-height: 58px; resize: vertical; }
    textarea.md-editor {
      min-height: 150px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.85rem;
    }
    button {
      padding: 7px 12px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: #fff;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.85rem;
    }
    button:hover { background: #f3f5f4; }
    button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
    button.primary:hover { background: var(--accent-hover); }
    button.warn { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
    button.danger { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
    button.danger:hover { background: #fee2e2; }
    .action-stack { display: flex; flex-direction: column; gap: 5px; }
    .action-row { display: flex; gap: 6px; flex-wrap: wrap; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td {
      text-align: left;
      padding: 10px 8px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    th { color: var(--muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; }
    tr.opgelost { background: var(--done-bg); }
    tr.editing, .pa-item.editing { background: var(--edit-bg); }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .badge.open { background: #fef3c7; color: #92400e; }
    .badge.done { background: #d1fae5; color: #065f46; }
    .badge.cat { background: #e0f2fe; color: #075985; }
    .pa-item {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 14px 16px;
      margin-bottom: 12px;
      background: #fff;
    }
    .pa-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .pa-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--accent);
      margin: 0;
    }
    .pa-body {
      margin: 0;
      white-space: pre-wrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.84rem;
      background: #f9fbfa;
      border: 1px solid #e6ece9;
      border-radius: 6px;
      padding: 10px 12px;
      overflow-x: auto;
    }
    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: #1c2421;
      color: #fff;
      padding: 10px 16px;
      border-radius: 8px;
      font-size: 0.9rem;
      opacity: 0;
      transition: opacity 0.2s;
      pointer-events: none;
    }
    .toast.show { opacity: 1; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px; }
    .text-pre { white-space: pre-wrap; }
    @media (max-width: 900px) {
      .row-form, .row-form.todo-form, .row-form.conv-form { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>♠♥ MyBridge Backlog Beheer</h1>
      <div class="tabs">
        <button class="tab active" id="tab-bugs" onclick="switchTab('bugs')">BUGS.md</button>
        <button class="tab" id="tab-todo" onclick="switchTab('todo')">TODO_UI.md</button>
        <button class="tab" id="tab-conv" onclick="switchTab('conv')">TODO_CONVENTIES.md</button>
        <button class="tab" id="tab-post" onclick="switchTab('post')">post-alpha.md</button>
      </div>
    </header>

    <div id="view-bugs">
      <div class="card">
        <h3 style="margin-top:0">Nieuwe bug toevoegen aan <code>docs/backlog/BUGS.md</code></h3>
        <div class="row-form">
          <div>
            <label>Beschrijving</label>
            <textarea id="bug-desc" placeholder="Wat gaat er mis?"></textarea>
          </div>
          <div>
            <label>Wat ik zag / oplossingsrichting</label>
            <textarea id="bug-dir" placeholder="Oorzaak, stappen of gewenste oplossing"></textarea>
          </div>
          <div>
            <label>Ernst (1-5)</label>
            <select id="bug-ernst">
              <option value="1">1 (Laag)</option>
              <option value="2">2</option>
              <option value="3" selected>3 (Normaal)</option>
              <option value="4">4 (Hoog)</option>
              <option value="5">5 (Kritiek)</option>
            </select>
          </div>
          <div>
            <button class="primary" onclick="addBug()">+ Toevoegen</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div>
            <strong id="bugs-summary">Laden...</strong>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <label style="margin:0; display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" id="filter-open" onchange="renderBugs()" style="width:auto;" /> Alleen openstaande tonen
            </label>
            <button class="warn" onclick="archiveBugs()">📦 Opgeloste bugs → docs/archive/BUGS_ARCHIVE.md</button>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:120px;">Datum</th>
              <th>Beschrijving</th>
              <th>Wat ik zag / oplossingsrichting</th>
              <th style="width:85px;">Ernst</th>
              <th style="width:155px;">Status / Actie</th>
            </tr>
          </thead>
          <tbody id="bugs-body"></tbody>
        </table>
      </div>
    </div>

    <div id="view-todo" style="display:none;">
      <div class="card">
        <h3 style="margin-top:0">Nieuwe UI-wens toevoegen aan <code>docs/backlog/TODO_UI.md</code></h3>
        <div class="row-form todo-form">
          <div>
            <label>Wens / visuele verbetering</label>
            <textarea id="todo-wens" placeholder="Omschrijf de visuele aanpassing..."></textarea>
          </div>
          <div>
            <label>Prio (1=hoog, 5=laag)</label>
            <select id="todo-prio">
              <option value="1">1 (Hoogst)</option>
              <option value="2">2 (Hoog)</option>
              <option value="3" selected>3 (Middel)</option>
              <option value="4">4 (Laag)</option>
              <option value="5">5 (Laagst)</option>
            </select>
          </div>
          <div>
            <button class="primary" onclick="addTodo()">+ Toevoegen</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Open wensen (gesorteerd op prio & datum)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:120px;">Datum</th>
              <th>Wens</th>
              <th style="width:90px;">Prio</th>
              <th style="width:140px;">Actie</th>
            </tr>
          </thead>
          <tbody id="todo-open-body"></tbody>
        </table>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Klaar ✅ (<span id="todo-klaar-count">0</span>)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:120px;">Datum</th>
              <th>Afgeronde wens</th>
              <th style="width:140px;">Actie</th>
            </tr>
          </thead>
          <tbody id="todo-klaar-body"></tbody>
        </table>
      </div>
    </div>

    <div id="view-conv" style="display:none;">
      <div class="card">
        <h3 style="margin-top:0">Nieuwe conventie toevoegen aan <code>docs/backlog/TODO_CONVENTIES.md</code></h3>
        <div class="row-form conv-form">
          <div>
            <label>Naam conventie</label>
            <input type="text" id="conv-naam" placeholder="Bijv. Gambling 3SA" />
          </div>
          <div>
            <label>Categorie</label>
            <select id="conv-cat">
              <option value="Opening">Opening</option>
              <option value="Antwoord">Antwoord</option>
              <option value="Competitief">Competitief</option>
              <option value="Verdediging 1SA">Verdediging 1SA</option>
              <option value="Vervolgbieden">Vervolgbieden</option>
              <option value="Slem">Slem</option>
            </select>
          </div>
          <div>
            <label>Specificatie & Bridge-regels</label>
            <textarea id="conv-spec" placeholder="Doel, voorwaarden (HCP/kaartlengte), antwoorden en vervolgbiedingen..."></textarea>
          </div>
          <div>
            <label>Prio (1=hoog, 5=laag)</label>
            <select id="conv-prio">
              <option value="1">1 (Hoogst)</option>
              <option value="2" selected>2 (Hoog)</option>
              <option value="3">3 (Middel)</option>
              <option value="4">4 (Laag)</option>
              <option value="5">5 (Laagst)</option>
            </select>
          </div>
          <div>
            <button class="primary" onclick="addConv()">+ Toevoegen</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Open conventies (gesorteerd op prio & datum)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:120px;">Datum</th>
              <th style="width:190px;">Conventie</th>
              <th style="width:145px;">Categorie</th>
              <th>Specificatie & Bridge-regels</th>
              <th style="width:85px;">Prio</th>
              <th style="width:140px;">Actie</th>
            </tr>
          </thead>
          <tbody id="conv-open-body"></tbody>
        </table>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Klaar ✅ (<span id="conv-klaar-count">0</span>)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:120px;">Datum</th>
              <th style="width:190px;">Conventie</th>
              <th style="width:145px;">Categorie</th>
              <th>Specificatie & Bridge-regels</th>
              <th style="width:140px;">Actie</th>
            </tr>
          </thead>
          <tbody id="conv-klaar-body"></tbody>
        </table>
      </div>
    </div>

    <div id="view-post" style="display:none;">
      <div class="card">
        <h3 style="margin-top:0">Nieuw Post-Alpha item toevoegen aan <code>docs/backlog/post-alpha.md</code></h3>
        <div class="post-alpha-form">
          <div>
            <label>Titel van het onderwerp (nummering wordt automatisch bijgewerkt)</label>
            <input type="text" id="pa-titel" placeholder="Bijv. Modulaire eigen conventies via JSON" />
          </div>
          <div>
            <label>Korte samenvatting voor in post-alpha.md (max. 2–4 regels)</label>
            <textarea id="pa-samenvatting" placeholder="* **Doel:** ...&#10;* **Kern:** ..."></textarea>
          </div>
          <div>
            <label>Uitgebreide specificatie / AI Studio-prompt (wordt opgeslagen in docs/backlog/post-alpha/&lt;titel&gt;.md)</label>
            <textarea class="md-editor" id="pa-detail" placeholder="Plak hier de volledige specificatie of AI Studio sessie-prompt..."></textarea>
          </div>
          <div>
            <button class="primary" onclick="addPostAlpha()">+ Toevoegen aan post-alpha.md</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <strong id="pa-summary">Laden...</strong>
        </div>
        <div id="pa-list"></div>
      </div>
    </div>
  </div>
  <div class="toast" id="toast"></div>

  <script>
    const CATEGORIEEN = ['Opening', 'Antwoord', 'Competitief', 'Verdediging 1SA', 'Vervolgbieden', 'Slem'];
    let state = { bugs: [], todo: { open: [], klaar: [] }, conv: { open: [], klaar: [] }, postAlpha: [] };
    let editing = { bugs: null, todoOpen: null, todoKlaar: null, convOpen: null, convKlaar: null, postAlpha: null };

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 2600);
    }

    function switchTab(tab) {
      document.getElementById('view-bugs').style.display = tab === 'bugs' ? 'block' : 'none';
      document.getElementById('view-todo').style.display = tab === 'todo' ? 'block' : 'none';
      document.getElementById('view-conv').style.display = tab === 'conv' ? 'block' : 'none';
      document.getElementById('view-post').style.display = tab === 'post' ? 'block' : 'none';
      document.getElementById('tab-bugs').classList.toggle('active', tab === 'bugs');
      document.getElementById('tab-todo').classList.toggle('active', tab === 'todo');
      document.getElementById('tab-conv').classList.toggle('active', tab === 'conv');
      document.getElementById('tab-post').classList.toggle('active', tab === 'post');
    }

    async function api(url, body) {
      const res = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Fout bij opslaan');
      return data;
    }

    async function loadAll() {
      const data = await api('/api/state');
      state = data;
      renderBugs();
      renderTodo();
      renderConv();
      renderPostAlpha();
    }

    function escHtml(s) {
      return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function catOptions(selected) {
      const list = CATEGORIEEN.includes(selected) ? CATEGORIEEN : [selected, ...CATEGORIEEN].filter(Boolean);
      return list.map(c => \`<option value="\${escHtml(c)}" \${c === selected ? 'selected' : ''}>\${escHtml(c)}</option>\`).join('');
    }

    // --- BUGS ---

    function renderBugs() {
      const onlyOpen = document.getElementById('filter-open').checked;
      const openCount = state.bugs.filter(b => !b.opgelost).length;
      const doneCount = state.bugs.filter(b => b.opgelost).length;
      document.getElementById('bugs-summary').textContent =
        \`Totaal: \${state.bugs.length} bugs (\${openCount} open, \${doneCount} opgelost)\`;

      const rows = state.bugs.filter(b => !onlyOpen || !b.opgelost);
      document.getElementById('bugs-body').innerHTML = rows.map(b => {
        if (editing.bugs === b.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-bug-datum-\${b.id}" value="\${escHtml(b.datum)}" /></td>
              <td><textarea id="edit-bug-desc-\${b.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditBug(\${b.id})">\${escHtml(b.beschrijving)}</textarea></td>
              <td><textarea id="edit-bug-dir-\${b.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditBug(\${b.id})">\${escHtml(b.richting)}</textarea></td>
              <td>
                <select id="edit-bug-ernst-\${b.id}">
                  \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${b.ernst===n?'selected':''}>\${n}</option>\`).join('')}
                </select>
              </td>
              <td>
                <div class="action-stack">
                  <button class="primary" onclick="saveEditBug(\${b.id})">💾 Opslaan</button>
                  <button onclick="editing.bugs=null;renderBugs()">Annuleren</button>
                </div>
              </td>
            </tr>
          \`;
        }
        return \`
          <tr class="\${b.opgelost ? 'opgelost' : ''}">
            <td>\${escHtml(b.datum)}</td>
            <td class="text-pre">\${escHtml(b.beschrijving)}</td>
            <td class="text-pre">\${escHtml(b.richting)}</td>
            <td>
              <select onchange="updateBug(\${b.id}, { ernst: Number(this.value) })">
                \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${b.ernst===n?'selected':''}>\${n}</option>\`).join('')}
              </select>
            </td>
            <td>
              <div style="margin-bottom:6px;">
                <span class="badge \${b.opgelost ? 'done' : 'open'}">\${b.opgelost ? 'Opgelost' : 'Open'}</span>
              </div>
              <div class="action-stack">
                <button onclick="editing.bugs=\${b.id};renderBugs()">✎ Bewerken</button>
                \${!b.opgelost
                  ? \`<button onclick="updateBug(\${b.id}, { opgelost: true })">✓ Markeer opgelost</button>\`
                  : \`<button onclick="updateBug(\${b.id}, { opgelost: false })">Heropenen</button>\`}
              </div>
            </td>
          </tr>
        \`;
      }).join('');
    }

    async function saveEditBug(id) {
      const datum = document.getElementById(\`edit-bug-datum-\${id}\`).value.trim();
      const beschrijving = document.getElementById(\`edit-bug-desc-\${id}\`).value.trim();
      const richting = document.getElementById(\`edit-bug-dir-\${id}\`).value.trim();
      const ernst = Number(document.getElementById(\`edit-bug-ernst-\${id}\`).value);
      if (!beschrijving) return toast('Beschrijving mag niet leeg zijn.');
      editing.bugs = null;
      await updateBug(id, { datum, beschrijving, richting: richting || '-', ernst });
    }

    async function addBug() {
      const beschrijving = document.getElementById('bug-desc').value.trim();
      const richting = document.getElementById('bug-dir').value.trim();
      const ernst = Number(document.getElementById('bug-ernst').value);
      if (!beschrijving) return toast('Vul eerst een beschrijving in.');
      await api('/api/bugs/add', { beschrijving, richting, ernst });
      document.getElementById('bug-desc').value = '';
      document.getElementById('bug-dir').value = '';
      await loadAll();
      toast('Bug toegevoegd aan docs/backlog/BUGS.md');
    }

    async function updateBug(id, patch) {
      await api('/api/bugs/update', { id, ...patch });
      await loadAll();
      toast('BUGS.md bijgewerkt');
    }

    async function archiveBugs() {
      const res = await api('/api/bugs/archive', {});
      await loadAll();
      toast(res.moved > 0
        ? \`\${res.moved} opgeloste bug(s) verplaatst naar docs/archive/BUGS_ARCHIVE.md\`
        : 'Geen opgeloste bugs om te archiveren.');
    }

    // --- TODO_UI ---

    function renderTodo() {
      document.getElementById('todo-open-body').innerHTML = state.todo.open.map(t => {
        if (editing.todoOpen === t.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-todo-open-datum-\${t.id}" value="\${escHtml(t.datum)}" /></td>
              <td><textarea id="edit-todo-open-wens-\${t.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditTodo('open',\${t.id})">\${escHtml(t.wens)}</textarea></td>
              <td>
                <select id="edit-todo-open-prio-\${t.id}">
                  \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${t.prio===n?'selected':''}>\${n}</option>\`).join('')}
                </select>
              </td>
              <td>
                <div class="action-stack">
                  <button class="primary" onclick="saveEditTodo('open',\${t.id})">💾 Opslaan</button>
                  <button onclick="editing.todoOpen=null;renderTodo()">Annuleren</button>
                </div>
              </td>
            </tr>
          \`;
        }
        return \`
          <tr>
            <td>\${escHtml(t.datum)}</td>
            <td class="text-pre">\${escHtml(t.wens)}</td>
            <td>
              <select onchange="updateTodo({ sectie: 'open', id: \${t.id}, prio: Number(this.value) })">
                \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${t.prio===n?'selected':''}>\${n}</option>\`).join('')}
              </select>
            </td>
            <td>
              <div class="action-stack">
                <button onclick="editing.todoOpen=\${t.id};renderTodo()">✎ Bewerken</button>
                <button class="primary" onclick="updateTodo({ sectie: 'open', id: \${t.id}, klaar: true })">✅ Klaar</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');

      document.getElementById('todo-klaar-count').textContent = state.todo.klaar.length;
      document.getElementById('todo-klaar-body').innerHTML = state.todo.klaar.map(t => {
        if (editing.todoKlaar === t.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-todo-klaar-datum-\${t.id}" value="\${escHtml(t.datum)}" /></td>
              <td><textarea id="edit-todo-klaar-wens-\${t.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditTodo('klaar',\${t.id})">\${escHtml(t.wens)}</textarea></td>
              <td>
                <div class="action-stack">
                  <button class="primary" onclick="saveEditTodo('klaar',\${t.id})">💾 Opslaan</button>
                  <button onclick="editing.todoKlaar=null;renderTodo()">Annuleren</button>
                </div>
              </td>
            </tr>
          \`;
        }
        return \`
          <tr>
            <td>\${escHtml(t.datum)}</td>
            <td class="text-pre">\${escHtml(t.wens)}</td>
            <td>
              <button onclick="editing.todoKlaar=\${t.id};renderTodo()">✎ Bewerken</button>
            </td>
          </tr>
        \`;
      }).join('');
    }

    async function saveEditTodo(sectie, id) {
      const datum = document.getElementById(\`edit-todo-\${sectie}-datum-\${id}\`).value.trim();
      const wens = document.getElementById(\`edit-todo-\${sectie}-wens-\${id}\`).value.trim();
      if (!wens) return toast('Wens mag niet leeg zijn.');
      const patch = { sectie, id, datum, wens };
      if (sectie === 'open') {
        patch.prio = Number(document.getElementById(\`edit-todo-open-prio-\${id}\`).value);
        editing.todoOpen = null;
      } else {
        editing.todoKlaar = null;
      }
      await updateTodo(patch);
    }

    async function addTodo() {
      const wens = document.getElementById('todo-wens').value.trim();
      const prio = Number(document.getElementById('todo-prio').value);
      if (!wens) return toast('Vul eerst een wens in.');
      await api('/api/todo/add', { wens, prio });
      document.getElementById('todo-wens').value = '';
      await loadAll();
      toast('Wens toegevoegd aan docs/backlog/TODO_UI.md');
    }

    async function updateTodo(patch) {
      await api('/api/todo/update', patch);
      await loadAll();
      toast('TODO_UI.md bijgewerkt');
    }

    // --- TODO_CONVENTIES ---

    function renderConv() {
      document.getElementById('conv-open-body').innerHTML = state.conv.open.map(c => {
        if (editing.convOpen === c.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-conv-open-datum-\${c.id}" value="\${escHtml(c.datum)}" /></td>
              <td><input type="text" id="edit-conv-open-naam-\${c.id}" value="\${escHtml(c.conventie)}" /></td>
              <td>
                <select id="edit-conv-open-cat-\${c.id}">
                  \${catOptions(c.categorie)}
                </select>
              </td>
              <td><textarea id="edit-conv-open-spec-\${c.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditConv('open',\${c.id})">\${escHtml(c.specificatie)}</textarea></td>
              <td>
                <select id="edit-conv-open-prio-\${c.id}">
                  \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${c.prio===n?'selected':''}>\${n}</option>\`).join('')}
                </select>
              </td>
              <td>
                <div class="action-stack">
                  <button class="primary" onclick="saveEditConv('open',\${c.id})">💾 Opslaan</button>
                  <button onclick="editing.convOpen=null;renderConv()">Annuleren</button>
                </div>
              </td>
            </tr>
          \`;
        }
        return \`
          <tr>
            <td>\${escHtml(c.datum)}</td>
            <td class="text-pre"><strong>\${escHtml(c.conventie)}</strong></td>
            <td><span class="badge cat">\${escHtml(c.categorie)}</span></td>
            <td class="text-pre">\${escHtml(c.specificatie)}</td>
            <td>
              <select onchange="updateConv({ sectie: 'open', id: \${c.id}, prio: Number(this.value) })">
                \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${c.prio===n?'selected':''}>\${n}</option>\`).join('')}
              </select>
            </td>
            <td>
              <div class="action-stack">
                <button onclick="editing.convOpen=\${c.id};renderConv()">✎ Bewerken</button>
                <button class="primary" onclick="updateConv({ sectie: 'open', id: \${c.id}, klaar: true })">✅ Klaar</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');

      document.getElementById('conv-klaar-count').textContent = state.conv.klaar.length;
      document.getElementById('conv-klaar-body').innerHTML = state.conv.klaar.map(c => {
        if (editing.convKlaar === c.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-conv-klaar-datum-\${c.id}" value="\${escHtml(c.datum)}" /></td>
              <td><input type="text" id="edit-conv-klaar-naam-\${c.id}" value="\${escHtml(c.conventie)}" /></td>
              <td>
                <select id="edit-conv-klaar-cat-\${c.id}">
                  \${catOptions(c.categorie)}
                </select>
              </td>
              <td><textarea id="edit-conv-klaar-spec-\${c.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditConv('klaar',\${c.id})">\${escHtml(c.specificatie)}</textarea></td>
              <td>
                <div class="action-stack">
                  <button class="primary" onclick="saveEditConv('klaar',\${c.id})">💾 Opslaan</button>
                  <button onclick="editing.convKlaar=null;renderConv()">Annuleren</button>
                </div>
              </td>
            </tr>
          \`;
        }
        return \`
          <tr>
            <td>\${escHtml(c.datum)}</td>
            <td class="text-pre"><strong>\${escHtml(c.conventie)}</strong></td>
            <td><span class="badge cat">\${escHtml(c.categorie)}</span></td>
            <td class="text-pre">\${escHtml(c.specificatie)}</td>
            <td>
              <button onclick="editing.convKlaar=\${c.id};renderConv()">✎ Bewerken</button>
            </td>
          </tr>
        \`;
      }).join('');
    }

    async function saveEditConv(sectie, id) {
      const datum = document.getElementById(\`edit-conv-\${sectie}-datum-\${id}\`).value.trim();
      const conventie = document.getElementById(\`edit-conv-\${sectie}-naam-\${id}\`).value.trim();
      const categorie = document.getElementById(\`edit-conv-\${sectie}-cat-\${id}\`).value;
      const specificatie = document.getElementById(\`edit-conv-\${sectie}-spec-\${id}\`).value.trim();
      if (!conventie) return toast('Naam van conventie mag niet leeg zijn.');
      const patch = { sectie, id, datum, conventie, categorie, specificatie: specificatie || '-' };
      if (sectie === 'open') {
        patch.prio = Number(document.getElementById(\`edit-conv-open-prio-\${id}\`).value);
        editing.convOpen = null;
      } else {
        editing.convKlaar = null;
      }
      await updateConv(patch);
    }

    async function addConv() {
      const conventie = document.getElementById('conv-naam').value.trim();
      const categorie = document.getElementById('conv-cat').value;
      const specificatie = document.getElementById('conv-spec').value.trim();
      const prio = Number(document.getElementById('conv-prio').value);
      if (!conventie) return toast('Vul eerst de naam van de conventie in.');
      await api('/api/conv/add', { conventie, categorie, specificatie: specificatie || '-', prio });
      document.getElementById('conv-naam').value = '';
      document.getElementById('conv-spec').value = '';
      await loadAll();
      toast('Conventie toegevoegd aan docs/backlog/TODO_CONVENTIES.md');
    }

    async function updateConv(patch) {
      await api('/api/conv/update', patch);
      await loadAll();
      toast('TODO_CONVENTIES.md bijgewerkt');
    }

    // --- post-alpha.md ---

    function renderPostAlpha() {
      const items = state.postAlpha || [];
      document.getElementById('pa-summary').textContent =
        \`Totaal: \${items.length} post-alpha item(s) in docs/backlog/post-alpha.md\`;

      document.getElementById('pa-list').innerHTML = items.map((item, idx) => {
        if (editing.postAlpha === item.id) {
          return \`
            <div class="pa-item editing">
              <div style="margin-bottom:10px;">
                <label>Titel (nummer \${idx + 1} wordt automatisch toegevoegd)</label>
                <input type="text" id="edit-pa-titel-\${item.id}" value="\${escHtml(item.titel)}" />
              </div>
              <div style="margin-bottom:10px;">
                <label>Korte samenvatting (in post-alpha.md)</label>
                <textarea id="edit-pa-sam-\${item.id}">\${escHtml(item.samenvatting)}</textarea>
              </div>
              <div style="margin-bottom:10px;">
                <label>Uitgebreide specificatie / AI Studio-prompt (\${item.detailBestand ? 'docs/backlog/post-alpha/' + escHtml(item.detailBestand) : 'nieuw detailbestand'})</label>
                <textarea class="md-editor" id="edit-pa-det-\${item.id}" onkeydown="if(event.ctrlKey&&event.key==='Enter')saveEditPostAlpha(\${item.id})">\${escHtml(item.detailInhoud || '')}</textarea>
              </div>
              <div class="action-row">
                <button class="primary" onclick="saveEditPostAlpha(\${item.id})">💾 Opslaan</button>
                <button onclick="editing.postAlpha=null;renderPostAlpha()">Annuleren</button>
              </div>
            </div>
          \`;
        }
        return \`
          <div class="pa-item">
            <div class="pa-header">
              <div>
                <h4 class="pa-title">\${idx + 1}. \${escHtml(item.titel)}</h4>
                \${item.detailBestand
                  ? \`<small style="color:var(--muted);">📄 Detailbestand: <code>docs/backlog/post-alpha/\${escHtml(item.detailBestand)}</code></small>\`
                  : \`<small style="color:var(--muted);">Alleen korte samenvatting (geen detailbestand)</small>\`}
              </div>
              <div class="action-row">
                \${idx > 0 ? \`<button title="Omhoog" onclick="movePostAlpha(\${item.id}, -1)">↑</button>\` : ''}
                \${idx < items.length - 1 ? \`<button title="Omlaag" onclick="movePostAlpha(\${item.id}, 1)">↓</button>\` : ''}
                <button onclick="editing.postAlpha=\${item.id};renderPostAlpha()">✎ Bewerken</button>
                <button class="danger" onclick="deletePostAlpha(\${item.id}, '\${escHtml(item.titel).replace(/'/g, "\\\\'")}')">🗑 Verwijderen</button>
              </div>
            </div>
            <pre class="pa-body">\${escHtml(item.samenvatting)}</pre>
            \${item.detailInhoud ? \`
              <details style="margin-top:8px;">
                <summary style="cursor:pointer; font-weight:600; color:var(--accent); font-size:0.86rem;">
                  Volledige specificatie / AI Studio-prompt tonen (\${item.detailInhoud.split('\\n').length} regels)
                </summary>
                <pre class="pa-body" style="margin-top:6px;">\${escHtml(item.detailInhoud)}</pre>
              </details>
            \` : ''}
          </div>
        \`;
      }).join('');
    }

    async function addPostAlpha() {
      const titel = document.getElementById('pa-titel').value.trim();
      const samenvatting = document.getElementById('pa-samenvatting').value.trim();
      const detailInhoud = document.getElementById('pa-detail').value.trim();
      if (!titel) return toast('Vul eerst een titel in.');
      if (!samenvatting) return toast('Vul eerst een korte samenvatting in.');
      await api('/api/post-alpha/add', { titel, samenvatting, detailInhoud });
      document.getElementById('pa-titel').value = '';
      document.getElementById('pa-samenvatting').value = '';
      document.getElementById('pa-detail').value = '';
      await loadAll();
      toast('Item opgeslagen in post-alpha.md (+ detailbestand)');
    }

    async function saveEditPostAlpha(id) {
      const titel = document.getElementById(\`edit-pa-titel-\${id}\`).value.trim();
      const samenvatting = document.getElementById(\`edit-pa-sam-\${id}\`).value.trim();
      const detailInhoud = document.getElementById(\`edit-pa-det-\${id}\`).value.trim();
      if (!titel) return toast('Titel mag niet leeg zijn.');
      if (!samenvatting) return toast('Samenvatting mag niet leeg zijn.');
      editing.postAlpha = null;
      await api('/api/post-alpha/update', { id, titel, samenvatting, detailInhoud });
      await loadAll();
      toast('post-alpha.md en detailbestand bijgewerkt');
    }

    async function movePostAlpha(id, direction) {
      await api('/api/post-alpha/update', { id, direction });
      await loadAll();
      toast('Volgorde in post-alpha.md bijgewerkt');
    }

    async function deletePostAlpha(id, titel) {
      if (!confirm(\`Weet je zeker dat je "\${titel}" wilt verwijderen uit post-alpha.md?\`)) return;
      if (editing.postAlpha === id) editing.postAlpha = null;
      await api('/api/post-alpha/delete', { id });
      await loadAll();
      toast('Item verwijderd uit post-alpha.md');
    }

    loadAll();
  </script>
</body>
</html>`;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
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

    if (req.method === 'GET' && req.url === '/api/state') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          bugs: parseBugs(),
          todo: parseTodoUi(),
          conv: parseTodoConventies(),
          postAlpha: parsePostAlpha(),
        })
      );
      return;
    }

    if (req.method === 'POST' && req.url === '/api/bugs/add') {
      const { beschrijving, richting, ernst } = await readBody(req);
      const bugs = parseBugs();
      bugs.push({
        id: bugs.length,
        datum: vandaag(),
        beschrijving,
        richting: richting || '-',
        ernst: Math.min(5, Math.max(1, Number(ernst) || 3)),
        opgelost: false,
      });
      saveBugs(bugs);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/bugs/update') {
      const { id, datum, beschrijving, richting, ernst, opgelost } = await readBody(req);
      const bugs = parseBugs();
      const bug = bugs.find((b) => b.id === id);
      if (bug) {
        if (typeof datum === 'string' && datum.trim()) bug.datum = datum.trim();
        if (typeof beschrijving === 'string' && beschrijving.trim()) {
          bug.beschrijving = beschrijving.trim();
        }
        if (typeof richting === 'string') {
          bug.richting = richting.trim() || '-';
        }
        if (typeof ernst === 'number') bug.ernst = Math.min(5, Math.max(1, ernst));
        if (typeof opgelost === 'boolean') {
          bug.opgelost = opgelost;
          if (opgelost && !/\*\*Status:\*\*\s*opgelost/i.test(bug.richting)) {
            bug.richting = `${bug.richting} **Status:** Opgelost (${vandaag()}).`;
          } else if (!opgelost) {
            bug.richting = bug.richting.replace(/\s*\*\*Status:\*\*\s*Opgelost[^.]*\.?/gi, '').trim();
          }
        }
        saveBugs(bugs);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/bugs/archive') {
      const moved = archiveerOpgelosteBugs();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, moved }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/todo/add') {
      const { wens, prio } = await readBody(req);
      const todo = parseTodoUi();
      todo.open.push({
        id: todo.open.length,
        datum: vandaag(),
        wens,
        prio: Math.min(5, Math.max(1, Number(prio) || 3)),
      });
      saveTodoUi(todo);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/todo/update') {
      const { sectie = 'open', id, datum, wens, prio, klaar } = await readBody(req);
      const todo = parseTodoUi();
      const lijst = sectie === 'klaar' ? todo.klaar : todo.open;
      const idx = lijst.findIndex((t) => t.id === id);
      if (idx !== -1) {
        if (typeof datum === 'string' && datum.trim()) lijst[idx].datum = datum.trim();
        if (typeof wens === 'string' && wens.trim()) lijst[idx].wens = wens.trim();
        if (sectie === 'open') {
          if (typeof prio === 'number') {
            lijst[idx].prio = Math.min(5, Math.max(1, prio));
          }
          if (klaar === true) {
            const [item] = todo.open.splice(idx, 1);
            todo.klaar.unshift({ datum: vandaag(), wens: item.wens });
          }
        }
        saveTodoUi(todo);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/conv/add') {
      const { conventie, categorie, specificatie, prio } = await readBody(req);
      const conv = parseTodoConventies();
      conv.open.push({
        id: conv.open.length,
        datum: vandaag(),
        conventie,
        categorie: categorie || 'Opening',
        specificatie: specificatie || '-',
        prio: Math.min(5, Math.max(1, Number(prio) || 3)),
      });
      saveTodoConventies(conv);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/conv/update') {
      const { sectie = 'open', id, datum, conventie, categorie, specificatie, prio, klaar } =
        await readBody(req);
      const conv = parseTodoConventies();
      const lijst = sectie === 'klaar' ? conv.klaar : conv.open;
      const idx = lijst.findIndex((c) => c.id === id);
      if (idx !== -1) {
        if (typeof datum === 'string' && datum.trim()) lijst[idx].datum = datum.trim();
        if (typeof conventie === 'string' && conventie.trim()) {
          lijst[idx].conventie = conventie.trim();
        }
        if (typeof categorie === 'string' && categorie.trim()) {
          lijst[idx].categorie = categorie.trim();
        }
        if (typeof specificatie === 'string') {
          lijst[idx].specificatie = specificatie.trim() || '-';
        }
        if (sectie === 'open') {
          if (typeof prio === 'number') {
            lijst[idx].prio = Math.min(5, Math.max(1, prio));
          }
          if (klaar === true) {
            const [item] = conv.open.splice(idx, 1);
            conv.klaar.unshift({
              datum: vandaag(),
              conventie: item.conventie,
              categorie: item.categorie,
              specificatie: item.specificatie,
            });
          }
        }
        saveTodoConventies(conv);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/post-alpha/add') {
      const { titel, samenvatting, detailInhoud } = await readBody(req);
      const items = parsePostAlpha();
      items.push({
        id: items.length,
        titel: String(titel ?? '').trim(),
        samenvatting: String(samenvatting ?? '').trim(),
        detailBestand: '',
        detailInhoud: String(detailInhoud ?? '').trim(),
      });
      savePostAlpha(items);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/post-alpha/update') {
      const { id, titel, samenvatting, detailInhoud, direction } = await readBody(req);
      const items = parsePostAlpha();
      const idx = items.findIndex((item) => item.id === id);
      if (idx !== -1) {
        if (typeof titel === 'string' && titel.trim()) items[idx].titel = titel.trim();
        if (typeof samenvatting === 'string' && samenvatting.trim()) {
          items[idx].samenvatting = samenvatting.trim();
        }
        if (typeof detailInhoud === 'string') {
          items[idx].detailInhoud = detailInhoud.trim();
        }
        if (typeof direction === 'number') {
          const targetIdx = idx + direction;
          if (targetIdx >= 0 && targetIdx < items.length) {
            const [moved] = items.splice(idx, 1);
            items.splice(targetIdx, 0, moved);
          }
        }
        savePostAlpha(items);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/post-alpha/delete') {
      const { id } = await readBody(req);
      const items = parsePostAlpha();
      const filtered = items.filter((item) => item.id !== id);
      if (filtered.length !== items.length) {
        savePostAlpha(filtered);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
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
  console.log(`MyBridge Backlog Beheer draait op ${url}`);
  const cmd =
    process.platform === 'win32'
      ? `start ${url}`
      : process.platform === 'darwin'
      ? `open ${url}`
      : `xdg-open ${url}`;
  exec(cmd);
});