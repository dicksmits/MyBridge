import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  maakLegeUndoStack,
  pushBiedUndoSnapshot,
  pushSpeelUndoSnapshot,
  popUndoSnapshot,
  type LearningUndoSnapshot,
} from '../src/engine/learningModeHelper';
import { PlayTable } from '../src/ui/components/PlayTable';
import * as GameTableModule from '../src/ui/components/GameTable';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

/**
 * Board 13 (gever Noord, Allen kwetsbaar, 5♠ door Noord, mensPositie = West met ♣Heer).
 */
function maakBord13Deal(): Deal {
  return {
    north: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Twee),
    ],
    east: [
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ],
    south: [
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Vier),
    ],
    west: [
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Vijf),
    ],
  };
}

describe('Sessie 317 — State-regressie oplossen: Gespeelde kaart (♣Heer) blijft in hand na "Actie terugdraaien" en wijzigen van het bod', () => {
  it('1) GameTable.handleUndo zet bij terugdraaien naar een bied-snapshot (snapshot.type === "bidding") alle speelstate (13-kaarten handen uit deal, huidigeSlag, laatsteSlag, slagenStand en refs) schoon terug', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../src/ui/components/GameTable.tsx'),
      'utf-8'
    );

    const biddingUndoMatch = source.match(
      /const handleUndo\s*=\s*\(\)\s*=>\s*\{[\s\S]*?if\s*\(\s*snapshot\.type\s*===\s*'bidding'\s*\)\s*\{[\s\S]*?return;\s*\}/
    );
    expect(biddingUndoMatch).not.toBeNull();
    const biddingUndoBlock = biddingUndoMatch![0];

    // Bij terugdraaien vanuit de speelfase naar de biedfase MOETEN handen naar de 13-kaarten deal
    // en huidigeSlag/laatsteSlag/slagenStand worden gereset, anders blijven 12 kaarten en oude slagkaarten hangen.
    expect(biddingUndoBlock).toContain('setHanden(');
    expect(biddingUndoBlock).toContain('setHuidigeSlag([])');
    expect(biddingUndoBlock).toContain('setLaatsteSlag([])');
    expect(biddingUndoBlock).toContain('setSlagenStand({ nz: 0, ow: 0 })');
  });

  it('2) Reproductie Board 13 (5♠ door N, West speelt ♣Heer in slag 1 -> Actie terugdraaien tot in biedfase -> bod wijzigen -> opnieuw spelen): ♣Heer zit in een schone 13-kaarten hand en verdwijnt uit de hand zodra West ♣Heer speelt', () => {
    const deal = maakBord13Deal();
    const klaverenHeer = k(Kleur.Klaveren, Rang.Heer);
    const klaverenZesOost = k(Kleur.Klaveren, Rang.Zes);
    const klaverenVierZuid = k(Kleur.Klaveren, Rang.Vier);
    const klaverenAasNoord = k(Kleur.Klaveren, Rang.Aas);

    const biedingenVoorWestLaatsteBod: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
    ];

    let undoStack: LearningUndoSnapshot[] = maakLegeUndoStack();
    // West plaatst een bod in de biedfase -> BiedUndoSnapshot op de stack
    undoStack = pushBiedUndoSnapshot(undoStack, {
      biedingen: biedingenVoorWestLaatsteBod,
      aanDeBeurt: 'West',
    });

    // Slag 1 start: Oost komt uit met ♣6, dummy Zuid speelt ♣4. Nu is West aan de beurt.
    const handenBijBeurtWestSlag1 = {
      Noord: [...deal.north], // 13
      Oost: deal.east.filter((c) => !(c.kleur === klaverenZesOost.kleur && c.rang === klaverenZesOost.rang)), // 12
      Zuid: deal.south.filter((c) => !(c.kleur === klaverenVierZuid.kleur && c.rang === klaverenVierZuid.rang)), // 12
      West: [...deal.west], // 13 (met ♣Heer)
    };
    const huidigeSlagBijBeurtWestSlag1 = [
      { speler: 'Oost', kaart: klaverenZesOost },
      { speler: 'Zuid', kaart: klaverenVierZuid },
    ];

    // West speelt ♣Heer -> pushSpeelUndoSnapshot vóór het spelen van ♣Heer
    undoStack = pushSpeelUndoSnapshot(undoStack, {
      handen: handenBijBeurtWestSlag1,
      huidigeSlag: huidigeSlagBijBeurtWestSlag1,
      laatsteSlag: [],
      slagenStand: { nz: 0, ow: 0 },
      voltooideSlagen: [],
      aanDeBeurt: 'West',
      cardPlayTraces: [],
    });

    // Na het spelen van ♣Heer door West en ♣Aas door Noord hebben alle 4 handen 12 kaarten:
    const handenNaSlag1 = {
      Noord: handenBijBeurtWestSlag1.Noord.filter(
        (c) => !(c.kleur === klaverenAasNoord.kleur && c.rang === klaverenAasNoord.rang)
      ),
      Oost: [...handenBijBeurtWestSlag1.Oost],
      Zuid: [...handenBijBeurtWestSlag1.Zuid],
      West: handenBijBeurtWestSlag1.West.filter(
        (c) => !(c.kleur === klaverenHeer.kleur && c.rang === klaverenHeer.rang)
      ),
    };
    expect(handenNaSlag1.Noord).toHaveLength(12);
    expect(handenNaSlag1.Oost).toHaveLength(12);
    expect(handenNaSlag1.Zuid).toHaveLength(12);
    expect(handenNaSlag1.West).toHaveLength(12);

    // Gebruik de state-helper uit GameTable om het terugdraaien te verifiëren
    const pasUndoSnapshotToeOpTafelState = (
      GameTableModule as Record<string, unknown>
    ).pasUndoSnapshotToeOpTafelState as
      | ((
          snapshot: LearningUndoSnapshot,
          bronDeal: Deal
        ) => {
          fase: 'bidding' | 'playing';
          handen: { Noord: Card[]; Oost: Card[]; Zuid: Card[]; West: Card[] };
          huidigeSlag: { speler: string; kaart: Card }[];
          laatsteSlag: { speler: string; kaart: Card }[];
          slagenStand: { nz: number; ow: number };
        })
      | undefined;

    expect(typeof pasUndoSnapshotToeOpTafelState).toBe('function');

    // Stap 1: Eerste klik op "Actie terugdraaien" -> terug naar West's beurt in slag 1
    const gepopt1 = popUndoSnapshot(undoStack);
    undoStack = gepopt1.stack;
    expect(gepopt1.snapshot?.type).toBe('playing');
    const stateNaUndo1 = pasUndoSnapshotToeOpTafelState!(gepopt1.snapshot!, deal);
    expect(stateNaUndo1.fase).toBe('playing');
    expect(stateNaUndo1.handen.West).toHaveLength(13);
    expect(stateNaUndo1.huidigeSlag).toHaveLength(2);

    // Stap 2: Tweede klik op "Actie terugdraaien" -> terug naar de biedfase
    const gepopt2 = popUndoSnapshot(undoStack);
    undoStack = gepopt2.stack;
    expect(gepopt2.snapshot?.type).toBe('bidding');
    const stateNaUndoNaarBieden = pasUndoSnapshotToeOpTafelState!(gepopt2.snapshot!, deal);

    // In de biedfase (en bij herstart van spelen na het wijzigen van het bod) MOETEN alle 4 handen weer 13 kaarten hebben en huidigeSlag leeg zijn!
    expect(stateNaUndoNaarBieden.fase).toBe('bidding');
    expect(stateNaUndoNaarBieden.handen.Noord).toHaveLength(13);
    expect(stateNaUndoNaarBieden.handen.Oost).toHaveLength(13);
    expect(stateNaUndoNaarBieden.handen.Zuid).toHaveLength(13);
    expect(stateNaUndoNaarBieden.handen.West).toHaveLength(13);
    expect(stateNaUndoNaarBieden.huidigeSlag).toEqual([]);
    expect(stateNaUndoNaarBieden.laatsteSlag).toEqual([]);
    expect(stateNaUndoNaarBieden.slagenStand).toEqual({ nz: 0, ow: 0 });

    // Stap 3: Speler wijzigt bod en start opnieuw met spelen.
    // Oost komt opnieuw uit met ♣6, Zuid speelt ♣4 -> huidigeSlag bevat exact 2 kaarten (niet 4!).
    const nieuweHuidigeSlag = [
      ...stateNaUndoNaarBieden.huidigeSlag,
      { speler: 'Oost', kaart: klaverenZesOost },
      { speler: 'Zuid', kaart: klaverenVierZuid },
    ];
    expect(nieuweHuidigeSlag).toHaveLength(2);

    // En wanneer West nu ♣Heer speelt, verdwijnt ♣Heer uit de hand van West (van 13 naar 12 kaarten):
    const westHandNaSpelenKlaverenHeer = stateNaUndoNaarBieden.handen.West.filter(
      (c) => !(c.kleur === klaverenHeer.kleur && c.rang === klaverenHeer.rang)
    );
    const slagNaSpelenKlaverenHeer = [
      ...nieuweHuidigeSlag,
      { speler: 'West', kaart: klaverenHeer },
    ];
    expect(westHandNaSpelenKlaverenHeer).toHaveLength(12);
    expect(
      westHandNaSpelenKlaverenHeer.some(
        (c) => c.kleur === Kleur.Klaveren && c.rang === Rang.Heer
      )
    ).toBe(false);

    // Render PlayTable na het spelen van ♣Heer door West: ♣Heer ligt in de windroos (West) en zit NIET meer in de handwaaier van West!
    const htmlNaSpelen = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={slagNaSpelenKlaverenHeer}
        handSpeler={westHandNaSpelenKlaverenHeer}
        aanDeBeurt="Noord"
        onSpeelKaart={() => {}}
        leider="Noord"
        dummy="Zuid"
        mensPositie="West"
        alleHanden={{
          Noord: stateNaUndoNaarBieden.handen.Noord,
          Oost: stateNaUndoNaarBieden.handen.Oost.filter(
            (c) => !(c.kleur === klaverenZesOost.kleur && c.rang === klaverenZesOost.rang)
          ),
          Zuid: stateNaUndoNaarBieden.handen.Zuid.filter(
            (c) => !(c.kleur === klaverenVierZuid.kleur && c.rang === klaverenVierZuid.rang)
          ),
          West: westHandNaSpelenKlaverenHeer,
        }}
        contract="5♠ door Noord"
      />
    );

    // In de windroos ligt ♣Heer precies 1 keer, en in de onderhand (West) komt ♣Heer niet meer voor
    const aantalHeerVanKlaveren = (htmlNaSpelen.match(/Heer van Klaveren/g) ?? []).length;
    expect(aantalHeerVanKlaveren).toBe(1);
  });
});
