import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo as GespeeldeSlag,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import {
  getCardPlayRuleById,
} from '../src/engine/play/cardPlayRuleCatalog';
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
): GespeeldeSlag {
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

describe('Sessie 344 — Eliminatie & Ingooi (Rood 05 + Visuele Flitsen Flits 4)', () => {
  describe('A. Eliminatie + Ingooi in SA-eindspellen (vork)', () => {
    it('1. 3SA/6SA: elimineert eerst veilige zijkleuren (♠A-H / ♥A) vóór de ♦A-V snit of ♣-ingooi', async () => {
      // 7 slagen gespeeld -> nog 6 kaarten per hand:
      // ♣: 10 gespeeld + ♣6 (Z) + ♣5 (N) = 12 (exact 1 ♣, ♣V, over bij tegenpartij -> schone exit-kaart!)
      // ♠: 8 gespeeld + ♠A-H (Z) + ♠5-4 (N) = 12 (exact 1 ♠ over -> ♠A-H stript ♠ volledig!)
      // ♥: 10 gespeeld + ♥A (Z) + ♥5 (N) = 12 (exact 1 ♥ over -> ♥A stript ♥ volledig!)
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Boer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), 'north'),
        maakSlag('north', c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zes), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), 'south'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zes),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '6SA',
        trickNumber: 8,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).not.toBe(Kleur.Ruiten);
      expect(kaart.kleur).not.toBe(Kleur.Klaveren);
      expect([Kleur.Schoppen, Kleur.Harten]).toContain(kaart.kleur);
      expect(kaart.rang).toBe(Rang.Aas);
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('2. 6SA timing & volgorde: incasseert eerst eigen ♠A voordat ♥4 → ♥A naar dummy-exitkaart ♣5 oversteekt', async () => {
      // 8 slagen gespeeld -> nog 5 kaarten per hand.
      // ♠: 11 gespeeld + ♠A (Z) + ♠5 (N) = 13 (0 bij tegenpartij, of 10 gespeeld + 2 NZ = 12 -> 1 bij tegenpartij)
      // ♥: 10 gespeeld + ♥4 (Z) + ♥A (N) = 12 -> 1 bij tegenpartij
      // ♣: 11 gespeeld + ♣5 (N) = 12 -> exact 1 (♣V) bij tegenpartij, en ALLEEN Noord heeft de exit-kaart ♣5!
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Harten, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), c(Kleur.Ruiten, Rang.Twee), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Aas),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Drie),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '6SA',
        trickNumber: 9,
        gespeeldeSlagen,
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      // Zuid MOET eerst ♠A incasseren zodat ♥4 -> ♥A als laatste entree naar Noord's ♣5 intact blijft!
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Aas));
    });

    it('3. 3SA/6SA uitvoering ingooi: speelt exit-kaart ♣6 in plaats van ♦A cashen of ♦-snit nemen wanneer nevenkleuren gestript zijn', async () => {
      // 10 slagen gespeeld -> nog 3 kaarten per hand.
      // Alle 13 ♠ en 13 ♥ zijn weg (0 bij tegenpartij).
      // ♣: 10 gespeeld + ♣6 (Z) + ♣5 (N) = 12 -> exact 1 ♣ (♣V) bij tegenpartij.
      // ♦: 3 gespeeld (2,3,7) -> ♦H zit bij West of Oost.
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Boer), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Acht), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zes),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 11,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Zes));
      expect(trace.matchedRuleId).toBe('DEC_ELIMINATION_ENDPLAY');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('4. SA-guard: gooit NIET blind in met ♣6 als tegenpartij nog ongestopte ♥-kaarten heeft', async () => {
      // Zelfde 3-kaarts positie maar ♥ is NICHT geëlimineerd (tegenpartij heeft nog 4 ♥ over!)
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Acht), c(Kleur.Ruiten, Rang.Negen), c(Kleur.Ruiten, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Ruiten, Rang.Boer), c(Kleur.Ruiten, Rang.Vijf), c(Kleur.Ruiten, Rang.Twee), c(Kleur.Ruiten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Ruiten, Rang.Zeven), c(Kleur.Ruiten, Rang.Acht), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zes),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 11,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_ELIMINATION_ENDPLAY');
      expect(kaart.kleur).not.toBe(Kleur.Klaveren);
    });
  });

  describe('B. Eliminatie + Ingooi in troefcontracten (vork & dubbele renonce)', () => {
    it('5. 4♠: elimineert eerst ♥A-H-2 vóór ♦A-V snit wanneer alle vijandelijke troeven getrokken zijn en ♣7 exit-kaart is', async () => {
      // 3 troefronden gespeeld (alle 5 vijandelijke troeven getrokken, 8 ♠ weg + 3 Z + 2 N = 13).
      // ♣A en ♣H al weg (1 ronde + 1 ronde -> ♣V/♣B nog uit).
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Acht), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Boer), 'south'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Zeven),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Vier),
      ];
      // Totaal ♠: 10 gespeeld + 2 Z + 1 N = 13 -> resterendeVijandelijkeTroeven === 0!
      // (Laat Noord 2 troeven hebben zodat Noord ♥2 kan introeven met behoud van troef!)
      const zuidHand2 = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Zeven),
      ];
      const noordHand2 = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vier),
      ];
      void zuidHand;
      void noordHand;

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand2,
        dummy: noordHand2,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 6,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Harten, Rang.Aas));
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('6. 4♠ ingooi naar beschermde ♦H-5 of dubbele renonce: speelt exit-kaart ♣7 zodra ♥ dubbelrenonce is', async () => {
      // Alle ♠-troeven bij tegenpartij getrokken (10 gespeeld + ♠B bij Z + ♠9-8 bij N = 13).
      // ♥ volledig geëlimineerd bij beide handen (dubbelrenonce!).
      // ♣A en ♣H gespeeld, ♣V nog uit -> ♣7 vs ♣4 is de schone exit-kaart.
      // ♦H-5 vs ♦6-4 (beschermde Heer zonder Aas/Vrouw).
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Harten, Rang.Tien), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Acht), 'north'),
        maakSlag('north', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Boer), 'south'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Vier),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 9,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Zeven));
      expect(trace.matchedRuleId).toBe('DEC_ELIMINATION_ENDPLAY');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('7. 4♠ troef-ingooi op enkele meestertroef (T2): gooit tegenpartij in met lage troef zodra ♥ en ♣ gestript zijn', async () => {
      // ♠: 8 gespeeld (H,V,B,10,6,5,4,3) + ♠9-7 (Z) + ♠8-2 (N) = 12 -> exact 1 meestertroef (♠A) bij tegenpartij!
      // ♥ en ♣ zijn beide dubbelrenonce; ♦A-V-4 vs ♦6-5-3 (kwetsbare vork).
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Vijf), 'south'),
        maakSlag('south', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Schoppen, Rang.Boer), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Klaveren, Rang.Boer), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), c(Kleur.Harten, Rang.Boer), 'south'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Vier),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 9,
        gespeeldeSlagen,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Zeven));
      expect(trace.matchedRuleId).toBe('DEC_ELIMINATION_ENDPLAY');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('8. Dubbelrenonce in 2e hand: dummy (kort in ♦) troeft in zodat leider (lang in ♦A-4) echte verliezer ♦4 kan afwerpen', async () => {
      // West is ingegooid en speelt ♣H in een dubbelrenonce (noch Noord noch Zuid heeft ♣).
      // Noord (dummy, 2e hand) heeft ♠8, ♦6; Zuid (leider, 4e hand) heeft ♠9, ♦A-4.
      const noordHand = [c(Kleur.Schoppen, Rang.Acht), c(Kleur.Ruiten, Rang.Zes)];
      const zuidHand = [c(Kleur.Schoppen, Rang.Negen), c(Kleur.Ruiten, Rang.Aas), c(Kleur.Ruiten, Rang.Vier)];
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Klaveren, Rang.Heer)],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: noordHand,
        deal: {
          north: noordHand,
          south: zuidHand,
          east: [],
          west: [],
        },
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 12,
        gespeeldeSlagen: [],
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Acht));
      expect(trace.matchedRuleId).toBe('DEF_RUFF_OR_OVERRUFF');
    });

    it('9. Troef-guard: voert géén vroegtijdige ingooi uit zolang tegenpartij nog >= 2 troeven bezit', async () => {
      // Slechts 1 troefronde gespeeld -> tegenpartij heeft nog 3 troeven (♠A, ♠V, ♠10)!
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('south', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'south'),
        maakSlag('south', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Vijf), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Zeven), 'south'),
      ];

      const zuidHand = [
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Acht),
      ];
      const noordHand = [
        c(Kleur.Schoppen, Rang.Zeven),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Negen),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 6,
        gespeeldeSlagen,
      };

      const { trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(trace.matchedRuleId).not.toBe('DEC_ELIMINATION_ENDPLAY');
    });
  });

  describe('C. Exit-kaart & entree bewaren bij afwerpen (kiesBesteLeiderAfworp)', () => {
    it('10. SA-afworp: bewaart de enige exit-kaart ♣2 en werpt reservekaart ♦4 uit ♦A-V-4 af', async () => {
      // Dummy (Noord) incasseert laatste ♠A; Zuid (3e hand, renonce in ♠) moet afwerpen uit ♦A-V-4 + ♣2.
      // ♣: 10 gespeeld + ♣2 (Z) + ♣5 (N) = 12 -> exact 1 ♣ (♣V) over bij tegenpartij!
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Boer), c(Kleur.Harten, Rang.Tien), c(Kleur.Schoppen, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Ruiten, Rang.Twee), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 10,
        gespeeldeSlagen,
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Vier));
    });

    it('11. SA-afworp bij beschermde Heer (♦H-9-4 + ♣2): werpt ♦4 af en bewaart exit-kaart ♣2', async () => {
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Aas), c(Kleur.Harten, Rang.Vier), c(Kleur.Harten, Rang.Vijf), c(Kleur.Harten, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Acht), c(Kleur.Harten, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Boer), c(Kleur.Harten, Rang.Tien), c(Kleur.Schoppen, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Vijf), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), c(Kleur.Schoppen, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), c(Kleur.Ruiten, Rang.Twee), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 10,
        gespeeldeSlagen,
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Vier));
    });

    it('12. Guard op 2-kaarts vork (♦A-V + ♣2 zonder reservekaart): werpt ♣2 af en breekt ♦A-V nooit open', async () => {
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), c(Kleur.Klaveren, Rang.Zes), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Ruiten, Rang.Drie)],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 11,
        gespeeldeSlagen,
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Klaveren, Rang.Twee));
    });

    it('13. Entree-kaart bewaren naar exit-hand: bewaart brugkaart ♥4 naar dummy ♥A + ♣5 en werpt losse ♦3 af', async () => {
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zes), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Negen), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Harten, Rang.Twee), 'west'),
      ];

      const zuidHand = [
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Twee),
      ];
      const noordHand = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee)],
        legaleKaarten: zuidHand,
        dummy: noordHand,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 9,
        gespeeldeSlagen,
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(kaart).not.toEqual(c(Kleur.Harten, Rang.Vier));
    });
  });

  describe('D. Volledige SA-eindspelsimulatie & NL/EN/FR regelcatalogus (B16)', () => {
    it('14. 4-slagen SA-eindspel: stript eerst ♥A en gooit West met ♣6 in om 3 van de 4 slagen te winnen (♦H achter ♦A-V) + catalogus NL/EN/FR', async () => {
      // 9 slagen gespeeld -> nog 4 slagen over.
      // West zit met ♥B, ♣V, ♦H-8 (♦H zit dus FOUT voor een directe snit vanuit Noord naar Zuid,
      // of als Zuid zelf ♦A slaat verliest Zuid ♦H én ♣V = slechts 2 slagen!).
      // Met strippen (♥A) + ingooi (♣6 -> West wint ♣V en MOET ♦ in ♦A-V spelen!) wint Zuid 3 van de 4 slagen!
      const gespeeldeSlagen: GespeeldeSlag[] = [
        maakSlag('west', c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Drie), c(Kleur.Schoppen, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Heer), c(Kleur.Schoppen, Rang.Vijf), c(Kleur.Schoppen, Rang.Zes), c(Kleur.Schoppen, Rang.Zeven), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Vrouw), c(Kleur.Schoppen, Rang.Acht), c(Kleur.Schoppen, Rang.Negen), c(Kleur.Schoppen, Rang.Tien), 'west'),
        maakSlag('west', c(Kleur.Schoppen, Rang.Boer), c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Drie), c(Kleur.Harten, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Heer), c(Kleur.Harten, Rang.Zes), c(Kleur.Harten, Rang.Zeven), c(Kleur.Harten, Rang.Acht), 'west'),
        maakSlag('west', c(Kleur.Harten, Rang.Vrouw), c(Kleur.Harten, Rang.Negen), c(Kleur.Harten, Rang.Tien), c(Kleur.Ruiten, Rang.Twee), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Twee), c(Kleur.Klaveren, Rang.Drie), c(Kleur.Klaveren, Rang.Vier), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Heer), c(Kleur.Klaveren, Rang.Zeven), c(Kleur.Klaveren, Rang.Acht), c(Kleur.Klaveren, Rang.Negen), 'west'),
        maakSlag('west', c(Kleur.Klaveren, Rang.Boer), c(Kleur.Klaveren, Rang.Tien), c(Kleur.Ruiten, Rang.Drie), c(Kleur.Ruiten, Rang.Vijf), 'west'),
      ];

      const handen: Record<Speler, Kaart[]> = {
        south: [
          c(Kleur.Harten, Rang.Aas),
          c(Kleur.Ruiten, Rang.Aas),
          c(Kleur.Ruiten, Rang.Vrouw),
          c(Kleur.Klaveren, Rang.Zes),
        ],
        west: [
          c(Kleur.Harten, Rang.Boer),
          c(Kleur.Klaveren, Rang.Vrouw),
          c(Kleur.Ruiten, Rang.Heer),
          c(Kleur.Ruiten, Rang.Acht),
        ],
        north: [
          c(Kleur.Harten, Rang.Vijf),
          c(Kleur.Ruiten, Rang.Zes),
          c(Kleur.Ruiten, Rang.Vier),
          c(Kleur.Klaveren, Rang.Vijf),
        ],
        east: [
          c(Kleur.Ruiten, Rang.Boer),
          c(Kleur.Ruiten, Rang.Tien),
          c(Kleur.Ruiten, Rang.Negen),
          c(Kleur.Ruiten, Rang.Zeven),
        ],
      };

      const kloksgewijs: Record<Speler, Speler> = {
        north: 'east',
        east: 'south',
        south: 'west',
        west: 'north',
      };
      const rangWaardeLocal = (r: Rang): number => {
        const map: Record<Rang, number> = {
          [Rang.Twee]: 2, [Rang.Drie]: 3, [Rang.Vier]: 4, [Rang.Vijf]: 5,
          [Rang.Zes]: 6, [Rang.Zeven]: 7, [Rang.Acht]: 8, [Rang.Negen]: 9,
          [Rang.Tien]: 10, [Rang.Boer]: 11, [Rang.Vrouw]: 12, [Rang.Heer]: 13, [Rang.Aas]: 14,
        };
        return map[r];
      };

      const slagen = [...gespeeldeSlagen];
      let aanZet: Speler = 'south';
      let nzSlagen = 0;

      for (let t = 0; t < 4; t++) {
        const slagKaarten: { speler: Speler; kaart: Kaart }[] = [];
        let speler = aanZet;
        for (let p = 0; p < 4; p++) {
          const hand = handen[speler];
          const voorgespeeld = slagKaarten[0]?.kaart.kleur;
          const inKleur = voorgespeeld ? hand.filter((k) => k.kleur === voorgespeeld) : [];
          const legale = inKleur.length > 0 ? inKleur : hand;

          const res = await evalueerSpeelKaartMetTrace({
            huidigeSlag: slagKaarten.map((x) => x.kaart),
            legaleKaarten: legale,
            hand,
            dummy: handen.north,
            deal: {
              north: [...handen.north],
              east: [...handen.east],
              south: [...handen.south],
              west: [...handen.west],
            },
            positie: speler,
            leiderPositie: 'south',
            dummyPositie: 'north',
            contract: '3SA',
            trickNumber: 10 + t,
            gespeeldeSlagen: slagen,
          });
          slagKaarten.push({ speler, kaart: res.kaart });
          handen[speler] = hand.filter(
            (k) => !(k.kleur === res.kaart.kleur && k.rang === res.kaart.rang)
          );
          speler = kloksgewijs[speler];
        }
        const ledSuit = slagKaarten[0].kaart.kleur;
        let win = slagKaarten[0];
        for (let i = 1; i < 4; i++) {
          if (
            slagKaarten[i].kaart.kleur === ledSuit &&
            rangWaardeLocal(slagKaarten[i].kaart.rang) > rangWaardeLocal(win.kaart.rang)
          ) {
            win = slagKaarten[i];
          }
        }
        slagen.push({
          uitkomer: aanZet,
          voorgespeeldeKleur: ledSuit,
          kaarten: slagKaarten,
          winnaar: win.speler,
          winnendeKaart: win.kaart,
        });
        aanZet = win.speler;
        if (win.speler === 'north' || win.speler === 'south') {
          nzSlagen += 1;
        }
      }

      // Met strippen (♥A) + ingooi (♣6) moet NZ exact 3 van de 4 eindspelslagen maken!
      expect(nzSlagen).toBe(3);

      // Controleer NL / EN / FR catalogusregel voor DEC_ELIMINATION_ENDPLAY (B16)
      const ruleNl = getCardPlayRuleById('DEC_ELIMINATION_ENDPLAY', 'nl');
      const ruleEn = getCardPlayRuleById('DEC_ELIMINATION_ENDPLAY', 'en');
      const ruleFr = getCardPlayRuleById('DEC_ELIMINATION_ENDPLAY', 'fr');
      expect(ruleNl?.name).toContain('Eliminatie');
      expect(ruleEn?.name.toLowerCase()).toContain('elimination');
      expect(ruleFr?.name.toLowerCase()).toContain('limination');
    });
  });
});
