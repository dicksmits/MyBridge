import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  parseDecisionFile,
  validateDecisions,
  citedSessions,
  DecisionFile,
} from '../scripts/docs/decisions';

describe('Sessie 95 — Documentatiescript Domein-besluiten & Validator', () => {
  const sampleValidMd = `---
domein: ui
omschrijving: Besluiten over gebruikersinterface en speeltafel
---

### UI-001 · Vaste tafellayout
Status: actief
Bron: sessie 48, 57
Besluit: De centrale speeltafel en windroos behouden te allen tijde een vaste hoogte.
Reden: Voorkomt verspringing van de onderste hand van Zuid.
Spec: docs/specs/08_KAARTENTAFEL_ANALYSEHUB_EN_SPELHISTORIE.md

### UI-002 · Oude layout
Status: vervangen door UI-001
Bron: sessie 45
Besluit: Oude flexibele layout.
`;

  describe('parseDecisionFile', () => {
    it('parseert een geldig bestand correct', () => {
      const file = parseDecisionFile(sampleValidMd, 'ui.md');
      expect(file.domein).toBe('ui');
      expect(file.omschrijving).toBe('Besluiten over gebruikersinterface en speeltafel');
      expect(file.bestandsnaam).toBe('ui.md');
      expect(file.besluiten.length).toBe(2);

      const d1 = file.besluiten[0];
      expect(d1.id).toBe('UI-001');
      expect(d1.titel).toBe('Vaste tafellayout');
      expect(d1.status).toBe('actief');
      expect(d1.bron).toBe('sessie 48, 57');
      expect(d1.sessies).toEqual([48, 57]);
      expect(d1.besluit).toContain('De centrale speeltafel');
      expect(d1.reden).toContain('Voorkomt verspringing');
      expect(d1.spec).toBe('docs/specs/08_KAARTENTAFEL_ANALYSEHUB_EN_SPELHISTORIE.md');

      const d2 = file.besluiten[1];
      expect(d2.id).toBe('UI-002');
      expect(d2.status).toBe('vervangen door UI-001');
      expect(d2.sessies).toEqual([45]);
      expect(d2.reden).toBeUndefined();
      expect(d2.spec).toBeUndefined();
    });

    it('gooit bij ontbrekende frontmatter', () => {
      const invalid = `### UI-001 · Titel
Status: actief
Bron: sessie 48
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/frontmatter/i);
    });

    it('gooit bij domein dat niet overeenkomt met bestandsnaam', () => {
      expect(() => parseDecisionFile(sampleValidMd, 'engine.md')).toThrow(/bestandsnaam/i);
    });

    it('gooit bij onbekend domein', () => {
      const invalid = `---
domein: onbekend-domein
omschrijving: Test
---
`;
      expect(() => parseDecisionFile(invalid, 'onbekend-domein.md')).toThrow(/domein/i);
    });

    it('gooit bij onbekende sleutel in een besluit', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Bron: sessie 48
Besluit: Tekst
OnbekendVeld: waarde
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/onbekende sleutel/i);
    });

    it('gooit bij ontbrekende verplichte sleutel Status', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Bron: sessie 48
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/Status/i);
    });

    it('gooit bij ontbrekende verplichte sleutel Bron', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/Bron/i);
    });

    it('gooit bij ontbrekende verplichte sleutel Besluit', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Bron: sessie 48
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/Besluit/i);
    });

    it('gooit wanneer ID-prefix niet past bij het domein', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### ENG-001 · Titel
Status: actief
Bron: sessie 48
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/prefix/i);
    });

    it('gooit bij ongeldige Status', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: misschien
Bron: sessie 48
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/status/i);
    });

    it('gooit bij Bron zonder sessienummer', () => {
      const invalid = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Bron: geen sessienummer hier
Besluit: Tekst
`;
      expect(() => parseDecisionFile(invalid, 'ui.md')).toThrow(/sessienummer/i);
    });

    it('gooit wanneer bestand groter is dan 15.000 bytes', () => {
      const hugePadding = 'x'.repeat(15001);
      const hugeMd = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Bron: sessie 48
Besluit: ${hugePadding}
`;
      expect(() => parseDecisionFile(hugeMd, 'ui.md')).toThrow(/15\.?000 bytes/i);
    });
  });

  describe('validateDecisions', () => {
    it('meldt dubbel ID over bestanden heen', () => {
      const f1 = parseDecisionFile(sampleValidMd, 'ui.md');
      // We omzeilen ID prefix check om de dubbel ID check in validateDecisions te testen
      const fakeEngine: DecisionFile = {
        domein: 'engine',
        omschrijving: 'Engine',
        bestandsnaam: 'engine.md',
        besluiten: [
          {
            id: 'UI-001',
            titel: 'Dubbel',
            status: 'actief',
            bron: 'sessie 50',
            sessies: [50],
            besluit: 'Dubbel',
          },
        ],
      };

      const errors = validateDecisions([f1, fakeEngine]);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => /dubbel/i.test(e))).toBe(true);
    });

    it('meldt "vervangen door" naar een ID dat niet bestaat', () => {
      const md = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: vervangen door UI-999
Bron: sessie 48
Besluit: Tekst
`;
      const f1 = parseDecisionFile(md, 'ui.md');
      const errors = validateDecisions([f1]);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => /UI-999/i.test(e))).toBe(true);
    });
  });

  describe('citedSessions', () => {
    it('verzamelt alle unieke sessienummers uit alle Bron-regels', () => {
      const f1 = parseDecisionFile(sampleValidMd, 'ui.md');
      const sessions = citedSessions([f1]);
      expect(sessions.has(48)).toBe(true);
      expect(sessions.has(57)).toBe(true);
      expect(sessions.has(45)).toBe(true);
      expect(sessions.size).toBe(3);
    });
  });

  describe('Live bewakers', () => {
    const DOMAIN_NAMES = [
      'engine',
      'bidding-ai',
      'play-ai-dds',
      'ui',
      'tournaments',
      'import-export',
      'process',
    ];

    it('Live bewaker a: alle docs/decisions/<domein>.md bestaan, parsen en valideren zonder fouten', () => {
      const decisionsDir = path.resolve(__dirname, '../docs/decisions');
      expect(fs.existsSync(decisionsDir)).toBe(true);

      const files: DecisionFile[] = [];
      for (const domein of DOMAIN_NAMES) {
        const filePath = path.join(decisionsDir, `${domein}.md`);
        expect(fs.existsSync(filePath), `Bestand ontbreekt: ${filePath}`).toBe(true);
        const content = fs.readFileSync(filePath, 'utf8');
        const parsed = parseDecisionFile(content, `${domein}.md`);
        files.push(parsed);
      }

      const errors = validateDecisions(files);
      expect(errors).toEqual([]);
    });

    it('Live bewaker b: VOLLEDIGHEID: 36..94 is volledig gedekt', () => {
      // Alle sessies 36 t/m 94 zijn overgenomen (sessie 60 bleek wel te bestaan in DECISIONS.md en test/sessie-60-player-preferences.test.tsx)
      const expectedSessions: number[] = [];
      for (let s = 36; s <= 94; s++) {
        expectedSessions.push(s);
      }

      const decisionsDir = path.resolve(__dirname, '../docs/decisions');
      const files: DecisionFile[] = [];
      for (const domein of DOMAIN_NAMES) {
        const filePath = path.join(decisionsDir, `${domein}.md`);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          files.push(parseDecisionFile(content, `${domein}.md`));
        }
      }

      const cited = citedSessions(files);

      // Lees optionele "Niet overgenomen" tabel uit docs/decisions/README.md
      const readmePath = path.join(decisionsDir, 'README.md');
      expect(fs.existsSync(readmePath), 'README.md ontbreekt in docs/decisions/').toBe(true);
      const readmeContent = fs.readFileSync(readmePath, 'utf8');

      // Zoek sessienummers in tabel Niet overgenomen
      const nietOvergenomen = new Set<number>();
      const nietOvergenomenMatch = readmeContent.match(/## Niet overgenomen[\s\S]*?(?=##|$)/);
      if (nietOvergenomenMatch) {
        const tableLines = nietOvergenomenMatch[0].split('\n');
        for (const line of tableLines) {
          const match = line.match(/^\|\s*(\d+)\s*\|/);
          if (match) {
            nietOvergenomen.add(parseInt(match[1], 10));
          }
        }
      }

      const missing: number[] = [];
      for (const s of expectedSessions) {
        if (!cited.has(s) && !nietOvergenomen.has(s)) {
          missing.push(s);
        }
      }

      expect(missing, `Niet-gedekte sessienummers: ${missing.join(', ')}`).toEqual([]);
    });

    it('Live bewaker c: elke Spec-verwijzing wijst naar een bestaand bestand', () => {
      const decisionsDir = path.resolve(__dirname, '../docs/decisions');
      const files: DecisionFile[] = [];
      for (const domein of DOMAIN_NAMES) {
        const filePath = path.join(decisionsDir, `${domein}.md`);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          files.push(parseDecisionFile(content, `${domein}.md`));
        }
      }

      for (const file of files) {
        for (const d of file.besluiten) {
          if (d.spec) {
            const specPath = path.resolve(__dirname, '..', d.spec);
            expect(
              fs.existsSync(specPath),
              `Spec-verwijzing in ${d.id} bestaat niet: ${d.spec}`
            ).toBe(true);
          }
        }
      }
    });
  });
});
