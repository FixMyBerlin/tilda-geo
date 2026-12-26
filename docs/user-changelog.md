# Änderungen für Nutzer:innen

Was sich in TILDA sichtbar geändert hat – ohne technische Details. Neueste Einträge stehen oben.

„Neu“ steht für neue Funktionen, „Überarbeitet“ für größere Umbauten, „Feinschliff“ für kleine Anpassungen an Darstellung und Texten, „Behoben“ für Fehlerkorrekturen.

## Zusammenfassung von `2e79c7f62` bis `a7f0fef75` (2026-12-18)

- **Kartenfilter – Neu:** Ein Filter-Knopf neben den Kategorien filtert die Daten auf der Karte nach ihren Eigenschaften, in jeder Ansicht und auf dem Smartphone. Eine Suche findet Eigenschaften über alle Datensätze; jede Auswahl wird ein Chip auf der Karte mit Auswahlkästchen, Bereich oder Text. Ab Zoom 11 zeigen die Kästchen, wie viele Objekte im Ausschnitt den Wert haben. Was nicht passt, wird grau. Der Filter steckt im Link, und Summieren rechnet ihn auf Wunsch mit ein.
- **Höchstgeschwindigkeit – Überarbeitet:** Die Höchstgeschwindigkeit gilt für Werktage am Tag. Zeitliche Regeln, die tagsüber gelten, ersetzen sie; Tempo 30 nachts, am Wochenende, bei Nässe oder nur in einer Richtung steht als zweite Geschwindigkeit daneben. Der Inspektor zeigt die Geschwindigkeiten als Wochenübersicht. Radverkehrsanlagen, die sich die Fahrbahn teilen (Fahrradstraßen, Busspuren, Schutzstreifen), haben die Geschwindigkeit der Straße.
- **Inspektor – Überarbeitet:** Die Links unter den Daten sind vier Knöpfe mit Auswahlmenü: Ansehen, Bearbeiten (MAID, iD, JOSM), Straßenfotos und Hinweis zum Weg; die letzte Wahl wird gemerkt. Die Tabelle lässt sich in aufklappbare Gruppen gliedern. Web-Adressen erscheinen als kurze Links.
- **Statische Datensätze:** Namen stehen als Vorzeile, Titel und Unterzeile und brechen nicht mehr unschön um. Links auf ein einzelnes Objekt funktionieren auch nach einem neuen Upload. Datensätze aus dem Netzabgleich verlinken ihre OSM-Wege und heben sie beim Überfahren auf der Karte hervor. Anteile wie „47 % Radweg“ erscheinen als farbige Balken. Datensätze laden als kleinere Dateien.
- **Prüflisten – Neu:** Einträge lassen sich nach ihren Eigenschaften filtern („+ Filter“), und die Karte zeigt nur die gefilterten Einträge.
- **Kampagnen:** Die Kampagnen empfehlen die TILDA-Karte statt MapRoulette. Die MapRoulette-Aufgaben werden wieder jede Woche aktualisiert, und ein Weg erscheint dort nur noch einmal statt einmal je Straßenseite.
- **Daten:** Weitere Schreibweisen bei Parkbedingungen werden gelesen (u. a. ohne Leerzeichen um `@`); bundesweit erhalten so rund 250 Parkabschnitte eine gültige Kategorie. Zusatzzeichen werden ihrem Verkehrszeichen zugeordnet. Schutzstreifen brauchen kein Verkehrszeichen mehr. Getrennte Geh- und Radwege mit Pollern oder Parkständen zur Straße werden richtig eingeordnet. Geschliffenes Kopfsteinpflaster erscheint als Hinweis.
- **Aktualität:** Jeder nächtliche Lauf bringt die Daten mit den OSM-Änderungen bis zum Start auf den neuesten Stand.
- **Export:** Sehr große Exporte, etwa Routing für ganz Deutschland, laden wieder; abgebrochene Downloads belasten den Server nicht mehr.
- **Feinschliff:** Das Kategorie-Panel schließt am Desktop mit einem kleinen Knopf neben dem Panel. Lange Status-Namen in Prüflisten und QA werden gekürzt und zeigen den ganzen Text beim Überfahren. Der Fotobetrachter bleibt immer auf der sichtbaren Karte und lässt sich an allen vier Ecken in der Größe ändern. Der Inspektor nennt Werte, die bisher roh angezeigt wurden, mit deutschen Bezeichnungen.
- **Behoben:** Nach Zurück und Vor im Browser zeigten Unterkategorien den falschen Haken. Ein Link auf ein Objekt konnte ein anderes Objekt mit derselben Kennung öffnen. Die Knöpfe zum Zeichnen in Prüflisten ließen sich hinter der Filterzeile nicht anklicken.

