#!/usr/bin/env node
// scripts/log-fout.mjs
// Gebruik:
//   node scripts/log-fout.mjs <tegenspel|afspel|bieden> "<korte-titel>" "<verwacht>" ["<verboden>"] ["<fout-toelichting>"] [bron.pbn]
// Leest automatisch uit klembord (xclip/xsel/wl-paste) als er geen bron.pbn is opgegeven.

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const [catRaw, titelRaw, verwacht, verboden = '', toelichting = '', bronBestand] = process.argv.slice(2);
const categorieen = ['tegenspel', 'afspel', 'bieden'];

if (!catRaw || !categorieen.includes(catRaw.toLowerCase()) || !titelRaw || !verwacht) {
  console.error('Gebruik: node scripts/log-fout.mjs <tegenspel|afspel|bieden> "<korte-titel>" "<verwacht>" ["<verboden>"] ["<toelichting>"] [bron.pbn]');
  process.exit(1);
}

const cat = catRaw.toLowerCase();
const doelDir = path.resolve('test/ai-regressie', cat);
fs.mkdirSync(doelDir, { recursive: true });

function leesKlembord() {
  for (const cmd of ['xclip -o -selection clipboard', 'xsel -ob', 'wl-paste']) {
    try {
      const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      if (out && out.includes('[Deal')) return out;
    } catch {}
  }
  return '';
}

let pbn = bronBestand ? fs.readFileSync(bronBestand, 'utf8') : leesKlembord();
if (!pbn || !pbn.includes('[Deal')) {
  console.error('Geen geldige PBN gevonden op het klembord (of in het opgegeven bestand). Kopieer eerst de PBN.');
  process.exit(1);
}

// Verwijder bestaande { ... } eindcommentaar als we zelf een gestructureerd regressieblok toevoegen
pbn = pbn.replace(/\n*\{[\s\S]*?\}\s*$/, '').trim();

const bestaande = fs.readdirSync(doelDir).filter((f) => /^\d{3}-.*\.pbn$/.test(f));
const volgendeNr = String(bestaande.length + 1).padStart(3, '0');
const slug = titelRaw
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const bestandsnaam = `${volgendeNr}-${slug || 'testcase'}.pbn`;
const uitvoerPad = path.join(doelDir, bestandsnaam);

const regels = ['{'];
if (toelichting) regels.push(`Fout: ${toelichting}`);
regels.push(`Verwacht: ${verwacht}`);
if (verboden) regels.push(`Verboden: ${verboden}`);
regels.push('}');

fs.writeFileSync(uitvoerPad, `${pbn}\n${regels.join('\n')}\n`, 'utf8');
console.log(`Opgeslagen: test/ai-regressie/${cat}/${bestandsnaam}`);
