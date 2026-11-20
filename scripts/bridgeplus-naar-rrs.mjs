#!/usr/bin/env node
// scripts/bridgeplus-naar-rrs.mjs
// Gebruik: node scripts/bridgeplus-naar-rrs.mjs S202725 [uitvoerbestand.rrs]

import fs from 'node:fs';
import path from 'node:path';

const tournooiId = (process.argv[2] || '').trim();
if (!tournooiId) {
  console.error('Gebruik: node scripts/bridgeplus-naar-rrs.mjs <TOERNOOI_ID> [uitvoer.rrs]');
  console.error('Voorbeeld: node scripts/bridgeplus-naar-rrs.mjs S202725');
  process.exit(1);
}

const url = `https://www.bridgeplus.com/nos-simultanes/resultats/?p=board/${encodeURIComponent(tournooiId)}`;
console.log(`Ophalen van ${url} ...`);
const res = await fetch(url);
if (!res.ok) {
  console.error(`Fout bij ophalen (${res.status} ${res.statusText})`);
  process.exit(1);
}
const html = await res.text();

// --- Hulpfuncties voor HTML-entiteiten & conversies ---

function decodeEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&#151;|&mdash;|&ndash;/gi, '—')
    .replace(/&eacute;/g, 'é')
    .replace(/&egrave;/g, 'è')
    .replace(/&ecirc;/g, 'ê')
    .replace(/&euml;/g, 'ë')
    .replace(/&agrave;/g, 'à')
    .replace(/&acirc;/g, 'â')
    .replace(/&icirc;/g, 'î')
    .replace(/&iuml;/g, 'ï')
    .replace(/&ocirc;/g, 'ô')
    .replace(/&ugrave;/g, 'ù')
    .replace(/&ucirc;/g, 'û')
    .replace(/&ccedil;/g, 'ç')
    .replace(/&oelig;/g, 'œ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function frCardsToPbn(raw) {
  const clean = decodeEntities(raw).replace(/<[^>]+>/g, '').trim();
  if (!clean || clean === '-' || clean === '—') return '';
  return clean
    .split(/\s+/)
    .map((c) => {
      if (c === '10') return 'T';
      if (c === 'R') return 'K';
      if (c === 'D') return 'Q';
      if (c === 'V') return 'J';
      return c;
    })
    .join('');
}

function parseHand(blockHtml) {
  const s = blockHtml.match(/class="pique"[\s\S]*?class="gros"[^>]*>([\s\S]*?)<\/span>/i);
  const h = blockHtml.match(/class="coeur"[\s\S]*?class="gros"[^>]*>([\s\S]*?)<\/span>/i);
  const d = blockHtml.match(/class="carreau"[\s\S]*?class="gros"[^>]*>([\s\S]*?)<\/span>/i);
  const c = blockHtml.match(/class="trefle"[\s\S]*?class="gros"[^>]*>([\s\S]*?)<\/span>/i);
  return [
    s ? frCardsToPbn(s[1]) : '',
    h ? frCardsToPbn(h[1]) : '',
    d ? frCardsToPbn(d[1]) : '',
    c ? frCardsToPbn(c[1]) : '',
  ].join('.');
}

function frSuitToEn(fr) {
  const u = fr.trim().toUpperCase();
  if (u === 'P' || u === 'PIQUE' || u === 'S') return 'S';
  if (u === 'C' || u === 'COEUR' || u === 'CŒUR' || u === 'H') return 'H';
  if (u === 'K' || u === 'CARREAU' || u === 'D') return 'D';
  if (u === 'T' || u === 'TREFLE' || u === 'TRÈFLE' || u === 'C') return 'C';
  if (u === 'SA' || u === 'NT') return 'NT';
  return u;
}

