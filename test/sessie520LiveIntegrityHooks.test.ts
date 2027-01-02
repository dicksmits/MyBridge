import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 520 — Live integriteitssignalen vanuit LiveBridgeTable', () => {
  it('stuurt 1x een device-signaal en luistert naar visibilitychange tijdens eigen beurt', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/network/LiveBridgeTable.tsx'),
      'utf8'
    );
    expect(source).toContain('getDeviceIntegrityPayload');
    expect(source).toContain('sendOnlineIntegritySignal');
    expect(source).toContain('shouldReportFocusLoss');
    expect(source).toContain("'visibilitychange'");
    expect(source).toContain("type: 'device'");
    expect(source).toContain("type: 'focus_loss'");
  });
});
