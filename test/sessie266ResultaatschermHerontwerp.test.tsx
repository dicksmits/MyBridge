import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { GameTable } from '../src/ui/components/GameTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import type { CompletedTrick } from '../src/types/gameHistory';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

const CONTRACT_4H_ZUID: FinalContract = {
  level: 4,
  suit: 'hearts',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
};

const BIEDINGEN_4H_ZUID: Bid[] = [
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

const VOORBEELD_SLAGEN: CompletedTrick[] = [
  {
    slagNummer: 1,
    uitkomst: 'West',
    winnaar: 'Zuid',
    leadKleur: Kleur.Schoppen,
    troefKleur: Kleur.Harten,
    kaarten: [
      { speler: 'West', kaart: maakKaart(Kleur.Schoppen, Rang.Heer) },
      { speler: 'Noord', kaart: maakKaart(Kleur.Schoppen, Rang.Vrouw) },
      { speler: 'Oost', kaart: maakKaart(Kleur.Schoppen, Rang.Boer) },
      { speler: 'Zuid', kaart: maakKaart(Kleur.Schoppen, Rang.Aas) },
    ],
  },
  {
    slagNummer: 2,
    uitkomst: 'Zuid',
    winnaar: 'Noord',
    leadKleur: Kleur.Harten,
    troefKleur: Kleur.Harten,
    kaarten: [
      { speler: 'Zuid', kaart: maakKaart(Kleur.Harten, Rang.Tien) },
      { speler: 'West', kaart: maakKaart(Kleur.Harten, Rang.Twee) },
      { speler: 'Noord', kaart: maakKaart(Kleur.Harten, Rang.Aas) },
      { speler: 'Oost', kaart: maakKaart(Kleur.Harten, Rang.Drie) },
    ],
  },
];

const LEGE_HANDEN = {
  Noord: [] as Card[],
  Oost: [] as Card[],
  Zuid: [] as Card[],
  West: [] as Card[],
};

describe('Sessie 266 — Herontwerp Resultaatscherm (Licht Thema, Rolbewust Slagenoverzicht & i18n)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'off', analyseModus: 'speler' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'off',
      analyseModus: 'speler',
    });
  });

  describe('1. Licht, rustig thema & opgeschoonde balken', () => {
    it('rendert ScoreScreen als lichte kaart (bg-white, subtiele rand, tabular-nums) met Spel, Contract, Kwetsbaar, Slagen en Score', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ScoreScreen
            contract={CONTRACT_4H_ZUID}
            tricksMade={10}
            vulnerability="NS"
            boardNumber={7}
            isSpelerProfiel={true}
            onNieuwSpel={() => {}}
            onBekijkAnalyse={() => {}}
          />
        </I18nProvider>
      );

      const containerTag = html.match(/<div[^>]*data-testid="scorescreen-container"[^>]*>/)?.[0] ?? '';
      expect(containerTag).toContain('bg-white');
      expect(containerTag).toContain('border-slate-200');
      expect(containerTag).not.toMatch(/(?:^|\s)bg-slate-900(?:\s|")/);

      // Kernlabels in het Nederlands + tabular-nums voor Zero Layout Shift
      expect(html).toContain('Spel');
      expect(html).toContain('#7');
      expect(html).toContain('Contract');
      expect(html).toContain('Kwetsbaar');
      expect(html).toContain('Slagen');
      expect(html).toContain('Score');
      expect(html).toContain('tabular-nums');
    });

    it('verbergt de overbodige "Bekijk resultaat" / "View result" knop in de bovenbalk zodra het resultaatscherm actief is', () => {
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 390, height: 844 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="en">
            <GameTable
              initialHanden={LEGE_HANDEN}
              initialBiedingen={BIEDINGEN_4H_ZUID}
              gever="Zuid"
              boardNumber={4}
              vulnerability="NS"
              autoStartVeiling={false}
              initialFinalContract={CONTRACT_4H_ZUID}
              initialSlagenStand={{ nz: 10, ow: 3 }}
              initialResultaatGeopend={true}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        const topbarBlok =
          html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="scorescreen-container"')[0] ??
          html.split('data-testid="speeltafel-compact-topbar"')[1] ??
          '';

        expect(topbarBlok).not.toContain('data-testid="bekijk-resultaat-btn"');
        expect(topbarBlok).not.toContain('View result');
      }
    });

    it('integreert een geaccepteerde claim rustig in het kopblok van het resultaat en verwijdert de losse groene Claim Accepted-banner onderaan', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={LEGE_HANDEN}
            initialBiedingen={BIEDINGEN_4H_ZUID}
            gever="Zuid"
            boardNumber={3}
            vulnerability="None"
            autoStartVeiling={false}
            initialFinalContract={CONTRACT_4H_ZUID}
            initialSlagenStand={{ nz: 11, ow: 2 }}
            initialResultaatGeopend={true}
            initialClaimMelding={{
              isGoedgekeurd: true,
              claimendeSpeler: 'south',
              geclaimdeSlagen: 3,
              geaccepteerdeSlagen: 3,
              ddsGarandeertSlagen: 3,
              resterendeSlagen: 3,
              reden: 'watertight_claim',
              eindSlagenNs: 11,
              eindSlagenEw: 2,
              toelichting: 'Alle overige 3 slagen zijn gegarandeerd.',
            }}
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="scorescreen-claim-status"');
      expect(html).toContain('Claim geaccepteerd');
      expect(html).not.toContain('data-testid="claim-adjudication-banner"');
    });
  });

  describe('2. Rolbewust rechterpaneel (Speler vs. Trainer/Developer)', () => {
    it('toont in het Speler-profiel een rustig Slagenoverzicht zonder rol-kiezers, sub-tabs of DDS, met onderaan alleen Nieuw Spel en Analyse', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={LEGE_HANDEN}
            initialBiedingen={BIEDINGEN_4H_ZUID}
            gever="Zuid"
            boardNumber={5}
            vulnerability="EW"
            autoStartVeiling={false}
            initialFinalContract={CONTRACT_4H_ZUID}
            initialSlagenStand={{ nz: 10, ow: 3 }}
            initialResultaatGeopend={true}
            initialCompletedSlagen={VOORBEELD_SLAGEN}
            onBekijkAnalyse={() => {}}
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="scorescreen-container"');
      expect(html).toContain('data-testid="resultaat-slagenoverzicht"');
      expect(html).toContain('Slagenoverzicht');

      // Geen drukke AnalyseSidebar, rol-kiezers, sub-tabs of DDS op het resultaatscherm in Speler-profiel
      expect(html).not.toContain('data-testid="analyse-sidebar"');
      expect(html).not.toContain('data-testid="sidebar-mode-trainer"');
      expect(html).not.toContain('data-testid="sidebar-mode-developer"');
      expect(html).not.toContain('data-testid="sidebar-tab-bidding"');
      expect(html).not.toContain('data-testid="sidebar-tab-overview"');

      // Onderaan op ScoreScreen in Speler-profiel alleen Nieuw Spel en Analyse (geen Bekijk laatste slag)
      const scoreBlok =
        html.split('data-testid="scorescreen-container"')[1]?.split('data-testid="resultaat-slagenoverzicht"')[0] ??
        '';
      expect(scoreBlok).toContain('Nieuw Spel');
      expect(scoreBlok).toContain('Analyse');
      expect(scoreBlok).not.toContain('data-testid="bekijk-laatste-slag-btn"');

      // Slagenoverzicht bevat vaste tabel-layout, tabular-nums, uitkomst, winnaar en Nederlandse honneurs (Heer, Vrouw, Boer)
      const slagenBlok = html.split('data-testid="resultaat-slagenoverzicht"')[1] ?? '';
      expect(slagenBlok).toContain('table-fixed');
      expect(slagenBlok).toContain('tabular-nums');
      expect(slagenBlok).toContain('♠');
      expect(slagenBlok).toContain('♥');
      expect(slagenBlok).toContain('Heer');
      expect(slagenBlok).toContain('Vrouw');
      expect(slagenBlok).toContain('Boer');
    });

    it('behoudt in het Trainer- en Developer-profiel het volledige AnalyseSidebar-paneel met extra analyse-, bied- en inspectiedetails', () => {
      for (const modus of ['trainer', 'developer'] as const) {
        savePreferences({
          ...DEFAULT_PREFERENCES,
          inspectieModus: modus,
          analyseModus: modus,
        });
        userPreferencesStore.werkVoorkeurenBij({
          ...DEFAULT_PREFERENCES,
          inspectieModus: modus,
          analyseModus: modus,
        });

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={LEGE_HANDEN}
              initialBiedingen={BIEDINGEN_4H_ZUID}
              gever="Zuid"
              boardNumber={5}
              vulnerability="EW"
              autoStartVeiling={false}
              initialFinalContract={CONTRACT_4H_ZUID}
              initialSlagenStand={{ nz: 10, ow: 3 }}
              initialResultaatGeopend={true}
              initialCompletedSlagen={VOORBEELD_SLAGEN}
              onBekijkAnalyse={() => {}}
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="scorescreen-container"');
        expect(html).toContain('data-testid="analyse-sidebar"');
        expect(html).not.toContain('data-testid="resultaat-slagenoverzicht"');
      }
    });
  });

  describe('3. Volledige meertaligheid (NL / EN / FR) op Resultaatscherm & Slagenoverzicht', () => {
    it('vertaalt alle nieuwe labels en slagenoverzicht-termen correct in NL, EN en FR', () => {
      const checks: Array<{
        taal: 'nl' | 'en' | 'fr';
        slagenTitel: string;
        nieuwSpel: string;
        analyse: string;
        claimLabel: string;
        honneurs: string[];
      }> = [
        {
          taal: 'nl',
          slagenTitel: 'Slagenoverzicht',
          nieuwSpel: 'Nieuw Spel',
          analyse: 'Analyse',
          claimLabel: 'Claim geaccepteerd',
          honneurs: ['Heer', 'Vrouw', 'Boer'],
        },
        {
          taal: 'en',
          slagenTitel: 'Trick Summary',
          nieuwSpel: 'New Deal',
          analyse: 'Analysis',
          claimLabel: 'Claim accepted',
          honneurs: ['King', 'Queen', 'Jack'],
        },
        {
          taal: 'fr',
          slagenTitel: 'Résumé des levées',
          nieuwSpel: 'Nouvelle donne',
          analyse: 'Analyse',
          claimLabel: 'Tablée acceptée',
          honneurs: ['Roi', 'Dame', 'Valet'],
        },
      ];

      for (const c of checks) {
        stelActieveTaalIn(c.taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={c.taal}>
            <GameTable
              initialHanden={LEGE_HANDEN}
              initialBiedingen={BIEDINGEN_4H_ZUID}
              gever="Zuid"
              boardNumber={2}
              vulnerability="All"
              autoStartVeiling={false}
              initialFinalContract={CONTRACT_4H_ZUID}
              initialSlagenStand={{ nz: 10, ow: 3 }}
              initialResultaatGeopend={true}
              initialCompletedSlagen={VOORBEELD_SLAGEN}
              initialClaimMelding={{
                isGoedgekeurd: true,
                claimendeSpeler: 'south',
                geclaimdeSlagen: 2,
                geaccepteerdeSlagen: 2,
                ddsGarandeertSlagen: 2,
                resterendeSlagen: 2,
                reden: 'watertight_claim',
                eindSlagenNs: 10,
                eindSlagenEw: 3,
                toelichting: 'OK',
              }}
              onBekijkAnalyse={() => {}}
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        expect(html).toContain(c.slagenTitel);
        expect(html).toContain(c.nieuwSpel);
        expect(html).toContain(c.analyse);
        expect(html).toContain(c.claimLabel);
        for (const h of c.honneurs) {
          expect(html).toContain(h);
        }
      }
    });
  });

  describe('4. Documentatie & sessieversie (Grondregel B8 & B17)', () => {
    it('documenteert de Resultaatscherm-standaard in docs/ui-standaard.md en zet versie op Alpha 0.266', () => {
      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf8'
      );
      expect(uiStandaard).toContain('Resultaatscherm');
      expect(uiStandaard).toContain('Slagenoverzicht');
      expect(APP_SESSION).toBeGreaterThanOrEqual(266);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
