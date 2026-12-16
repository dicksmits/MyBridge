/**
 * Sessie 378 — Modulaire Eigen Conventies via JSON (Fase 1: Schema & Strikte Validator).
 *
 * Pure TypeScript-types en strikte JSON-validatie zonder UI- of DOM-afhankelijkheden (Grondregel B10).
 * Validatiemeldingen ondersteunen NL, EN en FR conform Grondregel B16.
 */

import { BodType, Kleur as BiedKleur, type Bieding } from './bidding';
import type { OndersteundeTaal } from '../i18n';

export type ConventionSeatRole = 'opener' | 'responder' | 'overcaller' | 'advancer';

export type ConventionVulnerability = 'any' | 'none' | 'we' | 'they' | 'both';

export type ConventionForcing = 'none' | 'one_round' | 'game';

export type ConventionSuitKey =
  | 'S'
  | 'H'
  | 'D'
  | 'C'
  | 'anyMajor'
  | 'anyMinor'
  | 'openedSuit'
  | 'partnerSuit';

export interface ConventionSuitLengthBound {
  min?: number;
  max?: number;
}

export type ConventionSuitLengthCondition = Partial<
  Record<ConventionSuitKey, ConventionSuitLengthBound>
>;

export interface ConventionRuleWhen {
  auctionSequence: string[];
  seatRole?: ConventionSeatRole;
  vulnerability?: ConventionVulnerability;
  hcpMin?: number;
  hcpMax?: number;
  totalPointsMin?: number;
  totalPointsMax?: number;
  controlsMin?: number;
  controlsMax?: number;
  suitLength?: ConventionSuitLengthCondition;
  balanced?: boolean;
}

export interface ConventionRuleThen {
  bid: string;
  alert: boolean;
  explanation: string;
  forcing?: ConventionForcing;
}

export interface ConventionRule {
  id?: string;
  name?: string;
  when: ConventionRuleWhen;
  then: ConventionRuleThen;
}

export interface ConventionDefinition {
  id: string;
  name: string;
  description: string;
  author?: string;
  version?: string;
  enabled: boolean;
  priority: number;
  rules: ConventionRule[];
}

export type ConventionValidationErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_ROOT'
  | 'REQUIRED_FIELD'
  | 'INVALID_TYPE'
  | 'EMPTY_RULES'
  | 'INVALID_AUCTION_TOKEN'
  | 'INVALID_SEAT_ROLE'
  | 'INVALID_VULNERABILITY'
  | 'INVALID_FORCING'
  | 'INVALID_SUIT_KEY'
  | 'OUT_OF_RANGE'
  | 'CONTRADICTORY_RANGE'
  | 'INVALID_BID';

export interface ConventionValidationError {
  path: string;
  code: ConventionValidationErrorCode;
  message: string;
}

export type ConventionValidationResult =
  | {
      valid: true;
      convention: ConventionDefinition;
      errors: [];
    }
  | {
      valid: false;
      errors: ConventionValidationError[];
    };

export interface CustomConventionMatch {
  bid: Bieding;
  bidNotation: string;
  alert: boolean;
  explanation: string;
  forcing: ConventionForcing;
  conventionId: string;
  conventionName: string;
  conventionPriority: number;
  ruleIndex: number;
  ruleId: string;
  ruleName: string;
}

export const VALID_SEAT_ROLES: ReadonlySet<ConventionSeatRole> = new Set([
  'opener',
  'responder',
  'overcaller',
  'advancer',
]);

export const VALID_VULNERABILITIES: ReadonlySet<ConventionVulnerability> = new Set([
  'any',
  'none',
  'we',
  'they',
  'both',
]);

export const VALID_FORCING_VALUES: ReadonlySet<ConventionForcing> = new Set([
  'none',
  'one_round',
  'game',
]);

export const VALID_SUIT_KEYS: ReadonlySet<ConventionSuitKey> = new Set([
  'S',
  'H',
  'D',
  'C',
  'anyMajor',
  'anyMinor',
  'openedSuit',
  'partnerSuit',
]);

export const VALID_AUCTION_WILDCARDS: ReadonlySet<string> = new Set([
  'anyopening',
  'anysuitopening',
  'any1levelsuit',
  'anybid',
  'anycall',
  '*',
]);

export interface ParsedCustomBid {
  bieding: Bieding;
  normalized: string;
}

