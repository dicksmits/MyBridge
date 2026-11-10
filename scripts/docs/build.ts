import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractSectieB, isInSync } from './sectieB';

const PROTOCOL_REL_PATH = 'docs/protocol/PROTOCOL.md';
const SECTIE_B_REL_PATH = 'docs/ai-studio/SECTIE_B.md';

function resolveRepoPath(relPath: string): string {
  return path.resolve(process.cwd(), relPath);
}

function run(): void {
  const args = process.argv.slice(2);
  const isCheckMode = args.includes('--check');

  const protocolPath = resolveRepoPath(PROTOCOL_REL_PATH);
  const sectieBPath = resolveRepoPath(SECTIE_B_REL_PATH);

  if (!fs.existsSync(protocolPath)) {
    console.error(`[docs:build] Fout: Bronbestand "${PROTOCOL_REL_PATH}" niet gevonden.`);
    process.exit(1);
  }

  const protocolContent = fs.readFileSync(protocolPath, 'utf8');

  let extracted: string;
  try {
    extracted = extractSectieB(protocolContent);
  } catch (err) {
    console.error(`[docs:build] Fout tijdens extractie uit "${PROTOCOL_REL_PATH}":`, err instanceof Error ? err.message : err);
    process.exit(1);
  }

  if (isCheckMode) {
    if (!fs.existsSync(sectieBPath)) {
      console.error(`[docs:check] Fout: Doelbestand "${SECTIE_B_REL_PATH}" bestaat niet.`);
      process.exit(1);
    }
    const currentSectieB = fs.readFileSync(sectieBPath, 'utf8');
    if (!isInSync(protocolContent, currentSectieB)) {
      console.error(
        `[docs:check] Fout: "${SECTIE_B_REL_PATH}" is niet in sync met "${PROTOCOL_REL_PATH}".\nVoer "npm run docs:sectie-b" uit om het bestand opnieuw te genereren.`
      );
      process.exit(1);
    }
    console.log(`[docs:check] OK: "${SECTIE_B_REL_PATH}" is exact in sync met "${PROTOCOL_REL_PATH}".`);
    process.exit(0);
  }

  // Generatie-modus: schrijf SECTIE_B.md zonder extra kopregel of voetregel
  fs.mkdirSync(path.dirname(sectieBPath), { recursive: true });
  fs.writeFileSync(sectieBPath, extracted, 'utf8');
  console.log(`[docs:sectie-b] Succesvol gegenereerd: "${SECTIE_B_REL_PATH}".`);
}

run();
