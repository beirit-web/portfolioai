import uuid

from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone

from config.asset_redirects import canonical_portfolio_url
from service_calendar.zweifaktor_modell import ZweiFaktorModell


class AnonymousClient(models.Model):
  """
  Anonyme Besucher-ID für clientseitige Anzeigeentscheidungen.
  """

  client_id = models.UUIDField(unique=True, default=uuid.uuid4, editable=False)
  first_seen_at = models.DateTimeField(auto_now_add=True)
  last_seen_at = models.DateTimeField(auto_now=True)
  last_intro_video_played_at = models.DateTimeField(blank=True, null=True)

  class Meta:
    ordering = ["-last_seen_at", "-id"]
    verbose_name = "Anonymer Client"
    verbose_name_plural = "Anonyme Clients"

  def __str__(self):
    return str(self.client_id)


class Profile(models.Model):
  """
  Zusätzliche Profildaten für Benutzer:innen.
  """

  user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
  image_data = models.BinaryField(blank=True, null=True)
  image_mime = models.CharField(max_length=100, blank=True, default="")
  image_name = models.CharField(max_length=255, blank=True, default="")
  last_activity_at = models.DateTimeField(blank=True, null=True)
  session_generation = models.PositiveBigIntegerField(default=0)
  email_verification_pending = models.BooleanField(default=False)
  privacy_consent_at = models.DateTimeField("Datenschutz zugestimmt am", blank=True, null=True)
  privacy_consent_version = models.CharField("Datenschutzhinweis-Version", max_length=32, blank=True, default="")
  privacy_consent_source = models.CharField("Quelle der Zustimmung", max_length=32, blank=True, default="")
  callback_phone = models.CharField("Rückrufnummer", max_length=50, blank=True, default="")
  callback_time_windows = models.TextField("Bevorzugte Zeitfenster", blank=True, default="")
  notify_new_reply = models.BooleanField("E-Mail bei neuer Antwort", default=True)
  notify_new_message = models.BooleanField("E-Mail bei neuer Nachricht", default=True)
  notify_appointment_changes = models.BooleanField("E-Mail bei Terminänderung", default=True)

  def __str__(self):
    return f"Profil von {self.user.email or self.user.username}"

  class Meta:
    verbose_name = "Profil"
    verbose_name_plural = "Profile"

  @property
  def image_url(self) -> str:
    if not self.image_data or not self.image_mime:
      return ""
    import base64

    encoded = base64.b64encode(self.image_data).decode("ascii")
    return f"data:{self.image_mime};base64,{encoded}"


class EmailChangeRequest(models.Model):
  """One expiring, single-use address change per account; never a raw token."""

  user = models.OneToOneField(User, on_delete=models.CASCADE, primary_key=True)
  current_email = models.EmailField()
  new_email = models.EmailField()
  token_digest = models.CharField(max_length=64)
  auth_hash = models.CharField(max_length=64)
  expires_at = models.DateTimeField()


class InterpreterApplication(models.Model):
  """
  Bewerbung von Dolmetscher:innen mit Basisdaten.
  """

  STATUS_NEW = "new"
  STATUS_APPROVED = "approved"
  STATUS_REJECTED = "rejected"
  STATUS_CHOICES = (
    (STATUS_NEW, "Neu"),
    (STATUS_APPROVED, "Freigegeben"),
    (STATUS_REJECTED, "Abgelehnt"),
  )

  user = models.ForeignKey(
    "auth.User",
    on_delete=models.CASCADE,
    related_name="interpreter_applications",
    verbose_name="Benutzer",
  )
  display_name = models.CharField(
    "Name oder Firma",
    max_length=200,
    blank=True,
    help_text="Name oder Firmenname für die öffentliche Anzeige",
  )
  languages = models.CharField("Sprachen", max_length=200)
  region = models.CharField("Region / Ort", max_length=200, blank=True)
  specialization = models.CharField("Fachgebiet (optional)", max_length=200, blank=True, default="")
  experience = models.CharField("Erfahrung / Zertifikate", max_length=200, blank=True)
  availability = models.CharField("Verfügbarkeit", max_length=200, blank=True)
  motivation = models.TextField("Kurzbeschreibung")
  status = models.CharField(
    "Status",
    max_length=32,
    choices=STATUS_CHOICES,
    default=STATUS_NEW,
  )
  created_at = models.DateTimeField(auto_now_add=True)

  def __str__(self):
    return f"{self.user.email or self.user.username} ({self.languages})"

  class Meta:
    verbose_name = "Dolmetscher-Bewerbung"
    verbose_name_plural = "Dolmetscher-Bewerbungen"


