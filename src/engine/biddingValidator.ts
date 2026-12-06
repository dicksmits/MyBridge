/**
 * Fase 2: JSON-Validator voor biedsystemen, regels en families.
 * Controleert op consistentie, dubbele IDs, ongeldige min > max bereiken,
 * ontbrekende familie-referenties en ongeldige regex patronen.
 */

import type { BiedSysteem, BiedRegel, BiedFamilie, ValidatieResultaat, BiedConditie } from './biddingSchema';

export function valideerBiedSysteemData(data: {
  systeem?: BiedSysteem;
  regels?: BiedRegel[];
  families?: BiedFamilie[];
}): ValidatieResultaat {
  const fouten: string[] = [];
  const waarschuwingen: string[] = [];

  const basisFamilies = data.families ?? [];
  const customFamilies = data.systeem?.customFamilies ?? [];
  const families = [...basisFamilies, ...customFamilies];
  const overrides = data.systeem?.ruleOverrides ?? {};
  const basisMetOverrides = (data.regels ?? []).map((regel) => {
    const delta = overrides[regel.id];
    if (!delta) return regel;
    return {
      ...regel,
      ...delta,
      condities: delta.condities
        ? {
            ...regel.condities,
            ...delta.condities,
          }
        : regel.condities,
    };
  });
  const customGecombineerd = [
    ...(data.systeem?.customRegels ?? []),
    ...(data.systeem?.customRules ?? []),
  ];
  const regels = [...basisMetOverrides, ...customGecombineerd];

  const familieIds = new Set(families.map((f) => f.id).filter(Boolean));
  const legacyFamilieAliassen = new Set([
    'opening-1sa',
    'stayman',
    'blackwood-rkc',
    'preempts',
    'opening-1-kleur',
  ]);
  const regelIds = new Set<string>();

  // 1. Controleer regels
  for (const regel of regels) {
    if (!regel.id) {
      fouten.push('Regel mist een verplicht "id".');
    } else {
      if (regelIds.has(regel.id)) {
        fouten.push(`dubbel regel-ID gevonden: "${regel.id}".`);
      }
      regelIds.add(regel.id);
    }

    if (!regel.familieId) {
      fouten.push(`Regel "${regel.id || 'onbekend'}" mist een "familieId".`);
    } else if (!familieIds.has(regel.familieId) && !legacyFamilieAliassen.has(regel.familieId)) {
      fouten.push(`Regel "${regel.id}" verwijst naar een onbekende familie: "${regel.familieId}".`);
    }

    if (!regel.bod) {
      fouten.push(`Regel "${regel.id}" mist een op te geven "bod".`);
    }

    // Valideer condities
    valideerConditie(regel.condities, regel.id, fouten, waarschuwingen);
  }

  // 2. Controleer families
  const familieIdSet = new Set<string>();
  for (const familie of families) {
    if (!familie.id) {
      fouten.push('Familie mist een verplicht "id".');
    } else {
      if (familieIdSet.has(familie.id)) {
        fouten.push(`dubbel familie-ID gevonden: "${familie.id}".`);
      }
      familieIdSet.add(familie.id);
    }
  }

  for (const customFamilie of customFamilies) {
    const naam =
      typeof customFamilie.naam === 'string'
        ? customFamilie.naam.trim()
        : customFamilie.naam?.nl?.trim() ??
          customFamilie.naam?.en?.trim() ??
          customFamilie.naam?.fr?.trim() ??
          '';
    if (!naam) {
      fouten.push(`Eigen familie "${customFamilie.id || 'onbekend'}" mist een geldige "naam".`);
    }
  }

  return {
    isGeldig: fouten.length === 0,
    fouten,
    waarschuwingen,
  };
}

