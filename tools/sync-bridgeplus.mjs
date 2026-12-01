#!/usr/bin/env node
// scripts/sync-bridgeplus.mjs
// Gebruik:
//   node scripts/sync-bridgeplus.mjs [uitvoermap] [--pbn]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliArgs = process.argv.slice(2);
const alsoPbn = cliArgs.includes('--pbn');
const dirArg = cliArgs.find((a) => !a.startsWith('--')) || '.';
const outDir = path.resolve(dirArg);

fs.mkdirSync(outDir, { recursive: true });

const rrsConverter = path.join(__dirname, 'bridgeplus-naar-rrs.mjs');
const pbnConverter = path.join(__dirname, 'rrs-naar-pbn.mjs');

const INDEX_PAGES = [
  {
    label: 'Simultanés',
    url: 'https://www.bridgeplus.com/nos-simultanes/resultats/?res=sim',
  },
  {
    label: 'École de Bridge du Roy René',
    url: 'https://www.bridgeplus.com/nos-simultanes/ecole-de-bridge-du-roy-rene/',
  },
];

const allCodes = new Set();

for (const page of INDEX_PAGES) {
  console.log(`Scannen van ${page.label} (${page.url}) ...`);
  try {
    const res = await fetch(page.url);
    if (!res.ok) {
      console.error(`  Waarschuwing: HTTP ${res.status} bij ${page.url}`);
      continue;
    }
    const html = await res.text();
    const matches = [...html.matchAll(/\?p=clubs\/([A-Z]\d+)/gi)];
    const found = [...new Set(matches.map((m) => m[1].toUpperCase()))];
    console.log(`  -> ${found.length} code(s) gevonden: ${found.join(', ')}`);
    found.forEach((c) => allCodes.add(c));
  } catch (err) {
    console.error(`  Fout bij ophalen ${page.url}: ${err.message}`);
  }
}

console.log(`\nTotaal ${allCodes.size} unieke toernooicode(s) te controleren.\n`);

let nieuwCount = 0;
let overgeslagenCount = 0;
let leegCount = 0;

for (const code of allCodes) {
  const rrsFile = path.join(outDir, `${code}.rrs`);
  const pbnFile = path.join(outDir, `${code}.pbn`);

  // 1. Bestaat .rrs al? Dan overslaan (en optioneel alleen .pbn bijmaken als --pbn aan staat)
  if (fs.existsSync(rrsFile)) {
    if (alsoPbn && !fs.existsSync(pbnFile)) {
      execFileSync(process.execPath, [pbnConverter, rrsFile, pbnFile], { stdio: 'inherit' });
    }
    console.log(`[OVERSLAAN] ${code}: ${code}.rrs bestaat al.`);
    overgeslagenCount++;
    continue;
  }

  // 2. Controleer of er echte spellen achter ?p=board/<CODE> zitten
  const boardUrl = `https://www.bridgeplus.com/nos-simultanes/resultats/?p=board/${code}`;
  try {
    const checkRes = await fetch(boardUrl);
    if (!checkRes.ok) {
      console.log(`[LEEG]      ${code}: HTTP ${checkRes.status}`);
      leegCount++;
      continue;
    }
    const boardHtml = await checkRes.text();
    const boardCount = (boardHtml.match(/id=["']board-donne-\d+["']/gi) || []).length;

    if (boardCount === 0) {
      console.log(`[LEEG]      ${code}: nog geen spellen gepubliceerd.`);
      leegCount++;
      continue;
    }

    // 3. Data gevonden -> omzetten naar .rrs (en optioneel .pbn)
    console.log(`[NIEUW]     ${code}: ${boardCount} spellen gevonden -> converteren...`);
    execFileSync(process.execPath, [rrsConverter, code, rrsFile], { stdio: 'inherit' });

    if (alsoPbn) {
      execFileSync(process.execPath, [pbnConverter, rrsFile, pbnFile], { stdio: 'inherit' });
    }

    nieuwCount++;
    await new Promise((r) => setTimeout(r, 800));
  } catch (err) {
    console.error(`[FOUT]      ${code}: ${err.message}`);
  }
}

console.log(
  `\nKlaar! Nieuw gedownload: ${nieuwCount} | Overgeslagen (bestond al): ${overgeslagenCount} | Nog leeg: ${leegCount}`
);