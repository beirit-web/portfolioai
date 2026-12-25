import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Filter, Home, LayoutDashboard, MapPin } from "lucide-react";
import { apiRequest, EMAIL_VERIFICATION_RESEND_URL, localAccountUrl, PASSWORD_RESET_URL, type ApiError } from "./api.ts";
import { navigateTo } from "./routes.ts";
import type { AccountConfig, AccountResponse } from "./types.ts";

interface LoginPageProps {
  mode: "login" | "register";
  onDemo: () => Promise<void>;
  onLogin: (token: string, username: string) => void;
}

export default function LoginPage({ mode, onDemo, onLogin }: LoginPageProps) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [accountConfig, setAccountConfig] = useState<AccountConfig | null>(null);
  const active = useRef(false);
  const pending = useRef(false);
  const confirmationInput = useRef<HTMLInputElement>(null);
  const registering = mode === "register";
  const localAccounts = accountConfig?.localActivationAvailable === true;
  const passwordResetUrl = localAccountUrl(accountConfig?.passwordResetUrl) || `${PASSWORD_RESET_URL}${PASSWORD_RESET_URL.includes("?") ? "&" : "?"}next=%2Fwohnungssuche%2Flogin`;
  const verificationUrl = localAccountUrl(accountConfig?.verificationResendUrl) || `${EMAIL_VERIFICATION_RESEND_URL}?next=%2Fwohnungssuche%2Fdashboard`;
  const activationUrl = localAccountUrl(accountConfig?.activationUrl);
  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    apiRequest<AccountConfig>("auth/config/", { signal: controller.signal })
      .then(data => { if (active.current) setAccountConfig(data); })
      .catch(() => {}); // A missing hint must not block signing in.
    return () => { active.current = false; controller.abort(); };
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (registering && password !== confirmation) {
      setError("Die Passwörter stimmen nicht überein.");
      confirmationInput.current?.focus();
      return;
    }
    pending.current = true;
    setError(""); setSuccess(""); setBusy(true);
    try {
      const data = await apiRequest<AccountResponse>(`${registering ? "register" : "token-auth"}/`, {
        method: "POST", body: registering
          ? { username: username.trim(), email: email.trim(), password, password_confirm: confirmation }
          : { username: username.trim(), password },
      });
      if (!active.current) return;
      if (registering) {
        if (data.emailDelivery === "local" && localAccountUrl(data.activationUrl)) {
          location.assign(localAccountUrl(data.activationUrl));
          return;
        }
        const confirmationMessage = data.detail || "Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link in der E-Mail. Danach können Sie sich anmelden.";
        setSuccess(data.emailDelivery === "console"
          ? `${confirmationMessage} In dieser lokalen Demo finden Sie den Bestätigungslink in der Serverkonsole; eine E-Mail wird nicht zugestellt.`
          : confirmationMessage);
        setPassword(""); setConfirmation("");
      } else {
        if (!data?.token) throw new Error("Die Anmeldung hat keinen gültigen Zugang zurückgegeben.");
        onLogin(data.token, data.username || username);
      }
    } catch (caught) {
      const failure = caught as ApiError;
      if (active.current && failure.emailDelivery === "local" && failure.activationUrl) {
        location.assign(failure.activationUrl);
        return;
      }
      if (active.current) setError(failure.message);
    }
    finally { if (active.current) { pending.current = false; setBusy(false); } }
  }
  async function showDemo() {
    if (pending.current) return;
    pending.current = true;
    setError(""); setBusy(true);
    try { await onDemo(); }
    catch (failure) { if (active.current) setError((failure as ApiError).message); }
    finally { if (active.current) { pending.current = false; setBusy(false); } }
  }
  return <main className="login-page"><div className="login-layout">
    <aside className="login-intro" aria-label="Wohnungssuche Bodensee">
      <div className="brand login-brand"><span className="login-brand-icon"><Home size={26} aria-hidden="true" /></span><div><strong>Wohnungssuche Bodensee</strong><span>Dein persönlicher Suchbereich</span></div></div>
      <div className="login-intro-copy"><h2>Organisiere deine Wohnungssuche.</h2><p>Speichere deine Suchprofile und Wunschorte an einem Ort.</p></div>
      <ul className="login-benefits">
        <li><Filter size={20} aria-hidden="true" /><div><strong>Suchprofile speichern</strong><span>Budget, Zimmer und Ausstattung festhalten.</span></div></li>
        <li><MapPin size={20} aria-hidden="true" /><div><strong>Wunschorte verwalten</strong><span>Orte und Suchradien für deine Profile pflegen.</span></div></li>
      </ul>
      <p className="login-intro-note">Die Demo kannst du auch ohne Konto ausprobieren.</p>
    </aside>
    <section className="login-panel login-account-panel" aria-labelledby="housing-login-title">
    <a className="login-back-link housing-home-link" href="/projekte"><ArrowLeft size={16} aria-hidden="true" />Alle Projekte</a>
    <header className="login-heading"><h1 id="housing-login-title">{registering ? "Registrieren" : "Login"}</h1><p>{registering ? (localAccounts ? "Erstelle dein Konto und aktiviere es anschließend mit einem lokalen Code." : "Erstelle dein Konto. Danach zeigen wir dir, wie du es bestätigst und deine Suchprofile speicherst.") : "Melde dich an und verwalte deine Suchprofile und Wunschorte."}</p></header>
    {localAccounts && <section className="login-local-note" aria-label="Hinweis zur lokalen Demo"><strong>Lokale Demo – ohne E-Mail-Versand</strong><p>Diese Seite läuft lokal. Du erhältst deshalb keine E-Mail an dein Postfach.</p><p>{registering ? "Nach der Registrierung findest du deinen Aktivierungscode im lokalen Beispielpostfach /examplemail. Gib ihn auf der folgenden Anmeldeseite im selben Browser ein. Der Code ist eine Minute gültig." : "Neue Konten bestätigst du mit dem Code aus /examplemail. Bei „Passwort vergessen?“ bekommst du stattdessen einen lokalen Wiederherstellungs-Token. Beide Abläufe bleiben in diesem Browser."}</p>
      {activationUrl && <a className="login-help-link" href={activationUrl}>Offene Registrierung bestätigen</a>}
    </section>}
    {accountConfig?.emailDelivery === "console" && <p className="login-local-note">Lokale Demo: Es wird keine E-Mail an ein Postfach zugestellt. Bestätigungs- und Wiederherstellungslinks werden in der Serverkonsole ausgegeben.</p>}
    <form aria-label={registering ? "Registrierung" : "Anmeldung"} aria-busy={busy} className="login-form standalone" onSubmit={submit}>
      <label>Nutzername<input name="username" value={username} onChange={event => setUsername(event.target.value)} required maxLength={150} disabled={busy} autoCapitalize="none" spellCheck={false} autoComplete="username" /></label>
      {registering && <label>E-Mail-Adresse<input name="email" type="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} disabled={busy} autoCapitalize="none" autoComplete="email" /></label>}
      <div className="login-password-field"><div className="login-password-heading"><label htmlFor="housing-password">Passwort</label><a className="login-help-link" href={passwordResetUrl}>Passwort vergessen?</a></div><input id="housing-password" name="password" type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={registering ? 8 : undefined} maxLength={1024} disabled={busy} autoComplete={registering ? "new-password" : "current-password"} /></div>
      {registering && <label>Passwort wiederholen<input name="password_confirm" type="password" ref={confirmationInput} value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={8} maxLength={1024} disabled={busy} autoComplete="new-password" /></label>}
      {error && <p className="error" role="alert">{error}</p>}{success && <p className="success" role="status">{success}</p>}
      <button type="submit" className="primary login-submit" disabled={busy}>{busy ? registering ? "Konto wird erstellt..." : "Anmeldung läuft..." : registering ? "Konto erstellen" : "Einloggen"}</button>
    </form>
    <div className="login-account-actions">
      <button className="text-button login-switch" type="button" disabled={busy} onClick={() => navigateTo(registering ? "/login" : "/register")}>{registering ? "Ich habe bereits ein Konto" : <>Noch kein Konto? <strong>Jetzt registrieren</strong></>}</button>
      <a className="login-help-link" href={verificationUrl}>{localAccounts ? "Neuen Aktivierungscode anfordern" : "Bestätigungs-E-Mail erneut senden"}</a>
    </div>
    <div className="login-demo"><p>Erst einmal ausprobieren?</p><button className="secondary" type="button" disabled={busy} onClick={showDemo}><LayoutDashboard size={17} aria-hidden="true" />Dashboard im Demo-Modus ansehen</button></div>
  </section></div></main>;
}
