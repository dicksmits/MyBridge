import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import type { Speler } from '../src/types/bidding';

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function maakSlag(
  uitkomer: Speler,
  k0: Kaart,
  k1: Kaart,
  k2: Kaart,
  k3: Kaart,
  winnaar: Speler = uitkomer
): GespeeldeSlagInfo {
  const volgorde: Record<Speler, [Speler, Speler, Speler, Speler]> = {
    north: ['north', 'east', 'south', 'west'],
    east: ['east', 'south', 'west', 'north'],
    south: ['south', 'west', 'north', 'east'],
    west: ['west', 'north', 'east', 'south'],
  };
  const [p0, p1, p2, p3] = volgorde[uitkomer];
  const kaarten = [
    { speler: p0, kaart: k0 },
    { speler: p1, kaart: k1 },
    { speler: p2, kaart: k2 },
    { speler: p3, kaart: k3 },
  ];
  const winEntry = kaarten.find((x) => x.speler === winnaar) ?? kaarten[0];
  return {
    uitkomer,
    voorgespeeldeKleur: k0.kleur,
    kaarten,
    winnaar,
    winnendeKaart: winEntry.kaart,
  };
}

function maakPlan(
  troef: Kleur,
  leider: Speler,
  niveau = 4
) {
  return {
    contractNiveau: niveau,
    troef,
    isSansAtout: false,
    leider,
    benodigdeSlagen: niveau + 6,
    ddsVerwachteSlagen: niveau + 6,
    totaleDirecteSlagen: 7,
    totalePotentieleSlagen: niveau + 6,
    kleurPlannen: {} as never,
    primaireKleur: troef,
    troefTrekkenNodig: true,
    strategieSamenvatting: '',
    stapVoorStapDoelen: [],
  };
}

describe('Sessie 346 — Aanscherping Visuele Flitsen (Flits 1–3 & 5) & doorlooptijd', () => {
  describe('A. Flits 5 — Strengere grenzen voor DEC_DUMMY_REVERSAL', () => {
    it('1. 7-2 troeffit (lange hand 7 troeven, korte hand 2 troeven): géén dummy reversal maar troef trekken', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Vijf),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [],
        planVanAanpak: maakPlan(Kleur.Schoppen, 'south'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_DUMMY_REVERSAL');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('2. 5-4 troeffit met ♥A-K in korte hand: géén dummy reversal op 9-kaart fit (trekt troef)', async () => {
      const zuidHand = [
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Vier),
      ];
      const noordHand = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Schoppen, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 2,
        gespeeldeSlagen: [],
        planVanAanpak: maakPlan(Kleur.Harten, 'south'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_DUMMY_REVERSAL');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('3. Lange troefhand bezit zelf ♥A-B-6-3-2 tegenover ♥H-V-7 (s324 #36): géén dummy reversal maar troef trekken', async () => {
      const westHand = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vier),
      ];
      const oostHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostHand,
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 2,
        gespeeldeSlagen: [
          maakSlag('north', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Aas), 'west'),
        ],
        planVanAanpak: maakPlan(Kleur.Harten, 'west'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_DUMMY_REVERSAL');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('4. ♠B-8-7-4-2 tegenover ♠A-H-3 met sterke 5-kaart ♦H-V-10-9-4 in dummy (s322 #17): géén dummy reversal om ♦ kapot te troeven', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Drie),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Acht),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [
          maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Aas), 'south'),
        ],
        planVanAanpak: maakPlan(Kleur.Schoppen, 'south'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_DUMMY_REVERSAL');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });
  });

  describe('B. Flits 3 — Strengere grenzen voor DEC_CROSS_RUFF', () => {
    it('5. 5-4 troeffit (9 troeven) met 6-kaart ♣A-10-8-7-6-3 (s325 #14): géén cross-ruff maar troef trekken', async () => {
      const westHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Drie),
      ];
      const oostHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Tien),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostHand,
        positie: 'west',
        leiderPositie: 'east',
        dummyPositie: 'west',
        troef: Kleur.Schoppen,
        contract: '2♠',
        trickNumber: 3,
        gespeeldeSlagen: [
          maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Vier), 'west'),
          maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), 'west'),
        ],
        planVanAanpak: maakPlan(Kleur.Schoppen, 'east', 2),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_CROSS_RUFF');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('6. Zonder wederzijdse renonce (overkant heeft nog ♣6 singleton, s324 #36): géén DEC_CROSS_RUFF', async () => {
      const westHand = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Acht),
      ];
      const oostHand = [
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostHand,
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 7,
        gespeeldeSlagen: [],
        planVanAanpak: maakPlan(Kleur.Harten, 'west'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_CROSS_RUFF');
    });

    it('7. Vrijgespeelde 4-kaart ♦B-9-8-5 (♦A/K/V al weg, s321 #25) met ♥A-H-B-9 + ♥7-5: géén cross-ruff maar troef trekken', async () => {
      const oostHand = [
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
      ];
      const westHand = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: westHand,
        positie: 'east',
        leiderPositie: 'west',
        dummyPositie: 'east',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 8,
        gespeeldeSlagen: [
          maakSlag('north', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Twee), 'east'),
          maakSlag('east', c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Acht), 'east'),
          maakSlag('east', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Aas), 'north'),
          maakSlag('east', c(Kleur.Ruiten, Rang.Vrouw), c(Kleur.Ruiten, Rang.Zes), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), 'east'),
        ],
        planVanAanpak: maakPlan(Kleur.Harten, 'west'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_CROSS_RUFF');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });
  });

  describe('C. Flits 1 & Blok 2/2b — Voorkomen van ontijdige introefvoorbereiding & deblokkade-voorrang', () => {
    it('8. 4-kaart ♣H-B-9-4 tegenover doubleton ♣5-3 bij 2 troeven in dummy en ontbrekend ♥A (s325 #7): géén DEC_RUFF_IN_SHORT_HAND met ♣4', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vier),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 4,
        gespeeldeSlagen: [
          maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Aas), 'east'),
        ],
        planVanAanpak: maakPlan(Kleur.Harten, 'south'),
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_RUFF_IN_SHORT_HAND');
      expect(kaart.kleur).not.toBe(Kleur.Klaveren);
    });

    it('9. Korte troefhand aan slag met singleton honneur ♣B tegenover ♣H-10-6-5 en 5-kaart ♦H-V-B-9-8 (s321 #25): speelt troef i.p.v. ♣B weg te gooien', async () => {
      const oostHand = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Boer),
      ];
      const westHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: westHand,
        positie: 'east',
        leiderPositie: 'west',
        dummyPositie: 'east',
        troef: Kleur.Harten,
        contract: '4♥',
        trickNumber: 3,
        gespeeldeSlagen: [
          maakSlag('north', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Twee), 'east'),
          maakSlag('east', c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Acht), 'east'),
        ],
        planVanAanpak: maakPlan(Kleur.Harten, 'west'),
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_RUFF_IN_SHORT_HAND');
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('10. Alle vijandelijke troeven zijn getrokken: deblokkeer blokkerende ♣B naar dummy ♣V-9-5-3 (s325 #33) vóór introeven in korte hand', async () => {
      const oostHand = [
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Boer),
      ];
      const westHand = [
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Drie),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        maakSlag('east', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Drie), 'east'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Vrouw), 'north'),
        maakSlag('east', c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Vier), 'north'),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: westHand,
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 9,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Boer));
      expect(trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
    });
  });
});
