#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function splitCaretLines(raw) {
  if (!raw) return [];
  return String(raw)
    .replace(/\r/g, '')
    .replace(/\^+$/, '')
    .split('^')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function inspectBoard(frLines, nlLines, enLines) {
  const issues = [];
  if (frLines.length > 0 && nlLines.length === 0) issues.push('NL ontbreekt');
  if (frLines.length > 0 && enLines.length === 0) issues.push('EN ontbreekt');
  if (nlLines.length > 0 && frLines.length !== nlLines.length) {
    issues.push(`Alinea-aantal verschilt (FR: ${frLines.length}, NL: ${nlLines.length})`);
  }
  if (enLines.length > 0 && frLines.length !== enLines.length) {
    issues.push(`Alinea-aantal verschilt (FR: ${frLines.length}, EN: ${enLines.length})`);
  }

  const nlJoined = nlLines.join(' ');
  if (/<[0-9a-fA-F]{2}>/.test(nlJoined)) issues.push('Hex-code (<9c>) in NL');
  if (/pour cardiaque/i.test(nlJoined)) issues.push('"pour cardiaque" in NL');
  if (
    /\b(sans majeure|jeu régulier|enchère|déclarant|levée|levées|trèfle|trèfles|carreau|carreaux|pique|piques|cœur|coeurs|impasse|chute|acceptée|proposition)\b/i.test(
      nlJoined
    )
  ) {
    issues.push('Mogelijk Frans woord in NL');
  }

  return issues;
}

function isOnlyParagraphDiff(issues) {
  return (
    issues.length > 0 &&
    issues.every((iss) => iss.startsWith('Alinea-aantal verschilt'))
  );
}

function parseRrsFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = raw.split('\n');
  const boards = [];
  let current = null;

  for (const line of lines) {
    const m = line.trim().match(/^\[Board\s+(\d+)\]/i);
    if (m) {
      if (current) boards.push(current);
      current = {
        boardNum: Number(m[1]),
        header: line.trim(),
        deal: '',
        contract: '',
        fr: '',
        nl: '',
        en: '',
      };
      continue;
    }
    if (!current) continue;

    if (/^deal=/i.test(line)) current.deal = line.slice(line.indexOf('=') + 1).trim();
    else if (/^contract=/i.test(line)) current.contract = line.slice(line.indexOf('=') + 1).trim();
    else if (/^comment_FR=/i.test(line)) current.fr = line.slice(line.indexOf('=') + 1);
    else if (/^comment_NL=/i.test(line)) current.nl = line.slice(line.indexOf('=') + 1);
    else if (/^comment_EN=/i.test(line)) current.en = line.slice(line.indexOf('=') + 1);
  }
  if (current) boards.push(current);

  return boards
    .filter((b) => b.fr || b.nl || b.en)
    .map((b) => {
      const frLines = splitCaretLines(b.fr);
      const nlLines = splitCaretLines(b.nl);
      const enLines = splitCaretLines(b.en);
      const issues = inspectBoard(frLines, nlLines, enLines);
      const onlyParaDiff = isOnlyParagraphDiff(issues);
      return { ...b, frLines, nlLines, enLines, issues, onlyParaDiff };
    });
}

function formatLinesHtml(linesArr) {
  if (!linesArr.length) return '<span class="empty">— leeg —</span>';
  return linesArr
    .map(
      (line, idx) =>
        `<div class="para"><span class="idx">${idx + 1}.</span> ${escapeHtml(line)}</div>`
    )
    .join('');
}

