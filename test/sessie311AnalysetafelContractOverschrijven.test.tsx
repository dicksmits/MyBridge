import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { BoardTable } from '../src/ui/BoardTable';
import {
  importeerPbnZittingVoorAnalyse,
  pasHandmatigContractToeOpSpel,
} from '../src/engine/pbn';
import {
  clearGameHistory,
  laadPbnZittingInGameHistory,
  getActiveHistoryGame,
  pasContractEnLeiderToeOpActiefSpel,
  herstelOrigineelContractOpActiefSpel,
  getOrigineelSpelVoorContractHerstel,
} from '../src/store/gameHistoryStore';
import { analyseStore, getOpeningLeaderPure } from '../src/store/analyseStore';
import { berekenDoubleDummySlagen } from '../src/engine/double-dummy';
import { Kleur } from '../src/types/cards';

const PBN_COMPLEET_MET_SLAGEN = `
[Event "MyBridge Game"]
[Site "MyBridge"]
[Date "2026.12.05"]
[Board "6"]
[Dealer "E"]
[Vulnerable "EW"]
[Deal "N:9.Q753.JT98.KJ52 84.8642.AK73.874 K63.AJT.6542.QT9 AQJT752.K9.Q.A63"]
[Declarer "E"]
[Contract "1NT"]
[Result "8"]
[Auction "E"]
Pass Pass 1S Pass
1NT Pass Pass Pass
[Play "S"]
D2 DQ D8 D3
S3 SQ S9 S4
S6 SA H3 S8
SK SJ H5 H2
CT CA C2 C4
*
`;

const PBN_RONDGEPAST = `
[Event "Passed Out Board"]
[Board "7"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:9.Q753.JT98.KJ52 84.8642.AK73.874 K63.AJT.6542.QT9 AQJT752.K9.Q.A63"]
[Contract "Pass"]
[Auction "N"]
Pass Pass Pass Pass
`;