class ServicePrice(models.Model):
  """
  Verwaltbare Preispositionen für die öffentliche Startseite.
  """

  title = models.CharField("Position", max_length=160)
  included = models.TextField("Was enthalten ist")
  price = models.CharField("Richtpreis", max_length=80)
  category = models.CharField("Kategorie", max_length=80, blank=True, default="")
  note = models.CharField("Hinweis", max_length=180, blank=True, default="")
  sort_order = models.PositiveIntegerField("Sortierung", default=100)
  is_active = models.BooleanField("Aktiv anzeigen", default=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["sort_order", "title"]
    verbose_name = "Preisposition"
    verbose_name_plural = "Preispositionen"

  def __str__(self):
    return f"{self.title} - {self.price}"


class Project(models.Model):
  """
  Portfolio-Metadaten für externe oder eigene Projekte.
  Quellcode anderer Projekte wird hier nicht gespeichert.
  """

  STATUS_LIVE = "live"
  STATUS_DEMO = "demo"
  STATUS_DEVELOPMENT = "development"
  STATUS_CONCEPT = "concept"
  STATUS_CHOICES = (
    (STATUS_LIVE, "Live"),
    (STATUS_DEMO, "Demo"),
    (STATUS_DEVELOPMENT, "In Entwicklung"),
    (STATUS_CONCEPT, "Konzept"),
  )

  title = models.CharField("Titel", max_length=200)
  slug = models.SlugField("Slug", unique=True)
  short_description = models.TextField("Kurzbeschreibung")
  description = models.TextField("Ausführliche Beschreibung", blank=True, default="")
  situation = models.TextField("Ausgangssituation", blank=True, default="")
  implementation = models.TextField("Umsetzung", blank=True, default="")
  result = models.TextField("Ergebnis", blank=True, default="")
  image = models.ImageField("Vorschaubild", upload_to="projects/", blank=True)
  image_url = models.CharField("Bestehende Bild-URL", max_length=500, blank=True, default="")
  image_alt = models.CharField("Bildbeschreibung", max_length=240, blank=True, default="")
  technologies = models.CharField("Technologien", max_length=500, blank=True, default="")
  features = models.TextField("Funktionen", blank=True, default="", help_text="Eine Funktion pro Zeile, mit Erklärung: Titel | kurzer Text.")
  category = models.CharField("Kategorie", max_length=100, blank=True, default="")
  status = models.CharField("Status", max_length=24, choices=STATUS_CHOICES, default=STATUS_DEMO)
  status_label = models.CharField("Status-Anzeige", max_length=120, blank=True, default="")
  live_url = models.URLField("Live-URL", blank=True, default="")
  github_url = models.URLField("GitHub-URL", blank=True, default="")
  featured = models.BooleanField("Auf Hauptseite hervorheben", default=False)
  published = models.BooleanField("Veröffentlicht", default=True)
  sort_order = models.PositiveIntegerField("Sortierreihenfolge", default=100)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["sort_order", "title"]
    verbose_name = "Portfolio-Projekt"
    verbose_name_plural = "Portfolio-Projekte"

  def __str__(self):
    return self.title

  @property
  def status_text(self) -> str:
    """The custom status label, otherwise the label of the chosen status."""
    return self.status_label or dict(self.STATUS_CHOICES).get(self.status, self.status)

  @property
  def preview_image_url(self) -> str:
    if self.image:
      return self.image.url
    return canonical_portfolio_url(self.image_url)

  @property
  def feature_list(self) -> list:
    """One feature per line; "Title | Explanation" adds a short explanation."""
    features = []
    for line in filter(None, map(str.strip, self.features.splitlines())):
      title, separator, text = (part.strip() for part in line.partition("|"))
      features.append({"title": title, "text": text} if separator and title and text else line)
    return features

  @property
  def technology_list(self) -> list[str]:
    return [item.strip() for item in self.technologies.split(",") if item.strip()]


class ChatMessage(models.Model):
  """
  Speichert eingegangene Kontaktanfragen aus dem alten Nachrichtensystem.
  """

  created_at = models.DateTimeField(auto_now_add=True)
  lang = models.CharField(max_length=4, default="de")
  user = models.ForeignKey(
    "auth.User",
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    verbose_name="Benutzer",
  )
  contact_email = models.EmailField("E-Mail", max_length=254, blank=True, default="")
  client_hash = models.CharField(max_length=128, db_index=True)
  text = models.TextField()
  handled = models.BooleanField(default=False)
  privacy_consent_at = models.DateTimeField("Datenschutz zugestimmt am", blank=True, null=True)
  privacy_consent_version = models.CharField("Datenschutzhinweis-Version", max_length=32, blank=True, default="")

  class Meta:
    ordering = ["-created_at"]
    verbose_name = "Kontaktanfrage"
    verbose_name_plural = "Kontaktanfragen"

  def __str__(self):
    return f"[{self.lang}] {self.text[:50]}"


class ContactReply(models.Model):
  """
  Eine aus dem Admin per E-Mail gesendete Antwort auf eine Kontaktanfrage.
  """

  message = models.ForeignKey(ChatMessage, on_delete=models.CASCADE, related_name="replies", verbose_name="Kontaktanfrage")
  subject = models.CharField("Betreff", max_length=150)
  body = models.TextField("Antwort")
  sent_at = models.DateTimeField("Gesendet am", auto_now_add=True)
  sent_by = models.ForeignKey(
    "auth.User",
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name="+",
    verbose_name="Gesendet von",
  )

  class Meta:
    ordering = ["sent_at", "pk"]
    verbose_name = "Antwort"
    verbose_name_plural = "Antworten"

  def __str__(self):
    return f"{timezone.localtime(self.sent_at):%d.%m.%Y %H:%M} · {self.subject}"


class ChatReply(models.Model):
  """
  Manuelle Antworten vom Admin an einen Client (per client_hash).
  Werden beim nächsten Nachrichtenabruf ausgeliefert und dann als zugestellt markiert.
  """

  created_at = models.DateTimeField(auto_now_add=True)
  client_hash = models.CharField(max_length=128, db_index=True)
  text = models.TextField()
  delivered = models.BooleanField(default=False)

  class Meta:
    ordering = ["-created_at"]
    verbose_name = "Kontaktantwort"
    verbose_name_plural = "Kontaktantworten"

  def __str__(self):
    return f"Reply to {self.client_hash[:10]}: {self.text[:50]}"


class AccountDocument(models.Model):
  """
  Gespeicherte Unterlagen eines Kontos für spätere Einsicht und Download.
  """

  user = models.ForeignKey("auth.User", on_delete=models.CASCADE, related_name="account_documents")
  title = models.CharField("Titel", max_length=200, blank=True, default="")
  note = models.TextField("Notiz", blank=True, default="")
  file_data = models.BinaryField()
  file_name = models.CharField("Dateiname", max_length=255)
  file_mime = models.CharField("Dateityp", max_length=100, blank=True, default="")
  file_size = models.PositiveIntegerField("Dateigröße", default=0)
  created_at = models.DateTimeField(auto_now_add=True)

  class Meta:
    ordering = ["-created_at", "-id"]
    verbose_name = "Kontodokument"
    verbose_name_plural = "Kontodokumente"

  def __str__(self):
    return self.title or self.file_name


class AccountNotice(models.Model):
  """
  Interne Nachricht oder Hinweis an ein registriertes Konto.
  """

  user = models.ForeignKey("auth.User", on_delete=models.CASCADE, related_name="account_notices")
  title = models.CharField("Titel", max_length=200)
  text = models.TextField("Text")
  created_at = models.DateTimeField(auto_now_add=True)

  class Meta:
    ordering = ["-created_at", "-id"]
    verbose_name = "Kontonachricht"
    verbose_name_plural = "Kontonachrichten"

  def __str__(self):
    return self.title


class CallbackRequest(models.Model):
  """
  Rückruf- oder Terminabstimmung mit bevorzugten Zeitfenstern.
  """

  STATUS_NEW = "new"
  STATUS_CONTACTED = "contacted"
  STATUS_SCHEDULED = "scheduled"
  STATUS_COMPLETED = "completed"
  STATUS_CANCELLED = "cancelled"
  STATUS_CHOICES = (
    (STATUS_NEW, "Neu"),
    (STATUS_CONTACTED, "Kontakt aufgenommen"),
    (STATUS_SCHEDULED, "Termin geplant"),
    (STATUS_COMPLETED, "Abgeschlossen"),
    (STATUS_CANCELLED, "Abgebrochen"),
  )

  user = models.ForeignKey("auth.User", on_delete=models.CASCADE, related_name="callback_requests")
  phone = models.CharField("Rückrufnummer", max_length=50)
  time_windows = models.TextField("Bevorzugte Zeitfenster")
  note = models.TextField("Hinweis", blank=True, default="")
  status = models.CharField("Status", max_length=32, choices=STATUS_CHOICES, default=STATUS_NEW)
  scheduled_for = models.DateTimeField("Geplant für", blank=True, null=True)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["-created_at", "-id"]
    verbose_name = "Rückrufwunsch"
    verbose_name_plural = "Rückrufwünsche"

  def __str__(self):
    return f"{self.user.email or self.user.username}: {self.phone}"


# Die Wohnungssuche ist entfernt. Ihre Tabellen bleiben, solange dort noch Daten von Konten liegen
# können: Nur mit den Modellen verschwinden diese Einträge beim Löschen eines Kontos mit.
class HousingSearchLocation(models.Model):
  """Suchorte der integrierten Wohnungssuche, getrennt nach Konto."""

  user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="housing_search_locations")
  name = models.CharField(max_length=120)
  radius_km = models.DecimalField(max_digits=6, decimal_places=2, default=15)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["name", "id"]
    constraints = [
      models.CheckConstraint(
        condition=models.Q(radius_km__gte=0, radius_km__lte=1000),
        name="housing_location_radius_range",
      ),
    ]

  def __str__(self):
    return self.name


