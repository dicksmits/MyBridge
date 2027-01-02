import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 510 — Oplossen van review-flag in Stap 5 werkt ook spelerstafel bij', () => {
  it('roept in handleResolveFlag ook resolveOnlineTableTdCall aan voor echte tafel-IDs', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/components/TdOnlineTournamentPanel.tsx'),
      'utf8'
    );
    expect(source).toContain('resolveOnlineTableTdCall(');
    expect(source).toContain("targetTableId !== 'GENERAL'");
  });
});
