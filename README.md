# report

## Rabattpositionen

Optional kann `singleprice` im DS der Belegpositionen auf den Feldtyp
`tualoreportsinglepricediscount` gesetzt werden. Beim Auswählen des Artikels
`Rabatt` wird ein Prozentsatz von 0 bis 100 abgefragt. Der Einzelpreis entspricht
diesem Anteil an der Summe der Nettobeträge aller vorherigen Positionen;
die Menge wird auf -1 gesetzt. Der Betrag wird einmalig berechnet und bei
späteren Änderungen vorheriger Positionen nicht automatisch angepasst.
Abbrechen setzt die Artikelauswahl zurück. Andere Artikel verwenden weiterhin
die normale Preisermittlung. Der Feldtyp muss über das Report-Setup registriert
und anschließend in der jeweiligen DS-Konfiguration aktiviert werden.

## Belege speichern

Im geöffneten Belegformular verwendet „Speichern“ in der DS-Toolbar dieselbe
Speicherfunktion wie der Belegeditor. Aus der Listenansicht bleibt die normale
DS-Speicherfunktion erhalten.

Die Kundennummer (`referencenr`) ist beim Anlegen und Ändern eines Belegs
Pflicht. Fehlende Werte, Leerzeichen und der Platzhalter `0` werden vor dem
Schreiben abgelehnt. Führende Nullen einer Kundennummer bleiben erhalten.
Ist im Editor nur `kundennummer` vorhanden, wird sie als `referencenr`
übernommen. Ein bereits gültiger Bezug hat Vorrang.
Für bestehende Installationen muss das Report-Setup die Prozedur `setReport`
aktualisieren.

## Belege stornieren

Minus in der DS-Toolbar storniert nach einer Bestätigung genau einen
ausgewählten, gespeicherten Beleg. Es wird kein Datensatz gelöscht.

Ein Beleg kann nur einmal storniert werden. Existiert seine ID bereits als
`source` in `blg_rejected_<belegart>`, wird die Anfrage abgelehnt, ohne einen
weiteren Stornobeleg zu erzeugen. Der Originalbeleg wird während der Stornierung
gesperrt; Stornobeleg und Zuordnung werden gemeinsam gespeichert. Vor dem
Commit werden die gespeicherten Positionen einzeln verglichen, einschließlich
mehrfach vorkommender Positionen: Artikel, Konto, Einzelpreis und Steuersatz
bleiben gleich, Menge, Netto, Steuer und Brutto haben das entgegengesetzte
Vorzeichen. Bei Abweichungen wird die gesamte Stornierung zurückgerollt.

Regressionstest: `REPORT_TEST_PORT=<port> php tests/reject.php` gegen eine
isolierte MariaDB auf `127.0.0.1` mit passwortlosem Root-Zugang ausführen.
Der Test nutzt das benachbarte BSC-Paket (`../bsc/src`); der Pfad ist mit
`REPORT_TEST_BSC_SRC` überschreibbar.

## Positionsverweise

`setReport` übernimmt optionale `vid_references`-Arrays an Positionen, z. B.
`[{"vid": 123, "vzusatz": "calculation"}]`, in `blg_vid_<belegart>`.
Positionen mit gespeicherten Verweisen können über `setReport` nicht mehr
geändert werden. Ein leeres Array legt keine Verweise an.

Für bestehende Belegarten muss das Report-Setup erneut ausgeführt werden,
damit `0005.sql` die Tabelle anlegt bzw. ihren Primärschlüssel erweitert.
Vorhandene Zeilen mit `NULL` in `vid` oder `vzusatz` müssen vor der Migration
korrigiert werden; sie werden nicht automatisch verändert.

## Druckgenauigkeit des Einzelpreises

Positionen können `singleprice_print_precision` enthalten: die Mindestzahl
der Nachkommastellen für den Druck des Netto-Einzelpreises. Beim Erzeugen aus
einer Kalkulation wird sie so gewählt, dass der gedruckte Preis multipliziert
mit der Menge auf Cent gerundet den Positionsnettobetrag ergibt (mindestens
zwei, höchstens 15 Stellen). Dies gilt auch für periodische Einzelpreise.
Bei einer Menge von null wird die Standardgenauigkeit 2 verwendet; ein von
null abweichender Positionsbetrag lässt sich daraus nicht zurückrechnen.
Die Druckvorlage kann das Feld zum Formatieren von `singleprice` verwenden.

Das Feld wird in `blg_pos_<belegart>` gespeichert und beim Lesen des Reports
wieder ausgegeben. Für bestehende Belegarten muss das Report-Setup erneut
ausgeführt werden; bestehende Positionen erhalten den Standardwert 2.
Die Speicherung von `epreis` bleibt auf fünf Nachkommastellen begrenzt.
Benötigt der exakte Einzelpreis mehr Stellen, warnt die Kalkulationsansicht:
Das Genauigkeitsfeld selbst bewahrt keine beim Speichern verlorenen Preisstellen.
