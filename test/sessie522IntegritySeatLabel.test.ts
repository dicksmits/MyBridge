import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 522 — Integrity-signal stuurt seatLabel mee', () => {
  it('voegt seatLabel toe aan OnlineIntegritySignalPayload en stuurt tableState.role mee vanuit LiveBridgeTable', () => {
    const client = readFileSync(
      resolve(__dirname, '../src/network/onlineTournamentClient.ts'),
      'utf8'
    );
    const table = readFileSync(
      resolve(__dirname, '../src/network/LiveBridgeTable.tsx'),
      'utf8'
    );
    expect(client).toContain('seatLabel?: string;');
    expect(table).toContain('seatLabel: seatRole');
  });
});
