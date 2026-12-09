import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const perBlock = args.includes('--per-block');
const targetDir = args.find((a) => !a.startsWith('--')) || '.';

const FRENCH_BRIDGE_TERMS_RE =
  /\b(entame[sr]?|impasse[sr]?|lev[ée]es?|atouts?|d[ée]clarant[es]?|flancs?|coupe[rs]?|affranchi[rs]?|reprise[rs]?|chutes?|sans[- ]atout|piques?|c[œo]urs?|carreaux?|tr[èe]fles?|donneurs?|ench[èe]res?|surcontre|chelems?|manches?|d[ée]fausses?)\b/i;

const FRENCH_FUNCTION_WORDS_RE =
  /\b(les|des|aux|dans|avec|pour|sur|mais|donc|car|qui|que|dont|est|sont|fait|faut|tr[èe]s|apr[èe]s|avant|chez|entre|cette|ces|nous|vous|leur|leurs|pas|plus|moins|tout|tous|toute|toutes)\b/i;

const FRENCH_ACCENTS_RE = /[éèêëàâçùûüôîïœæ]/i;

const ENGLISH_SIGNALS_RE =
  /\b(the|and|to|of|his|her|with|from|for|that|this|is|are|was|were|be|have|has|had|switch(?:es)?|beat|trick(?:s)?|ruff|finesse|lead|defense|defence|declarer|dummy|spades?|hearts?|diamonds?|clubs?|notrump|no[- ]trump)\b/i;

function normalizeText(text) {
  return text.trim().replace(/\s+/g, ' ');
}

function isFrenchText(text) {
  const cleaned = normalizeText(text);
  if (!cleaned) return false;

  const hasBridgeTerm = FRENCH_BRIDGE_TERMS_RE.test(cleaned);
  const funcMatches = cleaned.match(new RegExp(FRENCH_FUNCTION_WORDS_RE.source, 'gi')) || [];
  const hasAccents = FRENCH_ACCENTS_RE.test(cleaned);
  const engMatches = cleaned.match(new RegExp(ENGLISH_SIGNALS_RE.source, 'gi')) || [];

  if (hasBridgeTerm && (!engMatches.length || hasAccents)) return true;
  if (hasAccents && funcMatches.length >= 1 && engMatches.length < 2) return true;
  if (funcMatches.length >= 2 && funcMatches.length > engMatches.length) return true;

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

function processLines(lines) {
  const commentValues = lines
    .map((l) => l.match(/^\s*comment\s*=(.*)$/i)?.[1])
    .filter((v) => v !== undefined)
    .map(normalizeText);

  const hasCommentEn = lines.some((l) => /^\s*comment_EN\s*=/i.test(l));
  if (commentValues.length === 0 || !hasCommentEn) {
    return { changed: false, lines, removed: [] };
  }

  let changed = false;
  const removed = [];
  const out = [];

  for (const line of lines) {
    const enMatch = line.match(/^\s*comment_EN\s*=(.*)$/i);
    if (enMatch) {
      const normEn = normalizeText(enMatch[1]);
      const matchesExistingComment = commentValues.includes(normEn);
      if (matchesExistingComment && isFrenchText(normEn)) {
        changed = true;
        removed.push(normEn);
        continue;
      }
    }
    out.push(line);
  }

  return { changed, lines: out, removed };
}

function processFileContent(content) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const allLines = content.split(/\r?\n/);

  if (!perBlock) {
    const res = processLines(allLines);
    return {
      changed: res.changed,
      newContent: res.lines.join(eol),
      removed: res.removed,
    };
  }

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
  const allRemoved = [];
  const processedBlocks = blocks.map((blk) => {
    const res = processLines(blk);
    if (res.changed) {
      anyChanged = true;
      allRemoved.push(...res.removed);
    }
    return res.lines;
  });

  return {
    changed: anyChanged,
    newContent: processedBlocks.flat().join(eol),
    removed: allRemoved,
  };
}

const files = collectRrsFiles(targetDir);
let matchedFiles = 0;
let removedEnLines = 0;

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const { changed, newContent, removed } = processFileContent(raw);
  if (!changed) continue;

  matchedFiles++;
  removedEnLines += removed.length;
  console.log(`${apply ? '[AANGEPAST]' : '[DRY-RUN] '} ${file} (${removed.length}x identieke Franse comment_EN verwijderd)`);
  for (const sample of removed.slice(0, 3)) {
    console.log(`   - ${sample.slice(0, 90)}${sample.length > 90 ? '...' : ''}`);
  }

  if (apply) {
    fs.writeFileSync(file, newContent, 'utf8');
  }
}

console.log('\nSamenvatting:');
console.log(`- Gescande .rrs bestanden       : ${files.length}`);
console.log(`- Geraakte bestanden             : ${matchedFiles}`);
console.log(`- Verwijderde comment_EN regels : ${removedEnLines}`);
if (!apply && matchedFiles > 0) {
  console.log('\nDraai opnieuw met --apply om deze wijzigingen daadwerkelijk weg te schrijven.');
}