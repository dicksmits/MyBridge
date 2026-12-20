import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
  type KaartWeergaveModus,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { berekenIntraSuitKaartOverlapPx } from '../src/ui/responsiveLayout';
import { createHandHistoryRecordFromCompletedGame } from '../src/utils/handHistory';
import { Kleur, Rang, type Card } from '../src/types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type FinalContract,
} from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';

function maakHand(kleuren: readonly Kleur[]): Card[] {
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
  const kaarten: Card[] = [];
  for (let i = 0; i < 13; i++) {
    kaarten.push({ kleur: kleuren[i % kleuren.length], rang: rangen[i] });
  }
  return kaarten;
}

function maakVolledigeHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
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
  for (const kleur of [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren]) {
    for (const rang of rangen) {
      alleKaarten.push({ kleur, rang });
    }
  }
  return {
    Noord: alleKaarten.filter((_, idx) => idx % 4 === 0),
    Oost: alleKaarten.filter((_, idx) => idx % 4 === 1),
    Zuid: alleKaarten.filter((_, idx) => idx % 4 === 2),
    West: alleKaarten.filter((_, idx) => idx % 4 === 3),
  };
}

function maakTestSpel(id = 's363-spel-1'): CompletedGame {
  const handen = maakVolledigeHanden();
  return {
    id,
    timestamp: new Date('2026-12-12T10:15:00Z').getTime(),
    boardNumber: 7,
    gever: 'Zuid',
    leider: 'Zuid',
    isRondgepast: false,
    vulnerability: 'NS',
    deal: {
      north: handen.Noord,
      east: handen.Oost,
      south: handen.Zuid,
      west: handen.West,
    },
    biedverloop: [
      { type: BodType.Bod, speler: 'south', niveau: 1, kleur: BiedKleur.Harten },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, speler: 'north', niveau: 4, kleur: BiedKleur.Harten },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    contract: {
      bod: { bieder: 'north', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    tricksMade: 10,
    score: 620,
    slagen: [
      {
        slagNummer: 1,
        leadKleur: handen.West[0].kleur,
        troefKleur: Kleur.Harten,
        uitkomst: 'West',
        kaarten: [
          { speler: 'West', kaart: handen.West[0] },
          { speler: 'Noord', kaart: handen.Noord[0] },
          { speler: 'Oost', kaart: handen.Oost[0] },
          { speler: 'Zuid', kaart: handen.Zuid[0] },
        ],
        winnaar: 'Zuid',
      },
    ],
  };
}

const CONTRACT_4H_ZUID: FinalContract = {
  bod: { bieder: 'north', niveau: 4, kleur: 'hearts' },
  level: 4,
  suit: 'hearts',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  strain: 'harten',
};

describe('Sessie 363 — Compacter Geschiedenis-scherm & Overlappende kaarten op de Speeltafel (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, kaartWeergaveModus: 'gespreid' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      kaartWeergaveModus: 'gespreid',
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, kaartWeergaveModus: 'gespreid' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      kaartWeergaveModus: 'gespreid',
    });
  });

  describe('1. Compacter & rustiger Geschiedenis-scherm (NL / EN / FR)', () => {
    it('rendert compacte geschiedenisrijen zonder zwaar zwart debug-rapportblok en met rustige, toegankelijke acties in NL, EN en FR', () => {
      const rec = {
        ...createHandHistoryRecordFromCompletedGame(maakTestSpel('s363-hist-1')),
        notitie: 'Vreemd volgbod West',
        gemarkeerdVoorDebug: true,
      };

      for (const { taal, verwachtAnalyse, verwachtOpnieuw, verwachtDebug } of [
        {
          taal: 'nl' as const,
          verwachtAnalyse: nlVertalingen.spelgeschiedenis.openInAnalysetafel,
          verwachtOpnieuw: nlVertalingen.spelgeschiedenis.speelOpnieuw,
          verwachtDebug: nlVertalingen.spelgeschiedenis.kopieerDebugRapport,
        },
        {
          taal: 'en' as const,
          verwachtAnalyse: enVertalingen.spelgeschiedenis?.openInAnalysetafel ?? '',
          verwachtOpnieuw: enVertalingen.spelgeschiedenis?.speelOpnieuw ?? '',
          verwachtDebug: enVertalingen.spelgeschiedenis?.kopieerDebugRapport ?? '',
        },
        {
          taal: 'fr' as const,
          verwachtAnalyse: frVertalingen.spelgeschiedenis?.openInAnalysetafel ?? '',
          verwachtOpnieuw: frVertalingen.spelgeschiedenis?.speelOpnieuw ?? '',
          verwachtDebug: frVertalingen.spelgeschiedenis?.kopieerDebugRapport ?? '',
        },
      ]) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <HandHistoryView
              recordsOverride={[rec]}
              onOpenInAnalysetafel={() => {}}
              onOpenInHandwerkplaats={() => {}}
              onSpeelOpnieuwAanTafel={() => {}}
            />
          </I18nProvider>
        );

        // Compacte rij-opmaak
        const rowTag = html.match(/<div[^>]*data-testid="history-row-s363-hist-1"[^>]*>/)?.[0] ?? '';
        expect(rowTag).toContain('py-2');
        expect(rowTag).not.toContain('p-4');

        // Debug-rapport knop heeft geen zwaar zwart blok (bg-slate-900 / border-slate-900)
        const debugBtnTag =
          html.match(/<button[^>]*data-testid="history-copy-debug-s363-hist-1"[^>]*>/)?.[0] ?? '';
        const debugToggleTag =
          html.match(/<button[^>]*data-testid="history-debug-keuze-toggle-s363-hist-1"[^>]*>/)?.[0] ??
          '';
        expect(debugBtnTag).not.toContain('bg-slate-900');
        expect(debugBtnTag).not.toContain('border-slate-900');
        expect(debugToggleTag).not.toContain('bg-slate-900');
        expect(debugToggleTag).not.toContain('border-slate-900');

        // Alle knoppen en labels aanwezig in doeltaal + aria-label op icoonknoppen
        const decodedHtml = html.replace(/&#x27;/g, "'");
        expect(decodedHtml).toContain(verwachtAnalyse);
        expect(decodedHtml).toContain(verwachtOpnieuw);
        expect(decodedHtml).toContain(verwachtDebug);
        expect(html).toMatch(/data-testid="history-flag-btn-s363-hist-1"[^>]*aria-label=/);
        expect(html).toMatch(/data-testid="history-delete-btn-s363-hist-1"[^>]*aria-label=/);
      }
    });
  });

  describe('2. Overlappende kaarten — Voorkeur, berekening en volledige synchronisatie', () => {
    it('bewaart en synchroniseert kaartWeergaveModus (gespreid / overlappend) via playerPreferences en userPreferencesStore', () => {
      expect(DEFAULT_PREFERENCES.kaartWeergaveModus).toBe('overlappend');

      const naarOverlappend: KaartWeergaveModus = 'overlappend';
      savePreferences({ ...DEFAULT_PREFERENCES, kaartWeergaveModus: naarOverlappend });
      expect(getStoredPreferences().kaartWeergaveModus).toBe('overlappend');

      userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: 'overlappend' });
      expect(userPreferencesStore.haalVoorkeurenOp().kaartWeergaveModus).toBe('overlappend');

      userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: 'gespreid' });
      expect(userPreferencesStore.haalVoorkeurenOp().kaartWeergaveModus).toBe('gespreid');
    });

    it('berekent een sterkere maar goed leesbare overlap bij overlappende modus dan bij gespreide modus', () => {
      const gespreidDesktop = berekenIntraSuitKaartOverlapPx({
        kaartWeergaveModus: 'gespreid',
        cardWidthPx: 90,
        waaierOverlapPx: -24,
        standaardDesktopOverlapPx: -24,
        isMobielOfTablet: false,
      });
      const overlappendDesktop = berekenIntraSuitKaartOverlapPx({
        kaartWeergaveModus: 'overlappend',
        cardWidthPx: 90,
        waaierOverlapPx: -24,
        standaardDesktopOverlapPx: -24,
        isMobielOfTablet: false,
      });

      // Sterkere negatieve overlap in overlappende modus
      expect(overlappendDesktop).toBeLessThan(gespreidDesktop);
      // Linker indexkolom (rang + kleur) blijft ruim zichtbaar en klikbaar (>= 34px op 90px kaart)
      expect(90 + overlappendDesktop).toBeGreaterThanOrEqual(34);

      const overlappendMobiel = berekenIntraSuitKaartOverlapPx({
        kaartWeergaveModus: 'overlappend',
        cardWidthPx: 54,
        waaierOverlapPx: -12,
        standaardDesktopOverlapPx: -14,
        isMobielOfTablet: true,
      });
      expect(overlappendMobiel).toBeLessThan(-12);
      expect(54 + overlappendMobiel).toBeGreaterThanOrEqual(22);
    });

    it('toont Kaartweergave (Gespreid / Overlappend) op Voorkeuren in NL, EN en FR', () => {
      for (const { taal, verwachtLabel, verwachtGespreid, verwachtOverlappend } of [
        {
          taal: 'nl' as const,
          verwachtLabel: 'Kaartweergave op speeltafel',
          verwachtGespreid: 'Gespreid',
          verwachtOverlappend: 'Overlappend',
        },
        {
          taal: 'en' as const,
          verwachtLabel: 'Card layout at table',
          verwachtGespreid: 'Spread',
          verwachtOverlappend: 'Overlapping',
        },
        {
          taal: 'fr' as const,
          verwachtLabel: 'Affichage des cartes à la table',
          verwachtGespreid: 'Étalées',
          verwachtOverlappend: 'Chevauchées',
        },
      ]) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayerPreferencesModal
              preferences={{ ...DEFAULT_PREFERENCES, kaartWeergaveModus: 'overlappend' }}
              initieleTab="sortering"
              onSave={() => {}}
              onClose={() => {}}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="voorkeuren-kaartweergave-sectie"');
        expect(html).toContain('data-testid="kaartweergave-option-gespreid"');
        expect(html).toContain('data-testid="kaartweergave-option-overlappend"');
        expect(html).toContain(verwachtLabel);
        expect(html).toContain(verwachtGespreid);
        expect(html).toContain(verwachtOverlappend);
        expect(html).toMatch(
          /data-testid="kaartweergave-option-overlappend"[^>]*aria-pressed="true"/
        );
      }
    });

    it('toont Kaartweergave in het tandwieltje van GameTable én het subtiele toggle-icoontje in de rechterbovenhoek van de speeltafel (NL / EN / FR)', () => {
      const handen = maakVolledigeHanden();
      userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: 'overlappend' });

      for (const { taal, verwachtGespreid, verwachtOverlappend } of [
        { taal: 'nl' as const, verwachtGespreid: 'Gespreid', verwachtOverlappend: 'Overlappend' },
        { taal: 'en' as const, verwachtGespreid: 'Spread', verwachtOverlappend: 'Overlapping' },
        { taal: 'fr' as const, verwachtGespreid: 'Étalées', verwachtOverlappend: 'Chevauchées' },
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

        // Tandwieltje toont gesynchroniseerde keuze
        expect(html).toContain('data-testid="tandwiel-kaartweergave-sectie"');
        expect(html).toContain('data-testid="tandwiel-kaartweergave-gespreid"');
        expect(html).toContain('data-testid="tandwiel-kaartweergave-overlappend"');
        expect(html).toContain(verwachtGespreid);
        expect(html).toContain(verwachtOverlappend);
        expect(html).toMatch(
          /data-testid="tandwiel-kaartweergave-overlappend"[^>]*aria-pressed="true"/
        );

        // Snelknop-icoontje rechtsboven op het speeltafellaken met aria-pressed="true" en tooltip
        expect(html).toContain('data-testid="speeltafel-kaartweergave-toggle"');
        expect(html).toMatch(
          /data-testid="speeltafel-kaartweergave-toggle"[^>]*aria-pressed="true"/
        );
        expect(html).toContain('data-kaart-weergave="overlappend"');
      }
    });

    it('past overlappende kaarten toe in PlayTable en toont het toggle-icoontje met juiste aria-pressed voor beide modi', () => {
      const hand = maakHand([Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren]);

      const htmlGespreid = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={hand}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            kaartWeergaveModus="gespreid"
          />
        </I18nProvider>
      );
      const htmlOverlappend = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={hand}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            kaartWeergaveModus="overlappend"
          />
        </I18nProvider>
      );

      expect(htmlGespreid).toContain('data-kaart-weergave="gespreid"');
      expect(htmlGespreid).toMatch(
        /data-testid="speeltafel-kaartweergave-toggle"[^>]*aria-pressed="false"/
      );
      expect(htmlOverlappend).toContain('data-kaart-weergave="overlappend"');
      expect(htmlOverlappend).toMatch(
        /data-testid="speeltafel-kaartweergave-toggle"[^>]*aria-pressed="true"/
      );

      const marginGespreid = Number(
        htmlGespreid.match(/margin-left:(-\d+)px/)?.[1] ?? '0'
      );
      const marginOverlappend = Number(
        htmlOverlappend.match(/margin-left:(-\d+)px/)?.[1] ?? '0'
      );
      expect(marginOverlappend).toBeLessThan(marginGespreid);
    });
  });
});
