import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const ROOT = process.cwd();
const BUGS_PATH = path.join(ROOT, 'docs', 'backlog', 'BUGS.md');
const BUGS_ARCHIVE_PATH = path.join(ROOT, 'docs', 'archive', 'BUGS_ARCHIVE.md');
const TODO_UI_PATH = path.join(ROOT, 'docs', 'backlog', 'TODO_UI.md');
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
      continue; // header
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
    '| Datum      | Beschrijving                                                | Wat ik zag / oplossingsrichting     | Ernst 1-5 |',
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
      --edit-bg: #f8faf9;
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
    .container { max-width: 1180px; margin: 0 auto; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
    }
    h1 { margin: 0; font-size: 1.45rem; color: var(--accent); }
    .tabs { display: flex; gap: 8px; }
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
    button {
      padding: 6px 11px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: #fff;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.84rem;
    }
    button:hover { background: #f3f5f4; }
    button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
    button.primary:hover { background: var(--accent-hover); }
    button.warn { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
    button.danger { background: #fef2f2; color: #991b1b; border-color: #fecaca; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td {
      text-align: left;
      padding: 10px 8px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    th { color: var(--muted); font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; }
    tr.opgelost { background: var(--done-bg); }
    tr.editing { background: var(--edit-bg); }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .badge.open { background: #fef3c7; color: #92400e; }
    .badge.done { background: #d1fae5; color: #065f46; }
    .actie-groep { display: flex; flex-wrap: wrap; gap: 5px; }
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
    @media (max-width: 760px) {
      .row-form, .row-form.todo-form { grid-template-columns: 1fr; }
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
      </div>
    </header>

    <div id="view-bugs">
      <div class="card">
        <h3 style="margin-top:0">Nieuwe bug toevoegen aan <code>docs/backlog/BUGS.md</code></h3>
        <div class="row-form">
          <div>
            <label>Beschrijving</label>
            <textarea id="bug-desc" lang="nl" spellcheck="true" placeholder="Wat gaat er mis?"></textarea>
          </div>
          <div>
            <label>Wat ik zag / oplossingsrichting</label>
            <textarea id="bug-dir" lang="nl" spellcheck="true" placeholder="Oorzaak, stappen of gewenste oplossing"></textarea>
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
            <button class="primary" style="padding:8px 14px;" onclick="addBug()">+ Toevoegen</button>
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
              <th style="width:115px;">Datum</th>
              <th>Beschrijving</th>
              <th>Wat ik zag / oplossingsrichting</th>
              <th style="width:80px;">Ernst</th>
              <th style="width:190px;">Status / Actie</th>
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
            <textarea id="todo-wens" lang="nl" spellcheck="true" placeholder="Omschrijf de visuele aanpassing..."></textarea>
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
            <button class="primary" style="padding:8px 14px;" onclick="addTodo()">+ Toevoegen</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Open wensen (gesorteerd op prio & datum)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:115px;">Datum</th>
              <th>Wens</th>
              <th style="width:85px;">Prio</th>
              <th style="width:190px;">Actie</th>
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
              <th style="width:115px;">Datum</th>
              <th>Afgeronde wens</th>
              <th style="width:160px;">Actie</th>
            </tr>
          </thead>
          <tbody id="todo-klaar-body"></tbody>
        </table>
      </div>
    </div>
  </div>
  <div class="toast" id="toast"></div>

  <script>
    let state = { bugs: [], todo: { open: [], klaar: [] } };
    let editingBugId = null;
    let editingTodoOpenId = null;
    let editingTodoKlaarId = null;

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 2600);
    }

    function switchTab(tab) {
      document.getElementById('view-bugs').style.display = tab === 'bugs' ? 'block' : 'none';
      document.getElementById('view-todo').style.display = tab === 'todo' ? 'block' : 'none';
      document.getElementById('tab-bugs').classList.toggle('active', tab === 'bugs');
      document.getElementById('tab-todo').classList.toggle('active', tab === 'todo');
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
    }

    function escHtml(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // --- BUGS RENDER & EDIT ---

    function startEditBug(id) {
      editingBugId = id;
      renderBugs();
    }

    function cancelEditBug() {
      editingBugId = null;
      renderBugs();
    }

    async function saveEditBug(id) {
      const datum = document.getElementById(\`edit-bug-datum-\${id}\`).value.trim();
      const beschrijving = document.getElementById(\`edit-bug-desc-\${id}\`).value.trim();
      const richting = document.getElementById(\`edit-bug-dir-\${id}\`).value.trim();
      const ernst = Number(document.getElementById(\`edit-bug-ernst-\${id}\`).value);
      if (!beschrijving) return toast('Beschrijving mag niet leeg zijn.');
      editingBugId = null;
      await updateBug(id, { datum, beschrijving, richting, ernst });
    }

    function renderBugs() {
      const onlyOpen = document.getElementById('filter-open').checked;
      const openCount = state.bugs.filter(b => !b.opgelost).length;
      const doneCount = state.bugs.filter(b => b.opgelost).length;
      document.getElementById('bugs-summary').textContent =
        \`Totaal: \${state.bugs.length} bugs (\${openCount} open, \${doneCount} opgelost)\`;

      const rows = state.bugs.filter(b => !onlyOpen || !b.opgelost);
      document.getElementById('bugs-body').innerHTML = rows.map(b => {
        if (editingBugId === b.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-bug-datum-\${b.id}" value="\${escHtml(b.datum)}" /></td>
              <td><textarea id="edit-bug-desc-\${b.id}" lang="nl" spellcheck="true">\${escHtml(b.beschrijving)}</textarea></td>
              <td><textarea id="edit-bug-dir-\${b.id}" lang="nl" spellcheck="true">\${escHtml(b.richting)}</textarea></td>
              <td>
                <select id="edit-bug-ernst-\${b.id}">
                  \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${b.ernst===n?'selected':''}>\${n}</option>\`).join('')}
                </select>
              </td>
              <td>
                <div class="actie-groep">
                  <button class="primary" onclick="saveEditBug(\${b.id})">💾 Opslaan</button>
                  <button onclick="cancelEditBug()">Annuleren</button>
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
              <div class="actie-groep">
                <button onclick="startEditBug(\${b.id})" title="Tikfouten aanpassen">✏️ Bewerk</button>
                \${!b.opgelost
                  ? \`<button onclick="updateBug(\${b.id}, { opgelost: true })">✓ Opgelost</button>\`
                  : \`<button onclick="updateBug(\${b.id}, { opgelost: false })">Heropenen</button>\`}
                <button class="danger" onclick="deleteBug(\${b.id})" title="Verwijder regel">🗑️</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');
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

    async function deleteBug(id) {
      if (!confirm('Weet je zeker dat je deze bugregel wilt verwijderen?')) return;
      await api('/api/bugs/delete', { id });
      await loadAll();
      toast('Bug verwijderd uit BUGS.md');
    }

    async function archiveBugs() {
      const res = await api('/api/bugs/archive', {});
      await loadAll();
      toast(res.moved > 0
        ? \`\${res.moved} opgeloste bug(s) verplaatst naar docs/archive/BUGS_ARCHIVE.md\`
        : 'Geen opgeloste bugs om te archiveren.');
    }

    // --- TODO_UI RENDER & EDIT ---

    function startEditTodoOpen(id) {
      editingTodoOpenId = id;
      renderTodo();
    }

    function cancelEditTodoOpen() {
      editingTodoOpenId = null;
      renderTodo();
    }

    async function saveEditTodoOpen(id) {
      const datum = document.getElementById(\`edit-todo-datum-\${id}\`).value.trim();
      const wens = document.getElementById(\`edit-todo-wens-\${id}\`).value.trim();
      const prio = Number(document.getElementById(\`edit-todo-prio-\${id}\`).value);
      if (!wens) return toast('Wens mag niet leeg zijn.');
      editingTodoOpenId = null;
      await updateTodo(id, { datum, wens, prio });
    }

    function startEditTodoKlaar(id) {
      editingTodoKlaarId = id;
      renderTodo();
    }

    function cancelEditTodoKlaar() {
      editingTodoKlaarId = null;
      renderTodo();
    }

    async function saveEditTodoKlaar(id) {
      const datum = document.getElementById(\`edit-klaar-datum-\${id}\`).value.trim();
      const wens = document.getElementById(\`edit-klaar-wens-\${id}\`).value.trim();
      if (!wens) return toast('Wens mag niet leeg zijn.');
      editingTodoKlaarId = null;
      await api('/api/todo/update-klaar', { id, datum, wens });
      await loadAll();
      toast('TODO_UI.md bijgewerkt');
    }

    function renderTodo() {
      document.getElementById('todo-open-body').innerHTML = state.todo.open.map(t => {
        if (editingTodoOpenId === t.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-todo-datum-\${t.id}" value="\${escHtml(t.datum)}" /></td>
              <td><textarea id="edit-todo-wens-\${t.id}" lang="nl" spellcheck="true">\${escHtml(t.wens)}</textarea></td>
              <td>
                <select id="edit-todo-prio-\${t.id}">
                  \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${t.prio===n?'selected':''}>\${n}</option>\`).join('')}
                </select>
              </td>
              <td>
                <div class="actie-groep">
                  <button class="primary" onclick="saveEditTodoOpen(\${t.id})">💾 Opslaan</button>
                  <button onclick="cancelEditTodoOpen()">Annuleren</button>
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
              <select onchange="updateTodo(\${t.id}, { prio: Number(this.value) })">
                \${[1,2,3,4,5].map(n => \`<option value="\${n}" \${t.prio===n?'selected':''}>\${n}</option>\`).join('')}
              </select>
            </td>
            <td>
              <div class="actie-groep">
                <button onclick="startEditTodoOpen(\${t.id})" title="Tikfouten aanpassen">✏️ Bewerk</button>
                <button class="primary" onclick="updateTodo(\${t.id}, { klaar: true })">✅ Klaar</button>
                <button class="danger" onclick="deleteTodo(\${t.id}, 'open')" title="Verwijder wens">🗑️</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');

      document.getElementById('todo-klaar-count').textContent = state.todo.klaar.length;
      document.getElementById('todo-klaar-body').innerHTML = state.todo.klaar.map(t => {
        if (editingTodoKlaarId === t.id) {
          return \`
            <tr class="editing">
              <td><input type="text" id="edit-klaar-datum-\${t.id}" value="\${escHtml(t.datum)}" /></td>
              <td><textarea id="edit-klaar-wens-\${t.id}" lang="nl" spellcheck="true">\${escHtml(t.wens)}</textarea></td>
              <td>
                <div class="actie-groep">
                  <button class="primary" onclick="saveEditTodoKlaar(\${t.id})">💾 Opslaan</button>
                  <button onclick="cancelEditTodoKlaar()">Annuleren</button>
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
              <div class="actie-groep">
                <button onclick="startEditTodoKlaar(\${t.id})" title="Tikfouten aanpassen">✏️ Bewerk</button>
                <button class="danger" onclick="deleteTodo(\${t.id}, 'klaar')" title="Verwijder regel">🗑️</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');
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

    async function updateTodo(id, patch) {
      await api('/api/todo/update', { id, ...patch });
      await loadAll();
      toast('TODO_UI.md bijgewerkt');
    }

    async function deleteTodo(id, sectie) {
      if (!confirm('Weet je zeker dat je dit item wilt verwijderen?')) return;
      await api('/api/todo/delete', { id, sectie });
      await loadAll();
      toast('Item verwijderd uit TODO_UI.md');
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
      res.end(JSON.stringify({ bugs: parseBugs(), todo: parseTodoUi() }));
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
        if (typeof datum === 'string' && datum) bug.datum = datum;
        if (typeof beschrijving === 'string' && beschrijving) bug.beschrijving = beschrijving;
        if (typeof richting === 'string') bug.richting = richting || '-';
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

    if (req.method === 'POST' && req.url === '/api/bugs/delete') {
      const { id } = await readBody(req);
      const bugs = parseBugs().filter((b) => b.id !== id);
      saveBugs(bugs);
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
      const { id, datum, wens, prio, klaar } = await readBody(req);
      const todo = parseTodoUi();
      const idx = todo.open.findIndex((t) => t.id === id);
      if (idx !== -1) {
        if (typeof datum === 'string' && datum) todo.open[idx].datum = datum;
        if (typeof wens === 'string' && wens) todo.open[idx].wens = wens;
        if (typeof prio === 'number') {
          todo.open[idx].prio = Math.min(5, Math.max(1, prio));
        }
        if (klaar === true) {
          const [item] = todo.open.splice(idx, 1);
          todo.klaar.unshift({ datum: vandaag(), wens: item.wens });
        }
        saveTodoUi(todo);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/todo/update-klaar') {
      const { id, datum, wens } = await readBody(req);
      const todo = parseTodoUi();
      const item = todo.klaar.find((t) => t.id === id);
      if (item) {
        if (typeof datum === 'string' && datum) item.datum = datum;
        if (typeof wens === 'string' && wens) item.wens = wens;
        saveTodoUi(todo);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/todo/delete') {
      const { id, sectie } = await readBody(req);
      const todo = parseTodoUi();
      if (sectie === 'klaar') {
        todo.klaar = todo.klaar.filter((t) => t.id !== id);
      } else {
        todo.open = todo.open.filter((t) => t.id !== id);
      }
      saveTodoUi(todo);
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