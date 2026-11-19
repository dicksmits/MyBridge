/**
 * Sessie 179: Standalone CLI-Lader & Parser-Validator voor Ko Vijn .rrs-bestanden.
 *
 * Grondslag:
 * // Law 78A (Matchpoint scoring) & Law 78B (International Matchpoint scoring)
 * // Law 2 (The Pack - Rank of Cards and Suits)
 *
 * Dit script staat strikt los van de web-UI en server-endpoints van MyBridge,
 * zodat .rrs-toernooibestanden van bridge.vijnberg.nl lokaal kunnen worden opgehaald,
 * opgeslagen en gevalideerd met de MyBridge RRS-parser.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeRrsBytes, parseRrsTournament } from '../src/engine/rrsParser';

export interface VijnbergSimItem {
  filename: string;
  title: string;
}

export interface VijnbergValidationResult {
  success: boolean;
  filename?: string;
  title: string;
  event: string;
  date?: string;
  scoringType: 'matchpoints' | 'imp';
  scoringLabel: 'Paren' | 'Viertallen';
  boardCount: number;
  totalResultRows: number;
  warnings: string[];
}

const DEFAULT_TMP_DIR = '.tmp-vijnberg';
const VIJNBERG_BASE_URL = 'http://bridge.vijnberg.nl/bib';

/**
 * Normaliseert en decodeert veelvoorkomende HTML-entities in toernooititels.
 */
function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&eacute;/gi, 'é')
    .replace(/&egrave;/gi, 'è')
    .replace(/&euml;/gi, 'ë')
    .replace(/&iuml;/gi, 'ï')
    .replace(/&ouml;/gi, 'ö')
    .replace(/&auml;/gi, 'ä')
    .replace(/&uuml;/gi, 'ü')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

/**
 * Parset de beschikbare toernooilijst uit de <select name=sims> dropdown van bib_index.php.
 */
export function parseVijnbergSimsHtml(html: string): VijnbergSimItem[] {
  const items: VijnbergSimItem[] = [];

  // Match het <select name=sims ...>...</select> blok
  const selectRegex = /<select[^>]*name=["']?sims["']?[^>]*>([\s\S]*?)<\/select>/i;
  const selectMatch = selectRegex.exec(html);
  if (!selectMatch) {
    return items;
  }

  const selectContent = selectMatch[1];
  const optionRegex = /<option[^>]*value=["']?([^"'>\s]*)["']?[^>]*>([\s\S]*?)<\/option>/gi;

  let optionMatch: RegExpExecArray | null;
  while ((optionMatch = optionRegex.exec(selectContent)) !== null) {
    const rawVal = optionMatch[1].trim();
    const rawText = optionMatch[2].trim();

    if (!rawVal || rawVal.startsWith('--') || rawVal === '0') {
      continue;
    }

    const title = decodeHtmlEntities(rawText);
    items.push({
      filename: rawVal,
      title: title || rawVal,
    });
  }

  return items;
}

/**
 * Valideert en sanitizet de .rrs bestandsnaam om path traversal te voorkomen.
 */
export function sanitizeRrsFilename(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) {
    throw new Error('Ongeldige bestandsnaam: bestandsnaam mag niet leeg zijn.');
  }

  // Voorkom path traversal en directory separators
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    throw new Error(`Ongeldige bestandsnaam: path-traversal niet toegestaan ("${filename}").`);
  }

  // Alleen veilige bestandsnaamkarakters toestaan
  if (!/^[a-zA-Z0-9_\-.]+$/.test(trimmed)) {
    throw new Error(`Ongeldige bestandsnaam: bevat niet-toegestane tekens ("${filename}").`);
  }

  // Zorg dat de extensie .rrs is
  if (/\.rrs$/i.test(trimmed)) {
    return trimmed.replace(/\.rrs$/i, '.rrs');
  }

  return `${trimmed}.rrs`;
}

/**
 * Bouwt het POST formulier payload voor bib_index.php.
 */
export function buildBibIndexFormData(
  year?: string | number,
  serie?: 'R' | 'E' | string
): URLSearchParams {
  const now = new Date();
  const currentTwoDigitYear = String(now.getFullYear()).slice(-2);
  const formattedYear = year !== undefined && String(year).trim() !== ''
    ? String(year).trim()
    : currentTwoDigitYear;

  const normalizedSerie = (serie ?? 'R').toUpperCase().startsWith('E') ? 'Etr' : 'Rtr';

  const params = new URLSearchParams();
  params.set('jaarlijst', formattedYear);
  params.set('radTr', normalizedSerie);

  return params;
}

