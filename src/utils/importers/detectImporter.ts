import { isDuplimateDlm } from '../../engine/dlm';

export type BestandsFormaat = 'pbn' | 'rrs' | 'lin' | 'dlm';

/**
 * Detecteert automatisch het bestandsformaat van een bridge-bestand of brontekst.
 */
export function detecteerBestandsFormaat(tekst: string): BestandsFormaat {
  if (!tekst) return 'pbn';
  const t = tekst.trim();

  if (
    t.includes('[Tour]') ||
    t.includes('[FDR]') ||
    /DateScorNS=/i.test(t) ||
    /comment_FR=/i.test(t) ||
    /comment_NL=/i.test(t) ||
    /comment_EN=/i.test(t)
  ) {
    return 'rrs';
  }

  if (
    /qx\|/i.test(t) ||
    /md\|/i.test(t) ||
    /mb\|/i.test(t) ||
    /pn\|/i.test(t)
  ) {
    return 'lin';
  }

  if (
    isDuplimateDlm(t) ||
    t.includes('[Dealmaster Pro File]') ||
    t.includes('[Dealmaster') ||
    (/North=/i.test(t) && /East=/i.test(t))
  ) {
    return 'dlm';
  }

  return 'pbn';
}
