import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import {
  STANDAARD_BIEDERMEIJER_ROOD,
  STANDAARD_ACOL,
  getActiefBiedSysteem,
  setActiefBiedSysteem,
  maakBiedSysteem,
  bepaalBieding,
  bepaalBiedContext,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 52: ConventionManagerView & UI-koppeling met Biedmotor', () => {
  it('rendert het actieve biedsysteem en toont de conventiefamilies in de HTML', () => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);

    const html = renderToStaticMarkup(<ConventionManagerView />);

    expect(html).toContain('data-testid="convention-manager-view"');
    expect(html).toContain('Biedermeijer Rood');
    expect(html).toContain('data-testid="familie-card-1sa_antwoorden"');
    expect(html).toContain('1SA-Behandeling');
    expect(html).toContain('Stayman 2♣');
  });

  it('rendert het Acol-systeem met aangepaste basisparameters wanneer meegegeven via props', () => {
    const html = renderToStaticMarkup(
      <ConventionManagerView actiefSysteem={STANDAARD_ACOL} />
    );

    expect(html).toContain('Acol');
    expect(html).toContain('4-kaart hoog');
    expect(html).toContain('12–14 HCP');
  });

  it('synchroniseert systeem- en familie-wijzigingen met de biedmotor', () => {
    // 1. Schakel over naar Acol
    setActiefBiedSysteem(STANDAARD_ACOL);
    expect(getActiefBiedSysteem().id).toBe('acol');
    expect(getActiefBiedSysteem().basisParameters.vierKaartHoog).toBe(true);

    // 2. Schakel terug naar Biedermeijer Rood en test Stayman hand
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);

    const staymanHand: Hand = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];
    const verloop: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
      { type: BodType.Pas },
    ];
    const context = bepaalBiedContext(verloop);

    // Vooraf: Stayman is actief
    const bodVooraf = bepaalBieding(staymanHand, context).bod;
    expect(bodVooraf).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // Schakel 1SA-antwoorden uit
    const aangepast = maakBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD, {
      uitgeschakeldeFamilies: ['1sa_antwoorden'],
    });
    setActiefBiedSysteem(aangepast);

    // Nu moet de motor direct de uitgeschakelde familie respecteren en 2SA bieden
    const bodAchteraf = bepaalBieding(staymanHand, context).bod;
    expect(bodAchteraf).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
    });

    // Herstel naar Biedermeijer Rood
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
  });
});