/**
 * Valideert een .rrs bestand via de MyBridge toernooiparser en voert integriteitscontroles uit.
 */
export function validateRrsContent(
  input: string | ArrayBuffer | Uint8Array,
  sourceName?: string
): VijnbergValidationResult {
  const tournament = parseRrsTournament(input, {
    id: sourceName ?? 'vijnberg-rrs',
  });

  const warnings: string[] = [];

  for (const board of tournament.boards) {
    const northCards = board.deal.north.length;
    const eastCards = board.deal.east.length;
    const southCards = board.deal.south.length;
    const westCards = board.deal.west.length;
    const totalCards = northCards + eastCards + southCards + westCards;

    if (totalCards !== 52 || northCards !== 13 || eastCards !== 13 || southCards !== 13 || westCards !== 13) {
      warnings.push(
        `Spel ${board.boardNumber}: onvolledige handverdeling (N:${northCards}, O:${eastCards}, Z:${southCards}, W:${westCards}, totaal: ${totalCards}/52 kaarten).`
      );
    }
  }

  const scoringType: 'matchpoints' | 'imp' =
    tournament.scoringType === 'imp' ? 'imp' : 'matchpoints';
  const scoringLabel = scoringType === 'imp' ? 'Viertallen' : 'Paren';

  return {
    success: true,
    filename: sourceName,
    title: tournament.title,
    event: tournament.event,
    date: tournament.date,
    scoringType,
    scoringLabel,
    boardCount: tournament.boards.length,
    totalResultRows: tournament.totalResultRows ?? 0,
    warnings,
  };
}

/**
 * Haalt de toernooilijst op van bridge.vijnberg.nl via POST bib_index.php.
 */
export async function fetchVijnbergList(options?: {
  year?: string | number;
  serie?: 'R' | 'E' | string;
}): Promise<VijnbergSimItem[]> {
  const url = `${VIJNBERG_BASE_URL}/bib_index.php`;
  const body = buildBibIndexFormData(options?.year, options?.serie);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`HTTP fout bij ophalen toernooilijst van ${url}: ${response.status} ${response.statusText}`);
  }

  const buffer = await response.arrayBuffer();
  const html = decodeRrsBytes(buffer);
  return parseVijnbergSimsHtml(html);
}

/**
 * Haalt een specifiek .rrs toernooibestand op van bridge.vijnberg.nl en slaat dit lokaal op.
 */
export async function fetchVijnbergRrs(
  filename: string,
  options?: { outDir?: string }
): Promise<{ filepath: string; buffer: Uint8Array; text: string }> {
  const safeFilename = sanitizeRrsFilename(filename);
  const url = `${VIJNBERG_BASE_URL}/rrs/${safeFilename}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP fout bij ophalen van ${url}: ${response.status} ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = new Uint8Array(arrayBuffer);
  const text = decodeRrsBytes(buffer);

  const targetDir = options?.outDir ?? path.resolve(process.cwd(), DEFAULT_TMP_DIR);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const filepath = path.join(targetDir, safeFilename);
  fs.writeFileSync(filepath, buffer);

  return { filepath, buffer, text };
}

/**
 * Valideert een lokaal .rrs bestand of alle .rrs bestanden in een map.
 */
export function validateLocalPath(targetPath: string): VijnbergValidationResult[] {
  const resolved = path.resolve(process.cwd(), targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Bestand of map niet gevonden: ${targetPath}`);
  }

  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    const files = fs.readdirSync(resolved).filter((f) => /\.rrs$/i.test(f));
    if (files.length === 0) {
      throw new Error(`Geen .rrs-bestanden gevonden in map: ${targetPath}`);
    }
    return files.map((file) => {
      const fullPath = path.join(resolved, file);
      const content = fs.readFileSync(fullPath);
      return validateRrsContent(content, file);
    });
  }

  const content = fs.readFileSync(resolved);
  return [validateRrsContent(content, path.basename(resolved))];
}

