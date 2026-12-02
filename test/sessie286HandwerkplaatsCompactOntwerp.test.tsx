import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Deal, type Hand } from '../src/types/cards';
import { I18nProvider } from '../src/i18n';
import {
  HandComposer,
  formatHandKleurRijen,
} from '../src/ui/components/HandComposer';
import type { WerkplaatsSpel } from '../src/engine/composer/pbnWorkshop';

function maakTestDealMetRenonce(): Deal {
  const north: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Aas },
    { kleur: Kleur.Schoppen, rang: Rang.Heer },
    { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
    { kleur: Kleur.Schoppen, rang: Rang.Boer },
    { kleur: Kleur.Schoppen, rang: Rang.Tien },
    { kleur: Kleur.Harten, rang: Rang.Aas },
    { kleur: Kleur.Harten, rang: Rang.Negen },
    { kleur: Kleur.Harten, rang: Rang.Vier },
    { kleur: Kleur.Ruiten, rang: Rang.Heer },
    { kleur: Kleur.Ruiten, rang: Rang.Zeven },
    { kleur: Kleur.Ruiten, rang: Rang.Drie },
    { kleur: Kleur.Ruiten, rang: Rang.Twee },
    { kleur: Kleur.Harten, rang: Rang.Twee },
  ];
  // North heeft renonce in Klaveren (0 klaveren)
  const east: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Negen },
    { kleur: Kleur.Schoppen, rang: Rang.Acht },
    { kleur: Kleur.Harten, rang: Rang.Heer },
    { kleur: Kleur.Harten, rang: Rang.Vrouw },
    { kleur: Kleur.Harten, rang: Rang.Boer },
    { kleur: Kleur.Ruiten, rang: Rang.Aas },
    { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
    { kleur: Kleur.Ruiten, rang: Rang.Tien },
    { kleur: Kleur.Klaveren, rang: Rang.Aas },
    { kleur: Kleur.Klaveren, rang: Rang.Heer },
    { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
    { kleur: Kleur.Klaveren, rang: Rang.Boer },
    { kleur: Kleur.Klaveren, rang: Rang.Tien },
  ];
  const south: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Zeven },
    { kleur: Kleur.Schoppen, rang: Rang.Zes },
    { kleur: Kleur.Schoppen, rang: Rang.Vijf },
    { kleur: Kleur.Harten, rang: Rang.Tien },
    { kleur: Kleur.Harten, rang: Rang.Acht },
    { kleur: Kleur.Harten, rang: Rang.Zeven },
    { kleur: Kleur.Ruiten, rang: Rang.Boer },
    { kleur: Kleur.Ruiten, rang: Rang.Negen },
    { kleur: Kleur.Ruiten, rang: Rang.Acht },
    { kleur: Kleur.Klaveren, rang: Rang.Negen },
    { kleur: Kleur.Klaveren, rang: Rang.Acht },
    { kleur: Kleur.Klaveren, rang: Rang.Zeven },
    { kleur: Kleur.Klaveren, rang: Rang.Zes },
  ];
  const west: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Vier },
    { kleur: Kleur.Schoppen, rang: Rang.Drie },
    { kleur: Kleur.Schoppen, rang: Rang.Twee },
    { kleur: Kleur.Harten, rang: Rang.Zes },
    { kleur: Kleur.Harten, rang: Rang.Vijf },
    { kleur: Kleur.Harten, rang: Rang.Drie },
    { kleur: Kleur.Ruiten, rang: Rang.Zes },
    { kleur: Kleur.Ruiten, rang: Rang.Vijf },
    { kleur: Kleur.Ruiten, rang: Rang.Vier },
    { kleur: Kleur.Klaveren, rang: Rang.Vijf },
    { kleur: Kleur.Klaveren, rang: Rang.Vier },
    { kleur: Kleur.Klaveren, rang: Rang.Drie },
    { kleur: Kleur.Klaveren, rang: Rang.Twee },
  ];
  return { north, east, south, west };
}

