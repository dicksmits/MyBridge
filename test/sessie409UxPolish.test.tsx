import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';
import { DEFAULT_USER_PREFERENCES } from '../src/stores/userPreferencesStore';
import { getSuitColorClass } from '../src/utils/suitColors';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  BiddingBox,
  getDesktopBiedPaneelContainerClass,
} from '../src/ui/components/BiddingBox';
import {
  BRIDGE_KAART_HOOGTE_BREEDTE_RATIO,
  berekenDesktopSpeeltafelMaten,
  berekenEnkeleRijKaartWaaier,
  berekenGegroepeerdeHandWaaier,
  berekenSmartphoneSpeeltafelMaten,
  gebruikCompactBiedboxStandaard,
} from '../src/ui/responsiveLayout';
import { BiddingHistory, formatteerBod } from '../src/ui/components/BiddingHistory';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Card } from '../src/ui/Card';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

const VOORBEELD_HAND: Kaart[] = [
  maakKaart(Kleur.Schoppen, Rang.Aas),
  maakKaart(Kleur.Schoppen, Rang.Heer),
  maakKaart(Kleur.Harten, Rang.Vrouw),
  maakKaart(Kleur.Ruiten, Rang.Boer),
  maakKaart(Kleur.Klaveren, Rang.Tien),
];

const VOLLEDIGE_SLAG = [
  { speler: 'West' as const, kaart: maakKaart(Kleur.Schoppen, Rang.Boer) },
  { speler: 'Noord' as const, kaart: maakKaart(Kleur.Schoppen, Rang.Vrouw) },
  { speler: 'Oost' as const, kaart: maakKaart(Kleur.Schoppen, Rang.Heer) },
  { speler: 'Zuid' as const, kaart: maakKaart(Kleur.Schoppen, Rang.Aas) },
];

