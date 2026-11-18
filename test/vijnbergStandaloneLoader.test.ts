import { describe, it, expect } from 'vitest';
import {
  parseVijnbergSimsHtml,
  sanitizeRrsFilename,
  buildBibIndexFormData,
  validateRrsContent,
} from '../scripts/vijnberg-standalone-loader';

describe('Sessie 179 — Vijnberg Standalone Loader & Parser Validator', () => {
  it('Scenario 1: parseVijnbergSimsHtml haalt opties correct uit <select name=sims>', () => {
    const mockHtml = `
      <html>
        <body>
          <form method="post" action="bib_index.php">
            <select name=sims size=10 style="width: 320px;">
              <option value="r240118.rrs">R-competitie 18 januari 2024</option>
              <option value="r240125.rrs">R-competitie 25 januari 2024 — René & Café</option>
              <option value="">-- Maak een keuze --</option>
            </select>
          </form>
        </body>
      </html>
    `;

    const items = parseVijnbergSimsHtml(mockHtml);
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      filename: 'r240118.rrs',
      title: 'R-competitie 18 januari 2024',
    });
    expect(items[1].filename).toBe('r240125.rrs');
    expect(items[1].title).toContain('René & Café');
  });

  it('Scenario 2: sanitizeRrsFilename valideert en normaliseert bestandsnamen en weert path-traversal', () => {
    expect(sanitizeRrsFilename('r240118.rrs')).toBe('r240118.rrs');
    expect(sanitizeRrsFilename('r240118')).toBe('r240118.rrs');
    expect(sanitizeRrsFilename('R240118.RRS')).toBe('R240118.rrs');

    // Path traversal en ongeldige tekens moeten falen
    expect(() => sanitizeRrsFilename('../secret.txt')).toThrow(/ongeldig/i);
    expect(() => sanitizeRrsFilename('sub/dir/test.rrs')).toThrow(/ongeldig/i);
    expect(() => sanitizeRrsFilename('test\\file.rrs')).toThrow(/ongeldig/i);
    expect(() => sanitizeRrsFilename('')).toThrow(/ongeldig/i);
  });

  it('Scenario 3: buildBibIndexFormData stelt het correcte POST-formulier samen', () => {
    const paramsR = buildBibIndexFormData('24', 'R');
    expect(paramsR.get('jaarlijst')).toBe('24');
    expect(paramsR.get('radTr')).toBe('Rtr');

    const paramsE = buildBibIndexFormData('23', 'E');
    expect(paramsE.get('jaarlijst')).toBe('23');
    expect(paramsE.get('radTr')).toBe('Etr');
  });

  it('Scenario 4: validateRrsContent koppelt aan de MyBridge RRS-parser en levert gestructureerde rapportage', () => {
    const mockRrs = `
[Tour]
Event = Ranshuysen Donderdagavond
Date = 2024-01-18
Scoring = Matchpoints

[Board 1]
Dealer = N
Vulnab = None
Deal = N:AKQ2.AKQ2.AKQ.AK J876.876.J87.J87 T954.T95.T95.954 3.J43.6432.T7632
Contract = 7NT
Declarer = N
NrTricks = 13
DateScorNS = 1520
fr1 = 1^1520^0^100^0
fr2 = 1^1020^0^50^50
    `.trim();

    const report = validateRrsContent(mockRrs, 'r240118.rrs');
    expect(report.success).toBe(true);
    expect(report.filename).toBe('r240118.rrs');
    expect(report.title).toBe('Ranshuysen Donderdagavond');
    expect(report.scoringType).toBe('matchpoints');
    expect(report.scoringLabel).toBe('Paren');
    expect(report.boardCount).toBe(1);
    expect(report.totalResultRows).toBe(2);
    expect(report.warnings).toHaveLength(0);
  });

  it('Scenario 5: validateRrsContent rapporteert waarschuwingen bij onvolledige kaartverdelingen', () => {
    const incompleteRrs = `
[Tour]
Event = Test Toernooi met onvolledig spel
Scoring = IMP

[Board 1]
Dealer = N
Vulnab = NS
Deal = N:AK.AK.AK.AK 43.43.432.432 65.65.654.654 JT987.JT987.JT.T9
Contract = 4H
Declarer = N
NrTricks = 10
    `.trim();

    const report = validateRrsContent(incompleteRrs, 'incomplete.rrs');
    expect(report.success).toBe(true);
    expect(report.scoringType).toBe('imp');
    expect(report.scoringLabel).toBe('Viertallen');
    expect(report.warnings.length).toBeGreaterThan(0);
    expect(report.warnings[0]).toContain('Spel 1');
  });
});