describe('Sessie 286 — Compacter & logischer ontwerp voor Handwerkplaats / PBN-editor', () => {
  it('formatHandKleurRijen formatteert kaarten per kleur met gelokaliseerde rangletters, normaliseert T naar 10 en toont - bij renonce', () => {
    const deal = maakTestDealMetRenonce();
    // Voeg PBN 'T' variant toe in losse testhand om normalisatie expliciet te testen
    const handMetPbnT: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: 'T' as Rang },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
    ];

    const rijenNl = formatHandKleurRijen(deal.north, 'nl');
    expect(rijenNl.map((r) => r.symbool)).toEqual(['♠', '♥', '♦', '♣']);
    expect(rijenNl[0].rangenTekst).toBe('A H V B 10');
    expect(rijenNl[1].rangenTekst).toBe('A 9 4 2');
    expect(rijenNl[2].rangenTekst).toBe('H 7 3 2');
    expect(rijenNl[3].rangenTekst).toBe('-');

    const rijenEn = formatHandKleurRijen(deal.north, 'en');
    expect(rijenEn[0].rangenTekst).toBe('A K Q J 10');
    expect(rijenEn[2].rangenTekst).toBe('K 7 3 2');
    expect(rijenEn[3].rangenTekst).toBe('-');

    const rijenFr = formatHandKleurRijen(deal.north, 'fr');
    expect(rijenFr[0].rangenTekst).toBe('A R D V 10');
    expect(rijenFr[2].rangenTekst).toBe('R 7 3 2');

    const genormaliseerd = formatHandKleurRijen(handMetPbnT, 'nl');
    expect(genormaliseerd[0].rangenTekst).toBe('A H 10');
    expect(genormaliseerd[1].rangenTekst).toBe('V B');
    expect(genormaliseerd[2].rangenTekst).toBe('-');
    expect(genormaliseerd[3].rangenTekst).toBe('-');
  });

  it('toont een rustige, compacte kop met gebundelde bordinstellingen en een compact PBN-bestandsmenu zonder felle actieblokken', () => {
    const deal = maakTestDealMetRenonce();
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <HandComposer initialDeal={deal} />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="werkplaats-compacte-kop"');
    expect(html).toContain('data-testid="werkplaats-pbn-menu"');
    expect(html).toContain('data-testid="werkplaats-pbn-menu-btn"');
    expect(html).toContain('data-testid="werkplaats-pbn-menu-paneel"');
    expect(html).toContain('PBN-bestand');

    // Bordinstellingen + hoofdacties zijn geïntegreerd in de compacte kop
    const kopStart = html.indexOf('data-testid="werkplaats-compacte-kop"');
    const gridStart = html.indexOf('data-testid="werkplaats-hoofdraster"');
    expect(kopStart).toBeGreaterThan(-1);
    expect(gridStart).toBeGreaterThan(kopStart);
    const kopHtml = html.slice(kopStart, gridStart);

    expect(kopHtml).toContain('data-testid="composer-board-input"');
    expect(kopHtml).toContain('data-testid="composer-dealer-select"');
    expect(kopHtml).toContain('data-testid="composer-vulnerability-select"');
    expect(kopHtml).toContain('data-testid="composer-generate-btn"');
    expect(kopHtml).toContain('data-testid="composer-reset-btn"');

    // Geen zware aparte hero-subtitel of felle indigo exportknop meer in de kop
    expect(kopHtml).not.toContain('bg-indigo-700');
  });

  it('rendert de Vierhanden Preview als compact symbooldiagram (♠ ♥ ♦ ♣ + kaartletters) zonder getekende speelkaart-afbeeldingen', () => {
    const deal = maakTestDealMetRenonce();
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <HandComposer initialDeal={deal} />
      </I18nProvider>
    );

    const previewStart = html.indexOf('data-testid="composer-preview-container"');
    expect(previewStart).toBeGreaterThan(-1);
    const previewHtml = html.slice(previewStart);

    expect(previewHtml).toContain('data-testid="werkplaats-vierhanden-diagram"');
    expect(previewHtml).toContain('data-testid="diagram-hand-north"');
    expect(previewHtml).toContain('data-testid="diagram-hand-west"');
    expect(previewHtml).toContain('data-testid="diagram-hand-east"');
    expect(previewHtml).toContain('data-testid="diagram-hand-south"');

    // Compacte symboolnotatie en HCP/verdeling met tabular-nums
    expect(previewHtml).toContain('A H V B 10');
    expect(previewHtml).toContain('♠');
    expect(previewHtml).toContain('♥');
    expect(previewHtml).toContain('♦');
    expect(previewHtml).toContain('♣');
    expect(previewHtml).toContain('tabular-nums');

    // Geen grote speelkaart-<img> afbeeldingen in de Vierhanden Preview
    expect(previewHtml).not.toContain('<img ');
  });

  it('biedt links twee overzichtelijke tabs (Handen & Criteria / Biedverloop & Commentaar) en rechts diagram + live biedoverzicht', () => {
    const deal = maakTestDealMetRenonce();
    const spellen: WerkplaatsSpel[] = [
      {
        id: 'spel-286-1',
        boardNumber: 3,
        event: 'Clubtraining',
        site: 'MyBridge',
        dealer: 'S',
        vulnerable: 'EW',
        deal,
        bids: ['1NT', 'Pass', '3NT', 'Pass', 'Pass', 'Pass'],
        comment: 'Stayman is hier niet nodig met een 4-3-3-3 verdeling.',
      },
    ];

    const htmlHandenTab = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <HandComposer initialWerkplaatsSpellen={spellen} />
      </I18nProvider>
    );

    expect(htmlHandenTab).toContain('data-testid="werkplaats-tab-handen"');
    expect(htmlHandenTab).toContain('data-testid="werkplaats-tab-bieden"');
    expect(htmlHandenTab).toContain('Handen &amp; Criteria');
    expect(htmlHandenTab).toContain('Biedverloop &amp; Commentaar');

    // Standaard is tab 'handen' geselecteerd en paneel 'bieden' verborgen met CSS hidden
    expect(htmlHandenTab).toMatch(
      /data-testid="werkplaats-tab-handen"[^>]*aria-selected="true"/
    );
    expect(htmlHandenTab).toMatch(
      /data-testid="werkplaats-tab-bieden"[^>]*aria-selected="false"/
    );
    expect(htmlHandenTab).toMatch(
      /data-testid="werkplaats-paneel-bieden"[^>]*class="[^"]*\bhidden\b/
    );

    // Rechts staat het live biedoverzicht + commentaar-voorvertoning + primaire speel/analyse-acties
    expect(htmlHandenTab).toContain('data-testid="werkplaats-rechts-biedoverzicht"');
    expect(htmlHandenTab).toContain('3SA');
    expect(htmlHandenTab).toContain(
      'Stayman is hier niet nodig met een 4-3-3-3 verdeling.'
    );
    expect(htmlHandenTab).toContain('data-testid="composer-speel-aan-tafel-btn"');
    expect(htmlHandenTab).toContain('data-testid="composer-test-inspector-btn"');

    // Wanneer de biedtab actief is, is paneel 'bieden' zichtbaar en bevat zowel biededitor als commentaar
    const htmlBiedenTab = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <HandComposer
          initialWerkplaatsSpellen={spellen}
          initieleWerkTab="bieden"
        />
      </I18nProvider>
    );
    expect(htmlBiedenTab).toMatch(
      /data-testid="werkplaats-tab-bieden"[^>]*aria-selected="true"/
    );
    const biedenPaneelStart = htmlBiedenTab.indexOf(
      'data-testid="werkplaats-paneel-bieden"'
    );
    const previewStart = htmlBiedenTab.indexOf(
      'data-testid="composer-preview-container"'
    );
    const biedenPaneelHtml = htmlBiedenTab.slice(biedenPaneelStart, previewStart);
    expect(biedenPaneelHtml).toContain('data-testid="werkplaats-auction-editor"');
    expect(biedenPaneelHtml).toContain('data-testid="werkplaats-comment-input"');
  });

  it('ondersteunt volledige NL / EN / FR meertaligheid op nieuwe tabs, PBN-menu en symbooldiagram (B16)', () => {
    const deal = maakTestDealMetRenonce();

    const enHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <HandComposer initialDeal={deal} />
      </I18nProvider>
    );
    expect(enHtml).toContain('PBN File');
    expect(enHtml).toContain('Hands &amp; Criteria');
    expect(enHtml).toContain('Auction &amp; Notes');
    expect(enHtml).toContain('Auction Overview');
    expect(enHtml).toContain('A K Q J 10');

    const frHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <HandComposer initialDeal={deal} />
      </I18nProvider>
    );
    expect(frHtml).toContain('Fichier PBN');
    expect(frHtml).toContain('Mains &amp; Critères');
    expect(frHtml).toContain('Enchères &amp; Notes');
    expect(frHtml).toContain('Séquence d&#x27;enchères');
    expect(frHtml).toContain('A R D V 10');
  });
});
