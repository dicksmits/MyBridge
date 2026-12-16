import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import { Header, type HeaderProps } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

describe('Sessie 390 (na Alpha 1.0.0) — Header op Voorkeuren-scherm opschonen gelijk aan Biedsysteem', () => {
  const talen = [
    {
      taal: 'nl' as const,
      nieuweDeal: 'Nieuwe Deal',
      importeer: 'Importeer Spel',
      over: 'Over MyBridge & Credits',
      systeemPrefix: 'Systeem:',
      wedstrijdregels: 'Wedstrijdregels',
    },
    {
      taal: 'en' as const,
      nieuweDeal: 'New Deal',
      importeer: 'Import Game',
      over: 'About MyBridge & Credits',
      systeemPrefix: 'System:',
      wedstrijdregels: 'Competition Rules',
    },
    {
      taal: 'fr' as const,
      nieuweDeal: 'Nouvelle Donne',
      importeer: 'Importer Donne',
      over: 'À propos & Crédits',
      systeemPrefix: 'Système :',
      wedstrijdregels: 'Règles de Compétition',
    },
  ];

  it('1. toont op het Voorkeuren-scherm in Header uitsluitend het logo en de 4 navigatieknoppen, zonder speeltafelstatus of actieknoppen (NL, EN, FR)', () => {
    for (const g of talen) {
      stelActieveTaalIn(g.taal);

      const headerHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: g.taal },
          createElement<HeaderProps>(Header, {
            actieveTab: 'voorkeuren',
            onTabWissel: () => {},
            onNieuwSpel: () => {},
            onOpenPbn: () => {},
          })
        )
      );

      // Links logo en rechts de 4 navigatietabs
      expect(headerHtml).toContain('MyBridge');
      expect(headerHtml).toContain('data-testid="nav-spelen-btn"');
      expect(headerHtml).toContain('data-testid="nav-analyse-btn"');
      expect(headerHtml).toContain('data-testid="nav-biedsystemen-btn"');
      expect(headerHtml).toContain('data-testid="nav-voorkeuren-btn"');

      // Alle 5 speeltafel- en actie-elementen moeten verborgen zijn (net zoals op actieveTab="biedsystemen")
      expect(headerHtml).not.toContain('data-testid="nav-active-system-pill"');
      expect(headerHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
      expect(headerHtml).not.toContain('data-testid="nav-info-over-btn"');
      expect(headerHtml).not.toContain('data-testid="global-import-btn"');
      expect(headerHtml).not.toContain(g.systeemPrefix);
      expect(headerHtml).not.toContain(g.wedstrijdregels);
      expect(headerHtml).not.toContain(g.over);
      expect(headerHtml).not.toContain(g.importeer);
      expect(headerHtml).not.toContain(g.nieuweDeal);
    }
  });

  it('2. verbergt ook op de Tablet/Mobile AppShell-topbar de speeltafelacties wanneer actieveTab="voorkeuren"', () => {
    for (const g of talen) {
      stelActieveTaalIn(g.taal);

      const shellHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: g.taal },
          createElement(
            AppShell,
            {
              actieveTab: 'voorkeuren',
              onTabWissel: () => {},
              isSpeeltafelActief: false,
              isStartscherm: false,
              onNieuwSpel: () => {},
              onOpenPbn: () => {},
              children: createElement('div', null, 'Voorkeuren-inhoud'),
            }
          )
        )
      );

      const topbar =
        shellHtml.match(/<div[^>]*data-testid="appshell-topbar"[\s\S]*?<\/div>\s*<div/)?.[0] ?? '';
      expect(topbar).toContain('MyBridge');
      expect(topbar).not.toContain(g.over);
      expect(topbar).not.toContain(g.importeer);
      expect(topbar).not.toContain(g.nieuweDeal);
    }
  });

  it('3. behoudt op Spelen de speeltafelknoppen in de header, maar verbergt ze volledig bij App initieleTab="voorkeuren"', () => {
    stelActieveTaalIn('nl');

    // Op Spelen (desktop Header buiten de actieve speeltafel/startscherm) zijn de statuspil en actieknoppen wel aanwezig
    const spelenHeaderHtml = renderToStaticMarkup(
      createElement<HeaderProps>(Header, {
        actieveTab: 'spelen',
        onTabWissel: () => {},
        onNieuwSpel: () => {},
        onOpenPbn: () => {},
      })
    );
    expect(spelenHeaderHtml).toContain('data-testid="nav-active-system-pill"');
    expect(spelenHeaderHtml).toContain('data-testid="nav-wedstrijdregels-toggle"');
    expect(spelenHeaderHtml).toContain('data-testid="nav-info-over-btn"');
    expect(spelenHeaderHtml).toContain('data-testid="global-import-btn"');

    // Op Voorkeuren zijn deze knoppen in de header en appshell-topbar nergens gerenderd
    const voorkeurenAppHtml = renderToStaticMarkup(
      createElement<AppProps>(App, { initieleTab: 'voorkeuren' })
    );
    expect(voorkeurenAppHtml).not.toContain('data-testid="nav-active-system-pill"');
    expect(voorkeurenAppHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
    expect(voorkeurenAppHtml).not.toContain('data-testid="nav-info-over-btn"');
    expect(voorkeurenAppHtml).not.toContain('data-testid="global-import-btn"');
    expect(voorkeurenAppHtml).not.toContain('Nieuwe Deal');
  });
});
