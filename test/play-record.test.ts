import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import {
  parseKaartCode,
  parsePlayTags,
  reconstrueerSlagen,
} from '../src/engine/play-record';
import { parsePBN, parseHand } from '../src/engine/pbn';

import type { Kaart, Kleur, Rang, Speler } from '../src/types/play';

// Helper om PBN handstring om te zetten naar Kaart[]
function pbnHandToKaarten(pbnHand: { s: string; h: string; d: string; c: string }): Kaart[] {
  const result: Kaart[] = [];
  const suits: Array<{ key: 's' | 'h' | 'd' | 'c'; kleur: Kleur }> = [
    { key: 's', kleur: 'schoppen' },
    { key: 'h', kleur: 'harten' },
    { key: 'd', kleur: 'ruiten' },
    { key: 'c', kleur: 'klaveren' },
  ];
  for (const { key, kleur } of suits) {
    for (const r of pbnHand[key]) {
      result.push({ kleur, rang: r as Rang });
    }
  }
  return result;
}

describe('Sessie 12 — Play-record Parser & Speelvolgorde Reconstructie (Law 44)', () => {
  // =========================================================================
  // 1. parseKaartCode
  // =========================================================================
  it('1) parseKaartCode parseert geldige kaartcodes correct', () => {
    expect(parseKaartCode('SK')).toEqual({ kleur: 'schoppen', rang: 'K' });
    expect(parseKaartCode('HA')).toEqual({ kleur: 'harten', rang: 'A' });
    expect(parseKaartCode('DT')).toEqual({ kleur: 'ruiten', rang: 'T' });
    expect(parseKaartCode('D10')).toEqual({ kleur: 'ruiten', rang: 'T' });
    expect(parseKaartCode('C2')).toEqual({ kleur: 'klaveren', rang: '2' });
    expect(parseKaartCode('s7')).toEqual({ kleur: 'schoppen', rang: '7' });
  });

  it('2) parseKaartCode gooit RangeError bij ongeldige kaartcodes', () => {
    expect(() => parseKaartCode('')).toThrow(RangeError);
    expect(() => parseKaartCode('X')).toThrow(RangeError);
    expect(() => parseKaartCode('S15')).toThrow(RangeError);
    expect(() => parseKaartCode('Z9')).toThrow(RangeError);
    expect(() => parseKaartCode('S1')).toThrow(RangeError);
  });

  // =========================================================================
  // 2. parsePlayTags & Kolom-mapping
  // =========================================================================
  it('3) parsePlayTags met [Play "E"] mapt kolommen naar East, South, West, North', () => {
    const playText = `
[Play "E"]
SK ST S4 S2
HK H5 H2 C7
*
`;
    const played = parsePlayTags(playText);

    expect(played.east).toEqual([
      { kleur: 'schoppen', rang: 'K' },
      { kleur: 'harten', rang: 'K' },
    ]);
    expect(played.south).toEqual([
      { kleur: 'schoppen', rang: 'T' },
      { kleur: 'harten', rang: '5' },
    ]);
    expect(played.west).toEqual([
      { kleur: 'schoppen', rang: '4' },
      { kleur: 'harten', rang: '2' },
    ]);
    expect(played.north).toEqual([
      { kleur: 'schoppen', rang: '2' },
      { kleur: 'klaveren', rang: '7' },
    ]);
  });

  it('4) parsePlayTags met [Play "N"] mapt kolommen naar North, East, South, West', () => {
    const playText = `
[Play "N"]
SA SK SQ SJ
`;
    const played = parsePlayTags(playText);

    expect(played.north).toEqual([{ kleur: 'schoppen', rang: 'A' }]);
    expect(played.east).toEqual([{ kleur: 'schoppen', rang: 'K' }]);
    expect(played.south).toEqual([{ kleur: 'schoppen', rang: 'Q' }]);
    expect(played.west).toEqual([{ kleur: 'schoppen', rang: 'J' }]);
  });

  it('5) parsePlayTags met [Play "S"] en [Play "W"] mapt rotaties correct', () => {
    const playS = `[Play "S"]\nC2 C3 C4 C5`;
    const resS = parsePlayTags(playS);
    expect(resS.south).toEqual([{ kleur: 'klaveren', rang: '2' }]);
    expect(resS.west).toEqual([{ kleur: 'klaveren', rang: '3' }]);
    expect(resS.north).toEqual([{ kleur: 'klaveren', rang: '4' }]);
    expect(resS.east).toEqual([{ kleur: 'klaveren', rang: '5' }]);

    const playW = `[Play "W"]\nDA DK DQ DJ`;
    const resW = parsePlayTags(playW);
    expect(resW.west).toEqual([{ kleur: 'ruiten', rang: 'A' }]);
    expect(resW.north).toEqual([{ kleur: 'ruiten', rang: 'K' }]);
    expect(resW.east).toEqual([{ kleur: 'ruiten', rang: 'Q' }]);
    expect(resW.south).toEqual([{ kleur: 'ruiten', rang: 'J' }]);
  });

  it('6) parsePlayTags accepteert aparte tagwaarde en regels-array', () => {
    const lines = ['SK ST S4 S2', 'HK H5 H2 C7'];
    const played = parsePlayTags('E', lines);
    expect(played.east).toHaveLength(2);
    expect(played.north).toHaveLength(2);
  });

  it('7) parsePlayTags negeert commentaren (; en {...}) en stopt bij *', () => {
    const playText = `
[Play "E"]
; Dit is een commentaar
SK ST S4 S2 { inline comment }
HK H5 H2 C7
*
S6 C2 S5 S3
`;
    const played = parsePlayTags(playText);
    // Alles na * moet genegeerd worden
    expect(played.east).toHaveLength(2);
    expect(played.east[1]).toEqual({ kleur: 'harten', rang: 'K' });
  });

  it('8) parsePlayTags gooit Error bij ongeldige tagwaarde', () => {
    expect(() => parsePlayTags('X', ['SK ST S4 S2'])).toThrow(Error);
  });

  // =========================================================================
  // 3. reconstrueerSlagen (WBF Law 44)
  // =========================================================================
  it('9) reconstrueerSlagen enkele slag zonder troef conform Law 44F', () => {
    const handen: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };
    const gespeeld: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };

    const verloop = reconstrueerSlagen('east', handen, gespeeld);

    expect(verloop.slagen).toHaveLength(1);
    const s1 = verloop.slagen[0];
    expect(s1.slagNummer).toBe(1);
    expect(s1.leider).toBe('east');
    expect(s1.winnaar).toBe('east');
    expect(s1.winnendeKaart).toEqual({ kleur: 'schoppen', rang: 'K' });
    expect(s1.reden).toBe('hoogste_voorgespeelde_kleur');
    expect(verloop.volledig).toBe(false);
    expect(verloop.slagenPerPartij).toEqual({ ns: 0, ew: 1 });
  });

  it('10) reconstrueerSlagen slag met troef conform Law 44E (hoogste troef wint)', () => {
    const handen: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'harten', rang: 'K' }],
      south: [{ kleur: 'harten', rang: '5' }],
      west: [{ kleur: 'harten', rang: '2' }],
      north: [{ kleur: 'klaveren', rang: '7' }],
    };
    const gespeeld: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'harten', rang: 'K' }],
      south: [{ kleur: 'harten', rang: '5' }],
      west: [{ kleur: 'harten', rang: '2' }],
      north: [{ kleur: 'klaveren', rang: '7' }],
    };

    // Troef is klaveren
    const verloop = reconstrueerSlagen('east', handen, gespeeld, 'klaveren');

    expect(verloop.slagen).toHaveLength(1);
    const s1 = verloop.slagen[0];
    expect(s1.winnaar).toBe('north');
    expect(s1.winnendeKaart).toEqual({ kleur: 'klaveren', rang: '7' });
    expect(s1.reden).toBe('hoogste_troef');
    expect(verloop.slagenPerPartij).toEqual({ ns: 1, ew: 0 });
  });

  it('11) reconstrueerSlagen: winnaar van vorige slag leidt volgende slag (Law 44G)', () => {
    // 2 slagen:
    // Slag 1: East leidt SK, South ST, West S4, North S2 -> East wint met SK
    // Slag 2: East leidt HK, South H5, West H2, North C7 (troef!) -> North wint met C7
    const handen: Record<Speler, Kaart[]> = {
      east: [
        { kleur: 'schoppen', rang: 'K' },
        { kleur: 'harten', rang: 'K' },
      ],
      south: [
        { kleur: 'schoppen', rang: 'T' },
        { kleur: 'harten', rang: '5' },
      ],
      west: [
        { kleur: 'schoppen', rang: '4' },
        { kleur: 'harten', rang: '2' },
      ],
      north: [
        { kleur: 'schoppen', rang: '2' },
        { kleur: 'klaveren', rang: '7' },
      ],
    };
    const gespeeld: Record<Speler, Kaart[]> = {
      east: [
        { kleur: 'schoppen', rang: 'K' },
        { kleur: 'harten', rang: 'K' },
      ],
      south: [
        { kleur: 'schoppen', rang: 'T' },
        { kleur: 'harten', rang: '5' },
      ],
      west: [
        { kleur: 'schoppen', rang: '4' },
        { kleur: 'harten', rang: '2' },
      ],
      north: [
        { kleur: 'schoppen', rang: '2' },
        { kleur: 'klaveren', rang: '7' },
      ],
    };

    const verloop = reconstrueerSlagen('east', handen, gespeeld, 'klaveren');
    expect(verloop.slagen).toHaveLength(2);
    expect(verloop.slagen[0].leider).toBe('east');
    expect(verloop.slagen[0].winnaar).toBe('east');
    expect(verloop.slagen[1].leider).toBe('east'); // East won slag 1, dus leidt slag 2 (Law 44G)
    expect(verloop.slagen[1].winnaar).toBe('north');
    expect(verloop.slagenPerPartij).toEqual({ ns: 1, ew: 1 });
  });

  it('12) reconstrueerSlagen gooit Error als gespeelde kaart niet in spelerhand zit', () => {
    const handen: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'A' }], // East heeft SA, niet SK
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };
    const gespeeld: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }], // East probeert SK te spelen!
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };

    expect(() => reconstrueerSlagen('east', handen, gespeeld)).toThrow(Error);
  });

  it('13) reconstrueerSlagen gooit Error als spelers ongelijk aantal kaarten hebben gespeeld', () => {
    const handen: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };
    const gespeeld: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [], // North ontbreekt
    };

    expect(() => reconstrueerSlagen('east', handen, gespeeld)).toThrow(Error);
  });

  it('14) reconstrueerSlagen gooit RangeError bij meer dan 13 slagen', () => {
    const kaarten14 = Array.from({ length: 14 }, () => ({ kleur: 'schoppen' as Kleur, rang: '2' as Rang }));
    const handen: Record<Speler, Kaart[]> = {
      east: [...kaarten14],
      south: [...kaarten14],
      west: [...kaarten14],
      north: [...kaarten14],
    };
    const gespeeld = { ...handen };

    expect(() => reconstrueerSlagen('east', handen, gespeeld)).toThrow(RangeError);
  });

  it('15) reconstrueerSlagen markeert volledig=true bij 13 slagen', () => {
    const rangen: Rang[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

    // 13 kaarten per speler
    const nHand: Kaart[] = rangen.map((r) => ({ kleur: 'schoppen', rang: r }));
    const eHand: Kaart[] = rangen.map((r) => ({ kleur: 'harten', rang: r }));
    const sHand: Kaart[] = rangen.map((r) => ({ kleur: 'ruiten', rang: r }));
    const wHand: Kaart[] = rangen.map((r) => ({ kleur: 'klaveren', rang: r }));

    const handen: Record<Speler, Kaart[]> = {
      north: nHand,
      east: eHand,
      south: sHand,
      west: wHand,
    };
    const gespeeld = {
      north: [...nHand],
      east: [...eHand],
      south: [...sHand],
      west: [...wHand],
    };

    const verloop = reconstrueerSlagen('north', handen, gespeeld);
    expect(verloop.slagen).toHaveLength(13);
    expect(verloop.volledig).toBe(true);
    expect(verloop.slagenPerPartij.ns + verloop.slagenPerPartij.ew).toBe(13);
  });

  it('16) reconstrueerSlagen muteert input-handen en gespeelde kaarten niet (purity B10)', () => {
    const handenOrigineel: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };
    const gespeeldOrigineel: Record<Speler, Kaart[]> = {
      east: [{ kleur: 'schoppen', rang: 'K' }],
      south: [{ kleur: 'schoppen', rang: 'T' }],
      west: [{ kleur: 'schoppen', rang: '4' }],
      north: [{ kleur: 'schoppen', rang: '2' }],
    };

    reconstrueerSlagen('east', handenOrigineel, gespeeldOrigineel);

    expect(handenOrigineel.east).toHaveLength(1);
    expect(handenOrigineel.north).toHaveLength(1);
    expect(gespeeldOrigineel.east).toHaveLength(1);
  });

  // =========================================================================
  // 4. Integratietest met optimum_play.pbn toernooidata (Cap Gemini Board 16)
  // =========================================================================
  it('17) Valideert 4 gespeelde slagen uit toernooifixture optimum_play.pbn', () => {
    const fixturePath = path.resolve(__dirname, 'fixtures/optimum_play.pbn');
    const content = fs.readFileSync(fixturePath, 'latin1');

    const deals = parsePBN(content);
    expect(deals).toHaveLength(1);
    const deal = deals[0];

    // Controleer dat play-sectie is geparsed in PbnDeal
    expect(deal.playTag).toBe('E');
    expect(deal.playLines).toBeDefined();
    expect(deal.playLines!.length).toBeGreaterThanOrEqual(4);

    // Handen uit PbnDeal
    const handen: Record<Speler, Kaart[]> = {
      north: pbnHandToKaarten(parseHand(deal.hands.north)),
      east: pbnHandToKaarten(parseHand(deal.hands.east)),
      south: pbnHandToKaarten(parseHand(deal.hands.south)),
      west: pbnHandToKaarten(parseHand(deal.hands.west)),
    };

    // Parse kaarten uit play-sectie
    const gespeeld = parsePlayTags(deal.playTag!, deal.playLines!);
    expect(gespeeld.east).toHaveLength(4);
    expect(gespeeld.south).toHaveLength(4);
    expect(gespeeld.west).toHaveLength(4);
    expect(gespeeld.north).toHaveLength(4);

    // Reconstructie van het verloop met troef 'klaveren' (Contract was 5CX)
    const verloop = reconstrueerSlagen('east', handen, gespeeld, 'klaveren');

    expect(verloop.slagen).toHaveLength(4);
    expect(verloop.volledig).toBe(false); // 4 van de 13 slagen gespeeld

    // Slag 1:
    // East leidt SK, South speelt ST, West speelt S4, North speelt S2
    // Hoogste voorgespeelde kleur: SK wint (Law 44F) -> Winnaar East
    const slag1 = verloop.slagen[0];
    expect(slag1.slagNummer).toBe(1);
    expect(slag1.leider).toBe('east');
    expect(slag1.winnaar).toBe('east');
    expect(slag1.winnendeKaart).toEqual({ kleur: 'schoppen', rang: 'K' });
    expect(slag1.reden).toBe('hoogste_voorgespeelde_kleur');

    // Slag 2:
    // East (winnaar slag 1) leidt HK (Law 44G)
    // South speelt H5, West speelt H2, North speelt C7 (troef!)
    // Hoogste troef wint (Law 44E) -> Winnaar North
    const slag2 = verloop.slagen[1];
    expect(slag2.slagNummer).toBe(2);
    expect(slag2.leider).toBe('east');
    expect(slag2.winnaar).toBe('north');
    expect(slag2.winnendeKaart).toEqual({ kleur: 'klaveren', rang: '7' });
    expect(slag2.reden).toBe('hoogste_troef');

    // Slag 3:
    // North (winnaar slag 2) leidt S3 (Law 44G)
    // East speelt S6, South speelt C2 (troef!), West speelt S5
    // Hoogste troef wint (Law 44E) -> Winnaar South
    const slag3 = verloop.slagen[2];
    expect(slag3.slagNummer).toBe(3);
    expect(slag3.leider).toBe('north');
    expect(slag3.winnaar).toBe('south');
    expect(slag3.winnendeKaart).toEqual({ kleur: 'klaveren', rang: '2' });
    expect(slag3.reden).toBe('hoogste_troef');

    // Slag 4:
    // South (winnaar slag 3) leidt HA (Law 44G)
    // West speelt H6, North speelt D4, East speelt H3
    // Hoogste voorgespeelde kleur: HA wint (Law 44F) -> Winnaar South
    const slag4 = verloop.slagen[3];
    expect(slag4.slagNummer).toBe(4);
    expect(slag4.leider).toBe('south');
    expect(slag4.winnaar).toBe('south');
    expect(slag4.winnendeKaart).toEqual({ kleur: 'harten', rang: 'A' });
    expect(slag4.reden).toBe('hoogste_voorgespeelde_kleur');

    // Slagentelling na 4 slagen: NS won 3 slagen, EW won 1 slag
    expect(verloop.slagenPerPartij).toEqual({ ns: 3, ew: 1 });
  });
});
