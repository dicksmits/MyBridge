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
    expect(html).toContain('Biedbox (WBF Law 18)');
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

    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={dummyHanden}
        gever="Noord"
        initialBiedingen={biedingen}
      />
    );

    // Biedbox is verdwenen
    expect(html).not.toContain('Biedbox (WBF Law 18)');

    // PlayTable is automatisch verschenen
    expect(html).toContain('Actieve Slag (0/4)');
    expect(html).toContain('Contract:');
    expect(html).toContain('1♠ door Noord');

    // Troef is Schoppen (♠)
    expect(html).toContain('Troef:');

    // Leider is Noord -> linker tegenstander van Noord is Oost (Law 44A: opening lead)
    expect(html).toContain('Aan de beurt:');
    expect(html).toContain('Oost');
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
      />
    );

    expect(html).toContain('2♥ door Noord');
    expect(html).toContain('Actieve Slag (0/4)');
    // Oost leidt uit tegen contract van Noord
    expect(html).toContain('Oost');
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
    expect(html).not.toContain('Actieve Slag');
    // Melding van rondgepast
    expect(html).toContain('Rondgepast');
  });

  describe('Sessie 33 — Correctiesessie Gameflow & Speeltafel (Fixes op basis van BUGS.md)', () => {
    it('Punt 1: Kaarten van de speler aan de beurt zijn zichtbaar tijdens de veiling', () => {
      // In de beginstand is Noord aan de beurt voor de veiling
      const html = renderToStaticMarkup(
        <GameTable initialHanden={dummyHanden} gever="Noord" />
      );

      // De kaarten van Noord (Schoppen A t/m 2) moeten zichtbaar zijn tijdens de veiling
      expect(html).toContain('Aas van Schoppen');
      expect(html).toContain('Heer van Schoppen');
      expect(html).toContain('Hand van Noord');
    });

    it('Punt 2: Kaarten renderen met zuivere symbolen zonder gebroken img/asset-tags', () => {
      const html = renderToStaticMarkup(
        <GameTable initialHanden={dummyHanden} gever="Noord" />
      );

      // Zuivere symbolen moeten aanwezig zijn
      expect(html).toContain('♠');
      // Geen externe of gebroken img tags
      expect(html).not.toContain('<img');
    });

    it('Punt 3: Uitkomstbeurt toont de daadwerkelijke uitkomer (bijv. Oost of West) in de speelhand, niet geforceerd Zuid', () => {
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
        />
      );

      // Oost leidt uit: Oost's kaarten (Harten) moeten in de actieve speelbare hand liggen
      expect(html).toContain('Aas van Harten');
      // De actieve speelhand moet Oost expliciet aanduiden als de actieve speler aan de beurt
      expect(html).toContain('Oost (Aan de beurt)');
    });

    it('Punt 4: Handen van alle windrichtingen worden correct gesorteerd (Law 18E / bridge-sort)', () => {
      // Geef Noord (zittend aan de bovenzijde van de tafel) een ongesorteerde hand
      const ongesorteerdeHanden = {
        ...dummyHanden,
        Noord: [
          { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
          { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
          { kleur: CardsKleur.Harten, rang: Rang.Vier },
          { kleur: CardsKleur.Harten, rang: Rang.Heer },
        ],
      };

      // Contract 1♠ door Noord -> Oost leidt uit, dus Oost zit aan de beurt, Noord zit aan de top seat
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <GameTable
          initialHanden={ongesorteerdeHanden}
          gever="Noord"
          initialBiedingen={biedingen}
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