## Zusammenfassung von `72ae16d25` bis `2e79c7f62` (2026-11-27)

- **Karte – Neu:** Linien zeigen ihre Richtung mit Pfeilen: ausgewählte Linien ab Zoom 14 mit weißen Pfeilen, alle Linien ab Zoom 19 mit feinen Pfeilen, auch bei statischen Datensätzen. Die Pfeile liegen genau auf seitlich versetzten Linien. Parkraum-Linien zeigen keine Pfeile, weil ihre Richtung nichts bedeutet.
- **Fahrtrichtung – Überarbeitet:** Einbahnstraßen, die gegen ihre Zeichenrichtung befahren werden (`oneway=-1`), zeigen jetzt in Fahrtrichtung, samt ihrer Angaben zu links und rechts. Radfahrstreifen auf der Fahrbahn folgen der Fahrtrichtung ihrer Straßenseite. Radwege ohne Richtungsangabe gelten neben der Straße als Einbahn und abseits der Straße als in beide Richtungen befahrbar; auf radinfra.de/statistik sinkt die Gesamtlänge dadurch um rund 5.000 km.
- **Oberflächen – Neu:** Straßen und Radverkehrsanlagen berücksichtigen Oberflächen je Seite, je Richtung und für den Radverkehr, etwa einen Asphaltstreifen auf einer Pflasterstraße. Abweichende Werte erscheinen im Inspektor unter „Hinweise“.
- **Zugang:** Welche Wege als befahrbar gelten, wird einheitlich aus den Zugangsangaben bestimmt. Auf Fahrradstraßen ist Radfahren immer erlaubt, auch ohne eigene Angabe. Gehwege auf der Fahrbahn gelten nur mit Freigabe für den Radverkehr als Radverkehrsanlage. Inoffizielle Wege sind im Inspektor gekennzeichnet.
- **Daten:** Temporäre Wege und Sperrungen, deren Grund nur im `fixme` steht, werden als solche erkannt. Radwege mit `cycleway=sidepath` gelten als straßenbegleitend.
- **Regionen – Neu:** Admins wählen je Region den Hintergrundstil: „Atlas“ oder den neuen, ruhigeren Stil „Datenvisualisierung“. Neue Regionen starten mit „Datenvisualisierung“.
- **Prüflisten – Neu:** Jede Liste kann ihren drei Status eigene Namen und Kartenfarben geben. Linien und Flächen bleiben bei „Nur Karte“ in der Liste, sobald ein Teil im Ausschnitt liegt.
- **Listen:** QA, Hinweise und Prüflisten zeigen in der Filterzeile, wie viele Einträge die Liste enthält (bei OSM-Hinweisen „100+“, wenn OpenStreetMap an seine Grenze stößt). Löschen fragt überall vorher in einem Dialog nach. Die Listenzeilen sind kompakter; bei Hinweisen steht die Autorin bzw. der Autor direkt hinter dem Titel.
- **Statische Datensätze – Überarbeitet:** Das Infofeld zeigt Stand, Quelle, Lizenz, Legende und Download als einzeilige Zeilen, die sich aufklappen lassen. Mehrere Darstellungen eines Datensatzes erscheinen als ein Eintrag mit Auswahlknöpfen. Datensätze können Werte im Inspektor als Balken- oder Tortendiagramm zeigen, schon in kleinen Zoomstufen sichtbar sein und ihre Beschreibung formatiert anzeigen.
- **Schneller:** Die Seiten laden deutlich weniger JavaScript, die Startseite rund ein Fünftel weniger, die Karte noch mehr. Eine Region öffnet sich mit weniger Umleitungen.
- **Aktualität:** Findet der nächtliche Lauf keine frische Datei bei Geofabrik, bringt er die vorhandenen Daten mit den OSM-Änderungen der letzten Stunden auf den neuesten Stand, statt die Daten vom Vortag zu verwenden.
- **Feinschliff:** Verkehrszeichen im Inspektor haben keinen leeren Rand mehr. Hinweis- und Textfelder nutzen die volle Breite des Inspektors. Zahl und Einheit (z. B. „1.000 m²“) brechen nicht mehr um. Der Fotobetrachter lässt sich an den unteren Ecken in der Größe ändern. Das Inhaltsverzeichnis von Dokumentation und Datenschutz ist breiter; Überschriften zeigen Code richtig an. Statt „Atlas“ heißt es überall TILDA.
- **Behoben:** Auf radinfra.de erschien ein Weg im Inspektor mehrfach, und ein Klick auf eine Unterkategorie schaltete teils die einer anderen Kategorie. Seitlich versetzte Linien wurden an Kachelrändern abgeschnitten. Ein geteilter Link mit Objekt und Foto öffnete die Karte am Foto statt am Objekt. Im Adminbereich sprang die Seite beim Scrollen zurück.

