import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HandView } from '../src/ui/HandView';
import { BoardTable } from '../src/ui/BoardTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen as nl } from '../src/i18n/locales/nl';
import { enVertalingen as en } from '../src/i18n/locales/en';
import { frVertalingen as fr } from '../src/i18n/locales/fr';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { clearGameHistory, addCompletedGame, setActiveGameId } from '../src/store/gameHistoryStore';
import { resetAnalyse, setReplayCursor } from '../src/store/analyseStore';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

/**
 * Maakt een realistisch 13-kaarts handspel met een 7-kaart in West,
 * een 6-kaart in Oost, een 5-kaart in Noord en gebalanceerd Zuid.
 */
function maakLangeKleurenDeal(): Deal {
  return {
    north: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Vijf),
    ],
    west: [
      // 7 harten, 3 schoppen, 2 ruiten, 1 klaveren = 13 kaarten (Onregelmatig)
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Aas),
    ],
    east: [
      // 6 klaveren, 4 ruiten, 2 schoppen, 1 harten = 13 kaarten (Onregelmatig)
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Twee),
    ],
    south: [
      // 3-2-4-4 = 13 kaarten (Evenwichtig)
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Drie),
    ],
  };
}

function maakTestSpel(): CompletedGame {
  const deal = maakLangeKleurenDeal();
  return {
    id: 'sessie255-game-1',
    timestamp: new Date('2026-11-28T12:00:00Z').getTime(),
    boardNumber: 7,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'spades' },
      level: 4,
      suit: 'spades',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♠ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 620,
    vulnerability: 'All',
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Harten,
        troefKleur: Kleur.Schoppen,
        uitkomst: 'West',
        winnaar: 'West',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Harten, Rang.Aas) },
          { speler: 'Noord', kaart: k(Kleur.Harten, Rang.Vier) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Vijf) },
          { speler: 'Zuid', kaart: k(Kleur.Harten, Rang.Twee) },
        ],
      },
    ],
    gever: 'Noord',
  };
}

