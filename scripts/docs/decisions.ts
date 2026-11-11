import { SessionRecord, parseSessionDecisions } from './sessions';

export type Domein =
  | 'engine'
  | 'bidding-ai'
  | 'play-ai-dds'
  | 'ui'
  | 'tournaments'
  | 'import-export'
  | 'process';

export const BEGIN_DECISIONS_MARKER = '<!-- BEGIN GENERATED DECISIONS -->';
export const END_DECISIONS_MARKER = '<!-- END GENERATED DECISIONS -->';
export const TOELICHTING_LINE =
  'Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const DOMEIN_PREFIX_MAP: Record<string, string> = {
  engine: 'ENG',
  'bidding-ai': 'BID',
  'play-ai-dds': 'PLAY',
  ui: 'UI',
  tournaments: 'TRN',
  'import-export': 'IMP',
  process: 'PRC',
};

export const PREFIX_DOMEIN_MAP: Record<string, string> = {
  ENG: 'engine',
  BID: 'bidding-ai',
  PLAY: 'play-ai-dds',
  UI: 'ui',
  TRN: 'tournaments',
  IMP: 'import-export',
  PRC: 'process',
};

export interface Decision {
  id: string;
  titel: string;
  status: string;
  bron: string;
  sessies: number[];
  besluit: string;
  reden?: string;
  spec?: string;
}

export interface DecisionFile {
  domein: string;
  omschrijving: string;
  bestandsnaam: string;
  besluiten: Decision[];
}

const ALLOWED_DECISION_KEYS = new Set(['Status', 'Bron', 'Besluit', 'Reden', 'Spec']);

