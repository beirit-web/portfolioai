// Feste Schreibaufgaben und Satzbausteine der BotTutor-Seite.

export const writingTasks = [
  {
    id: "bakery-order",
    topicId: "baeckerei",
    title: "Bestellung schreiben",
    prompt: "Schreiben Sie eine kurze Bestellung in der Bäckerei. Nennen Sie mindestens zwei Produkte und sagen Sie bitte.",
    example: "Guten Morgen. Ich hätte gern zwei Brötchen und ein Croissant, bitte."
  },
  {
    id: "bakery-dialogue",
    topicId: "baeckerei",
    title: "Dialog schreiben",
    prompt: "Schreiben Sie einen Mini-Dialog zwischen Kunde und Verkäufer. Fragen Sie auch nach dem Preis.",
    example: "Kunde: Was kostet das Brot? Verkäufer: Das kostet drei Euro."
  },
  {
    id: "bakery-question",
    topicId: "baeckerei",
    title: "Nachfragen üben",
    prompt: "Schreiben Sie drei höfliche Fragen für die Bäckerei, zum Beispiel zu Preis, Zutaten oder Empfehlung.",
    example: "Haben Sie Vollkornbrot? Was kostet ein Stück Kuchen? Was empfehlen Sie?"
  },
  {
    id: "supermarkt-products",
    topicId: "supermarkt",
    title: "Produkte finden",
    prompt: "Schreiben Sie drei kurze Fragen im Supermarkt: Wo ist ein Produkt, was kostet es und wo ist die Kasse?",
    example: "Wo finde ich Milch? Was kostet das Brot? Wo ist die Kasse?"
  },
  {
    id: "supermarkt-kasse",
    topicId: "supermarkt",
    title: "An der Kasse",
    prompt: "Schreiben Sie einen kurzen Kassendialog: Kundenkarte, Tüte, Bezahlung und Kassenbon.",
    example: "Ich habe keine Kundenkarte. Eine Tüte bitte. Mit Karte, bitte. Brauche ich den Kassenbon?"
  },
  {
    id: "apotheke-medikament",
    topicId: "apotheke",
    title: "Medikament suchen",
    prompt: "Schreiben Sie eine kurze Frage in der Apotheke: Sie suchen etwas gegen Schmerzen oder Erkältung.",
    example: "Guten Tag. Ich suche etwas gegen Kopfschmerzen. Haben Sie etwas ohne Rezept?"
  },
  {
    id: "apotheke-dosierung",
    topicId: "apotheke",
    title: "Dosierung verstehen",
    prompt: "Schreiben Sie drei Fragen zur Einnahme: wie oft, vor oder nach dem Essen und Nebenwirkungen.",
    example: "Wie soll ich das Medikament einnehmen? Vor dem Essen oder nach dem Essen? Gibt es Nebenwirkungen?"
  },
  {
    id: "arzt-symptoms",
    topicId: "arzt",
    title: "Symptome formulieren",
    prompt: "Schreiben Sie 2-3 kurze Sätze für den Arzt: Was tut weh und seit wann?",
    example: "Ich habe Kopfschmerzen. Seit drei Tagen. Ich habe kein Fieber."
  },
  {
    id: "arzt-appointment",
    topicId: "arzt",
    title: "Terminwunsch schreiben",
    prompt: "Schreiben Sie eine kurze Nachricht an die Praxis: Sie brauchen einen Termin und fragen nach dieser Woche.",
    example: "Guten Tag. Ich brauche einen Termin. Haben Sie diese Woche einen Termin frei?"
  },
  {
    id: "arzt-followup",
    topicId: "arzt",
    title: "Beim Arzt nachfragen",
    prompt: "Schreiben Sie höfliche Nachfragen, wenn Sie den Arzt nicht verstanden haben.",
    example: "Können Sie das bitte wiederholen? Können Sie bitte langsamer sprechen? Was soll ich jetzt machen?"
  },
  {
    id: "jobcenter-appointment",
    topicId: "jobcenter",
    title: "Termin beim Jobcenter",
    prompt: "Schreiben Sie eine kurze Nachricht: Sie haben einen Termin, nennen Ihren Namen und fragen nach dem nächsten Schritt.",
    example: "Guten Tag. Mein Name ist Ivan Petrov. Ich habe heute einen Termin. Was soll ich danach machen?"
  },
  {
    id: "jobcenter-documents",
    topicId: "jobcenter",
    title: "Unterlagen klären",
    prompt: "Schreiben Sie eine kurze Frage: Sie möchten Unterlagen abgeben und fragen, ob noch etwas fehlt.",
    example: "Guten Tag. Ich möchte diese Unterlagen abgeben. Welche Unterlagen fehlen noch?"
  },
  {
    id: "jobcenter-followup",
    topicId: "jobcenter",
    title: "Höflich nachfragen",
    prompt: "Schreiben Sie 2-3 höfliche Sätze, wenn Sie eine Frage im Jobcenter oder bei der Agentur für Arbeit nicht verstanden haben.",
    example: "Können Sie das bitte wiederholen? Bitte sprechen Sie langsam. Was muss ich jetzt machen?"
  },
  {
    id: "behoerden-formular",
    topicId: "behoerden",
    title: "Formular abgeben",
    prompt: "Schreiben Sie eine kurze Nachricht im Bürgeramt: Sie haben einen Termin und möchten ein Formular abgeben.",
    example: "Guten Tag. Ich habe einen Termin im Bürgeramt. Ich möchte dieses Formular abgeben."
  },
  {
    id: "behoerden-bescheinigung",
    topicId: "behoerden",
    title: "Bescheinigung beantragen",
    prompt: "Schreiben Sie drei kurze Sätze: Sie brauchen eine Meldebescheinigung, fragen nach Unterlagen und Bezahlung.",
    example: "Ich brauche eine Meldebescheinigung. Fehlen noch Unterlagen? Kann ich mit Karte bezahlen?"
  },
  {
    id: "schule-krankmelden",
    topicId: "schule-kindergarten",
    title: "Kind krankmelden",
    prompt: "Schreiben Sie eine kurze Nachricht an Schule oder Kindergarten: Ihr Kind ist krank und kommt heute nicht.",
    example: "Guten Morgen. Mein Kind ist krank und kommt heute nicht. Vielen Dank."
  },
  {
    id: "schule-elterngespraech",
    topicId: "schule-kindergarten",
    title: "Elterngespräch anfragen",
    prompt: "Schreiben Sie eine kurze Nachricht: Sie möchten einen Termin für ein Elterngespräch und fragen nach einem passenden Tag.",
    example: "Guten Tag. Ich möchte einen Termin für ein Elterngespräch. Passt Mittwoch um 15 Uhr?"
  },
  {
    id: "verkehr-ticket",
    topicId: "oeffentlicher-verkehr",
    title: "Ticket kaufen",
    prompt: "Schreiben Sie einen kurzen Dialog: Sie brauchen ein Ticket, fragen nach dem Preis und bezahlen mit Karte.",
    example: "Guten Tag. Ich brauche ein Ticket nach Berlin. Was kostet das? Kann ich mit Karte bezahlen?"
  },
  {
    id: "verkehr-richtung",
    topicId: "oeffentlicher-verkehr",
    title: "Richtung und Umstieg",
    prompt: "Schreiben Sie drei Fragen zu Bus oder Bahn: Richtung, Haltestelle und Umstieg.",
    example: "Fährt dieser Bus zum Bahnhof? Wie heißt die Haltestelle? Muss ich umsteigen?"
  }
] as const;

export const buildingBlocks = [
  "Ich hätte gern ...",
  "Haben Sie ...?",
  "Was kostet ...?",
  "Wo finde ich ...?",
  "Eine Tüte bitte.",
  "Kann ich das umtauschen?",
  "Ich suche etwas gegen ...",
  "Wie soll ich das Medikament einnehmen?",
  "Gibt es Nebenwirkungen?",
  "Ich habe Schmerzen.",
  "Seit drei Tagen.",
  "Ich brauche einen Termin.",
  "Können Sie das bitte wiederholen?",
  "Ich habe heute einen Termin.",
  "Ich möchte diese Unterlagen abgeben.",
  "Welche Unterlagen fehlen?",
  "Ich habe einen Termin im Bürgeramt.",
  "Ich möchte dieses Formular abgeben.",
  "Ich brauche eine Meldebescheinigung.",
  "Bitte sprechen Sie langsam.",
  "Was muss ich jetzt machen?",
  "Mein Kind ist krank.",
  "Ich möchte mein Kind krankmelden.",
  "Ich hole mein Kind um ... Uhr ab.",
  "Ich brauche ein Ticket nach ...",
  "Fährt dieser Bus zum Bahnhof?",
  "Muss ich umsteigen?"
];
