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
      <img src="/static/images/eugen-360.webp" alt="" width="72" height="88" decoding="async" />
      <div className="contact-details__owner">
        <h2 id="contact-details-title">{copy.title}</h2>
        <address className="contact-details__name">{copy.name}</address>
      </div>
      <ul className="contact-details__steps">
        {copy.steps.map((step, index) => <li key={step}><ContactIcon name={stepIcons[index]} /><span>{step}</span></li>)}
      </ul>
    </aside>
  );
}
