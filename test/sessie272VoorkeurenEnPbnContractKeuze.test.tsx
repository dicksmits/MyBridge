import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { BoardTable } from '../src/ui/BoardTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import {
  importeerPbnZittingVoorAnalyse,
  heeftOnvolledigeBiedOfContractInfo,
  pasHandmatigContractToeOpSpel,
} from '../src/engine/pbn';
import {
  clearGameHistory,
  laadPbnZittingInGameHistory,
  getActiveHistoryGame,
  pasContractEnLeiderToeOpActiefSpel,
} from '../src/store/gameHistoryStore';
import { analyseStore } from '../src/store/analyseStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const PBN_ZONDER_BIEDINFO = `
[Event "Clubavond Zonder Bieding"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.A2.A32 9876.9876.987.98 543.543.KQJT.KQJ JT.JT4.6543.T765"]

[Event "Clubavond Zonder Bieding"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AKQ2.AKQ2.A2.A32 9876.9876.987.98 543.543.KQJT.KQJ JT.JT4.6543.T765"]
[Contract "3NT"]
[Declarer "S"]
[Auction "E"]
Pass 1NT Pass 3NT
Pass Pass Pass
`;

const PBN_MET_CONTRACT_ZONDER_LEIDER = `
[Event "Onvolledige PBN"]
[Board "3"]
[Dealer "S"]
[Vulnerable "EW"]
[Deal "N:AKQ2.AKQ2.A2.A32 9876.9876.987.98 543.543.KQJT.KQJ JT.JT4.6543.T765"]
[Contract "4S"]
`;

describe('Sessie 272 — Voorkeuren (Singleton & Biedbox) & PBN-Contractkeuze op Analysescherm', () => {
  beforeEach(() => {
    clearGameHistory();
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      speelSingletonAutomatisch: false,
      biedboxWeergave: 'auto',
    });
  });

  describe('1. Voorkeuren (/#voorkeuren) — Speel singleton automatisch & Biedbox-weergave', () => {
    it('toont zowel Speel singleton automatisch (Ja/Nee) als Biedbox-weergave (Automatisch, Altijd uitgeklapt, Altijd compact) op Voorkeuren in NL, EN en FR', () => {
      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayerPreferencesModal
            preferences={{
              ...DEFAULT_PREFERENCES,
              speelSingletonAutomatisch: true,
              biedboxWeergave: 'uitgeklapt',
            }}
            initieleTab="sortering"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );

      expect(htmlNl).toContain('data-testid="voorkeuren-auto-singleton-sectie"');
      expect(htmlNl).toContain('data-testid="auto-singleton-option-ja"');
      expect(htmlNl).toContain('data-testid="auto-singleton-option-nee"');
      expect(htmlNl).toContain('Speel singleton automatisch');
      expect(htmlNl).toContain('Ja');
      expect(htmlNl).toContain('Nee');

      expect(htmlNl).toContain('data-testid="biedbox-weergave-option-auto"');
      expect(htmlNl).toContain('data-testid="biedbox-weergave-option-uitgeklapt"');
      expect(htmlNl).toContain('data-testid="biedbox-weergave-option-compact"');
      expect(htmlNl).toContain('Biedbox-weergave');
      expect(htmlNl).toContain('Altijd uitgeklapt');
      expect(htmlNl).toContain('Altijd compact');

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <PlayerPreferencesModal
            preferences={DEFAULT_PREFERENCES}
            initieleTab="sortering"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Auto-play singleton');
      expect(htmlEn).toContain('Bidding Box Display');
      expect(htmlEn).toContain('Always expanded');
      expect(htmlEn).toContain('Always compact');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <PlayerPreferencesModal
            preferences={DEFAULT_PREFERENCES}
            initieleTab="sortering"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Jouer le singleton automatiquement');
      expect(htmlFr).toContain('Affichage de la boîte à enchères');
      expect(htmlFr).toContain('Toujours dépliée');
      expect(htmlFr).toContain('Toujours compacte');
    });

    it('houdt Speel singleton automatisch en Biedbox-weergave synchroon via de centrale userPreferencesStore (Voorkeuren <-> Tafel-instellingen <-> Biedbox)', () => {
      // Wijziging via centrale store (zoals Voorkeuren Opslaan of Tafel-instellingen)
      userPreferencesStore.werkVoorkeurenBij({
        speelSingletonAutomatisch: true,
        biedboxWeergave: 'compact',
      });

      const actueel = userPreferencesStore.haalVoorkeurenOp();
      expect(actueel.speelSingletonAutomatisch).toBe(true);
      expect(actueel.biedboxWeergave).toBe('compact');

      // Voorkeuren-scherm toont de geactiveerde knoppen (aria-pressed="true")
      const modalHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayerPreferencesModal
            preferences={actueel}
            initieleTab="sortering"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );
      expect(modalHtml).toMatch(
        /data-testid="auto-singleton-option-ja"[^>]*aria-pressed="true"/
      );
      expect(modalHtml).toMatch(
        /data-testid="biedbox-weergave-option-compact"[^>]*aria-pressed="true"/
      );

      // BiddingBox leest direct dezelfde centrale userPreferencesStore-voorkeur ('compact')
      const compactBoxHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            mensPositie="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            isCompactLandscape={false}
          />
        </I18nProvider>
      );
      expect(compactBoxHtml).toContain('data-testid="bidding-box-compact-rows"');
    });
  });

  describe('2. Analysescherm — Contract & leider kiezen bij PBN zonder biedinformatie', () => {
    it('detecteert ontbrekende of onvolledige bied-/contractinformatie bij geïmporteerde PBN-spellen', () => {
      const games = importeerPbnZittingVoorAnalyse(PBN_ZONDER_BIEDINFO);
      expect(games).toHaveLength(2);

      // Spel 1: geen [Auction], geen [Contract], geen [Declarer] -> onvolledig
      expect(heeftOnvolledigeBiedOfContractInfo(games[0])).toBe(true);

      // Spel 2: volledig met [Auction], [Contract] en [Declarer] -> compleet
      expect(heeftOnvolledigeBiedOfContractInfo(games[1])).toBe(false);

      // Spel 3: [Contract "4S"] maar zonder [Declarer] en zonder [Auction] -> onvolledig
      const onvolledigeGames = importeerPbnZittingVoorAnalyse(
        PBN_MET_CONTRACT_ZONDER_LEIDER
      );
      expect(heeftOnvolledigeBiedOfContractInfo(onvolledigeGames[0])).toBe(true);
    });

    it('past handmatig gekozen contract (niveau, troefkleur, doublering) en leider puur toe zonder input te muteren', () => {
      const [spelZonderBieding] = importeerPbnZittingVoorAnalyse(PBN_ZONDER_BIEDINFO);
      expect(spelZonderBieding.contract).toBeNull();
      expect(spelZonderBieding.leider).toBeNull();

      const bijgewerkt = pasHandmatigContractToeOpSpel(spelZonderBieding, {
        niveau: 4,
        troef: 'harten',
        doublering: 'X',
        leider: 'Zuid',
      });

      // Origineel blijft ongemuteerd (Grondregel B10)
      expect(spelZonderBieding.contract).toBeNull();
      expect(spelZonderBieding.leider).toBeNull();

      // Nieuw spel bevat volledig contract en leider
      expect(bijgewerkt.isRondgepast).toBe(false);
      expect(bijgewerkt.leider).toBe('Zuid');
      expect(bijgewerkt.contract?.level).toBe(4);
      expect(bijgewerkt.contract?.suit).toBe('hearts');
      expect(bijgewerkt.contract?.strain).toBe('harten');
      expect(bijgewerkt.contract?.declarer).toBe('south');
      expect(bijgewerkt.contract?.isDouble).toBe(true);
      expect(bijgewerkt.contract?.isRedouble).toBe(false);
      expect(bijgewerkt.contractString).toBe('4♥X door Zuid');
    });

    it('toont een compacte zwevende contract- & leiderkiezer op de Analysetafel zonder layout-shift (NL/EN/FR) en activeert het gekozen contract direct in de analyse', () => {
      const games = importeerPbnZittingVoorAnalyse(PBN_ZONDER_BIEDINFO);
      laadPbnZittingInGameHistory(games);

      // 1. Voor het kiezen: knop Contract kiezen zichtbaar + zwevende popover met 1-7, ♣♦♥♠SA, -, X, XX en N/O/Z/W
      const htmlVoorKeuze = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
        </I18nProvider>
      );
      expect(htmlVoorKeuze).toContain('data-testid="analysetafel-contract-kiezer-btn"');
      expect(htmlVoorKeuze).toContain('data-testid="analysetafel-contract-kiezer-popover"');
      expect(htmlVoorKeuze).toContain('absolute');
      for (const n of [1, 2, 3, 4, 5, 6, 7]) {
        expect(htmlVoorKeuze).toContain(`data-testid="contract-kiezer-niveau-${n}"`);
      }
      for (const tr of ['klaveren', 'ruiten', 'harten', 'schoppen', 'SA']) {
        expect(htmlVoorKeuze).toContain(`data-testid="contract-kiezer-troef-${tr}"`);
      }
      for (const dbl of ['-', 'X', 'XX']) {
        expect(htmlVoorKeuze).toContain(`data-testid="contract-kiezer-dbl-${dbl}"`);
      }
      for (const seat of ['Noord', 'Oost', 'Zuid', 'West']) {
        expect(htmlVoorKeuze).toContain(`data-testid="contract-kiezer-leider-${seat}"`);
      }
      expect(htmlVoorKeuze).toContain('data-testid="contract-kiezer-toepassen-btn"');
      expect(htmlVoorKeuze).not.toContain('analysetafel.geverLabel');
      expect(htmlVoorKeuze).toContain('Gever:');
      expect(htmlVoorKeuze).toContain('>Noord</strong>');

      // Controleer EN en FR vertalingen (NT in EN, SA in FR) en geen ruwe sleutels
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BoardTable userRole="speler" initieelContractKiezerOpen={true} />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Choose contract');
      expect(htmlEn).toContain('>NT</button>');
      expect(htmlEn).not.toContain('analysetafel.geverLabel');
      expect(htmlEn).toContain('Dealer:');
      expect(htmlEn).toContain('>North</strong>');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BoardTable userRole="speler" initieelContractKiezerOpen={true} />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Choisir contrat');
      expect(htmlFr).toContain('>SA</button>');
      expect(htmlFr).not.toContain('analysetafel.geverLabel');
      expect(htmlFr).toContain('Donneur :');
      expect(htmlFr).toContain('>Nord</strong>');

      // 2. Pas contract & leider toe op het actieve analysebord
      const actief = getActiveHistoryGame();
      expect(actief).toBeDefined();
      const updated = pasContractEnLeiderToeOpActiefSpel(actief!.id, {
        niveau: 6,
        troef: 'SA',
        doublering: 'XX',
        leider: 'Noord',
      });
      expect(updated?.contractString).toBe('6SAXX door Noord');
      expect(analyseStore.getSnapshot().actiefSpel?.contractString).toBe('6SAXX door Noord');
      expect(analyseStore.getSnapshot().actiefSpel?.leider).toBe('Noord');

      // 3. Analysetafel neemt direct het nieuwe contract, leider en uitkomer (Oost = links van Noord) over
      const htmlNaKeuze = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="trainer" />
        </I18nProvider>
      );
      expect(htmlNaKeuze).toContain('6SAXX door Noord');
      expect(htmlNaKeuze).toContain('Spel 1 / 2: 6SAXX door Noord');
      expect(htmlNaKeuze).toContain('Leider:');
      expect(htmlNaKeuze).toContain('Noord');
    });
  });

  describe('3. Versienummer & UI-standaard documentatie (Grondregel B8 & B17)', () => {
    it('zet versienummer op >= Alpha 0.272 en documenteert Sessie 272 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(272);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

      const uiStandaard = fs.readFileSync(
        path.resolve(__dirname, '../docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 272');
      expect(uiStandaard).toContain('analysetafel-contract-kiezer-popover');
    });
  });
});
