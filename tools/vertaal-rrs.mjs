#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

// --- 1. Laad GEMINI_API_KEY uit .env indien nog niet in process.env ---
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env'));
loadEnvFile(path.resolve(import.meta.dirname, '../.env'));

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_TRANSLATE_MODEL || 'gemini-3.1-flash-lite';
//const MODEL = process.env.GEMINI_TRANSLATE_MODEL || 'gemini-3.8-flash';
const DELAY_MS = Number(process.env.TRANSLATE_DELAY_MS || 450);

// --- 2. Voorbewerking van Franse .rrs-commentaren ---
function preprocessFrenchComment(raw) {
  if (!raw) return '';

  // Verwijder carriage returns (\r) en afsluitende ^-tekens aan het einde van de regel
  let text = String(raw).replace(/\r/g, '').replace(/\^+$/, '').trim();

  // Herstel bekende .rrs-coderingen voor œ / Œ en spatie/interpunctie-restjes
  text = text
    .replace(/C<9c>ur/gi, 'cœur')
    .replace(/<9c>/g, 'œ')
    .replace(/<8c>/g, 'Œ');

  // Vervang .rrs-kleursymbolen:
  // $ -> ♠, # of > -> ♥, @ of < -> ♦, ! -> ♣ (bij kaart-/biednotatie of "un !" / "le !")
  text = text
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/([1-7]|(?:\b[ARDV10]{1,2}))!/g, '$1♣')
    .replace(/(?:\b(?:un|le|la|du)\s+)!(?=\s|$|[.,;?!^])/gi, (m) =>
      m.replace(/!$/, '♣')
    )
    .replace(/([1-7])>/g, '$1♥')
    .replace(/([1-7])</g, '$1♦');

  return text;
}

function countCarets(str) {
  return (String(str || '').match(/\^/g) || []).length;
}

