import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StartHub } from '../src/ui/components/StartHub';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

function renderStartHub(taal: 'nl' | 'en' | 'fr'): string {
  stelActieveTaalIn(taal);
  return renderToStaticMarkup(
    <I18nProvider initieleTaal={taal}>
      <StartHub
        onStartVrijSpel={() => {}}
        onImporteerSpel={() => {}}
        onOpenCasualTables={() => {}}
        onOpenToernooien={() => {}}
        onOpenOnlineTournaments={() => {}}
        onOpenChallenge={() => {}}
        onOpenGeschiedenis={() => {}}
        onOpenHandwerkplaats={() => {}}
        onHervatTafel={() => {}}
        heeftLopendSpel={true}
        aantalGeschiedenisSpellen={5}
      />
    </I18nProvider>
  );
}

function getButtonTag(html: string, testId: string): string {
  return html.match(new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`))?.[0] ?? '';
}

function getButtonInner(html: string, testId: string): string {
  return html.match(new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>([\\s\\S]*?)</button>`))?.[1] ?? '';
}

describe('Sessie 474 — Spelmodi verduidelijken op de hoofdpagina (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Vervangt "Naar Toernooien" door "Toernooien (tegen bots)" met EN/FR-vertalingen', () => {
    const nlHtml = renderStartHub('nl');
    expect(getButtonInner(nlHtml, 'start-hub-toernooi-btn')).toContain('Toernooien (tegen bots)');
    expect(nlHtml).not.toContain('Naar Toernooien');

    const enHtml = renderStartHub('en');
    expect(getButtonInner(enHtml, 'start-hub-toernooi-btn')).toContain('Tournaments (vs bots)');
    expect(enHtml).not.toContain('Go to Tournaments');

    const frHtml = renderStartHub('fr');
    expect(getButtonInner(frHtml, 'start-hub-toernooi-btn')).toContain('Tournois (contre bots)');
    expect(frHtml).not.toContain('Voir les tournois');
  });

  it('2. Voegt exacte Nederlandse hover-tooltips (title) toe op alle 6 knoppen', () => {
    const nlHtml = renderStartHub('nl');

    const expectedTooltips: Array<[string, string]> = [
      ['start-hub-vrij-spel-btn', 'Direct oefenen tegen bots, zonder tijdslimiet.'],
      ['start-hub-importeer-btn', 'Open een bestaand PBN- of spelbestand om direct te spelen.'],
      ['start-hub-casual-tables-btn', 'Speel live met vrienden (via tafelcode) of vul lege stoelen met bots. Geen toernooi of wedstrijdleider nodig.'],
      ['start-hub-toernooi-btn', 'Speel een toernooi met 3 bots en vergelijk je score met echte resultaten.'],
      ['start-hub-online-tournaments-btn', 'Speel live tegen andere paren onder leiding van een wedstrijdleider (TD). Schrijf je in via een open toernooi of clubcode en open je persoonlijke link.'],
      ['start-hub-daylong-btn', 'Speel dagelijks dezelfde set spellen tegen bots in je eigen tempo en vergelijk je score met andere spelers.'],
    ];

    for (const [testId, tooltip] of expectedTooltips) {
      const btnTag = getButtonTag(nlHtml, testId);
      expect(btnTag, `Knop ${testId} ontbreekt`).not.toBe('');
      expect(btnTag).toContain(`title="${tooltip}"`);
    }
  });

  it('3. Biedt volledige EN- en FR-vertalingen voor de 6 tooltips (B16)', () => {
    const testIds = [
      'start-hub-vrij-spel-btn',
      'start-hub-importeer-btn',
      'start-hub-casual-tables-btn',
      'start-hub-toernooi-btn',
      'start-hub-online-tournaments-btn',
      'start-hub-daylong-btn',
    ];

    const nlHtml = renderStartHub('nl');
    const enHtml = renderStartHub('en');
    const frHtml = renderStartHub('fr');

    for (const testId of testIds) {
      const nlTitle = getButtonTag(nlHtml, testId).match(/title="([^"]+)"/)?.[1] ?? '';
      const enTitle = getButtonTag(enHtml, testId).match(/title="([^"]+)"/)?.[1] ?? '';
      const frTitle = getButtonTag(frHtml, testId).match(/title="([^"]+)"/)?.[1] ?? '';

      expect(enTitle.length).toBeGreaterThan(10);
      expect(frTitle.length).toBeGreaterThan(10);
      expect(enTitle).not.toBe(nlTitle);
      expect(frTitle).not.toBe(nlTitle);
    }
  });

  it('4. Houdt de knoppen rustig zonder extra subtitels onder de knoppen', () => {
    const nlHtml = renderStartHub('nl');
    const actionSlots = [
      'start-hub-vrij-spel-btn',
      'start-hub-importeer-btn',
      'start-hub-casual-tables-btn',
      'start-hub-toernooi-btn',
      'start-hub-online-tournaments-btn',
      'start-hub-daylong-btn',
    ];

    for (const testId of actionSlots) {
      const afterBtn = nlHtml.match(new RegExp(`data-testid="${testId}"[\\s\\S]*?</button>([\\s\\S]{0,120})`))?.[1] ?? '';
      expect(afterBtn).not.toMatch(/<p[\s>]/);
      expect(afterBtn).not.toMatch(/<small[\s>]/);
      expect(getButtonInner(nlHtml, testId)).not.toMatch(/<p[\s>]/);
      expect(getButtonInner(nlHtml, testId)).not.toMatch(/<small[\s>]/);
    }
  });

  it('5. Toont rechtsboven in kaarten Vrij Spel en Toernooien & Competitie een subtiel ?-icoontje met compacte uitleg-popover (Zero Layout Shift)', () => {
    const nlHtml = renderStartHub('nl');

    const vrijSpelCard = nlHtml.match(/data-testid="start-hub-card-vrij-spel"[\s\S]*?data-testid="start-hub-card-toernooi"/)?.[0] ?? '';
    const toernooiCard = nlHtml.match(/data-testid="start-hub-card-toernooi"[\s\S]*?data-testid="start-hub-card-verder"/)?.[0] ?? '';

    expect(vrijSpelCard).toContain('relative');
    expect(toernooiCard).toContain('relative');

    const helpBtn1 = getButtonTag(nlHtml, 'start-hub-card-vrij-spel-help-btn');
    const helpBtn2 = getButtonTag(nlHtml, 'start-hub-card-toernooi-help-btn');
    expect(helpBtn1).toContain('aria-label=');
    expect(helpBtn1).toContain('aria-expanded="false"');
    expect(helpBtn2).toContain('aria-label=');
    expect(helpBtn2).toContain('aria-expanded="false"');

    // Popovers zijn absolute gepositioneerd en starten onzichtbaar zonder reflow
    const popover1 = nlHtml.match(/<div[^>]*data-testid="start-hub-card-vrij-spel-help-popover"[\s\S]*?<\/div>/)?.[0] ?? '';
    const popover2 = nlHtml.match(/<div[^>]*data-testid="start-hub-card-toernooi-help-popover"[\s\S]*?<\/div>/)?.[0] ?? '';

    expect(popover1).toContain('absolute');
    expect(popover1).toContain('opacity-0');
    expect(popover1).toContain('Direct oefenen tegen bots, zonder tijdslimiet.');
    expect(popover1).toContain('Open een bestaand PBN- of spelbestand om direct te spelen.');
    expect(popover1).toContain('Speel live met vrienden (via tafelcode) of vul lege stoelen met bots. Geen toernooi of wedstrijdleider nodig.');

    expect(popover2).toContain('absolute');
    expect(popover2).toContain('opacity-0');
    expect(popover2).toContain('Speel een toernooi met 3 bots en vergelijk je score met echte resultaten.');
    expect(popover2).toContain('Speel live tegen andere paren onder leiding van een wedstrijdleider (TD). Schrijf je in via een open toernooi of clubcode en open je persoonlijke link.');
    expect(popover2).toContain('Speel dagelijks dezelfde set spellen tegen bots in je eigen tempo en vergelijk je score met andere spelers.');

    // Geen help-icoon nodig op kaart 3
    expect(nlHtml).not.toContain('data-testid="start-hub-card-verder-help-btn"');
  });
});
