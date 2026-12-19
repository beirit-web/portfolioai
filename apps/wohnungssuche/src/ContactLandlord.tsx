import { useId, useRef, useState, type ReactNode } from "react";
import { Copy, ExternalLink, MessageSquareText } from "lucide-react";
import { contactMessage, type ContactListing } from "./contactMessage.ts";

interface ContactLandlordProps {
  listing: ContactListing;
  /** The original advert; fictional examples have none. */
  url?: string;
  /** Further actions in the same row. */
  children?: ReactNode;
}

export default function ContactLandlord({ listing, url, children }: ContactLandlordProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [people, setPeople] = useState("");
  const [edited, setEdited] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const text = useRef<HTMLTextAreaElement>(null);
  const message = edited ?? contactMessage(listing, name, people);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setStatus(url ? "Kopiert. Füge die Nachricht jetzt im Kontaktformular des Angebots ein." : "Nachricht kopiert.");
    } catch {
      text.current?.select();
      setStatus("Automatisches Kopieren ist hier nicht möglich. Der Text ist markiert, bitte kopiere ihn selbst.");
    }
  }

  return <div className="contact-landlord">
    <div className="card-actions"><button className="secondary" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
      <MessageSquareText size={17} aria-hidden="true" />{open ? "Nachricht schließen" : "Vermieter anschreiben"}</button>{children}</div>
    {open && <div className="contact-form" id={id} role="group" aria-label={`Nachricht zu ${listing.title}`}>
      <p>{url ? "Den Vermieter erreichst du über das Originalangebot. Hier ist eine fertige Nachricht dafür. Manche Portale verlangen eine Anmeldung."
        : "Diese Wohnung ist erfunden, es gibt keinen Vermieter. So würde deine Nachricht aussehen:"}</p>
      <div className="contact-fields">
        <label>Dein Name<input value={name} maxLength={120} autoComplete="name" onChange={event => { setName(event.target.value); setEdited(null); }} /></label>
        <label>Personen<input type="number" min="1" max="20" inputMode="numeric" value={people} onChange={event => { setPeople(event.target.value); setEdited(null); }} /></label>
      </div>
      <label>Nachricht<textarea ref={text} rows={11} maxLength={3000} value={message} onChange={event => setEdited(event.target.value)} /></label>
      <div className="form-actions">
        {url && <a className="primary" href={url} target="_blank" rel="noopener noreferrer" onClick={() => void copy()}><ExternalLink size={17} aria-hidden="true" />Kopieren und Angebot öffnen</a>}
        <button className="secondary" type="button" onClick={() => void copy()}><Copy size={17} aria-hidden="true" />{url ? "Nur kopieren" : "Nachricht kopieren"}</button>
      </div>
      <p role="status">{status}</p>
      <p className="small-note">Deine Angaben bleiben in diesem Fenster. Sie werden weder gespeichert noch versendet.</p>
    </div>}
  </div>;
}
