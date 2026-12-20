import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { GameTable as UiGameTable } from '../src/ui/components/GameTable';
import { GameTable as EngineGameTable } from '../src/engine/table/gameTable';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { BodType, Kleur as BiedKleur, type Bid, type BiedCall } from '../src/types/bidding';
import { Kleur as CardsKleur, Rang, type Card, type Deal, type Speler } from '../src/types/cards';
import type { SpelerInterface } from '../src/engine/players/player';

function createHand(kleur: CardsKleur): Card[] {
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

const dummyDeal: Deal = {
  north: createHand(CardsKleur.Schoppen),
  east: createHand(CardsKleur.Harten),
  south: createHand(CardsKleur.Ruiten),
  west: createHand(CardsKleur.Klaveren),
};

const dummyHanden = {
  Noord: dummyDeal.north,
  Oost: dummyDeal.east,
  Zuid: dummyDeal.south,
  West: dummyDeal.west,
};

function isKnopDisabled(html: string, label: string): boolean {
  const regex = new RegExp(`<button([^>]*)>${label}</button>`);
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Knop met label "${label}" niet gevonden in HTML`);
  }
  return match[1].includes('disabled=""');
}

describe('Sessie 43 — Koppeling van de Bied-fase aan de UI', () => {
  describe('1. Vergrendeling van de BiddingBox bij robotbeurt', () => {
    it('vergrendelt alle knoppen zonder vergrendeld-melding wanneer isVergrendeld=true', () => {
      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Noord"
          onDoeBod={() => {}}
          isVergrendeld={true}
        />
      );

      // Knoppen moeten disabled zijn bij vergrendeling, zonder layout-verschuivende melding
      expect(isKnopDisabled(html, 'Pas')).toBe(true);
      expect(isKnopDisabled(html, '1♣')).toBe(true);
      expect(isKnopDisabled(html, '1SA')).toBe(true);
      expect(html).not.toContain('vergrendeld');
    });

    it('laat legale knoppen actief wanneer isVergrendeld=false (menselijke beurt)', () => {
      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          onDoeBod={() => {}}
          isVergrendeld={false}
        />
      );

      // Pas en openingsbiedingen moeten actief zijn
      expect(isKnopDisabled(html, 'Pas')).toBe(false);
      expect(isKnopDisabled(html, '1♣')).toBe(false);
      expect(isKnopDisabled(html, '1SA')).toBe(false);
      expect(html).not.toContain('vergrendeld');
    });
  });

  describe('2. Afhandeling Menselijke Input via MensSpeler Promise', () => {
    it('lost de actieve kiesBod belofte op wanneer de mens een bod doet via de biedbox', async () => {
      const mensZuid = new MensSpeler('mens-zuid', 'Mens Zuid', 'south');

      // Simuleer dat de speeltafel vraagt om een bod
      let gekozenBod: Bid | null = null;
      const bodPromise = mensZuid.kiesBod([]).then((b) => {
        gekozenBod = b;
      });

      expect(mensZuid.isAanDeBeurt).toBe(true);

      // Gebruiker selecteert 1 Harten in de UI
      const gebruikersBod: Bid = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      };

      // UI geeft input door aan MensSpeler
      mensZuid.ontvangBod(gebruikersBod);

      await bodPromise;
      expect(gekozenBod).toEqual(gebruikersBod);
      expect(mensZuid.isAanDeBeurt).toBe(false);
    });
  });

  describe('3. Visuele weergave en GameTable Events integratie in UI', () => {
    it('toont biedingen in de veilinghistorie per windrichting (Noord, Oost, Zuid, West)', () => {
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }, // Noord
        { type: BodType.Pas }, // Oost
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }, // Zuid
      ];

      const html = renderToStaticMarkup(
        <UiGameTable
          initialHanden={dummyHanden}
          gever="Noord"
          initialBiedingen={biedingen}
        />
      );

      // Controleer dat de kolommen aanwezig zijn
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Zuid');
      expect(html).toContain('West');

      // Controleer dat de biedingen in de tabel voorkomen
      expect(html).toContain('1♣');
      expect(html).toContain('Pas');
      expect(html).toContain('1♥');
    });

    it('werkt via GameTable events samen met MensSpeler en RobotSpelers in een complete biedloop', async () => {
      const mensZuid = new MensSpeler('mens-zuid', 'Mens Zuid', 'south');
      const robotNoord = new RobotSpeler('bot-n', 'Robot Noord', 'north', {
        kiesBod: (geschiedenis) => {
          if (geschiedenis.length === 0) {
            return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
          }
          return { type: BodType.Pas };
        },
      });
      const robotOost = new RobotSpeler('bot-e', 'Robot Oost', 'east');
      const robotWest = new RobotSpeler('bot-w', 'Robot West', 'west');

      const spelers: Record<Speler, SpelerInterface> = {
        north: robotNoord,
        east: robotOost,
        south: mensZuid,
        west: robotWest,
      };

      const ontvangenCalls: BiedCall[] = [];
      const fasen: string[] = [];

      const engineTafel = new EngineGameTable({
        spelers,
        dealer: 'north',
        deal: dummyDeal,
        events: {
          onBodGedaan: (call) => ontvangenCalls.push(call),
          onFaseWijziging: (fase) => fasen.push(fase),
        },
      });

      // Start de asynchrone biedloop
      const biedPromise = engineTafel.startBiedfase();

      // Wacht tot robotNoord (1♠) en robotOost (Pas) hebben geboden
      while (!mensZuid.isAanDeBeurt && engineTafel.huidigeFase === 'bieden') {
        await new Promise<void>((r) => setTimeout(r, 5));
      }

      // Noord heeft 1♠ geboden en Oost heeft gepast
      expect(ontvangenCalls.length).toBe(2);
      expect(ontvangenCalls[0].bieder).toBe('north');
      expect(ontvangenCalls[1].bieder).toBe('east');

      // Zuid (mens) is nu aan de beurt
      expect(engineTafel.huidigeAanBeurt).toBe('south');
      expect(mensZuid.isAanDeBeurt).toBe(true);

      // Mens kiest Pas via de UI
      mensZuid.ontvangBod({ type: BodType.Pas });

      // Wacht op afronding van de biedfase (West past automatisch)
      await biedPromise;

      expect(engineTafel.huidigeFase).toBe('contract');
      expect(ontvangenCalls.length).toBe(4);
      expect(engineTafel.contract?.declarer).toBe('north');
      expect(engineTafel.contract?.suit).toBe('spades');
      expect(fasen).toContain('contract');
    });

    it('schakelt de BiddingBox in UiGameTable in of uit op basis van mensPositie', () => {
      // Geval A: Gever is Noord (robot) en Mens zit op Zuid -> Biedbox moet vergrendeld zijn
      const htmlRobotBeurt = renderToStaticMarkup(
        <UiGameTable
          initialHanden={dummyHanden}
          gever="Noord"
          mensPositie="Zuid"
          autoStartVeiling={false}
        />
      );
      expect(htmlRobotBeurt).not.toContain('Biedbox vergrendeld');
      expect(isKnopDisabled(htmlRobotBeurt, 'Pas')).toBe(true);

      // Geval B: Gever is Zuid (mens) en Mens zit op Zuid -> Biedbox moet actief zijn
      const htmlMensBeurt = renderToStaticMarkup(
        <UiGameTable
          initialHanden={dummyHanden}
          gever="Zuid"
          mensPositie="Zuid"
          autoStartVeiling={false}
        />
      );
      expect(htmlMensBeurt).not.toContain('Biedbox vergrendeld');
      expect(isKnopDisabled(htmlMensBeurt, 'Pas')).toBe(false);
      expect(isKnopDisabled(htmlMensBeurt, '1♣')).toBe(false);
    });
  });
});
