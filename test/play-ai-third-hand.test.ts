import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartPipeline,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { Kaart, Kleur, Rang } from '../src/types/cards';

describe('Sessie 64 — Afspel-AI: Derde Man Logica Versterken (WBF Law 44/45)', () => {
  // Schoppen kaarten
  const s2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Twee };
  const s3: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Drie };
  const s4: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vier };
  const s5: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vijf };
  const s7: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Zeven };
  const s8: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Acht };
  const sJ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Boer };
  const sQ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vrouw };
  const sK: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const sA: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };

  // Harten kaarten
  const h2: Kaart = { kleur: Kleur.Harten, rang: Rang.Twee };
  const hK: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };
  const hA: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };

  describe('3e Hand: Zuinig afspelen wanneer partner de slag al veilig heeft', () => {
    it('speelt laag bij wanneer partner (1e hand) reeds een Aas heeft gespeeld', async () => {
      // Slag: Partner (1e hand) speelt ♠A, tegenstander (2e hand) bekent ♠3.
      // 3e hand (robot) heeft: ♠K, ♠Q, ♠2.
      // Omdat partner met ♠A de slag al garandeert, moet 3e hand ♠2 bijleggen en niet ♠K verspillen.
      const context: SpeelContext = {
        huidigeSlag: [sA, s3],
        legaleKaarten: [s2, sQ, sK],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('speelt laag bij wanneer partner (1e hand) Heer heeft gespeeld en 3e hand zelf het Aas bezit', async () => {
      // Slag: Partner speelt ♠K, 2e hand bekent ♠4.
      // 3e hand heeft: ♠A, ♠8, ♠2.
      // Aangezien 3e hand zelf ♠A heeft, kan 4e hand geen ♠A hebben. Partner's ♠K wint gegarandeerd.
      // 3e hand moet zuinig ♠2 spelen zodat zowel ♠K als ♠A slagen opleveren.
      const context: SpeelContext = {
        huidigeSlag: [sK, s4],
        legaleKaarten: [s2, s8, sA],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('speelt laag bij wanneer partner (1e hand) Heer heeft gespeeld en 3e hand de Vrouw bezit', async () => {
      // Slag: Partner speelt ♠K, 2e hand bekent ♠5.
      // 3e hand heeft: ♠Q, ♠7, ♠2.
      // 3e hand moet ♠Q niet weggooien onder partner's ♠K, maar zuinig ♠2 bijleggen.
      const context: SpeelContext = {
        huidigeSlag: [sK, s5],
        legaleKaarten: [s2, s7, sQ],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('speelt laag bij wanneer tegenstander (2e hand) een onverslaanbare kaart (Aas) heeft gespeeld', async () => {
      // Slag: Partner opent ♠4, 2e hand speelt ♠A.
      // 3e hand heeft: ♠K, ♠Q, ♠2.
      // 3e hand kan ♠A niet verslaan in kleur. In plaats van ♠K te verspillen onder ♠A, duikt hij zuinig met ♠2.
      const context: SpeelContext = {
        huidigeSlag: [s4, sA],
        legaleKaarten: [s2, sQ, sK],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('behoudt klassieke "derde man hoog" wanneer partner een lage kaart heeft voorgespeeld en de slag nog niet veilig is', async () => {
      // Slag: Partner speelt ♠4 (kleine kaart), 2e hand bekent ♠2.
      // 3e hand heeft: ♠A, ♠Q, ♠3.
      // Partner's kleine kaart is allerminst veilig. 3e hand moet hoog gaan om de slag te winnen.
      const context: SpeelContext = {
        huidigeSlag: [s4, s2],
        legaleKaarten: [s3, sQ, sA],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(sA);
    });

    it('houdt rekening met de dummy in 4e hand wanneer partner met een honneur leidt die niet overtroffen kan worden', async () => {
      // Slag: Partner leidt ♠J, 2e hand speelt ♠3.
      // Dummy (4e hand) ligt open met slechts ♠4 en ♠5 (geen kaarten die ♠J kunnen verslaan).
      // 3e hand heeft: ♠A, ♠2.
      // Omdat 4e hand (Dummy) ♠J niet kan verslaan, is partner's ♠J veilig winnend; 3e hand legt zuinig ♠2 bij.
      const context: SpeelContext = {
        huidigeSlag: [sJ, s3],
        legaleKaarten: [s2, sA],
        dummy: [s4, s5, h2],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });
  });

  describe('4e Hand & Partnerbescherming: Niet over partner heen spelen als deze reeds wint', () => {
    it('speelt laag bij als partner (2e hand) al winnend is met een Aas of Heer in 4e hand', async () => {
      // Slag: Tegenstander 1 leidt ♠4, partner (2e hand) speelt ♠K, tegenstander 2 (3e hand) bekent ♠5.
      // 4e hand (robot) heeft: ♠A, ♠2.
      // Partner is al winnend! 4e hand moet niet ♠A op partner's ♠K leggen, maar ♠2 bijleggen.
      const context: SpeelContext = {
        huidigeSlag: [s4, sK, s5],
        legaleKaarten: [s2, sA],
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });
  });

  describe('Integratie met RobotSpeler', () => {
    it('RobotSpeler als derde man verspilt geen hoge kaart onder partner\'s Aas', async () => {
      const robot = new RobotSpeler('bot-east', 'Robot Oost', 'east');
      // Slag: Partner (West) speelt ♥A, Zuid speelt ♥2.
      // Robot heeft ♥K, ♥2.
      const gekozen = await robot.kiesSpeelKaart([hA, h2], [h2, hK]);
      expect(gekozen).toEqual(h2);
    });
  });
});
