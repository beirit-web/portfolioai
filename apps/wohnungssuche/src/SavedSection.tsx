import { useState } from "react";
import { Bookmark, BookmarkCheck, ExternalLink, List, Map as MapIcon, Trash2 } from "lucide-react";
import { savedStatuses, statusLabels } from "./demoData.ts";
import { isMapLink, safeUrl } from "./listingUtils.ts";
import type { SavedListing } from "./types.ts";
import type { SavedListings } from "./useSavedListings.ts";

interface SaveButtonProps {
  title: string;
  url: string;
  saved: SavedListings;
  onOpen: () => void;
}

/** Saving never removes: an entry may already carry a note. */
export function SaveButton({ title, url, saved, onOpen }: SaveButtonProps) {
  const [busy, setBusy] = useState(false);
  if (saved.entries.some(entry => entry.url === url)) return <button className="secondary saved" type="button" onClick={onOpen}><BookmarkCheck size={17} aria-hidden="true" />In der Merkliste</button>;
  return <button className="secondary" type="button" disabled={busy || saved.loading} onClick={async () => { setBusy(true); await saved.add(title, url); setBusy(false); }}>
    <Bookmark size={17} aria-hidden="true" />Merken</button>;
}

function SavedCard({ entry, saved }: { entry: SavedListing; saved: SavedListings }) {
  const [note, setNote] = useState(entry.note);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  const url = safeUrl(entry.url);
  const onMap = isMapLink(url);
  async function change(values: Partial<Pick<SavedListing, "status" | "note">>, success: string) {
    setMessage("");
    if (await saved.change(entry.id, values)) setMessage(success);
  }
  return <article className="saved-card">
    <div className="saved-heading"><h2>{entry.title}</h2><label>Status<select value={entry.status} onChange={event => void change({ status: event.target.value }, "Status gespeichert.")}>
      {savedStatuses.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
    </select></label></div>
    {url && <a className="listing-link" href={url} target="_blank" rel="noopener noreferrer">{onMap ? <MapIcon size={17} aria-hidden="true" /> : <ExternalLink size={17} aria-hidden="true" />}
      {onMap ? "Auf Karte ansehen" : `Angebot auf ${new URL(url).hostname.replace(/^www\./, "")} öffnen`}<span className="visually-hidden"> (neuer Tab)</span></a>}
    <form onSubmit={event => { event.preventDefault(); void change({ note: note.trim() }, "Notiz gespeichert."); }}>
      <label>Notiz<textarea rows={2} maxLength={2000} placeholder="Zum Beispiel: Besichtigung am Dienstag um 17 Uhr" value={note} onChange={event => { setNote(event.target.value); setMessage(""); }} /></label>
      <div className="form-actions">
        <button className="secondary" type="submit" disabled={note.trim() === entry.note}>Notiz speichern</button>
        {confirming ? <><button className="primary" type="button" onClick={() => void saved.remove(entry.id)}>Wirklich entfernen</button><button className="secondary" type="button" onClick={() => setConfirming(false)}>Behalten</button></>
          : <button className="secondary" type="button" onClick={() => setConfirming(true)}><Trash2 size={17} aria-hidden="true" />Entfernen</button>}
      </div>
    </form>
    <p className="saved-message" role="status">{message}</p>
  </article>;
}

export default function SavedSection({ token, saved, onBrowse }: { token: string; saved: SavedListings; onBrowse: () => void }) {
  return <section className="content-grid"><div className="listings profile-list">
    <div className="section-heading"><h1>Merkliste</h1></div>
    <p className="source-note">{token ? "Gespeichert werden Titel, Link, Status und deine Notiz. Ob ein Angebot noch verfügbar ist, siehst du auf der Originalseite."
      : "In der Demo bleibt deine Merkliste nur in diesem Browser. Mit einem Konto hast du sie auf allen Geräten."}</p>
    {saved.error && <p className="error" role="alert">{saved.error}</p>}
    {saved.loading ? <p role="status">Merkliste wird geladen…</p> : !saved.error && saved.entries.length === 0 && <section className="empty-offers"><h2>Noch nichts gemerkt</h2>
      <p>Tippe bei einer Wohnung auf „Merken“. Hier hältst du dann fest, wen du angeschrieben hast und wann die Besichtigung ist.</p>
      <button className="secondary" type="button" onClick={onBrowse}><List size={17} aria-hidden="true" />Zu den Angeboten</button></section>}
    {saved.entries.map(entry => <SavedCard key={entry.id} entry={entry} saved={saved} />)}
  </div></section>;
}
