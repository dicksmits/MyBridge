import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import {
  parseKaartCode,
  parsePlayTags,
  reconstrueerSlagen,
} from '../src/engine/play-record';
import { parsePBN, parseHand } from '../src/engine/pbn';
import { calculateScore } from '../src/engine/scoring';
import { parseCall, extractFinalContract } from '../src/engine/bidding';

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

  it('13) reconstrueerSlagen accepteert ongelijk aantal gespeelde kaarten (claim/partiële slag)', () => {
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
      north: [], // North ontbreekt wegens claim
    };

    const verloop = reconstrueerSlagen('east', handen, gespeeld);
    expect(verloop.volledig).toBe(false);
    expect(verloop.slagen).toHaveLength(1);
    expect(verloop.slagen[0].partieel).toBe(true);
    expect(verloop.slagen[0].kaarten).toHaveLength(3);
    expect(verloop.slagen[0].winnaar).toBe('east');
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

  // =========================================================================
  // 5. Sessie 13: Testverdedeling conform specificatie (20 verplichte tests)
  // =========================================================================
  describe('Sessie 13: 20 Verplichte tests voor Integratie, Dash-notatie & Invarianten', () => {
    const fixturePath = path.resolve(__dirname, 'fixtures/optimum_play.pbn');
    const content = fs.readFileSync(fixturePath, 'latin1');
    const deal16 = parsePBN(content)[0];
    const deal16Handen: Record<Speler, Kaart[]> = {
      north: pbnHandToKaarten(parseHand(deal16.hands.north)),
      east: pbnHandToKaarten(parseHand(deal16.hands.east)),
      south: pbnHandToKaarten(parseHand(deal16.hands.south)),
      west: pbnHandToKaarten(parseHand(deal16.hands.west)),
    };

    // 1. optimum_play.pbn laden en verwerken zonder crash
    it('1) optimum_play.pbn laden en verwerken zonder crash', () => {
      expect(deal16).toBeDefined();
      expect(deal16.playTag).toBe('E');
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop).toBeDefined();
      expect(verloop.slagen.length).toBe(4);
    });

    // 2. optimum_play.pbn: volledig: false met 4 slagen
    it('2) optimum_play.pbn: volledig: false met 4 slagen', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.volledig).toBe(false);
      expect(verloop.geclaimd).toBe(true);
      expect(verloop.slagen).toHaveLength(4);
    });

    // 3. optimum_play.pbn: partiële laatste slag (claim)
    it('3) optimum_play.pbn: partiële laatste slag (claim)', () => {
      // Slag 4 beëindigd door claim met 2 dashes
      const played = parsePlayTags('E', [
        'SK ST S4 S2',
        'HK H5 H2 C7',
        'S6 C2 S5 S3',
        'H3 HA - -',
        '*',
      ]);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.volledig).toBe(false);
      expect(verloop.slagen).toHaveLength(4);
      expect(verloop.slagen[3].partieel).toBe(true);
      expect(verloop.slagen[3].kaarten.length).toBeLessThan(4);
      expect(verloop.slagen[3].kaarten).toHaveLength(2);
    });

    // 4. Dashboard-bord met 13 volledige slagen: volledig: true
    it('4) Dashboard-bord met 13 volledige slagen: volledig: true', () => {
      const pbn13 = `
[Deal "N:AK5.654.QJ87.K32 874.JT87.KT9.J64 Q62.AKQ.A652.875 JT93.932.43.AQT9"]
[Play "W"]
SJ SK S4 S2
H2 H4 H7 HA
H3 H5 H8 HK
H9 H6 HT HQ
D3 D7 D9 DA
D4 DQ DK D2
C9 C2 HJ C5
S3 DJ DT D5
S9 D8 S7 D6
ST SA S8 S6
CT S5 C4 SQ
CA CK C6 C7
CQ C3 CJ C8
*
`;
      const deal = parsePBN(pbn13)[0];
      const handen = {
        north: pbnHandToKaarten(parseHand(deal.hands.north)),
        east: pbnHandToKaarten(parseHand(deal.hands.east)),
        south: pbnHandToKaarten(parseHand(deal.hands.south)),
        west: pbnHandToKaarten(parseHand(deal.hands.west)),
      };
      const played = parsePlayTags(deal.playTag!, deal.playLines!);
      const verloop = reconstrueerSlagen('west', handen, played);
      expect(verloop.volledig).toBe(true);
      expect(verloop.geclaimd).toBe(false);
      expect(verloop.slagen).toHaveLength(13);
    });

    // 5. Dashboard-bord: 13 slagen, score matcht [Score]-tag
    it('5) Dashboard-bord: 13 slagen, score matcht [Score]-tag', () => {
      const pbn13 = `
[Deal "N:AK5.654.QJ87.K32 874.JT87.KT9.J64 Q62.AKQ.A652.875 JT93.932.43.AQT9"]
[Declarer "S"]
[Contract "3NT"]
[Score "NS +400"]
[Auction "N"]
1D Pass 3NT Pass Pass Pass
[Play "W"]
SJ SK S4 S2
H2 H4 H7 HA
H3 H5 H8 HK
H9 H6 HT HQ
D3 D7 D9 DA
D4 DQ DK D2
C9 C2 HJ C5
S3 DJ DT D5
S9 D8 S7 D6
ST SA S8 S6
CT S5 C4 SQ
CA CK C6 C7
CQ C3 CJ C8
*
`;
      const deal = parsePBN(pbn13)[0];
      const handen = {
        north: pbnHandToKaarten(parseHand(deal.hands.north)),
        east: pbnHandToKaarten(parseHand(deal.hands.east)),
        south: pbnHandToKaarten(parseHand(deal.hands.south)),
        west: pbnHandToKaarten(parseHand(deal.hands.west)),
      };
      const played = parsePlayTags(deal.playTag!, deal.playLines!);
      const verloop = reconstrueerSlagen('west', handen, played);
      const parsedCalls = [
        parseCall('1D', 'north'),
        parseCall('Pass', 'east'),
        parseCall('3NT', 'south'),
        parseCall('Pass', 'west'),
        parseCall('Pass', 'north'),
        parseCall('Pass', 'east'),
      ];
      const contract = extractFinalContract(parsedCalls);
      const score = calculateScore(contract, verloop.slagenPerPartij.ns, 'None');
      expect(score.score).toBe(400);
      expect(score.nsScore).toBe(400);
      const scoreTag = deal.tags.find((t) => t.name === 'SCORE');
      expect(scoreTag?.value).toBe(`NS +${score.nsScore}`);
    });

    // 6. Bord met lege [Play] tag — geen crash
    it('6) Bord met lege [Play] tag — geen crash', () => {
      const emptyPlayText = `[Play "E"]\n*`;
      const played = parsePlayTags(emptyPlayText);
      const verloop = reconstrueerSlagen('east', deal16Handen, played);
      expect(verloop.slagen).toHaveLength(0);
      expect(verloop.volledig).toBe(false);
      expect(verloop.geclaimd).toBe(false);
      expect(verloop.slagenPerPartij).toEqual({ ns: 0, ew: 0 });
    });

    // 7. Bord met [Play] met enkel - (dash-notatie) — geen crash
    it('7) Bord met [Play] met enkel - (dash-notatie) — geen crash', () => {
      const dashOnlyPlayText = `[Play "E"]\n- - - -\n- - - -\n*`;
      const played = parsePlayTags(dashOnlyPlayText);
      expect(played.east).toHaveLength(0);
      expect(played.north).toHaveLength(0);
      const verloop = reconstrueerSlagen('east', deal16Handen, played);
      expect(verloop.slagen).toHaveLength(0);
      expect(verloop.volledig).toBe(false);
    });

    // 8. Multiple borden uit corpus — geen crashes
    it('8) Multiple borden uit corpus — geen crashes', () => {
      const resultPath = path.resolve(__dirname, 'fixtures/optimum_result.pbn');
      const resultPbn = fs.readFileSync(resultPath, 'latin1');
      const deals = parsePBN(resultPbn);
      expect(deals.length).toBeGreaterThan(10);
      for (const d of deals.slice(0, 5)) {
        const h = {
          north: pbnHandToKaarten(parseHand(d.hands.north)),
          east: pbnHandToKaarten(parseHand(d.hands.east)),
          south: pbnHandToKaarten(parseHand(d.hands.south)),
          west: pbnHandToKaarten(parseHand(d.hands.west)),
        };
        const v = reconstrueerSlagen('north', h, { north: [], south: [], east: [], west: [] });
        expect(v).toBeDefined();
      }
    });

    // 9. Claim bij verschillende slagnummers (3, 7, 10)
    it('9) Claim bij verschillende slagnummers (3, 7, 10)', () => {
      const pbn13Lines = [
        'SJ SK S4 S2',
        'H2 H4 H7 HA',
        'H3 H5 H8 HK',
        'H9 H6 HT HQ',
        'D3 D7 D9 DA',
        'D4 DQ DK D2',
        'C9 C2 HJ C5',
        'S3 DJ DT D5',
        'S9 D8 S7 D6',
        'ST SA S8 S6',
        'CT S5 C4 SQ',
        'CA CK C6 C7',
        'CQ C3 CJ C8',
      ];
      const pbn13 = `[Deal "N:AK5.654.QJ87.K32 874.JT87.KT9.J64 Q62.AKQ.A652.875 JT93.932.43.AQT9"]`;
      const deal = parsePBN(pbn13)[0];
      const handen = {
        north: pbnHandToKaarten(parseHand(deal.hands.north)),
        east: pbnHandToKaarten(parseHand(deal.hands.east)),
        south: pbnHandToKaarten(parseHand(deal.hands.south)),
        west: pbnHandToKaarten(parseHand(deal.hands.west)),
      };

      for (const trickCount of [3, 7, 10]) {
        const played = parsePlayTags('W', pbn13Lines.slice(0, trickCount));
        const verloop = reconstrueerSlagen('west', handen, played);
        expect(verloop.slagen).toHaveLength(trickCount);
        expect(verloop.volledig).toBe(false);
        expect(verloop.geclaimd).toBe(true);
        expect(verloop.slagenPerPartij.ns + verloop.slagenPerPartij.ew).toBe(trickCount);
      }
    });

    // 10. Troefkleur correct gedetecteerd in [Play]
    it('10) Troefkleur correct gedetecteerd in [Play]', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      // In slag 2 troeft North in met C7 (klaveren is troef conform 5CX contract)
      const verloopMetTroef = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloopMetTroef.slagen[1].winnaar).toBe('north');
      expect(verloopMetTroef.slagen[1].reden).toBe('hoogste_troef');
    });

    // 11. Sans atout partij zonder troef
    it('11) Sans atout partij zonder troef', () => {
      const handenNT: Record<Speler, Kaart[]> = {
        east: [{ kleur: 'schoppen', rang: 'K' }],
        south: [{ kleur: 'schoppen', rang: 'T' }],
        west: [{ kleur: 'schoppen', rang: '4' }],
        north: [{ kleur: 'klaveren', rang: 'A' }], // Noord heeft klaveren A, maar geen troef
      };
      const playedNT: Record<Speler, Kaart[]> = {
        east: [{ kleur: 'schoppen', rang: 'K' }],
        south: [{ kleur: 'schoppen', rang: 'T' }],
        west: [{ kleur: 'schoppen', rang: '4' }],
        north: [{ kleur: 'klaveren', rang: 'A' }],
      };
      const verloopNT = reconstrueerSlagen('east', handenNT, playedNT, undefined);
      // Omdat het Sans Atout is, telt klaveren A niet als troef; voorgespeelde schoppen K wint (Law 44F)
      expect(verloopNT.slagen[0].winnaar).toBe('east');
      expect(verloopNT.slagen[0].reden).toBe('hoogste_voorgespeelde_kleur');
    });

    // 12. Ongelijke kaartaantallen: West 10, Noord 10, Oost 9, Zuid 9
    it('12) Ongelijke kaartaantallen: West 10, Noord 10, Oost 9, Zuid 9', () => {
      const kaarten10W: Kaart[] = [
        { kleur: 'schoppen', rang: '2' },
        { kleur: 'schoppen', rang: '3' },
        { kleur: 'schoppen', rang: '4' },
        { kleur: 'schoppen', rang: '5' },
        { kleur: 'schoppen', rang: '6' },
        { kleur: 'schoppen', rang: '7' },
        { kleur: 'schoppen', rang: '8' },
        { kleur: 'schoppen', rang: '9' },
        { kleur: 'schoppen', rang: 'T' },
        { kleur: 'schoppen', rang: 'J' },
      ];
      const kaarten10N: Kaart[] = [
        { kleur: 'harten', rang: '2' },
        { kleur: 'harten', rang: '3' },
        { kleur: 'harten', rang: '4' },
        { kleur: 'harten', rang: '5' },
        { kleur: 'harten', rang: '6' },
        { kleur: 'harten', rang: '7' },
        { kleur: 'harten', rang: '8' },
        { kleur: 'harten', rang: '9' },
        { kleur: 'harten', rang: 'T' },
        { kleur: 'harten', rang: 'J' },
      ];
      const kaarten9E = kaarten10W.slice(0, 9).map((k) => ({ kleur: 'ruiten' as Kleur, rang: k.rang }));
      const kaarten9S = kaarten10N.slice(0, 9).map((k) => ({ kleur: 'klaveren' as Kleur, rang: k.rang }));

      const handen = {
        west: [...kaarten10W],
        north: [...kaarten10N],
        east: [...kaarten9E],
        south: [...kaarten9S],
      };
      const played = {
        west: [...kaarten10W],
        north: [...kaarten10N],
        east: [...kaarten9E],
        south: [...kaarten9S],
      };

      const verloop = reconstrueerSlagen('west', handen, played);
      expect(verloop.volledig).toBe(false);
      expect(verloop.slagen).toHaveLength(10);
      expect(verloop.slagen[9].partieel).toBe(true);
      expect(verloop.slagen[9].kaarten).toHaveLength(2);
      expect(verloop.slagenPerPartij.ns + verloop.slagenPerPartij.ew).toBe(10);
    });

    // 13. Dashes in begin van slag (ongebruikelijk maar mogelijk)
    it('13) Dashes in begin van slag (ongebruikelijk maar mogelijk)', () => {
      // East en South dash (-), West en North spelen kaart
      const played = parsePlayTags('E', [
        'SK ST S4 S2',
        '- - H2 C7',
        '*',
      ]);
      expect(played.east).toHaveLength(1);
      expect(played.south).toHaveLength(1);
      expect(played.west).toHaveLength(2);
      expect(played.north).toHaveLength(2);

      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.slagen).toHaveLength(2);
      expect(verloop.slagen[1].partieel).toBe(true);
      expect(verloop.slagen[1].kaarten).toHaveLength(2);
    });

    // 14. Dashes in midden van slag (moeilijker)
    it('14) Dashes in midden van slag (moeilijker)', () => {
      // East speelt, South dash, West speelt, North dash
      const played = parsePlayTags('E', [
        'SK ST S4 S2',
        'HK - H2 -',
        '*',
      ]);
      expect(played.east).toHaveLength(2);
      expect(played.south).toHaveLength(1);
      expect(played.west).toHaveLength(2);
      expect(played.north).toHaveLength(1);

      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.slagen).toHaveLength(2);
      expect(verloop.slagen[1].partieel).toBe(true);
      expect(verloop.slagen[1].kaarten).toHaveLength(2);
    });

    // 15. Dashes aan einde van slag (meest frequent)
    it('15) Dashes aan einde van slag (meest frequent)', () => {
      const played = parsePlayTags('E', [
        'SK ST S4 S2',
        'HK H5 - -',
        '*',
      ]);
      expect(played.east).toHaveLength(2);
      expect(played.south).toHaveLength(2);
      expect(played.west).toHaveLength(1);
      expect(played.north).toHaveLength(1);

      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.slagen).toHaveLength(2);
      expect(verloop.slagen[1].partieel).toBe(true);
      expect(verloop.slagen[1].kaarten).toHaveLength(2);
    });

    // 16. slagenPerPartij.ns + ew === slagen.length altijd waar
    it('16) Structuur: slagenPerPartij.ns + ew === slagen.length altijd waar', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(verloop.slagenPerPartij.ns + verloop.slagenPerPartij.ew).toBe(verloop.slagen.length);
    });

    // 17. Geen mutatie van invoer-handen (purity)
    it('17) Invariant: Geen mutatie van invoer-handen (purity B10)', () => {
      const eastCountBefore = deal16Handen.east.length;
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      expect(deal16Handen.east.length).toBe(eastCountBefore);
    });

    // 18. Geen duplicate kaarten in reconstructie
    it('18) Invariant: Geen duplicate kaarten in reconstructie', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      const seen = new Set<string>();
      for (const slag of verloop.slagen) {
        for (const k of slag.kaarten) {
          const key = `${k.speler}-${k.kaart.kleur}-${k.kaart.rang}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    });

    // 19. Elke gespeelde kaart zat in de juiste hand
    it('19) Invariant: Elke gespeelde kaart zat in de juiste hand', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      for (const slag of verloop.slagen) {
        for (const k of slag.kaarten) {
          const inHand = deal16Handen[k.speler].some(
            (h) => h.kleur === k.kaart.kleur && h.rang === k.kaart.rang
          );
          expect(inHand).toBe(true);
        }
      }
    });

    // 20. Winnaar van slag N leidt slag N+1 (Law 44G)
    it('20) Invariant: Winnaar van slag N leidt slag N+1 (Law 44G)', () => {
      const played = parsePlayTags(deal16.playTag!, deal16.playLines!);
      const verloop = reconstrueerSlagen('east', deal16Handen, played, 'klaveren');
      for (let i = 0; i < verloop.slagen.length - 1; i++) {
        expect(verloop.slagen[i + 1].leider).toBe(verloop.slagen[i].winnaar);
      }
    });
  });
});


