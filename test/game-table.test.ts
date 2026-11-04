import { describe, it, expect } from 'vitest';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import type { SpelerInterface } from '../src/engine/players/player';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

describe('Sessie 42 — Centrale Speeltafel & Game Loop', () => {
  // Standaard Board 1 deal
  const pbnDeal = 'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6';
  const deal = parseDealFromPbn(pbnDeal);

  function maakVierRobots(): Record<Speler, RobotSpeler> {
    return {
      north: new RobotSpeler('bot-n', 'Robot Noord', 'north'),
      east: new RobotSpeler('bot-e', 'Robot Oost', 'east'),
      south: new RobotSpeler('bot-s', 'Robot Zuid', 'south'),
      west: new RobotSpeler('bot-w', 'Robot West', 'west'),
    };
  }

  describe('Initialisatie & Configuratie', () => {
    it('initialiseert de tafel met 4 spelers, dealer en kwetsbaarheid', () => {
      const spelers = maakVierRobots();
      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        vulnerability: 'None',
        deal,
      });

      expect(tafel.dealer).toBe('north');
      expect(tafel.vulnerability).toBe('None');
      expect(tafel.huidigeFase).toBe('klaarzetten');
      expect(tafel.spelers.north.naam).toBe('Robot Noord');
    });

    it('gooit een fout als de deal niet exact 52 kaarten bevat', () => {
      const spelers = maakVierRobots();
      const ongeldigeDeal = {
        ...deal,
        north: deal.north.slice(0, 10), // ongeldig: 10 kaarten ipv 13
      };

      expect(() => {
        new GameTable({
          spelers,
          deal: ongeldigeDeal,
        });
      }).toThrowError(/verwacht exact 13|ongeldig/i);
    });
  });

  describe('Biedfase (Auction)', () => {
    it('doorloopt de biedfase tot 3 opeenvolgende passen en stelt het contract vast', async () => {
      const spelers = maakVierRobots();
      // Configureer Noord om 1SA te bieden, de rest past
      spelers.north = new RobotSpeler('bot-n', 'Robot Noord', 'north', {
        kiesBod: (_geschiedenis) => {
          if (_geschiedenis.length === 0) {
            return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout };
          }
          return { type: BodType.Pas };
        },
      });

      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        deal,
      });

      await tafel.startBiedfase();

      expect(tafel.huidigeFase).toBe('contract');
      expect(tafel.contract).toBeDefined();
      expect(tafel.contract?.level).toBe(1);
      expect(tafel.contract?.suit).toBe('notrump');
      expect(tafel.contract?.declarer).toBe('north');
      expect(tafel.dummy).toBe('south');
    });

    it('behandelt een pas-spel (4 passen direct) conform reglement', async () => {
      const spelers = maakVierRobots(); // Standaard robots passen altijd

      const tafel = new GameTable({
        spelers,
        dealer: 'west',
        deal,
      });

      await tafel.startBiedfase();

      expect(tafel.huidigeFase).toBe('voltooid');
      expect(tafel.isIngegooid).toBe(true);
      expect(tafel.contract).toBeNull();
      expect(tafel.scoreResultaat?.nsScore).toBe(0);
    });
  });

  describe('Volledige Game Loop (4 Robots gesimuleerd)', () => {
    it('speelt een complete ronde van 13 slagen en berekent de score', async () => {
      const spelers = maakVierRobots();
      // Noord opent 1 Klaveren, rest past
      spelers.north = new RobotSpeler('bot-n', 'Robot Noord', 'north', {
        kiesBod: (geschiedenis) => {
          if (geschiedenis.length === 0) {
            return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
          }
          return { type: BodType.Pas };
        },
      });

      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        vulnerability: 'None',
        deal,
      });

      const resultaat = await tafel.speelVolledigSpel();

      expect(tafel.huidigeFase).toBe('voltooid');
      expect(resultaat.slagen.length).toBe(13);
      expect(resultaat.slagenNs + resultaat.slagenEw).toBe(13);

      // Controleer dat de leider Noord is en uitkomst door Oost gedaan werd (Law 44A)
      expect(tafel.contract?.declarer).toBe('north');
      expect(resultaat.slagen[0].bieders.east).toBeDefined(); // Oost leidt slag 1
      expect(resultaat.scoreResultaat).toBeDefined();
    });
  });

  describe('Mix van Mens- en Robotspeler (Asynchrone loop)', () => {
    it('wacht op menselijke input en hervat naadloos de spellus', async () => {
      const mensZuid = new MensSpeler('mens-s', 'Mens Zuid', 'south');
      const spelers = {
        north: new RobotSpeler('bot-n', 'Bot N', 'north'),
        east: new RobotSpeler('bot-e', 'Bot E', 'east'),
        south: mensZuid,
        west: new RobotSpeler('bot-w', 'Bot W', 'west'),
      };

      const tafel = new GameTable({
        spelers,
        dealer: 'south',
        deal,
      });

      // Start de loop asynchroon
      void tafel.speelStapVoorStap();

      // Wacht tot de mens aan de beurt is om te bieden
      expect(mensZuid.isAanDeBeurt).toBe(true);

      // Mens biedt 1 Harten
      mensZuid.ontvangBod({ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten });

      // De andere 3 robots passen automatisch, biedfase wordt afgerond
      await tafel.wachtOpVolgendePauze();

      expect(tafel.contract?.suit).toBe('hearts');
      expect(tafel.contract?.declarer).toBe('south');
    });

    it('ondersteunt menselijke kaartinvoer tijdens de spelfase', async () => {
      const mensZuid = new MensSpeler('mens-s', 'Mens Zuid', 'south');
      const spelers: Record<Speler, SpelerInterface> = {
        north: new RobotSpeler('bot-n', 'Bot N', 'north', {
          kiesBod: (geschiedenis) => {
            if (geschiedenis.length === 0) {
              return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout };
            }
            return { type: BodType.Pas };
          },
        }),
        east: new RobotSpeler('bot-e', 'Bot E', 'east'),
        south: mensZuid,
        west: new RobotSpeler('bot-w', 'Bot W', 'west'),
      };

      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        deal,
      });

      const biedPromise = tafel.startBiedfase();
      while (tafel.huidigeFase === 'bieden') {
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        if (mensZuid.isAanDeBeurt) {
          mensZuid.ontvangBod({ type: BodType.Pas });
        }
      }
      await biedPromise;
      expect(tafel.huidigeFase).toBe('contract');

      // Start spelfase asynchroon
      let spelFout: unknown;
      const spelPromise = tafel.speelSpelfase().catch((err) => {
        spelFout = err;
      });

      // Verwerk slagen zolang het spel loopt en mensZuid aan de beurt is
      while (tafel.huidigeFase !== 'voltooid') {
        if (spelFout) throw spelFout;
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        if (mensZuid.isAanDeBeurt && mensZuid.actieveLegaleKaarten && mensZuid.actieveLegaleKaarten.length > 0) {
          mensZuid.ontvangKaart(mensZuid.actieveLegaleKaarten[0]);
        }
      }

      await spelPromise;
      if (spelFout) throw spelFout;
      expect(tafel.huidigeFase).toBe('voltooid');
      expect(tafel.slagen.length).toBe(13);
    });

    it('roept event callbacks aan bij faseovergangen, biedingen en slagen', async () => {
      const fasen: string[] = [];
      let aantalBiedingen = 0;
      let aantalGespeeldeKaarten = 0;
      let aantalVoltooideSlagen = 0;

      const spelers = {
        north: new RobotSpeler('bot-n', 'Bot N', 'north', {
          kiesBod: (geschiedenis) =>
            geschiedenis.length === 0
              ? { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }
              : { type: BodType.Pas },
        }),
        east: new RobotSpeler('bot-e', 'Bot E', 'east'),
        south: new RobotSpeler('bot-s', 'Bot S', 'south'),
        west: new RobotSpeler('bot-w', 'Bot W', 'west'),
      };

      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        deal,
        events: {
          onFaseWijziging: (fase) => fasen.push(fase),
          onBodGedaan: () => aantalBiedingen++,
          onKaartGespeeld: () => aantalGespeeldeKaarten++,
          onSlagVoltooid: () => aantalVoltooideSlagen++,
        },
      });

      await tafel.speelVolledigSpel();

      expect(fasen).toContain('bieden');
      expect(fasen).toContain('contract');
      expect(fasen).toContain('spelen');
      expect(fasen).toContain('voltooid');
      expect(aantalBiedingen).toBe(4); // 1C, Pass, Pass, Pass
      expect(aantalGespeeldeKaarten).toBe(52); // 13 slagen x 4 kaarten
      expect(aantalVoltooideSlagen).toBe(13);
    });
  });
});