## Zusammenfassung von `c0cece000` bis `72ae16d25` (2026-11-04)

- **Fahrradparken – Überarbeitet:** Die Kategorie „Fahrradstellplätze (Beta)“ heißt jetzt „Fahrradparken“ und zeigt neben Fahrradstellplätzen auch Lastenrad- und E-Scooter-Parken, Bikesharing-Stationen und Mobilitätsstationen, jede Art mit eigener Farbe und eigenem Symbol. Der Inspektor nennt Art, Betreiber, Netz, Bauart und Lage. Eine Anlage mit Fahrrad- und Lastenradplätzen erscheint als zwei Objekte. In Summieren stehen „Stellplätze“ und „Anlagen“ nebeneinander; Anlagen ohne Zahl der Stellplätze werden nicht mehr als 1 gezählt.
- **Routen – Neu:** Straßen, Wege und Radverkehrsanlagen zeigen im Inspektor ihre Routen (Rad, Mountainbike, Bus, Fuß, Wandern) und in Berlin die Klasse im Radverkehrsnetz (Vorrangnetz, Ergänzungsnetz). Fährt man über eine Route, wird sie auf der Karte hervorgehoben. Die Routen gibt es auch im Export.
- **Karte – Neu:** Wege im Bau, temporäre und gesperrte Wege zeigen ab Zoom 14 ein Symbol auf der Linie, passend zum Inspektor.
- **Karte – Überarbeitet:** Die Kartensymbole sind neu gezeichnet. „RVA Verkehrszeichen“ zeigt vorerst einen Punkt mit dem Zeichen als Text statt der Verkehrszeichenbilder. Neue oder geänderte Symbole erscheinen nach einem Update sofort, ohne den Browser-Cache zu leeren.
- **Summieren:** Solange die Ansicht offen ist, zeigt die Karte nur die summierten Daten; die Kategorien kommen beim Verlassen zurück. Stellplätze werden als ganze Zahlen angezeigt. Alle Summen eines Datensatzes stehen als Spalten nebeneinander; eine Spalte „ohne Angabe“ zeigt, was nicht mitgezählt ist.
- **Parken:** Die Zahl der Stellplätze steht in mittleren Zoomstufen einmal je Straßenabschnitt, entlang der Straße und nicht mehr auf dem Kopf. Auch die einzelnen Beschriftungen ab Zoom 16 folgen der Straße.
- **QA:** Der Statusfilter erlaubt mehrere Status und startet mit der ganzen Gruppe „Zu prüfen“, sodass problematische Flächen nicht mehr ausgeblendet sind. Ein Symbol zeigt, ob das System oder eine Person entschieden hat. Die Filter lassen sich mit der Tastatur bedienen.
- **Kampagnen:** MapRoulette ist vorerst der Hauptweg zu den Aufgaben, weil die Editor-Anbindung in iD und Rapid gerade nicht funktioniert. Mehrere Aufgabentexte wurden korrigiert, u. a. zu Gehwegen (`footway=sidewalk`), Fahrradstraßen und `cycleway=shared`. Die Aufgabe zu unklaren Radwegen (track) gilt je Straßenseite. Aufgabentexte nennen die Art der Infrastruktur wieder statt eines Platzhalters.
- **Daten:** Höchstgeschwindigkeiten aus Tempo-30-Zonen werden erkannt. Breiten mit Dezimalkomma (z. B. „2,5“) werden gelesen; ungewöhnliche Breiten erscheinen als Aufgabe. Radwege ohne Verkehrszeichen-Pflicht gelten als „anderer Radweg“ statt „unklar“.
- **Anmeldung:** TILDA fragt bei OpenStreetMap nur noch die Rechte an, die es nutzt, und speichert die Zugangsdaten verschlüsselt. Nach einer fehlgeschlagenen Anmeldung führt ein neuer Versuch zurück zur vorherigen Seite; die Fehlerseite erklärt den Fehler auf Deutsch.
- **Datenschutz:** Hintergrundkarte, Schriften und Ortssuche werden über Server in der EU geladen.
- **Feinschliff:** Statische Datensätze zeigen Eigenschaften, deren Name auf `_markdown` endet, formatiert an. Die Info-Symbole in Legenden stehen rechtsbündig. Versetzte Linien haben an engen Kurven keine dunklen Flecken mehr. Im Adminbereich zeigen abgelehnte Speichervorgänge die Meldung am Feld, und die Adresse merkt sich den gerade sichtbaren Formularabschnitt.
- **Behoben:** Eine Region öffnete sich beim erneuten Aufruf in einer Ecke statt im Startausschnitt; ein Regionswechsel im Adminmenü behielt den alten Ausschnitt. Fahrradstellplätze als Fläche wurden in Summieren doppelt gezählt. Der Routing-Export brach bei Breiten wie „2 m“ ab.

