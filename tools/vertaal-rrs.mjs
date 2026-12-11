#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_BATCH_SIZE = 40;
const MAX_BATCH_SIZE = 40;
const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 4;
const BASE_BACKOFF_MS = 1500;

// Oude .rrs kleurcodes -> bridgesymbolen
const SUIT_MAP = new Map([
  ["$", "♠"],
  ["#", "♥"],
  ["@", "♦"],
  ["!", "♣"],
]);

function normalizeSuitSymbols(text) {
  if (!text) return "";
  return String(text).replace(/[$#@!]/g, (ch) => SUIT_MAP.get(ch) ?? ch);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt) {
  const exp = BASE_BACKOFF_MS * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 400);
  return Math.min(exp + jitter, 15000);
}

async function loadDotEnvIfPresent() {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "..", ".env"),
  ];
  for (const envPath of candidates) {
    try {
      const content = await fs.readFile(envPath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
      break;
    } catch {
      // Negeer als .env ontbreekt op deze locatie
    }
  }
}

function parseArgs(argv) {
  let targetPath = "../toernooien";
  let force = false;
  let fixFr = false;
  let batchSize = DEFAULT_BATCH_SIZE;
  let modelOverride = null;

  const args = argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--force") {
      force = true;
    } else if (arg === "--fix-fr") {
      fixFr = true;
    } else if (arg.startsWith("--batch-size=")) {
      const parsed = Number.parseInt(arg.split("=", 2)[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        batchSize = Math.min(parsed, MAX_BATCH_SIZE);
      }
    } else if (arg.startsWith("--model=")) {
      const val = arg.split("=", 2)[1]?.trim();
      if (val) modelOverride = val;
    } else if (arg === "--model" && i + 1 < args.length) {
      const val = args[i + 1]?.trim();
      if (val && !val.startsWith("-")) {
        modelOverride = val;
        i++;
      }
    } else if (!arg.startsWith("-")) {
      targetPath = arg;
    }
  }

  const model = modelOverride || process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return { targetPath, force, fixFr, batchSize, model };
}

async function collectRrsFiles(targetPath) {
  const absTarget = path.resolve(process.cwd(), targetPath);
  const stat = await fs.stat(absTarget);
  if (stat.isFile()) {
    return absTarget.endsWith(".rrs") ? [absTarget] : [];
  }
  const entries = await fs.readdir(absTarget, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(absTarget, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectRrsFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith(".rrs")) {
      files.push(full);
    }
  }
  files.sort();
  return files;
}

/**
 * Eenvoudige regel-/blokparser voor .rrs-bestanden.
 * Ondersteunt zowel `KEY=VALUE` regels als meerregelige blokken.
 */
function parseRrsBlocks(content) {
  const lineBreak = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);

  const boards = [];
  let current = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isBoardStart =
      /^(Board|Donne|Deal|Spel)\s*[=:]/i.test(line.trim()) ||
      /^\[Board\b/i.test(line.trim());

    if (isBoardStart && current.length > 0) {
      boards.push(current);
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    boards.push(current);
  }

  return { lineBreak, boards };
}

function extractField(boardLines, fieldName) {
  const prefix = `${fieldName}=`;
  for (let i = 0; i < boardLines.length; i++) {
    if (boardLines[i].startsWith(prefix)) {
      let value = boardLines[i].slice(prefix.length);
      let j = i + 1;
      const extra = [];
      while (j < boardLines.length && !/^[A-Za-z0-9_]+=(.*)$/.test(boardLines[j])) {
        extra.push(boardLines[j]);
        j++;
      }
      if (extra.length > 0) {
        value = [value, ...extra].join("\n");
      }
      return {
        value,
        startIndex: i,
        endIndex: j - 1,
      };
    }
  }
  return null;
}

function setField(boardLines, fieldName, newValue) {
  const sanitized = normalizeSuitSymbols(newValue);
  const existing = extractField(boardLines, fieldName);
  if (existing) {
    const replacement = [`${fieldName}=${sanitized}`];
    boardLines.splice(
      existing.startIndex,
      existing.endIndex - existing.startIndex + 1,
      ...replacement
    );
  } else {
    const frInfo = extractField(boardLines, "comment_FR");
    const insertAt = frInfo ? frInfo.endIndex + 1 : boardLines.length;
    boardLines.splice(insertAt, 0, `${fieldName}=${sanitized}`);
  }
}

