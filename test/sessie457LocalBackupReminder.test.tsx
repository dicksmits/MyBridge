import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  BACKUP_SNOOZED_UNTIL_KEY,
  LAST_BACKUP_AT_KEY,
  buildLocalBackupBundle,
  exportLocalBackupJson,
  getLocalBackupStats,
  importLocalBackupJson,
  markBackupCompleted,
  snoozeBackupReminder,
} from '../src/storage/localBackup';
import {
  recordPairsInTdAddressBook,
  TD_ADDRESS_BOOK_STORAGE_KEY,
} from '../src/storage/tdAddressBook';
import { TdDashboard } from '../src/components/TdDashboard';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function seedPairs(count: number): void {
  const pairs = Array.from({ length: count }, (_, idx) => ({
    player1Name: `Speler A${idx + 1}`,
    player2Name: `Speler B${idx + 1}`,
  }));
  recordPairsInTdAddressBook(pairs, '2026-12-30T10:00:00.000Z');
}

describe('Sessie 457 — Back-upwaarschuwing voor lokale data & centrale export', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: createMemoryStorage(),
        location: { hash: '', pathname: '/', origin: 'https://mybridge.test', search: '' },
        dispatchEvent: () => true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: origWindow,
    });
    vi.restoreAllMocks();
  });

  it('1. berekent shouldWarn, snooze en lastBackupAt exact volgens de drempels (>= 10 records of >= 50 KB, > 30 dagen)', () => {
    const now = Date.parse('2026-12-30T12:00:00.000Z');

    // Klein adresboek (< 10 records en < 50 KB): geen waarschuwing
    seedPairs(3);
    let stats = getLocalBackupStats(now);
    expect(stats.shouldWarn).toBe(false);
    expect(stats.shouldAutoOpenModal).toBe(false);

    // 10 paren zonder eerdere back-up: waarschuwing aan, modal nog uit
    seedPairs(10);
    stats = getLocalBackupStats(now);
    expect(stats.pairCount).toBe(10);
    expect(stats.shouldWarn).toBe(true);
    expect(stats.shouldAutoOpenModal).toBe(false);

    // Snooze 7 dagen: waarschuwing uit
    snoozeBackupReminder(7, now);
    stats = getLocalBackupStats(now + 24 * 60 * 60 * 1000);
    expect(stats.isSnoozed).toBe(true);
    expect(stats.shouldWarn).toBe(false);

    // Na 8 dagen verloopt snooze: waarschuwing weer aan
    stats = getLocalBackupStats(now + 8 * 24 * 60 * 60 * 1000);
    expect(stats.isSnoozed).toBe(false);
    expect(stats.shouldWarn).toBe(true);

    // Back-up gemaakt: zet mybridge_last_backup_at en wist snooze
    markBackupCompleted('2026-12-30T12:00:00.000Z');
    expect(window.localStorage.getItem(LAST_BACKUP_AT_KEY)).toBe('2026-12-30T12:00:00.000Z');
    expect(window.localStorage.getItem(BACKUP_SNOOZED_UNTIL_KEY)).toBeNull();
    stats = getLocalBackupStats(now + 10 * 24 * 60 * 60 * 1000);
    expect(stats.shouldWarn).toBe(false);

    // Na 31 dagen sinds laatste back-up: waarschuwing weer aan
    stats = getLocalBackupStats(now + 31 * 24 * 60 * 60 * 1000);
    expect(stats.isOlderThan30Days).toBe(true);
    expect(stats.shouldWarn).toBe(true);
  });

  it('2. activeert auto-open modal alleen bij ontbrekende lastBackupAt en > 25 paren (of > 250 KB) zonder snooze', () => {
    const now = Date.parse('2026-12-30T12:00:00.000Z');
    seedPairs(26);
    const stats = getLocalBackupStats(now);
    expect(stats.shouldWarn).toBe(true);
    expect(stats.shouldAutoOpenModal).toBe(true);

    markBackupCompleted('2026-12-30T12:00:00.000Z');
    expect(getLocalBackupStats(now + 40 * 24 * 60 * 60 * 1000).shouldAutoOpenModal).toBe(false);
  });

  it('3. exporteert en importeert een centrale gebundelde JSON-back-up met schemaVersion en exportedAt', () => {
    seedPairs(2);
    window.localStorage.setItem('mybridge_player_preferences', JSON.stringify({ theme: 'dark' }));
    window.localStorage.setItem('unrelated_key', 'niet-exporteren');

    const bundle = buildLocalBackupBundle('2026-12-30T12:00:00.000Z');
    expect(bundle.schemaVersion).toBe(1);
    expect(bundle.exportedAt).toBe('2026-12-30T12:00:00.000Z');
    expect(bundle.data[TD_ADDRESS_BOOK_STORAGE_KEY]).toBeTruthy();
    expect(bundle.data['mybridge_player_preferences']).toBeTruthy();
    expect(bundle.data['unrelated_key']).toBeUndefined();
    expect(bundle.data[LAST_BACKUP_AT_KEY]).toBeUndefined();

    const json = exportLocalBackupJson('2026-12-30T12:00:00.000Z');
    window.localStorage.clear();
    expect(window.localStorage.getItem(TD_ADDRESS_BOOK_STORAGE_KEY)).toBeNull();

    const restored = importLocalBackupJson(json);
    expect(restored.restoredKeys).toBeGreaterThanOrEqual(2);
    expect(window.localStorage.getItem(TD_ADDRESS_BOOK_STORAGE_KEY)).toContain('Speler A1');
    expect(window.localStorage.getItem('mybridge_player_preferences')).toContain('dark');

    expect(() => importLocalBackupJson('{"foo":"bar"}')).toThrow('INVALID_BACKUP_JSON');
  });

  it('4. rendert de zachte back-upbanner in TdDashboard bij >= 10 paren zonder recente back-up, en verbergt die bij kleine opslag of na back-up', () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 't-457',
          initialTdToken: 'td-tok',
          initialMode: 'online',
          initialStatus: { title: 'Club Drive', status: 'OPEN', mode: 'online' },
        }),
      })
    );
    expect(emptyHtml).not.toContain('data-testid="td-backup-warning-banner"');
    expect(emptyHtml).not.toContain('data-testid="td-backup-modal"');
    expect(emptyHtml).toContain('data-testid="td-debug-backup-export-btn"');
    expect(emptyHtml).toContain('data-testid="td-debug-backup-import-btn"');

    seedPairs(12);
    const warnHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 't-457',
          initialTdToken: 'td-tok',
          initialMode: 'online',
          initialStatus: { title: 'Club Drive', status: 'OPEN', mode: 'online' },
        }),
      })
    );
    expect(warnHtml).toContain('data-testid="td-backup-warning-banner"');
    expect(warnHtml).toContain('data-testid="td-backup-export-btn"');
    expect(warnHtml).toContain('data-testid="td-backup-snooze-btn"');
    expect(warnHtml).not.toContain('data-testid="td-backup-modal"');

    // Bij > 25 paren zonder ooit gemaakte back-up wordt het back-upvenster automatisch getoond
    seedPairs(26);
    const modalHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 't-457',
          initialTdToken: 'td-tok',
          initialMode: 'online',
          initialStatus: { title: 'Club Drive', status: 'OPEN', mode: 'online' },
        }),
      })
    );
    expect(modalHtml).toContain('data-testid="td-backup-modal"');
  });

  it('5. houdt 100% NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 457 vertaalsleutels', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'backupBannerTekst',
      'backupLeeftijdNooit',
      'backupLeeftijdOud',
      'backupMaakKnop',
      'backupLaterKnop',
      'backupCentraalTitel',
      'backupExporteerKnop',
      'backupImporteerKnop',
      'backupVoltooidMelding',
      'backupGeimporteerdMelding',
      'backupOngeldigJson',
      'backupModalTitel',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });
});