## Zusammenfassung von `f501ae342` bis `c0cece000` (2026-10-12)

- **Summieren – Neu:** Der Rechner ist jetzt eine eigene Ansicht „Summieren“ in der Kopfzeile statt eines Häkchens in der Ebenenliste, offen für alle, die die Region sehen. Es gibt drei Bereiche: Parkraum, Straßen & Wege und Fahrradstellplätze. Die Summe gilt für die ganze gezeichnete Fläche, unabhängig von Zoom und Kartenausschnitt; Linien und Flächen, die über den Rand reichen, zählen anteilig. Ein Klick auf einen Wert in der Aufschlüsselung summiert nur diesen, mehrere Werte lassen sich kombinieren. Die Karte zeigt, was gezählt wird, und kann die Objekte nach einer Eigenschaft einfärben. Datensatz, Filter und Flächen stecken im Link; alte Links funktionieren weiter. „Parkraum (Community)“ wird nicht mehr angeboten.
- **Messen – Neu:** In jeder Region gibt es die Ansicht „Messen“ für Längen und Flächen, offen für alle. Beliebig viele Linien und Flächen lassen sich zusammen messen; die Karte beschriftet jede Form, die Liste zeigt Einzelwerte und Summen. Eine Lupe vergrößert die Ecke, die gerade gesetzt wird. Die Ansicht wählt selbst das passende Luftbild. Die Messungen stecken im Link.
- **Zeichnen – Neu:** In Summieren, Messen und Prüflisten lassen sich Änderungen an gezeichneten Formen rückgängig machen und wiederherstellen, über zwei Pfeile auf der Karte oder per Tastatur.
- **QA – Überarbeitet:** Eine Zelle wird auf mehrere Merkmale geprüft statt nur auf eine Zahl, z. B. Stellplätze insgesamt und nach Parkbeschränkung. Die Detailansicht zeigt je Merkmal Status, Referenz, aktuellen Wert und Abweichung; ein Formular speichert Status und Kommentar, ein Verlauf listet alle Entscheidungen. Stellplätze an einer Zellgrenze zählen anteilig in beiden Zellen. Die QA-Flächen haben gerade statt gezackte Grenzen.
- **Hintergrundkarten – Neu:** Regionen können Hintergrundkarten haben, die nur Mitglieder der Region sehen (zuerst: Luftbild Berlin 2026); sie sind mit einem Schloss markiert. Die Auswahl an Luftbildern für Deutschland ist auf gut 200 gewachsen, die Bilder sind schärfer.
- **Karte – Überarbeitet:** Die Ebenen aller Regionen liegen in einer festen, einheitlichen Reihenfolge übereinander, auch auf Luftbildern. Admins sortieren sie auf einer neuen Seite.
- **Karte:** „Oberflächen“ und „Beleuchtung“ haben dieselben vier Gruppen in derselben Reihenfolge: Straßen, Radverkehrsanlagen, Fußweg/Pfad/Sonderweg, Straßenflächen. Oberflächen zeigt jetzt auch die Qualität von Fußwegen und Straßenflächen. Die Kategorien „Unfallatlas“ und „Statistik“ entfallen.
- **Straßenfotos:** Ein Klick auf einen Eintrag der Legende zeigt nur 360°- oder nur klassische Fotos. Die Karte bleibt auch an Orten mit sehr vielen Fotos flüssig.
- **Prüflisten:** Eigene Kommentare lassen sich löschen. Eigenschaften, deren Name auf `_markdown` endet, werden formatiert angezeigt, etwa mit Links.
- **Feinschliff:** Statische Datensätze sind in der Ebenenliste kompakter: lange Legenden und Quellenangaben klappen erst auf Klick auf. Der erste Hinweis auf der Karte und die Zeichenleiste sehen in allen Ansichten gleich aus. Im Inspektor brechen lange Bezeichnungen um. Zahlen in Hinweisen und Prüflisten haben Tausenderpunkte (4.663). Regionen ohne Willkommensbereich haben ein kleines Menü statt eines schwarzen Balkens. Leisten und Dialoge gleiten ruhiger an ihren Platz.
- **Behoben:** Auf dem Smartphone schien die Karte durch die Leiste der Ansichten, und die ausgewählte Stelle rutschte unter die Leiste. Die Karte flackerte, wenn sich eine Leiste öffnete. In QA verdeckten beim Überfahren alle anderen Flächen die Karte. Flächen-Datensätze (z. B. Berliner Planungsräume) zeigten beim Hineinzoomen zusätzliche gerade Linien. Prüflisten-Links auf „neuer Eintrag“ konnten eine Karte hinterlassen, die nicht auf Klicks reagierte. Der Zeitregler der Straßenfotos zählte ausgeschaltete Fotoquellen mit.

