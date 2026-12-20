import * as fs from 'node:fs';
import * as path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Card } from '../src/ui/Card';
import { HandView } from '../src/ui/HandView';
import { PlayTable, DichteKaart } from '../src/ui/components/PlayTable';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { GameTable } from '../src/ui/components/GameTable';
import { BoardTable } from '../src/ui/BoardTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { clearGameHistory, addCompletedGame, setActiveGameId } from '../src/store/gameHistoryStore';
import { resetAnalyse, setReplayCursor } from '../src/store/analyseStore';
import { Kleur, Rang, type Card as BridgeCard, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';

function k(kleur: Kleur, rang: Rang): BridgeCard {
  return { kleur, rang };
}

function maakVolledigeHanden(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', BridgeCard[]> {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return {
    Noord: rangen.map((r) => k(Kleur.Schoppen, r)),
    Oost: rangen.map((r) => k(Kleur.Harten, r)),
    Zuid: rangen.map((r) => k(Kleur.Ruiten, r)),
    West: rangen.map((r) => k(Kleur.Klaveren, r)),
  };
}

function maakAnalyseDeal(): Deal {
  const h = maakVolledigeHanden();
  return {
    north: h.Noord,
    east: h.Oost,
    south: h.Zuid,
    west: h.West,
  };
}

function maakAnalyseSpel(): CompletedGame {
  const deal = maakAnalyseDeal();
  return {
    id: 'sessie258-analyse-game',
    timestamp: new Date('2026-11-29T08:00:00Z').getTime(),
    boardNumber: 3,
    contract: {
      bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Zuid',
    leider: 'Zuid',
    tricksMade: 9,
    score: 400,
    vulnerability: 'None',
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Klaveren,
        troefKleur: null,
        uitkomst: 'West',
        winnaar: 'West',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Klaveren, Rang.Aas) },
          { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Twee) },
          { speler: 'Zuid', kaart: k(Kleur.Ruiten, Rang.Twee) },
        ],
      },
    ],
    gever: 'Zuid',
  };
}

