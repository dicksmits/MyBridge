import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  BiddingHistory,
  bepaalBodRol,
  magBodUitlegTonenInBiedscherm,
  magAlertUitlegTonenInBiedscherm,
} from '../src/ui/components/BiddingHistory';
import { BiddingBox, bouwBodUitlegPopoverData } from '../src/ui/components/BiddingBox';
import { BiddingAnalysisModal } from '../src/ui/components/BiddingAnalysisModal';
import { GameTable } from '../src/ui/components/GameTable';
import { genereerBiedAnalyse } from '../src/engine/biddingAnalysis';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';
import { BodType, Kleur as BiedKleur, type Bid, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import type { BiddingTrace } from '../src/engine/bridge/tracing';

function maakStandaardHand(extraKaarten: Array<[Kleur, Rang]>): Hand {
  return extraKaarten.map(([kleur, rang]) => ({ kleur, rang }));
}

const voorbeeldHanden: Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand> = {
  Noord: maakStandaardHand([
    [Kleur.Schoppen, Rang.Aas],
    [Kleur.Schoppen, Rang.Vrouw],
    [Kleur.Schoppen, Rang.Drie],
    [Kleur.Harten, Rang.Heer],
    [Kleur.Harten, Rang.Boer],
    [Kleur.Harten, Rang.Zeven],
    [Kleur.Ruiten, Rang.Aas],
    [Kleur.Ruiten, Rang.Tien],
    [Kleur.Ruiten, Rang.Vier],
    [Kleur.Klaveren, Rang.Heer],
    [Kleur.Klaveren, Rang.Vrouw],
    [Kleur.Klaveren, Rang.Vijf],
    [Kleur.Klaveren, Rang.Twee],
  ]),
  Oost: maakStandaardHand([
    [Kleur.Schoppen, Rang.Heer],
    [Kleur.Schoppen, Rang.Tien],
    [Kleur.Schoppen, Rang.Twee],
    [Kleur.Harten, Rang.Aas],
    [Kleur.Harten, Rang.Vrouw],
    [Kleur.Harten, Rang.Acht],
    [Kleur.Harten, Rang.Vijf],
    [Kleur.Harten, Rang.Drie],
    [Kleur.Ruiten, Rang.Vrouw],
    [Kleur.Ruiten, Rang.Zes],
    [Kleur.Klaveren, Rang.Boer],
    [Kleur.Klaveren, Rang.Negen],
    [Kleur.Klaveren, Rang.Drie],
  ]),
  Zuid: maakStandaardHand([
    [Kleur.Schoppen, Rang.Boer],
    [Kleur.Schoppen, Rang.Negen],
    [Kleur.Schoppen, Rang.Zes],
    [Kleur.Schoppen, Rang.Vier],
    [Kleur.Harten, Rang.Tien],
    [Kleur.Harten, Rang.Vier],
    [Kleur.Ruiten, Rang.Heer],
    [Kleur.Ruiten, Rang.Boer],
    [Kleur.Ruiten, Rang.Acht],
    [Kleur.Ruiten, Rang.Drie],
    [Kleur.Klaveren, Rang.Aas],
    [Kleur.Klaveren, Rang.Acht],
    [Kleur.Klaveren, Rang.Vier],
  ]),
  West: maakStandaardHand([
    [Kleur.Schoppen, Rang.Acht],
    [Kleur.Schoppen, Rang.Zeven],
    [Kleur.Schoppen, Rang.Vijf],
    [Kleur.Harten, Rang.Negen],
    [Kleur.Harten, Rang.Zes],
    [Kleur.Harten, Rang.Twee],
    [Kleur.Ruiten, Rang.Negen],
    [Kleur.Ruiten, Rang.Zeven],
    [Kleur.Ruiten, Rang.Vijf],
    [Kleur.Ruiten, Rang.Twee],
    [Kleur.Klaveren, Rang.Tien],
    [Kleur.Klaveren, Rang.Zeven],
    [Kleur.Klaveren, Rang.Zes],
  ]),
};

const partnerTrace1SA: BiddingTrace = {
  seat: 'North',
  vulnerability: 'None',
  dealer: 'North',
  biddingPhase: 'opening',
  handEvaluation: {
    hcp: 16,
    distributionPoints: 0,
    totalPoints: 16,
    zarPoints: 30,
    playTricks: 6,
    distribution: [3, 3, 3, 4],
    longestSuitLength: 4,
    hasStopperInOpponentSuit: true,
  },
  auctionHistory: [],
  consideredRules: [],
  selectedBid: {
    bid: '1SA',
    triggeringRuleId: 'opening-1sa-15-17',
    triggeringRuleName: '1SA Opening (15-17 HCP)',
    familieNaam: '1SA-Behandeling',
    humanExplanation: '15-17 HCP, gebalanceerde verdeling',
    alert: false,
  },
  rejectedAlternativeBids: [],
  systeemId: 'nbb-biedermeijer-groen',
  systeemNaam: 'NBB Biedermeijer Groen',
  isCustomSysteem: false,
};

const veilingMetPartnerEnTegenstander: Bid[] = [
  {
    type: BodType.Bod,
    niveau: 1,
    kleur: BiedKleur.SansAtout,
    speler: 'north',
    uitleg: '15-17 HCP, gebalanceerde verdeling',
    trace: partnerTrace1SA,
  },
  {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
    speler: 'east',
    alert: true,
    uitleg: 'Landy 2♥: 5+ kaart harten en 4+ nevenkleur (10-15 HCP)',
  },
];

const veilingMetGealerteerdePartner: Bid[] = [
  {
    type: BodType.Bod,
    niveau: 1,
    kleur: BiedKleur.SansAtout,
    speler: 'north',
  },
  {
    type: BodType.Pas,
    speler: 'east',
  },
  {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Klaveren,
    speler: 'south',
    alert: true,
    uitleg: 'Stayman 2♣: vraagt naar 4-kaart hoog',
  },
  {
    type: BodType.Pas,
    speler: 'west',
  },
  {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Ruiten,
    speler: 'north',
    alert: true,
    uitleg: '2♦ antwoord op Stayman: ontkent 4-kaart ♥ of ♠ (15-17 HCP)',
  },
];

describe('Sessie 384 — Bieduitleg van robotpartner zichtbaar in oefenmodus (wedstrijdmodus UIT) en verborgen bij wedstrijdmodus AAN (NL / EN / FR)', () => {
  const oorspronkelijkeWedstrijdregels = Boolean(
    userPreferencesStore.haalVoorkeurenOp().wedstrijdregels
  );

  afterEach(() => {
    stelActieveTaalIn('nl');
    userPreferencesStore.werkVoorkeurenBij({
      wedstrijdregels: oorspronkelijkeWedstrijdregels,
    });
  });

  it('1. Pure rol- en zichtbaarheidsregels geven partner-uitleg vrij bij wedstrijdregels=false en blokkeren bij wedstrijdregels=true', () => {
    expect(bepaalBodRol('Noord', 'Zuid')).toBe('partner');
    expect(bepaalBodRol('Oost', 'Zuid')).toBe('tegenstander');
    expect(bepaalBodRol('Zuid', 'Zuid')).toBe('eigen');

    // Wedstrijdmodus UIT (oefenmodus): partner en tegenstander toegestaan
    expect(
      magBodUitlegTonenInBiedscherm({
        speler: 'Noord',
        mensPositie: 'Zuid',
        isSpelVoltooid: false,
        isAnalyseTafel: false,
        wedstrijdregels: false,
        isInlineMode: true,
      })
    ).toBe(true);
    expect(
      magAlertUitlegTonenInBiedscherm({
        speler: 'Noord',
        mensPositie: 'Zuid',
        isSpelVoltooid: false,
        isAnalyseTafel: false,
        wedstrijdregels: false,
      })
    ).toBe(true);

    // Wedstrijdmodus AAN: partner geblokkeerd (ook alert-uitleg), tegenstander blijft toegestaan
    expect(
      magBodUitlegTonenInBiedscherm({
        speler: 'Noord',
        mensPositie: 'Zuid',
        isSpelVoltooid: false,
        isAnalyseTafel: false,
        wedstrijdregels: true,
        isInlineMode: true,
      })
    ).toBe(false);
    expect(
      magAlertUitlegTonenInBiedscherm({
        speler: 'Noord',
        mensPositie: 'Zuid',
        isSpelVoltooid: false,
        isAnalyseTafel: false,
        wedstrijdregels: true,
      })
    ).toBe(false);
    expect(
      magBodUitlegTonenInBiedscherm({
        speler: 'Oost',
        mensPositie: 'Zuid',
        isSpelVoltooid: false,
        isAnalyseTafel: false,
        wedstrijdregels: true,
        isInlineMode: true,
      })
    ).toBe(true);

    // Popover builder retourneert partner-uitleg bij wedstrijdregels=false en null bij wedstrijdregels=true
    const partnerPopoverOefen = bouwBodUitlegPopoverData({
      selectedBidIndex: 0,
      biedingen: veilingMetPartnerEnTegenstander,
      gever: 'Noord',
      mensPositie: 'Zuid',
      wedstrijdregels: false,
      isSpelVoltooid: false,
      isAnalyseTafel: false,
      eigenSysteemNaam: 'NBB Biedermeijer Groen',
      tegenstandersSysteemNaam: 'NBB Standaard Hoog',
      taal: 'nl',
    });
    expect(partnerPopoverOefen).not.toBeNull();
    expect(partnerPopoverOefen?.isPartner).toBe(true);
    expect(partnerPopoverOefen?.systeemNaam).toBe('NBB Biedermeijer Groen');
    expect(partnerPopoverOefen?.publiekeUitleg).toContain('15-17 HCP');

    const partnerPopoverWedstrijd = bouwBodUitlegPopoverData({
      selectedBidIndex: 0,
      biedingen: veilingMetPartnerEnTegenstander,
      gever: 'Noord',
      mensPositie: 'Zuid',
      wedstrijdregels: true,
      isSpelVoltooid: false,
      isAnalyseTafel: false,
      eigenSysteemNaam: 'NBB Biedermeijer Groen',
      tegenstandersSysteemNaam: 'NBB Standaard Hoog',
      taal: 'nl',
    });
    expect(partnerPopoverWedstrijd).toBeNull();
  });

  it('2. Inline BiddingBox (floating laken) toont partner-bieduitleg popover bij wedstrijdregels=false in NL/EN/FR en verbergt deze volledig bij wedstrijdregels=true', () => {
    for (const cfg of [
      {
        taal: 'nl' as const,
        titelFragment: 'Systeemuitleg partner (NBB Biedermeijer Groen)',
        speler: 'Noord',
      },
      {
        taal: 'en' as const,
        titelFragment: 'Partner system explanation (NBB Biedermeijer Groen)',
        speler: 'North',
      },
      {
        taal: 'fr' as const,
        titelFragment: 'Explication du système du partenaire (NBB Biedermeijer Groen)',
        speler: 'Nord',
      },
    ]) {
      stelActieveTaalIn(cfg.taal);
      const htmlOefen = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <BiddingBox
            huidigeBiedingHistorie={veilingMetPartnerEnTegenstander}
            aanDeBeurt="Zuid"
            gever="Noord"
            mensPositie="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            isSpelVoltooid={false}
            isAnalyseTafel={false}
            wedstrijdregels={false}
            eigenSysteemNaam="NBB Biedermeijer Groen"
            tegenstandersSysteemNaam="NBB Standaard Hoog"
            initialSelectedOpponentBidIndex={0}
          />
        </I18nProvider>
      );

      expect(htmlOefen).toContain('data-testid="partner-bid-uitleg-popover"');
      expect(htmlOefen).toContain(cfg.titelFragment);
      expect(htmlOefen).toContain(cfg.speler);
      expect(htmlOefen).toContain('15-17 HCP');
      // Classic Light: geen blote donkere vlakken zonder dark:
      const popoverTag =
        htmlOefen.match(/<div[^>]*data-testid="partner-bid-uitleg-popover"[^>]*>/)?.[0] ?? '';
      expect(popoverTag).toContain('bg-white');
    }

    // Wedstrijdmodus AAN: klik op partnerbod (index 0) toont géén partner-popover en géén privé-uitleg
    stelActieveTaalIn('nl');
    const htmlWedstrijdPartner = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={veilingMetPartnerEnTegenstander}
          aanDeBeurt="Zuid"
          gever="Noord"
          mensPositie="Zuid"
          onDoeBod={() => {}}
          isFloatingLaken={true}
          isSpelVoltooid={false}
          isAnalyseTafel={false}
          wedstrijdregels={true}
          eigenSysteemNaam="NBB Biedermeijer Groen"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
          initialSelectedOpponentBidIndex={0}
        />
      </I18nProvider>
    );
    expect(htmlWedstrijdPartner).not.toContain('data-testid="partner-bid-uitleg-popover"');
    expect(htmlWedstrijdPartner).not.toContain('data-testid="opponent-bid-uitleg-popover"');
    expect(htmlWedstrijdPartner).not.toContain('15-17 HCP, gebalanceerde verdeling');

    // Tegenstanderbod (index 1) blijft bij wedstrijdregels=true wél aanklikbaar met publieke uitleg
    const htmlWedstrijdTegenstander = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={veilingMetPartnerEnTegenstander}
          aanDeBeurt="Zuid"
          gever="Noord"
          mensPositie="Zuid"
          onDoeBod={() => {}}
          isFloatingLaken={true}
          isSpelVoltooid={false}
          isAnalyseTafel={false}
          wedstrijdregels={true}
          eigenSysteemNaam="NBB Biedermeijer Groen"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
          initialSelectedOpponentBidIndex={1}
        />
      </I18nProvider>
    );
    expect(htmlWedstrijdTegenstander).toContain('data-testid="opponent-bid-uitleg-popover"');
    expect(htmlWedstrijdTegenstander).toContain('Landy 2♥');
  });

  it('3. Desktop BiddingHistory & BiddingAnalysisModal tonen partner-uitleg (zonder kaarten!) bij wedstrijdregels=false en blokkeren uitleg bij wedstrijdregels=true', () => {
    // Oefenmodus: Noord-bod in BiddingHistory gemarkeerd als aanklikbaar met duidelijke visuele indicatie + partner-uitlegmodal
    stelActieveTaalIn('nl');
    const historyOefenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={veilingMetPartnerEnTegenstander}
          gever="Noord"
          aanDeBeurt="Zuid"
          mensPositie="Zuid"
          isSpelVoltooid={false}
          isAnalyseTafel={false}
          wedstrijdregels={false}
          eigenSysteemNaam="NBB Biedermeijer Groen"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
          initialSelectedBidIndex={0}
        />
      </I18nProvider>
    );

    const noordKnopOefen =
      historyOefenHtml.match(/<button[^>]*data-bieder="Noord"[^>]*>/)?.[0] ?? '';
    expect(noordKnopOefen).toContain('data-uitleg-beschikbaar="true"');
    expect(noordKnopOefen).toContain('cursor-pointer');
    expect(noordKnopOefen).toContain('Klik voor bieduitleg van Noord');

    expect(historyOefenHtml).toContain('data-testid="bidding-analysis-modal"');
    expect(historyOefenHtml).toContain('data-testid="partner-publieke-uitleg-card"');
    expect(historyOefenHtml).toContain('Bieduitleg Partner');
    expect(historyOefenHtml).toContain('NBB Biedermeijer Groen');
    expect(historyOefenHtml).toContain('15-17 HCP, gebalanceerde verdeling');
    // Werkelijke kaarten en scorecard blijven tijdens actief spel strikt verborgen!
    expect(historyOefenHtml).not.toContain('Hand-Evaluatie Scorekaart');
    expect(historyOefenHtml).not.toContain('Hand van Noord');

    // Wedstrijdmodus AAN: partnerbod niet gemarkeerd voor uitleg, gealerteerde partner-uitleg verborgen in tray & modal geblokkeerd
    const historyWedstrijdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory
          biedingen={veilingMetGealerteerdePartner}
          gever="Noord"
          aanDeBeurt="Oost"
          mensPositie="Zuid"
          isSpelVoltooid={false}
          isAnalyseTafel={false}
          wedstrijdregels={true}
          eigenSysteemNaam="NBB Biedermeijer Groen"
          initialSelectedBidIndex={4}
        />
      </I18nProvider>
    );

    const noordKnopWedstrijd =
      historyWedstrijdHtml.match(/<button[^>]*data-bieder="Noord"[^>]*>/)?.[0] ?? '';
    expect(noordKnopWedstrijd).toContain('data-uitleg-beschikbaar="false"');
    // Alertering (!) zelf is nog zichtbaar zonder blijvende alert-tray; privé-uitleg van partner ontbreekt volledig in modal én tooltips
    expect(historyWedstrijdHtml).toContain('data-testid="bidding-history-alert-badge"');
    expect(historyWedstrijdHtml).not.toContain('data-testid="bidding-alerts-tray"');
    expect(historyWedstrijdHtml).not.toContain('2♦ antwoord op Stayman');
    expect(historyWedstrijdHtml).not.toContain('Stayman 2♣: vraagt naar 4-kaart hoog');
    expect(historyWedstrijdHtml).toContain('data-testid="partner-geen-uitleg-banner"');
    expect(historyWedstrijdHtml).not.toContain('data-testid="partner-publieke-uitleg-card"');
    // Geen WBF Law-tekst op de tafelknop zelf
    expect(noordKnopWedstrijd).not.toMatch(/WBF|Law\s+\d+/i);
  });

  it('4. BiddingAnalysisModal toont partner-uitleg drietalig (NL/EN/FR) wanneer wedstrijdregels=false en blokkeert bij wedstrijdregels=true', () => {
    const context: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    const bidNoord = veilingMetPartnerEnTegenstander[0];
    const analyseNoord = genereerBiedAnalyse(
      bidNoord,
      voorbeeldHanden.Noord,
      context,
      'Noord'
    );

    for (const cfg of [
      {
        taal: 'nl' as const,
        titel: 'Bieduitleg Partner',
        subtitel: 'Systeemkaart-uitleg van je partner in oefenmodus',
      },
      {
        taal: 'en' as const,
        titel: 'Partner Call Explanation',
        subtitel: 'Partner system-card explanation in practice mode',
      },
      {
        taal: 'fr' as const,
        titel: 'Explication de l’enchère du partenaire',
        subtitel: 'Explication du système du partenaire en mode entraînement',
      },
    ]) {
      stelActieveTaalIn(cfg.taal);
      const htmlOefen = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <BiddingAnalysisModal
            analyse={analyseNoord}
            bod={bidNoord}
            onClose={() => {}}
            isSpelVoltooid={false}
            mensPositie="Zuid"
            wedstrijdregels={false}
            eigenSysteemNaam="NBB Biedermeijer Groen"
          />
        </I18nProvider>
      );
      expect(htmlOefen).toContain('data-testid="partner-publieke-uitleg-card"');
      expect(htmlOefen).toContain(cfg.titel);
      expect(htmlOefen).toContain(cfg.subtitel);
      expect(htmlOefen).toContain('NBB Biedermeijer Groen');
      expect(htmlOefen).toContain('15-17 HCP');
      expect(htmlOefen).not.toContain('data-testid="partner-geen-uitleg-banner"');
    }

    stelActieveTaalIn('nl');
    const htmlWedstrijd = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingAnalysisModal
          analyse={analyseNoord}
          bod={bidNoord}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
          wedstrijdregels={true}
          eigenSysteemNaam="NBB Biedermeijer Groen"
        />
      </I18nProvider>
    );
    expect(htmlWedstrijd).toContain('data-testid="partner-geen-uitleg-banner"');
    expect(htmlWedstrijd).not.toContain('data-testid="partner-publieke-uitleg-card"');
    expect(htmlWedstrijd).not.toContain('15-17 HCP, gebalanceerde verdeling');
  });

  it('5. GameTable koppelt actieve wedstrijdregels door aan Biedbox/Biedverloop en versienummer staat op Sessie 384 (B17)', () => {
    userPreferencesStore.werkVoorkeurenBij({ wedstrijdregels: false });
    const gameOefenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={voorbeeldHanden}
          initialBiedingen={veilingMetPartnerEnTegenstander}
          gever="Noord"
          autoStartVeiling={false}
        />
      </I18nProvider>
    );
    const noordKnopGameOefen =
      gameOefenHtml.match(/<button[^>]*data-bieder="Noord"[^>]*>/)?.[0] ?? '';
    expect(noordKnopGameOefen).toContain('data-uitleg-beschikbaar="true"');

    userPreferencesStore.werkVoorkeurenBij({ wedstrijdregels: true });
    const gameWedstrijdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={voorbeeldHanden}
          initialBiedingen={veilingMetPartnerEnTegenstander}
          gever="Noord"
          autoStartVeiling={false}
        />
      </I18nProvider>
    );
    const noordKnopGameWedstrijd =
      gameWedstrijdHtml.match(/<button[^>]*data-bieder="Noord"[^>]*>/)?.[0] ?? '';
    expect(noordKnopGameWedstrijd).toContain('data-uitleg-beschikbaar="false"');

    expect(APP_SESSION).toBeGreaterThanOrEqual(384);
    expect(APP_VERSION).toBe('Alpha 1.2.0');
  });
});
