import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  normaliseerTdWorkerUrl,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { TdDashboard } from '../src/components/TdDashboard';

describe('Sessie 427 — TD (Wedstrijdleider)-tab in Voorkeuren (developer modus, NL / EN / FR)', () => {
  beforeEach(() => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'off',
      tdWorkerUrl: '',
    });
  });

  it('1. verbergt het tabblad TD (Wedstrijdleider) in speler- en trainermodus en toont het uitsluitend in developer-modus', () => {
    const spelerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'off' }}
          onSave={() => {}}
          onClose={() => {}}
        />
      </I18nProvider>
    );
    expect(spelerHtml).not.toContain('data-testid="voorkeuren-tab-td"');
    expect(spelerHtml).not.toContain('TD (Wedstrijdleider)');

    const trainerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'trainer' }}
          onSave={() => {}}
          onClose={() => {}}
        />
      </I18nProvider>
    );
    expect(trainerHtml).not.toContain('data-testid="voorkeuren-tab-td"');

    const devHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'developer' }}
          onSave={() => {}}
          onClose={() => {}}
        />
      </I18nProvider>
    );
    expect(devHtml).toContain('data-testid="voorkeuren-tab-td"');
    expect(devHtml).toContain('TD (Wedstrijdleider)');
  });

  it('2. rendert de TD-tab en het wedstrijdserver-paneel in NL, EN en FR met volledige sleutelpariteit', () => {
    const verwacht: Record<'nl' | 'en' | 'fr', { tab: string; label: string }> = {
      nl: {
        tab: 'TD (Wedstrijdleider)',
        label: 'Wedstrijdserver (Worker-URL)',
      },
      en: {
        tab: 'TD (Tournament Director)',
        label: 'Tournament server (Worker URL)',
      },
      fr: {
        tab: 'TD (Arbitre)',
        label: 'Serveur de tournoi (URL Worker)',
      },
    };

    for (const taal of ['nl', 'en', 'fr'] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayerPreferencesModal
            preferences={{
              ...DEFAULT_PREFERENCES,
              taal,
              inspectieModus: 'developer',
              tdWorkerUrl: 'https://tables.mybridge.example',
            }}
            initieleTab="td"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(html).toContain(verwacht[taal].tab);
      expect(html).toContain('data-testid="voorkeuren-paneel-td"');
      expect(html).toContain('data-testid="voorkeuren-td-worker-url-input"');
      expect(html).toContain(verwacht[taal].label);
      expect(html).toContain('https://tables.mybridge.example');
    }

    const nlVoork = nlVertalingen.voorkeuren as Record<string, unknown>;
    const enVoork = enVertalingen.voorkeuren as Record<string, unknown>;
    const frVoork = frVertalingen.voorkeuren as Record<string, unknown>;
    const nlTabs = Object.keys(nlVertalingen.voorkeuren.tabs).sort();
    const enTabs = Object.keys(enVertalingen.voorkeuren?.tabs ?? {}).sort();
    const frTabs = Object.keys(frVertalingen.voorkeuren?.tabs ?? {}).sort();
    expect(nlTabs).toContain('td');
    expect(enTabs).toEqual(nlTabs);
    expect(frTabs).toEqual(nlTabs);

    const nlTd = nlVoork.td as Record<string, string>;
    const enTd = enVoork.td as Record<string, string>;
    const frTd = frVoork.td as Record<string, string>;
    expect(nlTd).toBeDefined();
    expect(Object.keys(enTd).sort()).toEqual(Object.keys(nlTd).sort());
    expect(Object.keys(frTd).sort()).toEqual(Object.keys(nlTd).sort());
  });

  it('3. blokkeert toegang tot het TD-paneel wanneer initieleTab="td" wordt doorgegeven buiten developer-modus', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, inspectieModus: 'off' }}
          initieleTab="td"
          onSave={() => {}}
          onClose={() => {}}
        />
      </I18nProvider>
    );
    expect(html).not.toContain('data-testid="voorkeuren-tab-td"');
    expect(html).not.toContain('data-testid="voorkeuren-paneel-td"');
    expect(html).toContain('data-testid="voorkeuren-paneel-presentatie"');
  });

  it('4. normaliseert en bewaart tdWorkerUrl veilig zonder X-Admin-Key op te slaan', () => {
    expect(normaliseerTdWorkerUrl('  https://tables.example.com///  ')).toBe(
      'https://tables.example.com'
    );
    expect(normaliseerTdWorkerUrl('http://localhost:8787/')).toBe(
      'http://localhost:8787'
    );
    expect(normaliseerTdWorkerUrl('javascript:alert(1)')).toBe('');
    expect(normaliseerTdWorkerUrl('https://user:secret@tables.example.com')).toBe('');
    expect(normaliseerTdWorkerUrl('')).toBe('');

    const bijgewerkt = userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'developer',
      tdWorkerUrl: '  https://tables.club.nl/  ',
    });
    expect(bijgewerkt.tdWorkerUrl).toBe('https://tables.club.nl');
    expect(getStoredPreferences().tdWorkerUrl).toBe('https://tables.club.nl');
    expect(JSON.stringify(getStoredPreferences()).toLowerCase()).not.toContain('adminkey');

    const geleegd = userPreferencesStore.werkVoorkeurenBij({
      tdWorkerUrl: '   ',
    });
    expect(geleegd.tdWorkerUrl).toBe('');
  });

  it('5. vult de opgeslagen wedstrijdserver-URL automatisch voor op het TD-scherm', () => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'developer',
      tdWorkerUrl: 'https://worker.voorkeur.example',
    });

    const tdZonderPropHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard />
      </I18nProvider>
    );
    expect(tdZonderPropHtml).toContain('https://worker.voorkeur.example');

    const tdMetPropHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard initialWorkerUrl="https://worker.override.example" />
      </I18nProvider>
    );
    expect(tdMetPropHtml).toContain('https://worker.override.example');

    const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).toContain('tdWorkerUrl');
  });
});