function buildHtmlReport(fileReports) {
  const totalBoards = fileReports.reduce((acc, f) => acc + f.boards.length, 0);
  const totalIssues = fileReports.reduce(
    (acc, f) => acc + f.boards.filter((b) => b.issues.length > 0).length,
    0
  );
  const totalOnlyParaDiff = fileReports.reduce(
    (acc, f) => acc + f.boards.filter((b) => b.onlyParaDiff).length,
    0
  );

  const sectionsHtml = fileReports
    .map((f) => {
      const cards = f.boards
        .map((b) => {
          const hasIssue = b.issues.length > 0;
          const badgeHtml = hasIssue
            ? b.issues.map((iss) => `<span class="badge warn">⚠️ ${escapeHtml(iss)}</span>`).join(' ')
            : '<span class="badge ok">✓ OK</span>';

          return `
          <article class="board-card ${hasIssue ? 'has-issue' : 'is-ok'}" data-issue="${hasIssue ? '1' : '0'}" data-only-para="${b.onlyParaDiff ? '1' : '0'}">
            <header class="board-head">
              <div>
                <strong>${escapeHtml(f.fileName)}</strong> — <span class="board-title">Spel ${b.boardNum}</span>
                ${b.contract ? `<span class="meta">Contract: ${escapeHtml(b.contract)}</span>` : ''}
              </div>
              <div class="badges">${badgeHtml}</div>
            </header>
            <div class="cols">
              <div class="col">
                <div class="col-label">🇫🇷 Frans (comment_FR)</div>
                ${formatLinesHtml(b.frLines)}
              </div>
              <div class="col">
                <div class="col-label">🇳🇱 Nederlands (comment_NL)</div>
                ${formatLinesHtml(b.nlLines)}
              </div>
              <div class="col">
                <div class="col-label">🇬🇧 Engels (comment_EN)</div>
                ${formatLinesHtml(b.enLines)}
              </div>
            </div>
          </article>`;
        })
        .join('\n');

      return `<section><h2>${escapeHtml(f.fileName)} (${f.boards.length} spellen)</h2>${cards}</section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8" />
  <title>MyBridge — Kwaliteitscontrole .rrs Vertalingen</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f4f6f8; color: #1e293b; margin: 0; padding: 24px; }
    .topbar { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #fff; padding: 14px 20px; border-radius: 10px; display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; margin-bottom: 24px; }
    .topbar h1 { font-size: 18px; margin: 0; }
    .controls { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; font-size: 14px; }
    input[type="search"] { padding: 6px 10px; border-radius: 6px; border: none; min-width: 240px; }
    label { cursor: pointer; user-select: none; }
    h2 { font-size: 16px; color: #334155; margin: 28px 0 12px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
    .board-card { background: #fff; border: 1px solid #e2e8f0; border-left: 5px solid #16a34a; border-radius: 8px; margin-bottom: 16px; box-shadow: 0 1px 2px rgba(0,0,0,0.04); overflow: hidden; }
    .board-card.has-issue { border-left-color: #d97706; }
    .board-head { background: #f8fafc; padding: 10px 16px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .board-title { color: #0f766e; font-weight: 700; }
    .meta { margin-left: 10px; font-size: 13px; color: #64748b; }
    .badge { font-size: 12px; padding: 3px 8px; border-radius: 999px; font-weight: 600; }
    .badge.ok { background: #dcfce7; color: #166534; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; }
    .col { padding: 12px 16px; border-right: 1px solid #f1f5f9; font-size: 14px; line-height: 1.55; }
    .col:last-child { border-right: none; }
    .col-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; margin-bottom: 8px; }
    .para { margin-bottom: 8px; }
    .idx { color: #94a3b8; font-size: 12px; margin-right: 4px; }
    .empty { color: #94a3b8; font-style: italic; }
    @media (max-width: 1000px) { .cols { grid-template-columns: 1fr; } .col { border-right: none; border-bottom: 1px solid #f1f5f9; } }
  </style>
</head>
<body>
  <div class="topbar">
    <h1>Kwaliteitscontrole .rrs Vertalingen (${totalBoards} spellen · ${totalIssues} met aandachtspunt)</h1>
    <div class="controls">
      <label><input type="checkbox" id="onlyIssues" /> Alleen aandachtspunten tonen (${totalIssues})</label>
      <label><input type="checkbox" id="hideOnlyParaDiff" /> Verberg alleen alinea-verschillen (${totalOnlyParaDiff})</label>
      <input type="search" id="searchBox" placeholder="Zoek op woord, spelnummer of bestand..." />
    </div>
  </div>
  ${sectionsHtml}
  <script>
    const onlyIssues = document.getElementById('onlyIssues');
    const hideOnlyParaDiff = document.getElementById('hideOnlyParaDiff');
    const searchBox = document.getElementById('searchBox');
    const cards = Array.from(document.querySelectorAll('.board-card'));
    const sections = Array.from(document.querySelectorAll('section'));

    function applyFilter() {
      const warnOnly = onlyIssues.checked;
      const hidePara = hideOnlyParaDiff.checked;
      const q = searchBox.value.trim().toLowerCase();
      for (const card of cards) {
        const isWarn = card.dataset.issue === '1';
        const isOnlyPara = card.dataset.onlyPara === '1';
        const textMatch = !q || card.textContent.toLowerCase().includes(q);
        const visible = (!warnOnly || isWarn) && !(hidePara && isOnlyPara) && textMatch;
        card.style.display = visible ? '' : 'none';
      }
      for (const sec of sections) {
        const hasVisibleCard = Array.from(sec.querySelectorAll('.board-card')).some(
          (c) => c.style.display !== 'none'
        );
        sec.style.display = hasVisibleCard ? '' : 'none';
      }
    }
    onlyIssues.addEventListener('change', applyFilter);
    hideOnlyParaDiff.addEventListener('change', applyFilter);
    searchBox.addEventListener('input', applyFilter);
  </script>
</body>
</html>`;
}

function main() {
  const args = process.argv.slice(2);
  const openBrowser = !args.includes('--no-open');
  const targets = args.filter((a) => !a.startsWith('--'));

  let files = [];
  if (targets.length === 0) {
    const defaultDir = path.resolve(import.meta.dirname, '../toernooien');
    if (fs.existsSync(defaultDir)) {
      files = fs
        .readdirSync(defaultDir)
        .filter((f) => f.toLowerCase().endsWith('.rrs'))
        .sort()
        .map((f) => path.join(defaultDir, f));
    }
  } else {
    for (const t of targets) {
      const resolved = path.resolve(t);
      if (fs.statSync(resolved).isDirectory()) {
        files.push(
          ...fs
            .readdirSync(resolved)
            .filter((f) => f.toLowerCase().endsWith('.rrs'))
            .sort()
            .map((f) => path.join(resolved, f))
        );
      } else {
        files.push(resolved);
      }
    }
  }

  if (files.length === 0) {
    console.log('Geen .rrs-bestanden gevonden.');
    return;
  }

  const fileReports = files
    .map((f) => ({
      fileName: path.basename(f),
      boards: parseRrsFile(f),
    }))
    .filter((r) => r.boards.length > 0);

  const outFile = path.resolve(process.cwd(), 'rrs-kwaliteitscontrole.html');
  fs.writeFileSync(outFile, buildHtmlReport(fileReports), 'utf8');
  console.log(`✅ Rapport aangemaakt: ${outFile}`);

  if (openBrowser) {
    const opener =
      process.platform === 'darwin'
        ? 'open'
        : process.platform === 'win32'
          ? 'start ""'
          : 'xdg-open';
    exec(`${opener} "${outFile}"`);
  }
}

main();