describe('Sessie 258 — Geen dubbel kaartkader, Zero Layout Shift & UI-richtlijnen', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, kaartSet: 'set4-4color' });
    userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, kaartSet: 'set4-4color' });
    clearGameHistory();
    resetAnalyse();
  });

  describe('1. Werkafspraken & Zero Layout Shift documentatie in AGENTS.md', () => {
    it('documenteert ZIP-export sync-workflow en de permanente Zero Layout Shift regel in AGENTS.md', () => {
      const agentsPad = path.resolve(process.cwd(), 'AGENTS.md');
      expect(fs.existsSync(agentsPad)).toBe(true);
      const inhoud = fs.readFileSync(agentsPad, 'utf8');
      expect(inhoud).toMatch(/ZIP/i);
      expect(inhoud).toContain('Zero Layout Shift');
      expect(inhoud).toContain('invisible');
      expect(inhoud).toContain('opacity-0');
      expect(inhoud).toContain('tabular-nums');
    });
  });

  describe('2. Geen dubbel kaartkader in Card.tsx en HandView.tsx & geen binnenvak om Zuid-hand', () => {
    it('rendert Card zonder border-slate-300 of bg-white en gebruikt bg-transparent border-0 p-0 met ring-2 ring-amber-400 voor selectie en hover', () => {
      const standaardHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Card
            kaart={k(Kleur.Schoppen, Rang.Aas)}
            kaartSet="set4-4color"
            onClick={() => {}}
          />
        </I18nProvider>
      );
      const btnTag = standaardHtml.match(/<button\b[^>]*>/)?.[0] ?? '';
      const imgTag = standaardHtml.match(/<img\b[^>]*>/)?.[0] ?? '';
      expect(btnTag).toContain('bg-transparent');
      expect(btnTag).toContain('border-0');
      expect(btnTag).toContain('p-0');
      expect(btnTag).toContain('opacity-100');
      expect(btnTag).not.toContain('bg-white');
      expect(imgTag).toContain('bg-transparent');
      expect(imgTag).not.toContain('bg-white');
      expect(btnTag).not.toContain('shadow-xs');
      expect(btnTag).not.toContain('border-slate-300');
      expect(btnTag).toContain('hover:ring-2');
      expect(btnTag).toContain('hover:ring-amber-400');

      const geselecteerdHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Card
            kaart={k(Kleur.Schoppen, Rang.Aas)}
            kaartSet="set4-4color"
            selected={true}
            onClick={() => {}}
          />
        </I18nProvider>
      );
      const selectedBtn = geselecteerdHtml.match(/<button\b[^>]*>/)?.[0] ?? '';
      expect(selectedBtn).toContain('bg-transparent');
      expect(selectedBtn).toContain('border-0');
      expect(selectedBtn).toContain('p-0');
      expect(selectedBtn).toContain('ring-2');
      expect(selectedBtn).toContain('ring-amber-400');
      expect(selectedBtn).not.toContain('bg-white');
      expect(selectedBtn).not.toContain('border-amber-500');
    });

    it('rendert HandView-kaarten zonder border-slate-300 of bg-white en gebruikt bg-transparent border-0 p-0 met ring-2 ring-amber-400 bij selectie en hover', () => {
      const hand = [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Harten, Rang.Heer)];
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={hand}
            windrichting="West"
            kaartSet="set3-2color"
            geselecteerdeKaart={hand[0]}
            hoveredKaart={hand[1]}
            onKaartKlik={() => {}}
          />
        </I18nProvider>
      );

      const kaartAas = html.match(/<button[^>]*data-testid="kaart-knop-schoppen-A"[^>]*>/)?.[0] ?? '';
      const kaartHeer = html.match(/<button[^>]*data-testid="kaart-knop-harten-K"[^>]*>/)?.[0] ?? '';
      expect(kaartAas).toContain('bg-transparent');
      expect(kaartAas).toContain('border-0');
      expect(kaartAas).toContain('p-0');
      expect(kaartAas).toContain('ring-2');
      expect(kaartAas).toContain('ring-amber-400');
      expect(kaartAas).not.toContain('bg-white');
      expect(kaartAas).not.toContain('border-amber-500');
      expect(kaartAas).not.toContain('border-slate-300');

      expect(kaartHeer).toContain('bg-transparent');
      expect(kaartHeer).toContain('border-0');
      expect(kaartHeer).toContain('p-0');
      expect(kaartHeer).toContain('ring-2');
      expect(kaartHeer).toContain('ring-amber-400');
      expect(kaartHeer).not.toContain('bg-white');
      expect(kaartHeer).not.toContain('border-emerald-500');
      expect(kaartHeer).not.toContain('border-slate-300');
    });

    it('verwijdert extra kaders ook bij DichteKaart, Noord/OW-handen en voorkeuren-kaartpreview', () => {
      const dichtHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <DichteKaart size="sm" />
        </I18nProvider>
      );
      // Sessie 410: DichteKaart gebruikt rustige bg-white/90 + ring-1 i.p.v. bg-transparent voor beter contrast tegen het groene vilt
      expect(dichtHtml).toContain('border-0');
      expect(dichtHtml).toContain('bg-white/90');
      expect(dichtHtml).toContain('ring-1');
      expect(dichtHtml).not.toContain('border-slate-700');

      const prefsHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayerPreferencesModal
            onClose={() => {}}
            onSave={() => {}}
            preferences={DEFAULT_PREFERENCES}
          />
        </I18nProvider>
      );
      const waaierDeel =
        prefsHtml.split('data-testid="kaartset-waaier-set4-4color"')[1]?.split('</button>')[0] ?? '';
      expect(waaierDeel).not.toContain('border-slate-300');
      expect(waaierDeel).toContain('border-0');
    });

    it('verwijdert het binnenste omkaderde vak om de hand van Zuid op het speelscherm (spelen én bieden)', () => {
      const handen = maakVolledigeHanden();
      const speelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      const zuidBlok = speelHtml.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const zuidFanDiv = zuidBlok.match(/<div[^>]*class="[^"]*mybridge-hand-fan[^"]*"/)?.[0] ?? '';
      expect(zuidFanDiv).toBeTruthy();
      expect(zuidFanDiv).not.toContain('bg-[#143820]');
      expect(zuidFanDiv).not.toContain('border-[#2d6a42]');

      const noordBlok = speelHtml.split('data-testid="noord-seat-hand"')[1]?.split('data-seat-positie="links"')[0] ?? '';
      expect(noordBlok).not.toContain('border-[#2d6a42]');
      expect(noordBlok).not.toContain('bg-[#143820]');

      const biedHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );
      const biedBlok = biedHtml.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      const biedFanDiv = biedBlok.match(/<div[^>]*class="[^"]*mybridge-hand-fan[^"]*"/)?.[0] ?? '';
      expect(biedFanDiv).toBeTruthy();
      expect(biedFanDiv).not.toContain('bg-[#1b4d29]');
      expect(biedFanDiv).not.toContain('border-[#388e53]');
    });
  });

  describe('3. Speeltafel: nul verspringen tijdens en na het spelen van een slag', () => {
    it('reserveert vaste hoogtes op de handcontainers van Zuid, Noord en zijhanden en voegt geen p-0.5 toe op winnende slagkaart', () => {
      const handen = maakVolledigeHanden();
      const legeSlagHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={[]}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={{ Noord: [], Oost: [], Zuid: [], West: [] }}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      // Zuid & Noord handfan hebben ook op Desktop expliciete vaste hoogte (zelfs bij 0 kaarten)
      const zuidLeeg = legeSlagHtml.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const zuidLeegFanTag = zuidLeeg.match(/<div[^>]*mybridge-hand-fan[^>]*>/)?.[0] ?? '';
      expect(zuidLeegFanTag).toMatch(/style="height:\s*\d+px"/);

      const noordLeeg = legeSlagHtml
        .split('data-testid="noord-seat-hand"')[1]
        ?.split('data-seat-positie="links"')[0] ?? '';
      expect(noordLeeg).toMatch(/style="height:\s*\d+px"/);

      // Slagwinnaar-slot verandert nooit padding (geen p-0.5) en heeft exacte slagKaartDims breedte/hoogte
      const gewonnenSlagHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[
              { speler: 'West', kaart: k(Kleur.Harten, Rang.Twee) },
              { speler: 'Noord', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Aas) },
              { speler: 'Zuid', kaart: k(Kleur.Harten, Rang.Vier) },
            ]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Oost"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            isMobielOfTablet={false}
            onVolgendeSlag={() => {}}
          />
        </I18nProvider>
      );
      const windroosBlok = gewonnenSlagHtml
        .split('data-testid="windroos-slag"')[1]
        .split('data-testid="centrale-slag-melding"')[0];
      expect(windroosBlok).not.toContain('p-0.5');
      expect(windroosBlok).toContain('width:82px;height:128px');
      expect(gewonnenSlagHtml).toContain('tabular-nums');
    });

    it('reserveert in OwDummyHand en OwLeiderGeslotenHand de volledige kaarthoogte per rij ook bij 0 kaarten in een kleur', () => {
      const dummyHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={[]}
            aanDeBeurt="Oost"
            onSpeelKaart={() => {}}
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            alleHanden={{
              Noord: [],
              Oost: [k(Kleur.Schoppen, Rang.Aas)],
              Zuid: [],
              West: [k(Kleur.Schoppen, Rang.Heer)],
            }}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      // Lege en gevulde dummy-rijen behouden exact 128px hoogte op desktop (gelijk aan Zuid in Sessie 265)
      const rijen = [...dummyHtml.matchAll(/data-testid="ow-dummy-rij-[^"]+"[^>]*>/g)].map((m) => m[0]);
      expect(rijen).toHaveLength(4);
      for (const rijTag of rijen) {
        expect(rijTag).toContain('128px');
      }

      // Compacte gesloten OW-leider stapel behoudt vaste dimensies zonder layout-shift
      const leiderBlok = dummyHtml.split('data-testid="gesloten-hand-stapel-oost"')[1] ?? '';
      expect(leiderBlok).toContain('height:64px');
    });
  });

  describe('4. Analysetafel: nul verspringen in middenvierkant en kleurrijen van HandView', () => {
    it('houdt de 4 slots in actieve-slag-arena exact even groot als size="sm" kaarten (w-7 h-10 mybridge-card-fluid-sm)', () => {
      const game = maakAnalyseSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);
      setReplayCursor(1); // 1 kaart gespeeld (West), 3 slots leeg

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable />
        </I18nProvider>
      );

      const arenaBlok = html
        .split('data-testid="actieve-slag-arena"')[1]
        .split('data-testid="kaartentafel-hand-east"')[0];

      // Elk slot heeft vaste hoogte voor label + w-10 h-14 kaart (size="md")
      const slotTags = [...arenaBlok.matchAll(/data-testid="slag-arena-slot-(?:north|west|east|south)"[^>]*>/g)].map(
        (m) => m[0]
      );
      expect(slotTags).toHaveLength(4);
      for (const slot of slotTags) {
        expect(slot).toContain('h-[74px]');
      }

      // Lege slots gebruiken dezelfde size="md" afmetingen inclusief mybridge-card-fluid-md
      expect(arenaBlok).toContain('w-10 h-14 mybridge-card-fluid-md');
    });

    it('geeft elke kleurrij (♠ ♥ ♦ ♣) en 1-rij hand in HandView een vaste kaarthoogte ook bij 0 kaarten', () => {
      // Compact 4-rijen zonder kaarten in harten/ruiten/klaveren
      const compactHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={[k(Kleur.Schoppen, Rang.Aas)]} windrichting="West" compact={true} kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );
      for (const kleur of [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren]) {
        const rijTag = compactHtml.match(new RegExp(`<div[^>]*data-testid="kleur-rij-${kleur}"[^>]*>`))?.[0] ?? '';
        expect(rijTag).toContain('h-[46px] sm:h-[52px] lg:h-[58px]');
      }

      // 1-rij modus met 0 kaarten behoudt volledige kaarthoogte (h-[56px] sm:h-[68px] md:h-[72px])
      const eenRijLeegHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={[]} windrichting="Zuid" opEenRij={true} kaartWeergaveModus="gespreid" />
        </I18nProvider>
      );
      const eenRijTag =
        eenRijLeegHtml.match(/<div[^>]*data-testid="handview-een-rij-zuid"[^>]*>/)?.[0] ?? '';
      expect(eenRijTag).toContain('h-[56px] sm:h-[68px] md:h-[72px]');
    });
  });
});
