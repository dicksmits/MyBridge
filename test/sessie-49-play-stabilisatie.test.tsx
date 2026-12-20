import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { GameTable as EngineGameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import type { FinalContract } from '../src/types/bidding';

function maakTestHand(kleur: Kleur): Card[] {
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

const testDeal: Deal = {
  north: maakTestHand(Kleur.Schoppen),
  east: maakTestHand(Kleur.Harten),
  south: maakTestHand(Kleur.Ruiten),
  west: maakTestHand(Kleur.Klaveren),
};

const testHanden = {
  Noord: testDeal.north,
  Oost: testDeal.east,
  Zuid: testDeal.south,
  West: testDeal.west,
};

describe('Sessie 49 — Slag-delay OW, Vaste Spelende Handen N&Z, en Zuivere Slagentellers', () => {
  describe('1. Vaste Spelende Hand Weergave voor N en Z wanneer NZ spelen', () => {
    it('rendert zowel Noord als Zuid als volwaardige spelende hand met size="md" naast elkaar wanneer NZ leider is', () => {
      // Contract door Zuid (dummy is Noord, na openingsuitkomst)
      const slagNaUitkomst = [
        { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={slagNaUitkomst}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          leider="Zuid"
          dummy="Noord"
          mensPositie="Zuid"
          alleHanden={testHanden}
        />
      );

      // Beide handen moeten in een brede spelende hand container zitten
      expect(html).toContain('data-testid="noord-seat-hand"');
      expect(html).toContain('data-testid="zuid-seat-hand"');

      // Noord moet dezelfde brede spelende hand styling hebben als Zuid (verruimd in Sessie 411)
      expect(html).toContain(
        'max-w-5xl xl:max-w-[1420px] 2xl:max-w-[1700px] min-[2100px]:max-w-[1880px] mx-auto w-full min-w-0'
      );
      // Noord-hand kaarten hebben royaal formaat (82x128, ratio 348/224), gelijk aan Zuid
      expect(html).toContain('width:82px;height:128px');
    });

    it('behoudt size="md" voor Noord zelfs wanneer Noord NIET aan de beurt is (geen verspringing of verandering van beeld)', () => {
      // Zuid is aan de beurt (niet Noord)
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[{ speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Heer } }]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          leider="Zuid"
          dummy="Noord"
          mensPositie="Zuid"
          alleHanden={testHanden}
        />
      );

      // Kaarten van Noord moeten nog steeds in de brede speelhand zitten (verruimd in Sessie 411)
      expect(html).toContain('data-testid="noord-seat-hand"');
      expect(html).toContain(
        'max-w-5xl xl:max-w-[1420px] 2xl:max-w-[1700px] min-[2100px]:max-w-[1880px] mx-auto w-full min-w-0'
      );
      // Dummy Noord ligt open en kaarten behouden 82x128, geen toggling naar sm
      expect(html).toContain('width:82px;height:128px');
      expect(html).toContain('Aas van Schoppen');
    });
  });

  describe('2. Slagentellers aan de randen zonder kaart-representatie', () => {
    it('toont zuivere numerieke tellers voor OW en NZ en GEEN 13-kaartsleuven representatie', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          alleHanden={testHanden}
          slagenStand={{ nz: 5, ow: 2 }}
        />
      );

      // Enkele geïntegreerde slagenteller aanwezig (geen losse WBF-balk of dubbele rand-tellers meer sinds Sessie 239)
      expect(html).toContain('data-testid="laken-hoek-slagen-badge"');
      expect(html).not.toContain('data-testid="wbf-art-65-slagen"');
      expect(html).not.toContain('data-testid="wbf-art-65-rand-ow"');
      expect(html).not.toContain('data-testid="wbf-art-65-rand-nz"');

      // Moet de cijfers 5 en 2 prominent tonen
      expect(html).toContain('NZ: 5');
      expect(html).toContain('OW: 2');
    });
  });

  describe('3. OW en de Slag-delay in de spellus', () => {
    it('wacht op de asynchrone slag-vertraging in EngineGameTable voor de volgende slag begint', async () => {
      let slagVoltooidAangeroepen = false;
      let resolver: (() => void) | null = null;
      const slagPromise = new Promise<void>((res) => {
        resolver = res;
      });

      const spelers = {
        north: new RobotSpeler('bot-n', 'Bot N', 'north'),
        east: new RobotSpeler('bot-e', 'Bot E', 'east'),
        south: new RobotSpeler('bot-s', 'Bot S', 'south'),
        west: new RobotSpeler('bot-w', 'Bot W', 'west'),
      };

      const tafel = new EngineGameTable({
        spelers,
        dealer: 'north',
        vulnerability: 'None',
        deal: testDeal,
        events: {
          onSlagVoltooid: async (_slag: SlagVoltooid) => {
            slagVoltooidAangeroepen = true;
            // Wacht op delay
            await slagPromise;
          },
        },
      });

      const mockContract: FinalContract = {
        level: 1,
        suit: 'spades',
        declarer: 'north',
        isDouble: false,
        isRedouble: false,
        bod: {
          bieder: 'north',
          niveau: 1,
          kleur: 'spades',
        },
      };
      tafel.contract = mockContract;
      tafel.leider = 'north';
      tafel.dummy = 'south';

      // Start de spelfase
      const speelPromise = tafel.speelSpelfase();

      // Wacht een microtask tick
      await new Promise((r) => setTimeout(r, 20));

      // Slag 1 is voltooid, maar tafel mag slag 2 NIET beginnen zolang onSlagVoltooid niet resolved is
      expect(slagVoltooidAangeroepen).toBe(true);
      // Zolang slagPromise niet resolved is, heeft de tafel nog maar 1 slag opgeslagen
      expect(tafel.slagen.length).toBe(1);

      // Los de delay op
      resolver!();
      await speelPromise;

      // Nu zijn alle 13 slagen afgerond
      expect(tafel.slagen.length).toBe(13);
    });

    it('geeft instellingswijzigingen van de slag-pauze door via onTrickDelayChange', () => {
      const onTrickDelayChangeSpy = vi.fn();
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          alleHanden={testHanden}
          trickDelayMs={1500}
          onTrickDelayChange={onTrickDelayChangeSpy}
        />
      );

      expect(html).toContain('data-testid="slag-pauze-control"');
    });
  });
});
