import { describe, it, expect } from 'vitest';
import {
  maakPaarSleutel,
  maakPaarLabel,
  parseLoopschemaJson,
  converteerStandaardBewegingNaarLoopschema,
} from '../src/utils/importers/loopschemaImporter';
import { genereerMultiplexNbb93Schema } from '../src/engine/multiplex-nbb93-movements';

describe('Sessie 425 — Mitchell-sleutels & isDoorgeeftafel-normalisatie', () => {
  it('1. genereert botsingsvrije paarsleutels voor Mitchell en gedeelde P-sleutels voor Howell/Multiplex/aangepast', () => {
    expect(maakPaarSleutel('mitchell', 1, 'NZ')).toBe('NZ-1');
    expect(maakPaarSleutel('mitchell', 1, 'OW')).toBe('OW-1');
    expect(maakPaarSleutel('mitchell', 1, 'NZ')).not.toBe(
      maakPaarSleutel('mitchell', 1, 'OW')
    );

    expect(maakPaarSleutel('howell', 3, 'NZ')).toBe('P-3');
    expect(maakPaarSleutel('howell', 3, 'OW')).toBe('P-3');
    expect(maakPaarSleutel('howell', 3, 'NZ')).toBe(
      maakPaarSleutel('howell', 3, 'OW')
    );

    expect(maakPaarSleutel('multiplex', 5, 'NZ')).toBe('P-5');
    expect(maakPaarSleutel('aangepast', 2, 'OW')).toBe('P-2');

    expect(() => maakPaarSleutel('mitchell', 0, 'NZ')).toThrow(RangeError);
  });

  it('2. formatteert paarlabels in NL, EN en FR', () => {
    expect(maakPaarLabel('mitchell', 1, 'NZ')).toBe('NZ 1');
    expect(maakPaarLabel('mitchell', 1, 'OW')).toBe('OW 1');
    expect(maakPaarLabel('mitchell', 1, 'NZ', 'en')).toBe('NS 1');
    expect(maakPaarLabel('mitchell', 1, 'OW', 'en')).toBe('EW 1');
    expect(maakPaarLabel('mitchell', 1, 'OW', 'fr')).toBe('EO 1');

    expect(maakPaarLabel('howell', 3, 'NZ')).toBe('Paar 3');
    expect(maakPaarLabel('multiplex', 4, 'OW', 'en')).toBe('Pair 4');
    expect(maakPaarLabel('aangepast', 2, 'NZ', 'fr')).toBe('Paire 2');
  });

  it('3. normaliseert legacy isDoorgeefTafel: true naar canoniek isDoorgeeftafel: true en schrijft alleen isDoorgeeftafel', () => {
    // JSON-import met uitsluitend de verouderde hoofdletter-T variant
    const parsed = parseLoopschemaJson(
      JSON.stringify({
        naam: 'Multiplex legacy test',
        type: 'multiplex',
        aantalParen: 10,
        aantalTafels: 6,
        aantalRonden: 1,
        spellenPerRonde: 4,
        ronden: [
          {
            rondeNummer: 1,
            tafels: [
              { tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1 },
              { tafelNummer: 2, isDoorgeefTafel: true },
            ],
          },
        ],
      })
    );
    expect(parsed.ronden[0].tafels[1].isDoorgeeftafel).toBe(true);
    expect(parsed.ronden[0].tafels[1].nsPaar).toBeNull();
    expect(parsed.ronden[0].tafels[1].ewPaar).toBeNull();

    // Standaardgenerator schrijft uitsluitend isDoorgeeftafel op lege tafels (10 paren -> 6 tafels met doorgeeftafel)
    const rawMultiplex10 = genereerMultiplexNbb93Schema(10);
    const emptyTables = rawMultiplex10.flatMap((r) =>
      r.tafels.filter((t) => t.isDoorgeeftafel)
    );
    expect(emptyTables.length).toBeGreaterThan(0);
    for (const t of emptyTables) {
      expect(t.isDoorgeeftafel).toBe(true);
      expect('isDoorgeefTafel' in t).toBe(false);
    }

    // Conversie naar LoopschemaData behoudt canonieke isDoorgeeftafel
    const converted = converteerStandaardBewegingNaarLoopschema('multiplex-nbb-93', 5, 4);
    const convertedEmpty = converted.ronden.flatMap((r) =>
      r.tafels.filter((t) => t.isDoorgeeftafel)
    );
    expect(convertedEmpty.length).toBe(emptyTables.length);
  });
});
