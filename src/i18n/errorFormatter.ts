import { t, type OndersteundeTaal, STANDAARD_TAAL } from './index';

/**
 * Vertaalt bekende Nederlandstalige engine-foutmeldingen (o.a. PBN/LIN/RRS/DLM-importers,
 * ClubCompetitie-JSON en HandComposer) naar de actieve UI-taal (`nl`, `en`, `fr`).
 * In Nederlands blijft de oorspronkelijke gedetailleerde engine-melding behouden.
 */
export function formatEngineFoutVoorTaal(
  err: unknown,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  fallbackTekst?: string
): string {
  const ruweTekst =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : '';
  const trimmed = ruweTekst.trim();
  const standaardFallback = fallbackTekst ?? t('importFouten.algemeneImportFout', undefined, taal);

  if (!trimmed) {
    return standaardFallback;
  }

  if (taal === 'nl') {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();

  if (lower.includes('leeg') || lower.includes('geen invoer')) {
    return t('importFouten.leegBestand', undefined, taal);
  }
  if (lower.includes('pbn') && (lower.includes('deal') || lower.includes('verdeling'))) {
    return t('importFouten.ongeldigePbnGeenDeal', undefined, taal);
  }
  if (lower.includes('pbn')) {
    return t('importFouten.ongeldigePbnAlgemeen', undefined, taal);
  }
  if (lower.includes('lin')) {
    return t('importFouten.ongeldigeLin', undefined, taal);
  }
  if (lower.includes('rrs')) {
    return t('importFouten.ongeldigeRrs', undefined, taal);
  }
  if (lower.includes('dlm')) {
    return t('importFouten.ongeldigeDlm', undefined, taal);
  }
  if (lower.includes('competitie') || lower.includes('clubcompetitie') || lower.includes('zitting')) {
    return t('importFouten.ongeldigeCompetitie', undefined, taal);
  }
  if (lower.includes('json') || lower.includes('unexpected token')) {
    return t('importFouten.ongeldigeJson', undefined, taal);
  }
  if (
    lower.includes('pogingen') ||
    lower.includes('geen geldige verdeling') ||
    lower.includes('voorwaarden')
  ) {
    return t('importFouten.handComposerOnmogelijk', undefined, taal);
  }
  if (
    lower.includes('te veel kaarten') ||
    lower.includes('conflicterende') ||
    lower.includes('minhcp') ||
    lower.includes('maxhcp') ||
    lower.includes('hcp')
  ) {
    return t('importFouten.handComposerLimiet', undefined, taal);
  }

  return standaardFallback;
}