function extractJsonArray(rawText) {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const startIdx = candidate.indexOf("[");
  const endIdx = candidate.lastIndexOf("]");
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error("Geen geldige JSON-array gevonden in modelrespons.");
  }
  const jsonSlice = candidate.slice(startIdx, endIdx + 1);
  const parsed = JSON.parse(jsonSlice);
  if (!Array.isArray(parsed)) {
    throw new Error("Geparste JSON is geen array.");
  }
  return parsed;
}

async function fetchGeminiWithRetry(url, payload, contextLabel) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        return res.json();
      }

      const errText = await res.text();
      const err = new Error(`Gemini API-fout (${res.status}): ${errText}`);
      err.status = res.status;

      if (RETRYABLE_STATUS.has(res.status) && attempt < MAX_RETRIES) {
        const delayMs = computeBackoffMs(attempt);
        console.warn(
          `${contextLabel}: HTTP ${res.status} (${attempt + 1}/${MAX_RETRIES}). Nieuwe poging over ${delayMs} ms...`
        );
        await sleep(delayMs);
        continue;
      }

      throw err;
    } catch (err) {
      const isNetworkError =
        err && typeof err.status !== "number" && !(err instanceof SyntaxError);
      if (isNetworkError && attempt < MAX_RETRIES) {
        const delayMs = computeBackoffMs(attempt);
        console.warn(
          `${contextLabel}: netwerkfout (${err.message}, poging ${attempt + 1}/${MAX_RETRIES}). Nieuwe poging over ${delayMs} ms...`
        );
        await sleep(delayMs);
        continue;
      }
      throw err;
    }
  }
}

function parseRowsToResultMap(rows, items) {
  const resultMap = new Map();
  const validRows = rows.filter(
    (row) =>
      row &&
      typeof row.id === "string" &&
      typeof row.nl === "string" &&
      typeof row.en === "string"
  );

  for (const row of validRows) {
    resultMap.set(row.id, {
      nl: normalizeSuitSymbols(row.nl.trim()),
      en: normalizeSuitSymbols(row.en.trim()),
    });
  }

  // Fallback bij een batch van exact 1 item als het model een afwijkende id (zoals board_33) teruggeeft
  if (items.length === 1 && !resultMap.has(items[0].id) && validRows.length === 1) {
    const onlyRow = validRows[0];
    resultMap.set(items[0].id, {
      nl: normalizeSuitSymbols(onlyRow.nl.trim()),
      en: normalizeSuitSymbols(onlyRow.en.trim()),
    });
  }

  return resultMap;
}

