import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const perBlock = args.includes('--per-block');
const targetDir = args.find((a) => !a.startsWith('--')) || '.';

// Herkenning van Franse bridge- en algemene woorden + diakritische tekens
const FRENCH_WORDS_RE =
  /\b(entame|impasse|lev[ée]es?|atouts?|d[ée]clarant|mort|chelem|manche|d[ée]fausse[rs]?|coupe[rs]?|affranchi[rs]?|reprise[rs]?|flanc|chute|contrat|vuln[ée]rable|donneur|ench[èe]res?|passe|contre|surcontre|sans[- ]atout|pique|c[œo]ur|carreau|tr[èe]fle|les|des|aux|une?|dans|avec|pour|sur|par|mais|donc|car|qui|que|quoi|dont|o[ùu]|est|sont|fait|peut|doit|faut|bien|mal|trop|tr[èe]s|apr[èe]s|avant|sous|vers|chez|entre)\b/i;

const FRENCH_ACCENTS_RE = /[éèêëàâçùûüôîïœæ]/i;

function isFrenchText(text) {
  const cleaned = text.trim();
  if (!cleaned) return false;

  const wordMatches = cleaned.match(new RegExp(FRENCH_WORDS_RE.source, 'gi')) || [];
  const hasAccents = FRENCH_ACCENTS_RE.test(cleaned);

  // Minimaal 2 Franse woorden, of 1 Frans woord + Frans accentteken
  if (wordMatches.length >= 2) return true;
  if (wordMatches.length >= 1 && hasAccents) return true;

  return false;
}

function collectRrsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRrsFiles(fullPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.rrs')) {
      results.push(fullPath);
    }
  }
  return results;
}

function processLines(lines, eol) {
  const hasLangComment = lines.some((l) => /^\s*comment_(FR|EN|NL)\s*=/i.test(l));
  if (hasLangComment) return { changed: false, lines, matches: [] };

  let changed = false;
  const matches = [];
  const out = [];

  for (const line of lines) {
    out.push(line);
    const m = line.match(/^(\s*)comment\s*=(.*)$/i);
    if (m) {
      const indent = m[1];
      const value = m[2];
      if (isFrenchText(value)) {
        out.push(`${indent}comment_FR=${value}`);
        changed = true;
        matches.push(value.trim());
      }
    }
  }

  return { changed, lines: out, matches };
}

function processFileContent(content) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const allLines = content.split(/\r?\n/);

  if (!perBlock) {
    const res = processLines(allLines, eol);
    return {
      changed: res.changed,
      newContent: res.lines.join(eol),
      matches: res.matches,
    };
  }

  // Per-blok modus: splitst op lege regels of [sectie]-koppen
  const blocks = [];
  let current = [];
  for (const line of allLines) {
    if ((line.trim() === '' || /^\[.*\]$/.test(line.trim())) && current.length > 0) {
      blocks.push(current);
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) blocks.push(current);

  let anyChanged = false;
  const allMatches = [];
  const processedBlocks = blocks.map((blk) => {
    const res = processLines(blk, eol);
    if (res.changed) {
      anyChanged = true;
      allMatches.push(...res.matches);
    }
    return res.lines;
  });

  return {
    changed: anyChanged,
    newContent: processedBlocks.flat().join(eol),
    matches: allMatches,
  };
}

const files = collectRrsFiles(targetDir);
let matchedFiles = 0;
let matchedComments = 0;

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const { changed, newContent, matches } = processFileContent(raw);
  if (!changed) continue;

  matchedFiles++;
  matchedComments += matches.length;
  console.log(`${apply ? '[AANGEPAST]' : '[DRY-RUN] '} ${file} (${matches.length}x)`);
  for (const sample of matches.slice(0, 3)) {
    console.log(`   -> ${sample.slice(0, 90)}${sample.length > 90 ? '...' : ''}`);
  }

  if (apply) {
    fs.writeFileSync(file, newContent, 'utf8');
  }
}

console.log('\nSamenvatting:');
console.log(`- Gescande .rrs bestanden : ${files.length}`);
console.log(`- Geraakte bestanden       : ${matchedFiles}`);
console.log(`- Toegevoegde comment_FR : ${matchedComments}`);
if (!apply && matchedFiles > 0) {
  console.log('\nDraai opnieuw met --apply om deze wijzigingen daadwerkelijk weg te schrijven.');
}