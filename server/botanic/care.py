from urllib.parse import urlencode


# Curated care guidance, separate from iNaturalist taxonomy; checked 2026-10-02.
CARE = {
    "monstera deliciosa": {
        "interval": 10, "range": "7–10 Tage", "source": "The Sill",
        "url": "https://www.thesill.com/blogs/plants-101/how-to-care-for-monstera-monstera-deliciosa",
        "note": "Erst gießen, wenn die oberen Zentimeter der Erde trocken sind. Bei weniger Licht verlängert sich der Abstand.",
    },
    "epipremnum aureum": {
        "interval": 10, "range": "7–14 Tage", "source": "The Sill",
        "url": "https://www.thesill.com/products/pothos-jade",
        "note": "Zwischen den Wassergaben antrocknen lassen. Ein heller Standort kann den Wasserbedarf erhöhen.",
    },
    "dracaena trifasciata": {
        "interval": 14, "range": "Etwa 14 Tage im Sommer, im Winter seltener", "source": "Berry College",
        "url": "https://www.berry.edu/studententerprises/_assets/Seasons-Harvest-Plant-Care-Guide.pdf",
        "note": "Erde zwischen den Wassergaben austrocknen lassen. Im Winter beschreibt die Quelle ein bis zwei Wassergaben im Monat.",
    },
    "goeppertia orbifolia": {
        "interval": None, "range": "Nach Erdfeuchte, kein fester Tagesabstand", "source": "RHS",
        "url": "https://www.rhs.org.uk/plants/calathea/growing-guide",
        "note": "Gleichmäßig leicht feucht halten, nicht vernässen. Im Winter die Oberfläche antrocknen lassen, den Ballen aber nicht vollständig austrocknen.",
    },
    "pilea peperomioides": {
        "interval": None, "range": "Nach Erdfeuchte, kein fester Tagesabstand", "source": "RHS",
        "url": "https://www.rhs.org.uk/plants/pilea/how-to-grow-pilea",
        "note": "Gießen, sobald die oberen Zentimeter der Erde antrocknen. Überschüssiges Wasser entfernen; im Winter meist weniger gießen.",
    },
    "ficus lyrata": {
        "interval": None, "range": "Nach Erdfeuchte, kein fester Tagesabstand", "source": "RHS Plants / Crocus",
        "url": "https://rhs.crocdn.co.uk/plants/_/ficus-lyrata/classid.2000047125/",
        "note": "Die oberen Zentimeter der Erde vor dem nächsten Gießen antrocknen lassen. Staunässe vermeiden.",
    },
}
CARE["sansevieria trifasciata"] = CARE["dracaena trifasciata"]
CARE["calathea orbifolia"] = CARE["goeppertia orbifolia"]


# General rules of thumb for whole plant groups, shown only where no checked entry
# exists. Matched by the start of the botanical name or by a name in the lineage.
GROUP_CARE = [
    {"names": ("Zamioculcas",), "group": "Zamioculcas", "range": "Etwa alle 2–3 Wochen, im Winter seltener",
     "note": "Speichert Wasser in seinen Knollen. Erst gießen, wenn die Erde fast ganz trocken ist; Staunässe vermeiden."},
    {"names": ("Ocimum",), "group": "Basilikum", "range": "Häufig, im Sommer oft alle 1–2 Tage",
     "note": "Erde gleichmäßig feucht halten, aber nicht nass. Am besten morgens und von unten gießen."},
    {"names": ("Mentha",), "group": "Minze", "range": "Häufig, Erde stets leicht feucht",
     "note": "Minze verträgt keine Trockenheit. Bei warmem Wetter täglich prüfen, Staunässe trotzdem vermeiden."},
    {"names": ("Lavandula", "Thymus", "Rosmarinus", "Salvia rosmarinus", "Origanum"), "group": "Mediterrane Kräuter",
     "range": "Sparsam, erst bei trockener Erde",
     "note": "Verträgt Trockenheit besser als Nässe. Durchlässige Erde verwenden und Staunässe unbedingt vermeiden."},
    {"names": ("Cactaceae",), "group": "Kakteen", "range": "Selten, im Winter fast gar nicht",
     "note": "Erst gießen, wenn die Erde vollständig trocken ist, dann durchdringend. Im Winter nur wenig oder gar nicht gießen."},
    {"names": ("Crassulaceae", "Aizoaceae", "Aloe", "Haworthia", "Haworthiopsis", "Gasteria"), "group": "Sukkulenten",
     "range": "Sparsam, erst bei trockener Erde",
     "note": "Speichern Wasser in Blättern oder Stamm. Zwischen den Wassergaben vollständig abtrocknen lassen; im Winter seltener gießen."},
    {"names": ("Orchidaceae",), "group": "Orchideen", "range": "Etwa einmal pro Woche",
     "note": "Wurzeln kurz tauchen oder durchgießen und gut abtropfen lassen. Kein Wasser in den Blattachseln stehen lassen."},
    {"names": ("Marantaceae",), "group": "Pfeilwurzgewächse", "range": "Gleichmäßig leicht feucht",
     "note": "Mögen gleichmäßig feuchte Erde und weiches, zimmerwarmes Wasser. Den Wurzelballen nicht austrocknen lassen."},
    {"names": ("Araceae",), "group": "Aronstabgewächse", "range": "Wenn die oberen Zentimeter trocken sind",
     "note": "Viele Zimmerpflanzen dieser Familie, etwa Philodendron oder Anthurium, mögen leicht feuchte, aber nie nasse Erde."},
    {"names": ("Arecaceae",), "group": "Palmen", "range": "Wenn die Oberfläche angetrocknet ist",
     "note": "Erde leicht feucht halten und nie ganz austrocknen lassen; Staunässe vermeiden. Im Winter etwas weniger gießen."},
    {"names": ("Bromeliaceae",), "group": "Bromelien", "range": "Sparsam",
     "note": "Substrat nur leicht feucht halten. Bei Trichter-Bromelien etwas weiches Wasser in den Blatttrichter geben und regelmäßig erneuern."},
    {"names": ("Polypodiopsida",), "group": "Farne", "range": "Häufig, Erde stets leicht feucht",
     "note": "Farne mögen gleichmäßige Feuchte und höhere Luftfeuchtigkeit. Den Wurzelballen nicht austrocknen lassen."},
]


def group_care_for(species):
    """First matching rule of thumb; botanical names before family, order or class."""
    scientific = species.scientific_name
    lineage = set(getattr(species, "lineage", "").split())
    for rule in GROUP_CARE:
        if any(scientific == name or scientific.startswith(name + " ") or name in lineage for name in rule["names"]):
            return rule
    return None


def care_for(species):
    return CARE.get(species.scientific_name.casefold())


def care_search_url(species):
    return "https://www.google.com/search?" + urlencode({"q": f"{species.scientific_name} Gießen Pflege"})
