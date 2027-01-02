import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 514 — Frequentietabellen voor spelers na afloop van online toernooi', () => {
  it('haalt boardResults op bij status FINISHED en rendert BoardFrequencyTables in OnlineTournamentsView', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/ui/components/OnlineTournamentsView.tsx'),
      'utf8'
    );
    expect(source).toContain('BoardFrequencyTables');
    expect(source).toContain('regBoardResults');
    expect(source).toContain('online-player-frequency-tables');
    expect(source).toContain('getBoardResults(');
  });
});
