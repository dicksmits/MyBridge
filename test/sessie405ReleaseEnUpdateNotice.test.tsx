import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { APP_RELEASE_NUMBER } from '../src/config/version';
import { GITHUB_RELEASES_URL } from '../src/config/support';
import { RELEASE_NOTES, getReleaseNotes } from '../src/data/releaseNotes';
import {
  LAST_SEEN_VERSION_STORAGE_KEY,
  isOudereVersieDan,
  evalueerUpdateNoticeBijOpstart,
  markeerUpdateNoticeGezien,
  type StorageLike,
} from '../src/utils/updateNotice';
import { UpdateNoticeModal } from '../src/ui/components/UpdateNoticeModal';

function maakMemoryStorage(initieel: Record<string, string> = {}): StorageLike & {
  data: Record<string, string>;
} {
  const data: Record<string, string> = { ...initieel };
  return {
    data,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

describe('Sessie 405 — Alpha 1.1.0 Release Notes, Update Notice & Over-tabs (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. centrale releaseNotes-bron bevat 1.2.0 highlights (6), changelog (2 categorieën, 6 items) en vorige versie Alpha 1.1.0 in NL, EN en FR', () => {
    expect(RELEASE_NOTES.version).toBe('1.2.0');
    expect(APP_RELEASE_NUMBER).toBe('1.2.0');

    for (const taal of ['nl', 'en', 'fr'] as const) {
      const notes = getReleaseNotes(taal);
      expect(notes.version).toBe('1.2.0');
      expect(notes.highlights).toHaveLength(6);
      expect(notes.changelog).toHaveLength(2);
      expect(notes.previousVersions).toContain('Alpha 1.1.0');

      for (const hl of notes.highlights) {
        expect(hl.title.trim().length).toBeGreaterThan(3);
        expect(hl.description.trim().length).toBeGreaterThan(8);
      }

      const totaalItems = notes.changelog.reduce((sum, cat) => sum + cat.items.length, 0);
      expect(totaalItems).toBe(6);

      for (const cat of notes.changelog) {
        expect(cat.title.trim().length).toBeGreaterThan(3);
        for (const item of cat.items) {
          expect(item.trim().length).toBeGreaterThan(8);
        }
      }
    }

    const nlText = JSON.stringify(getReleaseNotes('nl'));
    const enText = JSON.stringify(getReleaseNotes('en'));
    const frText = JSON.stringify(getReleaseNotes('fr'));
    expect(nlText).toContain('Biedscherm');
    expect(nlText).toContain('Handwerkplaats');
    expect(enText).toContain('Bidding screen');
    expect(enText).toContain('Hand composer');
    expect(frText).toContain('Écran d’enchères');
    expect(frText).toContain('Atelier de mains');
  });

  it('2. updateNotice-logica: nieuwe gebruiker krijgt direct 1.2.0 zonder popup, bestaande gebruiker ziet popup éénmalig', () => {
    expect(LAST_SEEN_VERSION_STORAGE_KEY).toBe('mybridge_last_seen_version');

    expect(isOudereVersieDan('1.0.0', '1.2.0')).toBe(true);
    expect(isOudereVersieDan('Alpha 1.1.0', '1.2.0')).toBe(true);
    expect(isOudereVersieDan('Alpha 1.0.0-dev.403', '1.2.0')).toBe(true);
    expect(isOudereVersieDan('0.372', '1.2.0')).toBe(true);
    expect(isOudereVersieDan('1.2.0', '1.2.0')).toBe(false);
    expect(isOudereVersieDan('Alpha 1.2.0', '1.2.0')).toBe(false);
    expect(isOudereVersieDan('1.3.0', '1.2.0')).toBe(false);

    // Nieuwe gebruiker: geen opgeslagen versie -> geen melding, wel direct 1.2.0 opslaan
    const nieuweStorage = maakMemoryStorage();
    expect(evalueerUpdateNoticeBijOpstart('1.2.0', nieuweStorage)).toBe(false);
    expect(nieuweStorage.data[LAST_SEEN_VERSION_STORAGE_KEY]).toBe('1.2.0');

    // Bestaande gebruiker (bijv. 1.1.0): melding moet zichtbaar zijn
    const bestaandeStorage = maakMemoryStorage({
      [LAST_SEEN_VERSION_STORAGE_KEY]: '1.1.0',
    });
    expect(evalueerUpdateNoticeBijOpstart('1.2.0', bestaandeStorage)).toBe(true);
    // Blijft zichtbaar totdat gebruiker sluit of doorklikt
    expect(bestaandeStorage.data[LAST_SEEN_VERSION_STORAGE_KEY]).toBe('1.1.0');

    markeerUpdateNoticeGezien('1.2.0', bestaandeStorage);
    expect(bestaandeStorage.data[LAST_SEEN_VERSION_STORAGE_KEY]).toBe('1.2.0');
    expect(evalueerUpdateNoticeBijOpstart('1.2.0', bestaandeStorage)).toBe(false);

    // Zonder storage (SSR / geblokkeerd): veilig false
    expect(evalueerUpdateNoticeBijOpstart('1.2.0', null)).toBe(false);
  });

  it('3. UpdateNoticeModal rendert highlights en 2 actieknoppen (Sluiten & Bekijk in Over & Credits) voor oudere versies in NL/EN/FR', () => {
    for (const cfg of [
      { taal: 'nl' as const, sluiten: 'Sluiten', bekijk: 'Bekijk in Over &amp; Credits' },
      { taal: 'en' as const, sluiten: 'Close', bekijk: 'View in About &amp; Credits' },
      { taal: 'fr' as const, sluiten: 'Fermer', bekijk: 'Voir dans À propos &amp; Crédits' },
    ]) {
      const storage = maakMemoryStorage({ [LAST_SEEN_VERSION_STORAGE_KEY]: 'Alpha 1.1.0' });
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <UpdateNoticeModal storage={storage} />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="update-notice-modal"');
      expect(html).toContain('1.2.0');
      expect(html).toContain('data-testid="update-notice-close-btn"');
      expect(html).toContain('data-testid="update-notice-view-over-btn"');
      expect(html).toContain(cfg.sluiten);
      expect(html).toContain(cfg.bekijk);
      expect(html).toContain('7×5');
    }

    // Nieuwe gebruiker: geen modal
    const freshStorage = maakMemoryStorage();
    const freshHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <UpdateNoticeModal storage={freshStorage} />
      </I18nProvider>
    );
    expect(freshHtml).toBe('');
    expect(freshStorage.data[LAST_SEEN_VERSION_STORAGE_KEY]).toBe('1.2.0');

    // Al geziene versie: geen modal
    const seenStorage = maakMemoryStorage({ [LAST_SEEN_VERSION_STORAGE_KEY]: '1.2.0' });
    const seenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <UpdateNoticeModal storage={seenStorage} />
      </I18nProvider>
    );
    expect(seenHtml).toBe('');
  });

  it('4. Over & Credits bevat 3 tabs en toont Nieuw in 1.2.0 en Installatie & Downloads in NL, EN en FR', () => {
    expect(GITHUB_RELEASES_URL).toBe('https://github.com/dicksmits/MyBridge/releases');

    for (const cfg of [
      {
        taal: 'nl' as const,
        tabOverzicht: 'Over &amp; Credits',
        tabNieuw: 'Nieuw in 1.2.0',
        tabInstallatie: 'Installatie &amp; Downloads',
        pwaAuto: 'automatisch bijgewerkt',
      },
      {
        taal: 'en' as const,
        tabOverzicht: 'About &amp; Credits',
        tabNieuw: 'What’s New in 1.2.0',
        tabInstallatie: 'Installation &amp; Downloads',
        pwaAuto: 'updated automatically',
      },
      {
        taal: 'fr' as const,
        tabOverzicht: 'À propos &amp; Crédits',
        tabNieuw: 'Nouveautés 1.2.0',
        tabInstallatie: 'Installation &amp; Téléchargements',
        pwaAuto: 'mises à jour automatiquement',
      },
    ]) {
      stelActieveTaalIn(cfg.taal);

      // Standaardtab Overzicht
      const overzichtHtml = renderToStaticMarkup(<App initieleTab="over" />);
      expect(overzichtHtml).toContain('data-testid="over-tab-overzicht"');
      expect(overzichtHtml).toContain('data-testid="over-tab-vernieuwingen"');
      expect(overzichtHtml).toContain('data-testid="over-tab-installatie"');
      expect(overzichtHtml).toContain(cfg.tabOverzicht);
      expect(overzichtHtml).toContain(cfg.tabNieuw);
      expect(overzichtHtml).toContain(cfg.tabInstallatie);
      expect(overzichtHtml).toContain('data-testid="over-voorbeeldsystemen-sectie"');

      // Tab Nieuw in 1.2.0
      const nieuwHtml = renderToStaticMarkup(
        <App initieleTab="over" initieleOverSubTab="vernieuwingen" />
      );
      expect(nieuwHtml).toContain('data-testid="over-vernieuwingen-sectie"');
      expect(nieuwHtml).toContain('7×5');
      expect(nieuwHtml).toContain('data-testid="over-versiehistorie"');
      expect(nieuwHtml).toContain('Alpha 1.1.0');
      expect(nieuwHtml).not.toContain('data-testid="over-voorbeeldsystemen-sectie"');

      // Tab Installatie & Downloads
      const installHtml = renderToStaticMarkup(
        <App initieleTab="over" initieleOverSubTab="installatie" />
      );
      expect(installHtml).toContain('data-testid="over-installatie-sectie"');
      expect(installHtml).toContain('Chrome');
      expect(installHtml).toContain('Android');
      expect(installHtml).toContain('Safari');
      expect(installHtml).toContain(cfg.pwaAuto);
      expect(installHtml).toContain('Windows');
      expect(installHtml).toContain('macOS');
      expect(installHtml).toContain('Linux');
      expect(installHtml).toContain('.AppImage');
      expect(installHtml).toContain('MyBridge-tools-1.2.0.zip');
      expect(installHtml).toContain('https://github.com/dicksmits/MyBridge/releases');
    }
  });

  it('5. bewaart 100% i18n-sleutelpariteit tussen NL, EN en FR voor updateMelding en overScherm', () => {
    const nlKeysOver = Object.keys(nlVertalingen.overScherm).sort();
    const enKeysOver = Object.keys(enVertalingen.overScherm ?? {}).sort();
    const frKeysOver = Object.keys(frVertalingen.overScherm ?? {}).sort();
    expect(enKeysOver).toEqual(nlKeysOver);
    expect(frKeysOver).toEqual(nlKeysOver);

    const nlKeysUpdate = Object.keys(nlVertalingen.updateMelding).sort();
    const enKeysUpdate = Object.keys(enVertalingen.updateMelding ?? {}).sort();
    const frKeysUpdate = Object.keys(frVertalingen.updateMelding ?? {}).sort();
    expect(enKeysUpdate).toEqual(nlKeysUpdate);
    expect(frKeysUpdate).toEqual(nlKeysUpdate);
  });
});
