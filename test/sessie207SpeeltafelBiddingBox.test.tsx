import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { ClaimModal } from '../src/ui/components/ClaimModal';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import { stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

function maakDummyHand(kleur: Kleur): Card[] {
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

const dummyHanden = {
  Noord: maakDummyHand(Kleur.Schoppen),
  Oost: maakDummyHand(Kleur.Harten),
  Zuid: maakDummyHand(Kleur.Ruiten),
  West: maakDummyHand(Kleur.Klaveren),
};

const sampleContract4H: FinalContract = {
  level: 4,
  suit: 'hearts',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  bod: {
    bieder: 'south',
    niveau: 4,
    kleur: 'hearts',
  },
};

function isButtonDisabled(html: string, testId: string): boolean {
  const regex = new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`);
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Knop met data-testid="${testId}" niet gevonden`);
  }
  return match[0].includes('disabled=""') || match[0].includes(' disabled');
}

describe('Sessie 207 — Opschoning en verbetering Speeltafel & Bidding Box (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
  });

  describe('1. Spelnummer en Kwetsbaarheid op de speeltafel (NL / EN / FR + visuele accenten)', () => {
    it('toont spelnummer en alle vier kwetsbaarheidsvarianten met visuele kleuraccenten op PlayTable in NL, EN en FR', () => {
      // NL: Spel 7 · OW kwetsbaar (rood accent voor OW, groen/neutraal voor NZ)
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={dummyHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          boardNumber={7}
          vulnerability="EW"
        />
      );
      expect(nlHtml).toContain('data-testid="speeltafel-spel-kwetsbaarheid"');
      expect(nlHtml).toContain('Spel 7');
      expect(nlHtml).toContain('OW kwetsbaar');
      expect(nlHtml).toContain('bg-red-600');

      // EN: Board 12 · All Vul
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={dummyHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          boardNumber={12}
          vulnerability="All"
        />
      );
      expect(enHtml).toContain('Board 12');
      expect(enHtml).toContain('All Vul');

      // FR: Donne 3 · Personne vulnérable (None -> groen/neutraal)
      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={dummyHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          boardNumber={3}
          vulnerability="None"
        />
      );
      expect(frHtml).toContain('Donne 3');
      expect(frHtml).toContain('Personne vulnérable');
    });

    it('toont spelnummer en kwetsbaarheid ook tijdens de veilingfase op GameTable (NL / EN / FR)', () => {
      stelActieveTaalIn('nl');
      const htmlNl = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          gever="Noord"
          boardNumber={5}
          vulnerability="NS"
          autoStartVeiling={false}
        />
      );
      expect(htmlNl).toContain('data-testid="speeltafel-spel-kwetsbaarheid"');
      expect(htmlNl).toContain('Spel 5');
      expect(htmlNl).toContain('NZ kwetsbaar');

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          gever="Noord"
          boardNumber={5}
          vulnerability="EW"
          autoStartVeiling={false}
        />
      );
      expect(htmlFr).toContain('Donne 5');
      expect(htmlFr).toContain('EO vulnérables');
    });
  });

  describe('2. Verwijderen van WBF Laws-verwijzingen van de speeltafel', () => {
    it('bevat geen enkele tekstuele WBF Law/Art-verwijzing op GameTable (bieden en spelen), PlayTable, BiddingBox, BiddingHistory, ClaimModal en ScoreScreen', () => {
      const gealerteerdeVeiling: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Stayman',
        },
        { type: BodType.Pas },
      ];

      const gameVeilingHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          initialBiedingen={gealerteerdeVeiling}
          gever="Noord"
          autoStartVeiling={false}
        />
      );
      const geslotenVeiling: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];
      const gameSpelHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          initialBiedingen={geslotenVeiling}
          gever="Noord"
          autoStartVeiling={false}
        />
      );
      const rondgepastHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          initialBiedingen={[
            { type: BodType.Pas },
            { type: BodType.Pas },
            { type: BodType.Pas },
            { type: BodType.Pas },
          ]}
          gever="Noord"
          autoStartVeiling={false}
        />
      );
      const historyHtml = renderToStaticMarkup(
        <BiddingHistory biedingen={gealerteerdeVeiling} gever="Noord" aanDeBeurt="Noord" />
      );
      const claimHtml = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={() => {}}
          resterendeSlagenAantal={4}
          onSubmitClaim={() => {}}
        />
      );
      const scoreHtml = renderToStaticMarkup(
        <ScoreScreen
          contract={sampleContract4H}
          tricksMade={10}
          vulnerability="None"
          onNieuwSpel={() => {}}
        />
      );

      for (const html of [
        gameVeilingHtml,
        gameSpelHtml,
        rondgepastHtml,
        historyHtml,
        claimHtml,
        scoreHtml,
      ]) {
        expect(html).not.toMatch(/WBF\s+(?:Law|Art)/i);
        expect(html).not.toMatch(/\bLaw\s+\d+/i);
        expect(html).not.toMatch(/\bArt\.\s+\d+/i);
      }
    });
  });

  describe('3. Verwijderen van dubbele Voorkeuren-knop op de speeltafel', () => {
    it('rendert geen losse Voorkeuren-knop (open-settings-btn) op GameTable', () => {
      const html = renderToStaticMarkup(
        <GameTable
          initialHanden={dummyHanden}
          gever="Noord"
          autoStartVeiling={false}
        />
      );

      expect(html).not.toContain('data-testid="open-settings-btn"');
    });
  });

  describe('4. Compactere Bidding Box, Standaard/Compact-schakelaar & 3-rijen layout (NL / EN / FR)', () => {
    it('toont een Standaard / Compact modus-schakelaar en localiseert SA (NL/FR) vs NT (EN)', () => {
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(
        <BiddingBox huidigeBiedingHistorie={[]} aanDeBeurt="Zuid" onDoeBod={() => {}} />
      );
      expect(nlHtml).toContain('data-testid="bidding-box-mode-toggle"');
      expect(nlHtml).toContain('Standaard');
      expect(nlHtml).toContain('Compact');
      expect(nlHtml).toContain('1SA');
      expect(nlHtml).toContain('Pas');

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <BiddingBox huidigeBiedingHistorie={[]} aanDeBeurt="Zuid" onDoeBod={() => {}} />
      );
      expect(enHtml).toContain('Standard');
      expect(enHtml).toContain('Compact');
      expect(enHtml).toContain('1NT');
      expect(enHtml).toContain('Pass');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <BiddingBox huidigeBiedingHistorie={[]} aanDeBeurt="Zuid" onDoeBod={() => {}} />
      );
      expect(frHtml).toContain('Standard');
      expect(frHtml).toContain('Compact');
      expect(frHtml).toContain('1SA');
      expect(frHtml).toContain('Passe');
    });

    it('rendert de 3-rijen Compact-modus (1..7, ♣ ♦ ♥ ♠ SA/NT, Pas/X/XX) en blokkeert ongeldige combinaties onder het hoogste bod', () => {
      // Na 1♠ door Noord is niveau 1 alleen nog legaal voor 1SA; ♣ ♦ ♥ ♠ op niveau 1 zijn ongeldig
      const naEenSchoppen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
      ];

      stelActieveTaalIn('nl');
      const compactNa1S = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={naEenSchoppen}
          aanDeBeurt="Oost"
          onDoeBod={() => {}}
          initialWeergave="compact"
        />
      );
      expect(compactNa1S).toContain('data-testid="bidding-box-compact-rows"');
      // Niveau 1 t/m 7 aanwezig
      for (let n = 1; n <= 7; n++) {
        expect(compactNa1S).toContain(`data-testid="compact-level-${n}"`);
      }
      // Op niveau 1 zijn ♣ ♦ ♥ ♠ disabled maar SA is nog legaal
      expect(isButtonDisabled(compactNa1S, 'compact-suit-clubs')).toBe(true);
      expect(isButtonDisabled(compactNa1S, 'compact-suit-diamonds')).toBe(true);
      expect(isButtonDisabled(compactNa1S, 'compact-suit-hearts')).toBe(true);
      expect(isButtonDisabled(compactNa1S, 'compact-suit-spades')).toBe(true);
      expect(isButtonDisabled(compactNa1S, 'compact-suit-notrump')).toBe(false);

      // Na 2SA zijn niveaus 1 en 2 volledig ongeldig en wordt automatisch niveau 3 geselecteerd (niveau 1 & 2 disabled)
      const naTweeSa: Bid[] = [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
      ];
      stelActieveTaalIn('en');
      const compactNa2NT = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={naTweeSa}
          aanDeBeurt="Oost"
          onDoeBod={() => {}}
          initialWeergave="compact"
        />
      );
      expect(compactNa2NT).toContain('>NT<');
      expect(isButtonDisabled(compactNa2NT, 'compact-level-1')).toBe(true);
      expect(isButtonDisabled(compactNa2NT, 'compact-level-2')).toBe(true);
      expect(isButtonDisabled(compactNa2NT, 'compact-level-3')).toBe(false);
      // En op het automatisch gekozen niveau 3 zijn alle vijf kleuren legaal
      expect(isButtonDisabled(compactNa2NT, 'compact-suit-clubs')).toBe(false);
      expect(isButtonDisabled(compactNa2NT, 'compact-suit-notrump')).toBe(false);
    });
  });

  describe('5. Volledige NL / EN / FR ondersteuning op Speeltafel, ClaimModal & ScoreScreen', () => {
    it('vertaalt PlayTable, ClaimModal en ScoreScreen netjes in EN en FR', () => {
      stelActieveTaalIn('en');
      const enPlay = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={dummyHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Harten}
          contract="4♥ by South"
          leider="Zuid"
          dummy="Noord"
          slagenStand={{ nz: 5, ow: 2 }}
          boardNumber={2}
          vulnerability="NS"
        />
      );
      expect(enPlay).toContain('Trump:');
      expect(enPlay).toContain('Declarer: South');
      expect(enPlay).toContain('NS: 5');
      expect(enPlay).toContain('EW: 2');
      expect(enPlay).toContain('Turn:');

      const enScore = renderToStaticMarkup(
        <ScoreScreen
          contract={sampleContract4H}
          tricksMade={10}
          vulnerability="NS"
          onNieuwSpel={() => {}}
        />
      );
      expect(enScore).toContain('Final Result &amp; Scoring');
      expect(enScore).toContain('Contract Made');
      expect(enScore).toContain('NS Vul');
      expect(enScore).toContain('Game Bonus');

      stelActieveTaalIn('fr');
      const frClaim = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={() => {}}
          resterendeSlagenAantal={4}
          onSubmitClaim={() => {}}
        />
      );
      expect(frClaim).toContain('Tabler sur les levées restantes');
      expect(frClaim).toContain('Valider la demande');
      expect(frClaim).toContain('SA');
    });
  });
});
