/**
 * Fase 2: Generieke ConditionEvaluator & RuleResolver voor de JSON-gebaseerde bied-engine.
 * Pure functies zonder hardcoded systeemkennis.
 */

import type { BiedConditie, BiedRegel, BiedFamilie, BiedSysteem, BiedBeslissingResultaat } from './biddingSchema';
import type { BiedContext, Bieding } from '../types/bidding';
import { Kleur, Rang, type Hand } from '../types/cards';
import { evaluerenHand, berekenKleurlengtes } from './evaluator';
import type { HandBeoordeling } from '../types/cards';

/**
 * Evalueert een enkele BiedConditie tegen de gegeven hand, beoordeling en biedcontext.
 */
export function evaluerenConditie(
  conditie: BiedConditie,
  context: BiedContext,
  hand?: Hand,
  beoordeling?: HandBeoordeling
): boolean {
  const h = hand ?? [];
  const beoord = beoordeling ?? evaluerenHand(h);

  // 1. HCP evaluatie
  if (conditie.hcp) {
    const hcp = beoord.hcp;
    if (conditie.hcp.min !== undefined && hcp < conditie.hcp.min) return false;
    if (conditie.hcp.max !== undefined && hcp > conditie.hcp.max) return false;
  }

  // 2. TotaalPunten (HCP + lengte/distributiepunten)
  if (conditie.totaalPunten) {
    const totaal = beoord.hcp + (beoord.lengtepunten ?? 0) + (beoord.distributiepunten ?? 0);
    if (conditie.totaalPunten.min !== undefined && totaal < conditie.totaalPunten.min) return false;
    if (conditie.totaalPunten.max !== undefined && totaal > conditie.totaalPunten.max) return false;
  }

  // 3. Verdeling / Vorm
  if (conditie.verdeling && conditie.verdeling.length > 0) {
    const vorm = beoord.vorm;
    const matchVorm = conditie.verdeling.some((v) => {
      const lower = v.toLowerCase();
      if (lower === 'gebalanceerd' || lower === 'evenwichtig') return beoord.evenwichtig;
      if (lower === 'ongebalanceerd') return !beoord.evenwichtig;
      return vorm === v;
    });
    if (!matchVorm) return false;
  }

  // 4. Kleurlengte
  if (conditie.kleurLengte) {
    const lengtes = berekenKleurlengtes(h);
    for (const [kleurKey, bereik] of Object.entries(conditie.kleurLengte)) {
      if (!bereik) continue;
      const k = normalizeKleur(kleurKey);
      const len = k ? (lengtes[k] ?? 0) : 0;
      if (bereik.min !== undefined && len < bereik.min) return false;
      if (bereik.max !== undefined && len > bereik.max) return false;
    }
  }

  // 5. Honour kwaliteit
  if (conditie.honourKwaliteit) {
    for (const [kleurKey, eisen] of Object.entries(conditie.honourKwaliteit)) {
      if (!eisen) continue;
      const k = normalizeKleur(kleurKey);
      if (!k) continue;
      const kleurKaarten = h.filter((card) => card.kleur === k);
      if (eisen.minHonneurs !== undefined) {
        const honneurs = kleurKaarten.filter(
          (c) => c.rang === Rang.Aas || c.rang === Rang.Heer || c.rang === Rang.Vrouw || c.rang === Rang.Boer
        );
        if (honneurs.length < eisen.minHonneurs) return false;
      }
      if (eisen.vereistePlaatjes && eisen.vereistePlaatjes.length > 0) {
        for (const plaatje of eisen.vereistePlaatjes) {
          const hasCard = kleurKaarten.some((c) => c.rang === plaatje);
          if (!hasCard) return false;
        }
      }
    }
  }

  // 6. Biedverloop patroon
  if (conditie.biedverloopPatroon) {
    const verloopStr = formatBiedverloop(context.biedverloop);
    const regex = new RegExp(conditie.biedverloopPatroon, 'i');
    if (!regex.test(verloopStr)) return false;
  }

  // 7. Kwetsbaarheid
  if (conditie.kwetsbaarheid && conditie.kwetsbaarheid.length > 0) {
    const kw = context.kwetsbaarheid ?? { wij: false, zij: false };
    const matchKw = conditie.kwetsbaarheid.some((k) => {
      if (k === 'allen') return kw.wij && kw.zij;
      if (k === 'geen') return !kw.wij && !kw.zij;
      if (k === 'wij') return kw.wij && !kw.zij;
      if (k === 'zij') return !kw.wij && kw.zij;
      return false;
    });
    if (!matchKw) return false;
  }

  // 8. Positie (1e, 2e, 3e, 4e)
  if (conditie.positie && conditie.positie.length > 0) {
    const posIndex = context.biedverloop.length % 4;
    const posMap: Array<'1e' | '2e' | '3e' | '4e'> = ['1e', '2e', '3e', '4e'];
    const currentPos = posMap[posIndex] ?? '1e';
    if (!conditie.positie.includes(currentPos)) return false;
  }

  // 9. Samengestelde operators: allOf, anyOf, not
  if (conditie.allOf && conditie.allOf.length > 0) {
    for (const sub of conditie.allOf) {
      if (!evaluerenConditie(sub, context, h, beoord)) return false;
    }
  }

  if (conditie.anyOf && conditie.anyOf.length > 0) {
    const passedAny = conditie.anyOf.some((sub) => evaluerenConditie(sub, context, h, beoord));
    if (!passedAny) return false;
  }

  if (conditie.not) {
    if (evaluerenConditie(conditie.not, context, h, beoord)) return false;
  }

  return true;
}

