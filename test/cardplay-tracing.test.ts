import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  evalueerSpeelKaartPipeline,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import {
  CARD_PLAY_RULE_CATALOG,
  getCardPlayRuleById,
  getCardPlayRuleCatalog,
  getCardPlayRuleCatalogStats,
} from '../src/engine/play/cardPlayRuleCatalog';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import type { PlanVanAanpak } from '../src/engine/ai/planVanAanpak';

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 111 — Fase 3 (Stap 3A): Card Play Tracing, Rule Catalog & Signalering', () => {
  describe('1. CardPlayRuleCatalog integriteit', () => {
    it('bevat uitsluitend unieke regel-IDs in alle vier de hoofdcategorieën', () => {
      const catalog = getCardPlayRuleCatalog();
      expect(catalog.length).toBeGreaterThanOrEqual(25);

      const ids = catalog.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);

      const categorieen = new Set(catalog.map((item) => item.category));
      expect(categorieen.has('OPENING_LEAD')).toBe(true);
      expect(categorieen.has('DEFENSIVE_PLAY')).toBe(true);
      expect(categorieen.has('DECLARER_PLAY')).toBe(true);
      expect(categorieen.has('SOLVER_HEURISTIC')).toBe(true);

      const stats = getCardPlayRuleCatalogStats();
      expect(stats.total).toBe(CARD_PLAY_RULE_CATALOG.length);
      expect(stats.implemented + stats.planned).toBe(stats.total);
      expect(getCardPlayRuleById('LEAD_FOURTH_FROM_LONGEST')?.status).toBe('implemented');
      expect(getCardPlayRuleById('SIG_SCHIEDAMS_SUIT_PREFERENCE')?.status).toBe('implemented');
    });
  });

  describe('2. Uitkomstregels (OPENING_LEAD)', () => {
    it('kiest de hoogste van een aaneengesloten honneurserie (H-V-B) en legt trace vast', async () => {
      const hand: Kaart[] = [
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Vrouw),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: hand,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        gespeeldeSlagen: [],
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Harten, Rang.Heer));
      expect(trace.chosenCard).toBe('♥H');
      expect(trace.matchedRuleId).toBe('LEAD_TOP_OF_SEQUENCE');
      expect(trace.decisionSource).toBe('RULE_BASED');
      expect(trace.context.trickNumber).toBe(1);
      expect(trace.context.playIndexInTrick).toBe(1);
      expect(trace.context.seat).toBe('W');
      expect(trace.context.dutchRole).toBe('uitkomst');
      expect(trace.context.contract).toBe('3SA');
      expect(trace.candidates.length).toBeGreaterThan(0);
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('kiest 4e van boven uit de langste kleur zonder serie tegen een SA-contract', async () => {
      const hand: Kaart[] = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vijf),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: hand,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        gespeeldeSlagen: [],
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      // ♠H (0), ♠9 (1), ♠6 (2), ♠4 (3 = 4e van boven), ♠2 (4)
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Vier));
      expect(trace.chosenCard).toBe('♠4');
      expect(trace.matchedRuleId).toBe('LEAD_FOURTH_FROM_LONGEST');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('kiest singleton-uitkomst tegen een troefcontract wanneer er geen betere serie of A-H is', async () => {
      const hand: Kaart[] = [
        c(Kleur.Ruiten, Rang.Zeven), // Singleton in nevenkleur
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Twee),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: hand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        gespeeldeSlagen: [],
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Zeven));
      expect(trace.matchedRuleId).toBe('LEAD_SINGLETON');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });
  });

  describe('3. Bijspelen & Verdediging (DEFENSIVE_PLAY)', () => {
    it('dekt in 2e hand een voorgespeelde honneur (Vrouw) met de goedkoopste hogere honneur (Heer)', async () => {
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Vrouw)],
        legaleKaarten: [
          c(Kleur.Ruiten, Rang.Twee),
          c(Kleur.Ruiten, Rang.Zes),
          c(Kleur.Ruiten, Rang.Heer),
        ],
        positie: 'west',
        leiderPositie: 'south',
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Heer));
      expect(trace.matchedRuleId).toBe('DEF_COVER_HONOR_WITH_HONOR');
      expect(trace.context.dutchRole).toBe('2e_hand');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('speelt in 3e hand de laagste van aaneengesloten gelijke honneurs (Vrouw uit H-V-3)', async () => {
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Twee)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Drie),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Schoppen, Rang.Heer),
        ],
        positie: 'east',
        leiderPositie: 'south',
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Vrouw));
      expect(trace.matchedRuleId).toBe('DEF_THIRD_HAND_LOWEST_OF_EQUALS');
      expect(trace.context.dutchRole).toBe('3e_hand');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });
  });

  describe('4. Signaleerconventies: Standaard Hoog-Laag vs. Schiedams', () => {
    it('geeft een meetbaar verschil bij aan-signaleren op dezelfde hand (hoog=aan vs. laag=aan)', async () => {
      // Partner (1e hand) komt uit met ♠A, leider (2e hand) legt ♠3.
      // 3e hand heeft ♠V, ♠8, ♠2 -> bezit ♠V en wil dat partner doorgaat in schoppen.
      const baseContext: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Drie)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Schoppen, Rang.Acht),
          c(Kleur.Schoppen, Rang.Vrouw),
        ],
        positie: 'east',
        leiderPositie: 'south',
      };

      const stdResult = await evalueerSpeelKaartMetTrace({
        ...baseContext,
        signalSystem: 'STANDARD_HIGH_LOW',
      });

      const schiedamsResult = await evalueerSpeelKaartMetTrace({
        ...baseContext,
        signalSystem: 'SCHIEDAMS_DISCARD',
      });

      // Standaard Hoog-Laag: ♠8 (hoog = aan)
      expect(stdResult.kaart).toEqual(c(Kleur.Schoppen, Rang.Acht));
      expect(stdResult.trace.matchedRuleId).toBe('SIG_STD_ATTITUDE_ENCOURAGE');
      expect(stdResult.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(stdResult.trace.context.activeSignalSystem).toBe('STANDARD_HIGH_LOW');

      // Schiedams (omgekeerd): ♠2 (laag = aan)
      expect(schiedamsResult.kaart).toEqual(c(Kleur.Schoppen, Rang.Twee));
      expect(schiedamsResult.trace.matchedRuleId).toBe('SIG_SCHIEDAMS_ENCOURAGE_LOW');
      expect(schiedamsResult.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(schiedamsResult.trace.context.activeSignalSystem).toBe('SCHIEDAMS_DISCARD');

      expect(stdResult.kaart).not.toEqual(schiedamsResult.kaart);
      expect(verifyCardPlayTraceCatalogIntegrity(stdResult.trace)).toBe(true);
      expect(verifyCardPlayTraceCatalogIntegrity(schiedamsResult.trace)).toBe(true);
    });

    it('geeft een meetbaar verschil bij renonceren/afwerpen tussen Standaard Hoog-Laag en Schiedams kleurvoorkeur', async () => {
      // Tegenstander (leider Zuid) speelt ♣A, partner (Noord) legt ♣3.
      // Verdediger (West) is renonce in ♣ en heeft ♠H-V-2 (wil ♠!), ♥9-4, ♦6.
      const baseDiscardContext: SpeelContext = {
        huidigeSlag: [c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Drie)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Heer),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Harten, Rang.Negen),
          c(Kleur.Harten, Rang.Vier),
          c(Kleur.Ruiten, Rang.Zes),
        ],
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
      };

      const stdDiscard = await evalueerSpeelKaartMetTrace({
        ...baseDiscardContext,
        signalSystem: 'STANDARD_HIGH_LOW',
      });

      const schiedamsDiscard = await evalueerSpeelKaartMetTrace({
        ...baseDiscardContext,
        signalSystem: 'SCHIEDAMS_DISCARD',
      });

      // Standaard Hoog-Laag: gooit klein vuiltje uit zwakke kleur af (♥4 of ♦6, geen hoge ♥9 verspillen / of af-signaal)
      expect(stdDiscard.trace.matchedRuleId).toBe('SIG_STD_ATTITUDE_DISCOURAGE');
      expect(stdDiscard.trace.signalMeaning).toBe('ATTITUDE_DISCOURAGE');

      // Schiedams (CARDPLAY_TRACING_ARCHITECTURE §4.2): hoge rode kaart (7-10 in ♥/♦) vraagt om ♠ -> ♥9!
      expect(schiedamsDiscard.kaart).toEqual(c(Kleur.Harten, Rang.Negen));
      expect(schiedamsDiscard.trace.matchedRuleId).toBe('SIG_SCHIEDAMS_SUIT_PREFERENCE');
      expect(schiedamsDiscard.trace.signalMeaning).toBe('SUIT_PREFERENCE_SPADES');

      expect(stdDiscard.kaart).not.toEqual(schiedamsDiscard.kaart);
      expect(verifyCardPlayTraceCatalogIntegrity(stdDiscard.trace)).toBe(true);
      expect(verifyCardPlayTraceCatalogIntegrity(schiedamsDiscard.trace)).toBe(true);
    });

    it('gebruikt in Schiedams de neutrale 6 bij renonceren zonder kleurvoorkeur', async () => {
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Klaveren, Rang.Aas)],
        legaleKaarten: [
          c(Kleur.Harten, Rang.Acht),
          c(Kleur.Ruiten, Rang.Zes),
          c(Kleur.Schoppen, Rang.Vier),
        ],
        positie: 'west',
        leiderPositie: 'south',
        signalSystem: 'SCHIEDAMS_DISCARD',
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(c(Kleur.Ruiten, Rang.Zes));
      expect(trace.matchedRuleId).toBe('SIG_SCHIEDAMS_NEUTRAL_6');
      expect(trace.signalMeaning).toBe('NEUTRAL_6');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });
  });

  describe('5. Leider-technieken (DECLARER_PLAY)', () => {
    it('herkent en kiest een snit (finesse) naar dummy A-V tenace', async () => {
      const planZonderTroef = {
        troefTrekkenNodig: false,
      } as PlanVanAanpak;

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Drie),
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Harten, Rang.Vier),
          c(Kleur.Harten, Rang.Twee),
        ],
        dummy: [
          c(Kleur.Schoppen, Rang.Aas),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Schoppen, Rang.Vijf),
          c(Kleur.Klaveren, Rang.Zeven),
        ],
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        planVanAanpak: planZonderTroef,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Schoppen);
      expect(trace.matchedRuleId).toBe('DEC_FINESSE');
      expect(trace.decisionSource).toBe('HEURISTIC');
      expect(trace.context.dutchRole).toBe('leider');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('herkent introeven in de korte hand (dummy renonce met troef)', async () => {
      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [
          c(Kleur.Harten, Rang.Vier),
          c(Kleur.Harten, Rang.Drie),
          c(Kleur.Ruiten, Rang.Heer),
          c(Kleur.Ruiten, Rang.Twee),
        ],
        dummy: [
          c(Kleur.Schoppen, Rang.Vijf),
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Ruiten, Rang.Aas),
          c(Kleur.Klaveren, Rang.Vier),
        ],
        troef: Kleur.Schoppen,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Harten);
      expect(trace.matchedRuleId).toBe('DEC_RUFF_IN_SHORT_HAND');
      expect(trace.decisionSource).toBe('HEURISTIC');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });
  });

  describe('6. Gedwongen zet, DDS-hook & backwards-compatibiliteit', () => {
    it('registreert SYS_FORCED_SINGLE_CARD bij één legale kaart en SOLVER_DDS_OPTIMAL bij analytischeKiezer', async () => {
      const forcedCtx: SpeelContext = {
        huidigeSlag: [c(Kleur.Ruiten, Rang.Boer)],
        legaleKaarten: [c(Kleur.Ruiten, Rang.Aas)],
        positie: 'north',
        leiderPositie: 'north',
      };

      const forced = await evalueerSpeelKaartMetTrace(forcedCtx);
      expect(forced.trace.decisionSource).toBe('FORCED_SINGLE_CARD');
      expect(forced.trace.matchedRuleId).toBe('SYS_FORCED_SINGLE_CARD');
      expect(verifyCardPlayTraceCatalogIntegrity(forced.trace)).toBe(true);

      const ddsCtx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Acht)],
        legaleKaarten: [c(Kleur.Schoppen, Rang.Twee), c(Kleur.Schoppen, Rang.Heer)],
        positie: 'west',
        leiderPositie: 'south',
        analytischeKiezer: () => c(Kleur.Schoppen, Rang.Heer),
      };

      const dds = await evalueerSpeelKaartMetTrace(ddsCtx);
      expect(dds.kaart).toEqual(c(Kleur.Schoppen, Rang.Heer));
      expect(dds.trace.decisionSource).toBe('DDS_SIMULATION');
      expect(dds.trace.matchedRuleId).toBe('SOLVER_DDS_OPTIMAL');
      expect(verifyCardPlayTraceCatalogIntegrity(dds.trace)).toBe(true);
    });

    it('houdt evalueerSpeelKaartPipeline 100% consistent met evalueerSpeelKaartMetTrace', async () => {
      const ctx: SpeelContext = {
        huidigeSlag: [c(Kleur.Schoppen, Rang.Vier), c(Kleur.Schoppen, Rang.Twee)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Drie),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Schoppen, Rang.Heer),
        ],
        positie: 'east',
        leiderPositie: 'south',
      };

      const directCard = await evalueerSpeelKaartPipeline(ctx);
      const { kaart: traceCard } = await evalueerSpeelKaartMetTrace(ctx);
      expect(directCard).toEqual(traceCard);
    });
  });
});
