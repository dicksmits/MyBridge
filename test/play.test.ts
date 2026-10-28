import { describe, it, expect } from 'vitest';
import type { Kaart, SlagSpeelbeurt, Speler } from '../src/types/play';
import {
  rangWaarde,
  heeftKleur,
  kanVolgenMetKleur,
  magKaartSpelen,
  determineSlagWinnaar,
  voltooideSlag,
  volgendeSpeler,
} from '../src/engine/play';

// Law 44C: Requirement to Follow Suit — must follow if possible
// Law 44E: Tricks Containing Trumps — highest trump wins
// Law 44F: Tricks Not Containing Trumps — highest card of suit led wins
// Bron: WBF Laws of Duplicate Bridge 2017, Law 44

describe('Slag-resolutie & Spelprocedure (WBF Law 44)', () => {
  const k = (kleur: Kaart['kleur'], rang: Kaart['rang']): Kaart => ({ kleur, rang });

  // 1. Lead suit only, no trumps: A beats K in same suit
  it('1. Lead suit only, no trumps: A wint van K in dezelfde kleur', () => {
    const slag = {
      north: k('ruiten', 'A'),
      east: k('ruiten', 'K'),
      south: k('ruiten', 'Q'),
      west: k('ruiten', 'J'),
    };
    const res = determineSlagWinnaar(slag, 'ruiten');
    expect(res.winnaar).toBe('north');
    expect(res.winnendeKaart).toEqual(k('ruiten', 'A'));
    expect(res.reden).toBe('hoogste_voorgespeelde_kleur');
  });

  // 2. Trump beats lead suit: 2H (trump) beats AK of diamonds
  it('2. Trump beats lead suit: 2 van troef (harten) wint van A en K ruiten', () => {
    const slag = {
      north: k('ruiten', 'A'),
      east: k('ruiten', 'K'),
      south: k('harten', '2'), // troef
      west: k('ruiten', 'Q'),
    };
    const res = determineSlagWinnaar(slag, 'ruiten', 'harten');
    expect(res.winnaar).toBe('south');
    expect(res.winnendeKaart).toEqual(k('harten', '2'));
    expect(res.reden).toBe('hoogste_troef');
  });

  // 3. Higher trump beats lower trump: AH beats KH when hearts are trump
  it('3. Higher trump beats lower trump: AH wint van KH bij harten troef', () => {
    const slag = {
      north: k('klaveren', 'A'), // voorgespeeld
      east: k('harten', 'K'), // troef
      south: k('harten', 'A'), // hogere troef
      west: k('klaveren', '2'),
    };
    const res = determineSlagWinnaar(slag, 'klaveren', 'harten');
    expect(res.winnaar).toBe('south');
    expect(res.winnendeKaart).toEqual(k('harten', 'A'));
    expect(res.reden).toBe('hoogste_troef');
  });

  // 4. All follow suit: everyone plays same suit, highest wins
  it('4. All follow suit: iedereen volgt kleur, hoogste kaart wint', () => {
    const slagBeurten: SlagSpeelbeurt[] = [
      { speler: 'west', kaart: k('schoppen', '8') },
      { speler: 'north', kaart: k('schoppen', 'T') },
      { speler: 'east', kaart: k('schoppen', 'A') },
      { speler: 'south', kaart: k('schoppen', 'K') },
    ];
    const res = voltooideSlag(slagBeurten, 'ruiten');
    expect(res.winnaar).toBe('east');
    expect(res.winnendeKaart).toEqual(k('schoppen', 'A'));
    expect(res.voorgespeeldeKleur).toBe('schoppen');
  });

  // 5. Some void: void player plays different suit, others compete with lead suit
  it('5. Some void: speler zonder voorgespeelde kleur bekent niet-troef, voorgespeelde kleur wint', () => {
    const slag = {
      north: k('klaveren', '9'),
      east: k('schoppen', 'A'), // gerenonceerd (geen troef spel)
      south: k('klaveren', 'T'),
      west: k('klaveren', '2'),
    };
    const res = determineSlagWinnaar(slag, 'klaveren', 'harten');
    expect(res.winnaar).toBe('south');
    expect(res.winnendeKaart).toEqual(k('klaveren', 'T'));
  });

  // 6. All void except one: single player follows suit, others void, he wins
  it('6. All void except one: slechts één speler volgt, anderen renonteren zonder troef, hij wint', () => {
    const slag = {
      north: k('ruiten', '2'), // enige die ruiten speelt
      east: k('schoppen', 'A'),
      south: k('harten', 'K'),
      west: k('klaveren', 'Q'),
    };
    // Geen troef (sans atout)
    const res = determineSlagWinnaar(slag, 'ruiten');
    expect(res.winnaar).toBe('north');
    expect(res.winnendeKaart).toEqual(k('ruiten', '2'));
  });

  // 7. Without trumps: 8 beats K of different suit because same suit as lead
  it('7. Without trumps: een 8 in voorgespeelde kleur wint van een K in een andere kleur', () => {
    const slag = {
      north: k('schoppen', '8'), // voorgespeeld
      east: k('harten', 'K'), // afgooi
      south: k('ruiten', 'A'), // afgooi
      west: k('schoppen', '3'),
    };
    const res = determineSlagWinnaar(slag, 'schoppen');
    expect(res.winnaar).toBe('north');
    expect(res.winnendeKaart).toEqual(k('schoppen', '8'));
  });

  // 8. With trumps: void player plays trump, beats higher card of lead suit
  it('8. With trumps: ingetroefde slag wint van hogere kaart in voorgespeelde kleur', () => {
    const beurten: SlagSpeelbeurt[] = [
      { speler: 'north', kaart: k('klaveren', 'A') },
      { speler: 'east', kaart: k('klaveren', 'K') },
      { speler: 'south', kaart: k('klaveren', 'Q') },
      { speler: 'west', kaart: k('ruiten', '3') }, // troef
    ];
    const res = voltooideSlag(beurten, 'ruiten');
    expect(res.winnaar).toBe('west');
    expect(res.winnendeKaart).toEqual(k('ruiten', '3'));
    expect(res.reden).toBe('hoogste_troef');
  });

  // 9. Edge case: board with all clubs, K beats Q
  it('9. Edge case: slag met uitsluitend klaveren, K wint van Q', () => {
    const slag = {
      north: k('klaveren', 'J'),
      east: k('klaveren', 'Q'),
      south: k('klaveren', 'K'),
      west: k('klaveren', 'T'),
    };
    const res = determineSlagWinnaar(slag, 'klaveren');
    expect(res.winnaar).toBe('south');
    expect(res.winnendeKaart).toEqual(k('klaveren', 'K'));
  });

  // 10. Edge case: board with mixed suits, only one follows
  it('10. Edge case: gemengde kleuren, alleen voorspeler volgt, troef aanwezig', () => {
    const slag = {
      north: k('harten', '4'), // voorgespeeld
      east: k('schoppen', 'A'), // troef!
      south: k('klaveren', 'A'), // bijgooi
      west: k('ruiten', 'A'), // bijgooi
    };
    const res = determineSlagWinnaar(slag, 'harten', 'schoppen');
    expect(res.winnaar).toBe('east');
    expect(res.winnendeKaart).toEqual(k('schoppen', 'A'));
    expect(res.reden).toBe('hoogste_troef');
  });

  // 11. Next leader: winner of previous trick leads next
  it('11. Next leader: winnaar van vorige slag is volgende voorspeler (Law 44G)', () => {
    const beurten: SlagSpeelbeurt[] = [
      { speler: 'north', kaart: k('harten', '2') },
      { speler: 'east', kaart: k('harten', 'K') },
      { speler: 'south', kaart: k('harten', '3') },
      { speler: 'west', kaart: k('harten', '4') },
    ];
    const slag = voltooideSlag(beurten);
    expect(slag.winnaar).toBe('east');
    // De winnaar mag als eerste voorspelen in de volgende slag
    const volgendeVoorspeler: Speler = slag.winnaar;
    expect(volgendeVoorspeler).toBe('east');
    // Test ook rotatiehulp
    expect(volgendeSpeler('north')).toBe('east');
    expect(volgendeSpeler('east')).toBe('south');
    expect(volgendeSpeler('south')).toBe('west');
    expect(volgendeSpeler('west')).toBe('north');
  });

  // 12. Invalid trick: fewer than 4 cards → throws error
  it('12. Invalid trick: minder of meer dan 4 kaarten gooit een foutmelding', () => {
    const onvolledig: SlagSpeelbeurt[] = [
      { speler: 'north', kaart: k('harten', 'A') },
      { speler: 'east', kaart: k('harten', 'K') },
    ];
    expect(() => voltooideSlag(onvolledig)).toThrow();
  });

  // Extra test voor kleur-beken plicht (Law 44C / 44D)
  it('13. Law 44C & 44D: magKaartSpelen dwingt kleur bekennen af', () => {
    const handMetRuiten: Kaart[] = [k('ruiten', 'A'), k('harten', 'K')];
    // Hand heeft ruiten, dus moet ruiten spelen
    expect(magKaartSpelen(handMetRuiten, 'ruiten', k('ruiten', 'A'))).toBe(true);
    expect(magKaartSpelen(handMetRuiten, 'ruiten', k('harten', 'K'))).toBe(false);

    // Hand zonder ruiten (void) mag elke kaart spelen
    const handZonderRuiten: Kaart[] = [k('schoppen', '2'), k('harten', 'K')];
    expect(magKaartSpelen(handZonderRuiten, 'ruiten', k('schoppen', '2'))).toBe(true);
    expect(magKaartSpelen(handZonderRuiten, 'ruiten', k('harten', 'K'))).toBe(true);

    expect(heeftKleur(handMetRuiten, 'ruiten')).toBe(true);
    expect(heeftKleur(handMetRuiten, 'schoppen')).toBe(false);
    expect(kanVolgenMetKleur(handMetRuiten, 'ruiten')).toBe(true);
    expect(rangWaarde('A')).toBe(14);
    expect(rangWaarde('2')).toBe(2);
  });
});
