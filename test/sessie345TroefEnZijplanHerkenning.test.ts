import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { getCardPlayRuleById } from '../src/engine/play/cardPlayRuleCatalog';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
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

describe('Sessie 345 — Troef- & Zijplanherkenning (Visuele Flitsen Flits 1–3 & 5)', () => {
  describe('A. Flits 1 — Verliezers vertroeven aan de korte troefkant vóór troeftrekken', () => {
    it('1. Doubleton in korte troefhand (♦6-2) met verliezers (♦K-7-4): stelt troeftrekken uit en bereidt introef voor', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Klaveren, Rang.Twee),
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
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Heer),
            c(Kleur.Harten, Rang.Twee),
            c(Kleur.Harten, Rang.Vijf),
            c(Kleur.Harten, Rang.Aas),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('2. Singleton in korte hand (♦6) met 2 verliezers (♦K-V-4, ♦A uit) en 3 troeven in dummy (4 uit): trekt nog niet eerst troef', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Vijf),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Klaveren, Rang.Twee),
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
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Vrouw),
            c(Kleur.Harten, Rang.Twee),
            c(Kleur.Harten, Rang.Vijf),
            c(Kleur.Harten, Rang.Heer),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');
    });

    it('3. Korte troefhand (dummy) aan slag met doubleton ♦8-6 tegenover ♦A-9-4 bij 2 vs 5 troeven: speelt eerst korte ♦ voor introef', async () => {
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Aas),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: noordHand,
        deal: { north: noordHand, south: zuidHand, east: [], west: [] },
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Heer),
            c(Kleur.Harten, Rang.Aas),
            c(Kleur.Harten, Rang.Vijf),
            c(Kleur.Harten, Rang.Twee),
            'north'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');
    });

    it('4. Guard: als leider in de korte nevenkleur alleen maar topwinnaars heeft (♦A-H-V vs ♦6-2), trekt wel gewoon eerst troef', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Heer),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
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
        trickNumber: 4,
        gespeeldeSlagen: [],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 8,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });
  });

  describe('B. Flits 2 — Lange/sterke zijkleur in dummy ontwikkelen met communicatiebehoud', () => {
    it('5. Dummy heeft ♣K-Q-9-6-4 (♣A uit) met alleen 1 troef-entree en 0 buitenentrees: ontwikkelt ♣ vóór troeftrekken', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vier),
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
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Heer),
            c(Kleur.Harten, Rang.Twee),
            c(Kleur.Harten, Rang.Vijf),
            c(Kleur.Harten, Rang.Aas),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Twee));
      expect(trace.matchedRuleId).toBe('DEC_DEVELOP_LONG_SUIT');
    });

    it('6. Dummy aan slag met onvrijgespeelde ♣K-Q-J-9-4 (♣A uit) en enige entree ♦A: speelt eerst ♣K i.p.v. ♦A op te souperen', async () => {
      // Alle troeven zijn reeds getrokken; Noord (dummy) heeft ♦A (enige entree!) + ♣K-Q-J-9-4.
      const noordHand = [
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vier),
      ];
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Twee),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Acht), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Boer), 'south'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Aas), 'south'),
        maakSlag('south', c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Vrouw), 'north'),
        maakSlag('north', c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Negen), 'north'),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: noordHand,
        deal: { north: noordHand, south: zuidHand, east: [], west: [] },
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 7,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Klaveren);
      expect(kaart.rang).toBe(Rang.Heer);
      expect(trace.matchedRuleId).toBe('DEC_DEVELOP_LONG_SUIT');
    });

    it('7. Leider aan slag in troefcontract na troeftrekken: speelt eerst ♣3 naar dummy ♣K-Q-9-5 (♣A uit) i.p.v. enige entree ♦A in dummy aan te breken', async () => {
      // Zuid heeft ♣3 (lengte ♣ = 1+4 = 5) en ♦6-5-2 (lengte ♦ = 3+3 = 6 met ♦A-8-4 in dummy).
      // Zonder Flits-2-bonus zou Block 5 ♦ (lengte 6) boven ♣ (lengte 5) kiezen en dummy's ♦A-entree verbranden!
      const zuidHand = [
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Drie),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Acht), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Boer), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'south'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Aas), 'south'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Boer), 'south'),
        maakSlag('north', c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Negen), 'south'),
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
        trickNumber: 8,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Drie));
      expect(trace.matchedRuleId).toBe('DEC_DEVELOP_LONG_SUIT');
    });
  });

  describe('C. Flits 3 — Cross-ruff met vooraf winners incasseren', () => {
    it('8. Cross-ruff (Zuid ♥-renonce, Noord ♣-renonce, 4-4 troeven): incasseert eerst zijwinnaar ♦A vóór het cross-ruffen', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      // Pas 1 slag gespeeld (Zuid ♥-renonce en Noord ♣-renonce na slag 1):
      const zuidCross = zuidHand;
      const noordCross = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Vier),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidCross,
        hand: zuidCross,
        dummy: noordCross,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Heer),
            c(Kleur.Harten, Rang.Vier),
            c(Kleur.Harten, Rang.Zeven),
            c(Kleur.Schoppen, Rang.Twee),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 11,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 11,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Aas));
      expect(trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('9. Cross-ruff met zijwinnaars ♦A-K aan de overkant (Noord): Zuid speelt eerst ♦4 naar Noord ♦A-K vóór introeven', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Drie),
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
          maakSlag(
            'west',
            c(Kleur.Harten, Rang.Heer),
            c(Kleur.Harten, Rang.Vier),
            c(Kleur.Harten, Rang.Zeven),
            c(Kleur.Schoppen, Rang.Twee),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 11,
          totaleDirecteSlagen: 6,
          totalePotentieleSlagen: 11,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Vier));
      expect(trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');
    });

    it('10. Cross-ruff multi-slag verloop: eerst ♦A-K verzilveren, daarna cross-ruffen zonder vroegtijdig troef te trekken', async () => {
      const noord = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Tien),
      ];
      const zuid = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      // Strip ♣J-10 bij Noord door ♣A-voorspel al in slag 1 te simuleren zodat Noord ♣-renonce is vanaf slag 2
      const handen: Record<Speler, Kaart[]> = {
        north: noord.filter((k) => k.kleur !== Kleur.Klaveren),
        south: zuid.filter((k) => !(k.kleur === Kleur.Klaveren && k.rang === Rang.Aas)),
        east: [
          c(Kleur.Schoppen, Rang.Acht),
          c(Kleur.Schoppen, Rang.Vijf),
          c(Kleur.Harten, Rang.Vrouw),
          c(Kleur.Harten, Rang.Boer),
          c(Kleur.Harten, Rang.Tien),
          c(Kleur.Ruiten, Rang.Vrouw),
          c(Kleur.Ruiten, Rang.Boer),
          c(Kleur.Ruiten, Rang.Negen),
          c(Kleur.Ruiten, Rang.Drie),
          c(Kleur.Klaveren, Rang.Heer),
          c(Kleur.Klaveren, Rang.Vrouw),
        ],
        west: [
          c(Kleur.Schoppen, Rang.Zeven),
          c(Kleur.Schoppen, Rang.Zes),
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Harten, Rang.Acht),
          c(Kleur.Harten, Rang.Zeven),
          c(Kleur.Harten, Rang.Twee),
          c(Kleur.Ruiten, Rang.Tien),
          c(Kleur.Ruiten, Rang.Zeven),
          c(Kleur.Ruiten, Rang.Vijf),
          c(Kleur.Ruiten, Rang.Twee),
          c(Kleur.Klaveren, Rang.Negen),
          c(Kleur.Klaveren, Rang.Zeven),
          c(Kleur.Klaveren, Rang.Zes),
        ].slice(0, 11),
      };

      // Zorg gelijke lengte 10 kaarten per speler
      for (const s of ['north', 'east', 'south', 'west'] as const) {
        while (handen[s].length > 10) handen[s].pop();
      }
      // Zet op Zuid slag 2 na slag 1 ♥A (Noord/Zuid 10 kaarten: Noord = ♠AV103, ♥9653, ♦84; Zuid = ♠HB94, ♦A6, ♣8542 -> wacht ♦H bewaren!)
      handen.north = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Tien),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Negen),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
      ];
      handen.south = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      handen.east = [
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Boer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Tien),
      ];
      handen.west = [
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      // Slag 4 (= trick 4): Zuid kiest eerst ♦A, dan ♦H, en daarna pas ♣2 voor introef in Noord!
      const s4a = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handen.south,
        hand: handen.south,
        dummy: handen.north,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 4,
        gespeeldeSlagen: [],
      });
      expect(s4a.kaart).toEqual(c(Kleur.Ruiten, Rang.Aas));
      expect(s4a.trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');

      const southNaDa = handen.south.filter((k) => !(k.kleur === Kleur.Ruiten && k.rang === Rang.Aas));
      const northNaDa = handen.north.filter((k) => !(k.kleur === Kleur.Ruiten && k.rang === Rang.Drie));
      const s5 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: southNaDa,
        hand: southNaDa,
        dummy: northNaDa,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 5,
        gespeeldeSlagen: [
          maakSlag('south', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Negen), 'south'),
        ],
      });
      expect(s5.kaart).toEqual(c(Kleur.Ruiten, Rang.Heer));
      expect(s5.trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');

      const southNaDk = southNaDa.filter((k) => !(k.kleur === Kleur.Ruiten && k.rang === Rang.Heer));
      const northNaDk = northNaDa.filter((k) => !(k.kleur === Kleur.Ruiten && k.rang === Rang.Vier));
      const s6 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: southNaDk,
        hand: southNaDk,
        dummy: northNaDk,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 6,
        gespeeldeSlagen: [
          maakSlag('south', c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Negen), 'south'),
          maakSlag('south', c(Kleur.Ruiten, Rang.Heer), c(Kleur.Ruiten, Rang.Tien), c(Kleur.Ruiten, Rang.Vier), c(Kleur.Ruiten, Rang.Boer), 'south'),
        ],
      });
      expect(s6.kaart.kleur).toBe(Kleur.Klaveren);
      expect(['DEC_CROSS_RUFF', 'DEC_RUFF_IN_SHORT_HAND']).toContain(s6.trace.matchedRuleId);
    });
  });

  describe('D. Flits 5 — Dummy Reversal (omgekeerde dummy) & Catalogus NL/EN/FR', () => {
    it('11. Dummy reversal vanaf lange hand (Zuid ♠8-6-5-3-2, singleton ♥4 vs Noord ♠A-H-V, ♥A-7-5-2): speelt eerst ♥4 i.p.v. troef te trekken', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zes),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Vijf),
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
        contract: '6♠',
        trickNumber: 2,
        gespeeldeSlagen: [
          maakSlag(
            'west',
            c(Kleur.Klaveren, Rang.Tien),
            c(Kleur.Klaveren, Rang.Vier),
            c(Kleur.Klaveren, Rang.Boer),
            c(Kleur.Klaveren, Rang.Aas),
            'south'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 6,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 12,
          ddsVerwachteSlagen: 12,
          totaleDirecteSlagen: 9,
          totalePotentieleSlagen: 12,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Harten, Rang.Vier));
      expect(trace.matchedRuleId).toBe('DEC_DUMMY_REVERSAL');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('12. Dummy reversal vanuit korte troefhand (Noord aan slag met ♠A-H-V, ♥7-5-2; Zuid renonce in ♥ met ♠8-6-5-3-2): speelt ♥2 voor introef in lange hand', async () => {
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Vijf),
      ];
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: noordHand,
        deal: { north: noordHand, south: zuidHand, east: [], west: [] },
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '6♠',
        trickNumber: 3,
        gespeeldeSlagen: [
          maakSlag(
            'south',
            c(Kleur.Harten, Rang.Vier),
            c(Kleur.Harten, Rang.Vrouw),
            c(Kleur.Harten, Rang.Aas),
            c(Kleur.Harten, Rang.Drie),
            'north'
          ),
        ],
        planVanAanpak: {
          contractNiveau: 6,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 12,
          ddsVerwachteSlagen: 12,
          totaleDirecteSlagen: 9,
          totalePotentieleSlagen: 12,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Harten, Rang.Twee));
      expect(trace.matchedRuleId).toBe('DEC_DUMMY_REVERSAL');
    });

    it('13. Dummy reversal afronding: zodra lange hand zijn troeven heeft ingetroefd (♠8-6 over vs dummy ♠A-H-V), trekt dummy troef met ♠A', async () => {
      const noordHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Aas),
      ];
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Vrouw),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: noordHand,
        deal: { north: noordHand, south: zuidHand, east: [], west: [] },
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '6♠',
        trickNumber: 7,
        gespeeldeSlagen: [],
        planVanAanpak: {
          contractNiveau: 6,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 12,
          ddsVerwachteSlagen: 12,
          totaleDirecteSlagen: 9,
          totalePotentieleSlagen: 12,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Aas));
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('14. Guard: géén dummy reversal als dummy zwakke troeven heeft (♠9-6-4 zonder hoge troefhonneurs)', async () => {
      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Vrouw),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Aas),
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Zes),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Vijf),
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
        planVanAanpak: {
          contractNiveau: 4,
          troef: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
          benodigdeSlagen: 10,
          ddsVerwachteSlagen: 10,
          totaleDirecteSlagen: 8,
          totalePotentieleSlagen: 10,
          kleurPlannen: {} as never,
          primaireKleur: Kleur.Schoppen,
          troefTrekkenNodig: true,
          strategieSamenvatting: '',
          stapVoorStapDoelen: [],
        },
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });

    it('15. Catalogus-integriteit NL / EN / FR (B16) voor DEC_CROSS_RUFF en DEC_DUMMY_REVERSAL', () => {
      for (const id of ['DEC_CROSS_RUFF', 'DEC_DUMMY_REVERSAL'] as const) {
        const nl = getCardPlayRuleById(id, 'nl');
        const en = getCardPlayRuleById(id, 'en');
        const fr = getCardPlayRuleById(id, 'fr');
        expect(nl).toBeDefined();
        expect(en).toBeDefined();
        expect(fr).toBeDefined();
        expect(nl?.name).not.toBe(en?.name);
        expect(en?.name).not.toBe(fr?.name);
      }
    });
  });
});
