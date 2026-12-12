import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, t } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { BRIDGE_PLUS_URL } from '../src/config/support';
import {
  isBridgePlusManifestEntry,
  isBridgePlusTournament,
} from '../src/engine/tournament/bridgePlusAttribution';
import {
  createHistoricalTournamentFromPbn,
  createHistoricalTournamentFromRrs,
  type HistoricalTournament,
} from '../src/engine/tournament/historicalTournament';
import { parseRrsTournament } from '../src/engine/rrsParser';
import {
  validateSampleTournamentsManifest,
  type SampleTournamentManifestEntry,
} from '../src/engine/competition/sampleTournamentsLoader';
import { SampleTournamentsList } from '../src/ui/components/SampleTournamentsList';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { ClubavondReplayPanel } from '../src/ui/components/ClubavondReplayPanel';
import { CreditsSection } from '../src/ui/components/SupportAndCredits';
import App, { type AppProps } from '../src/App';

const PUBLIC_TOURNAMENTS_DIR = path.resolve(process.cwd(), 'public/data/tournaments');

const CLUB_PBN_ZONDERSOURCE = `% PBN 2.1
[Event "BC De Troef — Donderdagavond"]
[Site "Utrecht"]
[Date "2026.12.01"]
[Scoring "MP"]

[Board "1"]
[Section "A"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 1 2 "Jansen - De Vries" "Bakker - Visser" 4H N 10 420 -420 75.0 25.0

[Board "2"]
[Section "A"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 2 1 "Bakker - Visser" "Jansen - De Vries" 6NT N 12 1440 -1440 100.0 0.0
`;

const BRIDGEPLUS_PBN = `% PBN 2.1
[Event "Roy René Simultané 31"]
[Site "BridgePlus / MyBridge"]
[Date "2015.01.08"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:K65.K74.KQJ65.Q6 AQ92.QJ98.843.43 743.65.A7.AKJT95 JT8.AT32.T92.872"]
[Contract "3NT"]
[Declarer "N"]
[Result "8"]

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652"]
[Contract "3NT"]
[Declarer "N"]
[Result "10"]
`;

const BRIDGEPLUS_RRS = `[Tour]
Event=Simultaan Bridge Plus Test
Date=2025.02.10
Pairs=1200
PHP_frdon=www.bridgeplus.com/depot/sim/board.php?tr=S202501&d=
Num Board=1
[Board 1]
deal=N:K65.K74.KQJ65.Q6 AQ92.QJ98.843.43 743.65.A7.AKJT95 JT8.AT32.T92.872
Dealer=N
vulnab=None
Contract=3NT
Declarer=N
NrTricks=9
DateScorNS=400
`;

const SAMPLE_ENTRIES_MIXED: SampleTournamentManifestEntry[] = [
  {
    id: 'voorbeeld-paren-clubavond',
    type: 'club_session',
    title: { nl: 'Clubzitting — matchpunten', en: 'Club Session — Matchpoints', fr: 'Séance de club — Matchpoints' },
    description: { nl: 'Voorbeeldzitting op matchpunten met frequentiestaten.', en: 'Sample matchpoint session with frequency tables.', fr: 'Séance exemple en tournoi par paires (matchpoints) avec feuilles de fréquence.' },
    file: 'voorbeeld-paren-clubavond.pbn',
  },
  {
    id: '150108R_1531',
    type: 'tournament',
    source: 'bridgeplus',
    title: {
      nl: 'Roy René Simultané 31 - 2015.01.08 - 2252 paren (PBN)',
      en: 'Roy René Simultané 31 - 2015.01.08 - 2252 pairs (PBN)',
      fr: 'Roy René Simultané 31 - 08.01.2015 - 2252 paires (PBN)',
    },
    description: { nl: 'Historisch toernooi', en: 'Historical tournament', fr: 'Tournoi historique' },
    file: '150108R_1531.pbn',
  },
];

const SAMPLE_ENTRIES_NON_BP: SampleTournamentManifestEntry[] = [
  SAMPLE_ENTRIES_MIXED[0]!,
  {
    id: 'voorbeeld-viertallen-imp',
    type: 'tournament',
    title: { nl: 'Voorbeeld Viertallen (IMP)', en: 'Sample Teams (IMP)', fr: 'Exemple Par Quatre (IMP)' },
    description: { nl: 'Viertallen', en: 'Teams', fr: 'Par quatre' },
    file: 'voorbeeld-viertallen-imp.pbn',
  },
];

