import { describe, it, expect } from 'vitest';
import {
  bepaalOptimaalContract,
  bepaalOptimaalContractVanDeal,
} from '../src/engine/ddsOptimalContract';
import { importeerVanPbn } from '../src/engine/pbn';
import { Kleur } from '../src/types/cards';
import type { DoubleDummyResultaat } from '../src/types/double-dummy';

describe('Sessie 73 — DDS Optimaal Contract Berekening (src/engine/ddsOptimalContract.ts)', () => {
  // Mock Double Dummy matrix:
  // Noord-Zuid kan 10 slagen maken in Harten (4♥), 9 in SA (3SA), 8 in Ruiten, 7 in Klaveren, 6 in Schoppen
  // Oost-West kan 7 slagen maken in Schoppen (1♠), minder dan 7 in andere kleuren
  const mockDdsMatrix: DoubleDummyResultaat = {
    slagen: {
      north: {
        [Kleur.Schoppen]: 6,
        [Kleur.Harten]: 10,
        [Kleur.Ruiten]: 8,
        [Kleur.Klaveren]: 7,
        sans_atout: 9,
      },
      south: {
        [Kleur.Schoppen]: 6,
        [Kleur.Harten]: 9,
        [Kleur.Ruiten]: 8,
        [Kleur.Klaveren]: 7,
        sans_atout: 8,
      },
      east: {
        [Kleur.Schoppen]: 7,
        [Kleur.Harten]: 3,
        [Kleur.Ruiten]: 5,
        [Kleur.Klaveren]: 6,
        sans_atout: 4,
      },
      west: {
        [Kleur.Schoppen]: 6,
        [Kleur.Harten]: 3,
        [Kleur.Ruiten]: 5,
        [Kleur.Klaveren]: 6,
        sans_atout: 4,
      },
    },
  };

  it('berekent het hoogst haalbare winnende contract voor Noord-Zuid', () => {
    const res = bepaalOptimaalContract(mockDdsMatrix, 'None');

    expect(res.noordZuid.besteContract).toBeDefined();
    // 4♥ levert 420 punten (manche), terwijl 3SA 400 oplevert
    expect(res.noordZuid.besteContract?.contractTekst).toBe('4♥ door Noord');
    expect(res.noordZuid.besteContract?.slagen).toBe(10);
    expect(res.noordZuid.besteContract?.score).toBe(420);
    expect(res.noordZuid.samenvatting).toContain('4♥ door Noord');
  });

  it('berekent het hoogst haalbare winnende contract voor Oost-West', () => {
    const res = bepaalOptimaalContract(mockDdsMatrix, 'None');

    expect(res.oostWest.besteContract).toBeDefined();
    expect(res.oostWest.besteContract?.contractTekst).toBe('1♠ door Oost');
    expect(res.oostWest.besteContract?.slagen).toBe(7);
    expect(res.oostWest.besteContract?.score).toBe(80);
    expect(res.oostWest.samenvatting).toContain('1♠ door Oost');
  });

  it('geeft correct de contracten per kleur terug voor alle 5 denominaties', () => {
    const res = bepaalOptimaalContract(mockDdsMatrix, 'None');

    const nzHarten = res.noordZuid.contractenPerKleur[Kleur.Harten];
    expect(nzHarten.isMaakbaar).toBe(true);
    expect(nzHarten.niveau).toBe(4);
    expect(nzHarten.leider).toBe('Noord');
    expect(nzHarten.slagen).toBe(10);

    const nzSchoppen = res.noordZuid.contractenPerKleur[Kleur.Schoppen];
    expect(nzSchoppen.isMaakbaar).toBe(false);
    expect(nzSchoppen.niveau).toBe(0);
    expect(nzSchoppen.contractTekst).toBe('-');
  });

  it('verwerkt kwetsbaarheid correct bij de scoreberekening (bijv. 4♥ kwetsbaar = 620)', () => {
    const res = bepaalOptimaalContract(mockDdsMatrix, 'NS');

    expect(res.noordZuid.besteContract?.score).toBe(620);
    expect(res.noordZuid.samenvatting).toContain('+620');
  });

  it('handelt een deal af waarin een partij nergens 7 slagen haalt', () => {
    const zwakkeMatrix: DoubleDummyResultaat = {
      slagen: {
        north: { [Kleur.Schoppen]: 2, [Kleur.Harten]: 2, [Kleur.Ruiten]: 2, [Kleur.Klaveren]: 2, sans_atout: 2 },
        south: { [Kleur.Schoppen]: 2, [Kleur.Harten]: 2, [Kleur.Ruiten]: 2, [Kleur.Klaveren]: 2, sans_atout: 2 },
        east: { [Kleur.Schoppen]: 11, [Kleur.Harten]: 11, [Kleur.Ruiten]: 11, [Kleur.Klaveren]: 11, sans_atout: 11 },
        west: { [Kleur.Schoppen]: 11, [Kleur.Harten]: 11, [Kleur.Ruiten]: 11, [Kleur.Klaveren]: 11, sans_atout: 11 },
      },
    };

    const res = bepaalOptimaalContract(zwakkeMatrix, 'None');
    expect(res.noordZuid.besteContract).toBeNull();
    expect(res.noordZuid.samenvatting).toContain('Geen contract maakbaar');
    expect(res.oostWest.besteContract).toBeDefined();
    expect(res.oostWest.besteContract?.niveau).toBe(5);
  });

  it('kan rechtstreeks vanuit een Deal worden aangeroepen via bepaalOptimaalContractVanDeal', () => {
    const spelState = importeerVanPbn(
      '[Deal "N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6"]'
    );

    const res = bepaalOptimaalContractVanDeal(spelState.deal, 'None');
    expect(res.noordZuid).toBeDefined();
    expect(res.oostWest).toBeDefined();
    expect(res.algemeenOptimum).toBeDefined();
    expect(res.algemeenOptimum.samenvatting.length).toBeGreaterThan(0);
  });
});