describe('Sessie 409 — UX-polish (biedscherm, speeltafel & systeemkaart-PDF)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Zet standaard biedboxPositie op "rechts" (veiling links, biedbox rechts) en kaartWeergaveModus op "overlappend"', () => {
    expect(DEFAULT_PREFERENCES.biedboxPositie).toBe('rechts');
    expect(DEFAULT_USER_PREFERENCES.biedboxPositie).toBe('rechts');
    expect(DEFAULT_PREFERENCES.kaartWeergaveModus).toBe('overlappend');
    expect(DEFAULT_USER_PREFERENCES.kaartWeergaveModus).toBe('overlappend');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          initialWeergave="standaard"
        />
      </I18nProvider>
    );
    const historyIdx = html.indexOf('data-testid="bidding-box-history-column"');
    const controlsIdx = html.indexOf('data-testid="bidding-box-controls-column"');
    expect(historyIdx).toBeGreaterThan(-1);
    expect(controlsIdx).toBeGreaterThan(-1);
    expect(historyIdx).toBeLessThan(controlsIdx);
    expect(html).toContain('data-testid="biedbox-wissel-positie-btn"');
  });

  it('2. Gebruikt verzadigder karmijnrood (#C81E1E) voor ♥/♦/X en bredere gebalanceerde biedpaneel-breedte', () => {
    expect(getSuitColorClass(Kleur.Harten, 'set1-2color')).toContain('#C81E1E');
    expect(getSuitColorClass(Kleur.Ruiten, 'set1-2color')).toContain('#C81E1E');
    expect(getSuitColorClass(Kleur.Ruiten, 'set2-4color')).toContain('text-amber-600');
    expect(formatteerBod({ type: BodType.Double }, 'set1-2color', 'nl').kleurCode).toContain(
      '#C81E1E'
    );

    expect(getDesktopBiedPaneelContainerClass(true)).toContain('max-w-[860px]');
    expect(getDesktopBiedPaneelContainerClass(false)).toContain('max-w-[940px]');

    const boxHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[{ type: BodType.Bod, niveau: 1, kleur: Kleur.Harten }]}
          aanDeBeurt="Oost"
          gever="Noord"
          onDoeBod={() => {}}
          initialWeergave="standaard"
        />
      </I18nProvider>
    );
    expect(boxHtml).toContain('text-[#C81E1E]');
    expect(boxHtml).toContain('bg-[#C81E1E]');

    const cardFallbackHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Card kaart={maakKaart(Kleur.Harten, Rang.Heer)} size="md" />
      </I18nProvider>
    );
    expect(cardFallbackHtml).toContain('text-[#C81E1E]');

    const historyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={[{ type: BodType.Bod, niveau: 1, kleur: Kleur.Harten }]}
          gever="Noord"
          aanDeBeurt="Oost"
        />
      </I18nProvider>
    );
    expect(historyHtml).toContain('text-[#C81E1E]');
  });

  it('3. Speeltafel toont standaard overlappende kaarten, contrastrijk slagvak en Enter/Spatie-hint bij volgende slag', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={VOLLEDIGE_SLAG}
          alleHanden={{
            Noord: VOORBEELD_HAND,
            Oost: VOORBEELD_HAND,
            Zuid: VOORBEELD_HAND,
            West: VOORBEELD_HAND,
          }}
          handSpeler={VOORBEELD_HAND}
          aanDeBeurt="Zuid"
          contract="4♠"
          troef={Kleur.Schoppen}
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          slagenStand={{ nz: 1, ow: 0 }}
          onVolgendeSlag={() => {}}
          onSpeelKaart={() => {}}
          toonDds={false}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-kaart-weergave="overlappend"');
    const windroosMatch = html.match(/<div[^>]*data-testid="windroos-slag"[^>]*>/)?.[0] ?? '';
    expect(windroosMatch).toContain('ring-1');
    expect(windroosMatch).toContain('bg-black/[0.08]');

    expect(html).toContain('data-testid="speeltafel-contract-kort"');
    expect(html).toContain('data-testid="laken-hoek-slagen-badge"');

    const volgendeBtnMatch =
      html.match(/<button[^>]*data-testid="volgende-slag-btn"[^>]*>/)?.[0] ?? '';
    expect(volgendeBtnMatch).toContain('aria-keyshortcuts="Enter Space"');
  });

  it('4. SysteemkaartPdfView start in "kort", heeft één groene hoofdknop, rustige selectiebox en alleen × sluiticoon', () => {
    const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <SysteemkaartPdfView profiel={blauw} onSluiten={() => {}} />
      </I18nProvider>
    );

    // Standaard korte versie
    expect(html).toContain('data-testid="systeemkaart-pdf-kort"');
    expect(html).not.toContain('data-testid="systeemkaart-pdf-uitgebreid"');

    // Rustige <select> in plaats van twee concurrerende groene knoppen
    expect(html).toContain('data-testid="select-pdf-variant"');
    expect(html).not.toContain('data-testid="btn-pdf-variant-kort"');
    expect(html).not.toContain('data-testid="btn-pdf-variant-uitgebreid"');

    // Exact één primaire groene actieknop in de print-werkbalk
    const groeneKnoppen = html.match(/<button[^>]*bg-\[#1E5631\][^>]*>/g) ?? [];
    expect(groeneKnoppen).toHaveLength(1);
    expect(groeneKnoppen[0]).toContain('data-testid="btn-uitvoeren-pdf-print"');

    // Compacte × sluitknop zonder losse "Close PDF preview" tekst
    expect(html).toContain('data-testid="btn-sluit-pdf-weergave"');
    expect(html).not.toContain('>Close PDF preview<');
    expect(html).not.toContain('>Sluit PDF-voorbeeld<');
    expect(html).not.toContain('Close PDF preview</button>');
    expect(html).not.toContain('Sluit PDF-voorbeeld</button>');

    // Geen rauwe onvertaalde i18n-sleutels in de samenvattingsstrook
    expect(html).not.toContain('systeemkaart.pdfEenOpeningenEnHogeKleuren');
    expect(html).not.toContain('systeemkaart.pdfVijfKaartHoogPrefix');
    // Geen dubbele dubbele-punten in PDF-weergave
    expect(html).not.toContain('Lavinthal on ruff::');
    expect(html).not.toContain('Smith echo vs NT::');
  });

  it('5. Biedt volledige NL/EN/FR sleutelpariteit voor de nieuwe systeemkaart-PDF sleutels (B16)', () => {
    const nlKeys = Object.keys(nlVertalingen.systeemkaart).sort();
    const enKeys = Object.keys(enVertalingen.systeemkaart ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.systeemkaart ?? {}).sort();

    expect(nlKeys).toEqual(enKeys);
    expect(nlKeys).toEqual(frKeys);

    expect(nlVertalingen.systeemkaart.pdfEenOpeningenEnHogeKleuren).toBeTruthy();
    expect(enVertalingen.systeemkaart?.pdfEenOpeningenEnHogeKleuren).toBeTruthy();
    expect(frVertalingen.systeemkaart?.pdfEenOpeningenEnHogeKleuren).toBeTruthy();

    expect(nlVertalingen.systeemkaart.pdfVijfKaartHoogPrefix).toContain('{waarde}');
    expect(enVertalingen.systeemkaart?.pdfVijfKaartHoogPrefix).toContain('{waarde}');
    expect(frVertalingen.systeemkaart?.pdfVijfKaartHoogPrefix).toContain('{waarde}');
  });

  it('6. Biedbox is standaard uitgeklapt zodra het scherm past, en veilinghistorie is bij uitgeklapte biedbox even hoog', () => {
    // Standaard uitgeklapt op gangbare laptop-/desktop-schermen (incl. 125% scaling)
    for (const [w, h] of [
      [1280, 720],
      [1440, 900],
      [1536, 740],
      [1536, 864],
      [1920, 960],
      [1920, 1080],
      [2560, 1320],
    ]) {
      expect(gebruikCompactBiedboxStandaard(w, h), `${w}x${h}`).toBe(false);
    }

    // Compact wanneer het scherm te smal of te laag is
    for (const [w, h] of [
      [1280, 600],
      [1024, 768],
      [768, 1024],
      [844, 390],
      [390, 844],
    ]) {
      expect(gebruikCompactBiedboxStandaard(w, h), `${w}x${h}`).toBe(true);
    }

    // Uitgeklapt: grid items-stretch en veilinghistorie vult exact de hoogte van de biedbox
    const expandedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          biedboxWeergave="auto"
          viewportBreedte={1536}
          viewportHoogte={740}
        />
      </I18nProvider>
    );
    expect(expandedHtml).not.toContain('data-testid="bidding-box-compact-rows"');
    const expandedGridTag =
      expandedHtml.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
    expect(expandedGridTag).toContain('items-stretch');

    const expandedHistoryColTag =
      expandedHtml.match(/<div[^>]*data-testid="bidding-box-history-column"[^>]*>/)?.[0] ?? '';
    expect(expandedHistoryColTag).toContain('self-stretch');
    expect(expandedHtml).toContain('lg:absolute lg:inset-0');

    const expandedScrollTag =
      expandedHtml.match(/<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/)?.[0] ?? '';
    expect(expandedScrollTag).toContain('flex-1');
    expect(expandedScrollTag).toContain('min-h-0');
    expect(expandedScrollTag).not.toContain('!h-36');
    expect(expandedScrollTag).not.toContain('!max-h-40');

    // Compact: blijft compact en items-start
    const compactHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          biedboxWeergave="compact"
          viewportBreedte={1536}
          viewportHoogte={740}
        />
      </I18nProvider>
    );
    expect(compactHtml).toContain('data-testid="bidding-box-compact-rows"');
    const compactGridTag =
      compactHtml.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
    expect(compactGridTag).toContain('items-start');
  });

  it('7. Biedbox en veilinghistorie gebruiken grotere, vettere en beter leesbare typografie', () => {
    const expandedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[
            { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten },
            { type: BodType.Pas },
          ]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          biedboxWeergave="uitgeklapt"
          viewportBreedte={1536}
          viewportHoogte={740}
        />
      </I18nProvider>
    );

    // Grotere en vettere kop + actieknoppen + biedmatrix
    expect(expandedHtml).toContain('text-sm sm:text-base font-bold tracking-tight');
    expect(expandedHtml).toContain('text-[clamp(0.875rem,0.95vw,1.0625rem)] leading-none uppercase tracking-wide');
    expect(expandedHtml).toContain('text-[clamp(0.9375rem,1.05vw,1.1875rem)]');

    // Grotere en vettere veilinghistorie (kolomkoppen + biedingen)
    const historyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={[
            { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen },
            { type: BodType.Double },
          ]}
          gever="Noord"
          aanDeBeurt="Zuid"
          fillHeight={true}
        />
      </I18nProvider>
    );
    expect(historyHtml).toContain('text-xs sm:text-sm tracking-wide');
    expect(historyHtml).toContain('font-extrabold text-[clamp(0.875rem,1vw,1.0625rem)]');
  });

  it('8. Kaartafmetingen volgen exact de natuurlijke bridge-kaartverhouding (348/224) zonder uitrekking in de breedte', () => {
    const svgRatio = 348 / 224;
    expect(BRIDGE_KAART_HOOGTE_BREEDTE_RATIO).toBeCloseTo(svgRatio, 4);

    // Desktop-viewports (spelen, bieden, compact bieden en OW-dummy)
    for (const [w, h] of [
      [1280, 720],
      [1440, 900],
      [1536, 864],
      [1920, 960],
      [1920, 1080],
      [2560, 1320],
    ]) {
      const m = berekenDesktopSpeeltafelMaten(w, h);
      expect(m.cardHeightPx / m.cardWidthPx, `play ${w}x${h}`).toBeGreaterThanOrEqual(svgRatio - 0.04);
      expect(m.cardHeightPx / m.cardWidthPx, `play ${w}x${h}`).toBeLessThanOrEqual(svgRatio + 0.04);
      expect(m.biddingCardHeightPx / m.biddingCardWidthPx, `bid ${w}x${h}`).toBeGreaterThanOrEqual(svgRatio - 0.04);
      expect(m.biddingCardHeightPx / m.biddingCardWidthPx, `bid ${w}x${h}`).toBeLessThanOrEqual(svgRatio + 0.04);
      expect(m.biddingCompactCardHeightPx / m.biddingCompactCardWidthPx, `bid-compact ${w}x${h}`).toBeGreaterThanOrEqual(svgRatio - 0.04);
      expect(m.biddingCompactCardHeightPx / m.biddingCompactCardWidthPx, `bid-compact ${w}x${h}`).toBeLessThanOrEqual(svgRatio + 0.04);
    }

    // Mobiel & tablet (zowel portrait als compact landscape)
    for (const [w, h] of [
      [390, 844],
      [768, 1024],
      [1024, 768],
      [844, 390],
    ]) {
      const sm = berekenSmartphoneSpeeltafelMaten({ width: w, height: h, heeftOpenZijHand: false });
      expect(sm.cardHeightPx / sm.cardWidthPx, `mobile ${w}x${h}`).toBeGreaterThanOrEqual(svgRatio - 0.06);
      expect(sm.cardHeightPx / sm.cardWidthPx, `mobile ${w}x${h}`).toBeLessThanOrEqual(svgRatio + 0.06);
    }

    // Waaiers
    const enkele = berekenEnkeleRijKaartWaaier(1000, 13, 80);
    expect(enkele.cardHeightPx / enkele.cardWidthPx).toBeCloseTo(svgRatio, 1);
    const gegroepeerd = berekenGegroepeerdeHandWaaier(1000, 13, 4, 80, 12);
    expect(gegroepeerd.cardHeightPx / gegroepeerd.cardWidthPx).toBeCloseTo(svgRatio, 1);

    // Standaard Card maten (zonder customDimensions) behouden hoogte maar geen te brede kaart
    const cardMdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Card kaart={maakKaart(Kleur.Schoppen, Rang.Aas)} size="md" />
      </I18nProvider>
    );
    expect(cardMdHtml).toContain('w-9 h-14');
    expect(cardMdHtml).not.toContain('w-10 h-14');
  });

  it('9. Veilinghistorie behoudt alert-markering (!), verbergt permanente alert-uitleg en toont alert-uitleg uitsluitend on-demand via tooltip', () => {
    const gealerteerdeTekst = 'Stayman: vraagt naar 4-kaart hoog';
    const historyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={[
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            {
              type: BodType.Bod,
              niveau: 2,
              kleur: BiedKleur.Klaveren,
              speler: 'south',
              alert: true,
              uitleg: gealerteerdeTekst,
            },
          ]}
          gever="Noord"
          aanDeBeurt="West"
          mensPositie="Zuid"
          isSpelVoltooid={true}
        />
      </I18nProvider>
    );

    // Alert-markering (!) blijft zichtbaar, groter/vetter en in sans-serif zodat het niet als "i" oogt
    const alertBadgeMatch =
      historyHtml.match(/<span[^>]*data-testid="bidding-history-alert-badge"[^>]*>/)?.[0] ?? '';
    expect(alertBadgeMatch).toContain('w-[18px] h-[18px]');
    expect(alertBadgeMatch).toContain('font-sans text-[13px] font-black leading-none');
    // Geen blijvende alert-tray of permanent zichtbare uitlegtekst onder de tabel
    expect(historyHtml).not.toContain('data-testid="bidding-alerts-tray"');
    expect(historyHtml).not.toContain(`>${gealerteerdeTekst}<`);
    // Wel beschikbaar als on-demand tooltip (title-attribuut) op het gealerteerde bod
    const alertButtonMatch =
      historyHtml.match(/<button[^>]*data-alert="true"[^>]*>/)?.[0] ?? '';
    expect(alertButtonMatch).toContain(gealerteerdeTekst);

    // Bij actief spel met wedstrijdregels=true blijft partner-alert (!) zichtbaar, maar privé-uitleg niet in tooltip
    const wedstrijdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={[
            {
              type: BodType.Bod,
              niveau: 2,
              kleur: Kleur.Klaveren,
              speler: 'north',
              alert: true,
              uitleg: gealerteerdeTekst,
            },
          ]}
          gever="Noord"
          aanDeBeurt="Oost"
          mensPositie="Zuid"
          isSpelVoltooid={false}
          wedstrijdregels={true}
        />
      </I18nProvider>
    );
    expect(wedstrijdHtml).toContain('data-testid="bidding-history-alert-badge"');
    expect(wedstrijdHtml).not.toContain('data-testid="bidding-alerts-tray"');
    expect(wedstrijdHtml).not.toContain(gealerteerdeTekst);
  });
});