## Zusammenfassung von `030c35e02` bis `f501ae342` (2026-10-06)

- **Straßenfotos – Neu:** In jeder Region gibt es in der Ebenenauswahl die Zeile „Straßenfotos“. Mapillary und Panoramax zeigen ihre Fotos direkt auf der Karte; ein Klick öffnet das Foto in einem Betrachter über der Karte, mit Standort und Blickrichtung. Google Street View, Apple Look Around und infra3D lassen sich für einen angeklickten Ort öffnen. Fotos lassen sich nach Art oder Alter einfärben und über einen Zeitregler filtern; der Zustand steckt im Link. Auch der Inspektor öffnet die Fotos eines Objekts im neuen Betrachter, an der angeklickten Stelle. Die bisherige Kategorie „Mapillary“ entfällt; alte Links schalten stattdessen die Straßenfotos ein.
- **Zeichnen – Überarbeitet:** Flächen im Rechner und Geometrien in Prüflisten lassen sich direkt auf der Karte zeichnen und ändern, ohne zwischen Zeichnen und Bearbeiten zu wechseln. Ecken, Kanten und die ganze Fläche lassen sich jederzeit verschieben; ein Klick auf eine Kante fügt eine Ecke hinzu. In Prüflisten ist erkennbar, welcher Teil eines Eintrags ausgewählt ist.
- **Parken – Überarbeitet:** Zeitangaben in Parkbeschränkungen werden geprüft und häufige Erfassungsfehler automatisch korrigiert (z. B. „Mo-FR“ oder „9:00“); nicht lesbare Angaben erscheinen als „unklare Angabe“ statt als Rohtext. Höchstparkdauern ohne Einheit werden als Stunden oder Minuten erkannt. Sondernutzungen (z. B. Behindertenparkplätze) stehen in der Hauptkategorie vor Verboten, und der Rechner fasst Parkbeschränkungen nach dieser Hauptkategorie zusammen.
- **Hinweise – Neu:** Interne Hinweise lassen sich auch aus unserer eigene Kopie des OSM-Editors iD lesen und schreiben.
- **Feinschliff:** Im Inspektor stehen Bezeichnungen und Werte sauber untereinander; die Links zu den Editoren kiwiD und Rapid entfallen. Im Rechner steht der Zeichenhinweis auf der Karte, die Schaltflächen haben die übliche Größe und Punkte sind leichter zu greifen. Auf radinfra.de zeigt die Ebene „Beleuchtung“ nur noch Radinfrastruktur.
- **Behoben:** Im Rechner schlossen sich Flächen zu früh, das Zeichnen ruckelte, und nach dem Aus- und Einschalten fehlten die Summen. Mit einer gezeichneten Rechner-Fläche ließ sich die Anmeldung nicht starten.

