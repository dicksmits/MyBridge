import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KOFI_SUPPORT_URL } from '../src/config/support';
import { I18nProvider } from '../src/i18n';
import {
  CreditsSection,
  KofiSupportLink,
} from '../src/ui/components/SupportAndCredits';
import { StartHub } from '../src/ui/components/StartHub';
import App, { type AppProps } from '../src/App';

describe('Opdracht 182 — Bescheiden Ko-fi Steunknop & Credits/Bronvermeldingen', () => {
  it('1. definieert centrale constante KOFI_SUPPORT_URL in src/config/support.ts', () => {
    expect(typeof KOFI_SUPPORT_URL).toBe('string');
    expect(KOFI_SUPPORT_URL).toMatch(/^https:\/\/ko-fi\.com\//);
  });

  it('2. rendert de Ko-fi steunknop veilig zonder externe scripts (target="_blank" en rel="noopener noreferrer") in NL, EN en FR', () => {
    const htmlNl = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(KofiSupportLink)
      )
    );
    expect(htmlNl).toContain(`href="${KOFI_SUPPORT_URL}"`);
    expect(htmlNl).toContain('target="_blank"');
    expect(htmlNl).toContain('rel="noopener noreferrer"');
    expect(htmlNl).toContain('Steun dit hobbyproject (Ko-fi)');
    expect(htmlNl).not.toContain('<script');

    const htmlEn = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'en' },
        createElement(KofiSupportLink)
      )
    );
    expect(htmlEn).toContain('Support this hobby project (Ko-fi)');
    expect(htmlEn).toContain('rel="noopener noreferrer"');

    const htmlFr = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'fr' },
        createElement(KofiSupportLink)
      )
    );
    expect(htmlFr).toContain('Soutenir ce projet passion (Ko-fi)');
    expect(htmlFr).toContain('rel="noopener noreferrer"');
  });

  it('3. toont Credits & Bronnen met erkenning voor C.C. Wei, Ko Vijn en Adrian Kennard zonder dubbele Ko-fi knop', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(CreditsSection)
      )
    );

    expect(html).toContain('data-testid="credits-bronnen-sectie"');
    expect(html).toContain('Credits &amp; Bronnen');
    expect(html).toContain('C.C. Wei');
    expect(html).toContain('Precision');
    expect(html).toContain('Ko Vijn');
    expect(html).toContain('.rrs');
    expect(html).toContain('Adrian Kennard');
    expect(html).not.toContain('data-testid="kofi-support-link"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('4. integreert de bescheiden steunknop eenmalig in de voettekst van het Startscherm en het Over-venster van App', () => {
    const startHtml = renderToStaticMarkup(
      createElement<AppProps>(App, { initieleTab: 'spelen' })
    );
    expect(startHtml).toContain('data-testid="kofi-support-link"');
    expect(startHtml).toContain('rel="noopener noreferrer"');
    expect(startHtml).toContain('Steun dit hobbyproject (Ko-fi)');

    // Geen dubbele Ko-fi link meer onder de kaarten in StartHub zelf (Sessie 260)
    const hubHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(StartHub, {
          onStartVrijSpel: () => {},
          onOpenToernooien: () => {},
          onOpenInspectorMetSpel: () => {},
        })
      )
    );
    expect(hubHtml).not.toContain('data-testid="kofi-support-link"');

    const overHtml = renderToStaticMarkup(
      createElement<AppProps>(App, { initieleTab: 'over' })
    );
    expect(overHtml).toContain('data-testid="credits-bronnen-sectie"');
    expect(overHtml).toContain('C.C. Wei');
    expect(overHtml).toContain('Ko Vijn');
    expect(overHtml).toContain('rel="noopener noreferrer"');
  });
});
