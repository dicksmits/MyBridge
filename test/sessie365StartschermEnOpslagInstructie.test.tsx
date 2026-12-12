import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { StartHub } from '../src/ui/components/StartHub';
import {
  PlayerPreferencesModal,
  VoorkeurenOpgeslagenToast,
} from '../src/ui/components/PlayerPreferencesModal';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';

describe('Sessie 365 — Startscherm Kaart 3 & Drietalige gebruikersinstructie opslag/back-up (NL / EN / FR)', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Startscherm derde vak heeft dekkende titel en beschrijving voor Hervat Spel, Geschiedenis & Spellen maken/bewerken in NL, EN en FR', () => {
    const gevallen = [
      {
        taal: 'nl' as const,
        titel: 'Verder, Geschiedenis &amp; Spellen',
        tekst: 'Hervat je spel, bekijk je geschiedenis of maak en bewerk eigen spellen.',
        oudeTitel: '>Verder spelen<',
      },
      {
        taal: 'en' as const,
        titel: 'Continue, History &amp; Deals',
        tekst: 'Resume your game, browse your history, or create and edit deals.',
        oudeTitel: '>Continue Playing<',
      },
      {
        taal: 'fr' as const,
        titel: 'Reprendre, Historique &amp; Donnes',
        tekst: 'Reprenez votre partie, consultez l&#x27;historique ou créez et modifiez des donnes.',
        oudeTitel: '>Continuer<',
      },
    ];

    for (const { taal, titel, tekst, oudeTitel } of gevallen) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <StartHub
            onStartVrijSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenGeschiedenis={() => {}}
            onOpenHandwerkplaats={() => {}}
            onHervatTafel={() => {}}
            heeftLopendSpel={true}
            aantalGeschiedenisSpellen={4}
          />
        </I18nProvider>
      );

      expect(html).toContain(titel);
      expect(html).toContain(tekst);
      expect(html).not.toContain(oudeTitel);
    }
  });

  it('2. Startscherm Hervat Spel-knop gebruikt een rustige bijpassende kleur (indigo) in plaats van hard zwart (bg-slate-900)', () => {
    stelActieveTaalIn('nl');
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenGeschiedenis={() => {}}
          onOpenHandwerkplaats={() => {}}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );

    const btnTag =
      html.match(/<button[^>]*data-testid="start-hub-hervat-spel-btn"[^>]*>/)?.[0] ?? '';
    expect(btnTag).not.toBe('');
    expect(btnTag).not.toContain('bg-slate-900');
    expect(btnTag).toContain('bg-indigo-600');
    expect(btnTag).toContain('text-white');
    expect(btnTag).toContain('whitespace-nowrap');
  });

  it('3. Voorkeuren → Backup & Profiel toont de praktische, niet-alarmerende uitleg over browseropslag, desktopopslag en .json-back-up (samenvoegen/overschrijven) in NL, EN en FR', () => {
    const gevallen = [
      {
        taal: 'nl' as const,
        fragmenten: ['browseropslag', 'desktop', '.json', 'samenvoegen', 'overschrijven'],
      },
      {
        taal: 'en' as const,
        fragmenten: ['browser', 'desktop', '.json', 'merge', 'overwrite'],
      },
      {
        taal: 'fr' as const,
        fragmenten: ['navigateur', 'bureau', '.json', 'fusionner', 'remplacer'],
      },
    ];

    for (const { taal, fragmenten } of gevallen) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayerPreferencesModal
            preferences={{ ...DEFAULT_PREFERENCES, taal }}
            initieleTab="backup"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );

      const uitlegMatch = html.match(
        /<p[^>]*data-testid="backup-opslag-toelichting"[^>]*>([\s\S]*?)<\/p>/
      );
      expect(uitlegMatch).not.toBeNull();
      const uitlegTekst = (uitlegMatch?.[1] ?? '').toLowerCase();
      for (const fragment of fragmenten) {
        expect(uitlegTekst).toContain(fragment);
      }
    }
  });

  it('4. Geschiedenis toont een subtiele, rustige toelichting over de limiet van 100 spellen en .json-back-up via Voorkeuren in NL, EN en FR', () => {
    const gevallen = [
      {
        taal: 'nl' as const,
        fragmenten: ['100', 'voorkeuren', '.json'],
      },
      {
        taal: 'en' as const,
        fragmenten: ['100', 'preferences', '.json'],
      },
      {
        taal: 'fr' as const,
        fragmenten: ['100', 'préférences', '.json'],
      },
    ];

    for (const { taal, fragmenten } of gevallen) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <HandHistoryView
            recordsOverride={[]}
            onOpenInAnalysetafel={() => {}}
            onOpenInHandwerkplaats={() => {}}
          />
        </I18nProvider>
      );

      const noteMatch = html.match(
        /<p[^>]*data-testid="hand-history-opslag-toelichting"[^>]*>([\s\S]*?)<\/p>/
      );
      expect(noteMatch).not.toBeNull();
      const noteTekst = (noteMatch?.[1] ?? '').toLowerCase();
      for (const fragment of fragmenten) {
        expect(noteTekst).toContain(fragment);
      }
    }
  });

  it('5. Korte bevestigingstoast na Voorkeuren opslaan toont drietalige melding zonder layout shift en is gekoppeld aan App.tsx', () => {
    const gevallen = [
      { taal: 'nl' as const, tekst: 'Voorkeuren opgeslagen' },
      { taal: 'en' as const, tekst: 'Preferences saved' },
      { taal: 'fr' as const, tekst: 'Préférences enregistrées' },
    ];

    for (const { taal, tekst } of gevallen) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <VoorkeurenOpgeslagenToast zichtbaar={true} onSluiten={() => {}} />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="voorkeuren-opgeslagen-toast"');
      expect(html).toContain('role="status"');
      expect(html).toContain('fixed ');
      expect(html).toContain(tekst);

      const verborgenHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <VoorkeurenOpgeslagenToast zichtbaar={false} onSluiten={() => {}} />
        </I18nProvider>
      );
      expect(verborgenHtml).toBe('');
    }

    const appBron = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    expect(appBron).toContain('VoorkeurenOpgeslagenToast');
    expect(appBron).toContain('onSaveConfirmed');
  });
});
