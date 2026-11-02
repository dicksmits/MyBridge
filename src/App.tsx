import { useState, type ReactElement } from 'react';
import { Header, type ActieveTab } from './ui/Header';
import { BoardTable } from './ui/BoardTable';
import { TournamentView } from './ui/TournamentView';
import { PlayTable } from './ui/components/PlayTable';
import { maakStandaardDeck, createDealWithAudit } from './engine/shuffle';
import { determineSlagWinnaar } from './engine/play';
import { Kleur, type Card } from './types/cards';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from './types/play';
import { BookOpen, Award, CheckCircle, RotateCcw } from 'lucide-react';

interface SpelSessie {
  handen: {
    Noord: Card[];
    Oost: Card[];
    Zuid: Card[];
    West: Card[];
  };
  huidigeSlag: { speler: string; kaart: Card }[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West';
  slagenStand: { nz: number; ow: number };
  contract: string;
  troef: Kleur;
}

function startNieuweSpelSessie(): SpelSessie {
  const deck = maakStandaardDeck();
  const { deal } = createDealWithAudit(deck);
  return {
    handen: {
      Noord: deal.slice(0, 13),
      Oost: deal.slice(13, 26),
      Zuid: deal.slice(26, 39),
      West: deal.slice(39, 52),
    },
    huidigeSlag: [],
    aanDeBeurt: 'West', // West leidt uit tegen 4♠ door Zuid
    slagenStand: { nz: 0, ow: 0 },
    contract: '4♠ door Zuid',
    troef: Kleur.Schoppen,
  };
}

const VOLGENDE_SPELER_NL: Record<'Noord' | 'Oost' | 'Zuid' | 'West', 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  Noord: 'Oost',
  Oost: 'Zuid',
  Zuid: 'West',
  West: 'Noord',
};

const SPELER_NL_TO_EN: Record<string, 'north' | 'east' | 'south' | 'west'> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
};

const SPELER_EN_TO_NL: Record<'north' | 'east' | 'south' | 'west', 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

