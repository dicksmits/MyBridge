import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider } from '../src/i18n';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { ChallengeLaunchModal } from '../src/ui/components/ChallengePanel';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { TdDashboard } from '../src/components/TdDashboard';
import { getWorkerBaseUrl } from '../src/config/network';

describe('Sessie 427 (bijgewerkt) — Alleen VITE_TABLES_WORKER_URL / getWorkerBaseUrl bepaalt backend-URL', () => {
  beforeEach(() => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'off',
      tdWorkerUrl: '',
    });
  });

  it('1. toont de oude TD-backend-tab nooit in Voorkeuren (ook niet in developer-modus)', () => {
    for (const inspectieModus of ['off', 'trainer', 'developer'] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayerPreferencesModal
            preferences={{ ...DEFAULT_PREFERENCES, inspectieModus }}
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(html).not.toContain('data-testid="voorkeuren-tab-td"');
      expect(html).not.toContain('data-testid="voorkeuren-paneel-td"');
      expect(html).not.toContain('data-testid="voorkeuren-td-worker-url-input"');
    }
  });

  it('2. verbergt het backend-URL invoerveld in ChallengeLaunchModal zodat alleen getWorkerBaseUrl() / VITE_TABLES_WORKER_URL wordt gebruikt', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ChallengeLaunchModal
          isOpen={true}
          initialWorkerUrl=""
          onClose={() => {}}
          onStartBoard={() => {}}
        />
      </I18nProvider>
    );
    expect(html).not.toContain('data-testid="challenge-worker-url-input"');
    expect(html).not.toContain('Backend-URL (Worker)');
    expect(html).toContain('data-testid="challenge-id-input"');
    expect(html).toContain('data-testid="challenge-player-id-input"');
  });

  it('3. gebruikt getWorkerBaseUrl() in TdDashboard i.p.v. de oude voorkeuren-tdWorkerUrl', () => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'developer',
      tdWorkerUrl: 'https://oude-voorkeur.example',
    });

    const tdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard />
      </I18nProvider>
    );
    expect(tdHtml).toContain(getWorkerBaseUrl());
    expect(tdHtml).not.toContain('https://oude-voorkeur.example');

    const tdOverrideHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard initialWorkerUrl="https://worker.override.example" />
      </I18nProvider>
    );
    expect(tdOverrideHtml).toContain('https://worker.override.example');

    const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSource).not.toContain('tdWorkerUrl');
    expect(appSource).toContain('getWorkerBaseUrl()');
  });
});
