import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  evalueerSpeelbareKaartenMetDds,
  type HandDdsEvaluatie,
} from '../src/engine/ddsCardEvaluation';
import { Kleur, Rang } from '../src/types/cards';

describe('Sessie 74 — Kaartentafel Analysehub: Dynamische Kaartmarkering & DDS-link', () => {
  // Board 1 uit het Bo Haglund optimum corpus:
  // N: 4.KJ32.842.AQ743
  // E: JT987.Q876.AK5.2
  // S: AK532.T.JT6.T985
  // W: Q6.A954.Q973.KJ6
  const testDeal = parseDealFromPbn(
    'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
  );

  it('1) Berekent DDS kaart-evaluatie voor alle legale kaarten in de hand van de speler aan zet', () => {
    const evaluatie: HandDdsEvaluatie = evalueerSpeelbareKaartenMetDds({
      deal: testDeal,
      troef: Kleur.Klaveren,
      spelerAanZet: 'north',
    });

    expect(evaluatie.speler).toBe('north');
    expect(evaluatie.spelerWindrichting).toBe('Noord');
    expect(evaluatie.troef).toBe(Kleur.Klaveren);
    expect(evaluatie.legaleKaarten.length).toBe(13);
    expect(evaluatie.evaluaties.length).toBe(13);

    // Minimaal één kaart moet optimaal zijn
    const optimaleKaarten = evaluatie.evaluaties.filter((e) => e.isOptimaal);
    expect(optimaleKaarten.length).toBeGreaterThan(0);

    // Elke evaluatie heeft de vereiste min-max structuur
    for (const ev of evaluatie.evaluaties) {
      expect(ev.kaart).toBeDefined();
      expect(typeof ev.minSlagen).toBe('number');
      expect(typeof ev.maxSlagen).toBe('number');
      expect(ev.minSlagen).toBeLessThanOrEqual(ev.maxSlagen);
      expect(ev.slagenverwachting).toContain('slagen');
      expect(typeof ev.isOptimaal).toBe('boolean');
      expect(typeof ev.isUitschot).toBe('boolean');
    }
  });

  it('2) Handhaaft kleur bekennen conform WBF Law 44 (alleen kaarten in lead-kleur zijn legaal)', () => {
    // Slag geopend met Schoppen (leadKleur = Kleur.Schoppen)
    // Noord heeft: ♠4, ♥KJ32, ♦842, ♣AQ743
    const evaluatie: HandDdsEvaluatie = evalueerSpeelbareKaartenMetDds({
      deal: testDeal,
      troef: Kleur.Klaveren,
      spelerAanZet: 'north',
      leadKleur: Kleur.Schoppen,
      huidigeSlag: [
        {
          speler: 'west',
          kaart: { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        },
      ],
    });

    // Omdat Noord ♠4 bezit, is uitsluitend ♠4 een legale kaart
    expect(evaluatie.legaleKaarten.length).toBe(1);
    expect(evaluatie.legaleKaarten[0].kleur).toBe(Kleur.Schoppen);
    expect(evaluatie.legaleKaarten[0].rang).toBe(Rang.Vier);

    const schoppenVierEval = evaluatie.evaluaties.find(
      (e) => e.kaart.kleur === Kleur.Schoppen && e.kaart.rang === Rang.Vier
    );
    expect(schoppenVierEval?.isLegaal).toBe(true);

    // Kaarten in nevenkleuren zijn niet legaal
    const hartenEval = evaluatie.evaluaties.find((e) => e.kaart.kleur === Kleur.Harten);
    expect(hartenEval?.isLegaal).toBe(false);
  });

  it('3) Berekent slagenverschil en markeert uitschot indien een kaart slagen verspilt', () => {
    // Zuid heeft: ♠AK532, ♥10, ♦JT6, ♣T985
    // In Schoppen troef haalt Zuid 6 slagen.
    const evaluatie = evalueerSpeelbareKaartenMetDds({
      deal: testDeal,
      troef: Kleur.Schoppen,
      spelerAanZet: 'south',
    });

    const optimale = evaluatie.evaluaties.filter((e) => e.isOptimaal);
    const uitschot = evaluatie.evaluaties.filter((e) => e.isUitschot);

    expect(optimale.length).toBeGreaterThan(0);
    for (const opt of optimale) {
      expect(opt.slagenVerschil).toBe(0);
      expect(opt.isUitschot).toBe(false);
      expect(opt.badgeTekst).toContain(`${evaluatie.optimaleSlagen}`);
    }

    if (uitschot.length > 0) {
      for (const uit of uitschot) {
        expect(uit.slagenVerschil).toBeLessThan(0);
        expect(uit.isOptimaal).toBe(false);
        expect(uit.tooltip).toContain('slagverlies');
      }
    }
  });

  it('4) Berekent min-max slagenverwachting en formatteert de tooltip met bridge-terminologie', () => {
    const evaluatie = evalueerSpeelbareKaartenMetDds({
      deal: testDeal,
      troef: 'sans_atout',
      spelerAanZet: 'north',
    });

    for (const ev of evaluatie.evaluaties) {
      expect(ev.slagenverwachting).toMatch(/Min-Max: \d+-\d+ slagen|\d+ slagen/);
      expect(typeof ev.tooltip).toBe('string');
      expect(ev.tooltip.length).toBeGreaterThan(5);
    }
  });
});