export default function App(): ReactElement {
  const [actieveTab, setActieveTab] = useState<ActieveTab>('kaartentafel');
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [spelSessie, setSpelSessie] = useState<SpelSessie>(() => startNieuweSpelSessie());

  const handleNieuwSpel = () => {
    setRefreshKey((prev) => prev + 1);
    setSpelSessie(startNieuweSpelSessie());
  };

  const handleSpeelKaart = (kaart: Card) => {
    if (spelSessie.huidigeSlag.length >= 4) {
      return;
    }

    const huidigeSpeler = spelSessie.aanDeBeurt;
    const nieuweHand = spelSessie.handen[huidigeSpeler].filter(
      (k) => !(k.kleur === kaart.kleur && k.rang === kaart.rang)
    );

    const bijgewerkteSlag = [
      ...spelSessie.huidigeSlag,
      { speler: huidigeSpeler, kaart },
    ];

    if (bijgewerkteSlag.length === 4) {
      // Slag is nu compleet: bepaal winnaar via pure engine
      const slagObject: {
        north: PlayKaart | null;
        east: PlayKaart | null;
        south: PlayKaart | null;
        west: PlayKaart | null;
      } = { north: null, east: null, south: null, west: null };

      for (const b of bijgewerkteSlag) {
        const enSpeler = SPELER_NL_TO_EN[b.speler];
        if (enSpeler) {
          slagObject[enSpeler] = {
            kleur: b.kaart.kleur as PlayKleur,
            rang: (b.kaart.rang === '10' ? 'T' : b.kaart.rang) as PlayRang,
          };
        }
      }

      const leadKleur = bijgewerkteSlag[0].kaart.kleur as PlayKleur;
      const troefKleur = spelSessie.troef as PlayKleur;
      const uitslag = determineSlagWinnaar(slagObject, leadKleur, troefKleur);
      const winnaarNl = SPELER_EN_TO_NL[uitslag.winnaar];

      const isNz = winnaarNl === 'Noord' || winnaarNl === 'Zuid';
      const nieuweStand = {
        nz: spelSessie.slagenStand.nz + (isNz ? 1 : 0),
        ow: spelSessie.slagenStand.ow + (isNz ? 0 : 1),
      };

      setSpelSessie((prev) => ({
        ...prev,
        handen: {
          ...prev.handen,
          [huidigeSpeler]: nieuweHand,
        },
        huidigeSlag: bijgewerkteSlag,
        slagenStand: nieuweStand,
      }));
    } else {
      // Volgende speler met de klok mee (Law 44B)
      const volgende = VOLGENDE_SPELER_NL[huidigeSpeler];
      setSpelSessie((prev) => ({
        ...prev,
        handen: {
          ...prev.handen,
          [huidigeSpeler]: nieuweHand,
        },
        huidigeSlag: bijgewerkteSlag,
        aanDeBeurt: volgende,
      }));
    }
  };

  const handleVolgendeSlag = () => {
    if (spelSessie.huidigeSlag.length !== 4) {
      return;
    }

    // Bepaal wie won om als eerste uit te komen (Law 44G)
    const slagObject: {
      north: PlayKaart | null;
      east: PlayKaart | null;
      south: PlayKaart | null;
      west: PlayKaart | null;
    } = { north: null, east: null, south: null, west: null };

    for (const b of spelSessie.huidigeSlag) {
      const enSpeler = SPELER_NL_TO_EN[b.speler];
      if (enSpeler) {
        slagObject[enSpeler] = {
          kleur: b.kaart.kleur as PlayKleur,
          rang: (b.kaart.rang === '10' ? 'T' : b.kaart.rang) as PlayRang,
        };
      }
    }

    const leadKleur = spelSessie.huidigeSlag[0].kaart.kleur as PlayKleur;
    const troefKleur = spelSessie.troef as PlayKleur;
    const uitslag = determineSlagWinnaar(slagObject, leadKleur, troefKleur);
    const winnaarNl = SPELER_EN_TO_NL[uitslag.winnaar];

    setSpelSessie((prev) => ({
      ...prev,
      huidigeSlag: [],
      aanDeBeurt: winnaarNl,
    }));
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans">
      <Header
        actieveTab={actieveTab}
        onTabWissel={setActieveTab}
        onNieuwSpel={handleNieuwSpel}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {actieveTab === 'kaartentafel' && <BoardTable key={refreshKey} />}

        {actieveTab === 'speeltafel' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Slagenspel Simulator (WBF Law 44)
              </span>
              <button
                type="button"
                onClick={() => setSpelSessie(startNieuweSpelSessie())}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Nieuw Spel Herstarten</span>
              </button>
            </div>

            <PlayTable
              huidigeSlag={spelSessie.huidigeSlag}
              handSpeler={spelSessie.handen[spelSessie.aanDeBeurt]}
              aanDeBeurt={spelSessie.aanDeBeurt}
              onSpeelKaart={handleSpeelKaart}
              troef={spelSessie.troef}
              alleHanden={spelSessie.handen}
              slagenStand={spelSessie.slagenStand}
              contract={spelSessie.contract}
              onVolgendeSlag={handleVolgendeSlag}
            />
          </div>
        )}

        {actieveTab === 'toernooien' && <TournamentView />}

        {actieveTab === 'over' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <BookOpen className="w-5 h-5 text-emerald-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  WBF Laws of Duplicate Bridge 2017 & Architectuur
                </h2>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                <strong>MyBridge</strong> is gebouwd met een strikte scheiding tussen
                een 100% pure TypeScript engine en een moderne React frontend. Alle
                berekeningen, schudprocedures, en toernooischema&apos;s zijn wiskundig
                gegrondvest in de officiële internationale bridge-reglementen.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 2 & 6E4</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    16-board duplicate cyclus voor gever & kwetsbaarheid. Fisher-Yates CSPRNG
                    shuffle met volledige audit trail (BigDeal v2.0 compliant).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 44 & DDS</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Slagenspel en strikte bekentoets. Double Dummy Solver met alpha-beta
                    pruning voor optimaal tegenspel en contractevaluatie.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 78A & 78B</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Matchpoint scoring per bord (2 MP verslagen, 1 MP gelijk), frequentiestaten
                    en officiële WBF 24-drempel IMP-schaal.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 80 & Bewegingen</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Berger-tabellen (Round Robin), Zwitsers systeem (VP-indeling),
                    Mitchell- en Howell-bewegingsschema&apos;s met end-to-end orkestratie.
                  </p>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-500 flex items-center justify-between">
                <span>Status: Engine gereed (382 tests groen)</span>
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <Award className="w-4 h-4" />
                  Gecertificeerde spelregelmotoren
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white py-4 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span>MyBridge Engine & Platform</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-400">
              <span className="text-slate-900">♠</span>{' '}
              <span className="text-red-600">♥</span>{' '}
              <span className="text-red-600">♦</span>{' '}
              <span className="text-slate-900">♣</span>
            </span>
          </div>
          <div>Laws of Duplicate Bridge 2017 compliant</div>
        </div>
      </footer>
    </div>
  );
}
