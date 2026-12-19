import { Info, User } from "lucide-react";
import type { ListingStatus } from "./types.ts";

export interface ApiStatusBannerProps {
  status: ListingStatus;
  signedIn?: boolean;
  onRetry: () => void;
  onLogin: () => void;
}

export default function ApiStatusBanner({ status, signedIn, onRetry, onLogin }: ApiStatusBannerProps) {
  if (status === "live") return <div className="status-pill live" role="status">API verbunden</div>;
  if (status === "loading") return <div className="status-pill" role="status">API-Verbindung wird geprüft...</div>;
  if (status === "auth-required") return <section className="status-banner auth-required" role="status"><div><strong>Login erforderlich</strong><p>Ihre Anmeldung ist abgelaufen oder fehlt. Bitte melden Sie sich erneut an, um gespeicherte Daten zu sehen.</p></div><button className="secondary" type="button" onClick={onLogin}><User size={17} />Zum Login</button></section>;
  if (status === "error") return <section className="status-banner auth-required" role="alert"><div><strong>Daten konnten nicht geladen werden</strong><p>Die API ist nicht erreichbar. Bitte versuchen Sie es erneut.</p></div><button className="secondary" type="button" onClick={onRetry}>Verbindung erneut prüfen</button></section>;
  return <p className="demo-note" role="status"><Info size={18} aria-hidden="true" /><span><strong>Demo:</strong> Alle Wohnungen sind erfunden. {signedIn ? "Deine Suchprofile und deine Merkliste sind in deinem Konto gespeichert." : "Mit einem Konto speicherst du eigene Suchprofile."}</span></p>;
}
