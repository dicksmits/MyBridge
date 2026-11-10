import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  parseRecord,
  validateRecords,
  renderSessionsTable,
  replaceGenerated,
  SessionRecord,
} from '../scripts/docs/sessions';

describe('Sessie 94 — Documentatiescript Sessierecords & SESSIONS.md generator', () => {
  const sampleValidRecordMd = `---
sessie: 94
datum: 2026-11-10
titel: Sessierecords en automatische generatie van SESSIONS.md
domein: process
nieuwe_tests: 24
opmerking: Eerste gegenereerde sessie
---
## Gedaan
Documentatiescripts gebouwd in scripts/docs/sessions.ts.
Tests geschreven in test/docs-sessions.test.ts.
## Besluiten
Sessies vanaf 94 worden vastgelegd in docs/sessions/S###.md.
## Open
Geen.
`;

  describe('parseRecord', () => {
    it('geldig record parseert alle velden correct', () => {
      const record = parseRecord(sampleValidRecordMd, 'S094.md');
      expect(record.sessie).toBe(94);
      expect(record.datum).toBe('2026-11-10');
      expect(record.titel).toBe('Sessierecords en automatische generatie van SESSIONS.md');
      expect(record.domein).toBe('process');
      expect(record.nieuwe_tests).toBe(24);
      expect(record.opmerking).toBe('Eerste gegenereerde sessie');
      expect(record.gedaan).toContain('Documentatiescripts gebouwd');
      expect(record.besluiten).toContain('Sessies vanaf 94');
      expect(record.open).toContain('Geen.');
      expect(record.bestandsnaam).toBe('S094.md');
    });

    it('CRLF geeft dezelfde uitkomst als LF', () => {
      const crlfMd = sampleValidRecordMd.replace(/\n/g, '\r\n');
      const recordLf = parseRecord(sampleValidRecordMd, 'S094.md');
      const recordCrlf = parseRecord(crlfMd, 'S094.md');
      expect(recordCrlf).toEqual(recordLf);
    });

    it('gooit bij ontbrekende verplichte sleutel: sessie', () => {
      const md = `---
datum: 2026-11-10
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/sessie/i);
    });

    it('gooit bij ontbrekende verplichte sleutel: datum', () => {
      const md = `---
sessie: 94
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/datum/i);
    });

    it('gooit bij ontbrekende verplichte sleutel: titel', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/titel/i);
    });

    it('gooit bij ontbrekende verplichte sleutel: domein', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/domein/i);
    });

    it('gooit bij onbekende sleutel in frontmatter', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
domein: process
onbekend_veld: fout
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/onbekend/i);
    });

    it('gooit bij ongeldig domein', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
domein: niet-bestaand-domein
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/domein/i);
    });

    it('gooit bij ongeldige datum', () => {
      const md = `---
sessie: 94
datum: 10-11-2026
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/datum/i);
    });

    it('gooit bij niet-numeriek sessienummer', () => {
      const md = `---
sessie: abc
datum: 2026-11-10
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'Sabc.md')).toThrow(/numeriek/i);
    });

    it('gooit bij ontbrekende kop ## Gedaan', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
domein: process
---
## Besluiten
Geen.
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/Gedaan/i);
    });

    it('gooit bij ontbrekende kop ## Besluiten', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Open
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/Besluiten/i);
    });

    it('gooit bij ontbrekende kop ## Open', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Test
domein: process
---
## Gedaan
Gedaan tekst
## Besluiten
Geen.
`;
      expect(() => parseRecord(md, 'S094.md')).toThrow(/Open/i);
    });

    it('gooit wanneer bestandsnaam niet overeenkomt met sessie', () => {
      expect(() => parseRecord(sampleValidRecordMd, 'S095.md')).toThrow(/bestandsnaam/i);
    });

    it('gooit wanneer record groter is dan 4000 bytes', () => {
      const padding = 'x'.repeat(4001);
      const hugeMd = `${sampleValidRecordMd}\n${padding}`;
      expect(() => parseRecord(hugeMd, 'S094.md')).toThrow(/4000 bytes/i);
    });
  });

  describe('validateRecords', () => {
    it('dubbel sessienummer geeft foutmelding', () => {
      const r1 = parseRecord(sampleValidRecordMd, 'S094.md');
      const r2 = { ...r1 };
      const errors = validateRecords([r1, r2]);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => /dubbel/i.test(e))).toBe(true);
    });

    it('gat in de nummering geeft foutmelding', () => {
      const r94 = parseRecord(sampleValidRecordMd, 'S094.md');
      const md96 = sampleValidRecordMd.replace('sessie: 94', 'sessie: 96');
      const r96 = parseRecord(md96, 'S096.md');
      const errors = validateRecords([r94, r96]);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => /gat/i.test(e))).toBe(true);
    });

    it('reeks die niet bij 94 begint geeft foutmelding', () => {
      const md95 = sampleValidRecordMd.replace('sessie: 94', 'sessie: 95');
      const r95 = parseRecord(md95, 'S095.md');
      const errors = validateRecords([r95]);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => /94/i.test(e))).toBe(true);
    });

    it('geldige reeks geeft []', () => {
      const r94 = parseRecord(sampleValidRecordMd, 'S094.md');
      const md95 = sampleValidRecordMd.replace('sessie: 94', 'sessie: 95');
      const r95 = parseRecord(md95, 'S095.md');
      const errors = validateRecords([r94, r95]);
      expect(errors).toEqual([]);
    });
  });

  describe('renderSessionsTable', () => {
    it('sorteert oplopend op sessienummer ongeacht invoervolgorde', () => {
      const r94 = parseRecord(sampleValidRecordMd, 'S094.md');
      const md95 = sampleValidRecordMd.replace('sessie: 94', 'sessie: 95').replace('Sessierecords', 'Sessie 95');
      const r95 = parseRecord(md95, 'S095.md');

      const table = renderSessionsTable([r95, r94]);
      const lines = table.trim().split('\n');
      expect(lines[0]).toContain('| Sessie | Onderwerp | Domein | Tests | Opmerking |');
      expect(lines[2]).toContain('| 94 |');
      expect(lines[3]).toContain('| 95 |');
    });

    it('escapet pipe-tekens in titel en opmerking naar \\|', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Onderwerp met | pipe
domein: engine
opmerking: Opmerking met | pipe
---
## Gedaan
Gedaan
## Besluiten
Geen.
## Open
Geen.
`;
      const record = parseRecord(md, 'S094.md');
      const table = renderSessionsTable([record]);
      expect(table).toContain('Onderwerp met \\| pipe');
      expect(table).toContain('Opmerking met \\| pipe');
    });

    it('lege optionele velden (nieuwe_tests, opmerking) worden –', () => {
      const md = `---
sessie: 94
datum: 2026-11-10
titel: Minimaal record
domein: process
---
## Gedaan
Gedaan
## Besluiten
Geen.
## Open
Geen.
`;
      const record = parseRecord(md, 'S094.md');
      const table = renderSessionsTable([record]);
      expect(table).toContain('| 94 | Minimaal record | process | – | – |');
    });
  });

  describe('replaceGenerated', () => {
    const template = [
      '# Titel',
      'Inleiding',
      '<!-- BEGIN GENERATED SESSIONS -->',
      'Oude inhoud',
      '<!-- END GENERATED SESSIONS -->',
      'Voettekst',
    ].join('\n');

    it('vervangt alleen de inhoud tussen markeringen en behoudt de rest', () => {
      const updated = replaceGenerated(template, 'Nieuwe tabel');
      expect(updated).toContain('<!-- BEGIN GENERATED SESSIONS -->\nNieuwe tabel\n<!-- END GENERATED SESSIONS -->');
      expect(updated).toContain('# Titel');
      expect(updated).toContain('Voettekst');
      expect(updated).not.toContain('Oude inhoud');
    });

    it('gooit Error bij ontbrekende markering', () => {
      const invalid = '# Titel\n<!-- BEGIN GENERATED SESSIONS -->\nGeen einde';
      expect(() => replaceGenerated(invalid, 'Tekst')).toThrow(/END GENERATED SESSIONS/i);
    });

    it('gooit Error bij dubbele markering', () => {
      const invalid = [
        '<!-- BEGIN GENERATED SESSIONS -->',
        '<!-- BEGIN GENERATED SESSIONS -->',
        '<!-- END GENERATED SESSIONS -->',
      ].join('\n');
      expect(() => replaceGenerated(invalid, 'Tekst')).toThrow(/dubbele/i);
    });

    it('gooit Error bij END vóór BEGIN', () => {
      const invalid = [
        '<!-- END GENERATED SESSIONS -->',
        '<!-- BEGIN GENERATED SESSIONS -->',
      ].join('\n');
      expect(() => replaceGenerated(invalid, 'Tekst')).toThrow(/omgekeerd|vóór/i);
    });
  });

  describe('Live bewakers', () => {
    it('Live bewaker 1: leest en valideert echte docs/sessions/*.md en verifieert synchronisatie met docs/log/SESSIONS.md', () => {
      const sessionsDir = path.resolve(__dirname, '../docs/sessions');
      const sessionsMdPath = path.resolve(__dirname, '../docs/log/SESSIONS.md');

      expect(fs.existsSync(sessionsDir)).toBe(true);
      expect(fs.existsSync(sessionsMdPath)).toBe(true);

      const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.md'));
      expect(files.length).toBeGreaterThan(0);

      const records: SessionRecord[] = [];
      for (const file of files) {
        expect(file).toMatch(/^S\d{3}\.md$/);
        const content = fs.readFileSync(path.join(sessionsDir, file), 'utf8');
        records.push(parseRecord(content, file));
      }

      const errors = validateRecords(records);
      expect(errors).toEqual([]);

      const expectedTable = renderSessionsTable(records);
      const sessionsMdContent = fs.readFileSync(sessionsMdPath, 'utf8');

      // Controleer dat de tabel exact overeenkomt met wat in SESSIONS.md tussen de markers staat
      const beginMarker = '<!-- BEGIN GENERATED SESSIONS -->';
      const endMarker = '<!-- END GENERATED SESSIONS -->';
      const beginIdx = sessionsMdContent.indexOf(beginMarker);
      const endIdx = sessionsMdContent.indexOf(endMarker);

      expect(beginIdx).toBeGreaterThanOrEqual(0);
      expect(endIdx).toBeGreaterThan(beginIdx);

      const currentGenerated = sessionsMdContent.slice(beginIdx + beginMarker.length, endIdx).trim();
      expect(currentGenerated).toBe(expectedTable.trim());
    });

    it('Live bewaker 2: elk echt record in docs/sessions/ is maximaal 4000 bytes', () => {
      const sessionsDir = path.resolve(__dirname, '../docs/sessions');
      if (fs.existsSync(sessionsDir)) {
        const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.md'));
        for (const file of files) {
          const stats = fs.statSync(path.join(sessionsDir, file));
          expect(stats.size).toBeLessThanOrEqual(4000);
        }
      }
    });
  });
});
