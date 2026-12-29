TSW7 Discord Rich Presence – Xbox/Windows-Version
=================================================

Diese angepasste Version basiert auf dem ursprünglichen TSW7 Discord Rich Presence Projekt. Die Steam-Abfrage und Steam-Zugangsdaten wurden entfernt. Die App erkennt TSW7 über die lokale CommAPI.

Voraussetzungen
---------------
* Windows 10/11
* Train Sim World 7 (Xbox-App / Microsoft Store)
* TSW7 mit aktivierter CommAPI gestartet (-httpapi, wie bei deiner bereits getesteten Installation)
* Discord Desktop geöffnet
* Node.js (für Start aus dem Quellcode)
* Eine Discord Application ID

Einrichtung
-----------
1. TSW7 starten und prüfen, dass die CommAPI unter http://127.0.0.1:31270/info erreichbar ist.
2. Die App starten.
3. Deine Discord Application ID eintragen und „Rich Presence starten“ auswählen.
4. In Discord Developer Portal unter Rich Presence > Art Assets ein großes Bild mit dem Schlüssel „tsw7_logo“ hinterlegen.

CommAPI-Schlüssel
-----------------
Die App sucht den Schlüssel automatisch in diesen Dokumente-Ordnern:
* My Games\TrainSimWorld7WGDK\Saved\Config\CommAPIKey.txt
* My Games\TrainSimWorld7\Saved\Config\CommAPIKey.txt

Es werden außerdem der normale Dokumente-Ordner und OneDrive-Dokumente geprüft. Der Schlüssel wird lokal gelesen und nicht an Discord übertragen. Die App fragt die CommAPI unter 127.0.0.1:31270 ab.

Angezeigte Daten
----------------
* Zugbaureihe (wenn ObjectClass verfügbar ist)
* Zug-/Dienstbezeichnung aus DriverAid.PlayerInfo
* Standort bzw. TrackData-Marker
* Fahrzeit

Die Verfügbarkeit von Zug- und Standortdaten kann je nach Strecke, Fahrzeug und Spielsituation variieren. Ein TrackData-Marker ist nicht garantiert die nächste Haltestelle.

Hinweis zum Standort
--------------------
Für die Ermittlung eines lesbaren Ortsnamens verwendet das Originalprojekt OpenStreetMap Nominatim Reverse Geocoding. Dabei werden die Koordinaten aus DriverAid.PlayerInfo an den Nominatim-Dienst übertragen. Wenn du das nicht möchtest, muss diese Geocoding-Funktion im Quellcode deaktiviert werden.

Start aus dem Quellcode
----------------------
Im Projektordner PowerShell öffnen und ausführen:

  npm install
  npm start

Fehlerbehebung
--------------
* „CommAPI-Schlüssel nicht gefunden“: Prüfe, ob CommAPIKey.txt im WGDK-Dokumenteordner liegt.
* Keine Rich Presence: Discord Desktop öffnen, Application ID prüfen und sicherstellen, dass TSW7 läuft.
* Keine Zugdaten: Prüfen, ob http://127.0.0.1:31270/info erreichbar ist und ob der CommAPI-Schlüssel gültig ist.

Lizenz
------
Der ursprüngliche Projektcode steht unter der MIT-Lizenz. Diese Anpassung behält die ursprüngliche Lizenzdatei bei.
