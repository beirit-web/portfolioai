# Verhalten der Lern-API

Jeder JSON-Endpunkt mit Schreibzugriff prüft Aufbau, Feldtypen, erlaubte Werte
und Längen, bevor er Eingaben verwendet. Ungültige Eingaben ergeben HTTP 400.
Quiz-Abgaben behalten ihr eigenes, signiertes Verfahren zur Bewertung auf dem
Server.

`saveProgress: false` verhindert das Speichern von Quizversuchen,
Szenenfortschritt, Vokabeln sowie Schreib- und Bot-Verlauf. Die Rückmeldung zu
Schreibübungen bleibt im Arbeitsspeicher verfügbar: Die Antwort enthält
`saved: false` und als Übungs-ID `null`. Ein bestehender Verlauf bleibt erhalten,
bis der Nutzer ihn ausdrücklich löscht.

Fortschrittsanfragen bezeichnen eine veröffentlichte Szene über `topicId` und
`sceneId` (den Slug der Szene aus den Themendetails). Ein statisches Thema ohne
Szenen in der Datenbank verwendet `fallback:<topicId>`. Ältere Anfragen ohne
`sceneId` beziehen sich auf die erste veröffentlichte Szene. Die Migration ordnet
historischen Themenfortschritt nur dieser ersten passenden Szene zu und erhält
dabei Status und Zeitstempel, ohne das ganze Thema abzuschließen. Der Lernplan
überspringt einzelne abgeschlossene Szenen. Ein Zurückrollen auf Eindeutigkeit
nur je Thema kann mehrere abgeschlossene Szenen nicht ohne eine Datenentscheidung
abbilden.

Der Export enthält DeutschLive-Kontoeinstellungen, Quizergebnisse,
Szenenfortschritt, Vokabeln, Schreibverlauf, Bot-Austausch, Chatverlauf, eigenes
Feedback und zugeordnete Erfolge. Lokale Aufnahmen im Browser werden aus der
Aufnahmebibliothek exportiert und liegen nie bei dieser API. Das Löschen des
Fortschritts entfernt Lernverläufe und Erfolge; Feedback und Kontoeinstellungen
bleiben erhalten.

Die Kontooberfläche nutzt das gemeinsame Django-Formular zur
Passwort-Wiederherstellung, das über das konfigurierte Mail-Backend für Konten
einen Einmal-Link verschickt. Die standardmäßige Ausgabe auf der Konsole und das
ausdrückliche Einschalten von SMTP beschreiben die
[Kontoformulare](../pages/README.md#kontoformulare).

Neue Konten bleiben inaktiv, bis der gemeinsame Bestätigungslink per E-Mail
genutzt wird, auch bei eingeschaltetem Django-`DEBUG`. Die Registrierung
verschickt diesen Link über das konfigurierte Mail-Backend für Konten, gibt kein
Bestätigungstoken zurück und rollt das Konto zurück, wenn der Versand scheitert.
Bestehende aktive Konten behalten ihren Zugang.

Die alten JSON-Endpunkte zur Wiederherstellung von Passwort und E-Mail bleiben
reine lokale Vorführungen. Tokens gibt es nur bei direkten Loopback-Anfragen mit
eingeschaltetem Django-`DEBUG`. Andere Anfragen erhalten HTTP 501 mit
`code: demo_recovery_disabled`. Es wird keine Wiederherstellungs-Mail
verschickt. Tokens zum Zurücksetzen des Passworts nutzen Djangos passwortgebundenen
Einmal-Token-Generator und laufen nach einer Stunde ab. Der KI-Dienst liefert
derzeit regelbasierte Rückmeldungen und meldet immer `source: fallback`, auch
wenn eine Beispiel-API-Konfiguration vorhanden ist.
