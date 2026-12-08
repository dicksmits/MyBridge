#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const FR_MARKERS = /\b(le|la|les|un|une|des|et|ou|mais|avec|pour|dans|sur|est|sont|ont|a|au|aux|du|de|en|ne|pas|plus|très|bien|flanc|coupe|défausse|impasse|atout|atouts|levée|levées|enchère|enchères|donne|mort|nord|sud|est|ouest|pique|piques|coeur|coeurs|carreau|carreaux|trèfle|trèfles|sans-atout|coupez|prenez|jouez|fournit|lâcher)\b/gi;
const EN_MARKERS = /\b(the|and|or|but|with|for|in|on|is|are|have|has|to|of|not|no|very|well|lead|ruff|discard|finesse|trump|trumps|trick|tricks|bid|bidding|deal|dummy|north|south|east|west|spade|spades|heart|hearts|diamond|diamonds|club|clubs|notrump|nt)\b/gi;
const NL_MARKERS = /\b(de|het|een|en|of|maar|met|voor|in|op|is|zijn|heeft|hebben|naar|van|niet|geen|erg|goed|uitkomst|troef|troeven|slag|slagen|bod|bieden|spel|noord|zuid|oost|west|schoppen|harten|ruiten|klaveren|sans)\b/gi;

function detectLanguage(text) {
  const frMatches = (text.match(FR_MARKERS) || []).length;
  const enMatches = (text.match(EN_MARKERS) || []).length;
  const nlMatches = (text.match(NL_MARKERS) || []).length;
  const hasFrenchAccents = /[àâçéèêëîïôùûüÿœ]/i.test(text) ? 3 : 0;
  const frScore = frMatches + hasFrenchAccents;

  const scores = [
    { lang: 'FR', score: frScore },
    { lang: 'EN', score: enMatches },
    { lang: 'NL', score: nlMatches },
  ].sort((a, b) => b.score - a.score);

  if (scores[0].score === 0) return { lang: 'ONBEKEND', fr: frScore, en: enMatches, nl: nlMatches };
  if (scores[0].score === scores[1].score) return { lang: 'TWIJFEL', fr: frScore, en: enMatches, nl: nlMatches };
  return { lang: scores[0].lang, fr: frScore, en: enMatches, nl: nlMatches };
}

async function collectRrsFiles(targetDir) {
  const results = [];
  const entries = await fs.readdir(targetDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...await collectRrsFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.rrs')) {
      results.push(full);
    }
  }
  return results.sort();
}

function splitIntoBoardSections(raw) {
  // Splits op [Board ...] secties als die aanwezig zijn; anders op lege regels
  const boardHeaderRegex = /(^\s*\[Board[^\]]*\]\s*$)/gim;
  const parts = raw.split(boardHeaderRegex);
  const sections = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (/^\s*\[Board[^\]]*\]\s*$/i.test(part)) {
      const label = part.trim();
      const body = parts[i + 1] || '';
      sections.push({ label, content: `${label}\n${body}` });
      i++;
    }
  }

  if (sections.length > 0) return sections;

  return raw
    .split(/\r?\n\s*\r?\n/)
    .map((content, idx) => ({ label: `Blok ${idx + 1}`, content }))
    .filter((b) => b.content.trim().length > 0);
}

function parseRrsFields(content) {
  const fields = {};
  const lines = content.split(/\r?\n/);
  let currentKey = null;
  let buffer = [];

  const flush = () => {
    if (!currentKey) return;
    const raw = buffer.join('\n').trim();
    const unquoted = raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2
      ? raw.slice(1, -1)
      : raw;
    fields[currentKey] = unquoted;
    currentKey = null;
    buffer = [];
  };

  for (const line of lines) {
    if (/^\s*\[[^\]]+\]\s*$/.test(line)) {
      flush();
      continue;
    }
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m) {
      flush();
      currentKey = m[1];
      buffer = [m[2]];
    } else if (currentKey) {
      buffer.push(line);
    }
  }
  flush();
  return fields;
}

const targetArg = process.argv[2];
if (!targetArg) {
  console.error('Gebruik: node tools/audit-rrs-comments.mjs <pad-naar-rrs-map-of-bestand>');
  process.exit(1);
}

const stat = await fs.stat(targetArg);
const files = stat.isDirectory() ? await collectRrsFiles(targetArg) : [targetArg];

const summaryByLang = { FR: 0, EN: 0, NL: 0, TWIJFEL: 0, ONBEKEND: 0 };
const perFile = [];

for (const file of files) {
  const raw = await fs.readFile(file, 'utf8');
  const sections = splitIntoBoardSections(raw);
  const items = [];

  for (const sec of sections) {
    const fields = parseRrsFields(sec.content);
    const comment = (fields.comment || '').trim();
    if (!comment) continue;

    const hasFr = Boolean((fields.comment_FR || '').trim());
    const hasEn = Boolean((fields.comment_EN || '').trim());
    if (hasFr && hasEn) continue;

    const det = detectLanguage(comment);
    const needsAttention =
      (det.lang === 'FR' && !hasFr) ||
      (det.lang === 'EN' && !hasEn) ||
      (det.lang !== 'FR' && det.lang !== 'EN');

    if (needsAttention) {
      summaryByLang[det.lang] = (summaryByLang[det.lang] || 0) + 1;
      items.push({
        label: sec.label,
        hasFr,
        hasEn,
        lang: det.lang,
        scores: `FR=${det.fr} EN=${det.en} NL=${det.nl}`,
        sample: comment.replace(/\s+/g, ' ').slice(0, 110),
      });
    }
  }

  if (items.length > 0) {
    perFile.push({ file, items });
  }
}

console.log(`Doorzochte .rrs-bestanden: ${files.length}`);
console.log(`Bestanden met ontbrekende comment_FR / comment_EN bij gevuld comment=: ${perFile.length}`);
console.log('Telling op vermoedelijke taal:', summaryByLang);
console.log('');

for (const entry of perFile) {
  console.log(`=== ${entry.file} (${entry.items.length} borden) ===`);
  for (const item of entry.items.slice(0, 5)) {
    console.log(`  [${item.label}] taal=${item.lang} (${item.scores}) | FR=${item.hasFr} EN=${item.hasEn}`);
    console.log(`    "${item.sample}"`);
  }
  if (entry.items.length > 5) {
    console.log(`  ... en nog ${entry.items.length - 5} meer in dit bestand`);
  }
}