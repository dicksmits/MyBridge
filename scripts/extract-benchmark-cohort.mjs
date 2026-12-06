#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const jsonPath = args[0];
const pbnPath = args[1];
const flag = args[2] || 'gemisteManche';
const outPbnPath = args[3] || `benchmarks/cohort-${flag}.pbn`;
const limit = Number(args[4] || 0);

if (!jsonPath || !pbnPath) {
  console.error(
    'Gebruik: node scripts/extract-benchmark-cohort.mjs <run.json> <bron.pbn> [flag=gemisteManche] [out.pbn] [limit=0]'
  );
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const rawPbn = fs.readFileSync(pbnPath, 'utf8').replace(/\r\n/g, '\n').trim();

function extractGamesList(node) {
  if (!node) return [];
  if (Array.isArray(node)) return node;
  if (typeof node === 'object') {
    for (const v of Object.values(node)) {
      if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') {
        return v;
      }
    }
    const entries = Object.values(node).filter((v) => v && typeof v === 'object' && !Array.isArray(v));
    if (entries.length > 0) return entries;
  }
  return [];
}

function hasFlag(obj, targetFlag) {
  if (!obj || typeof obj !== 'object') return false;
  if (obj[targetFlag] === true) return true;
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && v[targetFlag] === true) {
      return true;
    }
  }
  return false;
}

const games = extractGamesList(report.resultaten);
if (games.length === 0) {
  console.error('Geen spellen gevonden in report.resultaten. Keys:', Object.keys(report.resultaten || {}));
  process.exit(1);
}

const pbnBlocks = rawPbn
  .split(/\n{2,}(?=\[(?:Event|Site|Date|Board|West|North|East|South|Dealer|Vulnerable|Deal)\b)/)
  .map((b) => b.trim())
  .filter((b) => /\[Deal\s+"/.test(b));

const blockByDeal = new Map();
for (const block of pbnBlocks) {
  const m = block.match(/\[Deal\s+"([^"]+)"\]/);
  if (m) blockByDeal.set(m[1].trim(), block);
}

const matched = games
  .map((g, idx) => ({ g, idx }))
  .filter(({ g }) => hasFlag(g, flag));

const selected = limit > 0 ? matched.slice(0, limit) : matched;
const selectedBlocks = [];
const summaryLines = [];

for (const { g, idx } of selected) {
  const deal = (g.pbnDeal || g.deal || g.Deal || '').trim();
  const block = (deal && blockByDeal.get(deal)) || pbnBlocks[idx];
  if (block) selectedBlocks.push(block);

  const board = g.boardNumber ?? g.board ?? g.boardNum ?? idx + 1;
  const contract = g.contractTekst ?? g.contract ?? '?';
  const ref =
    (typeof g.referentie === 'string' ? g.referentie : g.referentie?.contract) ||
    g.refContract ||
    '-';
  const par = g.parContractTekst ?? g.par ?? '-';
  const auction = Array.isArray(g.biedverloop)
    ? g.biedverloop.map((b) => (typeof b === 'string' ? b : b?.bod || b?.call || '')).filter(Boolean).join(' ')
    : '';

  summaryLines.push(
    `- Bord #${board} | Bot: ${contract} | Ref: ${ref} | Par: ${par}${auction ? ` | Veiling: ${auction}` : ''} | Deal: ${deal}`
  );
}

fs.mkdirSync(path.dirname(outPbnPath), { recursive: true });
fs.writeFileSync(outPbnPath, selectedBlocks.join('\n\n') + '\n', 'utf8');

console.log(`Totaal spellen in JSON               : ${games.length}`);
console.log(`Gevonden spellen met "${flag}: true" : ${matched.length}`);
console.log(`Weggeschreven naar PBN               : ${selectedBlocks.length} -> ${outPbnPath}\n`);
console.log('Overzicht (eerste 10):');
console.log(summaryLines.slice(0, 10).join('\n'));