function frRankToEn(fr) {
  const u = fr.trim().toUpperCase();
  if (u === '10') return 'T';
  if (u === 'R' || u === 'ROI') return 'K';
  if (u === 'D' || u === 'DAME') return 'Q';
  if (u === 'V' || u === 'VALET') return 'J';
  if (u === 'A' || u === 'AS') return 'A';
  return u;
}

function frBidToRrs(alt) {
  const u = alt.trim().toUpperCase();
  if (u === 'PASSE' || u === 'P' || u === 'PASS') return 'p';
  if (u === 'X' || u === 'CONTRE' || u === 'DBL') return 'x';
  if (u === 'XX' || u === 'SURCONTRE' || u === 'RDBL') return 'xx';
  const m = u.match(/^([1-7])(P|C|K|T|SA|S|H|D|NT)$/);
  if (m) return `${m[1]}${frSuitToEn(m[2])}`;
  return u.toLowerCase();
}

function commentHtmlToRrs(rawHtml) {
  if (!rawHtml) return '';
  let text = rawHtml
    .replace(/<span[^>]*class=['"]?pique['"]?[^>]*>[\s\S]*?<\/span>/gi, '$')
    .replace(/<span[^>]*class=['"]?coeur['"]?[^>]*>[\s\S]*?<\/span>/gi, '#')
    .replace(/<span[^>]*class=['"]?carreau['"]?[^>]*>[\s\S]*?<\/span>/gi, '@')
    .replace(/<span[^>]*class=['"]?trefle['"]?[^>]*>[\s\S]*?<\/span>/gi, '!')
    .replace(/&spades;/gi, '$')
    .replace(/&hearts;/gi, '#')
    .replace(/&diams;/gi, '@')
    .replace(/&clubs;/gi, '!')
    .replace(/<br\s*\/?>/gi, '^')
    .replace(/<[^>]+>/g, '');
  text = decodeEntities(text)
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*\^\s*/g, '^')
    .trim();
  return text;
}

// WBF IMP-tabel voor Datum-IMP en Par-IMP
const IMP_THRESHOLDS = [
  15, 45, 85, 125, 165, 215, 265, 315, 365, 425, 495, 595,
  745, 895, 1095, 1295, 1495, 1745, 1995, 2245, 2495, 2995, 3495, 3995,
];
function scoreDiffToImp(diff) {
  const abs = Math.abs(diff);
  let imp = 0;
  while (imp < IMP_THRESHOLDS.length && abs > IMP_THRESHOLDS[imp]) imp++;
  return diff >= 0 ? imp : -imp;
}

function berekenDatumScoreNS(freqRows) {
  // Gebruikelijke Butler: verwijder top/bottom ~10% als er >= 10 paren zijn
  const allScores = [];
  for (const r of freqRows) {
    for (let i = 0; i < r.nb; i++) allScores.push(r.scoreNS);
  }
  allScores.sort((a, b) => b - a);
  if (allScores.length === 0) return 0;
  const trim = allScores.length >= 10 ? Math.floor(allScores.length * 0.1) : 0;
  const slice = allScores.slice(trim, allScores.length - trim);
  const avg = slice.reduce((acc, v) => acc + v, 0) / slice.length;
  return Math.round(avg / 10) * 10;
}

function berekenContractScoreNS(level, suit, dbl, declarer, vulnab, resultStr) {
  // Bereken NS-score van aanbevolen contract als benadering voor ParScNS
  let over = 0;
  if (resultStr && resultStr !== '=') {
    over = parseInt(resultStr, 10) || 0;
  }
  const tricks = 6 + level + over;
  const declNS = declarer === 'N' || declarer === 'S';
  const vul =
    vulnab === 'All' ||
    (vulnab === 'NS' && declNS) ||
    (vulnab === 'EW' && !declNS);

  let pts = 0;
  if (over >= 0) {
    const perTrick = suit === 'C' || suit === 'D' ? 20 : 30;
    const base = suit === 'NT' ? 40 + (level - 1) * 30 : level * perTrick;
    const mult = dbl === 'XX' ? 4 : dbl === 'X' ? 2 : 1;
    const trickPts = base * mult;
    pts += trickPts;
    pts += trickPts >= 100 ? (vul ? 500 : 300) : 50; // manche / deelscore
    if (level === 6) pts += vul ? 750 : 500;
    if (level === 7) pts += vul ? 1500 : 1000;
    if (dbl === 'X') pts += 50;
    if (dbl === 'XX') pts += 100;
    if (over > 0) {
      if (dbl === '') pts += over * (suit === 'C' || suit === 'D' ? 20 : 30);
      else if (dbl === 'X') pts += over * (vul ? 200 : 100);
      else pts += over * (vul ? 400 : 200);
    }
  } else {
    const down = -over;
    if (dbl === '') {
      pts = -down * (vul ? 100 : 50);
    } else {
      const mult = dbl === 'XX' ? 2 : 1;
      let pen = 0;
      for (let d = 1; d <= down; d++) {
        if (d === 1) pen += vul ? 200 : 100;
        else if (d <= 3) pen += vul ? 300 : 200;
        else pen += 300;
      }
      pts = -pen * mult;
    }
  }
  return declNS ? pts : -pts;
}

function bepaalLeiderUitBieding(dealer, bids, contractSuit) {
  const order = ['S', 'W', 'N', 'E'];
  const startIdx = order.indexOf(dealer);
  let declarerSide = null;
  let lastBidderIdx = startIdx;

  // Zoek laatste niet-pas/dbl/rdbl bod om winnende partij te vinden
  bids.forEach((b, idx) => {
    const seatIdx = (startIdx + idx) % 4;
    if (/^[1-7](C|D|H|S|NT)$/.test(b)) {
      declarerSide = seatIdx % 2; // 0 = NS, 1 = EW
      lastBidderIdx = seatIdx;
    }
  });
  if (declarerSide === null) return order[lastBidderIdx];

  // Eerste speler van winnende partij die de contractkleur noemde
  for (let idx = 0; idx < bids.length; idx++) {
    const seatIdx = (startIdx + idx) % 4;
    if (seatIdx % 2 !== declarerSide) continue;
    const m = bids[idx].match(/^[1-7](C|D|H|S|NT)$/);
    if (m && m[1] === contractSuit) {
      return order[seatIdx];
    }
  }
  return order[lastBidderIdx];
}

// --- Metadata van toernooi uit pagina halen ---
const titleMatch = html.match(/<(h[1-4])\b[^>]*>(?:(?!<\/\1>)[\s\S])*?Simultan(?:(?!<\/\1>)[\s\S])*?<\/\1>/i);
const eventName = titleMatch
  ? decodeEntities(titleMatch[0].replace(/<[^>]+>/g, ''))
      .replace(/\s+/g, ' ')
      .trim()
  : `BridgePlus Simultané ${tournooiId}`;

const dateMatch = html.match(/(\d{2})\/(\d{2})\/(\d{4})/);
const eventDate = dateMatch
  ? `${dateMatch[3]}.${dateMatch[2]}.${dateMatch[1]}`
  : new Date().toISOString().slice(0, 10).replace(/-/g, '.');

// --- Splits alle bord-secties op ---
const boardParts = html.split(/<div[^>]+id=["']board-donne-(\d+)["'][^>]*>/i);
const boards = [];

for (let i = 1; i < boardParts.length; i += 2) {
  const boardNum = parseInt(boardParts[i], 10);
  const chunk = boardParts[i + 1];

  // Top, Donneur, Vulnérable
  const topM = chunk.match(/Top\s*=\s*([\d.,]+)/i);
  const topScore = topM ? parseFloat(topM[1].replace(',', '.')) : 0;

  const dealerM = chunk.match(/Donneur\s*:\s*(Nord|Est|Sud|Ouest)/i);
  const dealerMap = { nord: 'N', est: 'E', sud: 'S', ouest: 'W' };
  const dealer = dealerM ? dealerMap[dealerM[1].toLowerCase()] : 'N';

  const vulM = chunk.match(/Vuln&eacute;rable\s*:\s*([^<]+)|Vulnérable\s*:\s*([^<]+)/i);
  const vulRaw = decodeEntities((vulM?.[1] || vulM?.[2] || '').trim()).toLowerCase();
  let vulnab = 'None';
  if (vulRaw.includes('tous') || vulRaw.includes('all')) vulnab = 'All';
  else if (vulRaw.includes('nord') && vulRaw.includes('sud')) vulnab = 'NS';
  else if (vulRaw.includes('est') && vulRaw.includes('ouest')) vulnab = 'EW';

  // 4 handen: in volgorde Noord, West, Oost, Zuid
  const handBlocks = [...chunk.matchAll(/<div class="col[^"]*text-left">([\s\S]*?<span class="trefle"[\s\S]*?)<\/div>/gi)];
  const north = handBlocks[0] ? parseHand(handBlocks[0][1]) : '...';
  const west = handBlocks[1] ? parseHand(handBlocks[1][1]) : '...';
  const east = handBlocks[2] ? parseHand(handBlocks[2][1]) : '...';
  const south = handBlocks[3] ? parseHand(handBlocks[3][1]) : '...';
  const deal = `N:${north} ${east} ${south} ${west}`;

  // Entame, Contrat, Résultat
  const entameM = chunk.match(/Entame\s*:\s*<\/span>\s*<span[^>]*>([^<]+)<\/span>\s*&nbsp;\s*<strong>([^<]+)<\/strong>/i);
  const lead = entameM ? `${frSuitToEn(entameM[2])}${frRankToEn(entameM[1])}` : '';

  const contratM = chunk.match(
    /Contrat\s*:\s*([1-7])\s*<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>([\s\S]*?)R(?:&eacute;|é)sultat\s*:\s*([^<]+)/i
  );
  let level = 0;
  let contractSuit = 'NT';
  let dbl = '';
  let parResult = '=';
  if (contratM) {
    level = parseInt(contratM[1], 10);
    const rawSpan = contratM[2].toLowerCase();
    const cleanSpan = decodeEntities(contratM[2]).replace(/<[^>]+>/g, '').trim();

    if (cleanSpan.includes('♠') || rawSpan.includes('spade') || rawSpan.includes('pique')) contractSuit = 'S';
    else if (cleanSpan.includes('♥') || rawSpan.includes('heart') || rawSpan.includes('coeur')) contractSuit = 'H';
    else if (cleanSpan.includes('♦') || rawSpan.includes('diam') || rawSpan.includes('carreau')) contractSuit = 'D';
    else if (cleanSpan.includes('♣') || rawSpan.includes('club') || rawSpan.includes('trefle') || rawSpan.includes('trèfle')) contractSuit = 'C';
    else contractSuit = frSuitToEn(cleanSpan);

    const mid = decodeEntities(contratM[3].replace(/<[^>]+>/g, '')).toUpperCase();
    if (mid.includes('XX')) dbl = 'XX';
    else if (mid.includes('X')) dbl = 'X';

    parResult = decodeEntities(contratM[4]).trim() || '=';
  }
  const contract = level > 0 ? `${level}${contractSuit}${dbl}` : 'PASS';
  const overTricks = parResult === '=' ? 0 : parseInt(parResult, 10) || 0;
  const nrTricks = level > 0 ? 6 + level + overTricks : 0;

  // Biedverloop (kolommen staan in volgorde: Sud, Ouest, Nord, Est)
  const bidHeaderIdx = chunk.indexOf('bg-primary">Sud</div>');
  const bidEndIdx = chunk.indexOf('<div class="row py-1 text-left">', bidHeaderIdx);
  const bidSection =
    bidHeaderIdx !== -1 && bidEndIdx !== -1 ? chunk.slice(bidHeaderIdx, bidEndIdx) : '';

  const bidRows = [...bidSection.matchAll(/<div class="row py-1 text-center">\s*<div class="col-md-2"><\/div>([\s\S]*?)<div class="col-md-2"><\/div>\s*<\/div>/gi)];
  const rawBids = [];
  for (const row of bidRows) {
    const cells = [...row[1].matchAll(/<div class="col-2[^"]*">([\s\S]*?)<\/div>/gi)];
    // Elke rij heeft 4 cellen: [0]=Sud, [1]=Ouest, [2]=Nord, [3]=Est
    for (const c of cells) {
      const cellContent = c[1].trim();
      const imgM = cellContent.match(/alt="([^"]+)"/i);
      if (imgM) {
        rawBids.push(frBidToRrs(imgM[1]));
      } else if (cellContent !== '&nbsp;' && cellContent !== '') {
        const txt = decodeEntities(cellContent.replace(/<[^>]+>/g, '')).trim();
        if (txt) rawBids.push(frBidToRrs(txt));
        else rawBids.push('p');
      } else {
        rawBids.push(null); // lege cel vóór gever of na laatste bod
      }
    }
  }

  // Filter leidende lege cellen (vóór gever) en afsluitende lege cellen
  let firstNonNull = rawBids.findIndex((b) => b !== null);
  let lastNonNull = rawBids.length - 1;
  while (lastNonNull >= 0 && rawBids[lastNonNull] === null) lastNonNull--;
  const cleanBids =
    firstNonNull !== -1
      ? rawBids.slice(firstNonNull, lastNonNull + 1).map((b) => b ?? 'p')
      : [];

  // Bepaal lead-in carets in .rrs (N=0, E=1, S=2, W=3)
  const caretPrefix = { N: '^^', E: '^^^', S: '', W: '^' }[dealer] ?? '';
  const biddingRrs = `${caretPrefix}${cleanBids.join('^')}`;
  const declarer = level > 0 ? bepaalLeiderUitBieding(dealer, cleanBids, contractSuit) : dealer;

  // Commentaar
  const commM = chunk.match(/<div class="row py-1 text-left">\s*<div class="col">([\s\S]*?)<\/div>\s*<\/div>/i);
  const comment = commM ? commentHtmlToRrs(commM[1]) : '';

  // Frequentietabel rechts (Scores | Nb | top NS | top EO)
  const freqSectionIdx = chunk.indexOf('<div class="col-md-4">');
  const freqHtml = freqSectionIdx !== -1 ? chunk.slice(freqSectionIdx) : '';
  const rowMatches = [
    ...freqHtml.matchAll(
      /<div class="row">\s*<div class="col-3">([^<]+)<\/div>\s*<div class="col-3">([^<]+)<\/div>\s*<div class="col-3">([^<]+)<\/div>\s*<div class="col-3">([^<]+)<\/div>\s*<\/div>/gi
    ),
  ];

  const freqRows = [];
  let totalPlayed = 0;
  for (const rm of rowMatches) {
    const scoreRaw = parseInt(rm[1].trim(), 10);
    const nb = parseInt(rm[2].trim(), 10);
    const topNS = parseFloat(rm[3].trim().replace(',', '.'));
    const topEW = parseFloat(rm[4].trim().replace(',', '.'));
    if (Number.isNaN(scoreRaw) || Number.isNaN(nb)) continue;
    totalPlayed += nb;
    freqRows.push({
      scoreNS: scoreRaw > 0 ? scoreRaw : 0,
      scoreEW: scoreRaw < 0 ? Math.abs(scoreRaw) : 0,
      signedNS: scoreRaw,
      nb,
      pctNS: topScore > 0 ? Math.round((topNS / topScore) * 1000) / 10 : 50,
      pctEW: topScore > 0 ? Math.round((topEW / topScore) * 1000) / 10 : 50,
    });
  }

  const dateScorNS = berekenDatumScoreNS(
    freqRows.map((r) => ({ scoreNS: r.signedNS, nb: r.nb }))
  );
  const parScNS =
    level > 0 ? berekenContractScoreNS(level, contractSuit, dbl, declarer, vulnab, parResult) : 0;

  boards.push({
    boardNum,
    deal,
    dealer,
    vulnab,
    biddingRrs,
    dateScorNS,
    parScNS,
    nrTricks,
    parResult,
    played: totalPlayed,
    lead,
    contract,
    declarer,
    comment,
    freqRows,
  });
}

if (boards.length === 0) {
  console.error('Geen spellen gevonden op deze pagina. Controleer het toernooi-ID.');
  process.exit(1);
}

// --- Bouw het .rrs-bestand op ---
const maxPairs = Math.max(...boards.map((b) => b.played), 0);
const outName = process.argv[3] || `${tournooiId}.rrs`;
const lines = [];

lines.push('[Tour]');
lines.push('Capt=BridgePlus -> MyBridge Converter 1.0');
lines.push(`Event=${eventName}`);
lines.push(`Date=${eventDate}`);
lines.push(`Pairs=${maxPairs}`);
lines.push(`FileID=${path.basename(outName)}`);
lines.push(`PHP_frdon=www.bridgeplus.com/nos-simultanes/resultats/?p=board/${tournooiId}`);
lines.push('Livret=');
lines.push('...=.');
lines.push(`Num Board=${boards.length}`);
lines.push(`Max Board=${boards.length}`);
lines.push('Mis Board=');
lines.push('..=.');
lines.push('.=.');

for (const b of boards) {
  lines.push(`[Board ${b.boardNum}]`);
  lines.push(`deal=${b.deal}`);
  lines.push(`Dealer=${b.dealer}`);
  lines.push(`vulnab=${b.vulnab}`);
  lines.push(`Bidding=${b.biddingRrs}`);
  lines.push('.=.');
  lines.push(`DateScorNS=${b.dateScorNS}`);
  lines.push(`ParScNS=${b.parScNS}`);
  lines.push(`NrTricks=${b.nrTricks}`);
  lines.push(`ParResult=${b.parResult}`);
  lines.push(`played=${b.played}`);
  lines.push(`Lead=${b.lead}`);
  lines.push(`Contract=${b.contract}`);
  lines.push(`Declarer=${b.declarer}`);
  lines.push(`comment=${b.comment}`);
  lines.push(`comment_FR=${b.comment}`);
  lines.push('comm_short=--');
  lines.push(`fnr=${b.freqRows.length}`);
  lines.push('fr0=Freq. ^ Score NS ^ Score EW ^ % NS ^ % EW ^ NS Dimp^ EW Dimp ^ NS Pimp^ EW Pimp   ');

  b.freqRows.forEach((fr, idx) => {
    const dimpNS = scoreDiffToImp(fr.signedNS - b.dateScorNS);
    const pimpNS = scoreDiffToImp(fr.signedNS - b.parScNS);
    const pctNsStr = String(fr.pctNS).replace('.', ',');
    const pctEwStr = String(fr.pctEW).replace('.', ',');
    lines.push(
      `fr${idx + 1}=${String(fr.nb).padStart(4)} ^ ${String(fr.scoreNS).padStart(6)} ^ ${String(fr.scoreEW).padStart(6)} ^ ${pctNsStr.padStart(6)} ^ ${pctEwStr.padStart(6)} ^ ${dimpNS} ^ ${-dimpNS} ^ ${pimpNS} ^ ${-pimpNS}`
    );
  });

  lines.push('fr99=........................');
  lines.push('..=........................');
}

fs.writeFileSync(outName, lines.join('\r\n') + '\r\n', 'utf8');
console.log(`Klaar! ${boards.length} spellen geschreven naar ${outName}`);