/**
 * Alias voor evaluerenConditie ter ondersteuning van zowel Nederlandse als Engelse naming conventions.
 */
export const evalueerConditie = evaluerenConditie;

function normalizeKleur(key: string): Kleur | null {
  const l = key.toLowerCase();
  if (l.includes('schoppen') || l.includes('spade') || l === 's') return Kleur.Schoppen;
  if (l.includes('harten') || l.includes('heart') || l === 'h') return Kleur.Harten;
  if (l.includes('ruiten') || l.includes('diamond') || l === 'd' || l === 'r') return Kleur.Ruiten;
  if (l.includes('klaveren') || l.includes('club') || l === 'c' || l === 'k') return Kleur.Klaveren;
  return null;
}

function formatBiedverloop(biedverloop: Bieding[]): string {
  if (!biedverloop || biedverloop.length === 0) return '';
  return biedverloop
    .map((b) => {
      if (b.type === 'pas') return 'PAS';
      if (b.type === 'double') return 'X';
      if (b.type === 'redouble') return 'XX';
      if (b.niveau && b.kleur) {
        const kleurMap: Record<string, string> = {
          schoppen: 'S',
          harten: 'H',
          ruiten: 'R',
          klaveren: 'C',
          sans_atout: 'SA',
        };
        return `${b.niveau}${kleurMap[b.kleur] ?? b.kleur}`;
      }
      return 'PAS';
    })
    .join('-');
}

/**
 * Bepaalt de biedbeslissing op basis van het JSON-systeem, actieve families, disabled rules en custom regels.
 */
export function bepaalBiedingMetJSON(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[],
  _basisFamilies: BiedFamilie[],
  context: BiedContext,
  hand: Hand
): BiedBeslissingResultaat {
  const beoordeling = evaluerenHand(hand);

  const alleRegels = [...basisRegels, ...(systeem.customRegels ?? [])];
  const disabledRuleIdsSet = new Set(systeem.disabledRuleIds ?? []);

  const kandidaatRegels: Array<{ regel: BiedRegel; score: number }> = [];

  for (const regel of alleRegels) {
    if (disabledRuleIdsSet.has(regel.id)) continue;

    if (!regel.standaardActief && !systeem.disabledRuleIds?.includes(regel.id)) {
      continue;
    }

    const familieActief = systeem.actieveFamilies[regel.familieId] ?? true;
    if (!familieActief) continue;

    const matches = evaluerenConditie(regel.condities, context, hand, beoordeling);
    if (matches) {
      kandidaatRegels.push({ regel, score: regel.prioriteit });
    }
  }

  kandidaatRegels.sort((a, b) => b.score - a.score);

  if (kandidaatRegels.length > 0) {
    const beste = kandidaatRegels[0];
    return {
      bod: beste.regel.bod,
      gekozenRegel: beste.regel,
      kandidaatRegels,
      reden: `Regel "${beste.regel.naam}" (${beste.regel.id}) gematcht met prioriteit ${beste.score}.`,
    };
  }

  return {
    bod: 'PAS',
    kandidaatRegels: [],
    reden: 'Geen actieve biedregel van toepassing op deze hand en context; fallback naar PAS.',
  };
}
