import { describe, it, expect } from 'vitest';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { OnlineTournamentApiError } from '../src/network/onlineTournamentClient';
import { formatCompetitionApiError } from '../src/components/TdCompetitionsPanel';

function makeTranslator(dict: Record<string, string | undefined> | undefined) {
  return (key: string): string => {
    const clean = key.replace(/^onlineTournaments\./, '');
    return dict?.[clean] ?? key;
  };
}

describe('Sessie 498 — Vertaalde foutmeldingen in Competities-paneel', () => {
  it('toont een vertaalde foutmelding in plaats van de taalcode (nl/en/fr)', () => {
    const err = new OnlineTournamentApiError('UNAUTHORIZED', 'UNAUTHORIZED', 401);

    const nlExpected = nlVertalingen.onlineTournaments.errorTdAuthRequired;
    const enExpected = enVertalingen.onlineTournaments?.errorTdAuthRequired;
    const frExpected = frVertalingen.onlineTournaments?.errorTdAuthRequired;

    expect(enExpected).toBeTruthy();
    expect(frExpected).toBeTruthy();

    const nlMsg = formatCompetitionApiError(err, makeTranslator(nlVertalingen.onlineTournaments));
    const enMsg = formatCompetitionApiError(err, makeTranslator(enVertalingen.onlineTournaments));
    const frMsg = formatCompetitionApiError(err, makeTranslator(frVertalingen.onlineTournaments));

    expect(nlMsg).not.toMatch(/^nl\s*\(/);
    expect(enMsg).not.toMatch(/^en\s*\(/);
    expect(frMsg).not.toMatch(/^fr\s*\(/);
    expect(nlMsg).toContain(nlExpected);
    expect(enMsg).toContain(enExpected);
    expect(frMsg).toContain(frExpected);
  });

  it('voegt bij 400/onbekende foutcode de technische code toe aan de vertaalde melding', () => {
    const err = new OnlineTournamentApiError(
      'INVALID_COMPETITION_FIELDS',
      'INVALID_COMPETITION_FIELDS',
      400
    );

    const nlMsg = formatCompetitionApiError(err, makeTranslator(nlVertalingen.onlineTournaments));
    expect(nlMsg).not.toMatch(/^nl\s*\(/);
    expect(nlMsg).toContain('INVALID_COMPETITION_FIELDS');
  });
});