## Zusammenfassung von `2a3236f48` bis `030c35e02` (2026-09-30)

- **Regionen – Neu:** Karte, Hinweise, QA und Prüflisten sind eigene Ansichten einer Region, jede mit eigenem Link, eigener Liste, eigenen Ebenen und eigenem Inspektor. Auf dem Smartphone docken die Listen unten an, damit die Karte nutzbar bleibt. Fährt man in einer Liste über einen Eintrag, wird er auf der Karte hervorgehoben – und umgekehrt; liegt er außerhalb des Ausschnitts, zeigt eine Markierung am Rand die Richtung. Eigene Kommentare in QA und Prüflisten lassen sich nachträglich bearbeiten.
- **Hinweise – Neu:** Interne Hinweise lassen sich in Ordnern organisieren und zwischen Ordnern verschieben; bestehende Hinweise liegen im Ordner „Allgemein“. Liste und Detailansicht wurden dabei überarbeitet.
- **Parken – Neu:** In kleineren Zoomstufen zeigt die Parkraumkarte „Kanten“ mit der Zahl der öffentlichen und privaten Stellplätze je Straßenseite. Die Kanten gibt es auch als Export.
- **QA – Neu:** Zellen, die zuletzt von Personen auf der Vertrauensliste bearbeitet wurden, erhalten den Status „Gut (Vertrauensliste)“.
- **Admin – Überarbeitet:** Der Adminbereich wurde neu gestaltet, mit Seitenleiste, gegliederten Formularen und nach Region gefilterten Listen. Die Änderungshistorie zeigt Namen und erfasst mehr Änderungen.
- **Daten:** Radinfrastruktur liegt wieder auf der Mittellinie der Straße. Gebäudedurchgänge gelten als Tunnel, Arkaden als überdacht. Sehr kurze Stummel und Linien ohne Anschluss ans Netz erscheinen erst beim Hineinzoomen. Fehlerhaft erfasste Parkbedingungen werden als ungültig markiert, statt stillschweigend als Standard zu gelten.
- **Feinschliff:** Hervorhebungen auf der Karte sind beim Überfahren orange und bei Auswahl rot. QA-Flächen bleiben durchsichtig. Beim Ziehen von Seitenleisten erscheint ein kleiner Griff, Pfeile zum Aufklappen drehen sich. Mehr Details zu Parkbeschränkungen sind übersetzt. Dateinamen der Downloads beginnen mit dem Namen der Region. Bei Hinweisen zählt die Zahl der Antworten den ursprünglichen Hinweis nicht mehr mit.
- **Behoben:** Alte Lesezeichen auf Regionen öffnen sich wieder. Die Auswahl der Hintergrundkarten wurde von der Suche verdeckt. Die Karte füllte nicht genau den sichtbaren Bereich.

## Zusammenfassung von `bb5c12841` bis `2a3236f48` (2026-08-31)

- **Regionen – Neu:** Regionen können einen Willkommensbereich mit Titel, Einleitung, Bild und häufigen Fragen zeigen. In öffentlichen Regionen öffnet er sich beim ersten Besuch.
- **Karte – Neu:** Unter „Hintergrundkarten → 3D-Optionen“ lassen sich Höhenrelief und einfache 3D-Gebäude einschalten. Die Karte lässt sich dann drehen und neigen; die Ansicht steckt im Link. Eine ausgewählte Strecke zeigt dabei ihr Höhenprofil; Brücken und Tunnel zählen als Bauwerke, nicht als Gelände.
- **Formulare – Neu:** Hinweise, QA-Kommentare und Willkommenstexte haben einen gemeinsamen Editor mit Formatierung und Vorschau.
- **Kampagnen:** MapRoulette-Aufgaben öffnen sich im OSM-Editor iD statt in Rapid; Rapid bleibt als zweiter Link erhalten.
- **Feinschliff:** Im Inspektor der Parkraumkarte entfällt die Zeile „Zugang“.

## Zusammenfassung von `264881273` bis `bb5c12841` (2026-07-31)

