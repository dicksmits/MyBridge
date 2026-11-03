import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartPipeline,
  SpeelContext,
  AnalytischeKiezer,
} from '../src/engine/ai/playPipeline';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { Kaart, Kleur, Rang } from '../src/types/cards';

describe('Sessie 40 — Gelaagde AI-pipeline voor de Robot (Afspel)', () => {
  // Kaartdefinities voor tests
  const s2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Twee };
  const s7: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Zeven };
  const s8: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Acht };
  const s9: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Negen };
  const s10: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Tien };
  const sJ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Boer };
  const sQ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vrouw };
  const sK: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const sA: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };

  const h3: Kaart = { kleur: Kleur.Harten, rang: Rang.Drie };
  const h4: Kaart = { kleur: Kleur.Harten, rang: Rang.Vier };
  const hK: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };

  const d2: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Twee };
  const d4: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Vier };
  const d5: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Vijf };
  const dQ: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Vrouw };
  const dA: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Aas };

  const c2: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Twee };
  const c4: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Vier };
  const c9: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Negen };
  const cQ: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Vrouw };

  describe('Laag 1: Wettelijk filter (WBF Law 44)', () => {
    it('gooit een expliciete fout als er geen legale kaarten beschikbaar zijn', async () => {
      const context: SpeelContext = {
        huidigeSlag: [s8],
        legaleKaarten: [],
      };
      await expect(evalueerSpeelKaartPipeline(context)).rejects.toThrowError(
        /geen legale kaarten/i
      );
    });

    it('kiest direct de enige legale kaart zonder verdere berekening', async () => {
      const context: SpeelContext = {
        huidigeSlag: [s8, s9, s10],
        legaleKaarten: [sA],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(sA);
    });

    it('garandeert dat de geretourneerde kaart altijd tot de legale kaarten behoort', async () => {
      const context: SpeelContext = {
        huidigeSlag: [c4],
        legaleKaarten: [c2, c9],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect([c2, c9]).toContainEqual(gekozen);
    });
  });

  describe('Laag 2: Elementaire Bridge-heuristieken', () => {
    it('4e hand: wint de slag zo goedkoop mogelijk', async () => {
      // Slag: ♠8, ♠9, ♠10. Speler heeft ♠J, ♠A, ♠2.
      // Zowel ♠J als ♠A winnen, maar ♠J is goedkoper.
      const context: SpeelContext = {
        huidigeSlag: [s8, s9, s10],
        legaleKaarten: [s2, sJ, sA],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(sJ);
    });

    it('4e hand: duikt met de laagste kaart als winnen niet mogelijk is', async () => {
      // Slag: ♠K, ♠Q, ♠J. Speler heeft ♠2, ♠7, ♠8. Kan niet winnen.
      const context: SpeelContext = {
        huidigeSlag: [sK, sQ, sJ],
        legaleKaarten: [s2, s7, s8],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('4e hand: troeft in met de laagste winnende troef indien renonce', async () => {
      // Slag: ♥K, ♥3, ♥4. Troef is Schoppen.
      // Speler heeft geen harten meer, maar wel ♠2 en ♠7.
      const context: SpeelContext = {
        huidigeSlag: [hK, h3, h4],
        legaleKaarten: [s2, s7],
        troef: Kleur.Schoppen,
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s2);
    });

    it('3e hand ("derde man doet wat hij kan"): speelt hoog om de slag te winnen', async () => {
      // Slag: ♦4, ♦5. Speler heeft ♦2, ♦Q, ♦A. Speelt ♦A om de slag veilig te stellen.
      const context: SpeelContext = {
        huidigeSlag: [d4, d5],
        legaleKaarten: [d2, dQ, dA],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(dA);
    });

    it('2e hand ("tweede man laag"): speelt de laagste kaart bij een gewone voorspeelbeurt', async () => {
      // Slag: ♣4. Speler heeft ♣2, ♣9, ♣Q.
      const context: SpeelContext = {
        huidigeSlag: [c4],
        legaleKaarten: [c2, c9, cQ],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(c2);
    });

    it('1e hand (uitkomst): incasseert een directe winstkaart (Aas)', async () => {
      // Lege slag (voorspelen). Speler heeft ♠A, ♠2, ♠7.
      const context: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [s2, s7, sA],
      };
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(sA);
    });
  });

  describe('Laag 3: Analytische stub & hook (DDS/Monte Carlo)', () => {
    it('gebruikt het besluit van de analytische kiezer indien deze een legale kaart kiest', async () => {
      // Strategie die specifiek ♠7 aanbeveelt
      const ddsStub: AnalytischeKiezer = () => s7;

      const context: SpeelContext = {
        huidigeSlag: [s8, s9, s10],
        legaleKaarten: [s7, sJ, sA],
        analytischeKiezer: ddsStub,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(s7);
    });

    it('valt terug op Laag 2 (heuristiek) wanneer de analytische kiezer undefined retourneert', async () => {
      const ddsStub: AnalytischeKiezer = () => undefined;

      const context: SpeelContext = {
        huidigeSlag: [s8, s9, s10],
        legaleKaarten: [s2, sJ, sA],
        analytischeKiezer: ddsStub,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      // Laag 2 kiest goedkoopste winnaar (♠J)
      expect(gekozen).toEqual(sJ);
    });

    it('negeert een illegale kaartkeuze van de analytische kiezer en valt terug op Laag 2', async () => {
      // Analytische kiezer kiest per ongeluk hK (geen schoppen) terwijl schoppen voorgespeeld is
      const buggyStub: AnalytischeKiezer = () => hK;

      const context: SpeelContext = {
        huidigeSlag: [s8, s9, s10],
        legaleKaarten: [s2, sJ, sA],
        analytischeKiezer: buggyStub,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      // Valideert dat illegale kaart is verworpen en Laag 2 goedkoopste winnaar kiest
      expect(gekozen).toEqual(sJ);
    });
  });

  describe('Integratie met RobotSpeler', () => {
    it('RobotSpeler past de gelaagde pipeline automatisch toe bij kiesSpeelKaart', async () => {
      const robot = new RobotSpeler('r1', 'RoboBridge', 'north');

      // 4e man: slag [♠8, ♠9, ♠10], robot heeft [♠2, ♠J, ♠A]
      const gekozen = await robot.kiesSpeelKaart([s8, s9, s10], [s2, sJ, sA]);
      expect(gekozen).toEqual(sJ);
    });

    it('RobotSpeler ondersteunt een analytische kiezer via opties en past validatie toe', async () => {
      const robot = new RobotSpeler('r1', 'RoboBridge', 'north', {
        analytischeKiezer: () => sA,
      });

      const gekozen = await robot.kiesSpeelKaart([s8, s9, s10], [s2, sJ, sA]);
      expect(gekozen).toEqual(sA);
    });
  });
});
