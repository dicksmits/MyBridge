import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedCall,
  type Bid,
} from '../src/types/bidding';
import {
  Kleur as CardsKleur,
  Rang,
  type Deal,
  type Hand,
  type Kaart,
} from '../src/types/cards';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import { GameTable } from '../src/engine/table/gameTable';
import {
  bepaalBiedContext,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { BiddingBox } from '../src/ui/components/BiddingBox';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 56 — Integratie Bied-AI met Speeltafel & Biedbox', () => {
  // Hand voor Noord: 16 HCP, evenwichtig (4-3-3-3) -> moet 1SA openen!
  const noordHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Boer),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Hand voor Oost: zwak (3 HCP) -> moet passen
  const oostHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Zes),
    k(CardsKleur.Schoppen, Rang.Vijf),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Vijf),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Zes),
    k(CardsKleur.Ruiten, Rang.Vijf),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Boer),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vijf),
    k(CardsKleur.Klaveren, Rang.Drie),
  ];

  // Hand voor Zuid: 10 HCP met 4-kaart Harten -> na 1SA opening van partner moet Zuid Stayman 2♣ bieden!
  const zuidHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Tien),
    k(CardsKleur.Schoppen, Rang.Negen),
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Harten, Rang.Aas),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Vier),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Tien),
    k(CardsKleur.Ruiten, Rang.Negen),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Tien),
    k(CardsKleur.Klaveren, Rang.Negen),
  ];

  // Hand voor West: zwak (2 HCP) -> moet passen
  const westHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Vier),
    k(CardsKleur.Harten, Rang.Negen),
    k(CardsKleur.Harten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Zeven),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Schoppen, Rang.Drie),
  ];

  it('1. RobotSpeler met geladen hand en biedmotor opent zelfstandig 1SA bij 16 HCP evenwichtig', async () => {
    const robotNoord = new RobotSpeler('bot-n', 'Robot Noord', 'north', {
      hand: noordHand,
      biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
    });

    const context = bepaalBiedContext([], { speler: 'north' });
    const gekozenBod = await robotNoord.kiesBod([], undefined, context);

    expect(gekozenBod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    });
  });

  it('2. RobotSpeler biedt Stayman 2♣ met alert en uitleg na 1SA van partner', async () => {
    const robotZuid = new RobotSpeler('bot-s', 'Robot Zuid', 'south', {
      hand: zuidHand,
      biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
    });

    // Veiling: Noord opent 1SA, Oost past
    const calls: BiedCall[] = [
      {
        callType: 'bid',
        bieder: 'north',
        bod: { bieder: 'north', niveau: 1, kleur: 'notrump' },
      },
      {
        callType: 'pass',
        bieder: 'east',
      },
    ];

    const context = bepaalBiedContext(calls, { speler: 'south' });
    const gekozenBod = await robotZuid.kiesBod(context.biedverloop, undefined, context);

    expect(gekozenBod.type).toBe(BodType.Bod);
    expect(gekozenBod.niveau).toBe(2);
    expect(gekozenBod.kleur).toBe(BiedKleur.Klaveren);
    expect(gekozenBod.alert).toBe(true);
    expect(gekozenBod.uitleg).toContain('Stayman');
  });

  it('3. GameTable doorloopt een complete intelligente veiling met 4 robots conform de Bied-AI', async () => {
    const deal: Deal = {
      north: noordHand,
      east: oostHand,
      south: zuidHand,
      west: westHand,
    };

    const ontvangenCalls: BiedCall[] = [];

    const tafel = new GameTable({
      spelers: {
        north: new RobotSpeler('bot-n', 'Robot Noord', 'north', {
          hand: deal.north,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
        east: new RobotSpeler('bot-e', 'Robot Oost', 'east', {
          hand: deal.east,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
        south: new RobotSpeler('bot-s', 'Robot Zuid', 'south', {
          hand: deal.south,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
        west: new RobotSpeler('bot-w', 'Robot West', 'west', {
          hand: deal.west,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
      },
      dealer: 'north',
      deal,
      events: {
        onBodGedaan: (call) => {
          ontvangenCalls.push(call);
        },
      },
    });

    await tafel.startBiedfase();

    // De veiling moet niet 'rondgepast' zijn!
    expect(tafel.isIngegooid).toBe(false);
    expect(tafel.contract).not.toBeNull();

    // Noord moet 1SA hebben geopend
    expect(ontvangenCalls[0]).toMatchObject({
      callType: 'bid',
      bieder: 'north',
      bod: { niveau: 1, kleur: 'notrump' },
    });

    // Oost moet gepast hebben
    expect(ontvangenCalls[1]).toMatchObject({
      callType: 'pass',
      bieder: 'east',
    });

    // Zuid moet Stayman 2♣ hebben geboden met alert: true en uitleg
    expect(ontvangenCalls[2]).toMatchObject({
      callType: 'bid',
      bieder: 'south',
      bod: { niveau: 2, kleur: 'clubs' },
      alert: true,
    });
    expect(ontvangenCalls[2].uitleg).toBeDefined();

    // Eindigt in een geldig contract met 3 opeenvolgende passen (WBF Law 22)
    expect(ontvangenCalls.slice(-3).every((c) => c.callType === 'pass')).toBe(true);
  });

  it('4. BiddingBox toont visuele alert-indicatoren en uitleg in de veilinghistorie tray', () => {
    const historieMetAlert: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
      { type: BodType.Pas },
      {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
        uitleg: 'Stayman 2♣: vraagt naar een 4-kaart hoog',
      },
      { type: BodType.Pas },
    ];

    const html = renderToStaticMarkup(
      <BiddingBox
        huidigeBiedingHistorie={historieMetAlert}
        aanDeBeurt="Noord"
        onDoeBod={() => {}}
        gever="Noord"
      />
    );

    // Alert-badge / symbool moet gerenderd zijn bij het bod, zonder permanente tray
    expect(html).toContain('data-testid="bidding-history-alert-badge"');
    expect(html).toContain('!');
    expect(html).not.toContain('data-testid="bidding-alerts-tray"');
    expect(html).not.toContain('>Stayman 2♣: vraagt naar een 4-kaart hoog<');
    // Uitleg is on-demand beschikbaar via tooltip-attributen
    expect(html).toContain('Stayman 2♣: vraagt naar een 4-kaart hoog');
  });

  it('5. Handmatige overname: menselijke speler kan zelf bieden wanneer hij aan de beurt is', async () => {
    const mens = new MensSpeler('mens-s', 'Jij (Zuid)', 'south');
    const deal: Deal = {
      north: noordHand,
      east: oostHand,
      south: zuidHand,
      west: westHand,
    };

    const tafel = new GameTable({
      spelers: {
        north: new RobotSpeler('bot-n', 'Robot Noord', 'north', {
          hand: deal.north,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
        east: new RobotSpeler('bot-e', 'Robot Oost', 'east', {
          hand: deal.east,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
        south: mens,
        west: new RobotSpeler('bot-w', 'Robot West', 'west', {
          hand: deal.west,
          biedSysteem: STANDAARD_BIEDERMEIJER_ROOD,
        }),
      },
      dealer: 'north',
      deal,
    });

    const biedPromise = tafel.startBiedfase();

    const wachtOpMens = async (maxMs = 1000) => {
      const start = Date.now();
      while (!mens.isAanDeBeurt && Date.now() - start < maxMs) {
        await new Promise((r) => setTimeout(r, 10));
      }
    };

    await wachtOpMens();
    expect(mens.isAanDeBeurt).toBe(true);
    expect(tafel.huidigeAanBeurt).toBe('south');

    // Mens biedt zelf handmatig 2♣
    mens.ontvangBod({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Stayman handmatig gekozen',
    });

    // Wacht tot de robots hebben geantwoord en Zuid weer aan de beurt is
    await wachtOpMens();
    expect(mens.isAanDeBeurt).toBe(true);

    // Zuid plaatst 3SA
    mens.ontvangBod({
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    });

    // Laat de rest van de veiling afronden door de robots (3 passen)
    await biedPromise;

    expect(tafel.contract).not.toBeNull();
    const zuidBod = tafel.biedverloop.find((c) => c.bieder === 'south' && c.callType === 'bid');
    expect(zuidBod).toBeDefined();
    expect(zuidBod?.bod?.niveau).toBe(2);
    expect(zuidBod?.bod?.kleur).toBe('clubs');
    expect(zuidBod?.alert).toBe(true);
  });
});