class HousingSearchProfile(models.Model):
  """Persistierte Felder des aktiven React-Suchprofils, kein separates MVP."""

  user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="housing_search_profiles")
  name = models.CharField(max_length=120)
  locations = models.ManyToManyField(HousingSearchLocation, blank=True, related_name="search_profiles")
  min_rooms = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
  max_rooms = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
  max_warm_rent = models.DecimalField(max_digits=9, decimal_places=2, null=True, blank=True)
  balcony = models.BooleanField(default=False)
  fitted_kitchen = models.BooleanField(default=False)
  ground_floor_or_elevator = models.BooleanField(default=False)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["name", "id"]
    constraints = [
      models.CheckConstraint(
        condition=models.Q(min_rooms__isnull=True) | models.Q(min_rooms__gte=0, min_rooms__lte=100),
        name="housing_profile_min_rooms_range",
      ),
      models.CheckConstraint(
        condition=models.Q(max_rooms__isnull=True) | models.Q(max_rooms__gte=0, max_rooms__lte=100),
        name="housing_profile_max_rooms_range",
      ),
      models.CheckConstraint(
        condition=models.Q(min_rooms__isnull=True) | models.Q(max_rooms__isnull=True)
        | models.Q(min_rooms__lte=models.F("max_rooms")),
        name="housing_profile_rooms_order",
      ),
      models.CheckConstraint(
        condition=models.Q(max_warm_rent__isnull=True)
        | models.Q(max_warm_rent__gte=0, max_warm_rent__lte=1000000),
        name="housing_profile_rent_range",
      ),
    ]

  def __str__(self):
    return self.name


