import { describe, it, expect } from 'vitest';
import {
  APP_SESSION,
  APP_VERSION,
  APP_BUILD_DATE,
  getFormattedVersion,
} from '../src/config/version';

describe('Sessie 301 — Centrale versieconfiguratie & Grondregel B17 (NL/EN/FR)', () => {
  it('definieert geldige sessie en versienummers', () => {
    expect(APP_SESSION).toBe(301);
    expect(APP_VERSION).toBe('Alpha 0.301');
    expect(APP_BUILD_DATE).toBe('2026-12-04');
  });

  it('formatteert het versielabel correct in alle drie de talen (NL, EN, FR)', () => {
    expect(getFormattedVersion('nl')).toBe('Versie: Alpha 0.301 (2026-12-04)');
    expect(getFormattedVersion('en')).toBe('Version: Alpha 0.301 (2026-12-04)');
    expect(getFormattedVersion('fr')).toBe('Version : Alpha 0.301 (2026-12-04)');
  });
});