async function callGeminiBatch(apiKey, model, items) {
  const systemInstruction = [
    "Je bent een ervaren bridge-vertaler en -analist.",
    "Vertaal Franse bridge-analyses (comment_FR) naar:",
    "1) 'nl': idiomatisch Nederlands bridge-jargon (gebruik Heer, Vrouw, Boer, SA, introeven, snit; behoud kleursymbolen ♠, ♥, ♦, ♣).",
    "2) 'en': natuurlijk Engels bridge-jargon (met kleursymbolen ♠, ♥, ♦, ♣).",
    "Geef UITSLUITEND een geldige JSON-array terug met objecten in de vorm:",
    '[{"id":"...","nl":"...","en":"..."}]',
    "Behoud exact dezelfde 'id' als in de invoer en laat geen items weg.",
  ].join("\n");

  const payload = {
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: JSON.stringify(
              items.map((it) => ({
                id: it.id,
                comment_FR: it.commentFr,
              }))
            ),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.15,
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { type: "STRING" },
            nl: { type: "STRING" },
            en: { type: "STRING" },
          },
          required: ["id", "nl", "en"],
        },
      },
    },
  };

  const baseEndpoint = "https://generativelanguage.googleapis.com/v1beta/models";
  const url = `${baseEndpoint}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const data = await fetchGeminiWithRetry(
    url,
    payload,
    `Model ${model} (${items.length} item(s))`
  );

  const textOut =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") ?? "";

  const rows = extractJsonArray(textOut);
  const resultMap = parseRowsToResultMap(rows, items);

  const missing = items.filter((it) => !resultMap.has(it.id));
  if (missing.length > 0) {
    throw new Error(
      `Batch mist ${missing.length} vertaling(en): ${missing.map((m) => m.id).join(", ")}`
    );
  }

  return resultMap;
}

async function callSingleItemWithRetry(apiKey, model, singleItem) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const resMap = await callGeminiBatch(apiKey, model, [singleItem]);
      const val = resMap.get(singleItem.id);
      if (val) return val;
      lastErr = new Error(`Geen vertaling ontvangen voor ${singleItem.id}`);
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        const delayMs = computeBackoffMs(attempt);
        await sleep(delayMs);
      }
    }
  }
  throw lastErr || new Error(`Individuele vertaling mislukt voor ${singleItem.id}`);
}

async function translateItemsWithFallback(apiKey, model, items, batchSize) {
  const effectiveBatchSize = Math.min(batchSize || DEFAULT_BATCH_SIZE, MAX_BATCH_SIZE);
  const translations = new Map();

  for (let i = 0; i < items.length; i += effectiveBatchSize) {
    const batch = items.slice(i, i + effectiveBatchSize);
    try {
      const batchResult = await callGeminiBatch(apiKey, model, batch);
      for (const [id, val] of batchResult.entries()) {
        translations.set(id, val);
      }
    } catch (err) {
      console.warn(
        `Batch van ${batch.length} spellen mislukt (${err.message}). Fallback per spel wordt gebruikt...`
      );
      for (const singleItem of batch) {
        const val = await callSingleItemWithRetry(apiKey, model, singleItem);
        translations.set(singleItem.id, val);
      }
    }
  }

  return translations;
}

async function processFile(filePath, opts, apiKey) {
  const original = await fs.readFile(filePath, "utf8");
  const { lineBreak, boards } = parseRrsBlocks(original);

  let changed = false;
  const pending = [];

  boards.forEach((boardLines, idx) => {
    const frField = extractField(boardLines, "comment_FR");
    if (!frField) return;

    const normalizedFr = normalizeSuitSymbols(frField.value);
    if (normalizedFr !== frField.value) {
      setField(boardLines, "comment_FR", normalizedFr);
      changed = true;
    }

    const nlField = extractField(boardLines, "comment_NL");
    const enField = extractField(boardLines, "comment_EN");

    if (nlField) {
      const normNl = normalizeSuitSymbols(nlField.value);
      if (normNl !== nlField.value) {
        setField(boardLines, "comment_NL", normNl);
        changed = true;
      }
    }
    if (enField) {
      const normEn = normalizeSuitSymbols(enField.value);
      if (normEn !== enField.value) {
        setField(boardLines, "comment_EN", normEn);
        changed = true;
      }
    }

    if (opts.fixFr) return;

    const hasBoth =
      Boolean(nlField && nlField.value.trim()) &&
      Boolean(enField && enField.value.trim());

    if (opts.force || !hasBoth) {
      if (normalizedFr.trim()) {
        pending.push({
          id: `board_${idx + 1}`,
          boardIndex: idx,
          commentFr: normalizedFr,
        });
      }
    }
  });

  if (!opts.fixFr && pending.length > 0) {
    const translated = await translateItemsWithFallback(
      apiKey,
      opts.model,
      pending,
      opts.batchSize
    );
    for (const item of pending) {
      const res = translated.get(item.id);
      if (res) {
        setField(boards[item.boardIndex], "comment_NL", res.nl);
        setField(boards[item.boardIndex], "comment_EN", res.en);
        changed = true;
      }
    }
  }

  if (changed) {
    const updated = boards.map((b) => b.join(lineBreak)).join(lineBreak);
    await fs.writeFile(filePath, updated, "utf8");
  }

  return {
    filePath,
    translatedCount: opts.fixFr ? 0 : pending.length,
    changed,
  };
}

async function main() {
  await loadDotEnvIfPresent();
  const opts = parseArgs(process.argv);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!opts.fixFr && !apiKey) {
    console.error("Fout: GEMINI_API_KEY ontbreekt in omgeving of .env.");
    process.exit(1);
  }

  const files = await collectRrsFiles(opts.targetPath);
  if (files.length === 0) {
    console.log(`Geen .rrs-bestanden gevonden voor: ${opts.targetPath}`);
    return;
  }

  let totalTranslated = 0;
  for (const file of files) {
    const summary = await processFile(file, opts, apiKey);
    totalTranslated += summary.translatedCount;
    console.log(
      `${path.basename(file)}: ${
        opts.fixFr
          ? "alleen FR-symbolen opgeschoond"
          : `${summary.translatedCount} spel(len) vertaald`
      }${summary.changed ? " (opgeslagen)" : ""}`
    );
  }

  if (!opts.fixFr) {
    console.log(
      `Klaar. Totaal vertaalde spellen: ${totalTranslated} (model: ${opts.model}, max/standaard batchgrootte: ${Math.min(
        opts.batchSize,
        MAX_BATCH_SIZE
      )}).`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