function valideerConditie(conditie: BiedConditie | undefined, regelId: string, fouten: string[], waarschuwingen: string[]) {
  if (!conditie) return;

  // Valideer hcp bereik
  if (conditie.hcp) {
    if (conditie.hcp.min !== undefined && conditie.hcp.max !== undefined) {
      if (conditie.hcp.min > conditie.hcp.max) {
        fouten.push(`Regel "${regelId}": Ongeldig hcp-bereik (min > max: min ${conditie.hcp.min} > max ${conditie.hcp.max}).`);
      }
    }
  }

  // Valideer totaalPunten bereik
  if (conditie.totaalPunten) {
    if (conditie.totaalPunten.min !== undefined && conditie.totaalPunten.max !== undefined) {
      if (conditie.totaalPunten.min > conditie.totaalPunten.max) {
        fouten.push(`Regel "${regelId}": Ongeldig totaalPunten-bereik (min > max: min ${conditie.totaalPunten.min} > max ${conditie.totaalPunten.max}).`);
      }
    }
  }

  // Valideer zarPunten bereik
  if (conditie.zarPunten) {
    if (conditie.zarPunten.min !== undefined && conditie.zarPunten.max !== undefined) {
      if (conditie.zarPunten.min > conditie.zarPunten.max) {
        fouten.push(`Regel "${regelId}": Ongeldig zarPunten-bereik (min > max: min ${conditie.zarPunten.min} > max ${conditie.zarPunten.max}).`);
      }
    }
  }

  // Valideer aantalAzen bereik
  if (conditie.aantalAzen) {
    if (conditie.aantalAzen.min !== undefined && conditie.aantalAzen.max !== undefined) {
      if (conditie.aantalAzen.min > conditie.aantalAzen.max) {
        fouten.push(`Regel "${regelId}": Ongeldig aantalAzen-bereik (min > max: min ${conditie.aantalAzen.min} > max ${conditie.aantalAzen.max}).`);
      }
    }
  }

  // Valideer aantalHeren bereik
  if (conditie.aantalHeren) {
    if (conditie.aantalHeren.min !== undefined && conditie.aantalHeren.max !== undefined) {
      if (conditie.aantalHeren.min > conditie.aantalHeren.max) {
        fouten.push(`Regel "${regelId}": Ongeldig aantalHeren-bereik (min > max: min ${conditie.aantalHeren.min} > max ${conditie.aantalHeren.max}).`);
      }
    }
  }

  // Valideer keycards bereik
  if (conditie.keycards) {
    if (conditie.keycards.min !== undefined && conditie.keycards.max !== undefined) {
      if (conditie.keycards.min > conditie.keycards.max) {
        fouten.push(`Regel "${regelId}": Ongeldig keycards-bereik (min > max: min ${conditie.keycards.min} > max ${conditie.keycards.max}).`);
      }
    }
  }

  // Valideer speelslagen bereik
  if (conditie.speelslagen) {
    if (conditie.speelslagen.min !== undefined && conditie.speelslagen.max !== undefined) {
      if (conditie.speelslagen.min > conditie.speelslagen.max) {
        fouten.push(`Regel "${regelId}": Ongeldig speelslagen-bereik (min > max: min ${conditie.speelslagen.min} > max ${conditie.speelslagen.max}).`);
      }
    }
  }

  // Valideer verliezers bereik
  if (conditie.verliezers) {
    if (conditie.verliezers.min !== undefined && conditie.verliezers.max !== undefined) {
      if (conditie.verliezers.min > conditie.verliezers.max) {
        fouten.push(`Regel "${regelId}": Ongeldig verliezers-bereik (min > max: min ${conditie.verliezers.min} > max ${conditie.verliezers.max}).`);
      }
    }
  }

  // Valideer kleurLengte bereik
  if (conditie.kleurLengte) {
    for (const [kleur, bereik] of Object.entries(conditie.kleurLengte)) {
      if (bereik && bereik.min !== undefined && bereik.max !== undefined) {
        if (bereik.min > bereik.max) {
          fouten.push(`Regel "${regelId}": Ongeldig kleurLengte-bereik voor ${kleur} (min > max: min ${bereik.min} > max ${bereik.max}).`);
        }
      }
    }
  }

  // Valideer regex patroon
  if (conditie.biedverloopPatroon) {
    try {
      new RegExp(conditie.biedverloopPatroon);
    } catch {
      fouten.push(`Regel "${regelId}": Ongeldig regulier expressie patroon in biedverloopPatroon: "${conditie.biedverloopPatroon}".`);
    }
  }

  // Valideer sterksteLageKleur
  if (
    conditie.sterksteLageKleur !== undefined &&
    conditie.sterksteLageKleur !== 'klaveren' &&
    conditie.sterksteLageKleur !== 'ruiten'
  ) {
    fouten.push(
      `Regel "${regelId}": Ongeldige sterksteLageKleur "${String(conditie.sterksteLageKleur)}" (gebruik "klaveren" of "ruiten").`
    );
  }

  // Valideer systeemKenmerk
  if (conditie.systeemKenmerk) {
    const sk = conditie.systeemKenmerk;
    if (sk.hogeKleurLengte !== undefined && sk.hogeKleurLengte !== 4 && sk.hogeKleurLengte !== 5) {
      fouten.push(
        `Regel "${regelId}": Ongeldige systeemKenmerk.hogeKleurLengte "${String(sk.hogeKleurLengte)}" (gebruik 4 of 5).`
      );
    }
    if (sk.eenSaBereik !== undefined && sk.eenSaBereik !== 'zwak' && sk.eenSaBereik !== 'sterk') {
      fouten.push(
        `Regel "${regelId}": Ongeldige systeemKenmerk.eenSaBereik "${String(sk.eenSaBereik)}" (gebruik "zwak" of "sterk").`
      );
    }
    if (
      sk.tweeOverEenForcing !== undefined &&
      sk.tweeOverEenForcing !== 'manche-forcing' &&
      sk.tweeOverEenForcing !== '1-ronde-forcing'
    ) {
      fouten.push(
        `Regel "${regelId}": Ongeldige systeemKenmerk.tweeOverEenForcing "${String(sk.tweeOverEenForcing)}" (gebruik "manche-forcing" of "1-ronde-forcing").`
      );
    }
    if (sk.sterkeEenKlaver !== undefined && typeof sk.sterkeEenKlaver !== 'boolean') {
      fouten.push(
        `Regel "${regelId}": Ongeldige systeemKenmerk.sterkeEenKlaver "${String(sk.sterkeEenKlaver)}" (gebruik boolean).`
      );
    }
    if (sk.actieveFamilie !== undefined && (typeof sk.actieveFamilie !== 'string' || sk.actieveFamilie.trim().length === 0)) {
      fouten.push(`Regel "${regelId}": systeemKenmerk.actieveFamilie moet een niet-lege string zijn.`);
    }
    if (sk.inactieveFamilie !== undefined && (typeof sk.inactieveFamilie !== 'string' || sk.inactieveFamilie.trim().length === 0)) {
      fouten.push(`Regel "${regelId}": systeemKenmerk.inactieveFamilie moet een niet-lege string zijn.`);
    }
  }

  // Recurse sub-condities
  if (conditie.allOf) {
    for (const sub of conditie.allOf) valideerConditie(sub, regelId, fouten, waarschuwingen);
  }
  if (conditie.anyOf) {
    for (const sub of conditie.anyOf) valideerConditie(sub, regelId, fouten, waarschuwingen);
  }
  if (conditie.not) {
    valideerConditie(conditie.not, regelId, fouten, waarschuwingen);
  }
}