- **Startseite – Überarbeitet:** Die Startseite wurde neu gestaltet, mit Produktübersicht für Radverkehr, Parkraum und Fußverkehr, häufigen Fragen und „Demo anfragen“. Die Links im Fußbereich wurden angepasst.
- **Download und Dokumentation – Neu:** Neben dem Download gibt es einen Dialog „Dokumentation“ mit Links zur Beschreibung aller Datensätze der Region – auch für Personen ohne Download-Rechte. Datensätze lassen sich nur noch mit Rechten in der Region herunterladen; die Dokumentation bleibt öffentlich.
- **Admin – Neu:** Regionen, Logos und Aufträge werden im Adminbereich gepflegt; Änderungen stehen in einer Änderungshistorie.
- **Hintergrundkarten – Neu:** Luftbilder für Berlin 2026, Niedersachsen (ALKIS) und Sachsen 2023–2024.
- **Karte:** Radrouten sind schon in kleineren Zoomstufen sichtbar; Barrieren und Flächennutzungen erscheinen je nach Art und Größe gestaffelt. Wer eine Region ohne Kartenausschnitt öffnet, landet auf dem Startausschnitt der Region statt auf einer Deutschlandkarte.
- **Feinschliff:** Seitenleiste, Legenden, Inspektor, Suche und Dialoge öffnen und schließen sich mit sanften Übergängen (nicht bei reduzierter Bewegung im Betriebssystem). Im Inspektor stimmen Bezeichnungen und Erklärungen mit der Dokumentation überein, Oberflächen sind nach OSM-Wiki und Berliner Planungsbegriffen benannt, lange Werte brechen um, und abgeleitete Einbahnstraßen heißen „abgeleitet“. In der Parkraumkarte entfällt die Zeile „Datenquelle“. Auf dem Smartphone wurden Suche, Dialoge und das Anlegen von Hinweisen nachgebessert.
- **Behoben:** Downloads großer Regionen brachen mit Zeitüberschreitung ab. Das Schloss-Symbol zeigte fälschlich an, dass man sich zum Ansehen der Dokumentation anmelden muss.

## Zusammenfassung von `583f88237` bis `264881273` (2026-06-30)

- **Smartphone – Überarbeitet:** Die Kartenansicht wurde für Smartphones grundlegend umgebaut. Ebenen, Legende, Hintergrundkarten, Suche und Rechner öffnen sich als Leiste von unten; die Karte nutzt den ganzen Bildschirm.
- **Inspektor – Neu:** Der Inspektor lässt sich am Desktop in der Breite ziehen; die Breite bleibt erhalten. Aufgaben („To-dos“) sind übersichtlicher dargestellt und auf die relevanten beschränkt.
- **Dokumentation – Neu:** Alle Datensätze haben eine Dokumentationsseite. Überschriften lassen sich direkt verlinken.
- **Daten:** Seitenwege werden auch entlang von Zufahrtswegen erkannt. Fahrgeschäfte zählen nicht mehr als Barrieren. Exporte liegen einheitlich in EPSG:4326 vor.
- **Feinschliff:** Statusanzeigen und Bezeichnungen der Regionen wurden angepasst. Der Fußbereich hat mehr Links, nach Themen gegliedert, und einen Link „Demo vereinbaren“. Tabellen in der Dokumentation sind besser lesbar. Verkehrszeichen im Inspektor laden schneller; fehlende Übersetzungen für Mapillary wurden ergänzt. Seiten laden durch Komprimierung etwas schneller.
- **Behoben:** Radrouten und Orte von Interesse fehlten in einigen Zoomstufen. Dialoge lagen teils hinter der Kopfzeile.

## Zusammenfassung von `1c1686bf0` bis `583f88237` (2026-05-26)

- **Anmeldung – Behoben:** Die Anmeldung funktioniert wieder, nachdem man die eigene E-Mail-Adresse geändert hat. Bereits vergebene E-Mail-Adressen führen zu einer verständlichen Fehlermeldung. Abgemeldete Personen sahen in privaten Regionen einen falschen Zustand.
- **Export:** Große Downloads laufen zuverlässiger durch. Der Statistik-Export enthält den Regionalschlüssel.
- **E-Mail:** System-E-Mails werden über einen neuen Dienst verschickt.
- **Feinschliff:** Legenden statischer Datensätze sind besser lesbar.
- **Behoben:** Ausgewählte Objekte wurden auf der Karte nicht mehr hervorgehoben.

