/**
 * Nederlandse (NL) bronvertalingen voor MyBridge (standaard- en fallbacktaal).
 * Bevat initiële basisgroepen voor algemeen, navigatie, biedsysteem en foutmeldingen.
 */

export const nlVertalingen = {
  algemeen: {
    opslaan: 'Opslaan',
    annuleren: 'Annuleren',
    sluiten: 'Sluiten',
    verwijderen: 'Verwijderen',
    herstellen: 'Herstel standaard',
    importeren: 'Importeren (.json)',
    exporteren: 'Exporteren (.json)',
    afdrukken: 'Afdrukken / PDF',
    laden: 'Laden...',
    bevestigen: 'Bevestigen',
    ja: 'Ja',
    nee: 'Nee',
  },
  navigatie: {
    speeltafel: 'Speeltafel',
    toernooi: 'Toernooi',
    biedsystemen: 'Biedsystemen',
    kaartentafel: 'Kaartentafel',
    training: 'Training',
    handComposer: 'Hand Composer',
    instellingen: 'Instellingen',
  },
  biedsysteem: {
    titel: 'Biedsysteem & Systeemkaart',
    standaardSystemen: 'Standaardsystemen (Sjablonen)',
    eigenSystemen: 'Eigen systemen',
    kopieerSysteem: 'Kopieer naar nieuw systeem',
    systeemkaart: 'WBF / NBB Systeemkaart',
    onsSysteemNZ: 'Ons systeem (NZ)',
    tegenpartijOW: 'Tegenpartij (OW)',
    regelToevoegen: 'Eigen biedregel toevoegen',
    opening1SA: '1SA-opening ({min}-{max} HCP)',
    staymanBeschrijving: 'Vraagt opener naar een 4-kaart harten of schoppen na 1SA.',
    jacobyBeschrijving: 'Transfer naar een 5+ kaart harten of schoppen na 1SA.',
  },
  foutmeldingen: {
    onbekendeFout: 'Er is een onbekende fout opgetreden.',
    ongeldigBestand: 'Het geselecteerde bestand heeft een ongeldig formaat.',
    importMislukt: 'Importeren mislukt: {reden}',
    validatieFout: 'Schemavalidatie mislukt: {fout}',
    verplichtVeld: 'Het veld "{veld}" is verplicht.',
    systeemNietGevonden: 'Biedsysteem "{id}" kon niet worden gevonden.',
    systeemAlleenLezen: 'Ingebouwde standaardsystemen zijn alleen-lezen en kunnen niet worden overschreven.',
    regelNietGevonden: 'Biedregel "{id}" is niet gevonden.',
  },
  claim: {
    robotClaimTitel: 'Robot {speler} claimt de resterende {aantal} slagen (WBF Law 68)',
    uitlegZonderTroef:
      'Alle kaarten liggen nu open op tafel (Law 68C). {speler} incasseert de resterende {aantal} slagen van bovenaf met onverslaanbare topkaarten: {kaarten}.',
    uitlegMetTroef:
      'Alle kaarten liggen nu open op tafel (Law 68C). {speler} heeft volledige troefcontrole en incasseert de resterende {aantal} slagen van bovenaf met: {kaarten}.',
    eindstandPreview: 'Geclaimde eindstand: NZ {nz} slagen · OW {ow} slagen',
    accepteerKnop: 'Accepteer claim & naar score',
    weigerKnop: 'Weiger & speel uit',
  },
  speeltafel: {
    laatsteSlagGespeeld: 'Laatste slag gespeeld',
    klikLakenOfKnopResultaat: 'Klik op het laken of op de knop om het resultaat te bekijken.',
    bekijkResultaat: 'Bekijk resultaat',
    bekijkLaatsteSlag: 'Bekijk laatste slag',
  },
} as const;

export type VertalingenSchema = typeof nlVertalingen;
