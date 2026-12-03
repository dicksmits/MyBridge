import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { GameTable } from '../src/ui/components/GameTable';
import { ResultaatSlagenOverzicht } from '../src/ui/components/ScoreScreen';
import { ClaimModal } from '../src/ui/components/ClaimModal';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { CompletedTrick } from '../src/types/gameHistory';
import { evalueerClaim, formatClaimToelichting } from '../src/engine/bridge/claimEngine';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function vindAlleTsBestanden(dir: string): string[] {
  const resultaat: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const volledig = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      resultaat.push(...vindAlleTsBestanden(volledig));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      resultaat.push(volledig);
    }
  }
  return resultaat;
}

const ROBOT_CLAIM_HANDEN = {
  West: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
  Oost: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
  Noord: [k(Kleur.Harten, Rang.Twee), k(Kleur.Harten, Rang.Drie), k(Kleur.Harten, Rang.Vier)],
  Zuid: [k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Boer)],
};

const VEILING_3SA_ZUID: Bid[] = [
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'south' },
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
      { speler: 'West', kaart: k(Kleur.Schoppen, Rang.Heer) },
      { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
      { speler: 'Oost', kaart: k(Kleur.Schoppen, Rang.Boer) },
      { speler: 'Zuid', kaart: k(Kleur.Schoppen, Rang.Aas) },
    ],
  },
  {
    slagNummer: 2,
    uitkomst: 'Zuid',
    winnaar: 'Noord',
    leadKleur: Kleur.Harten,
    troefKleur: Kleur.Harten,
    kaarten: [
      { speler: 'Zuid', kaart: k(Kleur.Harten, Rang.Tien) },
      { speler: 'West', kaart: k(Kleur.Harten, Rang.Twee) },
      { speler: 'Noord', kaart: k(Kleur.Harten, Rang.Aas) },
      { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Drie) },
    ],
  },
];

