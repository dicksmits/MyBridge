import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { HandView } from '../src/ui/HandView';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
} from '../src/ui/responsiveLayout';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

const voorbeeldHand13: Kaart[] = [
  maakKaart(Kleur.Schoppen, Rang.Aas),
  maakKaart(Kleur.Schoppen, Rang.Heer),
  maakKaart(Kleur.Schoppen, Rang.Vrouw),
  maakKaart(Kleur.Schoppen, Rang.Tien),
  maakKaart(Kleur.Harten, Rang.Aas),
  maakKaart(Kleur.Harten, Rang.Heer),
  maakKaart(Kleur.Harten, Rang.Negen),
  maakKaart(Kleur.Ruiten, Rang.Heer),
  maakKaart(Kleur.Ruiten, Rang.Vrouw),
  maakKaart(Kleur.Ruiten, Rang.Boer),
  maakKaart(Kleur.Klaveren, Rang.Aas),
  maakKaart(Kleur.Klaveren, Rang.Drie),
  maakKaart(Kleur.Klaveren, Rang.Twee),
];

const vierHanden = {
  Noord: voorbeeldHand13,
  Oost: voorbeeldHand13,
  Zuid: voorbeeldHand13,
  West: voorbeeldHand13,
};

describe('Sessie 259 — UI-ontwerpstandaard vastleggen & Herontwerp Biedscherm (Desktop, Tablet & Mobile)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
  });

  describe('Deel A: Herbruikbare UI-ontwerpstandaard in docs/ui-standaard.md & AGENTS.md', () => {
    it('1. docs/ui-standaard.md bestaat en legt de 4 vaste UI-principes vast; AGENTS.md verwijst ernaar en naar ZIP-exports', () => {
      const uiStandaardPad = resolve(process.cwd(), 'docs/ui-standaard.md');
      expect(existsSync(uiStandaardPad)).toBe(true);

      const uiStandaardInhoud = readFileSync(uiStandaardPad, 'utf-8');
      expect(uiStandaardInhoud).toContain('Zero Layout Shift');
      expect(uiStandaardInhoud).toContain('tabular-nums');
      expect(uiStandaardInhoud).toContain('invisible');
      expect(uiStandaardInhoud).toContain('Rustige, contextuele bovenbalk');
      expect(uiStandaardInhoud).toContain('Kaartweergave & handspacing');
      expect(uiStandaardInhoud).toContain('border-transparent');
      expect(uiStandaardInhoud).toContain('Aan zet');
      expect(uiStandaardInhoud).toContain('Speler');
      expect(uiStandaardInhoud).toContain('Trainer');

      const agentsPad = resolve(process.cwd(), 'AGENTS.md');
      const agentsInhoud = readFileSync(agentsPad, 'utf-8');
      expect(agentsInhoud).toContain('docs/ui-standaard.md');
      expect(agentsInhoud).toContain('ZIP-exports');
    });
  });

  describe('Deel B.1: Bovenbalk & Trainertoelichting tijdens het bieden', () => {
    it('2. Toont tijdens de veilingfase alleen relevante knoppen in de bovenbalk en verbergt Laatste slag', () => {
      const htmlBieden = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Zuid"
            boardNumber={5}
            vulnerability="NS"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );

      expect(htmlBieden).toContain('data-testid="speeltafel-compact-topbar"');
      expect(htmlBieden).toContain('data-testid="speeltafel-terug-btn"');
      expect(htmlBieden).toContain('data-testid="topbar-contract-badge"');
      expect(htmlBieden).toContain('data-testid="learning-undo-btn"');
      expect(htmlBieden).toContain('data-testid="learning-hint-btn"');
      expect(htmlBieden).toContain('data-testid="speeltafel-tandwiel-btn"');
      // Laatste slag hoort niet in de bovenbalk tijdens het bieden
      expect(htmlBieden).not.toContain('data-testid="toggle-laatste-slag-btn"');
    });

    it('3. Verbergt de balk Trainertoelichting volledig wanneer het Speler-profiel (inspectieModus === "off") actief is', () => {
      // Zelfs als analyseModus ooit op 'trainer' stond, mag in Speler-profiel (inspectieModus: 'off') geen trainerbalk verschijnen
      const spelerPrefs = {
        ...DEFAULT_PREFERENCES,
        inspectieModus: 'off' as const,
        analyseModus: 'trainer' as const,
      };
      savePreferences(spelerPrefs);
      userPreferencesStore.werkVoorkeurenBij(spelerPrefs);

      const biedingenMetUitleg: Bid[] = [
        {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.SansAtout,
          speler: 'north',
          uitleg: '15-17 HCP evenwichtig',
        },
      ];

      const htmlSpeler = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={biedingenMetUitleg}
            gever="Noord"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );

      expect(htmlSpeler).not.toContain('data-testid="trainer-beslissing-uitleg"');

      // Wanneer Trainer-profiel (inspectieModus === 'trainer') actief is, wordt deze wel getoond
      const trainerPrefs = {
        ...DEFAULT_PREFERENCES,
        inspectieModus: 'trainer' as const,
        analyseModus: 'trainer' as const,
      };
      savePreferences(trainerPrefs);
      userPreferencesStore.werkVoorkeurenBij(trainerPrefs);

      const htmlTrainer = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={biedingenMetUitleg}
            gever="Noord"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );

      expect(htmlTrainer).toContain('data-testid="trainer-beslissing-uitleg"');
    });
  });

  describe('Deel B.2: Weg met ruis & overbodige tafelelementen tijdens het bieden', () => {
    it('4. Verwijdert op Tablet en Mobile de gesloten kaartruggetjes van Noord en de dubbele windrichtingen-balk boven het biedvenster', () => {
      for (const vp of [
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1024, height: 768 },
        { width: 844, height: 390 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={vierHanden}
              initialBiedingen={[]}
              gever="Noord"
              autoStartVeiling={false}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        expect(html).not.toContain('data-testid="bidding-laken-noord-hand"');
        expect(html).not.toContain('data-testid="bidding-table-kompas-preview"');
      }
    });

    it('5. Voegt Spel # · Kwetsbaarheid · Gever: [Wind] samen in de header van de Veilinghistorie (NL / EN / FR) i.p.v. een los groen blok erboven', () => {
      stelActieveTaalIn('nl');
      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            gever="Noord"
            boardNumber={5}
            vulnerability="NS"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      expect(htmlNl).not.toContain('data-testid="speeltafel-spel-kwetsbaarheid"');
      expect(htmlNl).toContain('data-testid="bidding-history-meta"');
      expect(htmlNl).toContain('Spel 5');
      expect(htmlNl).toContain('NZ kwetsbaar');
      expect(htmlNl).toContain('Gever: Noord');

      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <GameTable
            initialHanden={vierHanden}
            gever="Oost"
            boardNumber={12}
            vulnerability="All"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Board 12');
      expect(htmlEn).toContain('All Vul');
      expect(htmlEn).toContain('Dealer: East');

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <GameTable
            initialHanden={vierHanden}
            gever="Zuid"
            boardNumber={3}
            vulnerability="None"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Donne 3');
      expect(htmlFr).toContain('Personne vulnérable');
      expect(htmlFr).toContain('Donneur : Sud');
    });

    it('6. Verwijdert Standaard | Compact knoppen en Systeem-badge uit de Biedbox zelf; compact actief op Tablet/Mobile en volledig op Desktop', () => {
      const desktopBoxHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            isCompactLandscape={false}
          />
        </I18nProvider>
      );

      expect(desktopBoxHtml).not.toContain('data-testid="bidding-box-mode-toggle"');
      expect(desktopBoxHtml).not.toContain('data-testid="actief-biedsysteem-badge"');
      // Volledige 7x5 matrix op Desktop
      expect(desktopBoxHtml).not.toContain('data-testid="bidding-box-compact-rows"');
      expect(desktopBoxHtml).toContain('1SA');
      expect(desktopBoxHtml).toContain('7SA');

      const tabletMobileBoxHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
          />
        </I18nProvider>
      );
      expect(tabletMobileBoxHtml).not.toContain('data-testid="bidding-box-mode-toggle"');
      expect(tabletMobileBoxHtml).not.toContain('data-testid="actief-biedsysteem-badge"');
      expect(tabletMobileBoxHtml).toContain('data-testid="bidding-box-compact-rows"');
    });
  });

  describe('Deel B.3: Veilinghistorie prominenter en beter leesbaar', () => {
    it('7. Desktop heeft een 50/50-verdeling (lg:col-span-6 / lg:col-span-6) en grotere biedingen; Tablet & Mobile hebben een vaste scrollbare hoogte', () => {
      const desktopBoxHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[
              { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
              { type: BodType.Pas },
            ]}
            aanDeBeurt="Zuid"
            onDoeBod={() => {}}
          />
        </I18nProvider>
      );

      expect(desktopBoxHtml).toContain('lg:col-span-6');
      expect(desktopBoxHtml).not.toContain('lg:col-span-7');
      expect(desktopBoxHtml).not.toContain('lg:col-span-5');

      const mobileHistoryHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingHistory
            biedingen={[{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }]}
            gever="Noord"
            aanDeBeurt="Oost"
            isCompact={true}
          />
        </I18nProvider>
      );

      // Vaste scrollbare containerhoogte zodat extra biedrondes de layout niet verschuiven
      expect(mobileHistoryHtml).toContain('overflow-y-auto');
      expect(mobileHistoryHtml).toMatch(/\bh-(?:28|32|36|44|48|\[[0-9]+px\])/);
    });
  });

  describe('Deel B.4: Hand van Zuid, groepering per kleur & 5 viewports zonder overlap', () => {
    it('8. Handheader toont een rustig label Zuid met een subtiele Aan zet indicator (met invisible schakeling) zonder 13 kaarten of (STANDAARD)', () => {
      const htmlZuidAanZet = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );

      const zuidBlok = htmlZuidAanZet.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(zuidBlok).toContain('Zuid');
      expect(zuidBlok).toContain('data-testid="hand-aan-zet-indicator"');
      expect(zuidBlok).toContain('Aan zet');
      expect(zuidBlok).not.toContain('Jouw beurt voor bod');
      expect(zuidBlok).not.toContain('13 kaarten');
      expect(zuidBlok).not.toContain('(standaard)');
      expect(zuidBlok).not.toContain('(STANDAARD)');

      // Als Noord aan de beurt is, blijft de indicator in de DOM met 'invisible' (Zero Layout Shift)
      const htmlNoordAanZet = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Noord"
            mensPositie="Zuid"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      const zuidBlokWacht = htmlNoordAanZet.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(zuidBlokWacht).toContain('data-testid="hand-aan-zet-indicator"');
      expect(zuidBlokWacht).toContain('invisible');
    });

    it('9. Groepeert kaarten per kleur (♠, ♥, ♦, ♣) met data-suit-group op Biedscherm, Speeltafel en HandView', () => {
      const htmlBieden = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      expect(htmlBieden).toContain('data-suit-group="schoppen"');
      expect(htmlBieden).toContain('data-suit-group="harten"');
      expect(htmlBieden).toContain('data-suit-group="ruiten"');
      expect(htmlBieden).toContain('data-suit-group="klaveren"');

      const htmlPlayTable = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={voorbeeldHand13}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={vierHanden}
            contract="3SA door Noord"
            leider="Noord"
            dummy="Zuid"
          />
        </I18nProvider>
      );
      expect(htmlPlayTable).toContain('data-suit-group="schoppen"');
      expect(htmlPlayTable).toContain('data-suit-group="klaveren"');

      const htmlHandView = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={voorbeeldHand13} windrichting="Zuid" opEenRij={true} />
        </I18nProvider>
      );
      expect(htmlHandView).toContain('data-suit-group="schoppen"');
      expect(htmlHandView).not.toContain('13 kaarten');
    });

    it('10. Valideert op alle 5 viewports (Desktop, Tablet Portrait, Tablet Landscape, Mobile Portrait, Mobile Landscape) dat niets overlapt tijdens bieden', () => {
      const viewports = [
        { naam: 'Desktop', width: 1440, height: 900 },
        { naam: 'Tablet Portrait', width: 768, height: 1024 },
        { naam: 'Tablet Landscape', width: 1024, height: 768 },
        { naam: 'Mobile Portrait', width: 390, height: 844 },
        { naam: 'Mobile Landscape', width: 844, height: 390 },
      ];

      for (const vp of viewports) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, 'bidding');
        const validatie = valideerViewportGeometrie(layout);
        expect(validatie.geenVerticaleScroll).toBe(true);
        expect(validatie.binnenViewport).toBe(true);
        expect(validatie.geenOverlap).toBe(true);
        expect(validatie.fouten).toEqual([]);
      }
    });
  });
});
