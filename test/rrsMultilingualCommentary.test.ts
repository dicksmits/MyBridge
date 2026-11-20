import { describe, it, expect } from 'vitest';
import { analyseerEnParseImportBestand, bepaalEducatiefCommentaarVoorTaal } from '../src/engine/tournament/historicalTournament';
import { parseRRS } from '../src/utils/importers/rrsImporter';
import { parseRrsTournament } from '../src/engine/rrsParser';

const MEERTALIG_RRS_FIXTURE = `[Tour]
Event=Simultaan Meertalig Testtoernooi
Date=20-11-2026
Pairs=24
Num Board=1
[Board 1]
deal=N:AKQ.AKQ.AKQ.AKQ2 T98.T98.T98.JT98 765.765.765.7654 J432.J432.J432.3
Dealer=N
vulnab=None
Contract=3NT
Declarer=N
NrTricks=10
DateScorNS=430
comment=Algemeen commentaar.^Tweede regel.^^
comment_NL=Nederlands commentaar regel 1 met $A en #H.^Nederlands commentaar regel 2.^^Alinea 2 in het Nederlands.^^
comment_EN=English commentary line 1 with $A and #K.^English commentary line 2.^^Paragraph 2 in English.^^
comment_FR=Commentaire français ligne 1 avec @D et !V.^Commentaire français ligne 2.^^Paragraphe 2 en français.^^
`;

describe('Opdracht S202 — Meertalige .rrs-commentaren (NL, EN, FR) via Algemene Toernooi-Importeur', () => {
  it('1. parseRRS en parseRrsTournament parsen comment_NL, comment_EN en comment_FR', () => {
    const rawData = parseRRS(MEERTALIG_RRS_FIXTURE);
    expect(rawData.boards).toHaveLength(1);
    const b0 = rawData.boards[0];
    expect(b0.comment).toBe('Algemeen commentaar.^Tweede regel.^^');
    expect(b0.commentNl).toContain('Nederlands commentaar regel 1');
    expect(b0.commentEn).toContain('English commentary line 1');
    expect(b0.commentFr).toContain('Commentaire français ligne 1');

    const tournament = parseRrsTournament(MEERTALIG_RRS_FIXTURE);
    const tb0 = tournament.boards[0];
    expect(tb0.comment).toBe('Algemeen commentaar.^Tweede regel.^^');
    expect(tb0.commentNl).toBeDefined();
    expect(tb0.commentEn).toBeDefined();
    expect(tb0.commentFr).toBeDefined();
  });

  it('2. Algemene toernooi-importeur analyseerEnParseImportBestand verwerkt .rrs met alle taalvarianten', () => {
    const res = analyseerEnParseImportBestand(MEERTALIG_RRS_FIXTURE, { bestandsnaam: 'meertalig.rrs' });
    expect(res.formaat).toBe('rrs');
    expect(res.aantalSpellen).toBe(1);

    const board = res.tournament.boards[0];
    expect(board.commentNl).toContain('Nederlands commentaar regel 1');
    expect(board.commentEn).toContain('English commentary line 1');
    expect(board.commentFr).toContain('Commentaire français ligne 1');
  });

  it('3. bepaalEducatiefCommentaarVoorTaal selecteert de juiste taal en past ^ (newline) en ^^ (alinea) en suit-symbolen toe', () => {
    const res = analyseerEnParseImportBestand(MEERTALIG_RRS_FIXTURE, { bestandsnaam: 'meertalig.rrs' });
    const board = res.tournament.boards[0];

    // Nederlands (nl): comment_NL
    const commentNl = bepaalEducatiefCommentaarVoorTaal(board, 'nl');
    expect(commentNl).toContain('Nederlands commentaar regel 1 met ♠A en ♥H.');
    expect(commentNl).toContain('Nederlands commentaar regel 2.');
    expect(commentNl).toContain('Alinea 2 in het Nederlands.');
    // Check newline en alinea
    expect(commentNl).toContain('regel 1 met ♠A en ♥H.\nNederlands commentaar regel 2.\n\nAlinea 2 in het Nederlands.');

    // Engels (en): comment_EN
    const commentEn = bepaalEducatiefCommentaarVoorTaal(board, 'en');
    expect(commentEn).toContain('English commentary line 1 with ♠A and ♥K.');
    expect(commentEn).toContain('English commentary line 2.');
    expect(commentEn).toContain('Paragraph 2 in English.');
    expect(commentEn).toContain('line 1 with ♠A and ♥K.\nEnglish commentary line 2.\n\nParagraph 2 in English.');

    // Frans (fr): comment_FR
    const commentFr = bepaalEducatiefCommentaarVoorTaal(board, 'fr');
    expect(commentFr).toContain('Commentaire français ligne 1 avec ♦D et ♣V.');
    expect(commentFr).toContain('Commentaire français ligne 2.');
    expect(commentFr).toContain('Paragraphe 2 en français.');
  });

  it('4. Fallback-volgorde conform specificatie', () => {
    // 4a. NL fallback: comment_NL ontbreekt -> comment -> comment_FR -> comment_EN
    const boardZonderNl = {
      comment: 'Algemeen commentaar.^Regel 2.^^',
      commentFr: 'Commentaire français.^^',
      commentEn: 'English comment.^^',
    };
    expect(bepaalEducatiefCommentaarVoorTaal(boardZonderNl, 'nl')).toBe('Algemeen commentaar.\nRegel 2.');

    const boardAlleenFrEn = {
      commentFr: 'Commentaire français.^^',
      commentEn: 'English comment.^^',
    };
    expect(bepaalEducatiefCommentaarVoorTaal(boardAlleenFrEn, 'nl')).toBe('Commentaire français.');

    // 4b. EN fallback: comment_EN ontbreekt -> comment -> comment_NL -> comment_FR
    const boardZonderEn = {
      commentNl: 'Nederlands commentaar.^^',
      commentFr: 'Commentaire français.^^',
    };
    expect(bepaalEducatiefCommentaarVoorTaal(boardZonderEn, 'en')).toBe('Nederlands commentaar.');

    // 4c. FR fallback: comment_FR ontbreekt -> comment -> comment_NL -> comment_EN
    const boardZonderFr = {
      commentNl: 'Nederlands commentaar.^^',
      commentEn: 'English comment.^^',
    };
    expect(bepaalEducatiefCommentaarVoorTaal(boardZonderFr, 'fr')).toBe('Nederlands commentaar.');
  });
});
