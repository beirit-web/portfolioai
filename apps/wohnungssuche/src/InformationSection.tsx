import { Info } from "lucide-react";

export default function InformationSection() {
  return <section className="content-grid"><div className="listings profile-list">
    <div className="section-heading"><h1>Über diese Anwendung</h1></div>
    <section className="info-box"><Info size={20} /><div><strong>Privates Suchwerkzeug</strong><p>Diese Anwendung unterstützt die private Organisation einer Wohnungssuche.</p></div></section>
    <article className="listing-card profile-card"><div>
      <p>Sie nutzt ausschließlich manuelle Einträge, eigene Suchauftrags-E-Mails, RSS-Feeds, offizielle APIs und ausdrücklich erlaubte öffentliche Quellen.</p>
      <p>Die Anwendung prüft nicht automatisch, ob ein Angebot noch verfügbar ist. Preis-, Flächen- und Kontaktdaten können unvollständig oder veraltet sein.</p>
      <p>Vor einer Kontaktaufnahme müssen alle Angaben auf der Originalseite geprüft werden.</p>
      <p>Die Anwendung versendet keine automatischen Wohnungsbewerbungen.</p>
    </div></article>
  </div></section>;
}
