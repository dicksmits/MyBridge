import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractSectieB, isInSync } from '../scripts/docs/sectieB';

describe('Sessie 93 — Documentatiescript Sectie B generator & validator', () => {
  const sampleProtocol = [
    '# Protocol Header',
    'Some text before section B',
    '<!-- BEGIN SECTIE_B -->',
    '# Deel B — Grondregels',
    '',
    'Regel 1.',
    'Regel 2.',
    '<!-- END SECTIE_B -->',
    'Some text after section B',
  ].join('\n');

  const expectedExtracted = ['# Deel B — Grondregels', '', 'Regel 1.', 'Regel 2.'].join('\n') + '\n';

  it('1. extract: normaal geval; markeringsregels zitten niet in de uitvoer', () => {
    const result = extractSectieB(sampleProtocol);
    expect(result).toBe(expectedExtracted);
    expect(result).not.toContain('<!-- BEGIN SECTIE_B -->');
    expect(result).not.toContain('<!-- END SECTIE_B -->');
    expect(result.endsWith('\n')).toBe(true);
    expect(result.endsWith('\n\n')).toBe(false);
  });

  it('2. extract: CRLF-invoer geeft dezelfde uitvoer als LF-invoer', () => {
    const crlfProtocol = sampleProtocol.replace(/\n/g, '\r\n');
    const resultFromCrlf = extractSectieB(crlfProtocol);
    const resultFromLf = extractSectieB(sampleProtocol);
    expect(resultFromCrlf).toBe(expectedExtracted);
    expect(resultFromCrlf).toBe(resultFromLf);
    expect(resultFromCrlf).not.toContain('\r');
  });

  describe('3. extract: gooit duidelijke Error bij afwijkingen', () => {
    it('gooit bij ontbrekende BEGIN', () => {
      const invalid = '# Header\nGeen begin\n<!-- END SECTIE_B -->';
      expect(() => extractSectieB(invalid)).toThrow(/BEGIN/i);
    });

    it('gooit bij ontbrekende END', () => {
      const invalid = '# Header\n<!-- BEGIN SECTIE_B -->\nGeen einde';
      expect(() => extractSectieB(invalid)).toThrow(/END/i);
    });

    it('gooit bij END vóór BEGIN', () => {
      const invalid = '# Header\n<!-- END SECTIE_B -->\nTekst\n<!-- BEGIN SECTIE_B -->';
      expect(() => extractSectieB(invalid)).toThrow(/END vóór BEGIN/i);
    });

    it('gooit bij dubbele BEGIN', () => {
      const invalid = '# Header\n<!-- BEGIN SECTIE_B -->\n<!-- BEGIN SECTIE_B -->\nTekst\n<!-- END SECTIE_B -->';
      expect(() => extractSectieB(invalid)).toThrow(/meerdere|dubbele/i);
    });
  });

  describe('4. isInSync', () => {
    it('true bij gelijke inhoud (ook bij CRLF of extra lege regels aan het einde)', () => {
      const sectieBMdWithExtraNewlinesAndCrlf = (expectedExtracted + '\r\n\r\n\r\n').replace(/\n/g, '\r\n');
      expect(isInSync(sampleProtocol, expectedExtracted)).toBe(true);
      expect(isInSync(sampleProtocol, sectieBMdWithExtraNewlinesAndCrlf)).toBe(true);
    });

    it('false bij een gewijzigd woord', () => {
      const modifiedSectieB = expectedExtracted.replace('Regel 1.', 'Regel EEN.');
      expect(isInSync(sampleProtocol, modifiedSectieB)).toBe(false);
    });
  });

  it('5. Live bewaker: docs/protocol/PROTOCOL.md en docs/ai-studio/SECTIE_B.md zijn in sync', () => {
    const protocolPath = path.resolve(__dirname, '../docs/protocol/PROTOCOL.md');
    const sectieBPath = path.resolve(__dirname, '../docs/ai-studio/SECTIE_B.md');

    expect(fs.existsSync(protocolPath)).toBe(true);
    expect(fs.existsSync(sectieBPath)).toBe(true);

    const protocolContent = fs.readFileSync(protocolPath, 'utf8');
    const sectieBContent = fs.readFileSync(sectieBPath, 'utf8');

    expect(isInSync(protocolContent, sectieBContent)).toBe(true);
  });
});
