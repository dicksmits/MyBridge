import { describe, it, expect } from 'vitest';
import { evalueerSpeelKaartPipeline, type SpeelContext } from '../src/engine/ai/playPipeline';
import { Kaart, Kleur, Rang } from '../src/types/cards';

describe('Sessie 67 — Afspel/Tegenspel AI: Voorkomen Onnodig (Onder)troeven & Weggooien Vuiltjes', () => {
  // Troefkleur is Schoppen (♠)
  const troef = Kleur.Schoppen;

  // Troefkaarten (♠)
  const s2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Twee };
  const s4: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vier };
  const s9: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Negen };
  const s10: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Tien };
  const sK: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const sA: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };

  // Hartenkaarten (♥) - voorgespeelde kleur
  const hA: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };
  const hK: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };
  const h8: Kaart = { kleur: Kleur.Harten, rang: Rang.Acht };

  // Nevenkleuren / Vuiltjes (♦ en ♣)
  const d3: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Drie }; // Klein vuiltje in ♦
  const d5: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Vijf };
  const c2: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Twee }; // Laagste vuiltje in ♣
  const c7: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Zeven };

  describe('4e Hand: Nooit onderovertroeven of troef verspillen bij verloren slag', () => {
    it('gooit een vuiltje weg in nevenkleur in plaats van te ondertroeven als tegenstander al met ♠A heeft getroefd', async () => {
      // Slag:
      // 1e hand (Noord, tegenstander): ♥8 (voorgespeeld)
      // 2e hand (Oost, partner): ♥K (hoge kaart)
      // 3e hand (Zuid, tegenstander): troeft met ♠A
      // 4e hand (West, robot): heeft renonce in ♥. Heeft op de hand: troef ♠2, troef ♠9 en een vuiltje ♦3.
      // Omdat ♠A van Zuid onverslaanbaar is, mag West NOOIT onderovertroeven met ♠2, maar moet hij vuiltje ♦3 weggooien.
      const context: SpeelContext = {
        huidigeSlag: [h8, hK, sA],
        legaleKaarten: [s2, s9, d3],
        troef,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(d3);
    });

    it('gooit een vuiltje weg als partner de slag al veilig heeft gewonnen in plaats van troef te verspillen', async () => {
      // Slag:
      // 1e hand (tegenstander): ♥8
      // 2e hand (partner): troeft met ♠K
      // 3e hand (tegenstander): bekent ♥A (of duikt)
      // 4e hand (robot): heeft renonce in ♥. Heeft troef ♠2 en vuiltje ♣2.
      // Partner wint de slag al met ♠K. Robot mag geen troef ♠2 weggooien maar moet vuiltje ♣2 wegduwen.
      const context: SpeelContext = {
        huidigeSlag: [h8, sK, hA],
        legaleKaarten: [s2, c2],
        troef,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(c2);
    });
  });

  describe('3e Hand: Nooit onderovertroeven tegen een hogere troef van de 2e hand', () => {
    it('gooit een vuiltje weg wanneer 2e hand met ♠10 heeft getroefd en robot alleen lagere troeven bezit', async () => {
      // Slag:
      // 1e hand (partner): ♥8
      // 2e hand (tegenstander): troeft met ♠10
      // 3e hand (robot): renonce in ♥. Heeft troef ♠4, ♠2 en nevenkleur vuiltje d5.
      // Robot kan ♠10 niet verslaan. Robot mag NIET onderovertroeven met ♠2, maar moet vuiltje d5 weggooien.
      const context: SpeelContext = {
        huidigeSlag: [h8, s10],
        legaleKaarten: [s2, s4, d5],
        troef,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(d5);
    });

    it('overtroeft wél wanneer de robot wél een hogere troef bezit om de slag naar zich toe te trekken', async () => {
      // Slag:
      // 1e hand (partner): ♥8
      // 2e hand (tegenstander): troeft met ♠10
      // 3e hand (robot): renonce in ♥. Heeft troef ♠K en vuiltje c7.
      // Omdat ♠K wél ♠10 verslaat, moet de robot overtroeven om de slag te winnen!
      const context: SpeelContext = {
        huidigeSlag: [h8, s10],
        legaleKaarten: [sK, c7],
        troef,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(sK);
    });
  });

  describe('2e Hand: Renonce afleggen met een vuiltje in plaats van troef te verbranden', () => {
    it('kiest voor het weggooien van een vuiltje wanneer troeven niet nodig is', async () => {
      // Slag:
      // 1e hand (tegenstander): ♥A
      // 2e hand (robot): renonce in ♥. Heeft troef ♠4 en vuiltje d3.
      // Robot moet het vuiltje d3 weggooien in plaats van automatisch de laagste kaart (wat ♠4 zou kunnen zijn)
      const context: SpeelContext = {
        huidigeSlag: [hA],
        legaleKaarten: [s4, d3],
        troef,
      };

      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(d3);
    });
  });
});
