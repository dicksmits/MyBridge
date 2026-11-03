import { describe, it, expect } from 'vitest';
import type { SpelerInterface } from '../src/engine/players/player';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { BodType, Bid, Kleur as BiedKleur } from '../src/types/bidding';
import { Kaart, Kleur, Rang } from '../src/types/cards';

describe('Sessie 39 — Speler Interface & Implementaties', () => {
  const dummyKaart1: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };
  const dummyKaart2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const dummyKaart3: Kaart = { kleur: Kleur.Harten, rang: Rang.Twee };

  const pasBod: Bid = { type: BodType.Pas };
  const eenKlaverenBod: Bid = { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };

  describe('Speler Interface contract', () => {
    it('definieert de vereiste eigenschappen en methoden op MensSpeler', () => {
      const mens: SpelerInterface = new MensSpeler('p1', 'Alice', 'north');
      expect(mens.id).toBe('p1');
      expect(mens.naam).toBe('Alice');
      expect(mens.type).toBe('mens');
      expect(mens.positie).toBe('north');
      expect(typeof mens.kiesBod).toBe('function');
      expect(typeof mens.kiesSpeelKaart).toBe('function');
    });

    it('definieert de vereiste eigenschappen en methoden op RobotSpeler', () => {
      const robot: SpelerInterface = new RobotSpeler('r1', 'RoboBridge', 'south');
      expect(robot.id).toBe('r1');
      expect(robot.naam).toBe('RoboBridge');
      expect(robot.type).toBe('robot');
      expect(robot.positie).toBe('south');
      expect(typeof robot.kiesBod).toBe('function');
      expect(typeof robot.kiesSpeelKaart).toBe('function');
    });
  });

  describe('MensSpeler (Wachten op UI interactie)', () => {
    it('kiesBod wacht op invoer via ontvangBod en resolveert correct', async () => {
      const mens = new MensSpeler('p1', 'Bob', 'east');
      const bodPromise = mens.kiesBod([], [pasBod, eenKlaverenBod]);

      expect(mens.isAanDeBeurt).toBe(true);

      // UI dient bod in
      mens.ontvangBod(eenKlaverenBod);

      const gekozenBod = await bodPromise;
      expect(gekozenBod).toEqual(eenKlaverenBod);
      expect(mens.isAanDeBeurt).toBe(false);
    });

    it('gooit een fout als ontvangBod wordt aangeroepen terwijl speler niet aan bod is', () => {
      const mens = new MensSpeler('p1', 'Bob', 'east');
      expect(() => {
        mens.ontvangBod(pasBod);
      }).toThrowError(/niet aan de beurt|geen bod gevraagd/i);
    });

    it('weigert een illegaal bod als legaleBiedingen restrictie actief is', async () => {
      const mens = new MensSpeler('p1', 'Bob', 'east');
      const bodPromise = mens.kiesBod([], [pasBod]);

      const ongeldigBod: Bid = { type: BodType.Bod, niveau: 7, kleur: BiedKleur.SansAtout };
      expect(() => {
        mens.ontvangBod(ongeldigBod);
      }).toThrowError(/illegaal bod/i);

      // De belofte wacht nog steeds tot een legaal bod volgt
      mens.ontvangBod(pasBod);
      const res = await bodPromise;
      expect(res).toEqual(pasBod);
    });

    it('kiesSpeelKaart wacht op invoer via ontvangKaart en controleert legaliteit', async () => {
      const mens = new MensSpeler('p1', 'Bob', 'west');
      const kaartPromise = mens.kiesSpeelKaart([], [dummyKaart1, dummyKaart2]);

      expect(mens.isAanDeBeurt).toBe(true);

      // Poging om dummyKaart3 (niet legaal) te spelen
      expect(() => {
        mens.ontvangKaart(dummyKaart3);
      }).toThrowError(/geen legale kaart/i);

      // Speel legale kaart
      mens.ontvangKaart(dummyKaart1);
      const gespeeld = await kaartPromise;
      expect(gespeeld).toEqual(dummyKaart1);
      expect(mens.isAanDeBeurt).toBe(false);
    });

    it('gooit een fout als ontvangKaart wordt aangeroepen terwijl er geen kaartbeurt actief is', () => {
      const mens = new MensSpeler('p1', 'Bob', 'west');
      expect(() => {
        mens.ontvangKaart(dummyKaart1);
      }).toThrowError(/niet aan de beurt|geen kaart gevraagd/i);
    });

    it('annuleerBeurt annuleert lopende beloften', async () => {
      const mens = new MensSpeler('p1', 'Bob', 'north');
      const bodPromise = mens.kiesBod([]);

      mens.annuleerBeurt('Beurt afgebroken');
      await expect(bodPromise).rejects.toThrowError('Beurt afgebroken');
      expect(mens.isAanDeBeurt).toBe(false);
    });
  });

  describe('RobotSpeler (Geautomatiseerde keuzes)', () => {
    it('kiesBod kiest een geldig bod uit legaleBiedingen of past standaard', async () => {
      const robot = new RobotSpeler('r1', 'Bot1', 'north');

      // Wanneer legale biedingen gegeven zijn, kiest de robot er een uit (bij voorkeur pas indien aanwezig)
      const bod1 = await robot.kiesBod([], [pasBod, eenKlaverenBod]);
      expect([pasBod, eenKlaverenBod]).toContainEqual(bod1);

      // Zonder restrictie kiest robot standaard Pas
      const bod2 = await robot.kiesBod([]);
      expect(bod2.type).toBe(BodType.Pas);
    });

    it('kiesSpeelKaart kiest strikt een kaart uit legaleKaarten', async () => {
      const robot = new RobotSpeler('r1', 'Bot1', 'north');
      const gekozenKaart = await robot.kiesSpeelKaart([], [dummyKaart1, dummyKaart2]);

      expect([dummyKaart1, dummyKaart2]).toContainEqual(gekozenKaart);
    });

    it('kiesSpeelKaart gooit een fout als legaleKaarten leeg is (Law schending)', async () => {
      const robot = new RobotSpeler('r1', 'Bot1', 'north');
      await expect(robot.kiesSpeelKaart([], [])).rejects.toThrowError(/geen legale kaarten/i);
    });

    it('ondersteunt een aangepaste kaartKiezer en valideert dat de gekozen kaart legaal is', async () => {
      // Strategie die altijd dummyKaart2 verkiest
      const robot = new RobotSpeler('r1', 'CustomBot', 'south', {
        kiesKaart: (_slag, legale) => legale.find((k) => k.rang === Rang.Heer) || legale[0],
      });

      const kaart = await robot.kiesSpeelKaart([], [dummyKaart1, dummyKaart2]);
      expect(kaart).toEqual(dummyKaart2);
    });

    it('weigert een kaart van een aangepaste kiezer als deze niet in de legale kaarten voorkomt', async () => {
      const robot = new RobotSpeler('r1', 'BuggyBot', 'south', {
        kiesKaart: () => dummyKaart3, // dummyKaart3 zit niet in legaleKaarten
      });

      await expect(robot.kiesSpeelKaart([], [dummyKaart1, dummyKaart2])).rejects.toThrowError(
        /illegaal gekozen kaart van robotstrategie/i
      );
    });
  });

  describe('Asynchrone Uniformiteit & Polymorfisme', () => {
    it('kan een gemengde lijst van mens en robot uniform aanroepen', async () => {
      const spelers: SpelerInterface[] = [
        new MensSpeler('m1', 'Mens Noord', 'north'),
        new RobotSpeler('r1', 'Robot Oost', 'east'),
      ];

      // Test asynchrone uniformiteit bij biedronde
      const mens = spelers[0] as MensSpeler;
      const robot = spelers[1] as RobotSpeler;

      const actieMensPromise = mens.kiesBod([], [pasBod]);
      mens.ontvangBod(pasBod);
      const bodMens = await actieMensPromise;

      const bodRobot = await robot.kiesBod([], [pasBod]);

      expect(bodMens.type).toBe(BodType.Pas);
      expect(bodRobot.type).toBe(BodType.Pas);
    });
  });
});
