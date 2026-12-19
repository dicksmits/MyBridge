import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { berekenSmartphoneSpeeltafelMaten } from '../src/ui/responsiveLayout';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { Kleur as KaartKleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BodKleur, type Bid, type FinalContract } from '../src/types/bidding';
import type { ClaimEvaluatieResultaat } from '../src/engine/bridge/claimEngine';

function maakKleurHand(kleur: KaartKleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

function generateNewDeal(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  return {
    Noord: maakKleurHand(KaartKleur.Schoppen),
    Oost: maakKleurHand(KaartKleur.Harten),
    Zuid: maakKleurHand(KaartKleur.Ruiten),
    West: maakKleurHand(KaartKleur.Klaveren),
  };
}

const PASS: Bid = { type: BodType.Pas };
const BID_3NT: Bid = { type: BodType.Bod, niveau: 3, kleur: BodKleur.SansAtout };

const AFGERONDE_VEILING_3SA_NOORD: Bid[] = [BID_3NT, PASS, PASS, PASS];

const CONTRACT_3SA_NOORD: FinalContract = {
  bod: { niveau: 3, kleur: 'notrump', bieder: 'north' },
  level: 3,
  suit: 'notrump',
  declarer: 'north',
  isDouble: false,
  isRedouble: false,
};

const LANGE_VEILING: Bid[] = Array.from({ length: 20 }, (_, i) =>
  i === 0 ? { type: BodType.Bod, niveau: 1, kleur: BodKleur.Klaveren } : PASS
);

describe('Sessie 407 — Veilingbox autoscroll, 13e kaart na claim & mobiel/tablet resultaatscherm', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Veilingbox (BiddingHistory) koppelt scrollContainerRef en useEffect-autoscroll naar onderkant', () => {
    const biddingHistorySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/ui/components/BiddingHistory.tsx'),
      'utf-8'
    );
    expect(biddingHistorySrc).toContain('scrollContainerRef');
    expect(biddingHistorySrc).toContain('scrollHeight');
    expect(biddingHistorySrc).toContain('scrollTop');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingHistory biedingen={LANGE_VEILING} gever="Noord" />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="bidding-history-scroll-container"');
  });

  it('2. Na geaccepteerde claim rendert het resultaatscherm op mobiel/tablet alle 13 kaarten in alle 4 handen (52 totaal)', () => {
    const dealHanden = generateNewDeal();
    const laatsteSlag = [
      { speler: 'Oost', kaart: dealHanden.Oost[0] },
      { speler: 'Zuid', kaart: dealHanden.Zuid[0] },
      { speler: 'West', kaart: dealHanden.West[0] },
      { speler: 'Noord', kaart: dealHanden.Noord[0] },
    ];
    const goedgekeurdeClaim: ClaimEvaluatieResultaat = {
      isGoedgekeurd: true,
      claimendeSpeler: 'south',
      geclaimdeSlagen: 8,
      geaccepteerdeSlagen: 8,
      ddsGarandeertSlagen: 8,
      resterendeSlagen: 12,
      toelichting: 'Claim geaccepteerd',
      reden: 'watertight_claim',
      eindSlagenNs: 9,
      eindSlagenEw: 4,
    };

    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
    ]) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={dealHanden}
            initialBiedingen={AFGERONDE_VEILING_3SA_NOORD}
            gever="Noord"
            initialFinalContract={CONTRACT_3SA_NOORD}
            initialSlagenStand={{ nz: 9, ow: 4 }}
            initialHuidigeSlag={laatsteSlag}
            initialClaimMelding={goedgekeurdeClaim}
            initialResultaatGeopend={true}
            autoStartVeiling={false}
            viewportOverride={vp}
          />
        </I18nProvider>
      );

      expect(html).toContain('Claim geaccepteerd');
      const noordSectie = html.split('data-testid="noord-seat-hand"')[1]?.split('data-testid="midden-symmetrie-grid"')[0] ?? '';
      const linksSectie = html.split('data-seat-positie="links"')[1]?.split('data-seat-positie="rechts"')[0] ?? '';
      const rechtsSectie = html.split('data-seat-positie="rechts"')[1]?.split('data-seat-positie="onder"')[0] ?? '';
      const zuidSectie = html.split('data-testid="zuid-seat-hand"')[1] ?? '';

      expect((noordSectie.match(/mybridge-touch-card/g) ?? []).length).toBe(13);
      expect((linksSectie.match(/mybridge-touch-card/g) ?? []).length).toBe(13);
      expect((rechtsSectie.match(/mybridge-touch-card/g) ?? []).length).toBe(13);
      expect((zuidSectie.match(/mybridge-touch-card/g) ?? []).length).toBe(13);
    }
  });

  it('3. Standalone PlayTable met eindscoreOverlayContent filtert nooit kaarten weg uit alleHanden', () => {
    const dealHanden = generateNewDeal();
    const laatsteSlag = [
      { speler: 'Oost', kaart: dealHanden.Oost[0] },
      { speler: 'Zuid', kaart: dealHanden.Zuid[0] },
      { speler: 'West', kaart: dealHanden.West[0] },
      { speler: 'Noord', kaart: dealHanden.Noord[0] },
    ];
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={laatsteSlag}
          handSpeler={dealHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={dealHanden}
          slagenStand={{ nz: 9, ow: 4 }}
          contract="3SA door Noord"
          leider="Noord"
          dummy="Zuid"
          alleHandenOpen={true}
          isMobielOfTablet={true}
          containerBreedtePx={390}
          containerHoogtePx={844}
          eindscoreOverlayContent={<div>Uitslag</div>}
        />
      </I18nProvider>
    );

    expect((html.match(/mybridge-touch-card/g) ?? []).length).toBe(52);
  });

  it('4. Mobiel/tablet resultaatscherm toont overzichtelijke zwevende overlay buiten het midden-grid zodat handen breed en leesbaar blijven', () => {
    const maten = berekenSmartphoneSpeeltafelMaten({
      width: 390,
      height: 844,
      heeftOpenZijHand: true,
      beideZijHandenOpen: true,
      zonderWindroosMidden: true,
    });
    expect(maten.cardWidthPx).toBeGreaterThanOrEqual(42);
    expect(maten.owDummyMaxRijBreedtePx).toBeGreaterThanOrEqual(140);

    const dealHanden = generateNewDeal();
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={dealHanden}
          initialBiedingen={AFGERONDE_VEILING_3SA_NOORD}
          gever="Noord"
          initialFinalContract={CONTRACT_3SA_NOORD}
          initialSlagenStand={{ nz: 10, ow: 3 }}
          initialResultaatGeopend={true}
          autoStartVeiling={false}
          viewportOverride={{ width: 390, height: 844 }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="laken-eindscore-overlay"');
    expect(html).toContain('data-testid="laken-eindscore-overlay-backdrop"');
    const middenGrid =
      html.split('data-testid="midden-symmetrie-grid"')[1]?.split('data-seat-positie="onder"')[0] ?? '';
    expect(middenGrid).toContain('grid-cols-2');
    expect(middenGrid).not.toContain('data-testid="laken-eindscore-overlay"');
  });

  it('5. Alle nieuwe resultaat-overlay teksten zijn beschikbaar in NL, EN en FR', () => {
    expect(nlVertalingen.scoreScreen.bekijkHandenKnop).toBeTruthy();
    expect(enVertalingen.scoreScreen?.bekijkHandenKnop).toBeTruthy();
    expect(frVertalingen.scoreScreen?.bekijkHandenKnop).toBeTruthy();
    expect(nlVertalingen.scoreScreen.toonUitslagKnop).toBeTruthy();
    expect(enVertalingen.scoreScreen?.toonUitslagKnop).toBeTruthy();
    expect(frVertalingen.scoreScreen?.toonUitslagKnop).toBeTruthy();
  });
});
