import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 511 — Gesloten TD-broadcastbericht persistent onthouden per toernooi', () => {
  it('leest en bewaart dismissedAnnouncementId in localStorage per tournamentId', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/network/LiveBridgeTable.tsx'),
      'utf8'
    );
    expect(source).toContain('mybridge_dismissed_td_announcement_');
    expect(source).toContain('localStorage.getItem(');
    expect(source).toContain('localStorage.setItem(');
  });
});