describe('Sessie 267 — Claim-flow & Resultaatscherm Verfijnen', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'off', analyseModus: 'speler' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'off',
      analyseModus: 'speler',
    });
  });

  describe('1. Robot-claim zonder kaart-overlap (niet-blokkerende dock onder de speeltafel)', () => {
    it('plaatst de robot-claim als rustige, lichte dock onder het speelveld zonder kaarten te bedekken op Desktop, Tablet en Mobile', () => {
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 390, height: 844 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={ROBOT_CLAIM_HANDEN}
              initialBiedingen={VEILING_3SA_ZUID}
              gever="Noord"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialSlagenStand={{ nz: 6, ow: 4 }}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        // Stage-wrapper blijft relative voor eventuele lokale overlays (zoals mobiele hint)
        const stageTag =
          html.match(/<div[^>]*data-testid="speeltafel-stage-wrapper"[^>]*>/)?.[0] ?? '';
        expect(stageTag).toContain('relative');

        // Robot-claim banner is op alle viewports (incl. Desktop) een niet-blokkerende, altijd zichtbare dock onder het speelveld (S292/292b)
        const bannerTag =
          html.match(/<div[^>]*data-testid="robot-claim-banner"[^>]*>/)?.[0] ?? '';
        expect(bannerTag).toContain('data-claim-layout="dock"');
        expect(bannerTag).toContain(
          vp.width >= 1280 ? 'data-viewport-pinned="sticky"' : 'data-viewport-pinned="flex"'
        );
        expect(bannerTag).toContain('bg-white/95');
        expect(bannerTag).not.toContain('bg-amber-950');
        expect(bannerTag).not.toContain('fixed');
        expect(bannerTag).not.toContain('absolute');
        expect(bannerTag).not.toContain('top-1/2');
        expect(html.indexOf('data-testid="robot-claim-banner"')).toBeGreaterThan(
          html.indexOf('data-testid="speeltafel-laken"')
        );
        expect(html).toContain('data-testid="topbar-robot-claim-indicator"');

        // Beide knoppen en tabular-nums aanwezig
        expect(html).toContain('Accepteer claim &amp; naar score');
        expect(html).toContain('Weiger &amp; speel uit');
        expect(html).toContain('tabular-nums');
      }
    });
  });

  describe('2. Slagenoverzicht op het Resultaatscherm met sterker visueel gewicht & contrast', () => {
    it('gebruikt een duidelijkere koprij, zebra-rijen, hoger tekstcontrast en heldere winnaarmarkering zonder layout-shift', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ResultaatSlagenOverzicht slagen={VOORBEELD_SLAGEN} />
        </I18nProvider>
      );

      const sectionTag =
        html.match(/<section[^>]*data-testid="resultaat-slagenoverzicht"[^>]*>/)?.[0] ?? '';
      expect(sectionTag).toContain('border-slate-300');
      expect(html).toContain('table-fixed');
      expect(html).toContain('tabular-nums');
      expect(html).toContain('bg-slate-100');
      expect(html).toContain('even:bg-slate-50');
      expect(html).toContain('bg-emerald-100/80');
      expect(html).toContain('ring-emerald-300');
      expect(html).toContain('Heer');
      expect(html).toContain('Vrouw');
      expect(html).toContain('Boer');
    });
  });

  describe('3. Vervanging van "adjudicator" door "scheidsrechter" / "arbiter"', () => {
    const waterdichteDeal: Deal = {
      north: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer)],
      south: [k(Kleur.Schoppen, Rang.Vrouw), k(Kleur.Schoppen, Rang.Boer)],
      east: [k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Zeven)],
      west: [k(Kleur.Schoppen, Rang.Vijf), k(Kleur.Schoppen, Rang.Vier)],
    };

    const twijfelDeal: Deal = {
      north: [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
      south: [k(Kleur.Schoppen, Rang.Boer), k(Kleur.Schoppen, Rang.Tien)],
      east: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Negen)],
      west: [k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Zeven)],
    };

    it('gebruikt DDS-scheidsrechter (NL), DDS arbiter (EN) en arbitre DDS (FR) zonder enig voorkomen van adjudicator', () => {
      const goedgekeurdNl = evalueerClaim({
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 8, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: waterdichteDeal,
        taal: 'nl',
      });
      expect(goedgekeurdNl.toelichting).toContain('DDS-scheidsrechter');
      expect(goedgekeurdNl.toelichting.toLowerCase()).not.toContain('adjudicator');

      const goedgekeurdEn = formatClaimToelichting(goedgekeurdNl, 2, 'en');
      expect(goedgekeurdEn).toContain('DDS arbiter');
      expect(goedgekeurdEn.toLowerCase()).not.toContain('adjudicator');

      const goedgekeurdFr = formatClaimToelichting(goedgekeurdNl, 2, 'fr');
      expect(goedgekeurdFr).toContain('arbitre DDS');
      expect(goedgekeurdFr.toLowerCase()).not.toContain('adjudicator');

      const afgewezenNl = evalueerClaim({
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: twijfelDeal,
        taal: 'nl',
      });
      expect(afgewezenNl.toelichting).toContain('DDS-scheidsrechter');
      expect(afgewezenNl.toelichting.toLowerCase()).not.toContain('adjudicator');

      const afgewezenEn = formatClaimToelichting(afgewezenNl, 2, 'en');
      expect(afgewezenEn).toContain('DDS arbiter');
      expect(afgewezenEn.toLowerCase()).not.toContain('adjudicator');
    });

    it('bevat nergens in src/ nog het woord "adjudicator"', () => {
      const srcDir = path.resolve(process.cwd(), 'src');
      const bestanden = vindAlleTsBestanden(srcDir);
      const treffers: string[] = [];
      for (const bestand of bestanden) {
        const inhoud = fs.readFileSync(bestand, 'utf8');
        if (/adjudicator/i.test(inhoud)) {
          treffers.push(path.relative(process.cwd(), bestand));
        }
      }
      expect(treffers).toEqual([]);
    });
  });

  describe('4. Verfijning Slagen claimen-modal (geen gele Speeltafel-badge & strakke slider-labels)', () => {
    it('verwijdert de losse gele badge naast de titel en toont rustige, strakke slider-labels in NL, EN en FR', () => {
      const checks: Array<{
        taal: 'nl' | 'en' | 'fr';
        verbodenBadge: string;
        linksLabel: string;
        rechtsLabel: string;
        verbodenMidden: string;
      }> = [
        {
          taal: 'nl',
          verbodenBadge: 'Speeltafel',
          linksLabel: '0 (Afstaan)',
          rechtsLabel: '4 (Alles)',
          verbodenMidden: '0 t/m 4',
        },
        {
          taal: 'en',
          verbodenBadge: 'Play Table',
          linksLabel: '0 (None)',
          rechtsLabel: '4 (All)',
          verbodenMidden: '0 to 4',
        },
        {
          taal: 'fr',
          verbodenBadge: 'Table de jeu',
          linksLabel: '0 (Aucune)',
          rechtsLabel: '4 (Toutes)',
          verbodenMidden: '0 à 4',
        },
      ];

      for (const c of checks) {
        stelActieveTaalIn(c.taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={c.taal}>
            <ClaimModal
              isOpen={true}
              onClose={() => {}}
              resterendeSlagenAantal={4}
              onSubmitClaim={() => {}}
            />
          </I18nProvider>
        );

        expect(html).not.toContain(c.verbodenBadge);
        expect(html).not.toContain('bg-amber-100');
        expect(html).toContain('data-testid="claim-slider-labels"');
        const sliderLabelsBlok =
          html.split('data-testid="claim-slider-labels"')[1]?.split('</div>')[0] ?? '';
        expect(sliderLabelsBlok).toContain(c.linksLabel);
        expect(sliderLabelsBlok).toContain(c.rechtsLabel);
        expect(sliderLabelsBlok).not.toContain(c.verbodenMidden);
      }
    });
  });

  describe('5. Documentatie & sessieversie (Grondregel B8 & B17)', () => {
    it('documenteert de claim-flow en resultaatverfijningen in docs/ui-standaard.md en zet versie op Alpha 0.267', () => {
      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf8'
      );
      expect(uiStandaard.toLowerCase()).toContain('robot-claim');
      expect(uiStandaard).toContain('scheidsrechter');
      expect(APP_SESSION).toBeGreaterThanOrEqual(267);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
