import "./BotTutor.css";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent, ReactNode } from "react";
import { Bot, BookOpenText, History, MessageSquareText, Send, Sparkles, UserRound } from "lucide-react";
import {
  fetchWritingExercises,
  saveWritingExercise,
  type CurrentUser,
  type WritingExercise
} from "../../api";
import { ui } from "../../i18n";
import { contentLanguage } from "../../lib/text";
import { buildingBlocks, writingTasks } from "./writingTasks";

export default function BotTutor({ user }: { user: CurrentUser | null }) {
  return <WritingSession key={user?.id ?? "guest"} user={user} />;
}

function WritingSession({ user }: { user: CurrentUser | null }) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>(writingTasks[0].id);
  const [text, setText] = useState("");
  const [latestExercise, setLatestExercise] = useState<WritingExercise | null>(null);
  const [history, setHistory] = useState<WritingExercise[]>([]);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const active = useRef(false);
  const submitting = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    if (latestExercise) resultHeading.current?.focus();
  }, [latestExercise]);

  const selectedTask = writingTasks.find((task) => task.id === selectedTaskId) ?? writingTasks[0];

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetchWritingExercises(controller.signal)
      .then(items => { if (!controller.signal.aborted) setHistory(items); })
      .catch(() => { if (!controller.signal.aborted) setHistory([]); });
    return () => controller.abort();
  }, [user?.id]);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting.current) return;
    if (!user) {
      setMessage(ui.writing.loginRequired);
      return;
    }
    submitting.current = true;
    setIsSaving(true);
    setMessage("");
    try {
      const response = await saveWritingExercise({
        topicId: selectedTask.topicId,
        prompt: selectedTask.prompt,
        text
      });
      if (!active.current) return;
      setLatestExercise(response.exercise);
      if (response.saved && response.exercise.id !== null) {
        setHistory((items) => [response.exercise, ...items.filter((item) => item.id !== response.exercise.id)].slice(0, 12));
      }
      setText("");
      setMessage(response.saved ? `${ui.common.finished} · ${ui.writing.correction}` : ui.writing.notSaved);
    } catch (error) {
      if (active.current) setMessage(error instanceof Error ? error.message : ui.writing.saveFailed);
    } finally {
      if (active.current) { submitting.current = false; setIsSaving(false); }
    }
  }

  function addBlock(block: string) {
    setText((value) => `${value}${value ? " " : ""}${block}`);
  }

  return (
    <section id="bot" aria-labelledby="writing-title" className="writing-shell glass mt-10 rounded-xl p-3 sm:rounded-[2rem] sm:p-8">
      <p className="writing-kicker mb-3 page-kicker text-cyan-300">
        {ui.writing.title}
      </p>
      <div className="writing-layout">
        <div className="writing-task-panel">
          <h2 id="writing-title" className="view-title--compact flex items-center gap-3">
            <MessageSquareText aria-hidden="true" className="h-8 w-8" />
            {ui.writing.subtitle}
          </h2>
          <p className="writing-intro-copy mt-4 text-slate-300">
            {ui.writing.description}
          </p>

          <div className="writing-task-list" role="group" aria-label={ui.writing.title}>
            {writingTasks.map((task) => (
              <button
                className={`writing-task-button rounded-xl border px-3 py-3 text-left transition sm:rounded-2xl ${
                  selectedTask.id === task.id
                    ? "border-cyan-400 bg-cyan-400/20"
                    : "border-slate-700 bg-slate-900/65"
                }`}
                key={task.id}
                aria-pressed={selectedTask.id === task.id}
                lang="de"
                onClick={() => setSelectedTaskId(task.id)}
                disabled={isSaving}
                type="button"
              >
                <span className="flex items-center gap-2 font-black">
                  <BookOpenText aria-hidden="true" className="h-4 w-4" />
                  {task.title}
                </span>
                <span className="mt-1 block text-sm text-slate-300">{task.prompt}</span>
              </button>
            ))}
          </div>
        </div>

        <form aria-label={ui.writing.subtitle} aria-describedby="writing-status" className="writing-chat-panel writing-composer" onSubmit={submit}>
          <label className="writing-input-label block text-sm font-bold" htmlFor="writing-answer">{ui.writing.inputLabel}</label>
          <div className="writing-chat-thread mt-3">
            <ChatBubble icon={<Bot />} tone="bot">
              <p className="font-semibold" lang="de">{selectedTask.prompt}</p>
              <p className="mt-2 text-sm opacity-80">{ui.writing.exampleLabel}: <span lang="de">{selectedTask.example}</span></p>
            </ChatBubble>
            {text.trim() && (
              <ChatBubble icon={<UserRound />} tone="user">
                <p className="whitespace-pre-wrap" lang={contentLanguage(text)}>{text}</p>
              </ChatBubble>
            )}
            {isSaving && (
              <ChatBubble icon={<Bot />} tone="bot">
                <TypingIndicator label={ui.writing.typing} />
              </ChatBubble>
            )}
          </div>

          <div className="writing-block-list mt-3 flex flex-wrap gap-2" lang="de">
            {buildingBlocks.map((block) => (
              <button
                className="rounded-full border px-3 py-2 text-xs font-bold border-slate-700 bg-slate-950 text-slate-200"
                key={block}
                onClick={() => addBlock(block)}
                disabled={isSaving}
                type="button"
              >
                {block}
              </button>
            ))}
          </div>

          <textarea
            className="writing-textarea mt-3 min-h-40 w-full rounded-2xl border px-4 py-3 outline-none focus:border-cyan-400 border-slate-700 bg-slate-950 text-white"
            id="writing-answer"
            name="text"
            lang="de"
            onChange={(event) => setText(event.target.value)}
            placeholder={ui.writing.placeholder}
            required
            readOnly={isSaving}
            value={text}
          />
          <button className="writing-submit-button mt-4 inline-flex items-center gap-2 rounded-2xl bg-cyan-500 px-5 py-3 font-bold text-slate-950" disabled={isSaving} type="submit">
            {isSaving ? <Sparkles aria-hidden="true" className="h-4 w-4" /> : <Send aria-hidden="true" className="h-4 w-4" />}
            {isSaving ? ui.writing.saving : ui.common.send}
          </button>
          <p id="writing-status" role="status" aria-atomic="true" className="mt-4 font-semibold text-amber-300">{message}</p>
        </form>
      </div>

      {latestExercise && (
        <section className="writing-result-thread writing-result-panel" aria-labelledby="writing-result-title">
          <ChatBubble icon={<UserRound />} tone="user">
            <p className="whitespace-pre-wrap" lang={contentLanguage(latestExercise.userText)}>{latestExercise.userText}</p>
          </ChatBubble>
          <ChatBubble icon={<Bot />} tone="bot">
            <h3 id="writing-result-title" ref={resultHeading} tabIndex={-1} className="text-kicker text-cyan-200">{ui.writing.correction}</h3>
            <p className="mt-2 font-semibold" lang={contentLanguage(latestExercise.correction)}>{latestExercise.correction}</p>
            <p className="mt-2 text-sm opacity-80" lang={contentLanguage(latestExercise.explanation)}>{latestExercise.explanation}</p>
          </ChatBubble>
        </section>
      )}

      <section className="writing-history-panel">
        <h3 className="panel-title--with-icon">
          <History aria-hidden="true" className="h-5 w-5" />
          {ui.writing.history}
        </h3>
        {history.length === 0 ? (
          <p className="mt-3 text-slate-300">{ui.dashboard.noWritingHistory}</p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {history.map((item) => (
              <article className="writing-history-item" key={item.id}>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500" lang={contentLanguage(item.topicLabel)}>{item.topicLabel}</p>
                <p className="mt-2 text-sm font-semibold text-slate-200" lang={contentLanguage(item.prompt)}>{item.prompt}</p>
                <p className="writing-history-item__user" lang={contentLanguage(item.userText)}>{item.userText}</p>
                <p className="writing-history-item__correction" lang={contentLanguage(item.correction)}>{item.correction}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function ChatBubble({ children, className = "", icon, tone }: { children: ReactNode; className?: string; icon: ReactNode; tone: "bot" | "user" }) {
  return (
    <div className={`chat-bubble chat-bubble--${tone} ${className}`}>
      <span className="chat-bubble__avatar" aria-hidden="true">{icon}</span>
      <div className="chat-bubble__body">{children}</div>
    </div>
  );
}

function TypingIndicator({ label }: { label: string }) {
  return (
    <span className="typing-indicator" role="status">
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <small className="sr-only">{label}</small>
    </span>
  );
}