## Zusammenfassung von `885b4a48d` bis `1c1686bf0` (2026-04-21)

- **Allgemein – Überarbeitet:** TILDA läuft auf einer neuen technischen Grundlage. Lade- und Fehlerseiten, Schaltflächen, Dialoge und Formulare wurden dabei vereinheitlicht; die Karte zeigt beim Laden eine Vorschau.
- **Parken, Rechner – Überarbeitet:** Der Rechner hat ein neues Zeichenwerkzeug und zeigt Teilsummen nach Eigenschaften, etwa nach Betreiber und Art der Beschränkung. Liegt die Fläche außerhalb der Daten, erscheint ein Hinweis.
- **Anmeldung – Überarbeitet:** Nach der Anmeldung über OpenStreetMap fragt ein Dialog nach der E-Mail-Adresse. Fehlerseiten und Fehlermeldungen bei der Anmeldung sind verständlicher.
- **Daten:** Der Export enthält die Angaben zu Seitenwegen und zur Mapillary-Abdeckung. Die Art der Parkbeschränkung berücksichtigt Monatsangaben. In der QA werden Abweichungen nach oben und unten gleich bewertet.
- **Feinschliff:** In der Parkraumkarte entfällt der Hinweis „Beta“; die Art der Parkbeschränkung ist im Inspektor übersetzt und die Legende aktualisiert. Der QA-Status „Fehler im QA-Werkzeug“ ist grünlich statt rot. Die Mapillary-Überlagerung ist standardmäßig ausgeschaltet. Die Dokumentation zum Parken wurde erweitert.
- **Behoben:** Nach dem Abmelden wurden noch Inhalte der vorherigen Sitzung angezeigt. Das eigene Profil ließ sich nicht bearbeiten. Die QA-Kategorie war in öffentlichen Regionen auch ohne Anmeldung sichtbar.

## Zusammenfassung von `78acd7c1a` bis `885b4a48d` (2026-03-23)

- **Parken – Überarbeitet:** Die Zahl der Stellplätze wird genauer auf Abschnitte verteilt. Aussparungen an Kreuzungen, Zufahrten und Bushaltestellen sind genauer; fehlende Bordstein-Abschnitte wurden ergänzt. Zur Betreiberart (öffentlich/privat) sind Quelle und Verlässlichkeit angegeben. Kartenstile und Legenden wurden daran angepasst.
- **QA:** Die Liste folgt dem Filter der Karte und zeigt 30 Einträge. Es gibt mehr Auswahlmöglichkeiten für Prüffälle und eine Liste der eigenen offenen Fälle.
- **Fahrradparken – Neu:** Weitere Eigenschaften mit Übersetzungen; in Überlingen gibt es eine Ebene für Fahrradabstellanlagen.

## Zusammenfassung von `76821690d` bis `78acd7c1a` (2026-02-26)

- **Parken:** Die Stellplatzzahl für Parkplätze abseits der Straße wird nach einer neuen Formel geschätzt; Parkplätze auf Mittelstreifen zählen dazu. Aussparungen bei getrennt erfassten Parkständen und an Autobahnzubringern sowie die Annahmen zur Fahrbahnbreite wurden nachgebessert.
- **Feinschliff:** Der Inspektor kennt weitere Verkehrszeichen für den Radverkehr; die Liste ist sortiert.

## Zusammenfassung von `10a4adb15` bis `76821690d` (2026-01-30)

- **Parken – Überarbeitet:** Parken abseits der Straße wurde grundlegend umgebaut: neue Kategorien, Stile, Übersetzungen und Angaben im Inspektor, einschließlich Zugang und Art der Anlage. Gehwegvorstreckungen und Verkehrsberuhigungen werden als Hindernisse berücksichtigt.
- **Regionen – Neu:** Oberhavel und infraVelo (öffentlich).
- **Radinfrastruktur:** Verkehrsinseln zählen als Querung; teilweise überdachte Wege werden erkannt.
- **Feinschliff:** Unterkategorien können Auswahllisten und Kontrollkästchen mischen und sind durch Abstände gegliedert. Die Schaltfläche für die Legende steht links. Die Summenanzeige der Parkraumkarte steht an neuer Stelle und nennt die Kategorie. Die Ortssuche liefert passendere Treffer. Die Straßendarstellung wurde aktualisiert; Übersetzungen für Querungen wurden ergänzt.
