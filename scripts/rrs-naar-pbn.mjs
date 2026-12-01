#!/usr/bin/env node
// scripts/rrs-naar-pbn.mjs
// Gebruik:
//   node scripts/rrs-naar-pbn.mjs S202725.rrs [uitvoer.pbn]
//   node scripts/rrs-naar-pbn.mjs *.rrs

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2).filter(Boolean);
if (args.length === 0) {
  console.error('Gebruik: node scripts/rrs-naar-pbn.mjs <bestand.rrs> [uitvoer.pbn]');
  console.error('   of:   node scripts/rrs-naar-pbn.mjs *.rrs');
  process.exit(1);
}

let inputFiles = [];
let explicitOutFile = null;

if (args.length === 2 && args[1].toLowerCase().endsWith('.pbn')) {
  inputFiles = [args[0]];
  explicitOutFile = args[1];
} else {
  inputFiles = args;
}

function rrsVulToPbn(vul) {
  const u = (vul || '').trim().toLowerCase();
  if (u === 'all' || u === 'both') return 'All';
  if (u === 'ns') return 'NS';
  if (u === 'ew') return 'EW';
  return 'None';
}

function rrsBidToPbn(token) {
  const t = token.trim();
  if (!t) return null;
  const u = t.toUpperCase();
  if (u === 'P' || u === 'PASS') return 'Pass';
  if (u === 'X' || u === 'DBL') return 'X';
  if (u === 'XX' || u === 'RDBL') return 'XX';
  return u;
}

function rrsCommentToPbn(raw) {
  if (!raw) return '';
  return raw
    .replace(/\^+/g, '\n')
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/!/g, '♣')
    .replace(/[{}]/g, '')
    .trim();
}

