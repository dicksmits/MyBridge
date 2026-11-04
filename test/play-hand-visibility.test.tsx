import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';

const mockHandNoord: Card[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Aas },
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Tien },
];

const mockHandOost: Card[] = [
  { kleur: Kleur.Harten, rang: Rang.Aas },
  { kleur: Kleur.Harten, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Negen },
];

const mockHandZuid: Card[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Aas },
  { kleur: Kleur.Klaveren, rang: Rang.Heer },
];

const mockHandWest: Card[] = [
  { kleur: Kleur.Klaveren, rang: Rang.Aas },
  { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
  { kleur: Kleur.Harten, rang: Rang.Boer },
];

const alleVierHanden = {
  Noord: mockHandNoord,
  Oost: mockHandOost,
  Zuid: mockHandZuid,
  West: mockHandWest,
};

describe('Sessie 46 — Kaart-zichtbaarheid en dichte kaarten conform WBF regels (Law 16, 41D, 45A/B)', () => {
  it('Regel 1: Als Oost speelt (leider), toont alleen Zuid (mens) zijn kaarten, en West als dummy pas na de uitkomst; Oost en Noord tonen dichte kaarten', () => {
    // Voor de uitkomst (isDummyOpen: false):
    const htmlVoorUitkomst = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={mockHandZuid}
        aanDeBeurt="Zuid"
        onSpeelKaart={() => {}}
        contract="1SA door Oost"
        leider="Oost"
        dummy="West"
        isDummyOpen={false}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // Zuid is mens -> kaarten zijn zichtbaar
    expect(htmlVoorUitkomst).toContain('Vrouw van Schoppen');
    expect(htmlVoorUitkomst).toContain('Aas van Ruiten');

    // Voor de uitkomst: West (dummy) is nog NIET open conform Law 41D
    expect(htmlVoorUitkomst).not.toContain('Aas van Klaveren');

    // Oost (leider, robot) en Noord (verdediger, robot) hebben dichte kaarten
    expect(htmlVoorUitkomst).not.toContain('Aas van Harten'); // Oost
    expect(htmlVoorUitkomst).not.toContain('Aas van Schoppen'); // Noord

    // Dichte kaarten aanwezig in de HTML
    expect(htmlVoorUitkomst).toContain('data-testid="dichte-kaart"');

    // Na de uitkomst (isDummyOpen: true): West ligt als dummy open op tafel
    const htmlNaUitkomst = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[{ speler: 'Zuid', kaart: mockHandZuid[0] }]}
        handSpeler={mockHandZuid.slice(1)}
        aanDeBeurt="West"
        onSpeelKaart={() => {}}
        contract="1SA door Oost"
        leider="Oost"
        dummy="West"
        isDummyOpen={true}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // West (dummy) is nu open op tafel
    expect(htmlNaUitkomst).toContain('Aas van Klaveren');

    // Oost en Noord blijven strikt dichte kaarten conform Law 16 / 45B
    expect(htmlNaUitkomst).not.toContain('Aas van Harten'); // Oost
    expect(htmlNaUitkomst).not.toContain('Aas van Schoppen'); // Noord
  });

  it('Regel 2: Als West speelt (leider), toont alleen Zuid (mens) zijn kaarten, en Oost als dummy pas na de uitkomst; West en Noord tonen dichte kaarten', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[{ speler: 'Noord', kaart: mockHandNoord[0] }]}
        handSpeler={mockHandZuid}
        aanDeBeurt="Oost"
        onSpeelKaart={() => {}}
        contract="2♥ door West"
        leider="West"
        dummy="Oost"
        isDummyOpen={true}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // Zuid toont eigen kaarten
    expect(html).toContain('Vrouw van Schoppen');

    // Oost toont dummy kaarten na uitkomst
    expect(html).toContain('Aas van Harten');

    // West (leider) en Noord (partner-verdediger) zijn dichte kaarten
    expect(html).not.toContain('Aas van Klaveren'); // West
    expect(html).not.toContain('Heer van Schoppen'); // Noord
  });

  it('Regel 3: Als Noord speelt (leider), ligt Zuid als dummy op tafel en bedient Zuid (mens) Noord; Oost en West tonen dichte kaarten', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[{ speler: 'Oost', kaart: mockHandOost[0] }]}
        handSpeler={mockHandNoord}
        aanDeBeurt="Zuid"
        onSpeelKaart={() => {}}
        contract="3SA door Noord"
        leider="Noord"
        dummy="Zuid"
        isDummyOpen={true}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // Noord (leider bediend door mens) is open
    expect(html).toContain('Aas van Schoppen');

    // Zuid (dummy op tafel) is open
    expect(html).toContain('Aas van Ruiten');

    // Oost en West zijn tegenstanders -> dichte kaarten!
    expect(html).not.toContain('Vrouw van Harten'); // Oost hand
    expect(html).not.toContain('Aas van Klaveren'); // West hand
  });

  it('Regel 4: Als Zuid speelt (leider), liggen de kaarten van Noord als dummy open op tafel na de uitkomst en bedient Zuid ook dummy; Oost en West tonen dichte kaarten', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[{ speler: 'West', kaart: mockHandWest[0] }]}
        handSpeler={mockHandZuid}
        aanDeBeurt="Noord"
        onSpeelKaart={() => {}}
        contract="4♠ door Zuid"
        leider="Zuid"
        dummy="Noord"
        isDummyOpen={true}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // Zuid (leider) is open
    expect(html).toContain('Aas van Ruiten');

    // Noord (dummy) is open op tafel
    expect(html).toContain('Aas van Schoppen');

    // Oost en West zijn tegenstanders -> dichte kaarten!
    expect(html).not.toContain('Aas van Harten'); // Oost
    expect(html).not.toContain('Vrouw van Klaveren'); // West
  });

  it('Anti-spion: Wanneer een robot aan de beurt is, worden diens kaarten nooit open getoond in het actieve bedieningspaneel', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={mockHandWest} // Zelfs als handSpeler West is meegegeven door de container
        aanDeBeurt="West"
        onSpeelKaart={() => {}}
        contract="1SA door Zuid"
        leider="Zuid"
        dummy="Noord"
        isDummyOpen={false}
        mensPositie="Zuid"
        alleHanden={alleVierHanden}
      />
    );

    // West kaarten mogen NIET openstaan
    expect(html).not.toContain('Aas van Klaveren');
  });
});
