import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractSectieB, isInSync } from './sectieB';
import {
  parseRecord,
  validateRecords,
  renderSessionsTable,
  replaceGenerated,
  SessionRecord,
} from './sessions';

const PROTOCOL_REL_PATH = 'docs/protocol/PROTOCOL.md';
const SECTIE_B_REL_PATH = 'docs/ai-studio/SECTIE_B.md';
const SESSIONS_DIR_REL_PATH = 'docs/sessions';
const SESSIONS_LOG_REL_PATH = 'docs/log/SESSIONS.md';

function resolveRepoPath(relPath: string): string {
  return path.resolve(process.cwd(), relPath);
}

function run(): void {
  const args = process.argv.slice(2);
  const isCheckMode = args.includes('--check');

  const protocolPath = resolveRepoPath(PROTOCOL_REL_PATH);
  const sectieBPath = resolveRepoPath(SECTIE_B_REL_PATH);
  const sessionsDirPath = resolveRepoPath(SESSIONS_DIR_REL_PATH);
  const sessionsLogPath = resolveRepoPath(SESSIONS_LOG_REL_PATH);

  // 1. Verificatie / Extractie Sectie B
  if (!fs.existsSync(protocolPath)) {
    console.error(`[docs] Fout: Bronbestand "${PROTOCOL_REL_PATH}" niet gevonden.`);
    process.exit(1);
  }

  const protocolContent = fs.readFileSync(protocolPath, 'utf8');
  let extractedSectieB: string;
  try {
    extractedSectieB = extractSectieB(protocolContent);
  } catch (err) {
    console.error(
      `[docs] Fout tijdens extractie uit "${PROTOCOL_REL_PATH}":`,
      err instanceof Error ? err.message : err
    );
    process.exit(1);
  }

  // 2. Verificatie / Extractie Sessierecords
  if (!fs.existsSync(sessionsDirPath)) {
    console.error(`[docs] Fout: Map "${SESSIONS_DIR_REL_PATH}" niet gevonden.`);
    process.exit(1);
  }

  const sessionEntries = fs.readdirSync(sessionsDirPath);
  for (const entry of sessionEntries) {
    if (!/^S\d{3}\.md$/.test(entry)) {
      console.error(
        `[docs] Fout: Ongeldige bestandsnaam "${entry}" in "${SESSIONS_DIR_REL_PATH}". Verwacht formaat "S###.md".`
      );
      process.exit(1);
    }
  }

  const records: SessionRecord[] = [];
  for (const entry of sessionEntries) {
    const fullPath = path.join(sessionsDirPath, entry);
    const content = fs.readFileSync(fullPath, 'utf8');
    try {
      const rec = parseRecord(content, entry);
      records.push(rec);
    } catch (err) {
      console.error(`[docs] Fout bij parsen van "${entry}":`, err instanceof Error ? err.message : err);
      process.exit(1);
    }
  }

  const validationErrors = validateRecords(records);
  if (validationErrors.length > 0) {
    console.error(`[docs] Fout bij valideren van sessierecords:\n${validationErrors.join('\n')}`);
    process.exit(1);
  }

  if (!fs.existsSync(sessionsLogPath)) {
    console.error(`[docs] Fout: Sessielogbestand "${SESSIONS_LOG_REL_PATH}" niet gevonden.`);
    process.exit(1);
  }

  const currentSessionsLog = fs.readFileSync(sessionsLogPath, 'utf8');
  let updatedSessionsLog: string;
  try {
    const table = renderSessionsTable(records);
    updatedSessionsLog = replaceGenerated(currentSessionsLog, table);
  } catch (err) {
    console.error(`[docs] Fout bij samenstellen van sessietabel:`, err instanceof Error ? err.message : err);
    process.exit(1);
  }

  // 3. Modus: Check of Generatie
  if (isCheckMode) {
    // Check SECTIE_B
    if (!fs.existsSync(sectieBPath)) {
      console.error(`[docs:check] Fout: Doelbestand "${SECTIE_B_REL_PATH}" bestaat niet.`);
      process.exit(1);
    }
    const currentSectieB = fs.readFileSync(sectieBPath, 'utf8');
    if (!isInSync(protocolContent, currentSectieB)) {
      console.error(
        `[docs:check] Fout: "${SECTIE_B_REL_PATH}" is niet in sync met "${PROTOCOL_REL_PATH}".\nVoer "npm run docs" uit om het bestand opnieuw te genereren.`
      );
      process.exit(1);
    }

    // Check SESSIONS.md
    const normCurrent = currentSessionsLog.replace(/\r\n/g, '\n').trim();
    const normUpdated = updatedSessionsLog.replace(/\r\n/g, '\n').trim();
    if (normCurrent !== normUpdated) {
      console.error(
        `[docs:check] Fout: "${SESSIONS_LOG_REL_PATH}" is niet in sync met de records in "${SESSIONS_DIR_REL_PATH}".\nVoer "npm run docs" uit om het bestand opnieuw te genereren.`
      );
      process.exit(1);
    }

    console.log(`[docs:check] OK: "${SECTIE_B_REL_PATH}" en "${SESSIONS_LOG_REL_PATH}" zijn exact in sync.`);
    process.exit(0);
  }

  // Generatie-modus:
  // Schrijf SECTIE_B.md
  fs.mkdirSync(path.dirname(sectieBPath), { recursive: true });
  fs.writeFileSync(sectieBPath, extractedSectieB, 'utf8');
  console.log(`[docs] Succesvol gegenereerd: "${SECTIE_B_REL_PATH}".`);

  // Schrijf SESSIONS.md
  fs.writeFileSync(sessionsLogPath, updatedSessionsLog, 'utf8');
  console.log(`[docs] Succesvol gegenereerd: "${SESSIONS_LOG_REL_PATH}".`);
}

run();
