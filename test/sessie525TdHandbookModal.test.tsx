import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { TdHandbookModal } from '../src/components/TdHandbookModal';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

describe('Sessie 525 — Interactief TD-handboek & Stap 3 DD-tekst', () => {
  it('rendert de TdHandbookModal met 4 tabs, TD=wedstrijdleider, superadmin en checklist', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdHandbookModal, {
          open: true,
          initialTab: 'snelstart',
          initialStep: 5,
          onClose: () => undefined,
        })
      )
    );
    expect(html).toContain('data-testid="td-handbook-modal"');
    expect(html).toContain('data-testid="td-handbook-tab-snelstart"');
    expect(html).toContain('data-testid="td-handbook-tab-stappen"');
    expect(html).toContain('data-testid="td-handbook-tab-situaties"');
    expect(html).toContain('data-testid="td-handbook-tab-naslagwerk"');
    expect(html).toContain('wedstrijdleider');
    expect(html).toContain('superadmin');
    expect(html.toLowerCase()).toContain('verzaken');
    expect(html).toContain('data-testid="td-handbook-checklist"');
  });

  it('toont de contextuele Stap 5 uitleg wanneer initialTab="stappen" en initialStep=5', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdHandbookModal, {
          open: true,
          initialTab: 'stappen',
          initialStep: 5,
          onClose: () => undefined,
        })
      )
    );
    expect(html).toContain('data-testid="td-handbook-step-5"');
    expect(html).toContain('Acties');
    expect(html).toContain('Stoel vervangen');
  });

  it('heeft geen "optioneel/optional/optionnelle" meer in Stap 3 DD-analyse teksten', () => {
    expect(nlVertalingen.onlineTournaments.ddAnalyseSubpaneelTitel.toLowerCase()).not.toContain('optioneel');
    expect(nlVertalingen.onlineTournaments.ddAnalyseUitleg.toLowerCase()).not.toContain('optioneel');
    expect((enVertalingen.onlineTournaments?.ddAnalyseSubpaneelTitel ?? '').toLowerCase()).not.toContain('optional');
    expect((enVertalingen.onlineTournaments?.ddAnalyseUitleg ?? '').toLowerCase()).not.toContain('optional');
    expect((frVertalingen.onlineTournaments?.ddAnalyseSubpaneelTitel ?? '').toLowerCase()).not.toContain('optionnelle');
    expect((frVertalingen.onlineTournaments?.ddAnalyseUitleg ?? '').toLowerCase()).not.toContain('optionnelle');
  });

  it('toont de knop Handleiding in de bovenbalk van TdOnlineTournamentPanel', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_525',
          tournamentId: 't-525',
          initialStep: 1,
        })
      )
    );
    expect(html).toContain('data-testid="td-handbook-open-btn"');
  });
});
