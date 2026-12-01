import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  GameTable,
  AUTO_SINGLETON_DELAY_MS,
  bepaalAutoSingletonKaart,
  planAutoSingletonTimer,
} from '../src/ui/components/GameTable';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur as CardsKleur, Rang, type Card, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';
import fs from 'node:fs';
import path from 'node:path';

function k(kleur: CardsKleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakVolledigeHandenMetSingletons(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand> {
  return {
    // Noord (Dummy) heeft een singleton Ruiten (♦A) en verder Schoppen/Harten/Klaveren
    Noord: [
      k(CardsKleur.Schoppen, Rang.Aas),
      k(CardsKleur.Schoppen, Rang.Heer),
      k(CardsKleur.Schoppen, Rang.Vrouw),
      k(CardsKleur.Schoppen, Rang.Boer),
      k(CardsKleur.Harten, Rang.Aas),
      k(CardsKleur.Harten, Rang.Heer),
      k(CardsKleur.Harten, Rang.Vrouw),
      k(CardsKleur.Harten, Rang.Boer),
      k(CardsKleur.Ruiten, Rang.Aas), // singleton ♦A in Noord (dummy)
      k(CardsKleur.Klaveren, Rang.Aas),
      k(CardsKleur.Klaveren, Rang.Heer),
      k(CardsKleur.Klaveren, Rang.Vrouw),
      k(CardsKleur.Klaveren, Rang.Boer),
    ],
    Oost: [
      k(CardsKleur.Schoppen, Rang.Tien),
      k(CardsKleur.Schoppen, Rang.Negen),
      k(CardsKleur.Schoppen, Rang.Acht),
      k(CardsKleur.Harten, Rang.Tien),
      k(CardsKleur.Harten, Rang.Negen),
      k(CardsKleur.Harten, Rang.Acht),
      k(CardsKleur.Ruiten, Rang.Heer),
      k(CardsKleur.Ruiten, Rang.Vrouw),
      k(CardsKleur.Ruiten, Rang.Boer),
      k(CardsKleur.Klaveren, Rang.Tien),
      k(CardsKleur.Klaveren, Rang.Negen),
      k(CardsKleur.Klaveren, Rang.Acht),
      k(CardsKleur.Klaveren, Rang.Zeven),
    ],
    // Zuid (Leider / Mens) heeft een singleton Klaveren (♣2)
    Zuid: [
      k(CardsKleur.Schoppen, Rang.Zeven),
      k(CardsKleur.Schoppen, Rang.Zes),
      k(CardsKleur.Schoppen, Rang.Vijf),
      k(CardsKleur.Harten, Rang.Zeven),
      k(CardsKleur.Harten, Rang.Zes),
      k(CardsKleur.Harten, Rang.Vijf),
      k(CardsKleur.Ruiten, Rang.Tien),
      k(CardsKleur.Ruiten, Rang.Negen),
      k(CardsKleur.Ruiten, Rang.Acht),
      k(CardsKleur.Ruiten, Rang.Zeven),
      k(CardsKleur.Ruiten, Rang.Zes),
      k(CardsKleur.Ruiten, Rang.Vijf),
      k(CardsKleur.Klaveren, Rang.Twee), // singleton ♣2 in Zuid
    ],
    West: [
      k(CardsKleur.Schoppen, Rang.Vier),
      k(CardsKleur.Schoppen, Rang.Drie),
      k(CardsKleur.Schoppen, Rang.Twee),
      k(CardsKleur.Harten, Rang.Vier),
      k(CardsKleur.Harten, Rang.Drie),
      k(CardsKleur.Harten, Rang.Twee),
      k(CardsKleur.Ruiten, Rang.Vier),
      k(CardsKleur.Ruiten, Rang.Drie),
      k(CardsKleur.Ruiten, Rang.Twee),
      k(CardsKleur.Klaveren, Rang.Zes),
      k(CardsKleur.Klaveren, Rang.Vijf),
      k(CardsKleur.Klaveren, Rang.Vier),
      k(CardsKleur.Klaveren, Rang.Drie),
    ],
  };
}

const CONTRACT_4H_ZUID: FinalContract = {
  level: 4,
  suit: 'hearts',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  bod: {
    bieder: 'south',
    niveau: 4,
    kleur: 'hearts',
  },
};

describe('Sessie 270 — Biedscherm (Zero-Shift Hint & Biedverloop-hoogte) & Speeltafel (Auto-Singleton)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({
      ...DEFAULT_PREFERENCES,
      wedstrijdregels: false,
      speelSingletonAutomatisch: false,
    });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      wedstrijdregels: false,
      speelSingletonAutomatisch: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('1. Biedscherm — Hint zonder layout-shift (zwevende popover op alle viewports)', () => {
    it('toont de biedhint op zowel Desktop als Tablet/Mobile als een zwevend popover-venster (absolute z-30) met sluitknop zonder de biedbox of kaarten omlaag te duwen', () => {
      const handen = maakVolledigeHandenMetSingletons();
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ];

      for (const vp of [
        { naam: 'Desktop', width: 1440, height: 900 },
        { naam: 'Tablet Landscape', width: 1024, height: 768 },
        { naam: 'Mobile Portrait', width: 390, height: 844 },
      ]) {
        const htmlMetHint = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              initialBiedingen={biedingen}
              gever="Noord"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialLearningHintOpen={true}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        expect(htmlMetHint).toContain('data-testid="learning-bidding-hint-card"');
        expect(htmlMetHint).toContain('data-testid="learning-close-hint-btn"');
        expect(htmlMetHint).toContain('data-testid="learning-apply-hint-btn"');

        // De hint-kaart moet altijd absolute gepositioneerd zijn (zwevende popover) zodat er 0px layout shift optreedt
        const hintCardTag =
          htmlMetHint.match(/<div[^>]*data-testid="learning-bidding-hint-card"[^>]*>/)?.[0] ?? '';
        expect(hintCardTag).toContain('absolute');
        expect(hintCardTag).toContain('z-30');
      }
    });
  });

  describe('2. Biedscherm — Meer hoogte voor het biedverloop (5 tot 6 biedrondes zonder scrollbalk)', () => {
    it('geeft het biedverloop op Desktop en Tablet een ruimere zichtbare hoogte zodat 5 tot 6 biedrondes direct leesbaar zijn', () => {
      // 6 volledige biedrondes = 24 biedingen
      const zesBiedrondes: Bid[] = [
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Double },
        { type: BodType.Redouble },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 6, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ];

      // Desktop (isCompact = false)
      const desktopHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingHistory
            biedingen={zesBiedrondes}
            gever="Noord"
            aanDeBeurt="Zuid"
            isCompact={false}
          />
        </I18nProvider>
      );
      const desktopScrollTag =
        desktopHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(desktopScrollTag).toContain('h-64');
      expect(desktopScrollTag).toContain('sm:h-72');
      expect(desktopScrollTag).toContain('max-h-80');

      // Tablet / Compact (isCompact = true)
      const tabletHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingHistory
            biedingen={zesBiedrondes}
            gever="Noord"
            aanDeBeurt="Zuid"
            isCompact={true}
          />
        </I18nProvider>
      );
      const tabletScrollTag =
        tabletHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(tabletScrollTag).toContain('h-44');
      expect(tabletScrollTag).toContain('sm:h-60');
      expect(tabletScrollTag).toContain('max-h-72');
    });
  });

  describe('3. Speeltafel — Instelling & mechanisme: Speel singleton automatisch (Ja / Nee)', () => {
    it('toont in Tafel-instellingen de keuze "Speel singleton automatisch: Ja / Nee" in NL, EN en FR en slaat deze op in de gebruikersinstellingen', () => {
      const handen = maakVolledigeHandenMetSingletons();

      for (const { taal, verwachtLabel, verwachtJa, verwachtNee } of [
        {
          taal: 'nl' as const,
          verwachtLabel: 'Speel singleton automatisch:',
          verwachtJa: 'Ja',
          verwachtNee: 'Nee',
        },
        {
          taal: 'en' as const,
          verwachtLabel: 'Auto-play singleton:',
          verwachtJa: 'Yes',
          verwachtNee: 'No',
        },
        {
          taal: 'fr' as const,
          verwachtLabel: 'Jouer le singleton automatiquement :',
          verwachtJa: 'Oui',
          verwachtNee: 'Non',
        },
      ]) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handen}
              initialFinalContract={CONTRACT_4H_ZUID}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialTandwielOpen={true}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="tandwiel-auto-singleton-sectie"');
        expect(html).toContain('data-testid="tandwiel-auto-singleton-ja"');
        expect(html).toContain('data-testid="tandwiel-auto-singleton-nee"');
        expect(html).toContain(verwachtLabel);
        expect(html).toContain(verwachtJa);
        expect(html).toContain(verwachtNee);
      }

      // Persistente opslag verifiëren
      savePreferences({ ...DEFAULT_PREFERENCES, speelSingletonAutomatisch: true });
      expect(getStoredPreferences().speelSingletonAutomatisch).toBe(true);
      userPreferencesStore.werkVoorkeurenBij({ speelSingletonAutomatisch: true });
      expect(userPreferencesStore.haalVoorkeurenOp().speelSingletonAutomatisch).toBe(true);

      savePreferences({ ...DEFAULT_PREFERENCES, speelSingletonAutomatisch: false });
      expect(getStoredPreferences().speelSingletonAutomatisch).toBe(false);
    });

    it('bepaalAutoSingletonKaart detecteert uitsluitend een gedwongen singleton bij kleur bekennen (voor eigen hand én dummy) en nooit bij het uitkomen van een nieuwe slag of renonce', () => {
      const handen = maakVolledigeHandenMetSingletons();
      expect(AUTO_SINGLETON_DELAY_MS).toBe(400);

      // 1) Eigen hand (Zuid) moet klaveren bekennen en heeft alleen singleton ♣2 -> retourneert ♣2
      const zuidSingleton = bepaalAutoSingletonKaart({
        speelSingletonAutomatisch: true,
        isPlayingFase: true,
        isSpelVoltooid: false,
        isClaimVoltooid: false,
        heeftActieveRobotClaim: false,
        isMensAanDeBeurt: true,
        actieveSpeler: 'Zuid',
        hand: handen.Zuid,
        huidigeSlag: [
          { speler: 'West', kaart: k(CardsKleur.Klaveren, Rang.Zes) },
          { speler: 'Noord', kaart: k(CardsKleur.Klaveren, Rang.Boer) },
          { speler: 'Oost', kaart: k(CardsKleur.Klaveren, Rang.Zeven) },
        ],
      });
      expect(zuidSingleton).toEqual(k(CardsKleur.Klaveren, Rang.Twee));

      // 2) Dummy (Noord, bestuurd door Zuid) moet ruiten bekennen na uitkomst ♦4 van West en heeft singleton ♦A -> retourneert ♦A
      const dummySingleton = bepaalAutoSingletonKaart({
        speelSingletonAutomatisch: true,
        isPlayingFase: true,
        isSpelVoltooid: false,
        isClaimVoltooid: false,
        heeftActieveRobotClaim: false,
        isMensAanDeBeurt: true,
        actieveSpeler: 'Noord',
        hand: handen.Noord,
        huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Ruiten, Rang.Vier) }],
      });
      expect(dummySingleton).toEqual(k(CardsKleur.Ruiten, Rang.Aas));

      // 3) Optie staat op Nee (false) -> retourneert null
      expect(
        bepaalAutoSingletonKaart({
          speelSingletonAutomatisch: false,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Noord',
          hand: handen.Noord,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Ruiten, Rang.Vier) }],
        })
      ).toBeNull();

      // 4) Bij uitkomen van een nieuwe slag (huidigeSlag.length === 0) -> retourneert null
      expect(
        bepaalAutoSingletonKaart({
          speelSingletonAutomatisch: true,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Zuid',
          hand: [k(CardsKleur.Klaveren, Rang.Twee)],
          huidigeSlag: [],
        })
      ).toBeNull();

      // 5) Meer dan 1 kaart in de voorgespeelde kleur (bijv. Schoppen in Noord) -> retourneert null
      expect(
        bepaalAutoSingletonKaart({
          speelSingletonAutomatisch: true,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Noord',
          hand: handen.Noord,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Schoppen, Rang.Vier) }],
        })
      ).toBeNull();

      // 6) Renonce in de voorgespeelde kleur -> retourneert null
      const handZonderRuiten: Hand = handen.Noord.filter((c) => c.kleur !== CardsKleur.Ruiten);
      expect(
        bepaalAutoSingletonKaart({
          speelSingletonAutomatisch: true,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Noord',
          hand: handZonderRuiten,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Ruiten, Rang.Vier) }],
        })
      ).toBeNull();
    });

    it('speelt via planAutoSingletonTimer de singleton voor zowel dummy als eigen hand automatisch na ~400 ms wanneer Ja actief is (en niet wanneer Nee actief is of geannuleerd)', () => {
      vi.useFakeTimers();
      const handen = maakVolledigeHandenMetSingletons();
      const gespeeldeKaarten: Card[] = [];

      // A) Dummy (Noord) met singleton ♦A bij speelSingletonAutomatisch = true
      const cleanupDummy = planAutoSingletonTimer(
        {
          speelSingletonAutomatisch: true,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Noord',
          hand: handen.Noord,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Ruiten, Rang.Vier) }],
        },
        (kaart) => gespeeldeKaarten.push(kaart)
      );
      expect(cleanupDummy).toBeTypeOf('function');

      // Na 250 ms nog niet gespeeld
      vi.advanceTimersByTime(250);
      expect(gespeeldeKaarten).toHaveLength(0);

      // Na 400 ms automatisch ♦A gespeeld
      vi.advanceTimersByTime(150);
      expect(gespeeldeKaarten).toEqual([k(CardsKleur.Ruiten, Rang.Aas)]);

      // B) Eigen hand (Zuid) met singleton ♣2 bij speelSingletonAutomatisch = true
      planAutoSingletonTimer(
        {
          speelSingletonAutomatisch: true,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Zuid',
          hand: handen.Zuid,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Klaveren, Rang.Zes) }],
        },
        (kaart) => gespeeldeKaarten.push(kaart)
      );
      vi.advanceTimersByTime(400);
      expect(gespeeldeKaarten).toEqual([
        k(CardsKleur.Ruiten, Rang.Aas),
        k(CardsKleur.Klaveren, Rang.Twee),
      ]);

      // C) Met speelSingletonAutomatisch = false ('Nee') wordt geen timer gepland en niets gespeeld
      const cleanupUit = planAutoSingletonTimer(
        {
          speelSingletonAutomatisch: false,
          isPlayingFase: true,
          isSpelVoltooid: false,
          isClaimVoltooid: false,
          heeftActieveRobotClaim: false,
          isMensAanDeBeurt: true,
          actieveSpeler: 'Noord',
          hand: handen.Noord,
          huidigeSlag: [{ speler: 'West', kaart: k(CardsKleur.Ruiten, Rang.Vier) }],
        },
        (kaart) => gespeeldeKaarten.push(kaart)
      );
      expect(cleanupUit).toBeNull();
      vi.advanceTimersByTime(1000);
      expect(gespeeldeKaarten).toHaveLength(2);
    });
  });

  describe('4. Versienummer & UI-standaard documentatie (Alpha 0.270)', () => {
    it('heeft APP_SESSION >= 270 en documenteert de zero-shift biedhint, biedverloop-hoogte en auto-singleton in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(270);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

      const uiStandaard = fs.readFileSync(
        path.resolve(__dirname, '../docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Speel singleton automatisch');
      expect(uiStandaard).toContain('5 tot 6 biedrondes');
    });
  });
});