/**
 * Parseert een concreet bridgebod in standaard- of symboolnotatie
 * (bijv. "1NT", "1SA", "2C", "2♣", "3♥", "Pass", "Pas", "X", "XX").
 * Retourneert null bij ongeldige invoer of wildcards.
 */
export function parseCustomBidString(raw: string): ParsedCustomBid | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (upper === 'PASS' || upper === 'PAS' || upper === 'P') {
    return {
      bieding: { type: BodType.Pas },
      normalized: 'Pass',
    };
  }
  if (upper === 'X' || upper === 'DBL' || upper === 'DOUBLE') {
    return {
      bieding: { type: BodType.Double },
      normalized: 'X',
    };
  }
  if (upper === 'XX' || upper === 'RDBL' || upper === 'REDOUBLE') {
    return {
      bieding: { type: BodType.Redouble },
      normalized: 'XX',
    };
  }

  const match = /^([1-7])\s*(NT|SA|S|H|D|C|R|K|♠|♥|♦|♣)$/.exec(upper);
  if (!match) return null;

  const niveau = Number(match[1]);
  const sym = match[2];

  if (sym === 'NT' || sym === 'SA') {
    return {
      bieding: {
        type: BodType.Bod,
        niveau,
        kleur: BiedKleur.SansAtout,
        isSansAtout: true,
      },
      normalized: `${niveau}NT`,
    };
  }
  if (sym === 'S' || sym === '♠') {
    return {
      bieding: { type: BodType.Bod, niveau, kleur: BiedKleur.Schoppen },
      normalized: `${niveau}S`,
    };
  }
  if (sym === 'H' || sym === '♥') {
    return {
      bieding: { type: BodType.Bod, niveau, kleur: BiedKleur.Harten },
      normalized: `${niveau}H`,
    };
  }
  if (sym === 'D' || sym === 'R' || sym === '♦') {
    return {
      bieding: { type: BodType.Bod, niveau, kleur: BiedKleur.Ruiten },
      normalized: `${niveau}D`,
    };
  }
  return {
    bieding: { type: BodType.Bod, niveau, kleur: BiedKleur.Klaveren },
    normalized: `${niveau}C`,
  };
}

/**
 * Controleert of een token in `when.auctionSequence` een geldig concreet bridgebod
 * of een ondersteunde wildcard is (`anyOpening`, `anySuitOpening`, `any1LevelSuit`, `anyBid`, `anyCall`, `*`).
 */