function alignCaretCount(translatedText, expectedCarets) {
  let result = String(translatedText || '')
    .replace(/\r/g, '')
    .replace(/\n+/g, '^')
    .replace(/\^{2,}/g, '^')
    .replace(/^\^+|\^+$/g, '')
    .trim();

  if (expectedCarets <= 0) {
    return result.replace(/\^+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  const currentCarets = countCarets(result);
  if (currentCarets === expectedCarets) {
    return result;
  }

  // Als het model minder ^ heeft geplaatst, vul dan ontbrekende ^ aan op zins-/puntgrenzen
  if (currentCarets < expectedCarets) {
    const needed = expectedCarets - currentCarets;
    let added = 0;
    result = result.replace(/([.!?])\s+(?=[A-Z♠♥♦♣])/g, (match, punct) => {
      if (added < needed) {
        added++;
        return `${punct}^`;
      }
      return match;
    });
    while (countCarets(result) < expectedCarets) {
      result += '^';
    }
  }

  // Als het model te veel ^ heeft geplaatst, voeg overtollige ^ samen
  while (countCarets(result) > expectedCarets) {
    result = result.replace(/\^(?!.*\^)/, ' ');
  }

  return result.replace(/\s{2,}/g, ' ').trim();
}

function finalizeRrsComment(text, lang = 'nl', expectedCarets = null) {
  if (!text) return '';
  let cleaned = String(text)
    .replace(/\r/g, '')
    .replace(/\^{2,}/g, '^')
    .replace(/^\^+|\^+$/g, '')
    .trim();

  if (typeof expectedCarets === 'number') {
    cleaned = alignCaretCount(cleaned, expectedCarets);
  } else {
    cleaned = cleaned.replace(/\r?\n+/g, '^').replace(/\^{2,}/g, '^');
  }

  const normalized =
    lang === 'en'
      ? cleaned.replace(/\b([1-7])SA\b/g, '$1NT')
      : cleaned.replace(/\b([1-7])NT\b/g, '$1SA');

  return normalized ? `${normalized}^^` : '';
}

function formatCleanedFrenchComment(rawFr) {
  const prepared = preprocessFrenchComment(rawFr);
  return finalizeRrsComment(prepared, 'fr');
}

function auditDutchTranslation(nlText) {
  const issues = [];
  const plain = String(nlText || '').replace(/\^+$/g, '');

  if (/<[0-9a-fA-F]{2}>/.test(plain)) {
    issues.push('resterende hex/codering zoals <9c>');
  }
  if (/pour cardiaque/i.test(plain)) {
    issues.push('letterlijke vertaling "pour cardiaque"');
  }
  if (/\b(sans majeure|jeu régulier|enchère|déclarant|levée|levées|trèfle|trèfles|carreau|carreaux|pique|piques|cœur|coeurs|impasse|chute|acceptée|proposition)\b/i.test(plain)) {
    issues.push('mogelijk onvertaalde Franse termen/zinnen');
  }

  return issues;
}

// --- 3. Ko Vijn Jargon-instructie + Gemini aanroep ---
const SYSTEM_INSTRUCTION = `Je bent een deskundige bridge-vertaler. Je vertaalt Franse bridge-spelanalyses (uit .rrs-toernooibestanden) volledig naar natuurlijk, idiomatisch Nederlands bridge-jargon én natuurlijk Engels bridge-jargon.

STRIKTE REGELS VOOR VERTALING & OPMAAK:
1. Vertaal ALLES volledig naar het Nederlands ("nl") en het Engels ("en"). Laat NOOIT hele Franse zinnen of Franse biedverklaringen onvertaald staan in "nl" (bijv. vertaal "sans majeure quatrième, pas forcément un jeu régulier" als "zonder vierkaart hoge kleur, niet per se een regelmatige hand", en "Proposition acceptée !" als "Voorstel geaccepteerd !").
2. Het teken "^" staat voor een regel-/alineascheiding. Behoud het exacte aantal en de positie van alle "^"-tekens in zowel "nl" als "en"! Voeg géén extra enters toe en sluit zelf niet af met "^^".
3. Gebruik voor kaartkleuren de symbolen ♠, ♥, ♦, ♣ (zoals 2♣, 4♠, 4♥, 5♦).
4. In het Nederlands gebruik je "SA" voor Sans Atout (bijv. 3SA) en in het Engels "NT" (bijv. 3NT).
5. Vermijd letterlijke vertalingen zoals "pour cardiaque" (gebruik "voor harten" / "harten-dwang").
6. Geef UITSLUITEND geldig JSON terug met exact de sleutels "nl" en "en".

VERPLICHT NEDERLANDS BRIDGE-JARGON (Ko Vijn woordenlijst):
- atout: troef
- chicane: renonce
- partage: zitsel
- Majeur: hoge kleur
- Mineur: lage kleur
- carreau / carreaux: ruiten
- trèfle / trèfles: klaveren
- pique / piques: schoppen
- coeur / coeurs / Cœur: harten
- les As: de Azen
- Dame: Vrouw
- Valet: Boer
- Roi / Rois: Heer / Heren (NOOIT Koning!)
- As / Roi / Dame / Valet de Pique: Schoppen Aas / Schoppen Heer / Schoppen Vrouw / Schoppen Boer (en analoog voor Harten, Ruiten, Klaver)
- Dame / Roi / As / Valet d'atout: troefvrouw / troefheer / troef Aas / troefboer
- manoeuvre: speelwijze
- jouer coupe et défausse / coupe et défausse: in de dubbelrenonce spelen / in de dubbelrenonce
- rectifier le compte: to rectify the count (of het tellen corrigeren)
- tenue: bezit
- couper / coupé: introeven / ingetroefd (gebruik introeven in plaats van couperen; voor aftroeven: troeven trekken / atouts purger = de troeven trekken)
- duquer / duqué: uitduiken / uitgedoken
- couper maître: hoog troeven
- valoriser un atout: een troef laten promoveren
- coup à blanc: uit beide handen een kleintje spelen
- impasse / l'impasse: snit / de snit
- squeeze / squeezé: dwang / gedwongen
- Spoutnik: Negatief doublet
- un gros: een goede
- clé: keycard
- forcing: forcing (blijft forcing)
- chelem: slem
- Est: Oost (Nord = Noord, Sud = Zuid, Ouest = West)
- déclarant: leider (le mort = de dummy)
- entame / entamer: uitkomst / uitkomen
- contrat chute / chuter: het contract gaat down / down gaan
- levée / levées / plis: slag / slagen
- défausser: bijspelen / weggooien (afhankelijk van context; een verliezer weggooien)
- affranchir: vrijmaken
- contre-attaquer / retour: naspelen / nagespeelde kleur
- plonger: opstappen (bijv. met de Heer opstappen)
- laisser filer: laten lopen`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function translateFrenchToNlAndEn(frenchRaw) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY niet gevonden in .env of environment.');
  }
  const prepared = preprocessFrenchComment(frenchRaw);
  if (!prepared) return { nl: '', en: '', fr: '', warnings: [] };

  const expectedCarets = countCarets(prepared);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    MODEL
  )}:generateContent?key=${encodeURIComponent(API_KEY)}`;

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Vertaal deze Franse bridge-analyse volledig naar natuurlijk Nederlands ("nl") en Engels ("en") volgens alle regels. Behoud exact ${expectedCarets} "^"-tekens:\n\n${prepared}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          nl: { type: 'STRING' },
          en: { type: 'STRING' },
        },
        required: ['nl', 'en'],
      },
    },
  };

  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.status === 429 || res.status >= 500) {
      const waitMs = attempt * 4000;
      console.warn(`⏳ Rate limit / serverstatus (${res.status}), wacht ${waitMs / 1000}s...`);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API fout (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      throw new Error('Leeg antwoord van Gemini API');
    }

    const parsed = JSON.parse(rawJson);
    const nl = finalizeRrsComment(parsed.nl, 'nl', expectedCarets);
    const en = finalizeRrsComment(parsed.en, 'en', expectedCarets);
    const fr = finalizeRrsComment(prepared, 'fr', expectedCarets);
    const warnings = auditDutchTranslation(nl);

    return { nl, en, fr, warnings };
  }

  throw new Error('Vertaling mislukt na 5 pogingen door rate-limits.');
}

// --- 4. Verwerk één .rrs-bestand ---
async function processRrsFile(filePath, { force = false, fixFrOnly = false } = {}) {
  const rawContent = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = rawContent.split('\n');

  const hasValidDeal = /^deal=[NESW]:.*[AKQJT2-9]/im.test(rawContent);
  if (!hasValidDeal) {
    console.log(`⏭️  ${path.basename(filePath)}: geen geldige kaartverdelingen gevonden, overgeslagen.`);
    return;
  }

  const outputLines = [];
  let i = 0;
  let translatedCount = 0;
  let fixedFrCount = 0;
  let skippedCount = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!/^\[Board\s+\d+\]/i.test(line.trim())) {
      outputLines.push(line);
      i++;
      continue;
    }

    const blockLines = [line];
    i++;
    while (i < lines.length && !/^\[Board\s+\d+\]/i.test(lines[i].trim())) {
      blockLines.push(lines[i]);
      i++;
    }

    let commentFr = '';
    let commentNl = '';
    let commentEn = '';
    let frLineIdx = -1;

    for (let idx = 0; idx < blockLines.length; idx++) {
      const bLine = blockLines[idx];
      if (/^comment_FR=/i.test(bLine)) {
        commentFr = bLine.slice(bLine.indexOf('=') + 1);
        frLineIdx = idx;
      } else if (/^comment_NL=/i.test(bLine)) {
        commentNl = bLine.slice(bLine.indexOf('=') + 1);
      } else if (/^comment_EN=/i.test(bLine)) {
        commentEn = bLine.slice(bLine.indexOf('=') + 1);
      }
    }

    const hasFrText = commentFr.replace(/\^|\r/g, '').trim().length > 0;
    const cleanedFr = hasFrText ? formatCleanedFrenchComment(commentFr) : commentFr;
    const frChanged = frLineIdx !== -1 && cleanedFr !== commentFr;

    if (fixFrOnly) {
      if (frChanged) {
        const updatedBlock = blockLines.map((bLine, idx) =>
          idx === frLineIdx ? `comment_FR=${cleanedFr}` : bLine
        );
        outputLines.push(...updatedBlock);
        fixedFrCount++;
      } else {
        skippedCount++;
        outputLines.push(...blockLines);
      }
      continue;
    }

    const alreadyDone =
      !force &&
      commentNl.replace(/\^|\r/g, '').trim().length > 0 &&
      commentEn.replace(/\^|\r/g, '').trim().length > 0;

    if (!hasFrText || alreadyDone) {
      if (frChanged) {
        const updatedBlock = blockLines.map((bLine, idx) =>
          idx === frLineIdx ? `comment_FR=${cleanedFr}` : bLine
        );
        outputLines.push(...updatedBlock);
        fixedFrCount++;
      } else {
        skippedCount++;
        outputLines.push(...blockLines);
      }
      continue;
    }

    const boardHeader = blockLines[0].trim();
    process.stdout.write(`  🔄 ${path.basename(filePath)} ${boardHeader}... `);
    const { nl, en, fr, warnings } = await translateFrenchToNlAndEn(commentFr);
    console.log('✓');
    if (warnings.length > 0) {
      console.warn(`     ⚠️  Let op (${boardHeader}): ${warnings.join('; ')}`);
    }

    const updatedBlock = [];
    let inserted = false;
    for (let idx = 0; idx < blockLines.length; idx++) {
      const bLine = blockLines[idx];
      if (/^comment_(NL|EN)=/i.test(bLine)) continue;
      if (idx === frLineIdx) {
        updatedBlock.push(`comment_FR=${fr}`);
        updatedBlock.push(`comment_NL=${nl}`);
        updatedBlock.push(`comment_EN=${en}`);
        inserted = true;
      } else {
        updatedBlock.push(bLine);
      }
    }
    if (!inserted && frLineIdx === -1) {
      updatedBlock.push(`comment_NL=${nl}`);
      updatedBlock.push(`comment_EN=${en}`);
    }

    outputLines.push(...updatedBlock);
    translatedCount++;

    fs.writeFileSync(filePath, outputLines.concat(lines.slice(i)).join('\r\n'), 'utf8');
    await sleep(DELAY_MS);
  }

  if (translatedCount > 0 || fixedFrCount > 0) {
    fs.writeFileSync(filePath, outputLines.join('\r\n'), 'utf8');
  }

  if (fixFrOnly) {
    console.log(
      `🧹 ${path.basename(filePath)}: ${fixedFrCount}x comment_FR opgeschoond, ${skippedCount} ongewijzigd.`
    );
  } else {
    console.log(
      `✅ ${path.basename(filePath)}: ${translatedCount} borden vertaald, ${fixedFrCount}x comment_FR opgeschoond, ${skippedCount} overgeslagen.`
    );
  }
}

// --- 5. CLI-aanroep ---
async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const fixFrOnly = args.includes('--fix-fr');
  const targets = args.filter((a) => !a.startsWith('--'));

  if (!fixFrOnly && !API_KEY) {
    console.error('❌ GEMINI_API_KEY niet gevonden in .env of environment.');
    process.exit(1);
  }

  let files = [];
  if (targets.length === 0) {
    const defaultDir = path.resolve(import.meta.dirname, '../toernooien');
    if (fs.existsSync(defaultDir)) {
      files = fs
        .readdirSync(defaultDir)
        .filter((f) => f.toLowerCase().endsWith('.rrs'))
        .sort()
        .map((f) => path.join(defaultDir, f));
    }
  } else {
    for (const t of targets) {
      const resolved = path.resolve(t);
      if (fs.statSync(resolved).isDirectory()) {
        files.push(
          ...fs
            .readdirSync(resolved)
            .filter((f) => f.toLowerCase().endsWith('.rrs'))
            .sort()
            .map((f) => path.join(resolved, f))
        );
      } else {
        files.push(resolved);
      }
    }
  }

  if (files.length === 0) {
    console.log('Geen .rrs-bestanden gevonden.');
    return;
  }

  if (fixFrOnly) {
    console.log(`🧹 Opschonen van comment_FR in ${files.length} bestand(en)...`);
  } else {
    console.log(`🚀 Start vertaling van ${files.length} bestand(en) met model ${MODEL}...`);
  }

  for (const file of files) {
    await processRrsFile(file, { force, fixFrOnly });
  }
  console.log('🎉 Klaar!');
}

main().catch((err) => {
  console.error('❌ Fout:', err.message);
  process.exit(1);
});