describe('Sessie 255 (Alpha 0.255) — Proportionele Kaartschaal, Dynamische Overlap Lange Kleuren & Tafelverhouding', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    clearGameHistory();
    resetAnalyse();
  });

  describe('A. HandView compacte 4-rijenmodus, 1-rij-waaier en dynamische overlap lange kleuren', () => {
    it('gebruikt compactere kaarten (w-[30px] h-[46px] sm:w-[34px] sm:h-[52px] lg:w-[37px] lg:h-[58px]) en sluit strak zonder sm:min-h-[296px] in 4-rijenmodus', () => {
      const deal = maakLangeKleurenDeal();
      const westHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.west} windrichting="West" rolLabel="Dummy" kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );

      // Compacte kaartmaat in 4-rijenmodus (geen grote md:w-12 md:h-[68px])
      expect(westHtml).toContain('w-[30px] h-[46px] sm:w-[34px] sm:h-[52px] lg:w-[37px] lg:h-[58px]');
      expect(westHtml).not.toContain('md:w-12 md:h-[68px]');

      // Strakke rijhoogtes en geen vaste sm:min-h-[296px] op de buitenste handkaart
      expect(westHtml).toContain('min-h-[46px] sm:min-h-[54px]');
      expect(westHtml).not.toContain('sm:min-h-[296px]');
      expect(westHtml).not.toContain('sm:min-h-[64px]');
    });

    it('past progressieve waaier-overlap toe per kleurlengte (<=3, 4, 5, 6, 7 en >=8 kaarten)', () => {
      // 8 schoppen + 4 harten + 1 ruiten = 13 kaarten; apart ook 5, 6, 7
      const achtPlusVierHand: Card[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Aas),
      ];
      const achtHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={achtPlusVierHand} windrichting="West" kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );

      const rijSchoppen8 = achtHtml
        .split('data-testid="kleur-rij-schoppen"')[1]
        .split('</div>')[0];
      const rijHarten4 = achtHtml
        .split('data-testid="kleur-rij-harten"')[1]
        .split('</div>')[0];
      const rijRuiten1 = achtHtml
        .split('data-testid="kleur-rij-ruiten"')[1]
        .split('</div>')[0];

      expect(rijRuiten1).toContain('gap-1');
      expect(rijHarten4).toContain('-space-x-2 sm:-space-x-2.5');
      expect(rijSchoppen8).toContain('-space-x-6 sm:-space-x-6.5');

      const deal = maakLangeKleurenDeal();
      const west7Html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.west} windrichting="West" kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );
      const rijHarten7 = west7Html
        .split('data-testid="kleur-rij-harten"')[1]
        .split('</div>')[0];
      expect(rijHarten7).toContain('-space-x-5.5 sm:-space-x-6');

      const east6Html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.east} windrichting="Oost" kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );
      const rijKlaveren6 = east6Html
        .split('data-testid="kleur-rij-klaveren"')[1]
        .split('</div>')[0];
      expect(rijKlaveren6).toContain('-space-x-4.5 sm:-space-x-5');

      const north5As4RijHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.north} windrichting="Noord" kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );
      const rijSchoppen5 = north5As4RijHtml
        .split('data-testid="kleur-rij-schoppen"')[1]
        .split('</div>')[0];
      expect(rijSchoppen5).toContain('-space-x-3.5 sm:-space-x-4');
    });

    it('gebruikt subtiele waaier-overlap binnen max-w-2xl voor opEenRij={true} (Noord & Zuid)', () => {
      const deal = maakLangeKleurenDeal();
      const northHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.north} windrichting="Noord" opEenRij={true} kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );

      expect(northHtml).toContain('-space-x-3 sm:-space-x-2 lg:-space-x-1.5');
      expect(northHtml).toContain('max-w-2xl');
    });

    it('voorkomt botsende headers en afgeknotte voetregels in 4-rijenmodus en ondersteunt NL / EN / FR', () => {
      const deal = maakLangeKleurenDeal();

      // Verbergt (13 kaarten) in 4-rijenmodus als hand.length === 13, gebruikt flex-wrap header, toont wel bij < 13
      for (const { taal, kortOnregelmatig } of [
        { taal: 'nl' as const, kortOnregelmatig: 'Onregelmatig' },
        { taal: 'en' as const, kortOnregelmatig: 'Unbalanced' },
        { taal: 'fr' as const, kortOnregelmatig: 'Irrégulière' },
      ]) {
        stelActieveTaalIn(taal);
        const westFull = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <HandView hand={deal.west} windrichting="West" rolLabel="Dummy" />
          </I18nProvider>
        );
        expect(westFull).toContain('flex-wrap');
        expect(westFull).not.toContain('(13 ');
        expect(westFull).toContain(kortOnregelmatig);
        expect(westFull).not.toContain('Onregelmatige verdeling');
        expect(westFull).not.toContain('Unbalanced hand');
        expect(westFull).not.toContain('Main irrégulière');

        const westPartial = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <HandView hand={deal.west.slice(0, 12)} windrichting="West" />
          </I18nProvider>
        );
        expect(westPartial).toContain('(12 ');
      }

      // Controleer 3-talige i18n-sleutels voor compacte voetregel
      expect(nl.handWerkplaats.handView.evenwichtigKort).toBe('Evenwichtig');
      expect(en.handWerkplaats?.handView?.evenwichtigKort).toBe('Balanced');
      expect(fr.handWerkplaats?.handView?.evenwichtigKort).toBe('Régulière');
    });
  });

  describe('B. Tafelgrid, compacte centrale slagarena en verhouding in BoardTable', () => {
    it('geeft de tafel meer ruimte op lg+ en maakt de centrale slagarena compacter met size="sm" kaarten', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);
      setReplayCursor(2);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable />
        </I18nProvider>
      );

      // Buitenste 2-kolomsverhouding xl+ (Desktop-first, Sessie 294: bredere analysekolom voor DDS-tabel zonder horizontale scrollbalk)
      expect(html).toContain('xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)]');
      // Middenrij & ruimer middenvierkant (248px / 264px)
      expect(html).toContain('md:grid-cols-[minmax(0,1fr)_248px_minmax(0,1fr)]');
      expect(html).toContain('max-w-[248px]');
      expect(html).toContain('h-[236px] md:h-[264px]');
      // Noord & Zuid container max-w-3xl voor ademruimte
      expect(html).toContain('max-w-3xl mx-auto');

      // 4 slots gebruiken size="md" (w-10 h-14) voor goed leesbare kaarten in het middenvierkant
      const arenaHtml = html
        .split('data-testid="actieve-slag-arena"')[1]
        .split('data-testid="kaartentafel-hand-east"')[0];
      expect(arenaHtml).toContain('w-10 h-14');
      expect(arenaHtml).not.toContain('w-7 h-10');
    });
  });

  describe('C. Versienummer (Grondregel B17)', () => {
    it('staat op minimaal Alpha 0.255', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(255);
      expect(APP_VERSION).toBe('Alpha 1.2.0');
    });
  });
});
