import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { CreditsSection } from '../src/ui/components/SupportAndCredits';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

describe('Sessie 277 — Opschonen Over- & Credits-scherm: Minder Dubbel, Nieuwe Bronnen & Voorbeeldsystemen (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. wijzigt paginatitel en navigatielabels naar "Over MyBridge & Credits" (NL/EN/FR) zonder "Over & Spelregels" of "WBF Regels 2017"', () => {
    const verwachtingen = {
      nl: {
        label: 'Over MyBridge &amp; Credits',
        oud: 'Over &amp; Spelregels',
        oudTooltip: 'WBF Regels 2017',
      },
      en: {
        label: 'About MyBridge &amp; Credits',
        oud: 'About &amp; Rules',
        oudTooltip: 'WBF Laws 2017',
      },
      fr: {
        label: 'À propos de MyBridge &amp; Crédits',
        oud: 'À propos &amp; Règles',
        oudTooltip: 'Règles WBF 2017',
      },
    } as const;

    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const v = verwachtingen[taal];

      const headerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <Header
            actieveTab="spelen"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          />
        </I18nProvider>
      );
      expect(headerHtml).toContain(v.label);
      expect(headerHtml).not.toContain(v.oud);
      expect(headerHtml).not.toContain(v.oudTooltip);

      const shellHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <AppShell
            actieveTab="biedsystemen"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
            isStartscherm={false}
          >
            <div>inhoud</div>
          </AppShell>
        </I18nProvider>
      );
      expect(shellHtml).toContain(`aria-label="${v.label}"`);
      expect(shellHtml).not.toContain(v.oud);

      const appHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(appHtml).toContain('data-testid="footer-over-btn"');
      expect(appHtml).toContain(v.label);
      expect(appHtml).not.toContain(v.oud);
    }
  });

  it('2. verwijdert de dubbele Precision-banner en toont een compact, overzichtelijk Over-scherm met tabular-nums op versienummer', () => {
    stelActieveTaalIn('nl');
    const overHtml = renderToStaticMarkup(<App initieleTab="over" />);

    expect(overHtml).toContain('data-testid="over-mybridge-container"');
    expect(overHtml).toContain('Over MyBridge &amp; Credits');

    // Oude dubbele losse Precision-banner is verdwenen
    expect(overHtml).not.toContain(
      'Voorbeeldsysteem &quot;Modern Standard Precision&quot; (Sterke 1♣) — C.C. Wei (1969)'
    );
    expect(overHtml).not.toContain(
      'Geïnspireerd op het Precision Club-systeem bedacht door C.C. Wei (1969).'
    );

    // Versiebadge gebruikt tabular-nums (Zero Layout Shift)
    const versieBadgeTag =
      overHtml.match(/<span[^>]*data-testid="app-version-badge"[^>]*>/)?.[0] ?? '';
    expect(versieBadgeTag).toContain('tabular-nums');
  });

  it('3. bundelt Voorbeeldsystemen in één overzichtelijk blok met Modern Standard Precision en Bridge TV-systeem (Tim Verbeek & Simon de Wijs + bridgewijs.nl) in NL/EN/FR', () => {
    const taalChecks = [
      {
        taal: 'nl' as const,
        sectieTitel: 'Voorbeeldsystemen',
        bridgeTv: 'Bridge TV-systeem',
        auteurs: 'Tim Verbeek en Simon de Wijs',
      },
      {
        taal: 'en' as const,
        sectieTitel: 'Example Bidding Systems',
        bridgeTv: 'Bridge TV System',
        auteurs: 'Tim Verbeek and Simon de Wijs',
      },
      {
        taal: 'fr' as const,
        sectieTitel: 'Systèmes d&#x27;enchères d&#x27;exemple',
        bridgeTv: 'Système Bridge TV',
        auteurs: 'Tim Verbeek et Simon de Wijs',
      },
    ];

    for (const cfg of taalChecks) {
      stelActieveTaalIn(cfg.taal);
      const html = renderToStaticMarkup(<App initieleTab="over" />);

      expect(html).toContain('data-testid="over-voorbeeldsystemen-sectie"');
      expect(html).toContain(cfg.sectieTitel);
      expect(html).toContain('Modern Standard Precision');
      expect(html).toContain('1♣');
      expect(html).toContain(cfg.bridgeTv);
      expect(html).toContain(cfg.auteurs);

      // Veilige externe link naar bridgewijs.nl
      const linkMatch =
        html.match(/<a[^>]*data-testid="link-bridgewijs"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? '';
      expect(linkMatch).toContain('href="https://www.bridgewijs.nl/"');
      expect(linkMatch).toContain('target="_blank"');
      expect(linkMatch).toContain('rel="noopener noreferrer"');
    }
  });

  it('4. breidt Credits & Bronnen uit met Adrian Kennard (vectorbestanden speelkaarten + https://www.me.uk/cards/) naast C.C. Wei, Ko Vijn en Dick Smits in NL/EN/FR', () => {
    const taalChecks = [
      {
        taal: 'nl' as const,
        titel: 'Credits &amp; Bronnen',
        rolFragment: 'vectorbestanden',
      },
      {
        taal: 'en' as const,
        titel: 'Credits &amp; Sources',
        rolFragment: 'vector',
      },
      {
        taal: 'fr' as const,
        titel: 'Crédits &amp; Sources',
        rolFragment: 'vectoriels',
      },
    ];

    for (const cfg of taalChecks) {
      stelActieveTaalIn(cfg.taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <CreditsSection />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="credits-bronnen-sectie"');
      expect(html).toContain(cfg.titel);
      expect(html).toContain('C.C. Wei');
      expect(html).toContain('Ko Vijn');
      expect(html).toContain('Adrian Kennard');
      expect(html).toContain('Dick Smits');
      expect(html).toContain(cfg.rolFragment);

      // Veilige externe link naar https://www.me.uk/cards/
      const linkMatch =
        html.match(
          /<a[^>]*data-testid="link-adrian-kennard-cards"[^>]*>[\s\S]*?<\/a>/
        )?.[0] ?? '';
      expect(linkMatch).toContain('href="https://www.me.uk/cards/"');
      expect(linkMatch).toContain('target="_blank"');
      expect(linkMatch).toContain('rel="noopener noreferrer"');
    }
  });

  it('5. werkt versienummer bij naar minimaal Alpha 0.277 (B17) en documenteert Sessie 277 in docs/ui-standaard.md', () => {
    expect(APP_SESSION).toBeGreaterThanOrEqual(277);
    expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

    const uiStandaard = fs.readFileSync(
      path.resolve(process.cwd(), 'docs/ui-standaard.md'),
      'utf8'
    );
    expect(uiStandaard).toContain('Sessie 277');
    expect(uiStandaard).toContain('Over MyBridge & Credits');
    expect(uiStandaard).toContain('bridgewijs.nl');
    expect(uiStandaard).toContain('me.uk/cards');
  });

  it('6. houdt de header op de "Over MyBridge & Credits"-pagina rustig op Desktop én Tablet/Mobile: geen systeem, wedstrijdregels, Over-knop, Importeer Spel of Nieuwe Deal', () => {
    const headerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Header
          actieveTab="over"
          onTabWissel={() => {}}
          onNieuwSpel={() => {}}
          onOpenPbn={() => {}}
          actiefSysteemNaam="Biedermeijer Groen"
          wedstrijdregels={false}
        />
      </I18nProvider>
    );

    // Logo en 4 hoofdnavigatie-pijlers blijven behouden
    expect(headerHtml).toContain('MyBridge');
    expect(headerHtml).toContain('data-testid="nav-spelen-btn"');
    expect(headerHtml).toContain('data-testid="nav-analyse-btn"');
    expect(headerHtml).toContain('data-testid="nav-biedsystemen-btn"');
    expect(headerHtml).toContain('data-testid="nav-voorkeuren-btn"');

    // Drukke Zone-3 acties verdwijnen op de Over-pagina
    expect(headerHtml).not.toContain('data-testid="nav-active-system-pill"');
    expect(headerHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
    expect(headerHtml).not.toContain('data-testid="nav-info-over-btn"');
    expect(headerHtml).not.toContain('data-testid="global-import-btn"');
    expect(headerHtml).not.toContain('Importeer Spel');
    expect(headerHtml).not.toContain('Nieuwe Deal');

    // Tablet/Mobile AppShell topbar is eveneens rustig
    const shellHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <AppShell
          actieveTab="over"
          onTabWissel={() => {}}
          onNieuwSpel={() => {}}
          onOpenPbn={() => {}}
          isSpeeltafelActief={false}
          isStartscherm={false}
        >
          <div>inhoud</div>
        </AppShell>
      </I18nProvider>
    );
    const topbar =
      shellHtml.match(/<div[^>]*data-testid="appshell-topbar"[\s\S]*?<\/div>\s*<div/)?.[0] ?? '';
    expect(topbar).toContain('MyBridge');
    expect(topbar).not.toContain('Importeer Spel');
    expect(topbar).not.toContain('Nieuwe Deal');
    expect(topbar).not.toContain('Over MyBridge &amp; Credits');
  });

  it('7. toont op "Over MyBridge & Credits" geen dubbele "Steun dit hobbyproject (Ko-fi)"-knop: alleen de voettekst toont de Ko-fi knop', () => {
    const creditsHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CreditsSection />
      </I18nProvider>
    );
    expect(creditsHtml).not.toContain('data-testid="kofi-support-link"');

    const overPageHtml = renderToStaticMarkup(<App initieleTab="over" />);
    const kofiMatches = overPageHtml.match(/data-testid="kofi-support-link"/g) ?? [];
    expect(kofiMatches).toHaveLength(1);
  });
});
