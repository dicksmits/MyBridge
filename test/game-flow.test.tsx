import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { Kleur as CardsKleur, Rang, type Card } from '../src/types/cards';

function createDummyHand(kleur: CardsKleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

const dummyHanden = {
  Noord: createDummyHand(CardsKleur.Schoppen),
  Oost: createDummyHand(CardsKleur.Harten),
  Zuid: createDummyHand(CardsKleur.Ruiten),
  West: createDummyHand(CardsKleur.Klaveren),
};

describe('Sessie 32 — Automatische Overgang van Biedbox naar Speeltafel', () => {
  it('Randgeval 1: Begint in veilingfase met zichtbare Biedbox en nog geen actieve slag', () => {
    const html = renderToStaticMarkup(
      <GameTable initialHanden={dummyHanden} gever="Noord" />
    );

    // Biedbox is zichtbaar
    expect(html).toContain('Biedbox');
    expect(html).toContain('Aan de beurt:');
    expect(html).toContain('Noord');

    // Speeltafel centrale slag is nog niet actief
    expect(html).not.toContain('Actieve Slag');
  });

  it('Randgeval 2: Schakelt na 3 opeenvolgende passen automatisch om naar PlayTable met correct contract en uitkomer', () => {
    // Noord: 1♠, Oost: Pas, Zuid: Pas, West: Pas -> 3 passen na een bod (Law 22)
    const biedingen: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas },
      { type: BodType.Pas },
      { type: BodType.Pas },
    ];

    const htmlBevestiging = renderToStaticMarkup(
      <GameTable
        initialHanden={dummyHanden}
        gever="Noord"
        initialBiedingen={biedingen}
      />
    );

    // Sessie 237: blijft na 3 passen op bevestigingsscherm vóór overgang naar PlayTable
    expect(htmlBevestiging).toContain('data-testid="bieding-eindcontract-bevestiging"');
    expect(htmlBevestiging).toContain('1♠ door Noord');
    expect(htmlBevestiging).not.toContain('Actieve Slag (0/4)');

    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={dummyHanden}
        gever="Noord"
        initialBiedingen={biedingen}
        initialBiedingBevestigd={true}
      />
    );

    // Biedbox is verdwenen
    expect(html).not.toContain('data-testid="bidding-box-compact"');

    // PlayTable is verschenen na bevestiging met compacte midden-slagarena en geïntegreerde topbar
    expect(html).toContain('data-testid="centrale-slag-box"');
    expect(html).toContain('data-testid="windroos-slag"');
    expect(html).toContain('data-testid="topbar-contract-badge"');
    expect(html).toContain('1♠ (N)');

    // Leider is Noord -> linker tegenstander van Noord is Oost (Law 44A: opening lead)
    const oostDot1 = html.match(/<span[^>]*data-testid="seat-beurt-indicator-oost"[^>]*>/)?.[0] ?? '';
    expect(oostDot1).toContain('opacity-100');
  });

  it('Randgeval 3: Complexe veiling met Double en overbieding bepaalt correcte leider en uitkomer conform Law 40', () => {
    // Noord: 1♥, Oost: Double, Zuid: 2♥, West: Pas, Noord: Pas, Oost: Pas
    // Eindcontract 2♥. Eerste bieder van harten voor NZ was Noord (Law 40).
    // Leider: Noord. Linker tegenstander: Oost.
    const biedingen: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
      { type: BodType.Double },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
      { type: BodType.Pas },
      { type: BodType.Pas },
    ];

    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={dummyHanden}
        gever="Noord"
        initialBiedingen={biedingen}
        initialBiedingBevestigd={true}
      />
    );

    expect(html).toContain('2♥ (N)');
    expect(html).toContain('data-testid="windroos-slag"');
    // Oost leidt uit tegen contract van Noord
    const oostDot2 = html.match(/<span[^>]*data-testid="seat-beurt-indicator-oost"[^>]*>/)?.[0] ?? '';
    expect(oostDot2).toContain('opacity-100');
  });

  it('Randgeval 4: Rondgepast (4x Pas vanaf begin conform Law 22) toont rondgepast status', () => {
    const biedingen: Bid[] = [
      { type: BodType.Pas },
      { type: BodType.Pas },
      { type: BodType.Pas },
      { type: BodType.Pas },
    ];

    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={dummyHanden}
        gever="Noord"
        initialBiedingen={biedingen}
      />
    );

    // Geen PlayTable
    expect(html).not.toContain('data-testid="windroos-slag"');
    // Melding van rondgepast
    expect(html).toContain('Rondgepast');
  });

  describe('Sessie 33 — Correctiesessie Gameflow & Speeltafel (Fixes op basis van BUGS.md)', () => {
    it('Punt 1: Kaarten van de speler aan de beurt zijn zichtbaar tijdens de veiling', () => {
      // In de beginstand is Noord aan de beurt voor de veiling
      const html = renderToStaticMarkup(
        <GameTable initialHanden={dummyHanden} gever="Noord" mensPositie="Noord" />
      );

      // De kaarten van Noord (Schoppen A t/m 2) moeten zichtbaar zijn tijdens de veiling met rustig windlabel Noord en beurt-indicator
      expect(html).toContain('Aas van Schoppen');
      expect(html).toContain('Heer van Schoppen');
      expect(html).toContain('Noord');
      expect(html).toContain('data-testid="hand-beurt-indicator"');
    });

    it('Punt 2: Kaarten renderen met zuivere symbolen zonder gebroken img/asset-tags', () => {
      const html = renderToStaticMarkup(
        <GameTable initialHanden={dummyHanden} gever="Noord" />
      );

      // Zuivere symbolen moeten aanwezig zijn
      expect(html).toContain('♠');
      // Kaart-afbeeldingen SVG aanwezig
      expect(html).toContain('<img');
    });

    it('Punt 3: Uitkomstbeurt geeft beurt-indicatie voor de uitkomer (bijv. Oost) zonder de robotkaarten open te leggen (Law 16)', () => {
      // Contract gewonnen door Noord -> Oost leidt uit (Law 44A)
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          gever="Noord"
          initialBiedingen={biedingen}
          initialBiedingBevestigd={true}
        />
      );

      // Oost leidt uit: Oost's kaarten (robot) blijven gesloten conform Law 16
      expect(html).not.toContain('Aas van Harten');
      // De subtiele beurtindicator toont wel dat Oost aan de beurt is (zonder tekstbadge)
      const oostDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-oost"[^>]*>/)?.[0] ?? '';
      expect(oostDot).toContain('opacity-100');
    });

    it('Punt 4: Handen van open spelers (zoals Noord als leider) worden correct gesorteerd (Law 18E / bridge-sort)', () => {
      // Geef Noord een ongesorteerde hand
      const ongesorteerdeHanden = {
        ...dummyHanden,
        Noord: [
          { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
          { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
          { kleur: CardsKleur.Harten, rang: Rang.Vier },
          { kleur: CardsKleur.Harten, rang: Rang.Heer },
        ],
      };

      // Contract 1SA door Noord -> Noord is leider en Zuid (mens) bedient Noord -> Noord kaarten liggen open!
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <GameTable
          initialHanden={ongesorteerdeHanden}
          gever="Noord"
          initialBiedingen={biedingen}
          initialBiedingBevestigd={true}
        />
      );

      // In de hand van Noord (aan de bovenzijde van de tafel) moet Schoppen Aas vóór Schoppen Twee komen
      const posAas = html.indexOf('Aas van Schoppen');
      const posTwee = html.indexOf('Twee van Schoppen');
      expect(posAas).toBeGreaterThan(-1);
      expect(posTwee).toBeGreaterThan(-1);
      expect(posAas).toBeLessThan(posTwee);

      // En Harten Heer vóór Harten Vier
      const posHeer = html.indexOf('Heer van Harten');
      const posVier = html.indexOf('Vier van Harten');
      expect(posHeer).toBeGreaterThan(-1);
      expect(posVier).toBeGreaterThan(-1);
      expect(posHeer).toBeLessThan(posVier);
    });
  });
});
