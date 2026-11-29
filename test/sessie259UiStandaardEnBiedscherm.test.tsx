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
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { HandView } from '../src/ui/HandView';
import * as responsiveLayoutMod from '../src/ui/responsiveLayout';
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
    it('1. docs/ui-standaard.md bestaat en legt de 4 vaste UI-principes vast (met NBB-term beurt i.p.v. Aan zet); AGENTS.md verwijst ernaar en naar ZIP-exports', () => {
      const uiStandaardPad = resolve(process.cwd(), 'docs/ui-standaard.md');
      expect(existsSync(uiStandaardPad)).toBe(true);

      const uiStandaardInhoud = readFileSync(uiStandaardPad, 'utf-8');
      expect(uiStandaardInhoud).toContain('Zero Layout Shift');
      expect(uiStandaardInhoud).toContain('tabular-nums');
      expect(uiStandaardInhoud).toContain('invisible');
      expect(uiStandaardInhoud).toContain('Rustige, contextuele bovenbalk');
      expect(uiStandaardInhoud).toContain('Kaartweergave & handspacing');
      expect(uiStandaardInhoud).toContain('border-transparent');
      expect(uiStandaardInhoud).toContain('aan de beurt');
      expect(uiStandaardInhoud).toContain('Speler');
      expect(uiStandaardInhoud).toContain('Trainer');

      const agentsPad = resolve(process.cwd(), 'AGENTS.md');
      const agentsInhoud = readFileSync(agentsPad, 'utf-8');
      expect(agentsInhoud).toContain('docs/ui-standaard.md');
      expect(agentsInhoud).toContain('ZIP-exports');
      expect(agentsInhoud).not.toContain('`Aan zet` indicator');
    });
  });

  describe('Deel B.1: Bovenbalk & Trainertoelichting tijdens het bieden (geen dubbele spel/kwetsbaarheidspil)', () => {
    it('2. Toont tijdens de veilingfase alleen relevante knoppen in de bovenbalk en verbergt zowel Laatste slag als de dubbele topbar-contract-badge', () => {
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
      expect(htmlBieden).toContain('data-testid="learning-undo-btn"');
      expect(htmlBieden).toContain('data-testid="learning-hint-btn"');
      expect(htmlBieden).toContain('data-testid="speeltafel-tandwiel-btn"');
      // Geen dubbele pil #5 · NZ kwetsbaar in de donkere subbalk tijdens bieden (staat al in Veilinghistorie)
      expect(htmlBieden).not.toContain('data-testid="topbar-contract-badge"');
      // Laatste slag hoort niet in de bovenbalk tijdens het bieden
      expect(htmlBieden).not.toContain('data-testid="toggle-laatste-slag-btn"');
    });

    it('3. Verbergt de balk Trainertoelichting volledig wanneer het Speler-profiel (inspectieModus === "off") actief is', () => {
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

  describe('Deel B.2: Weg met ruis, Voorkeuren-keuze voor Biedbox-weergave & beurtregel in Biedbox', () => {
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

    it('6. Biedbox-weergave is instelbaar in Voorkeuren (Automatisch, Altijd uitgeklapt, Altijd compact) en verbergt Aan de beurt: Zuid met invisible wanneer een andere speler aan de beurt is', () => {
      // Controleer Voorkeuren-modal opties
      const modalHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayerPreferencesModal
            preferences={DEFAULT_PREFERENCES}
            initieleTab="sortering"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(modalHtml).toContain('data-testid="biedbox-weergave-option-auto"');
      expect(modalHtml).toContain('data-testid="biedbox-weergave-option-uitgeklapt"');
      expect(modalHtml).toContain('data-testid="biedbox-weergave-option-compact"');

      // Automatisch: uitgeklapt op Desktop, compact op Tablet/Mobile
      const desktopAutoHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            mensPositie="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            isCompactLandscape={false}
            biedboxWeergave="auto"
          />
        </I18nProvider>
      );
      expect(desktopAutoHtml).not.toContain('data-testid="bidding-box-mode-toggle"');
      expect(desktopAutoHtml).not.toContain('data-testid="actief-biedsysteem-badge"');
      expect(desktopAutoHtml).not.toContain('data-testid="bidding-box-compact-rows"');

      // Wanneer Zuid aan de beurt is, is bidding-box-beurt-status zichtbaar (geen invisible)
      const beurtMatchZuid =
        desktopAutoHtml.match(/<span[^>]*data-testid="bidding-box-beurt-status"[^>]*>/)?.[0] ?? '';
      expect(beurtMatchZuid).toBeTruthy();
      expect(beurtMatchZuid).not.toContain('invisible');

      // Wanneer Noord aan de beurt is (en mensPositie="Zuid"), krijgt bidding-box-beurt-status class 'invisible'
      const desktopNoordBeurtHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Noord"
            mensPositie="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
          />
        </I18nProvider>
      );
      const beurtMatchNoord =
        desktopNoordBeurtHtml.match(/<span[^>]*data-testid="bidding-box-beurt-status"[^>]*>/)?.[0] ?? '';
      expect(beurtMatchNoord).toContain('invisible');

      // Altijd uitgeklapt forceert 7x5 matrix ook op Tablet/Mobile (isFloatingLaken={true})
      const mobileUitgeklaptHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            biedboxWeergave="uitgeklapt"
          />
        </I18nProvider>
      );
      expect(mobileUitgeklaptHtml).not.toContain('data-testid="bidding-box-compact-rows"');
      expect(mobileUitgeklaptHtml).toContain('7SA');

      // Altijd compact forceert 2-staps compacte rijen ook op Desktop (isFloatingLaken={false})
      const desktopCompactHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            biedboxWeergave="compact"
          />
        </I18nProvider>
      );
      expect(desktopCompactHtml).toContain('data-testid="bidding-box-compact-rows"');
    });
  });

  describe('Deel B.3: Veilinghistorie 50/50 & Consistente volgorde (Biedbox links, Veilinghistorie rechts)', () => {
    it('7. Houdt op Desktop, Tablet Landscape én Mobile Landscape exact dezelfde volgorde aan: Biedbox links, Veilinghistorie rechts', () => {
      for (const vp of [
        { naam: 'Desktop', width: 1440, height: 900 },
        { naam: 'Tablet Landscape', width: 1024, height: 768 },
        { naam: 'Mobile Landscape', width: 844, height: 390 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={vierHanden}
              initialBiedingen={[
                { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
                { type: BodType.Pas },
              ]}
              gever="Noord"
              autoStartVeiling={false}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        const posBiedControls = html.indexOf('data-testid="bidding-box-controls-column"');
        const posHistory = html.indexOf('data-testid="bidding-history-table"');
        expect(posBiedControls).toBeGreaterThan(-1);
        expect(posHistory).toBeGreaterThan(posBiedControls);
      }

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

      expect(mobileHistoryHtml).toContain('overflow-y-auto');
      expect(mobileHistoryHtml).toContain('table-fixed');
      expect(mobileHistoryHtml).toMatch(/\bh-(?:28|32|36|44|48|\[[0-9]+px\])/);
    });
  });

  describe('Deel B.4: Subtiele gouden beurt-indicatie op ZUID, ruime Desktop-kaarten & dynamische pasvorm zonder rechter overflow', () => {
    it('8. Hand van Zuid heeft geen groene Aan zet badge maar een gouden statuspuntje + warm goud label ZUID + subtiele ring wanneer Zuid aan de beurt is (en opacity-0 / gedempt bij andere speler)', () => {
      const htmlZuidAanBeurt = renderToStaticMarkup(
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

      const zuidBlok = htmlZuidAanBeurt.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(zuidBlok).not.toContain('Aan zet');
      expect(zuidBlok).not.toContain('data-testid="hand-aan-zet-indicator"');
      expect(zuidBlok).toContain('data-testid="hand-beurt-indicator"');
      expect(zuidBlok).toContain('opacity-100');
      expect(zuidBlok).toContain('text-amber-300 font-bold');
      expect(htmlZuidAanBeurt).toContain('ring-amber-400/50');

      // Wanneer Noord aan de beurt is: puntje opacity-0, label text-emerald-200/70, ring-transparent
      const htmlNoordAanBeurt = renderToStaticMarkup(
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
      const zuidBlokWacht = htmlNoordAanBeurt.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(zuidBlokWacht).toContain('data-testid="hand-beurt-indicator"');
      expect(zuidBlokWacht).toContain('opacity-0');
      expect(zuidBlokWacht).toContain('text-emerald-200/70');
      expect(htmlNoordAanBeurt).toContain('ring-transparent');
    });

    it('9. Desktop toont grotere kaarten (80x114px) gegroepeerd per kleur; Tablet Portrait & Mobile Portrait berekenen kaartbreedte en overlap proportioneel zodat alle 13 kaarten + 4 kleurgroepen binnen het scherm passen', () => {
      const htmlDesktop = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );
      expect(htmlDesktop).toContain('data-suit-group="schoppen"');
      expect(htmlDesktop).toContain('width:80px;height:114px');

      const berekenGegroepeerdeHandWaaier = (
        responsiveLayoutMod as unknown as {
          berekenGegroepeerdeHandWaaier?: (
            containerBreedtePx: number,
            aantalKaarten: number,
            aantalKleurGroepen: number,
            basisKaartBreedtePx: number,
            interSuitGapPx: number
          ) => {
            cardWidthPx: number;
            cardHeightPx: number;
            overlapMarginLeftPx: number;
            totaleRijBreedtePx: number;
          };
        }
      ).berekenGegroepeerdeHandWaaier;

      expect(typeof berekenGegroepeerdeHandWaaier).toBe('function');

      for (const scenario of [
        { naam: 'Small Mobile Portrait (360px)', availWidth: 316, maxCard: 54, gap: 6 },
        { naam: 'Mobile Portrait (390px)', availWidth: 346, maxCard: 56, gap: 6 },
        { naam: 'Tablet Portrait (768px)', availWidth: 712, maxCard: 68, gap: 10 },
        { naam: 'Mobile Landscape (844px)', availWidth: 796, maxCard: 36, gap: 8 },
        { naam: 'Tablet Landscape (1024px)', availWidth: 968, maxCard: 70, gap: 12 },
      ]) {
        const res = berekenGegroepeerdeHandWaaier!(
          scenario.availWidth,
          13,
          4,
          scenario.maxCard,
          scenario.gap
        );
        expect(res.totaleRijBreedtePx).toBeLessThanOrEqual(scenario.availWidth);
        expect(res.cardWidthPx).toBeGreaterThanOrEqual(32);
      }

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

      const htmlHandView = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={voorbeeldHand13} windrichting="Zuid" opEenRij={true} />
        </I18nProvider>
      );
      expect(htmlHandView).toContain('data-suit-group="schoppen"');
      expect(htmlHandView).not.toContain('13 kaarten');
      expect(htmlHandView).not.toContain('Aan zet');
    });

    it('10. Mobile Portrait gebruikt grid-cols-[minmax(0,1fr)] en w-full max-w-full min-w-0 zonder horizontale rechter-overflow; alle 5 viewports valideren zonder overlap', () => {
      const htmlMobilePortrait = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={vierHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );
      expect(htmlMobilePortrait).toContain('grid-cols-[minmax(0,1fr)]');
      expect(htmlMobilePortrait).toContain('w-full max-w-full');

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
