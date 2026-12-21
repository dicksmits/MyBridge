# Zachte Anti-Cheat & Sociale Detectie in MyBridge

Tegen Signal, WhatsApp, telefonisch overleg of naast elkaar op de bank zitten kun je technisch niets *blokkeren* — je kunt het alleen **waarschijnlijker of minder waarschijnlijk maken**, en vooral **achteraf statistische en gedragspatronen signaleren** voor de TD. In online bridge (en schaken) wordt dat meestal **zachte anti-cheat** genoemd: geen automatische schorsing, maar een vlaggetje (*review queue*) met onderbouwing.

Omdat `TableObject` en `TournamentObject` alle events met timestamps en volledige kaarten loggen, kun je veel signalen halen uit data die je toch al hebt — zonder privacygevoelige software of cameratoegang.

## 1. Timing- en ritme-analyse (sterkste signaal bij externe chat)

Typen op een telefoon of even overleggen kost tijd en laat een herkenbaar patroon achter:

- **Ongewone pauzes op cruciale momenten:** Bijvoorbeeld elke keer een pauze van 6–15 seconden vlak voordat partner een onverwachte uitkomst vindt, een snit verkeerd/goed leest, of op een krappe manche doorbiedt.

- **Gecorreleerde reactietijden tussen partners:** Als speler A eerst lang twijfelt (een appje tikt) en speler B daarna *meteen* of juist na een vast interval een briljante keuze maakt.

- **Afwijkend denkritme:** Een speler die razendsnel afspeelt op lastige slagen, maar plotseling pauzeert op een slag waar een informatielek het meeste oplevert.

## 2. Spel- en biedstatistiek (afwijking van normaal bridge)

In een toernooi met meerdere tafels kun je een paar vergelijken met de rest van het veld:

- **Ongewone uitkomstprecisie:** Een paar dat op veel borden *precies* de enige kleur uitkomt die een contract down speelt (bijv. een lage kaart in een niet-geboden kleur waar partner toevallig het aas of een renonce heeft).

- **Gevonden snitten en verdelingen ("double-dummy"-achtig spel):** Statistische uitschieter in het aantal keer dat een speler een gok (tweeweg-snit, vrouw/heer zoeken) goed raadt zonder dat het bieden of het afspel daar aanleiding voor gaf.

- **Consistent afwijken van het eigen biedsysteem:** Plotseling afwijken van een normale volgbod- of preëmptieregel precies op borden waar het *toevallig* heel goed uitkomt tegen de handen van de tegenstanders.

## 3. Netwerk- en sessiesignalen (zacht, met voorzichtigheid)

In de `TableObject` / Cloudflare Worker kun je (AVG-vriendelijk en met mate) naar basismetadata kijken:

- **Zelfde IP / netwerk:** Kan heel onschuldig zijn (bijv. een echtpaar dat samen een toernooi speelt), dus *nooit* automatisch als valsspelen bestempelen — maar wel een nuttige contextvlag voor de TD als er al een statistische afwijking is.

- **Focus-verlies in de browser (`visibilitychange` / `blur`):** Op desktop kun je meten of iemand telkens wegklikt naar een ander tabblad of venster.

- **Opvallende reconnect-patronen:** Vaak heel kort offline/online gaan op lastige bied- of speelmomenten.

## 4. Toernooi-ontwerp dat vals spel minder lonend maakt

Spelontwerp werkt vaak beter dan detectie achteraf:

- **Barometer / vertraagde vergelijking:** Laat de uitslagen en spelverdelingen van andere tafels pas zien als het bord door alle tafels is gespeeld (niet direct na het eigen bord).

- **Geen volledige handen lekken tijdens een lopende ronde:** Houd spelverdelingen na `board_finished` verborgen zolang andere tafels hetzelfde bord nog spelen.

- **Steekproefgewijze TD-controle:** Werk met een simpele *"flagged boards"*-lijst voor de TD in plaats van geautomatiseerde straffen.

## 5. Praktische inbedding in MyBridge

Zet dit op als een eenvoudige signaleringslaag in `TournamentObject`:

1. Bewaar per event in de auditlog de **timestamp** (en eventueel `msSinceTurnStarted`).

2. Bereken na een ronde (of op verzoek van de TD) per paar simpele kengetallen: gemiddelde denktijd, aantal grote pauzes (>10 s) gevolgd door een afwijkende actie, en een vergelijking met de andere tafels op hetzelfde bord.

3. Toon dit in het TD-scherm puur als **indruk / aandachtspunt** (*"kijk even naar bord 7 en 12"*), nooit als harde beschuldiging richting spelers.

> **Vuistregel:** Eén briljante of gekke actie bewijst niets, maar een patroon over meerdere borden (timing + uitkomsten + keuzes die tegen de normale kansberekening ingaan) valt meestal verrassend snel op.
