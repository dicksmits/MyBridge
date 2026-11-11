export type Domein =
  | 'engine'
  | 'bidding-ai'
  | 'play-ai-dds'
  | 'ui'
  | 'tournaments'
  | 'import-export'
  | 'process';

export const TOEGELATEN_DOMEINEN: readonly Domein[] = [
  'engine',
  'bidding-ai',
  'play-ai-dds',
  'ui',
  'tournaments',
  'import-export',
  'process',
] as const;

export interface SessionRecord {
  sessie: number;
  datum: string;
  titel: string;
  domein: Domein;
  nieuwe_tests?: number;
  opmerking?: string;
  gedaan: string;
  besluiten: string;
  open: string;
  bestandsnaam: string;
}

export interface SessionDecision {
  domein: Domein;
  besluit: string;
  reden: string;
}

const BEGIN_MARKER = '<!-- BEGIN GENERATED SESSIONS -->';
const END_MARKER = '<!-- END GENERATED SESSIONS -->';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseRecord(md: string, bestandsnaam: string): SessionRecord {
  const byteLength = new TextEncoder().encode(md).length;
  if (byteLength > 4000) {
    throw new Error(
      `Record in "${bestandsnaam}" overschrijdt maximale grootte van 4000 bytes (${byteLength} bytes).`
    );
  }

  const normalized = md.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  if (lines.length === 0 || lines[0].trim() !== '---') {
    throw new Error(`Ontbrekend frontmatter in "${bestandsnaam}": bestand moet beginnen met "---".`);
  }

  let endFmIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      endFmIdx = i;
      break;
    }
  }

  if (endFmIdx === -1) {
    throw new Error(`Ontbrekend afsluitend frontmatter ("---") in "${bestandsnaam}".`);
  }

  const raw: Record<string, string> = {};
  const allowedKeys = new Set(['sessie', 'datum', 'titel', 'domein', 'nieuwe_tests', 'opmerking']);

  for (let i = 1; i < endFmIdx; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      throw new Error(`Ongeldige frontmatter regel in "${bestandsnaam}": "${line}".`);
    }
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();

    if (!allowedKeys.has(key)) {
      throw new Error(`Onbekende sleutel in frontmatter van "${bestandsnaam}": "${key}".`);
    }
    if (raw[key] !== undefined) {
      throw new Error(`Dubbele sleutel in frontmatter van "${bestandsnaam}": "${key}".`);
    }
    raw[key] = value;
  }

  const requiredKeys = ['sessie', 'datum', 'titel', 'domein'] as const;
  for (const rk of requiredKeys) {
    if (raw[rk] === undefined || raw[rk] === '') {
      throw new Error(`Ontbrekende verplichte sleutel in "${bestandsnaam}": "${rk}".`);
    }
  }

  if (!/^\d+$/.test(raw.sessie)) {
    throw new Error(`Niet-numeriek sessienummer in "${bestandsnaam}": "${raw.sessie}".`);
  }
  const sessieNummer = parseInt(raw.sessie, 10);

  const baseName = bestandsnaam.includes('/') ? bestandsnaam.split('/').pop()! : bestandsnaam;
  const expectedName = `S${String(sessieNummer).padStart(3, '0')}.md`;
  if (baseName !== expectedName) {
    throw new Error(
      `Bestandsnaam "${baseName}" komt niet overeen met sessienummer ${sessieNummer} (verwacht "${expectedName}").`
    );
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.datum)) {
    throw new Error(`Ongeldige datum in "${bestandsnaam}": "${raw.datum}". Verwacht JJJJ-MM-DD.`);
  }
  const dateParts = raw.datum.split('-').map(Number);
  const dateObj = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2]));
  if (
    isNaN(dateObj.getTime()) ||
    dateObj.getUTCFullYear() !== dateParts[0] ||
    dateObj.getUTCMonth() !== dateParts[1] - 1 ||
    dateObj.getUTCDate() !== dateParts[2]
  ) {
    throw new Error(`Ongeldige datum in "${bestandsnaam}": "${raw.datum}".`);
  }

  if (!TOEGELATEN_DOMEINEN.includes(raw.domein as Domein)) {
    throw new Error(
      `Ongeldig domein in "${bestandsnaam}": "${raw.domein}". Toegelaten: ${TOEGELATEN_DOMEINEN.join(', ')}.`
    );
  }
  const domein = raw.domein as Domein;

  let nieuwe_tests: number | undefined;
  if (raw.nieuwe_tests !== undefined && raw.nieuwe_tests !== '') {
    if (!/^\d+$/.test(raw.nieuwe_tests)) {
      throw new Error(`Niet-numeriek aantal nieuwe_tests in "${bestandsnaam}": "${raw.nieuwe_tests}".`);
    }
    nieuwe_tests = parseInt(raw.nieuwe_tests, 10);
  }

  const opmerking = raw.opmerking !== undefined && raw.opmerking.trim().length > 0 ? raw.opmerking.trim() : undefined;

  const body = lines.slice(endFmIdx + 1).join('\n');

  const gedaanMatch = body.match(/^##\s+Gedaan\b/m);
  if (!gedaanMatch) {
    throw new Error(`Ontbrekende verplichte kop in "${bestandsnaam}": "## Gedaan".`);
  }
  const besluitenMatch = body.match(/^##\s+Besluiten\b/m);
  if (!besluitenMatch) {
    throw new Error(`Ontbrekende verplichte kop in "${bestandsnaam}": "## Besluiten".`);
  }
  const openMatch = body.match(/^##\s+Open\b/m);
  if (!openMatch) {
    throw new Error(`Ontbrekende verplichte kop in "${bestandsnaam}": "## Open".`);
  }

  const headers = [
    { name: 'gedaan', idx: body.search(/^##\s+Gedaan\b/m), len: gedaanMatch[0].length },
    { name: 'besluiten', idx: body.search(/^##\s+Besluiten\b/m), len: besluitenMatch[0].length },
    { name: 'open', idx: body.search(/^##\s+Open\b/m), len: openMatch[0].length },
  ].sort((a, b) => a.idx - b.idx);

  const sections: Record<string, string> = {};
  for (let i = 0; i < headers.length; i++) {
    const current = headers[i];
    const start = current.idx + current.len;
    const end = i + 1 < headers.length ? headers[i + 1].idx : body.length;
    sections[current.name] = body.slice(start, end).trim();
  }

  const record: SessionRecord = {
    sessie: sessieNummer,
    datum: raw.datum,
    titel: raw.titel,
    domein,
    nieuwe_tests,
    opmerking,
    gedaan: sections.gedaan,
    besluiten: sections.besluiten,
    open: sections.open,
    bestandsnaam: baseName,
  };

  return record;
}

export function parseSessionDecisions(record: SessionRecord): SessionDecision[] {
  if (record.sessie < 96) {
    return [];
  }

  const besluitenRaw = record.besluiten.replace(/\r\n/g, '\n').trim();
  if (!besluitenRaw) {
    throw new Error(`Lege sectie Besluiten in sessie ${record.sessie} (${record.bestandsnaam}).`);
  }

  if (besluitenRaw === 'Geen.') {
    return [];
  }

  const rawLines = besluitenRaw.split('\n');
  const lines = rawLines.map((l) => l.trim()).filter((l) => l.length > 0);

  if (lines.includes('Geen.')) {
    throw new Error(
      `"Geen." mag niet gecombineerd worden met andere regels in sessie ${record.sessie} (${record.bestandsnaam}).`
    );
  }

  const decisions: SessionDecision[] = [];

  for (const line of lines) {
    if (!line.startsWith('- [')) {
      throw new Error(
        `Besluitregel in "${record.bestandsnaam}" moet beginnen met "- [", maar is: "${line}".`
      );
    }

    const closingBracket = line.indexOf(']');
    if (closingBracket === -1) {
      throw new Error(`Ongeldig formaat van besluitregel in "${record.bestandsnaam}": "${line}".`);
    }

    const domeinStr = line.slice(3, closingBracket).trim();
    if (!TOEGELATEN_DOMEINEN.includes(domeinStr as Domein)) {
      throw new Error(
        `Ongeldig domein "[${domeinStr}]" in besluitregel in "${record.bestandsnaam}". Toegelaten: ${TOEGELATEN_DOMEINEN.join(', ')}.`
      );
    }
    const domein = domeinStr as Domein;

    const afterBracket = line.slice(closingBracket + 1);
    const redenSplit = afterBracket.indexOf(' Reden: ');
    if (redenSplit === -1) {
      throw new Error(
        `Ontbrekende reden in besluitregel in "${record.bestandsnaam}": "${line}". Verwacht " Reden: <tekst>".`
      );
    }

    const besluit = afterBracket.slice(0, redenSplit).trim();
    const reden = afterBracket.slice(redenSplit + ' Reden: '.length).trim();

    if (!besluit) {
      throw new Error(`Ontbrekend besluit in besluitregel in "${record.bestandsnaam}": "${line}".`);
    }
    if (!reden) {
      throw new Error(`Ontbrekende reden in besluitregel in "${record.bestandsnaam}": "${line}".`);
    }

    decisions.push({ domein, besluit, reden });
  }

  return decisions;
}

export function validateRecords(records: SessionRecord[]): string[] {
  const errors: string[] = [];
  if (records.length === 0) {
    errors.push('Geen sessierecords gevonden. Nummering moet beginnen bij 94.');
    return errors;
  }

  const seen = new Set<number>();
  for (const rec of records) {
    if (seen.has(rec.sessie)) {
      errors.push(`Dubbel sessienummer: ${rec.sessie} (in ${rec.bestandsnaam}).`);
    }
    seen.add(rec.sessie);
  }

  const sorted = [...records].sort((a, b) => a.sessie - b.sessie);

  if (sorted[0].sessie !== 94) {
    errors.push(`Gat in de nummering: nummering begint bij ${sorted[0].sessie} in plaats van 94.`);
  }

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].sessie;
    const curr = sorted[i].sessie;
    if (curr > prev + 1) {
      errors.push(`Gat in de nummering: ontbrekende sessie(s) tussen ${prev} en ${curr}.`);
    }
  }

  return errors;
}

export function renderSessionsTable(records: SessionRecord[]): string {
  const sorted = [...records].sort((a, b) => a.sessie - b.sessie);

  const escapeCell = (s: string) => s.replace(/\|/g, '\\|');

  const header = '| Sessie | Onderwerp | Domein | Tests | Opmerking |';
  const separator = '| ------:| --------- | ------ | -----:| --------- |';

  const rows = sorted.map((r) => {
    const sessie = r.sessie;
    const onderwerp = escapeCell(r.titel);
    const domein = r.domein;
    const tests = r.nieuwe_tests !== undefined ? String(r.nieuwe_tests) : '–';
    const opmerking = r.opmerking && r.opmerking.trim().length > 0 ? escapeCell(r.opmerking.trim()) : '–';
    return `| ${sessie} | ${onderwerp} | ${domein} | ${tests} | ${opmerking} |`;
  });

  return [header, separator, ...rows].join('\n') + '\n';
}

export function replaceGenerated(sessionsMd: string, generated: string): string {
  const normalized = sessionsMd.replace(/\r\n/g, '\n');

  const beginCount = (normalized.match(new RegExp(escapeRegex(BEGIN_MARKER), 'g')) || []).length;
  const endCount = (normalized.match(new RegExp(escapeRegex(END_MARKER), 'g')) || []).length;

  if (beginCount === 0) {
    throw new Error(`Ontbrekende marker: "${BEGIN_MARKER}" niet gevonden.`);
  }
  if (beginCount > 1) {
    throw new Error(`Dubbele marker: "${BEGIN_MARKER}" komt ${beginCount} keer voor.`);
  }
  if (endCount === 0) {
    throw new Error(`Ontbrekende marker: "${END_MARKER}" niet gevonden.`);
  }
  if (endCount > 1) {
    throw new Error(`Dubbele marker: "${END_MARKER}" komt ${endCount} keer voor.`);
  }

  const beginIndex = normalized.indexOf(BEGIN_MARKER);
  const endIndex = normalized.indexOf(END_MARKER);

  if (endIndex < beginIndex) {
    throw new Error(`Volgordefout: "${END_MARKER}" staat vóór "${BEGIN_MARKER}".`);
  }

  const before = normalized.slice(0, beginIndex + BEGIN_MARKER.length);
  const after = normalized.slice(endIndex);

  const trimmedGenerated = generated.trim();
  return `${before}\n${trimmedGenerated}\n${after}`;
}
