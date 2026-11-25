#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

// Jannersten Duplimate volgorde: S (A..2), H (A..2), D (A..2), C (A..2)
const RangenAflopend = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const WindVolgorde = ['N', 'E', 'S', 'W']; // N=0, E=1, S=2, W=3

function parsePbnDealNaarDuplimateString(dealTagWaarde) {
  const match = dealTagWaarde.trim().match(/^([NESW]):\s*(.+)$/i);
  if (!match) {
    throw new Error(`Ongeldige [Deal]-tag: "${dealTagWaarde}"`);
  }

  const startWind = match[1].toUpperCase();
  const startIdx = WindVolgorde.indexOf(startWind);
  const handen = match[2].trim().split(/\s+/);

  if (handen.length !== 4) {
    throw new Error(`Verwacht 4 handen in [Deal], gevonden: ${handen.length}`);
  }

  // 52 kaarten: 0..12 = S (A..2), 13..25 = H (A..2), 26..38 = D (A..2), 39..51 = C (A..2)
  const kaartEigenaar = new Array(52).fill(null);

  for (let i = 0; i < 4; i++) {
    const windIdx = (startIdx + i) % 4;
    const windNaam = WindVolgorde[windIdx];
    const kleuren = handen[i].split('.'); // PBN is altijd: S.H.D.C
    if (kleuren.length !== 4) {
      throw new Error(`Ongeldige hand voor ${windNaam}: "${handen[i]}"`);
    }

    kleuren.forEach((kaartStr, kleurIdx) => {
      for (const ch of kaartStr.toUpperCase()) {
        if (ch === '-' || ch === ' ') continue;
        const norm =
          ch === 'H' ? 'K' : ch === 'V' || ch === 'D' ? 'Q' : ch === 'B' ? 'J' : ch === '1' ? 'T' : ch;
        if (ch === '0') continue;

        const rangIdx = RangenAflopend.indexOf(norm);
        if (rangIdx === -1) {
          throw new Error(`Onbekende kaartwaarde "${ch}" in hand "${handen[i]}"`);
        }

        const kaartPos = kleurIdx * 13 + rangIdx;
        if (kaartEigenaar[kaartPos] !== null) {
          throw new Error(`Dubbele kaart gedetecteerd op positie ${kaartPos}`);
        }
        kaartEigenaar[kaartPos] = windIdx;
      }
    });
  }

  if (kaartEigenaar.some((v) => v === null)) {
    throw new Error('Onvolledig spel: niet alle 52 kaarten zijn verdeeld.');
  }

  // Encodeer 26 paren naar 'a'..'p' (97 + c1*4 + c2) + 3-cijferige bord-checksum
  let letters = '';
  let letterSom = 0;
  for (let p = 0; p < 52; p += 2) {
    const waarde = kaartEigenaar[p] * 4 + kaartEigenaar[p + 1];
    letters += String.fromCharCode(97 + waarde);
    letterSom += waarde;
  }

  const bordCheck = String(letterSom  % 1000).padStart(3, '0');
  return `${letters}${bordCheck}`;
}

function parsePbnSpellen(pbnInhoud) {
  const eventMatch = pbnInhoud.match(/^\s*\[Event\s+"([^"]+)"\]/im);
  const defaultHeadline = eventMatch && eventMatch[1] !== '?' ? eventMatch[1] : 'MyBridge';

  // Splits PBN op lege regels of [Board ...] blokken
  const dealRegex = /^\s*\[Deal\s+"([^"]+)"\]/gim;
  const boardRegex = /^\s*\[Board\s+"(\d+)"\]/gim;

  const deals = [...pbnInhoud.matchAll(dealRegex)].map((m) => m[1]);
  const boards = [...pbnInhoud.matchAll(boardRegex)].map((m) => parseInt(m[1], 10));

  if (deals.length === 0) {
    throw new Error('Geen [Deal "..."] tags gevonden in het PBN-bestand.');
  }

  const spellen = deals.map((deal, idx) => ({
    nummer: boards[idx] || idx + 1,
    code: parsePbnDealNaarDuplimateString(deal),
  }));

  return { headline: defaultHeadline, spellen };
}

function bouwJannerstenDlm(pbnInhoud, customHeadline) {
  const { headline: pbnHeadline, spellen } = parsePbnSpellen(pbnInhoud);
  const headline = (customHeadline || pbnHeadline).replace(/[\r\n]/g, ' ').trim();
  const fromBoard = spellen[0].nummer;
  const toBoard = spellen[spellen.length - 1].nummer;

  // Bereken document-checksum (som van ASCII-waarden van headline + aantallen mod 256)
  let docCheck = (fromBoard + toBoard + spellen.length) % 256;
  for (let i = 0; i < headline.length; i++) {
    docCheck = (docCheck + headline.charCodeAt(i)) % 256;
  }

  const regels = [
    '[Document]',
    `Headline=${headline}`,
    'Status=Show',
    'Duplicates=1',
    `From board=${fromBoard}`,
    `To board=${toBoard}`,
    'Next board to duplimate=0',
    'Printouts=0',
    'Crypto key=0',
    `Checksum=${docCheck}`,
  ];

  for (const spel of spellen) {
    const nr = String(spel.nummer).padStart(2, '0');
    regels.push(`Duplicates ${nr}=0`);
    regels.push(`Board ${nr}=${spel.code}`);
  }

  // Jannersten Duplimate gebruikt standaard Windows CRLF (\r\n)
  return regels.join('\r\n') + '\r\n';
}

// --- CLI ---
const [, , inputPad, outputPad, headlineArg] = process.argv;

if (!inputPad) {
  console.error(
    'Gebruik: node scripts/pbn-naar-dlm.mjs <invoer.pbn> [uitvoer.dlm] ["Koptekst"]'
  );
  process.exit(1);
}

const absoluutIn = path.resolve(process.cwd(), inputPad);
const absoluutUit = outputPad
  ? path.resolve(process.cwd(), outputPad)
  : absoluutIn.replace(/\.pbn$/i, '') + '.dlm';

try {
  const pbnTekst = fs.readFileSync(absoluutIn, 'utf8');
  const dlmTekst = bouwJannerstenDlm(pbnTekst, headlineArg);
  fs.writeFileSync(absoluutUit, dlmTekst, 'latin1');
  const aantal = dlmTekst.match(/^Board \d+=/gm)?.length ?? 0;
  console.log(`Succesvol ${aantal} spel(len) omgezet naar Jannersten DLM: ${absoluutUit}`);
} catch (err) {
  console.error(`Fout bij converteren: ${err.message}`);
  process.exit(1);
}
