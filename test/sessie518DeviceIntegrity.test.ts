import { describe, it, expect } from 'vitest';
import {
  buildDeviceSignatureInput,
  hashStringShort,
  shouldReportFocusLoss,
} from '../src/utils/deviceSignature';

describe('Sessie 518 — Lichte anti-cheat helper (apparaat-hash & focusverlies-drempel)', () => {
  it('maakt een deterministische korte hash zonder ruwe invoer te lekken', () => {
    const inputA = buildDeviceSignatureInput({
      platform: 'MacIntel',
      userAgent: 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36',
      screenWidth: 1440,
      screenHeight: 900,
      timezone: 'Europe/Amsterdam',
    });
    const inputB = buildDeviceSignatureInput({
      platform: 'iPad',
      userAgent: 'Mozilla/5.0 Version/17.0 Mobile Safari/604.1',
      screenWidth: 1024,
      screenHeight: 768,
      timezone: 'Europe/Amsterdam',
    });

    const hashA1 = hashStringShort(inputA);
    const hashA2 = hashStringShort(inputA);
    const hashB = hashStringShort(inputB);

    expect(hashA1).toBe(hashA2);
    expect(hashA1).not.toBe(hashB);
    expect(hashA1).toMatch(/^[0-9a-f]{8,16}$/);
    expect(hashA1).not.toContain('MacIntel');
  });

  it('rapporteert focusverlies pas vanaf 3 keer of >= 5000 ms weg (anti-spam)', () => {
    expect(shouldReportFocusLoss(1, 1200)).toBe(false);
    expect(shouldReportFocusLoss(2, 4999)).toBe(false);
    expect(shouldReportFocusLoss(3, 1000)).toBe(true);
    expect(shouldReportFocusLoss(1, 5000)).toBe(true);
  });
});