function formatPbnTag(name, value) {
  const safe = String(value ?? '').replace(/"/g, "'");
  return `[${name} "${safe}"]`;
}

function parseRrsFreqRow(rawRow) {
  // Formaat in .rrs: Freq. ^ Score NS ^ Score EW ^ % NS ^ % EW ^ NS Dimp^ EW Dimp ^ NS Pimp^ EW Pimp
  const parts = rawRow.split('^').map((p) => p.trim());
  if (parts.length < 5) return null;

  const freq = parseInt(parts[0], 10);
  const scoreNS = parseInt(parts[1], 10) || 0;
  const scoreEW = parseInt(parts[2], 10) || 0;
  const pctNS = (parts[3] || '0').replace(',', '.');
  const pctEW = (parts[4] || '0').replace(',', '.');
  const dimpNS = parts[5] !== undefined ? parseInt(parts[5], 10) : null;
  const pimpNS = parts[7] !== undefined ? parseInt(parts[7], 10) : null;

  if (Number.isNaN(freq)) return null;
  const signedNS = scoreEW > 0 ? -scoreEW : scoreNS;
  return { freq, signedNS, pctNS, pctEW, dimpNS, pimpNS };
}

function convertRrsToPbn(rrsText, sourcePath) {
  const lines = rrsText.split(/\r?\n/);
  const tourMeta = {};
  const boardBlocks = [];
  let currentBoard = null;
  let inTour = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^\[Tour\]/i.test(trimmed)) {
      inTour = true;
      currentBoard = null;
      continue;
    }

    const boardM = trimmed.match(/^\[Board\s+(\d+)\]/i);
    if (boardM) {
      inTour = false;
      currentBoard = { number: parseInt(boardM[1], 10), data: {}, freqs: [] };
      boardBlocks.push(currentBoard);
      continue;
    }

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    // Sleutels altijd naar lowercase normaliseren (vangt zowel Deal= als deal= op)
    const key = trimmed.slice(0, eqIdx).trim().toLowerCase();
    const val = trimmed.slice(eqIdx + 1).trim();

    if (inTour) {
      tourMeta[key] = val;
    } else if (currentBoard) {
      if (/^fr\d+$/.test(key) && key !== 'fr0' && key !== 'fr99') {
        currentBoard.freqs.push(val);
      } else {
        currentBoard.data[key] = val;
      }
    }
  }

  const eventName = tourMeta.event || path.basename(sourcePath, path.extname(sourcePath));
  const eventDate = (tourMeta.date || '').replace(/-/g, '.');
  const pbnChunks = [];

  pbnChunks.push('% PBN 2.1');
  pbnChunks.push('% EXPORT');
  pbnChunks.push(`% Converted from ${path.basename(sourcePath)} by rrs-naar-pbn.mjs`);
  pbnChunks.push('');

  for (const b of boardBlocks) {
    const d = b.data;
    const dealer = (d.dealer || 'N').toUpperCase();
    const vul = rrsVulToPbn(d.vulnab);
    const deal = d.deal || '';
    const declarer = (d.declarer || '').toUpperCase();
    const contract = (d.contract || '').toUpperCase();
    const nrTricks = d.nrtricks !== undefined && d.nrtricks !== '' ? parseInt(d.nrtricks, 10) : null;
    const parScNS = d.parscns !== undefined && d.parscns !== '' ? parseInt(d.parscns, 10) : null;
    const lead = (d.lead || '').toUpperCase().replace('10', 'T');

    let scoreTagVal = '';
    if (parScNS !== null && !Number.isNaN(parScNS)) {
      if (contract === 'PASS') scoreTagVal = 'NS 0';
      else scoreTagVal = `NS ${parScNS}`;
    }

    const out = [];
    out.push(formatPbnTag('Event', eventName));
    out.push(formatPbnTag('Site', 'BridgePlus / MyBridge'));
    if (eventDate) out.push(formatPbnTag('Date', eventDate));
    out.push(formatPbnTag('Board', b.number));
    out.push(formatPbnTag('West', ''));
    out.push(formatPbnTag('North', ''));
    out.push(formatPbnTag('East', ''));
    out.push(formatPbnTag('South', ''));
    out.push(formatPbnTag('Dealer', dealer));
    out.push(formatPbnTag('Vulnerable', vul));
    out.push(formatPbnTag('Deal', deal));
    out.push(formatPbnTag('Scoring', 'MP'));
    if (contract) {
      out.push(formatPbnTag('Declarer', contract === 'PASS' ? '' : declarer));
      out.push(formatPbnTag('Contract', contract === 'PASS' ? 'Pass' : contract));
    }
    if (nrTricks !== null && !Number.isNaN(nrTricks) && contract !== 'PASS') {
      out.push(formatPbnTag('Result', nrTricks));
    }
    if (scoreTagVal) {
      out.push(formatPbnTag('Score', scoreTagVal));
    }

    // Biedverloop (altijd 3 afsluitende passen, of 4 bij een rondpas)
    if (d.bidding) {
      const rawTokens = d.bidding.replace(/^\^+/, '').split('^');
      const bids = rawTokens.map(rrsBidToPbn).filter(Boolean);
      if (bids.length > 0) {
        const hasRealBid = bids.some((bid) => bid !== 'Pass');
        if (hasRealBid) {
          while (bids.length < 3 || bids.slice(-3).some((bid) => bid !== 'Pass')) {
            bids.push('Pass');
          }
        } else {
          while (bids.length < 4) bids.push('Pass');
        }
        out.push(formatPbnTag('Auction', dealer));
        for (let i = 0; i < bids.length; i += 4) {
          out.push(bids.slice(i, i + 4).join(' '));
        }
      }
    }

    // Uitkomstkaart in [Play]
    if (lead && /^[SHDC][2-9TJQKA]$/.test(lead) && contract !== 'PASS') {
      const order = ['N', 'E', 'S', 'W'];
      const leader = order[(order.indexOf(declarer) + 1) % 4] || 'N';
      out.push(formatPbnTag('Play', leader));
      out.push(`${lead} - - -`);
    }

    // Frequentietabel in standaard PBN 2.1 [ScoreTable]
    const parsedFreqs = b.freqs.map(parseRrsFreqRow).filter(Boolean);
    if (parsedFreqs.length > 0) {
      out.push('[ScoreTable "Multiplicity\\4R;Score_NS\\6R;Percentage_NS\\6R;Percentage_EW\\6R;IMP_NS\\5R"]');
      for (const fr of parsedFreqs) {
        const impVal = fr.dimpNS !== null && !Number.isNaN(fr.dimpNS) ? fr.dimpNS : 0;
        out.push(
          `${String(fr.freq).padStart(4)} ${String(fr.signedNS).padStart(6)} ${String(fr.pctNS).padStart(6)} ${String(fr.pctEW).padStart(6)} ${String(impVal).padStart(5)}`
        );
      }
    }

    // Commentaar (comment, comment_nl, comment_en of comment_fr)
    const commentText = rrsCommentToPbn(
      d.comment || d.comment_nl || d.comment_en || d.comment_fr || ''
    );
    if (commentText) {
      out.push(`{${commentText}}`);
    }

    pbnChunks.push(out.join('\r\n'));
    pbnChunks.push('');
  }

  return { pbn: pbnChunks.join('\r\n'), count: boardBlocks.length };
}

for (const file of inputFiles) {
  if (!fs.existsSync(file)) {
    console.error(`Bestand niet gevonden: ${file}`);
    continue;
  }
  const rrsContent = fs.readFileSync(file, 'utf8');
  const { pbn, count } = convertRrsToPbn(rrsContent, file);
  const outPath =
    explicitOutFile ||
    path.join(path.dirname(file), `${path.basename(file, path.extname(file))}.pbn`);
  fs.writeFileSync(outPath, pbn, 'utf8');
  console.log(`Omgezet: ${file} -> ${outPath} (${count} spellen)`);
}