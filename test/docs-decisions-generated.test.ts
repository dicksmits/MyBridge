import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  parseSessionDecisions,
  SessionRecord,
  parseRecord,
  TOEGELATEN_DOMEINEN,
} from '../scripts/docs/sessions';
import {
  stripGenerated,
  renderDecisionsBlock,
  replaceDecisionsBlock,
  BEGIN_DECISIONS_MARKER,
  END_DECISIONS_MARKER,
  parseDecisionFile,
} from '../scripts/docs/decisions';

describe('Sessie 96 — Besluiten Generatie & Validatie', () => {
  const dummyRecord96 = (besluiten: string, sessie = 96): SessionRecord => ({
    sessie,
    datum: '2026-11-10',
    titel: 'Test sessie',
    domein: 'process',
    gedaan: 'Iets gedaan.',
    besluiten,
    open: 'Geen.',
    bestandsnaam: `S${String(sessie).padStart(3, '0')}.md`,
  });

  describe('parseSessionDecisions', () => {
    it('parseert geldige besluiten correct voor sessie >= 96', () => {
      const rec = dummyRecord96(
        '- [process] Besluit een. Reden: Reden een.\n- [ui] Besluit twee. Reden: Reden twee.'
      );
      const decisions = parseSessionDecisions(rec);
      expect(decisions).toEqual([
        { domein: 'process', besluit: 'Besluit een.', reden: 'Reden een.' },
        { domein: 'ui', besluit: 'Besluit twee.', reden: 'Reden twee.' },
      ]);
    });

    it('geeft een lege array terug bij "Geen."', () => {
      const rec = dummyRecord96('Geen.');
      const decisions = parseSessionDecisions(rec);
      expect(decisions).toEqual([]);
    });

    it('faalt bij een lege sectie Besluiten voor sessie >= 96', () => {
      const rec = dummyRecord96('   ');
      expect(() => parseSessionDecisions(rec)).toThrow(/lege sectie besluiten/i);
    });

    it('faalt wanneer "Geen." wordt gecombineerd met andere regels', () => {
      const rec = dummyRecord96('Geen.\n- [process] Extra besluit. Reden: Reden.');
      expect(() => parseSessionDecisions(rec)).toThrow(/geen.*gecombineerd/i);
    });

    it('faalt bij een regel die niet begint met "- ["', () => {
      const rec = dummyRecord96('Dit is vrije tekst zonder streepje en haakje.');
      expect(() => parseSessionDecisions(rec)).toThrow(/beginnen met "- \["/i);
    });

    it('faalt bij een ongeldig domein', () => {
      const rec = dummyRecord96('- [onbekend] Bod gedaan. Reden: Geen idee.');
      expect(() => parseSessionDecisions(rec)).toThrow(/ongeldig domein/i);
    });

    it('faalt bij een ontbrekende reden (geen " Reden: ")', () => {
      const rec = dummyRecord96('- [ui] Alleen een besluit zonder de scheider.');
      expect(() => parseSessionDecisions(rec)).toThrow(/ontbrekende reden/i);
    });

    it('faalt bij een ontbrekend besluit', () => {
      const rec = dummyRecord96('- [ui]  Reden: Alleen een reden.');
      expect(() => parseSessionDecisions(rec)).toThrow(/ontbrekend besluit/i);
    });

    it('faalt bij een lege reden', () => {
      const rec = dummyRecord96('- [ui] Besluit tekst. Reden:   ');
      expect(() => parseSessionDecisions(rec)).toThrow(/ontbrekende reden/i);
    });

    it('keurt records < 96 met vrije tekst niet af en geeft een lege array terug', () => {
      const rec95 = dummyRecord96('Vrije tekst van voor sessie 96.\nNog een regel.', 95);
      expect(parseSessionDecisions(rec95)).toEqual([]);
    });
  });

  describe('stripGenerated', () => {
    it('geeft het gecureerde deel zonder blok terug', () => {
      const curated = `---
domein: ui
omschrijving: Test
---

### UI-001 · Titel
Status: actief
Bron: sessie 48
Besluit: Tekst
`;
      const full = `${curated}
Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
${BEGIN_DECISIONS_MARKER}
(nog geen besluiten vanaf sessie 96)
${END_DECISIONS_MARKER}
`;
      const stripped = stripGenerated(full);
      expect(stripped.trim()).toBe(curated.trim());
    });

    it('gooit een fout bij ontbrekende markering', () => {
      const noMarkers = `### UI-001 · Titel\nStatus: actief\nBron: sessie 48\nBesluit: Tekst`;
      expect(() => stripGenerated(noMarkers)).toThrow(/ontbrekende marker/i);
    });

    it('gooit een fout bij dubbele markeringen', () => {
      const duplicate = `${BEGIN_DECISIONS_MARKER}\n${BEGIN_DECISIONS_MARKER}\n${END_DECISIONS_MARKER}`;
      expect(() => stripGenerated(duplicate)).toThrow(/dubbele marker/i);
    });

    it('gooit een fout bij omgekeerde markeringen', () => {
      const reversed = `${END_DECISIONS_MARKER}\n${BEGIN_DECISIONS_MARKER}`;
      expect(() => stripGenerated(reversed)).toThrow(/volgordefout/i);
    });

    it('telt het gegenereerde blok niet mee voor de 15.000 bytes limiet in parseDecisionFile', () => {
      // Maak een curated deel van ~14.000 bytes
      const padding = 'X'.repeat(13500);
      const curatedMd = `---
domein: ui
omschrijving: Test omvang
---

### UI-001 · Titel
Status: actief
Bron: sessie 48
Besluit: ${padding}
`;
      // Gegenereerd blok van ~3.000 bytes, waardoor het totaal > 16.000 bytes is
      const genPadding = 'Y'.repeat(3000);
      const fullMd = `${curatedMd}
Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
${BEGIN_DECISIONS_MARKER}
${genPadding}
${END_DECISIONS_MARKER}
`;
      expect(new TextEncoder().encode(fullMd).length).toBeGreaterThan(15000);
      expect(new TextEncoder().encode(curatedMd).length).toBeLessThan(15000);

      // parseDecisionFile moet slagen omdat stripGenerated het gegenereerde blok verwijdert
      const parsed = parseDecisionFile(fullMd, 'ui.md');
      expect(parsed.domein).toBe('ui');
      expect(parsed.besluiten.length).toBe(1);
    });
  });

  describe('renderDecisionsBlock', () => {
    it('geeft "(nog geen besluiten vanaf sessie 96)" bij lege toestand', () => {
      const records: SessionRecord[] = [dummyRecord96('Geen.', 96)];
      const block = renderDecisionsBlock('process', records);
      expect(block.trim()).toBe('(nog geen besluiten vanaf sessie 96)');
    });

    it('genereert de juiste ID-vorm en velden voor besluiten', () => {
      const records: SessionRecord[] = [
        dummyRecord96('- [process] Eerste regel. Reden: Eerste reden.', 96),
      ];
      const block = renderDecisionsBlock('process', records);
      expect(block).toContain('### PRC-S096-1');
      expect(block).toContain('Status: actief');
      expect(block).toContain('Bron: sessie 96');
      expect(block).toContain('Besluit: Eerste regel.');
      expect(block).toContain('Reden: Eerste reden.');
    });

    it('kent volgnummers 1 en 2 toe aan twee besluiten in één sessie voor hetzelfde domein', () => {
      const records: SessionRecord[] = [
        dummyRecord96(
          '- [process] Besluit A. Reden: Reden A.\n- [process] Besluit B. Reden: Reden B.',
          96
        ),
      ];
      const block = renderDecisionsBlock('process', records);
      expect(block).toContain('### PRC-S096-1');
      expect(block).toContain('### PRC-S096-2');
      expect(block.indexOf('### PRC-S096-1')).toBeLessThan(block.indexOf('### PRC-S096-2'));
    });

    it('sorteert oplopend op sessienummer en daarbinnen op regelvolgorde', () => {
      const rec97 = dummyRecord96('- [process] Besluit 97. Reden: Reden 97.', 97);
      const rec96 = dummyRecord96(
        '- [process] Besluit 96-1. Reden: Reden 96-1.\n- [process] Besluit 96-2. Reden: Reden 96-2.',
        96
      );
      // Geef ze in willekeurige volgorde mee
      const block = renderDecisionsBlock('process', [rec97, rec96]);
      const idx96_1 = block.indexOf('### PRC-S096-1');
      const idx96_2 = block.indexOf('### PRC-S096-2');
      const idx97_1 = block.indexOf('### PRC-S097-1');

      expect(idx96_1).toBeLessThan(idx96_2);
      expect(idx96_2).toBeLessThan(idx97_1);
    });
  });

  describe('replaceDecisionsBlock', () => {
    it('vervangt alleen de tekst tussen de markeringen en laat de rest ongewijzigd', () => {
      const initial = `Top content\n${BEGIN_DECISIONS_MARKER}\nOud blok\n${END_DECISIONS_MARKER}\nBottom content`;
      const updated = replaceDecisionsBlock(initial, 'Nieuw gegenereerd blok');
      expect(updated).toBe(
        `Top content\n${BEGIN_DECISIONS_MARKER}\nNieuw gegenereerd blok\n${END_DECISIONS_MARKER}\nBottom content`
      );
    });

    it('faalt bij ontbrekende markeringen', () => {
      expect(() => replaceDecisionsBlock('Zonder markeringen', 'Blok')).toThrow(/ontbrekende marker/i);
    });

    it('faalt bij dubbele of omgekeerde markeringen', () => {
      const dup = `${BEGIN_DECISIONS_MARKER}\n${BEGIN_DECISIONS_MARKER}\n${END_DECISIONS_MARKER}`;
      expect(() => replaceDecisionsBlock(dup, 'Blok')).toThrow(/dubbele marker/i);

      const rev = `${END_DECISIONS_MARKER}\n${BEGIN_DECISIONS_MARKER}`;
      expect(() => replaceDecisionsBlock(rev, 'Blok')).toThrow(/volgordefout/i);
    });
  });

  describe('Live bewakers', () => {
    const sessionsDir = path.resolve(__dirname, '../docs/sessions');
    const decisionsDir = path.resolve(__dirname, '../docs/decisions');

    it('Live bewaker a: elk sessierecord in docs/sessions/ parset', () => {
      const files = fs.readdirSync(sessionsDir).filter((f) => /^S\d{3}\.md$/.test(f));
      expect(files.length).toBeGreaterThan(0);
      for (const f of files) {
        const content = fs.readFileSync(path.join(sessionsDir, f), 'utf8');
        expect(() => parseRecord(content, f)).not.toThrow();
      }
    });

    it('Live bewaker b: het blok in elk domeinbestand is gelijk aan wat renderDecisionsBlock oplevert', () => {
      const sessionFiles = fs.readdirSync(sessionsDir).filter((f) => /^S\d{3}\.md$/.test(f));
      const records: SessionRecord[] = sessionFiles.map((f) =>
        parseRecord(fs.readFileSync(path.join(sessionsDir, f), 'utf8'), f)
      );

      for (const domein of TOEGELATEN_DOMEINEN) {
        const filePath = path.join(decisionsDir, `${domein}.md`);
        expect(fs.existsSync(filePath), `Bestand ${filePath} bestaat niet`).toBe(true);
        const content = fs.readFileSync(filePath, 'utf8');

        const beginIdx = content.indexOf(BEGIN_DECISIONS_MARKER);
        const endIdx = content.indexOf(END_DECISIONS_MARKER);
        expect(beginIdx, `BEGIN_MARKER ontbreekt in ${domein}.md`).toBeGreaterThan(-1);
        expect(endIdx, `END_MARKER ontbreekt in ${domein}.md`).toBeGreaterThan(beginIdx);

        const insideBlock = content.slice(beginIdx + BEGIN_DECISIONS_MARKER.length, endIdx).trim();
        const expectedBlock = renderDecisionsBlock(domein, records).trim();
        expect(insideBlock, `Blok in ${domein}.md wijkt af van renderDecisionsBlock`).toBe(expectedBlock);
      }
    });

    it('Live bewaker c: DECISIONS.md is maximaal 1000 bytes en bevat geen regel die met "### " begint', () => {
      const decisionsMdPath = path.resolve(__dirname, '../DECISIONS.md');
      expect(fs.existsSync(decisionsMdPath)).toBe(true);
      const content = fs.readFileSync(decisionsMdPath, 'utf8');
      const byteLength = new TextEncoder().encode(content).length;

      expect(byteLength, `DECISIONS.md is groter dan 1000 bytes (${byteLength} bytes)`).toBeLessThanOrEqual(
        1000
      );

      const lines = content.split('\n');
      const h3Lines = lines.filter((l) => l.startsWith('### '));
      expect(h3Lines, `DECISIONS.md bevat "### " koppen: ${h3Lines.join(', ')}`).toEqual([]);
    });

    it('Live bewaker d: elk domeinbestand heeft precies één markeringspaar', () => {
      for (const domein of TOEGELATEN_DOMEINEN) {
        const filePath = path.join(decisionsDir, `${domein}.md`);
        const content = fs.readFileSync(filePath, 'utf8');

        const beginCount = (content.match(new RegExp(BEGIN_DECISIONS_MARKER, 'g')) || []).length;
        const endCount = (content.match(new RegExp(END_DECISIONS_MARKER, 'g')) || []).length;

        expect(beginCount, `BEGIN_MARKER in ${domein}.md komt ${beginCount}x voor`).toBe(1);
        expect(endCount, `END_MARKER in ${domein}.md komt ${endCount}x voor`).toBe(1);
      }
    });
  });
});