function printValidationReport(result: VijnbergValidationResult): void {
  console.log(`\n============================================================`);
  console.log(`📁 Bestand       : ${result.filename ?? 'onbekend'}`);
  console.log(`🏆 Toernooinaam  : ${result.title}`);
  console.log(`🏷️ Event         : ${result.event}`);
  if (result.date) {
    console.log(`📅 Datum         : ${result.date}`);
  }
  console.log(`⚖️ Telling       : ${result.scoringLabel} (${result.scoringType})`);
  console.log(`🃏 Aantal spellen: ${result.boardCount}`);
  console.log(`📊 Resultaatrijen: ${result.totalResultRows}`);
  if (result.warnings.length > 0) {
    console.log(`⚠️ Waarschuwingen (${result.warnings.length}):`);
    for (const w of result.warnings) {
      console.log(`   - ${w}`);
    }
  } else {
    console.log(`✅ Geen integriteitswaarschuwingen: alle spellen bevatten 52 kaarten.`);
  }
  console.log(`============================================================\n`);
}

function printUsage(): void {
  console.log(`
Gebruik: npx tsx scripts/vijnberg-standalone-loader.ts [opties]

Opties:
  --list                     Haal toernooilijst op van bridge.vijnberg.nl
  --year <YY>                Jaarlijst voor toernooilijst (bijv. 24 of 23, standaard: huidig jaar)
  --serie <R|E>              Serie type: R (R-competitie, standaard) of E (E-competitie)
  --fetch <bestand.rrs>      Download een specifiek .rrs bestand naar de lokale schijf
  --out <directory>          Doelmap voor gedownloade bestanden (standaard: .tmp-vijnberg/)
  --validate [pad]           Valideer gedownload bestand of een lokaal .rrs bestand / map
  --help                     Toon deze helptekst

Voorbeelden:
  npx tsx scripts/vijnberg-standalone-loader.ts --list --year 24 --serie R
  npx tsx scripts/vijnberg-standalone-loader.ts --fetch r240118.rrs --validate
  npx tsx scripts/vijnberg-standalone-loader.ts --validate .tmp-vijnberg/r240118.rrs
  npm run vijnberg:test -- --list
`);
}

/**
 * CLI Entrypoint.
 */
export async function main(argv: string[] = process.argv.slice(2)): Promise<void> {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return;
  }

  let isList = false;
  let year: string | undefined;
  let serie: string | undefined;
  let fetchFile: string | undefined;
  let outDir: string | undefined;
  let validatePath: string | undefined;
  let validateFlag = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--list') {
      isList = true;
    } else if (arg === '--year') {
      year = argv[++i];
    } else if (arg === '--serie') {
      serie = argv[++i];
    } else if (arg === '--fetch') {
      fetchFile = argv[++i];
    } else if (arg === '--out') {
      outDir = argv[++i];
    } else if (arg === '--validate') {
      validateFlag = true;
      const nextArg = argv[i + 1];
      if (nextArg && !nextArg.startsWith('--')) {
        validatePath = nextArg;
        i++;
      }
    }
  }

  if (isList) {
    console.log(`Ophalen toernooilijst van bridge.vijnberg.nl (jaar=${year ?? 'huidig'}, serie=${serie ?? 'R'})...`);
    const list = await fetchVijnbergList({ year, serie });
    console.log(`Gevonden toernooien (${list.length}):`);
    for (const item of list) {
      console.log(`  ${item.filename.padEnd(16)} : ${item.title}`);
    }
    return;
  }

  if (fetchFile) {
    console.log(`Ophalen van ${fetchFile} van bridge.vijnberg.nl...`);
    const fetched = await fetchVijnbergRrs(fetchFile, { outDir });
    console.log(`Opgeslagen in: ${fetched.filepath} (${fetched.buffer.length} bytes)`);

    if (validateFlag || !validatePath) {
      console.log(`Valideren van opgehaald bestand...`);
      const report = validateRrsContent(fetched.buffer, path.basename(fetched.filepath));
      printValidationReport(report);
    }
    return;
  }

  if (validateFlag || validatePath) {
    const target = validatePath ?? DEFAULT_TMP_DIR;
    console.log(`Valideren van: ${target}...`);
    const reports = validateLocalPath(target);
    for (const rep of reports) {
      printValidationReport(rep);
    }
  }
}

// Draai CLI wanneer direct aangeroepen
const currentFile = fileURLToPath(import.meta.url);
const isDirectCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile);
if (isDirectCli) {
  main().catch((err: unknown) => {
    console.error(`Fout:`, err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
