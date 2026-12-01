#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function stripPbnNaarBareMinimum(pbnInhoud) {
  // 1. Verwijder alle { ... } commentaarblokken (ook over meerdere regels)
  const zonderCommentaar = pbnInhoud.replace(/\{[\s\S]*?\}/g, '');

  // 2. Haal alleen de essentiële tags per spel op
  const tagRegex = /^\s*\[(Event|Board|Dealer|Vulnerable|Deal)\s+"([^"]*)"\]/gim;
  const spellen = [];
  let huidigSpel = {};
  let huidigEvent = 'MyBridge';

  let match;
  while ((match = tagRegex.exec(zonderCommentaar)) !== null) {
    const tag = match[1].toLowerCase();
    const waarde = match[2].trim();

    if (tag === 'event') {
      if (waarde && waarde !== '?') huidigEvent = waarde;
      continue;
    }

    // Als een tag opnieuw voorkomt terwijl hij al gezet was, start een nieuw spelblok
    if (huidigSpel[tag] !== undefined) {
      if (huidigSpel.deal) spellen.push(huidigSpel);
      huidigSpel = {};
    }

    huidigSpel[tag] = waarde;
    if (!huidigSpel.event) huidigSpel.event = huidigEvent;

    // Zodra [Deal] compleet is, sluiten we dit spel af
    if (tag === 'deal') {
      spellen.push(huidigSpel);
      huidigSpel = {};
    }
  }

  if (huidigSpel.deal) {
    spellen.push(huidigSpel);
  }

  if (spellen.length === 0) {
    throw new Error('Geen geldige [Deal "..."] tags gevonden in het PBN-bestand.');
  }

  // 3. Bouw het kale PBN-bestand met standaard CRLF (\r\n) voor Dealer4 / Windows-software
  const blokken = spellen.map((spel, idx) => {
    const boardNr = spel.board || String(idx + 1);
    const dealer = spel.dealer || ['N', 'E', 'S', 'W'][idx % 4];
    const vuln = spel.vulnerable || 'None';

    return [
      `[Event "${spel.event || 'MyBridge'}"]`,
      `[Board "${boardNr}"]`,
      `[Dealer "${dealer}"]`,
      `[Vulnerable "${vuln}"]`,
      `[Deal "${spel.deal}"]`,
    ].join('\r\n');
  });

  return ['% PBN 2.1', '% EXPORT', '', ...blokken].join('\r\n') + '\r\n';
}

// --- CLI ---
const [, , inputPad, outputPad] = process.argv;

if (!inputPad) {
  console.error('Gebruik: node scripts/pbn-naar-kaal.mjs <rijk.pbn> [kaal.pbn]');
  process.exit(1);
}

const absoluutIn = path.resolve(process.cwd(), inputPad);
const absoluutUit = outputPad
  ? path.resolve(process.cwd(), outputPad)
  : absoluutIn.replace(/\.pbn$/i, '') + '_dealer4.pbn';

try {
  const rijkePbn = fs.readFileSync(absoluutIn, 'utf8');
  const kalePbn = stripPbnNaarBareMinimum(rijkePbn);
  fs.writeFileSync(absoluutUit, kalePbn, 'latin1');
  const aantal = kalePbn.match(/^\[Deal /gm)?.length ?? 0;
  console.log(`Succesvol ${aantal} spel(len) gestript voor dupliceermachine: ${absoluutUit}`);
} catch (err) {
  console.error(`Fout bij strippen: ${err.message}`);
  process.exit(1);
}