export function isValidAuctionToken(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (VALID_AUCTION_WILDCARDS.has(trimmed.toLowerCase())) {
    return true;
  }
  return parseCustomBidString(trimmed) !== null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatErrorMsg(
  taal: OndersteundeTaal,
  code: ConventionValidationErrorCode,
  detail?: { field?: string; value?: string; min?: number; max?: number }
): string {
  const f = detail?.field ?? '';
  const v = detail?.value ?? '';
  const min = detail?.min;
  const max = detail?.max;

  if (taal === 'en') {
    switch (code) {
      case 'INVALID_JSON':
        return `Invalid JSON syntax${v ? `: ${v}` : ''}.`;
      case 'INVALID_ROOT':
        return 'Convention definition must be a JSON object.';
      case 'REQUIRED_FIELD':
        return `Required field "${f}" is missing or empty.`;
      case 'INVALID_TYPE':
        return `Field "${f}" has an invalid type${v ? ` (expected ${v})` : ''}.`;
      case 'EMPTY_RULES':
        return 'Field "rules" must contain at least one rule.';
      case 'INVALID_AUCTION_TOKEN':
        return `Invalid auction token "${v}" in "${f}". Use a bridge bid (e.g. 1NT, 2C, Pass, X, XX) or wildcard (anyOpening, *).`;
      case 'INVALID_SEAT_ROLE':
        return `Invalid seatRole "${v}" in "${f}". Allowed: opener, responder, overcaller, advancer.`;
      case 'INVALID_VULNERABILITY':
        return `Invalid vulnerability "${v}" in "${f}". Allowed: any, none, we, they, both.`;
      case 'INVALID_FORCING':
        return `Invalid forcing value "${v}" in "${f}". Allowed: none, one_round, game.`;
      case 'INVALID_SUIT_KEY':
        return `Unknown suitLength key "${v}" in "${f}". Allowed: S, H, D, C, anyMajor, anyMinor, openedSuit, partnerSuit.`;
      case 'OUT_OF_RANGE':
        return `Value in "${f}" is out of allowed range (${min}..${max}).`;
      case 'CONTRADICTORY_RANGE':
        return `Contradictory min/max range in "${f}": min (${min}) is greater than max (${max}).`;
      case 'INVALID_BID':
        return `Invalid bridge bid "${v}" in "${f}". Expected a concrete bid (1C–7NT, Pass, X, XX).`;
    }
  }

  if (taal === 'fr') {
    switch (code) {
      case 'INVALID_JSON':
        return `Syntaxe JSON invalide${v ? ` : ${v}` : ''}.`;
      case 'INVALID_ROOT':
        return 'La définition de convention doit être un objet JSON.';
      case 'REQUIRED_FIELD':
        return `Le champ obligatoire « ${f} » est manquant ou vide.`;
      case 'INVALID_TYPE':
        return `Le champ « ${f} » a un type invalide${v ? ` (${v} attendu)` : ''}.`;
      case 'EMPTY_RULES':
        return 'Le champ « rules » doit contenir au moins une règle.';
      case 'INVALID_AUCTION_TOKEN':
        return `Jeton d’enchère invalide « ${v} » dans « ${f} ». Utilisez une enchère (ex. 1SA, 1NT, 2C, Pass, X, XX) ou un joker (anyOpening, *).`;
      case 'INVALID_SEAT_ROLE':
        return `Rôle seatRole invalide « ${v} » dans « ${f} ». Autorisés : opener, responder, overcaller, advancer.`;
      case 'INVALID_VULNERABILITY':
        return `Vulnérabilité invalide « ${v} » dans « ${f} ». Autorisées : any, none, we, they, both.`;
      case 'INVALID_FORCING':
        return `Valeur forcing invalide « ${v} » dans « ${f} ». Autorisées : none, one_round, game.`;
      case 'INVALID_SUIT_KEY':
        return `Clé suitLength inconnue « ${v} » dans « ${f} ». Autorisées : S, H, D, C, anyMajor, anyMinor, openedSuit, partnerSuit.`;
      case 'OUT_OF_RANGE':
        return `Valeur hors plage autorisée (${min}..${max}) dans « ${f} ».`;
      case 'CONTRADICTORY_RANGE':
        return `Plage min/max contradictoire dans « ${f} » : min (${min}) dépasse max (${max}).`;
      case 'INVALID_BID':
        return `Enchère de bridge invalide « ${v} » dans « ${f} ». Enchère concrète attendue (1C–7NT, Pass, X, XX).`;
    }
  }

  // Standaard: Nederlands (NL)
  switch (code) {
    case 'INVALID_JSON':
      return `Ongeldige JSON-syntaxis${v ? `: ${v}` : ''}.`;
    case 'INVALID_ROOT':
      return 'De conventiedefinitie moet een JSON-object zijn.';
    case 'REQUIRED_FIELD':
      return `Verplicht veld "${f}" ontbreekt of is leeg.`;
    case 'INVALID_TYPE':
      return `Veld "${f}" heeft een ongeldig type${v ? ` (verwacht: ${v})` : ''}.`;
    case 'EMPTY_RULES':
      return 'Veld "rules" moet minstens één biedregel bevatten.';
    case 'INVALID_AUCTION_TOKEN':
      return `Ongeldig veiling-token "${v}" in "${f}". Gebruik een bridgebod (bijv. 1SA, 1NT, 2C, Pass, X, XX) of wildcard (anyOpening, *).`;
    case 'INVALID_SEAT_ROLE':
      return `Ongeldige seatRole "${v}" in "${f}". Toegestaan: opener, responder, overcaller, advancer.`;
    case 'INVALID_VULNERABILITY':
      return `Ongeldige kwetsbaarheid "${v}" in "${f}". Toegestaan: any, none, we, they, both.`;
    case 'INVALID_FORCING':
      return `Ongeldige forcing-waarde "${v}" in "${f}". Toegestaan: none, one_round, game.`;
    case 'INVALID_SUIT_KEY':
      return `Onbekende kleursleutel "${v}" in "${f}". Toegestaan: S, H, D, C, anyMajor, anyMinor, openedSuit, partnerSuit.`;
    case 'OUT_OF_RANGE':
      return `Waarde in "${f}" valt buiten het geldige bereik (${min}..${max}).`;
    case 'CONTRADICTORY_RANGE':
      return `Tegenstrijdig min/max-bereik in "${f}": min (${min}) is groter dan max (${max}).`;
    case 'INVALID_BID':
      return `Ongeldig bridgebod "${v}" in "${f}". Verwacht een concreet bod (1C–7NT, Pass, X, XX).`;
  }
}

function validateNumberBound(
  value: unknown,
  path: string,
  minAllowed: number,
  maxAllowed: number,
  taal: OndersteundeTaal,
  errors: ConventionValidationError[]
): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({
      path,
      code: 'INVALID_TYPE',
      message: formatErrorMsg(taal, 'INVALID_TYPE', { field: path, value: 'number' }),
    });
    return undefined;
  }
  if (value < minAllowed || value > maxAllowed) {
    errors.push({
      path,
      code: 'OUT_OF_RANGE',
      message: formatErrorMsg(taal, 'OUT_OF_RANGE', {
        field: path,
        min: minAllowed,
        max: maxAllowed,
      }),
    });
    return undefined;
  }
  return value;
}

