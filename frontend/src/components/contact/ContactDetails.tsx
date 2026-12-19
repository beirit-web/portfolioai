import type { Language } from "../../types.ts";
import ContactIcon from "./ContactIcon.tsx";


const stepIcons = ["message", "name", "email"];

const labels = {
  de: {
    title: "Ihre Ansprechperson", name: "Eugen",
    steps: ["Sie schreiben mir über das Formular.", "Ich lese jede Nachricht persönlich.", "Meine Antwort kommt per E-Mail."],
  },
  ru: {
    title: "Ваше контактное лицо", name: "Евгений",
    steps: ["Вы пишете мне через форму.", "Я лично читаю каждое сообщение.", "Мой ответ придёт по электронной почте."],
  },
  uk: {
    title: "Ваша контактна особа", name: "Євген",
    steps: ["Ви пишете мені через форму.", "Я особисто читаю кожне повідомлення.", "Моя відповідь надійде електронною поштою."],
  },
};

export default function ContactDetails({ language }: { language: Language }) {
  const copy = labels[language] || labels.de;
  return (
    <aside className="contact-details" aria-labelledby="contact-details-title">
      <h2 id="contact-details-title">{copy.title}</h2>
      <address>
        <div className="contact-details__owner">
          <img src="/static/images/eugen-360.webp" alt="" width="72" height="88" loading="lazy" decoding="async" />
          <div>
            <p className="contact-details__name">{copy.name}</p>
          </div>
        </div>
      </address>
      <ul className="contact-details__steps">
        {copy.steps.map((step, index) => <li key={step}><ContactIcon name={stepIcons[index]} /><span>{step}</span></li>)}
      </ul>
    </aside>
  );
}
