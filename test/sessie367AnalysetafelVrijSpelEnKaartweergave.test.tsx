import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { BoardTable } from '../src/ui/BoardTable';
import { HandView } from '../src/ui/HandView';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
  getActiveHistoryGame,
  laadPbnZittingInGameHistory,
} from '../src/store/gameHistoryStore';
import { resetAnalyse } from '../src/store/analyseStore';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { importeerPbnZittingVoorAnalyse } from '../src/engine/pbn';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';

function maakVolledigDeal(): Deal {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  const alleKaarten: Card[] = [];
  for (const kleur of [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ]) {
    for (const rang of rangen) {
      alleKaarten.push({ kleur, rang });
    }
  }
  return {
    north: alleKaarten.filter((_, i) => i % 4 === 0),
    east: alleKaarten.filter((_, i) => i % 4 === 1),
    south: alleKaarten.filter((_, i) => i % 4 === 2),
    west: alleKaarten.filter((_, i) => i % 4 === 3),
  };
}

function maakVrijSpel(
  id: string,
  boardNumber: number,
  contractString: string,
  score: number
): CompletedGame {
  const deal = maakVolledigDeal();
  return {
    id,
    timestamp: new Date(`2026-12-13T10:0${boardNumber}:00Z`).getTime(),
    boardNumber,
    gever: boardNumber % 2 === 1 ? 'Noord' : 'Oost',
    leider: 'Zuid',
    isRondgepast: false,
    vulnerability: boardNumber === 2 ? 'NS' : 'None',
    modus: 'Vrij spel',
    deal,
    biedverloop: [
      { type: BodType.Bod, speler: 'south', niveau: 1, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, speler: 'north', niveau: 4, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    contract: {
      bod: { bieder: 'north', niveau: 4, kleur: 'spades' },
      level: 4,
      suit: 'spades',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString,
    tricksMade: 10,
    score,
    slagen: [
      {
        slagNummer: 1,
        leadKleur: deal.west[0].kleur,
        troefKleur: Kleur.Schoppen,
        uitkomst: 'West',
        kaarten: [
          { speler: 'West', kaart: deal.west[0] },
          { speler: 'Noord', kaart: deal.north[0] },
          { speler: 'Oost', kaart: deal.east[0] },
          { speler: 'Zuid', kaart: deal.south[0] },
        ],
        winnaar: 'Zuid',
      },
    ],
  };
}

describe('Sessie 367 — Analysetafel: juiste spel laden vanuit Vrij Spel-resultaat & kaartweergave (<> / ><)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({
      ...DEFAULT_PREFERENCES,
      analyseModus: 'speler',
      kaartWeergaveModus: 'gespreid',
    });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      analyseModus: 'speler',
      kaartWeergaveModus: 'gespreid',
    });
    clearGameHistory();
    resetAnalyse();
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    clearGameHistory();
    resetAnalyse();
  });

  describe('A. Juiste spel laden en tonen na Vrij Spel (geen foutief Spel 1)', () => {
    it('opent het zojuist gespeelde Vrij Spel (bijv. spel 3 / bord 3) als actief en genummerd als Spel 3 / 3 in plaats van Spel 1 / 3 (NL/EN/FR)', () => {
      const spel1 = maakVrijSpel('vrij-1', 1, '2♥ door Zuid', 110);
      const spel2 = maakVrijSpel('vrij-2', 2, '3SA door Zuid', 600);
      const spel3 = maakVrijSpel('vrij-3', 3, '4♠ door Zuid', 420);

      addCompletedGame(spel1);
      addCompletedGame(spel2);
      addCompletedGame(spel3);
      // Simuleer klik op Bekijk Analyse vanaf het resultaatscherm van spel 3
      setActiveGameId(spel3.id);

      expect(getActiveHistoryGame()?.id).toBe('vrij-3');
      expect(getActiveHistoryGame()?.boardNumber).toBe(3);

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView actieveSubTab="kaartentafel" geselecteerdSpelId={spel3.id} />
        </I18nProvider>
      );

      // De nieuwste/actieve keuze moet Spel 3 / 3 zijn (niet Spel 1 / 3!) en geselecteerd staan
      expect(htmlNl).toContain('value="vrij-3" selected=""');
      expect(htmlNl).toContain('Spel 3 / 3: 4♠ door Zuid (+420)');
      expect(htmlNl).toContain('Spel 1 / 3: 2♥ door Zuid (+110)');
      expect(htmlNl).not.toContain('Spel 1 / 3: 4♠ door Zuid');

      // Bordnummer #3 moet direct herkenbaar zijn op het bord/samenvatting en de Vrij Bord-optie
      expect(htmlNl).toContain('Bord #3');
      expect(htmlNl).toContain('Vrij Bord (Analyse) (Bord 3)');
      expect(htmlNl).toContain('data-testid="analysetafel-actief-bord-badge"');

      // Ook correct vertaald in EN en FR
      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Hand 3 / 3: 4♠ door Zuid (+420)');
      expect(htmlEn).toContain('Board #3');

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Donne 3 / 3 : 4♠ door Zuid (+420)');
      expect(htmlFr).toContain('Donne #3');
    });

    it('zorgt dat Vorig spel / Volgend spel bij Vrij Spel chronologisch klopt en dat PBN-zittingen hun sessievolgorde 1..N behouden', () => {
      const spel1 = maakVrijSpel('vrij-1', 1, '2♥ door Zuid', 110);
      const spel2 = maakVrijSpel('vrij-2', 2, '4♠ door Zuid', 420);
      addCompletedGame(spel1);
      addCompletedGame(spel2);
      setActiveGameId(spel2.id);

      // Op het nieuwste spel (Spel 2 / 2) is Vorig spel actief en Volgend spel uitgeschakeld
      const htmlNieuwste = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      const vorigBtnNieuwste =
        htmlNieuwste.match(/<button[^>]*data-testid="analysetafel-vorig-spel-btn"[^>]*>/)?.[0] ?? '';
      const volgendBtnNieuwste =
        htmlNieuwste.match(/<button[^>]*data-testid="analysetafel-volgend-spel-btn"[^>]*>/)?.[0] ?? '';
      expect(vorigBtnNieuwste).not.toContain('disabled=""');
      expect(volgendBtnNieuwste).toContain('disabled=""');

      // Multi-board PBN-zitting behoudt oplopende zittingnummering (Spel 1 / 2 .. Spel 2 / 2)
      const pbnZitting = `[Event "Test Zitting"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.A2.A32 JT9.JT9.KQT.KQT9 8765.8765.876.87 43.43.J9543.J654"]
[Auction "N"]
3NT Pass Pass Pass

[Event "Test Zitting"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:T98.T98.KQT9.KQT AKQ765.AKQ.A2.A2 J43.J765.J876.J9 2.432.543.876543"]
[Auction "E"]
Pass 4S Pass Pass Pass
`;
      const pbnSpellen = importeerPbnZittingVoorAnalyse(pbnZitting);
      laadPbnZittingInGameHistory(pbnSpellen);

      const htmlPbn = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlPbn).toContain('Spel 1 / 2: 3SA door Noord');
      expect(htmlPbn).toContain('Spel 2 / 2: 4♠ door Zuid');
    });
  });

  describe('B. Kaartweergave (<> / ><) op de Analysetafel (gespreid vs. overlappend in NL/EN/FR)', () => {
    it('toont de kaartweergave-knop op de Analysetafel in NL, EN en FR en weerspiegelt de opgeslagen voorkeur', () => {
      const spel = maakVrijSpel('vrij-367-b', 2, '4♠ door Zuid', 420);
      addCompletedGame(spel);
      setActiveGameId(spel.id);

      // Standaard gespreid
      for (const { taal, verwachtLabel } of [
        { taal: 'nl' as const, verwachtLabel: 'Kaartweergave: gespreid — klik voor overlappend' },
        { taal: 'en' as const, verwachtLabel: 'Card layout: spread — click for overlapping' },
        { taal: 'fr' as const, verwachtLabel: 'Affichage des cartes : étalées — cliquer pour chevauchées' },
      ]) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <BoardTable userRole="speler" />
          </I18nProvider>
        );
        expect(html).toContain('data-testid="analysetafel-vilt"');
        expect(html).toContain('data-kaart-weergave="gespreid"');
        const toggleBtn =
          html.match(/<button[^>]*data-testid="analysetafel-kaartweergave-toggle"[^>]*>/)?.[0] ?? '';
        expect(toggleBtn).toBeTruthy();
        expect(toggleBtn).toContain('aria-pressed="false"');
        expect(toggleBtn).toContain(verwachtLabel);
      }

      // Overlappend via voorkeurenstore
      userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: 'overlappend' });
      for (const { taal, verwachtLabel } of [
        { taal: 'nl' as const, verwachtLabel: 'Kaartweergave: overlappend — klik voor gespreid' },
        { taal: 'en' as const, verwachtLabel: 'Card layout: overlapping — click for spread' },
        { taal: 'fr' as const, verwachtLabel: 'Affichage des cartes : chevauchées — cliquer pour étalées' },
      ]) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <BoardTable userRole="speler" />
          </I18nProvider>
        );
        expect(html).toContain('data-kaart-weergave="overlappend"');
        const toggleBtn =
          html.match(/<button[^>]*data-testid="analysetafel-kaartweergave-toggle"[^>]*>/)?.[0] ?? '';
        expect(toggleBtn).toContain('aria-pressed="true"');
        expect(toggleBtn).toContain(verwachtLabel);
      }
    });

    it('benut in overlappende modus de vrijgekomen ruimte met grotere kaarten op mobile en tablet portrait, houdt desktop gelijk en borgt Zero Layout Shift', () => {
      const deal = maakVolledigDeal();

      // 1-rij weergave (Noord/Zuid)
      const gespreidEenRij = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={deal.south}
            windrichting="Zuid"
            opEenRij={true}
            rustigeWeergave={true}
            kaartWeergaveModus="gespreid"
          />
        </I18nProvider>
      );
      const overlappendEenRij = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={deal.south}
            windrichting="Zuid"
            opEenRij={true}
            rustigeWeergave={true}
            kaartWeergaveModus="overlappend"
          />
        </I18nProvider>
      );
      const overlappendEenRijLeeg = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={[]}
            windrichting="Zuid"
            opEenRij={true}
            rustigeWeergave={true}
            kaartWeergaveModus="overlappend"
          />
        </I18nProvider>
      );

      expect(gespreidEenRij).toContain('data-kaart-weergave="gespreid"');
      expect(overlappendEenRij).toContain('data-kaart-weergave="overlappend"');
      // Gespreid behoudt exact de bestaande maten; overlappend benut ruimte op mobile & tablet portrait (desktop lg: ongewijzigd)
      expect(gespreidEenRij).toContain('h-[56px] sm:h-[68px] md:h-[72px]');
      expect(overlappendEenRij).toContain('h-[62px] sm:h-[90px] md:h-[106px] lg:h-[72px]');
      // Zero Layout Shift: lege hand (0 kaarten) in overlappende modus behoudt identieke vaste rijhoogte
      expect(overlappendEenRijLeeg).toContain('h-[62px] sm:h-[90px] md:h-[106px] lg:h-[72px]');
      expect(overlappendEenRij).toContain(
        'w-[37px] h-[58px] sm:w-[55px] sm:h-[86px] md:w-[66px] md:h-[102px] lg:w-[44px] lg:h-[68px]'
      );

      const gespreidSuitGroup =
        gespreidEenRij.match(/<div[^>]*data-suit-group="schoppen"[^>]*>/)?.[0] ?? '';
      const overlappendSuitGroup =
        overlappendEenRij.match(/<div[^>]*data-suit-group="schoppen"[^>]*>/)?.[0] ?? '';
      expect(gespreidSuitGroup).not.toEqual(overlappendSuitGroup);
      expect(overlappendSuitGroup).toContain(
        '-space-x-6.5 sm:-space-x-8 md:-space-x-10 lg:-space-x-6'
      );

      // 4-rijen weergave (West/Oost)
      const gespreidVierRijen = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={deal.west}
            windrichting="West"
            compact={true}
            rustigeWeergave={true}
            kaartWeergaveModus="gespreid"
          />
        </I18nProvider>
      );
      const overlappendVierRijen = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={deal.west}
            windrichting="West"
            compact={true}
            rustigeWeergave={true}
            kaartWeergaveModus="overlappend"
          />
        </I18nProvider>
      );
      const overlappendVierRijenRenonce = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={[]}
            windrichting="West"
            compact={true}
            rustigeWeergave={true}
            kaartWeergaveModus="overlappend"
          />
        </I18nProvider>
      );

      // 3-kaarts kleurrij in compacte 4-rijen weergave groeit op mobile & tablet portrait (desktop lg: blijft 58px)
      const gespreidKleurRij =
        gespreidVierRijen.match(/<div[^>]*data-testid="kleur-rij-schoppen"[^>]*>/)?.[0] ?? '';
      const overlappendKleurRij =
        overlappendVierRijen.match(/<div[^>]*data-testid="kleur-rij-schoppen"[^>]*>/)?.[0] ?? '';
      const overlappendLegeKleurRij =
        overlappendVierRijenRenonce.match(/<div[^>]*data-testid="kleur-rij-schoppen"[^>]*>/)?.[0] ?? '';
      expect(gespreidKleurRij).toContain('h-[46px] sm:h-[52px] lg:h-[58px]');
      expect(overlappendKleurRij).toContain('h-[58px] sm:h-[68px] lg:h-[58px]');
      expect(overlappendLegeKleurRij).toContain('h-[58px] sm:h-[68px] lg:h-[58px]');
      expect(overlappendVierRijen).toContain('w-[37px] h-[58px] sm:w-[44px] sm:h-[68px] lg:w-[37px] lg:h-[58px]');
      expect(overlappendKleurRij).toContain('-space-x-');
      expect(gespreidKleurRij).not.toEqual(overlappendKleurRij);
    });
  });
});
