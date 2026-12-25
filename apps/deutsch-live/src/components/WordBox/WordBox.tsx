import "./WordBox.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Library, Star, Volume2 } from "lucide-react";
import { EmptyState, Panel } from "../UiPrimitives/UiPrimitives";
import { getLocale, ui, type Locale } from "../../i18n";
import type { CurrentUser } from "../../api";
import content from "../../content/words.json";

type Word = (typeof content.themes)[number]["words"][number] & { theme: string };
type Mode = "list" | "practice";
type Exercise = "meaning" | "article";
type Progress = { known: string[]; saved: string[] };
type Question = { word: Word; options: string[]; answer: string; chosen: string | null };

const ARTICLES = ["der", "die", "das"];
const WORDS: Word[] = content.themes.flatMap((theme) => theme.words.map((word) => ({ ...word, theme: theme.id })));
const IDS = new Set(WORDS.map((word) => word.id));

function storageKey(user?: CurrentUser | null) {
  return `deutschlive:words:v1:${user ? `user-${user.id}` : "guest"}`;
}

/** Der Fortschritt bleibt in diesem Browser, getrennt für Gäste und jedes Konto. */
function readProgress(key: string): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const list = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && IDS.has(id)) : [];
    return { known: list(saved?.known), saved: list(saved?.saved) };
  } catch {
    return { known: [], saved: [] };
  }
}

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("de").replace(/ё/g, "е").replace(/[’‘ʼ`]/g, "'");
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function countLabel(count: number, locale: Locale) {
  const form = new Intl.PluralRules(locale).select(count) as "one" | "few" | "many" | "other";
  const forms = ui.words.count as Record<string, string>;
  return (forms[form] ?? forms.other).replace("{count}", String(count));
}

/** Eine deutsche Stimme, die auf dem Gerät läuft, damit kein Wort den Browser verlässt. */
function useGermanVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    const speech = globalThis.speechSynthesis;
    if (!speech) return;
    const pick = () => setVoice(speech.getVoices().find((item) => item.localService && item.lang.toLowerCase().startsWith("de")) ?? null);
    pick();
    speech.addEventListener?.("voiceschanged", pick);
    return () => {
      speech.removeEventListener?.("voiceschanged", pick);
      speech.cancel();
    };
  }, []);
  return voice;
}

export default function WordBox({ user }: { user?: CurrentUser | null }) {
  const locale = getLocale();
  const key = storageKey(user);
  const [progress, setProgress] = useState<Progress>(() => readProgress(key));
  const [theme, setTheme] = useState("all");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("list");
  const [exercise, setExercise] = useState<Exercise>("meaning");
  const [question, setQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const voice = useGermanVoice();
  const nextRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setProgress(readProgress(key)), [key]);

  function update(change: (current: Progress) => Progress) {
    setProgress((current) => {
      const next = change(current);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ohne Speicher hält der Fortschritt, bis die Seite geschlossen wird.
      }
      return next;
    });
  }

  const toggle = (list: keyof Progress, id: string) => update((current) => ({
    ...current,
    [list]: current[list].includes(id) ? current[list].filter((item) => item !== id) : [...current[list], id],
  }));

  const inTheme = useMemo(() => WORDS.filter((word) =>
    theme === "all" || (theme === "saved" ? progress.saved.includes(word.id) : word.theme === theme)), [theme, progress.saved]);
  const visible = useMemo(() => {
    const search = normalize(query.trim());
    return inTheme.filter((word) => !search
      || normalize([word.article, word.word, ...Object.values(word.meanings)].join(" ")).includes(search));
  }, [inTheme, query]);

  const meaning = (word: Word) => word.meanings[locale];

  function newQuestion(pool = inTheme, kind = exercise) {
    if (!pool.length) {
      setQuestion(null);
      return;
    }
    const word = pool[Math.floor(Math.random() * pool.length)];
    if (kind === "article") {
      setQuestion({ word, options: ARTICLES, answer: word.article, chosen: null });
      return;
    }
    const others = shuffle(WORDS.filter((item) => meaning(item) !== meaning(word))).slice(0, 3).map(meaning);
    setQuestion({ word, options: shuffle([meaning(word), ...others]), answer: meaning(word), chosen: null });
  }

  useEffect(() => {
    if (mode === "practice") newQuestion(inTheme, exercise);
    // Ein neues Thema, eine neue Liste oder Übung beginnt mit einem neuen Wort.
  }, [mode, theme, exercise, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  function answer(option: string) {
    if (!question || question.chosen) return;
    setQuestion({ ...question, chosen: option });
    setScore((current) => ({ correct: current.correct + (option === question.answer ? 1 : 0), total: current.total + 1 }));
    requestAnimationFrame(() => nextRef.current?.focus());
  }

  function speak(word: Word) {
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(`${word.article} ${word.word}`);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }

  const themes = [
    { id: "all", label: ui.words.all },
    ...content.themes.map((item) => ({ id: item.id, label: item.names[locale] })),
    { id: "saved", label: `${ui.words.saved} (${progress.saved.length})` },
  ];

  return (
    <section className="section-shell word-box" aria-labelledby="word-box-title">
      <div className="section-header">
        <div>
          <p className="section-kicker">{ui.words.eyebrow}</p>
          <h2 className="view-title word-box__title mt-4 flex items-center gap-3" id="word-box-title">
            <Library aria-hidden="true" className="h-8 w-8 text-indigo-200" />
            <span>{ui.words.title}</span>
          </h2>
          <p className="section-copy">{ui.words.description}</p>
        </div>
        <Panel className="word-box__summary">
          <p><strong>{progress.known.length}</strong> / {WORDS.length} {ui.words.known}</p>
          <p className="word-box__privacy">{ui.words.privacy}</p>
        </Panel>
      </div>

      <div className="word-box__themes" role="group" aria-label={ui.words.themes}>
        {themes.map((item) => (
          <button aria-pressed={theme === item.id} className="word-box__chip" key={item.id} onClick={() => setTheme(item.id)} type="button">
            {item.label}
          </button>
        ))}
      </div>

      <div className="word-box__modes" role="group" aria-label={ui.words.mode}>
        {(["list", "practice"] as const).map((item) => (
          <button aria-pressed={mode === item} className="word-box__mode" key={item} onClick={() => setMode(item)} type="button">
            {ui.words[item]}
          </button>
        ))}
      </div>

      {mode === "list" ? (
        <>
          <label className="form-field word-box__search" htmlFor="word-search">
            <span className="form-label">{ui.words.search}</span>
            <input className="form-control" id="word-search" maxLength={80} onChange={(event) => setQuery(event.target.value)} type="search" value={query} />
          </label>
          <p className="word-box__count" role="status">{countLabel(visible.length, locale)}</p>
          {visible.length ? (
            <ul className="word-box__grid">
              {visible.map((word) => {
                const known = progress.known.includes(word.id), saved = progress.saved.includes(word.id);
                return (
                  <li className={`word-card word-card--${word.article}${known ? " is-known" : ""}`} key={word.id}>
                    <p className="word-card__word" lang="de"><span className="word-card__article">{word.article}</span> {word.word}</p>
                    <p className="word-card__meaning" lang={locale}>{meaning(word)}</p>
                    {word.example && <p className="word-card__example" lang="de"><span className="sr-only">{ui.words.example}: </span>{word.example}</p>}
                    <div className="word-card__actions">
                      {voice && (
                        <button aria-label={`${ui.words.listen}: ${word.article} ${word.word}`} className="word-card__action" onClick={() => speak(word)} type="button">
                          <Volume2 aria-hidden="true" />
                        </button>
                      )}
                      <button aria-pressed={saved} className="word-card__action" onClick={() => toggle("saved", word.id)} type="button">
                        <Star aria-hidden="true" /><span>{ui.words.save}</span>
                      </button>
                      <button aria-pressed={known} className="word-card__action" onClick={() => toggle("known", word.id)} type="button">
                        <Check aria-hidden="true" /><span>{ui.words.known}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState>{theme === "saved" && !query ? ui.words.emptySaved : ui.words.empty}</EmptyState>
          )}
        </>
      ) : (
        <Panel className="word-box__practice">
          <div className="word-box__exercise" role="group" aria-label={ui.words.exercise}>
            {(["meaning", "article"] as const).map((item) => (
              <button aria-pressed={exercise === item} className="word-box__chip" key={item} onClick={() => setExercise(item)} type="button">
                {item === "meaning" ? ui.words.exerciseMeaning : ui.words.exerciseArticle}
              </button>
            ))}
          </div>
          {question ? (
            <>
              <p className="word-box__question">{exercise === "meaning" ? ui.words.questionMeaning : ui.words.questionArticle}</p>
              <p className="word-box__prompt" lang="de">
                {exercise === "meaning" ? `${question.word.article} ${question.word.word}` : question.word.word}
              </p>
              {exercise === "article" && <p className="word-box__hint" lang={locale}>{meaning(question.word)}</p>}
              <div className={`word-box__options word-box__options--${exercise}`}>
                {question.options.map((option) => {
                  const state = !question.chosen ? "" : option === question.answer ? " is-correct" : option === question.chosen ? " is-wrong" : "";
                  return (
                    <button className={`word-box__option${state}`} disabled={Boolean(question.chosen)} key={option} lang={exercise === "article" ? "de" : locale} onClick={() => answer(option)} type="button">
                      {option}
                    </button>
                  );
                })}
              </div>
              <p className="word-box__feedback" role="status">
                {question.chosen && (question.chosen === question.answer
                  ? ui.words.correct
                  : ui.words.wrong.replace("{answer}", exercise === "article" ? `${question.word.article} ${question.word.word}` : question.answer))}
              </p>
              <div className="word-box__practice-footer">
                <span>{ui.words.score.replace("{correct}", String(score.correct)).replace("{total}", String(score.total))}</span>
                <button className={`app-button app-button--${question.chosen ? "primary" : "secondary"} app-button--md`} onClick={() => newQuestion()} ref={nextRef} type="button">
                  {ui.words.next}
                </button>
              </div>
            </>
          ) : (
            <EmptyState>{ui.words.emptySaved}</EmptyState>
          )}
        </Panel>
      )}
    </section>
  );
}
