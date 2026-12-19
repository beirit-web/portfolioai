import React from "react";
import type { Language, Translate } from "../../types.ts";
import { homeConfig, publicPageUrl } from "../../lib/homeConfig.ts";
import { getCookie } from "../../lib/cookies.ts";
import ContactIcon from "./ContactIcon.tsx";
import "./ContactForm.css";

type FieldName = "name" | "email" | "subject" | "message";
type ValidationField = FieldName | "privacy_consent";
type FormErrors = Partial<Record<ValidationField, string>>;
type FormStatus = "idle" | "loading" | "success" | "error";

interface ContactResponse {
  ok?: boolean;
  errors?: Record<string, Array<{ code?: string }>>;
}

const fieldNames: FieldName[] = ["name", "email", "subject", "message"];
const validationFields: ValidationField[] = [...fieldNames, "privacy_consent"];
const apiUrl = homeConfig.contactApiUrl || "/api/contact/";

export default function ContactForm({ selectedSubject = "", initialMessage = "", t }: {
  selectedSubject?: string;
  initialMessage?: string;
  language?: Language;
  t: Translate;
}) {
  const [values, setValues] = React.useState({ name: "", email: "", subject: selectedSubject, message: initialMessage });
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [status, setStatus] = React.useState<FormStatus>("idle");
  const [message, setMessage] = React.useState("");
  const [sentEmail, setSentEmail] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const sending = React.useRef(false);
  const errorFocus = React.useRef<ValidationField | null | undefined>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { setValues(previous => ({ ...previous, subject: selectedSubject })); }, [selectedSubject]);
  React.useEffect(() => { setValues(previous => ({ ...previous, message: initialMessage })); }, [initialMessage]);
  React.useEffect(() => {
    if (status === "error" && errorFocus.current) {
      (formRef.current?.elements.namedItem(errorFocus.current) as HTMLElement | null)?.focus();
      errorFocus.current = null;
    }
  }, [errors, status]);

  function updateField(name: ValidationField, value: string | boolean) {
    if (name === "privacy_consent") setConsent(value as boolean);
    else setValues(previous => ({ ...previous, [name]: value }));
    const remaining = { ...errors };
    delete remaining[name];
    setErrors(remaining);
    if (!Object.keys(remaining).length) {
      setStatus("idle");
      setMessage("");
      setSentEmail("");
    }
  }

  function showErrors(nextErrors: FormErrors, summary: string) {
    errorFocus.current = validationFields.find(name => nextErrors[name]);
    setErrors(nextErrors);
    setStatus("error");
    setMessage(summary);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const nextErrors: FormErrors = {};
    for (const name of fieldNames) {
      if (!values[name].trim()) nextErrors[name] = t(`forms.validation.${name}Required`);
    }
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = t("forms.validation.emailInvalid");
    }
    if (!consent) nextErrors.privacy_consent = t("forms.validation.privacyRequired");
    if (Object.keys(nextErrors).length) {
      showErrors(nextErrors, t("forms.validationSummary"));
      return;
    }
    const data = new FormData(event.currentTarget);
    sending.current = true;
    setErrors({});
    setStatus("loading");
    setMessage(t("forms.sendingText"));
    setSentEmail("");
    try {
      const response = await fetch(apiUrl, {
        method: "POST", body: data, credentials: "same-origin",
        headers: { "X-CSRFToken": getCookie("csrftoken"), "X-Requested-With": "XMLHttpRequest" },
      });
      const payload: ContactResponse | null = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
      if (!response.ok || !payload?.ok) {
        const serverErrors: FormErrors = Object.fromEntries(Object.entries(payload?.errors || {}).map(([name, list]) => {
          const code = list[0]?.code;
          const key = code === "required" ? `${name === "privacy_consent" ? "privacy" : name}Required`
            : code === "invalid" && name === "email" ? "emailInvalid"
            : code === "max_length" ? "tooLong" : "fieldInvalid";
          return [name, t(`forms.validation.${key}`)];
        }));
        showErrors(serverErrors, t(response.status === 429 ? "forms.rateLimited"
          : Object.keys(serverErrors).length ? "forms.validationSummary" : "forms.genericError"));
        return;
      }
      setSentEmail(String(data.get("email") || ""));
      setValues({ name: "", email: "", subject: selectedSubject, message: initialMessage });
      setConsent(false);
      setStatus("success");
      setMessage(t("forms.successText"));
    } catch {
      setStatus("error");
      setMessage(t("forms.networkError"));
    } finally {
      sending.current = false;
    }
  }

  return (
    <form ref={formRef} className="portfolio-contact-form" action={apiUrl} method="post" onSubmit={submit}
      noValidate aria-labelledby="contact-form-title" aria-describedby="contact-form-instructions"
      aria-busy={status === "loading"} data-status={status}>
      <input type="text" name="company" className="contact-form__honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <header className="portfolio-contact-form__heading">
        <span className="portfolio-contact-form__heading-icon"><ContactIcon name="message" /></span>
        <div>
          <h2 id="contact-form-title">{t("forms.title")}</h2>
          <p id="contact-form-instructions" className="portfolio-contact-form__instructions">{t("forms.requiredHint")}</p>
        </div>
      </header>
      <fieldset className="portfolio-contact-form__body" disabled={status === "loading"}>
        <div className="portfolio-contact-form__fields">
          {fieldNames.map(name => {
            // Both elements accept the properties below; the union type does not.
            const Control = (name === "message" ? "textarea" : "input") as "input";
            return (
              <div className={`portfolio-contact-form__field portfolio-contact-form__field--${name}`} key={name}>
                <label htmlFor={name}><ContactIcon name={name} />{t(`forms.fields.${name}`)}</label>
                <Control id={name} name={name} type={name === "message" ? undefined : name === "email" ? "email" : "text"}
                  {...{ rows: name === "message" ? 6 : undefined }}
                  autoComplete={name === "name" || name === "email" ? name : undefined}
                  maxLength={name === "name" ? 120 : name === "subject" ? 160 : name === "message" ? 4000 : undefined}
                  placeholder={t(`forms.placeholders.${name}`)} value={values[name]}
                  onChange={event => updateField(name, event.target.value)}
                  required aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} />
                {errors[name] ? <p id={`${name}-error`} className="portfolio-contact-form__error">{errors[name]}</p> : null}
              </div>
            );
          })}
        </div>
        <div className="portfolio-contact-form__privacy">
          <label className="portfolio-contact-form__consent" htmlFor="privacy_consent">
            <input id="privacy_consent" type="checkbox" name="privacy_consent" value="on" required
              checked={consent} onChange={event => updateField("privacy_consent", event.target.checked)}
              aria-invalid={Boolean(errors.privacy_consent)}
              aria-describedby={errors.privacy_consent ? "privacy_consent-error" : undefined} />
            <span>{t("forms.privacy.text")}</span>
          </label>
          <a href={publicPageUrl("/datenschutz/")}><ContactIcon name="shield" />{t("forms.privacy.link")}</a>
          {errors.privacy_consent ? <p id="privacy_consent-error" className="portfolio-contact-form__error">{errors.privacy_consent}</p> : null}
        </div>
      </fieldset>
      <div className="portfolio-contact-form__actions">
        <div id="contact-form-status" role={status === "error" ? "alert" : "status"}
          aria-live={status === "error" ? "assertive" : "polite"} aria-atomic="true"
          className={`contact-form-status contact-form-status--${status}`}>
          {status === "success" ? <strong>{t("forms.successTitle")}</strong> : null}
          {message ? <span>{message}</span> : null}
          {status === "success" && sentEmail ? <span>{t("forms.replyTo", { email: sentEmail })}</span> : null}
        </div>
        <button type="submit" disabled={status === "loading"}>{t(status === "loading" ? "forms.submitting" : "forms.submit")}<ContactIcon name="send" /></button>
      </div>
    </form>
  );
}