describe('Sessie 311 (na alpha v0.302.0) — Analysetafel: Vrij contract & leider kiezen en overschrijven', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  it('1. Toont de contract- & leiderkiezer óók bij een volledig PBN-spel met voorgeselecteerd huidig contract in NL, EN en FR', () => {
    const games = importeerPbnZittingVoorAnalyse(PBN_COMPLEET_MET_SLAGEN);
    expect(games).toHaveLength(1);
    expect(games[0].contractString).toContain('1SA');
    expect(games[0].leider).toBe('Oost');
    expect(games[0].slagen.length).toBeGreaterThan(0);

    laadPbnZittingInGameHistory(games);

    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );

    // Knop en zwevende popover zijn altijd bereikbaar, ook bij een compleet PBN-spel
    expect(htmlNl).toContain('data-testid="analysetafel-contract-kiezer-btn"');
    expect(htmlNl).toContain('Contract wijzigen');
    expect(htmlNl).toContain('data-testid="analysetafel-contract-kiezer-popover"');
    expect(htmlNl).toContain('data-contract-overschreven="false"');

    // Huidige contractwaarden (1SA door Oost, ongedoubleerd) staan standaard voorgeselecteerd
    expect(htmlNl).toMatch(/data-testid="contract-kiezer-niveau-1"[^>]*aria-pressed="true"/);
    expect(htmlNl).toMatch(/data-testid="contract-kiezer-troef-SA"[^>]*aria-pressed="true"/);
    expect(htmlNl).toMatch(/data-testid="contract-kiezer-dbl--"[^>]*aria-pressed="true"/);
    expect(htmlNl).toMatch(/data-testid="contract-kiezer-leider-Oost"[^>]*aria-pressed="true"/);

    // Drietalige dekking (B16: NL / EN / FR, NT in EN, SA in NL/FR, geen ruwe i18n-sleutels)
    expect(htmlNl).not.toContain('analysetafel.contractKiezer.');

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BoardTable userRole="speler" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlEn).toContain('data-testid="analysetafel-contract-kiezer-btn"');
    expect(htmlEn).toContain('Change contract');
    expect(htmlEn).toContain('>NT</button>');
    expect(htmlEn).not.toContain('analysetafel.contractKiezer.');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BoardTable userRole="speler" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlFr).toContain('data-testid="analysetafel-contract-kiezer-btn"');
    expect(htmlFr).toContain('Modifier contrat');
    expect(htmlFr).toContain('>SA</button>');
    expect(htmlFr).not.toContain('analysetafel.contractKiezer.');
  });

  it('2. Overschrijven van contract/leider bij een spel met gespeelde PBN-slagen wist incompatibele slagen en zet het bord schoon op slag 1 (zonder inputmutatie)', () => {
    const [orig] = importeerPbnZittingVoorAnalyse(PBN_COMPLEET_MET_SLAGEN);
    expect(orig.slagen.length).toBe(5);
    expect(orig.leider).toBe('Oost');

    // Overschrijf 1SA door Oost -> 4♠ door West (andere leider & andere troefkleur)
    const overschreven4S = pasHandmatigContractToeOpSpel(orig, {
      niveau: 4,
      troef: 'schoppen',
      doublering: '-',
      leider: 'West',
    });

    // Origineel blijft ongemuteerd (B10)
    expect(orig.leider).toBe('Oost');
    expect(orig.slagen.length).toBe(5);

    // Nieuw spel staat schoon op slag 1 zonder conflicterende 1SA-slagen
    expect(overschreven4S.contract?.level).toBe(4);
    expect(overschreven4S.contract?.suit).toBe('spades');
    expect(overschreven4S.contract?.declarer).toBe('west');
    expect(overschreven4S.leider).toBe('West');
    expect(overschreven4S.contractString).toBe('4♠ door West');
    expect(overschreven4S.slagen).toHaveLength(0);
    expect(overschreven4S.tricksMade).toBe(0);
    expect(overschreven4S.score).toBe(0);

    // Ook bij dezelfde leider maar andere troefkleur (1SA door Oost -> 4♠ door Oost) worden oude 1SA-slagen gewist
    const overschrevenZelfdeLeiderAndereTroef = pasHandmatigContractToeOpSpel(orig, {
      niveau: 4,
      troef: 'schoppen',
      doublering: 'X',
      leider: 'Oost',
    });
    expect(overschrevenZelfdeLeiderAndereTroef.slagen).toHaveLength(0);
    expect(overschrevenZelfdeLeiderAndereTroef.contractString).toBe('4♠X door Oost');

    // Alleen niveau/doublering wijzigen met dezelfde leider en troefkleur (1SA -> 2SAX door Oost) behoudt de geldige slagen
    const alleenNiveauEnDbl = pasHandmatigContractToeOpSpel(orig, {
      niveau: 2,
      troef: 'SA',
      doublering: 'X',
      leider: 'Oost',
    });
    expect(alleenNiveauEnDbl.slagen).toHaveLength(5);
    expect(alleenNiveauEnDbl.contractString).toBe('2SAX door Oost');
  });

  it('3. Store & Analysetafel werken uitkomst, DDS-highlight en herstel naar origineel PBN-contract direct bij (O -> W en terug)', () => {
    const games = importeerPbnZittingVoorAnalyse(PBN_COMPLEET_MET_SLAGEN);
    laadPbnZittingInGameHistory(games);
    const actiefVoor = getActiveHistoryGame()!;
    expect(getOpeningLeaderPure(actiefVoor.leider)).toBe('south');
    expect(getOrigineelSpelVoorContractHerstel(actiefVoor.id)).toBeUndefined();

    // Overschrijf naar 4♠ door West
    const bijgewerkt = pasContractEnLeiderToeOpActiefSpel(actiefVoor.id, {
      niveau: 4,
      troef: 'schoppen',
      doublering: '-',
      leider: 'West',
    });
    expect(bijgewerkt).toBeDefined();
    expect(bijgewerkt?.leider).toBe('West');
    expect(bijgewerkt?.slagen).toHaveLength(0);
    expect(getOpeningLeaderPure(bijgewerkt?.leider)).toBe('north');
    expect(analyseStore.getSnapshot().replayCursor).toBe(0);
    expect(analyseStore.getSnapshot().maxSteps).toBe(0);
    expect(analyseStore.getSnapshot().actiefSpel?.contractString).toBe('4♠ door West');
    expect(getOrigineelSpelVoorContractHerstel(actiefVoor.id)?.leider).toBe('Oost');

    // DDS-matrix voor Bord 6 geeft voor West in ♠ exact de maakbare slagen
    const dds = berekenDoubleDummySlagen(bijgewerkt!.deal);
    expect(dds.slagen.west[Kleur.Schoppen]).toBeGreaterThanOrEqual(9);

    // BoardTable toont 4♠ door West, markeert de actieve DDS-cel (west, schoppen) en biedt Herstel origineel in NL/EN/FR
    const htmlOverschrevenNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlOverschrevenNl).toContain('4♠ door West');
    expect(htmlOverschrevenNl).toContain('data-contract-overschreven="true"');
    expect(htmlOverschrevenNl).toContain('data-testid="contract-kiezer-herstel-btn"');
    expect(htmlOverschrevenNl).toContain('Herstel origineel');
    expect(htmlOverschrevenNl).toContain('data-testid="dds-cel-west-schoppen"');
    expect(htmlOverschrevenNl).toMatch(
      /data-testid="dds-cel-west-schoppen"[^>]*data-active-contract-cell="true"/
    );

    const htmlOverschrevenEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlOverschrevenEn).toContain('Restore original');

    const htmlOverschrevenFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlOverschrevenFr).toContain("Rétablir l&#x27;original");

    // Herstel naar originele PBN-contract herstelt ook leider, slagen en opening leader
    const hersteld = herstelOrigineelContractOpActiefSpel(actiefVoor.id);
    expect(hersteld).toBeDefined();
    expect(hersteld?.leider).toBe('Oost');
    expect(hersteld?.contract?.suit).toBe('notrump');
    expect(hersteld?.slagen).toHaveLength(5);
    expect(getOpeningLeaderPure(hersteld?.leider)).toBe('south');
    expect(getOrigineelSpelVoorContractHerstel(actiefVoor.id)).toBeUndefined();
    expect(analyseStore.getSnapshot().maxSteps).toBe(20);
  });

  it('4. Ondersteunt alle 4 windrichtingen (N/O/Z/W -> juiste uitkomer links van leider), kleur <-> SA en rondgepast spel overschrijven + herstellen', () => {
    const games = importeerPbnZittingVoorAnalyse(PBN_RONDGEPAST);
    expect(games[0].isRondgepast).toBe(true);
    laadPbnZittingInGameHistory(games);
    const id = games[0].id;

    // Ook bij een rondgepast spel is de contractkiezer zichtbaar en kan een vrij contract worden gekozen
    const htmlRondgepast = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={false} />
      </I18nProvider>
    );
    expect(htmlRondgepast).toContain('data-testid="analysetafel-contract-kiezer-btn"');

    // Controleer alle 4 leiders en hun exacte uitkomer links (Law 41A / 44C)
    const combinaties = [
      { leider: 'Noord' as const, verwachtUitkomer: 'east', troef: 'klaveren' as const, niveau: 3 as const },
      { leider: 'Oost' as const, verwachtUitkomer: 'south', troef: 'ruiten' as const, niveau: 5 as const },
      { leider: 'Zuid' as const, verwachtUitkomer: 'west', troef: 'harten' as const, niveau: 4 as const },
      { leider: 'West' as const, verwachtUitkomer: 'north', troef: 'SA' as const, niveau: 6 as const },
    ];

    for (const c of combinaties) {
      const res = pasContractEnLeiderToeOpActiefSpel(id, {
        niveau: c.niveau,
        troef: c.troef,
        doublering: '-',
        leider: c.leider,
      });
      expect(res?.isRondgepast).toBe(false);
      expect(res?.leider).toBe(c.leider);
      expect(getOpeningLeaderPure(res?.leider)).toBe(c.verwachtUitkomer);
    }

    // Herstel zet het rondgepaste spel weer exact terug op isRondgepast = true
    const terug = herstelOrigineelContractOpActiefSpel(id);
    expect(terug?.isRondgepast).toBe(true);
    expect(terug?.contract).toBeNull();
    expect(terug?.leider).toBeNull();
  });

  it('5. Toont de contract- & leiderkiezer óók op een vrij bord (zonder actief spel) en vanuit de Handwerkplaats (composedInspectie), gecentreerd binnen de viewport zonder afsnijden', () => {
    // A. Vrij bord (lege historie, geen activeGame)
    clearGameHistory();
    const htmlVrijBord = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable userRole="trainer" initieelContractKiezerOpen={true} />
      </I18nProvider>
    );
    expect(htmlVrijBord).toContain('data-testid="analysetafel-contract-kiezer-btn"');
    expect(htmlVrijBord).toContain('data-testid="analysetafel-contract-kiezer-backdrop"');
    expect(htmlVrijBord).toContain('data-testid="analysetafel-contract-kiezer-popover"');
    expect(htmlVrijBord).toContain('Contract kiezen');
    // Dialoog gebruikt fixed inset-0 gecentreerde overlay (nooit meer absolute right-0 buiten de linkerrand)
    expect(htmlVrijBord).toMatch(/data-testid="analysetafel-contract-kiezer-backdrop"[^>]*class="[^"]*fixed inset-0/);
    expect(htmlVrijBord).toMatch(/data-testid="analysetafel-contract-kiezer-popover"[^>]*aria-modal="true"/);
    expect(htmlVrijBord).not.toMatch(/data-testid="analysetafel-contract-kiezer-popover"[^>]*class="[^"]*right-0/);
    // BoardTable behoudt overflow-x-hidden (Sessie 254-invariant) zonder dat de fixed dialoog wordt afgesneden
    expect(htmlVrijBord).toContain('overflow-x-hidden');

    // B. Handwerkplaats -> "Bekijk in Analyse" (composedInspectie met 1NT door E)
    const [spel] = importeerPbnZittingVoorAnalyse(PBN_COMPLEET_MET_SLAGEN);
    const htmlComposed = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable
          userRole="trainer"
          initieelContractKiezerOpen={true}
          composedInspectie={{
            deal: spel.deal,
            boardNumber: 6,
            dealer: 'E',
            vulnerable: 'EW',
            contract: '1NT',
            declarer: 'E',
          }}
        />
      </I18nProvider>
    );
    expect(htmlComposed).toContain('data-testid="analysetafel-contract-kiezer-btn"');
    expect(htmlComposed).toContain('Contract wijzigen');
    expect(htmlComposed).toContain('data-testid="analysetafel-contract-kiezer-popover"');
    expect(htmlComposed).toMatch(/data-testid="contract-kiezer-niveau-1"[^>]*aria-pressed="true"/);
    expect(htmlComposed).toMatch(/data-testid="contract-kiezer-troef-SA"[^>]*aria-pressed="true"/);
    expect(htmlComposed).toMatch(/data-testid="contract-kiezer-leider-Oost"[^>]*aria-pressed="true"/);
  });
});