export function parseDecisionFile(md: string, bestandsnaam: string): DecisionFile {
  let contentToParse = md;
  if (md.includes(BEGIN_DECISIONS_MARKER) || md.includes(END_DECISIONS_MARKER)) {
    contentToParse = stripGenerated(md);
  }

  const byteLength = new TextEncoder().encode(contentToParse).length;
  if (byteLength > 15000) {
    throw new Error(
      `Bestand "${bestandsnaam}" overschrijdt maximale grootte van 15.000 bytes (${byteLength} bytes).`
    );
  }

  const normalized = contentToParse.replace(/\r\n/g, '\n');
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

  const rawFm: Record<string, string> = {};
  for (let i = 1; i < endFmIdx; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      throw new Error(`Ongeldige frontmatter regel in "${bestandsnaam}": "${line}".`);
    }
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    rawFm[key] = value;
  }

  if (!rawFm.domein) {
    throw new Error(`Ontbrekende verplichte sleutel "domein" in frontmatter van "${bestandsnaam}".`);
  }
  if (!rawFm.omschrijving) {
    throw new Error(`Ontbrekende verplichte sleutel "omschrijving" in frontmatter van "${bestandsnaam}".`);
  }

  const domein = rawFm.domein;
  if (!(domein in DOMEIN_PREFIX_MAP)) {
    throw new Error(
      `Onbekend domein: "${domein}" in "${bestandsnaam}". Toegelaten: ${Object.keys(DOMEIN_PREFIX_MAP).join(', ')}.`
    );
  }

  const baseName = bestandsnaam.includes('/') ? bestandsnaam.split('/').pop()! : bestandsnaam;
  const expectedFileName = `${domein}.md`;
  if (baseName !== expectedFileName) {
    throw new Error(
      `Domein "${domein}" komt niet overeen met bestandsnaam "${baseName}" (verwacht "${expectedFileName}").`
    );
  }

  const expectedPrefix = DOMEIN_PREFIX_MAP[domein];
  const bodyLines = lines.slice(endFmIdx + 1);

  // Splits besluiten op basis van "### [A-Z]+-\d{3} · [Titel]"
  const decisionBlocks: { headerLine: string; lines: string[] }[] = [];
  let currentBlock: { headerLine: string; lines: string[] } | null = null;

  for (const line of bodyLines) {
    const headerMatch = line.match(/^###\s+([A-Z]+-\d{3})\s+·\s+(.+)$/);
    if (headerMatch) {
      if (currentBlock) {
        decisionBlocks.push(currentBlock);
      }
      currentBlock = { headerLine: line, lines: [] };
    } else if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }
  if (currentBlock) {
    decisionBlocks.push(currentBlock);
  }

  const besluiten: Decision[] = [];

  for (const block of decisionBlocks) {
    const headerMatch = block.headerLine.match(/^###\s+([A-Z]+-\d{3})\s+·\s+(.+)$/);
    if (!headerMatch) continue;

    const id = headerMatch[1];
    const titel = headerMatch[2].trim();

    const idPrefix = id.split('-')[0];
    if (idPrefix !== expectedPrefix) {
      throw new Error(
        `ID-prefix "${idPrefix}" in "${id}" past niet bij domein "${domein}" (verwacht "${expectedPrefix}").`
      );
    }

    const fields: Record<string, string> = {};
    let lastKey: string | null = null;

    for (const rawLine of block.lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      const fieldMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
      if (fieldMatch && ALLOWED_DECISION_KEYS.has(fieldMatch[1])) {
        const key = fieldMatch[1];
        const val = fieldMatch[2];
        fields[key] = val;
        lastKey = key;
      } else if (fieldMatch && !ALLOWED_DECISION_KEYS.has(fieldMatch[1])) {
        throw new Error(`Onbekende sleutel "${fieldMatch[1]}" in besluit "${id}".`);
      } else if (lastKey) {
        // Voeg vervolgelijn toe aan de voorgaande sleutel (bijv. meerregelig Besluit)
        fields[lastKey] = `${fields[lastKey]} ${trimmed}`;
      } else {
        throw new Error(`Onverwachte regel vóór eerste veld in besluit "${id}": "${trimmed}".`);
      }
    }

    if (!fields.Status) {
      throw new Error(`Ontbrekende verplichte sleutel "Status" in besluit "${id}".`);
    }
    if (!fields.Bron) {
      throw new Error(`Ontbrekende verplichte sleutel "Bron" in besluit "${id}".`);
    }
    if (!fields.Besluit) {
      throw new Error(`Ontbrekende verplichte sleutel "Besluit" in besluit "${id}".`);
    }

    const status = fields.Status.trim();
    const isValidStatus =
      status === 'actief' || status === 'ingetrokken' || /^vervangen door [A-Z]+-\d{3}$/.test(status);
    if (!isValidStatus) {
      throw new Error(
        `Ongeldige status "${status}" in besluit "${id}". Verwacht: actief | vervangen door <ID> | ingetrokken.`
      );
    }

    const bron = fields.Bron.trim();
    const sessionMatches = [...bron.matchAll(/\b\d+\b/g)].map((m) => parseInt(m[0], 10));
    if (sessionMatches.length === 0) {
      throw new Error(`Bron "${bron}" in besluit "${id}" bevat geen sessienummer.`);
    }

    besluiten.push({
      id,
      titel,
      status,
      bron,
      sessies: sessionMatches,
      besluit: fields.Besluit.trim(),
      reden: fields.Reden ? fields.Reden.trim() : undefined,
      spec: fields.Spec ? fields.Spec.trim() : undefined,
    });
  }

  return {
    domein,
    omschrijving: rawFm.omschrijving,
    bestandsnaam: baseName,
    besluiten,
  };
}

export function validateDecisions(files: DecisionFile[]): string[] {
  const errors: string[] = [];
  const idMap = new Map<string, string>();

  for (const file of files) {
    for (const d of file.besluiten) {
      if (idMap.has(d.id)) {
        errors.push(
          `Dubbel ID "${d.id}" gevonden in "${file.bestandsnaam}" (eerder gezien in "${idMap.get(d.id)}").`
        );
      }
      idMap.set(d.id, file.bestandsnaam);
    }
  }

  for (const file of files) {
    for (const d of file.besluiten) {
      const match = d.status.match(/^vervangen door ([A-Z]+-\d{3})$/);
      if (match) {
        const targetId = match[1];
        if (!idMap.has(targetId)) {
          errors.push(
            `Besluit "${d.id}" in "${file.bestandsnaam}" verwijst met "vervangen door" naar niet-bestaand ID "${targetId}".`
          );
        }
      }
    }
  }

  return errors;
}

export function citedSessions(files: DecisionFile[]): Set<number> {
  const sessions = new Set<number>();
  for (const file of files) {
    for (const d of file.besluiten) {
      for (const s of d.sessies) {
        sessions.add(s);
      }
    }
  }
  return sessions;
}

export function stripGenerated(md: string): string {
  const normalized = md.replace(/\r\n/g, '\n');

  const beginCount = (normalized.match(new RegExp(escapeRegex(BEGIN_DECISIONS_MARKER), 'g')) || []).length;
  const endCount = (normalized.match(new RegExp(escapeRegex(END_DECISIONS_MARKER), 'g')) || []).length;

  if (beginCount === 0) {
    throw new Error(`Ontbrekende marker: "${BEGIN_DECISIONS_MARKER}" niet gevonden.`);
  }
  if (beginCount > 1) {
    throw new Error(`Dubbele marker: "${BEGIN_DECISIONS_MARKER}" komt ${beginCount} keer voor.`);
  }
  if (endCount === 0) {
    throw new Error(`Ontbrekende marker: "${END_DECISIONS_MARKER}" niet gevonden.`);
  }
  if (endCount > 1) {
    throw new Error(`Dubbele marker: "${END_DECISIONS_MARKER}" komt ${endCount} keer voor.`);
  }

  const beginIndex = normalized.indexOf(BEGIN_DECISIONS_MARKER);
  const endIndex = normalized.indexOf(END_DECISIONS_MARKER);

  if (endIndex < beginIndex) {
    throw new Error(`Volgordefout: "${END_DECISIONS_MARKER}" staat vóór "${BEGIN_DECISIONS_MARKER}".`);
  }

  let before = normalized.slice(0, beginIndex);
  const after = normalized.slice(endIndex + END_DECISIONS_MARKER.length);

  // Verwijder eventuele voorafgaande toelichtingsregel van het gegenereerde blok
  const trimmedBefore = before.trimEnd();
  if (trimmedBefore.endsWith(TOELICHTING_LINE)) {
    before = trimmedBefore.slice(0, trimmedBefore.length - TOELICHTING_LINE.length);
  }

  return (before + after).trimEnd() + '\n';
}

export function replaceDecisionsBlock(md: string, generated: string): string {
  const normalized = md.replace(/\r\n/g, '\n');

  const beginCount = (normalized.match(new RegExp(escapeRegex(BEGIN_DECISIONS_MARKER), 'g')) || []).length;
  const endCount = (normalized.match(new RegExp(escapeRegex(END_DECISIONS_MARKER), 'g')) || []).length;

  if (beginCount === 0) {
    throw new Error(`Ontbrekende marker: "${BEGIN_DECISIONS_MARKER}" niet gevonden.`);
  }
  if (beginCount > 1) {
    throw new Error(`Dubbele marker: "${BEGIN_DECISIONS_MARKER}" komt ${beginCount} keer voor.`);
  }
  if (endCount === 0) {
    throw new Error(`Ontbrekende marker: "${END_DECISIONS_MARKER}" niet gevonden.`);
  }
  if (endCount > 1) {
    throw new Error(`Dubbele marker: "${END_DECISIONS_MARKER}" komt ${endCount} keer voor.`);
  }

  const beginIndex = normalized.indexOf(BEGIN_DECISIONS_MARKER);
  const endIndex = normalized.indexOf(END_DECISIONS_MARKER);

  if (endIndex < beginIndex) {
    throw new Error(`Volgordefout: "${END_DECISIONS_MARKER}" staat vóór "${BEGIN_DECISIONS_MARKER}".`);
  }

  const before = normalized.slice(0, beginIndex + BEGIN_DECISIONS_MARKER.length);
  const after = normalized.slice(endIndex);

  const trimmedGenerated = generated.trim();
  return `${before}\n${trimmedGenerated}\n${after}`;
}

export function renderDecisionsBlock(domein: string, records: SessionRecord[]): string {
  const eligibleRecords = records
    .filter((r) => r.sessie >= 96)
    .sort((a, b) => a.sessie - b.sessie);

  const prefix = DOMEIN_PREFIX_MAP[domein];
  if (!prefix) {
    throw new Error(`Onbekend domein voor renderDecisionsBlock: "${domein}".`);
  }

  const blocks: string[] = [];

  for (const rec of eligibleRecords) {
    const decisions = parseSessionDecisions(rec);
    const domainDecisions = decisions.filter((d) => d.domein === domein);

    let volgnummer = 1;
    for (const d of domainDecisions) {
      const sessieStr = `S${String(rec.sessie).padStart(3, '0')}`;
      const id = `${prefix}-${sessieStr}-${volgnummer}`;
      volgnummer++;

      const decisionMd = [
        `### ${id}`,
        `Status: actief`,
        `Bron: sessie ${rec.sessie}`,
        `Besluit: ${d.besluit}`,
        `Reden: ${d.reden}`,
      ].join('\n');

      blocks.push(decisionMd);
    }
  }

  if (blocks.length === 0) {
    return '(nog geen besluiten vanaf sessie 96)\n';
  }

  return blocks.join('\n\n') + '\n';
}
