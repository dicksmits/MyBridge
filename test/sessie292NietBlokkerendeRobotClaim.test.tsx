import { beforeEach, describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { ClaimModal } from '../src/ui/components/ClaimModal';
import { berekenDesktopSpeeltafelMaten } from '../src/ui/responsiveLayout';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

const ROBOT_CLAIM_HANDEN = {
  West: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
  Oost: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
  Noord: [k(Kleur.Harten, Rang.Twee), k(Kleur.Harten, Rang.Drie), k(Kleur.Harten, Rang.Vier)],
  Zuid: [k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Boer)],
};

const GEEN_CLAIM_HANDEN = {
  West: [k(Kleur.Schoppen, Rang.Vier), k(Kleur.Harten, Rang.Vijf), k(Kleur.Ruiten, Rang.Zes)],
  Oost: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
  Noord: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Harten, Rang.Heer), k(Kleur.Ruiten, Rang.Aas)],
  Zuid: [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Harten, Rang.Aas), k(Kleur.Ruiten, Rang.Heer)],
};

const VEILING_3SA_ZUID: Bid[] = [
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

describe('Sessie 292 — Niet-blokkerende robot-claimweergave (viewport-zichtbare dock + topbar-indicator)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'off', analyseModus: 'speler' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'off',
      analyseModus: 'speler',
    });
  });

  it('1. plaatst robot-claim-banner als niet-blokkerende, altijd zichtbare dock onder het speelveld op Desktop, Electron, Tablet en Mobile', () => {
    const viewports = [
      { width: 1440, height: 900, verwachtPinned: 'sticky' },
      { width: 1280, height: 760, verwachtPinned: 'sticky' },
      { width: 1024, height: 680, verwachtPinned: 'flex' },
      { width: 768, height: 1024, verwachtPinned: 'flex' },
      { width: 844, height: 390, verwachtPinned: 'flex' },
      { width: 390, height: 844, verwachtPinned: 'flex' },
    ];

    for (const vp of viewports) {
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

      const bannerTag =
        html.match(/<div[^>]*data-testid="robot-claim-banner"[^>]*>/)?.[0] ?? '';
      expect(bannerTag).toContain('data-claim-layout="dock"');
      expect(bannerTag).toContain(`data-viewport-pinned="${vp.verwachtPinned}"`);
      expect(bannerTag).toContain('bg-white/95');
      expect(bannerTag).not.toContain('fixed');
      expect(bannerTag).not.toContain('absolute');
      expect(bannerTag).not.toContain('top-1/2');
      expect(bannerTag).not.toContain('-translate-y-1/2');
      expect(bannerTag).not.toContain('inset-0');

      if (vp.verwachtPinned === 'sticky') {
        expect(bannerTag).toContain('sticky');
        expect(bannerTag).toContain('bottom-2');
        expect(bannerTag).toContain('z-30');
      }

      // Laken markeert actieve robotclaim zodat CSS & desktop-schaling ruimte reserveren voor de dock
      const lakenTag =
        html.match(/<div[^>]*data-testid="speeltafel-laken"[^>]*>/)?.[0] ?? '';
      expect(lakenTag).toContain('data-robot-claim-actief="true"');

      // De claim-dock staat NA het groene speellaken in de DOM zodat hij nooit over het laken ligt
      const lakenIdx = html.indexOf('data-testid="speeltafel-laken"');
      const bannerIdx = html.indexOf('data-testid="robot-claim-banner"');
      expect(lakenIdx).toBeGreaterThan(-1);
      expect(bannerIdx).toBeGreaterThan(lakenIdx);

      // Zichtbare status-indicator in de 42px bovenbalk (vóór het laken)
      const topbarIndicatorIdx = html.indexOf('data-testid="topbar-robot-claim-indicator"');
      expect(topbarIndicatorIdx).toBeGreaterThan(-1);
      expect(topbarIndicatorIdx).toBeLessThan(lakenIdx);

      // Alle 4 handen liggen open op tafel en beide actieknoppen + tabular-nums zijn aanwezig
      expect(html).not.toContain('data-testid="dichte-kaart"');
      expect(html).toContain('data-testid="weiger-robot-claim-btn"');
      expect(html).toContain('data-testid="accepteer-robot-claim-btn"');
      expect(html).toContain('tabular-nums');
    }
  });

  it('2. rendert de niet-blokkerende robot-claim dock én topbar-indicator volledig drietalig (NL, EN, FR) met topkaarten en eindstand', () => {
    const verwachtingen = [
      {
        taal: 'nl' as const,
        topbarKort: 'Claim: West (3 slagen)',
        titel: 'Robot West claimt de resterende 3 slagen',
        weiger: 'Weiger &amp; speel uit',
        accepteer: 'Accepteer claim &amp; naar score',
        eindstand: 'Geclaimde eindstand: NZ 6 slagen · OW 7 slagen',
      },
      {
        taal: 'en' as const,
        topbarKort: 'Claim: West (3 tricks)',
        titel: 'Robot West claims the remaining 3 tricks',
        weiger: 'Reject &amp; play on',
        accepteer: 'Accept claim &amp; view score',
        eindstand: 'Claimed final score: NS 6 tricks · EW 7 tricks',
      },
      {
        taal: 'fr' as const,
        topbarKort: 'Réclamation : Ouest (3 levées)',
        titel: 'Robot Ouest réclame les 3 levées restantes',
        weiger: 'Refuser &amp; jouer',
        accepteer: 'Accepter &amp; voir le score',
        eindstand: 'Score final réclamé : NS 6 levées · EO 7 levées',
      },
    ];

    for (const v of verwachtingen) {
      stelActieveTaalIn(v.taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={v.taal}>
          <GameTable
            initialHanden={ROBOT_CLAIM_HANDEN}
            initialBiedingen={VEILING_3SA_ZUID}
            gever="Noord"
            mensPositie="Zuid"
            autoStartVeiling={false}
            initialSlagenStand={{ nz: 6, ow: 4 }}
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="topbar-robot-claim-indicator"');
      expect(html).toContain(v.topbarKort);
      expect(html).toContain(v.titel);
      expect(html).toContain(v.weiger);
      expect(html).toContain(v.accepteer);
      expect(html).toContain(v.eindstand);
    }
  });

  it('3. laat de handmatige ClaimModal ongewijzigd en volledig werkend', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ClaimModal
          isOpen={true}
          onClose={() => {}}
          resterendeSlagenAantal={4}
          onSubmitClaim={() => {}}
          contract="3SA"
        />
      </I18nProvider>
    );

    expect(html).toContain('fixed inset-0');
    expect(html).toContain('data-testid="claim-slider"');
    expect(html).toContain('data-testid="dien-claim-in-btn"');
  });

  it('4. reserveert via berekenDesktopSpeeltafelMaten (extraOnderRuimtePx) ruimte onder het laken zodat tafel + robot-claim-dock samen in het desktop/Electron-viewport passen', () => {
    const zonderClaim1440 = berekenDesktopSpeeltafelMaten(1440, 900, {
      renderedInsideGameTable: true,
    });
    const metClaim1440 = berekenDesktopSpeeltafelMaten(1440, 900, {
      renderedInsideGameTable: true,
      extraOnderRuimtePx: 96,
    });

    // Zonder claim blijft de volle 128px-kaarthoogte op 1440x900 behouden
    expect(zonderClaim1440.cardHeightPx).toBe(128);
    // Sessie 410: door verborgen footer en xl:h-8 subbalk schakelt 1440x900+96px dock naar compact laken-chroom,
    // waardoor volle 128px-kaarten samen met de 96px dock nog steeds binnen 900px passen (<= 900)
    expect(metClaim1440.isCompactDesktop).toBe(true);
    expect(metClaim1440.cardHeightPx).toBeLessThanOrEqual(zonderClaim1440.cardHeightPx);
    expect(metClaim1440.cardHeightPx).toBeGreaterThanOrEqual(96);
    expect(metClaim1440.geschatteTotaleHoogtePx).toBeLessThanOrEqual(900);

    // Ook op 1536x864 (1920x1080 @ 125% schaling) passen alle 4 open handen + dock binnen 864px
    const metClaim864 = berekenDesktopSpeeltafelMaten(1536, 864, {
      renderedInsideGameTable: true,
      extraOnderRuimtePx: 96,
    });
    expect(metClaim864.geschatteTotaleHoogtePx).toBeLessThanOrEqual(864);
    expect(metClaim864.cardHeightPx).toBeGreaterThanOrEqual(90);
  });

  it('5. toont géén topbar-robot-claim-indicator of data-robot-claim-actief wanneer er geen actieve robotclaim is', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={GEEN_CLAIM_HANDEN}
          initialBiedingen={VEILING_3SA_ZUID}
          gever="Noord"
          mensPositie="Zuid"
          autoStartVeiling={false}
          initialSlagenStand={{ nz: 6, ow: 4 }}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );

    expect(html).not.toContain('data-testid="topbar-robot-claim-indicator"');
    expect(html).not.toContain('data-testid="robot-claim-banner"');
    expect(html).not.toContain('data-robot-claim-actief="true"');
  });
});