describe('Sessie 327 — Attributie & dankwoord voor Bridge Plus-toernooien (NL / EN / FR)', () => {
  describe('1. Centrale URL, manifest-bronveld & betrouwbare Bridge Plus-herkenning', () => {
    it('definieert BRIDGE_PLUS_URL als https://www.bridgeplus.com en markeert alleen de Bridge Plus-sets in manifest.json', () => {
      expect(BRIDGE_PLUS_URL).toBe('https://www.bridgeplus.com');

      const rawManifest = JSON.parse(
        fs.readFileSync(path.join(PUBLIC_TOURNAMENTS_DIR, 'manifest.json'), 'utf8')
      );
      const manifest = validateSampleTournamentsManifest(rawManifest);

      const bridgePlusIds = manifest.sets
        .filter((entry) => isBridgePlusManifestEntry(entry))
        .map((entry) => entry.id);

      expect(bridgePlusIds).toEqual(
        expect.arrayContaining([
          '150108R_1531',
          '150109R_1532',
          '150108R_1531-RRS',
          '150109R_1532-RRS',
        ])
      );
      expect(bridgePlusIds).not.toContain('voorbeeld-paren-clubavond');
      expect(bridgePlusIds).not.toContain('voorbeeld-viertallen-imp');
    });

    it('herkent Bridge Plus-toernooien uit PBN- en RRS-metadata en labelt andere bronnen nooit ten onrechte als Bridge Plus', () => {
      const bpFromPbn = createHistoricalTournamentFromPbn(BRIDGEPLUS_PBN, 'bp-pbn');
      const bpFromRrs = createHistoricalTournamentFromRrs(BRIDGEPLUS_RRS, 'bp-rrs');
      const bpFromRrsParser = parseRrsTournament(BRIDGEPLUS_RRS, { id: 'bp-rrs-parser' });
      const clubTour = createHistoricalTournamentFromPbn(CLUB_PBN_ZONDERSOURCE, 'club-pbn');

      expect(bpFromPbn.source).toBe('bridgeplus');
      expect(bpFromRrs.source).toBe('bridgeplus');
      expect(bpFromRrsParser.source).toBe('bridgeplus');
      expect(clubTour.source).toBeUndefined();

      expect(isBridgePlusTournament(bpFromPbn)).toBe(true);
      expect(isBridgePlusTournament(bpFromRrs)).toBe(true);
      expect(isBridgePlusTournament(bpFromRrsParser)).toBe(true);
      expect(isBridgePlusTournament(clubTour)).toBe(false);
    });
  });

  describe('2. Toernooioverzichtspagina (SampleTournamentsList)', () => {
    it('toont precies één bronvermelding- en dankwoordblok voor Bridge Plus in NL, EN en FR zodra Bridge Plus-toernooien aanwezig zijn', () => {
      const checks: Array<{ taal: 'nl' | 'en' | 'fr'; verwachtTekst: string }> = [
        { taal: 'nl', verwachtTekst: 'Bronvermelding &amp; dankwoord — Bridge Plus' },
        { taal: 'en', verwachtTekst: 'Source Attribution &amp; Acknowledgements — Bridge Plus' },
        { taal: 'fr', verwachtTekst: 'Source &amp; remerciements — Bridge Plus' },
      ];

      for (const { taal, verwachtTekst } of checks) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <SampleTournamentsList
              entries={SAMPLE_ENTRIES_MIXED}
              onSelectEntry={() => {}}
            />
          </I18nProvider>
        );

        const matches = html.match(/data-testid="bridgeplus-overzicht-attributie"/g) ?? [];
        expect(matches).toHaveLength(1);
        expect(html).toContain(verwachtTekst);
        expect(html).toContain(`href="${BRIDGE_PLUS_URL}"`);
        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="noopener noreferrer"');
        expect(html).toContain('www.bridgeplus.com');
      }
    });

    it('toont géén Bridge Plus-attributie op het overzicht wanneer er alleen toernooien van andere bronnen zijn', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <SampleTournamentsList
            entries={SAMPLE_ENTRIES_NON_BP}
            onSelectEntry={() => {}}
          />
        </I18nProvider>
      );

      expect(html).not.toContain('data-testid="bridgeplus-overzicht-attributie"');
      expect(html).not.toContain('www.bridgeplus.com');
    });
  });

  describe('3. Per toernooi (TournamentTraining & ClubavondReplayPanel) — nooit op losse spellen', () => {
    it('toont exact één toernooi-attributiebalk voor Bridge Plus-toernooien in NL, EN en FR (niet per los bord)', () => {
      const bpTournament: HistoricalTournament = createHistoricalTournamentFromPbn(
        BRIDGEPLUS_PBN,
        '150108R_1531'
      );

      const expectedByLang: Array<{ taal: 'nl' | 'en' | 'fr'; bronLabel: string; dankFragment: string }> = [
        { taal: 'nl', bronLabel: 'Bron: Bridge Plus', dankFragment: 'hartelijke dank' },
        { taal: 'en', bronLabel: 'Source: Bridge Plus', dankFragment: 'sincere thanks' },
        { taal: 'fr', bronLabel: 'Source : Bridge Plus', dankFragment: 'sincères remerciements' },
      ];

      for (const { taal, bronLabel, dankFragment } of expectedByLang) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentTraining tournament={bpTournament} taal={taal} />
          </I18nProvider>
        );

        // Precies één keer op toernooieniveau (ook al bevat het toernooi meerdere borden)
        const matches = html.match(/data-testid="bridgeplus-toernooi-attributie"/g) ?? [];
        expect(matches).toHaveLength(1);
        expect(html).toContain(bronLabel);
        expect(html).toContain(dankFragment);
        expect(html).toContain(`href="${BRIDGE_PLUS_URL}"`);
        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="noopener noreferrer"');
      }
    });

    it('toont géén Bridge Plus-attributie bij toernooien van andere bronnen in TournamentTraining en ClubavondReplayPanel', () => {
      const clubTournament = createHistoricalTournamentFromPbn(CLUB_PBN_ZONDERSOURCE, 'club-1');

      const trainingHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining tournament={clubTournament} taal="nl" />
        </I18nProvider>
      );
      expect(trainingHtml).not.toContain('data-testid="bridgeplus-toernooi-attributie"');
      expect(trainingHtml).not.toContain('www.bridgeplus.com');

      const clubHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondReplayPanel
            tournament={clubTournament}
            onSelectLijn={() => {}}
            onSelectPaarId={() => {}}
            onTriggerBestandLaden={() => {}}
            onSluitToernooi={() => {}}
            onSpeelBord={() => {}}
          />
        </I18nProvider>
      );
      expect(clubHtml).not.toContain('data-testid="bridgeplus-toernooi-attributie"');
      expect(clubHtml).not.toContain('www.bridgeplus.com');
    });

    it('toont wél precies één keer Bridge Plus-attributie op toernooieniveau als een Bridge Plus-bestand in ClubavondReplayPanel wordt geopend', () => {
      const bpTournament = createHistoricalTournamentFromPbn(BRIDGEPLUS_PBN, 'bp-club-test');

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <ClubavondReplayPanel
            tournament={bpTournament}
            onSelectLijn={() => {}}
            onSelectPaarId={() => {}}
            onTriggerBestandLaden={() => {}}
            onSluitToernooi={() => {}}
            onSpeelBord={() => {}}
          />
        </I18nProvider>
      );

      const matches = html.match(/data-testid="bridgeplus-toernooi-attributie"/g) ?? [];
      expect(matches).toHaveLength(1);
      expect(html).toContain('Source : Bridge Plus');
      expect(html).toContain(`href="${BRIDGE_PLUS_URL}"`);
    });
  });

  describe('4. Volledige drietalige i18n-dekking (Grondregel B16)', () => {
    it('bevat alle bridgePlusAttributie-sleutels in NL, EN en FR met taal-specifieke vertalingen', () => {
      expect(enVertalingen.bridgePlusAttributie).toBeDefined();
      expect(frVertalingen.bridgePlusAttributie).toBeDefined();
      const nlKeys = Object.keys(nlVertalingen.bridgePlusAttributie);
      const enKeys = Object.keys(enVertalingen.bridgePlusAttributie ?? {});
      const frKeys = Object.keys(frVertalingen.bridgePlusAttributie ?? {});

      expect(nlKeys.length).toBeGreaterThanOrEqual(8);
      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);

      for (const key of nlKeys) {
        const fullKey = `bridgePlusAttributie.${key}`;
        const valNl = t(fullKey, undefined, 'nl');
        const valEn = t(fullKey, undefined, 'en');
        const valFr = t(fullKey, undefined, 'fr');

        expect(valNl.trim().length).toBeGreaterThan(0);
        expect(valEn.trim().length).toBeGreaterThan(0);
        expect(valFr.trim().length).toBeGreaterThan(0);

        if (key !== 'websiteLinkLabel') {
          expect(valEn).not.toBe(valNl);
          expect(valFr).not.toBe(valNl);
          expect(valFr).not.toBe(valEn);
        }
      }
    });
  });

  describe('5. Aparte Bridge Plus-sectie in Credits & Bronnen op het Over-scherm (NL / EN / FR)', () => {
    it('toont een eigen Bridge Plus-sectie met dankwoord en link naar www.bridgeplus.com in CreditsSection (NL/EN/FR) en op het Over-scherm van App', () => {
      const checks: Array<{ taal: 'nl' | 'en' | 'fr'; verwachtFragment: string }> = [
        { taal: 'nl', verwachtFragment: 'hartelijke dank aan Bridge Plus' },
        { taal: 'en', verwachtFragment: 'sincere thanks to Bridge Plus' },
        { taal: 'fr', verwachtFragment: 'chaleureux remerciements à Bridge Plus' },
      ];

      for (const { taal, verwachtFragment } of checks) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <CreditsSection />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="credits-kaart-bridge-plus"');
        expect(html).toContain('data-testid="link-bridge-plus"');
        expect(html).toContain(`href="${BRIDGE_PLUS_URL}"`);
        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="noopener noreferrer"');
        expect(html).toContain('www.bridgeplus.com');
        expect(html).toContain(verwachtFragment);
        expect(html.indexOf('data-testid="credits-kaart-bridge-plus"')).toBeLessThan(
          html.indexOf('data-testid="credits-kaart-maker"')
        );
      }

      const overHtml = renderToStaticMarkup(
        <App {...({ initieleTab: 'over' } satisfies AppProps)} />
      );
      expect(overHtml).toContain('data-testid="credits-bronnen-sectie"');
      expect(overHtml).toContain('data-testid="credits-kaart-bridge-plus"');
      expect(overHtml).toContain(`href="${BRIDGE_PLUS_URL}"`);
    });
  });
});