class HousingSavedListing(models.Model):
  """Merkliste: nur Titel, Original-Link und eigene Angaben, keine Inseratsdaten."""

  class Status(models.TextChoices):
    INTERESTING = "interesting", "Interessant"
    CONTACTED = "contacted", "Kontaktiert"
    VIEWING = "viewing", "Besichtigung"
    APPLICATION_SENT = "application_sent", "Bewerbung gesendet"
    REJECTED = "rejected", "Absage"
    RENTED = "rented", "Vermietet"
    NOT_MATCHING = "not_matching", "Nicht passend"

  user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="housing_saved_listings")
  title = models.CharField(max_length=250)
  url = models.URLField(max_length=1000)
  status = models.CharField(max_length=20, choices=Status.choices, default=Status.INTERESTING)
  note = models.TextField(max_length=2000, blank=True)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  class Meta:
    ordering = ["-created_at", "-id"]
    constraints = [models.UniqueConstraint(fields=["user", "url"], name="housing_saved_listing_unique")]

  def __str__(self):
    return self.title


class HousingTokenRevocation(models.Model):
  """Nur Token-Fingerabdrücke speichern; Abmelden gilt auch serverseitig."""

  token_hash = models.CharField(max_length=64, unique=True)
  user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="housing_token_revocations")
  expires_at = models.DateTimeField()


