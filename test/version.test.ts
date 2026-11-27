import { describe, it, expect } from 'vitest';
import {
  APP_SESSION,
  APP_VERSION,
  APP_BUILD_DATE,
  getFormattedVersion,
} from '../src/config/version';

describe('Sessie 244 — Centrale versieconfiguratie & Grondregel B17 (NL/EN/FR)', () => {
  it('definieert geldige sessie en versienummers', () => {
    expect(APP_SESSION).toBe(244);
    expect(APP_VERSION).toBe('Alpha 0.244');
    expect(APP_BUILD_DATE).toBe('2026-11-27');
  });

  it('formatteert het versielabel correct in alle drie de talen (NL, EN, FR)', () => {
    expect(getFormattedVersion('nl')).toBe('Versie: Alpha 0.244 (2026-11-27)');
    expect(getFormattedVersion('en')).toBe('Version: Alpha 0.244 (2026-11-27)');
    expect(getFormattedVersion('fr')).toBe('Version : Alpha 0.244 (2026-11-27)');
  });
});
