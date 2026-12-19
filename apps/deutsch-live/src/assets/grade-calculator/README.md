# Notenrechner-Ergebnismedien

Bilder und Töne für das Ergebnis im Notenrechner von DeutschLive. Sie stammen
aus dem früheren eigenständigen Notenrechner von Beirit Web, dessen README die
MIT-Lizenz nennt. `GradeCalculator.tsx` importiert `success.webp`, `lost.webp`,
`gewonnen.mp3` und `lost-signal.mp3` direkt aus diesem Ordner.

Auf dem Buchschild in `lost.webp` steht „Klassenbuch“. Vite erzeugt für die
importierten Medien eigene Asset-URLs. Bilder und Audio werden erst für das
berechnete Ergebnis geladen.