class HousingLakeOffer(models.Model):
  """Private Bodensee-Liste des Betreibers; andere Konten erhalten sie nie."""

  url = models.URLField(max_length=1000, unique=True)
  data = models.JSONField()
  first_seen = models.DateTimeField(db_index=True)
  last_seen = models.DateTimeField()

  class Meta:
    ordering = ["-first_seen", "id"]

  def __str__(self):
    return self.url


class HousingLakeRefresh(models.Model):
  """Ein Abruf der Bodensee-Liste; daraus folgt, wann der nächste fällig ist."""

  started_at = models.DateTimeField(db_index=True)
  finished_at = models.DateTimeField(null=True, blank=True)
  full = models.BooleanField(default=False)
  requests = models.PositiveSmallIntegerField(default=0)
  complete = models.BooleanField(default=False)


class HousingApiBudget(models.Model):
  """Somantic request counts only; no API keys or listing data."""

  month = models.DateField(unique=True)
  requests = models.PositiveIntegerField(default=0)
  next_request_at = models.DateTimeField()


class LoginAttemptBucket(models.Model):
  """Shared, short-lived authentication budget; identifiers are hashed."""

  key = models.CharField(max_length=64, primary_key=True)
  attempts = models.PositiveIntegerField(default=0)
  expires_at = models.DateTimeField(db_index=True)


class Appointment(models.Model):
  """
  Einzelne Terminblöcke, die im Kalender als belegt erscheinen.
  """

  interpreter = models.ForeignKey(
      "auth.User",
      on_delete=models.CASCADE,
      related_name="appointments",
      null=True,
      blank=True,
      verbose_name="Dolmetscher:in",
  )
  date = models.DateField("Datum")
  start_time = models.TimeField("Beginn", null=True, blank=True)
  end_time = models.TimeField("Ende", null=True, blank=True)
  location = models.CharField("Ort", max_length=200, blank=True)
  subject = models.CharField("Anliegen", max_length=255, blank=True)
  username = models.CharField("Benutzername", max_length=150, blank=True)
  note = models.TextField("Notiz", blank=True)
  created_at = models.DateTimeField(auto_now_add=True)
  updated_at = models.DateTimeField(auto_now=True)

  def __str__(self):
    time_span = ""
    if self.start_time and self.end_time:
      time_span = f" ({self.start_time}–{self.end_time})"
    elif self.start_time:
      time_span = f" ({self.start_time})"
    return f"{self.date}{time_span}: {self.subject or 'Belegt'}"

  class Meta:
    ordering = ["date", "start_time", "id"]
    verbose_name = "Termin"
    verbose_name_plural = "Termine"


class UnavailableDay(models.Model):
  """
  Markiert ganze Tage als nicht verfügbar (z. B. Urlaub, Fortbildung) je Dolmetscher:in.
  """

  interpreter = models.ForeignKey(
      "auth.User",
      on_delete=models.CASCADE,
      related_name="unavailable_days",
      null=True,
      blank=True,
      verbose_name="Dolmetscher:in",
  )
  date = models.DateField("Datum")
  note = models.CharField("Hinweis", max_length=255, blank=True)
  created_at = models.DateTimeField(auto_now_add=True)

  class Meta:
    ordering = ["date"]
    verbose_name = "Nicht verfügbarer Tag"
    verbose_name_plural = "Nicht verfügbare Tage"
    unique_together = ("interpreter", "date")

  def __str__(self):
    suffix = f" – {self.note}" if self.note else ""
    return f"{self.date}{suffix}"


class ZweiFaktor(ZweiFaktorModell):
  """Zweiter Schritt bei der Anmeldung im Portfolio-Admin (siehe pages/zweifaktor.py)."""