/**
 * Strikte JSON-validator voor modulaire eigen conventies (`ConventionDefinition`).
 * Accepteert zowel een ruwe JSON-string als een al geparseerd object.
 * Vangt ongeldige JSON, ontbrekende verplichte velden, ongeldige bridge-biedingen
 * en tegenstrijdige min/max-grenzen af.
 */
export function validateConventionJson(
  input: string | unknown,
  taal: OndersteundeTaal = 'nl'
): ConventionValidationResult {
  let raw: unknown = input;
  if (typeof input === 'string') {
    if (input.trim().length === 0) {
      return {
        valid: false,
        errors: [
          {
            path: '$',
            code: 'INVALID_JSON',
            message: formatErrorMsg(taal, 'INVALID_JSON'),
          },
        ],
      };
    }
    try {
      raw = JSON.parse(input);
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      return {
        valid: false,
        errors: [
          {
            path: '$',
            code: 'INVALID_JSON',
            message: formatErrorMsg(taal, 'INVALID_JSON', { value: detail }),
          },
        ],
      };
    }
  }

  if (!isPlainObject(raw)) {
    return {
      valid: false,
      errors: [
        {
          path: '$',
          code: 'INVALID_ROOT',
          message: formatErrorMsg(taal, 'INVALID_ROOT'),
        },
      ],
    };
  }

  const errors: ConventionValidationError[] = [];

  // Verplichte metadata
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) {
    errors.push({
      path: 'id',
      code: 'REQUIRED_FIELD',
      message: formatErrorMsg(taal, 'REQUIRED_FIELD', { field: 'id' }),
    });
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) {
    errors.push({
      path: 'name',
      code: 'REQUIRED_FIELD',
      message: formatErrorMsg(taal, 'REQUIRED_FIELD', { field: 'name' }),
    });
  }

  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  if (!description) {
    errors.push({
      path: 'description',
      code: 'REQUIRED_FIELD',
      message: formatErrorMsg(taal, 'REQUIRED_FIELD', { field: 'description' }),
    });
  }

  if (raw.author !== undefined && typeof raw.author !== 'string') {
    errors.push({
      path: 'author',
      code: 'INVALID_TYPE',
      message: formatErrorMsg(taal, 'INVALID_TYPE', { field: 'author', value: 'string' }),
    });
  }

  if (raw.version !== undefined && typeof raw.version !== 'string') {
    errors.push({
      path: 'version',
      code: 'INVALID_TYPE',
      message: formatErrorMsg(taal, 'INVALID_TYPE', { field: 'version', value: 'string' }),
    });
  }

  if (typeof raw.enabled !== 'boolean') {
    errors.push({
      path: 'enabled',
      code: raw.enabled === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
      message: formatErrorMsg(
        taal,
        raw.enabled === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
        { field: 'enabled', value: 'boolean' }
      ),
    });
  }

  if (typeof raw.priority !== 'number' || !Number.isFinite(raw.priority)) {
    errors.push({
      path: 'priority',
      code: raw.priority === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
      message: formatErrorMsg(
        taal,
        raw.priority === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
        { field: 'priority', value: 'number' }
      ),
    });
  }

  // Regels
  const validatedRules: ConventionRule[] = [];
  if (!Array.isArray(raw.rules)) {
    errors.push({
      path: 'rules',
      code: raw.rules === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
      message: formatErrorMsg(
        taal,
        raw.rules === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
        { field: 'rules', value: 'array' }
      ),
    });
  } else if (raw.rules.length === 0) {
    errors.push({
      path: 'rules',
      code: 'EMPTY_RULES',
      message: formatErrorMsg(taal, 'EMPTY_RULES'),
    });
  } else {
    raw.rules.forEach((ruleRaw, idx) => {
      const rulePath = `rules[${idx}]`;
      if (!isPlainObject(ruleRaw)) {
        errors.push({
          path: rulePath,
          code: 'INVALID_TYPE',
          message: formatErrorMsg(taal, 'INVALID_TYPE', { field: rulePath, value: 'object' }),
        });
        return;
      }

      if (ruleRaw.id !== undefined && typeof ruleRaw.id !== 'string') {
        errors.push({
          path: `${rulePath}.id`,
          code: 'INVALID_TYPE',
          message: formatErrorMsg(taal, 'INVALID_TYPE', {
            field: `${rulePath}.id`,
            value: 'string',
          }),
        });
      }
      if (ruleRaw.name !== undefined && typeof ruleRaw.name !== 'string') {
        errors.push({
          path: `${rulePath}.name`,
          code: 'INVALID_TYPE',
          message: formatErrorMsg(taal, 'INVALID_TYPE', {
            field: `${rulePath}.name`,
            value: 'string',
          }),
        });
      }

      // when-blok
      const whenPath = `${rulePath}.when`;
      const whenRaw = ruleRaw.when;
      const validatedWhen: ConventionRuleWhen = { auctionSequence: [] };
      if (!isPlainObject(whenRaw)) {
        errors.push({
          path: whenPath,
          code: whenRaw === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
          message: formatErrorMsg(
            taal,
            whenRaw === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
            { field: whenPath, value: 'object' }
          ),
        });
      } else {
        const seqPath = `${whenPath}.auctionSequence`;
        if (!Array.isArray(whenRaw.auctionSequence)) {
          errors.push({
            path: seqPath,
            code: whenRaw.auctionSequence === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
            message: formatErrorMsg(
              taal,
              whenRaw.auctionSequence === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
              { field: seqPath, value: 'string[]' }
            ),
          });
        } else {
          const cleanSeq: string[] = [];
          whenRaw.auctionSequence.forEach((tok, tIdx) => {
            const tokPath = `${seqPath}[${tIdx}]`;
            if (typeof tok !== 'string' || !isValidAuctionToken(tok)) {
              errors.push({
                path: tokPath,
                code: 'INVALID_AUCTION_TOKEN',
                message: formatErrorMsg(taal, 'INVALID_AUCTION_TOKEN', {
                  field: tokPath,
                  value: String(tok),
                }),
              });
            } else {
              cleanSeq.push(tok.trim());
            }
          });
          validatedWhen.auctionSequence = cleanSeq;
        }

        if (whenRaw.seatRole !== undefined) {
          if (
            typeof whenRaw.seatRole !== 'string' ||
            !VALID_SEAT_ROLES.has(whenRaw.seatRole as ConventionSeatRole)
          ) {
            errors.push({
              path: `${whenPath}.seatRole`,
              code: 'INVALID_SEAT_ROLE',
              message: formatErrorMsg(taal, 'INVALID_SEAT_ROLE', {
                field: `${whenPath}.seatRole`,
                value: String(whenRaw.seatRole),
              }),
            });
          } else {
            validatedWhen.seatRole = whenRaw.seatRole as ConventionSeatRole;
          }
        }

        if (whenRaw.vulnerability !== undefined) {
          if (
            typeof whenRaw.vulnerability !== 'string' ||
            !VALID_VULNERABILITIES.has(whenRaw.vulnerability as ConventionVulnerability)
          ) {
            errors.push({
              path: `${whenPath}.vulnerability`,
              code: 'INVALID_VULNERABILITY',
              message: formatErrorMsg(taal, 'INVALID_VULNERABILITY', {
                field: `${whenPath}.vulnerability`,
                value: String(whenRaw.vulnerability),
              }),
            });
          } else {
            validatedWhen.vulnerability = whenRaw.vulnerability as ConventionVulnerability;
          }
        }

        const hcpMin = validateNumberBound(
          whenRaw.hcpMin,
          `${whenPath}.hcpMin`,
          0,
          40,
          taal,
          errors
        );
        const hcpMax = validateNumberBound(
          whenRaw.hcpMax,
          `${whenPath}.hcpMax`,
          0,
          40,
          taal,
          errors
        );
        if (hcpMin !== undefined && hcpMax !== undefined && hcpMin > hcpMax) {
          errors.push({
            path: `${whenPath}.hcpMin`,
            code: 'CONTRADICTORY_RANGE',
            message: formatErrorMsg(taal, 'CONTRADICTORY_RANGE', {
              field: `${whenPath}.hcp`,
              min: hcpMin,
              max: hcpMax,
            }),
          });
        }
        if (hcpMin !== undefined) validatedWhen.hcpMin = hcpMin;
        if (hcpMax !== undefined) validatedWhen.hcpMax = hcpMax;

        const tpMin = validateNumberBound(
          whenRaw.totalPointsMin,
          `${whenPath}.totalPointsMin`,
          0,
          60,
          taal,
          errors
        );
        const tpMax = validateNumberBound(
          whenRaw.totalPointsMax,
          `${whenPath}.totalPointsMax`,
          0,
          60,
          taal,
          errors
        );
        if (tpMin !== undefined && tpMax !== undefined && tpMin > tpMax) {
          errors.push({
            path: `${whenPath}.totalPointsMin`,
            code: 'CONTRADICTORY_RANGE',
            message: formatErrorMsg(taal, 'CONTRADICTORY_RANGE', {
              field: `${whenPath}.totalPoints`,
              min: tpMin,
              max: tpMax,
            }),
          });
        }
        if (tpMin !== undefined) validatedWhen.totalPointsMin = tpMin;
        if (tpMax !== undefined) validatedWhen.totalPointsMax = tpMax;

        const ctrlMin = validateNumberBound(
          whenRaw.controlsMin,
          `${whenPath}.controlsMin`,
          0,
          12,
          taal,
          errors
        );
        const ctrlMax = validateNumberBound(
          whenRaw.controlsMax,
          `${whenPath}.controlsMax`,
          0,
          12,
          taal,
          errors
        );
        if (ctrlMin !== undefined && ctrlMax !== undefined && ctrlMin > ctrlMax) {
          errors.push({
            path: `${whenPath}.controlsMin`,
            code: 'CONTRADICTORY_RANGE',
            message: formatErrorMsg(taal, 'CONTRADICTORY_RANGE', {
              field: `${whenPath}.controls`,
              min: ctrlMin,
              max: ctrlMax,
            }),
          });
        }
        if (ctrlMin !== undefined) validatedWhen.controlsMin = ctrlMin;
        if (ctrlMax !== undefined) validatedWhen.controlsMax = ctrlMax;

        if (whenRaw.balanced !== undefined) {
          if (typeof whenRaw.balanced !== 'boolean') {
            errors.push({
              path: `${whenPath}.balanced`,
              code: 'INVALID_TYPE',
              message: formatErrorMsg(taal, 'INVALID_TYPE', {
                field: `${whenPath}.balanced`,
                value: 'boolean',
              }),
            });
          } else {
            validatedWhen.balanced = whenRaw.balanced;
          }
        }

        if (whenRaw.suitLength !== undefined) {
          const suitPath = `${whenPath}.suitLength`;
          if (!isPlainObject(whenRaw.suitLength)) {
            errors.push({
              path: suitPath,
              code: 'INVALID_TYPE',
              message: formatErrorMsg(taal, 'INVALID_TYPE', {
                field: suitPath,
                value: 'object',
              }),
            });
          } else {
            const cleanSuitLength: ConventionSuitLengthCondition = {};
            for (const [key, boundRaw] of Object.entries(whenRaw.suitLength)) {
              const keyPath = `${suitPath}.${key}`;
              if (!VALID_SUIT_KEYS.has(key as ConventionSuitKey)) {
                errors.push({
                  path: keyPath,
                  code: 'INVALID_SUIT_KEY',
                  message: formatErrorMsg(taal, 'INVALID_SUIT_KEY', {
                    field: keyPath,
                    value: key,
                  }),
                });
                continue;
              }
              if (!isPlainObject(boundRaw)) {
                errors.push({
                  path: keyPath,
                  code: 'INVALID_TYPE',
                  message: formatErrorMsg(taal, 'INVALID_TYPE', {
                    field: keyPath,
                    value: '{ min?: number, max?: number }',
                  }),
                });
                continue;
              }
              const sMin = validateNumberBound(
                boundRaw.min,
                `${keyPath}.min`,
                0,
                13,
                taal,
                errors
              );
              const sMax = validateNumberBound(
                boundRaw.max,
                `${keyPath}.max`,
                0,
                13,
                taal,
                errors
              );
              if (sMin !== undefined && sMax !== undefined && sMin > sMax) {
                errors.push({
                  path: keyPath,
                  code: 'CONTRADICTORY_RANGE',
                  message: formatErrorMsg(taal, 'CONTRADICTORY_RANGE', {
                    field: keyPath,
                    min: sMin,
                    max: sMax,
                  }),
                });
              }
              cleanSuitLength[key as ConventionSuitKey] = {
                ...(sMin !== undefined ? { min: sMin } : {}),
                ...(sMax !== undefined ? { max: sMax } : {}),
              };
            }
            validatedWhen.suitLength = cleanSuitLength;
          }
        }
      }

      // then-blok
      const thenPath = `${rulePath}.then`;
      const thenRaw = ruleRaw.then;
      const validatedThen: ConventionRuleThen = {
        bid: 'Pass',
        alert: false,
        explanation: '',
      };
      if (!isPlainObject(thenRaw)) {
        errors.push({
          path: thenPath,
          code: thenRaw === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
          message: formatErrorMsg(
            taal,
            thenRaw === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
            { field: thenPath, value: 'object' }
          ),
        });
      } else {
        const bidStr = typeof thenRaw.bid === 'string' ? thenRaw.bid.trim() : '';
        const parsedBid = parseCustomBidString(bidStr);
        if (!bidStr) {
          errors.push({
            path: `${thenPath}.bid`,
            code: 'REQUIRED_FIELD',
            message: formatErrorMsg(taal, 'REQUIRED_FIELD', { field: `${thenPath}.bid` }),
          });
        } else if (!parsedBid) {
          errors.push({
            path: `${thenPath}.bid`,
            code: 'INVALID_BID',
            message: formatErrorMsg(taal, 'INVALID_BID', {
              field: `${thenPath}.bid`,
              value: bidStr,
            }),
          });
        } else {
          validatedThen.bid = parsedBid.normalized;
        }

        if (typeof thenRaw.alert !== 'boolean') {
          errors.push({
            path: `${thenPath}.alert`,
            code: thenRaw.alert === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
            message: formatErrorMsg(
              taal,
              thenRaw.alert === undefined ? 'REQUIRED_FIELD' : 'INVALID_TYPE',
              { field: `${thenPath}.alert`, value: 'boolean' }
            ),
          });
        } else {
          validatedThen.alert = thenRaw.alert;
        }

        const explanation =
          typeof thenRaw.explanation === 'string' ? thenRaw.explanation.trim() : '';
        if (!explanation) {
          errors.push({
            path: `${thenPath}.explanation`,
            code: 'REQUIRED_FIELD',
            message: formatErrorMsg(taal, 'REQUIRED_FIELD', {
              field: `${thenPath}.explanation`,
            }),
          });
        } else {
          validatedThen.explanation = explanation;
        }

        if (thenRaw.forcing !== undefined) {
          if (
            typeof thenRaw.forcing !== 'string' ||
            !VALID_FORCING_VALUES.has(thenRaw.forcing as ConventionForcing)
          ) {
            errors.push({
              path: `${thenPath}.forcing`,
              code: 'INVALID_FORCING',
              message: formatErrorMsg(taal, 'INVALID_FORCING', {
                field: `${thenPath}.forcing`,
                value: String(thenRaw.forcing),
              }),
            });
          } else {
            validatedThen.forcing = thenRaw.forcing as ConventionForcing;
          }
        }
      }

      validatedRules.push({
        ...(typeof ruleRaw.id === 'string' && ruleRaw.id.trim()
          ? { id: ruleRaw.id.trim() }
          : {}),
        ...(typeof ruleRaw.name === 'string' && ruleRaw.name.trim()
          ? { name: ruleRaw.name.trim() }
          : {}),
        when: validatedWhen,
        then: validatedThen,
      });
    });
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    };
  }

  const convention: ConventionDefinition = {
    id,
    name,
    description,
    ...(typeof raw.author === 'string' && raw.author.trim()
      ? { author: raw.author.trim() }
      : {}),
    ...(typeof raw.version === 'string' && raw.version.trim()
      ? { version: raw.version.trim() }
      : {}),
    enabled: raw.enabled as boolean,
    priority: raw.priority as number,
    rules: validatedRules,
  };

  return {
    valid: true,
    convention,
    errors: [],
  };
}
