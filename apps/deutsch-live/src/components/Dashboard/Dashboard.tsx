import "./Dashboard.css";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { BarChart3, BookOpenCheck, Flame, PenLine, Route, Sparkles, Target, Trophy } from "lucide-react";
import { clearLearningProgress, exportUserData, fetchDashboard, updateSettings, type CurrentUser, type DashboardData, type UserSettings } from "../../api";
import { isLocale, setLocale, ui } from "../../i18n";
import { EmptyState, Panel, SurfaceItem } from "../UiPrimitives/UiPrimitives";
import { formatDuration } from "./format";
import ProgressOverview from "./ProgressOverview";
import LearningPlan from "./LearningPlan";
import DashboardSkeleton from "./DashboardSkeleton";
import Recommendations from "./Recommendations";
import TimeAnalysis from "./TimeAnalysis";
import Stat from "./Stat";
import DashboardSettings from "./DashboardSettings";
import ClearProgress from "./ClearProgress";

type DashboardProps = {
  user: CurrentUser | null;
  refreshToken: number;
  onSettingsSaved?: (settings: UserSettings) => void;
};

export default function Dashboard({ user, ...props }: DashboardProps) {
  return user ? <AccountDashboard key={user.id} user={user} {...props} /> : null;
}

function AccountDashboard({ user, refreshToken, onSettingsSaved }: Omit<DashboardProps, "user"> & { user: CurrentUser }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [message, setMessage] = useState("");
  const [showClearProgress, setShowClearProgress] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadRetry, setLoadRetry] = useState(0);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const busyRef = useRef(false);
  const dirty = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    fetchDashboard(controller.signal).then((dashboard) => {
      if (controller.signal.aborted) return;
      setData(dashboard);
      if (!dirty.current) setSettings(dashboard.settings);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [refreshToken, loadRetry]);

  const loadFailure = loadError ? <Panel>
    <p role="alert">{ui.dashboard.loadFailed}</p>
    <button className="mt-3 rounded-xl bg-cyan-500 px-4 py-2 font-bold text-slate-950" type="button" onClick={() => setLoadRetry(value => value + 1)}>{ui.dashboard.retry}</button>
  </Panel> : null;
  if (loadError && !data) return loadFailure;
  if (!data || !settings) return <DashboardSkeleton />;

  function editSettings(next: UserSettings) {
    dirty.current = true;
    setSettings(next);
  }

  async function runAction(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setMessage(""); setActionError(false);
    try { await action(); }
    catch { if (active.current) { setActionError(true); setMessage(ui.dashboard.actionFailed); } }
    finally { if (active.current) { busyRef.current = false; setBusy(false); } }
  }

  async function saveSettings(event: SubmitEvent) {
    event.preventDefault();
    if (!settings) return;
    await runAction(async () => {
      const response = await updateSettings({
      level: settings.level,
      mainGoal: settings.mainGoal,
      preferredTopic: settings.preferredTopic,
      saveProgress: settings.saveProgress,
      interfaceLanguage: settings.interfaceLanguage,
      explanationLanguage: settings.explanationLanguage
    });
      if (!active.current) return;
      dirty.current = false;
      setSettings(response.settings);
      onSettingsSaved?.(response.settings);
      if (isLocale(response.settings.interfaceLanguage)) {
        await setLocale(response.settings.interfaceLanguage);
      }
      setMessage(ui.dashboard.settingsSaved);
    });
  }

  async function exportData() {
    await runAction(async () => {
    const payload = await exportUserData();
    if (!active.current) return;
    const blob = new Blob([JSON.stringify(payload.export, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "deutsch-live-export.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage(ui.dashboard.exportReady);
    });
  }

  async function removeProgress() {
    await runAction(async () => {
    await clearLearningProgress();
    const dashboard = await fetchDashboard();
    if (!active.current) return;
    setData(dashboard);
    if (!dirty.current) setSettings(dashboard.settings);
    setShowClearProgress(false);
    setMessage(ui.dashboard.clearProgressDone);
    });
  }

  return (
    <section id="dashboard" className="dashboard-shell section-shell">
      {loadFailure}
      <p role={actionError ? "alert" : "status"} aria-live="polite">{busy ? ui.dashboard.working : message}</p>
      <div className="dashboard-header section-header">
        <div>
          <p className="section-kicker">
            {ui.dashboard.title}
          </p>
          <h2 className="view-title mt-4 flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-indigo-600 dark:text-indigo-200" />
            {ui.dashboard.subtitle}
          </h2>
          <p className="section-copy">
            {ui.dashboard.description}
          </p>
        </div>
      </div>

      <section className="dashboard-next-card">
        <div>
          <p className="text-xs font-black uppercase tracking-wide text-indigo-200 dark:text-indigo-700">{ui.dashboard.nextScene}</p>
          <h3 className="mt-2 text-2xl font-black leading-tight">
            {data.learningPlan.nextScene?.title ?? ui.dashboard.noNextScene}
          </h3>
          <p className="mt-3 text-sm leading-6 text-white/75 dark:text-slate-600">
            {data.learningPlan.nextScene ? ui.dashboard.nextSceneText : ui.dashboard.repeatCompletedTopics}
          </p>
        </div>
        <Route className="dashboard-next-card__icon" />
      </section>

      <ProgressOverview data={data} />

      <div className="dashboard-flow">
        <Panel className="dashboard-recommendation-panel">
          <h3 className="text-xl font-black">{ui.dashboard.recommendations}</h3>
          <Recommendations data={data} />
        </Panel>

        <div className="dashboard-stat-stack">
          <div className="section-grid--stats">
            <Stat icon={<Trophy />} label={ui.dashboard.points} tone="indigo" value={data.summary.totalScore} />
            <Stat icon={<BarChart3 />} label={ui.dashboard.quizAttempts} tone="cyan" value={data.summary.attemptCount} />
            <Stat icon={<Target />} label={ui.dashboard.average} tone="emerald" value={`${data.summary.average}%`} />
          </div>
          <div className="section-grid--stats mt-4">
            <Stat icon={<BookOpenCheck />} label={ui.dashboard.completedScenes} tone="indigo" value={`${data.progress.completedScenes} / ${data.progress.totalScenes}`} />
            <Stat icon={<Sparkles />} label={ui.dashboard.savedWords} tone="cyan" value={data.vocabulary.length} />
            <Stat icon={<Flame />} label={ui.dashboard.averageTime} tone="amber" value={formatDuration(data.summary.averageDurationSeconds)} />
          </div>
        </div>

        <LearningPlan data={data} />

        <Panel className="dashboard-topic-panel">
          <h3 className="text-xl font-black">{ui.dashboard.byTopic}</h3>
          <div className="mt-4 space-y-3">
            {data.byTopic.length === 0 && (
              <EmptyState icon={<BarChart3 />} title={ui.dashboard.noResultsTitle}>
                {ui.dashboard.noResults}
              </EmptyState>
            )}
            {data.byTopic.map((topic) => (
              <SurfaceItem className="p-4" key={topic.topicId}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-black">{topic.topicLabel}</p>
                  <p className="font-bold text-cyan-700 dark:text-cyan-300">
                    {topic.score} / {topic.total}
                  </p>
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{topic.attempts} {ui.dashboard.attempts}</p>
              </SurfaceItem>
            ))}
          </div>
        </Panel>

        <TimeAnalysis attempts={data.recentAttempts} />

        <Panel className="dashboard-writing-panel">
          <h3 className="text-xl font-black">{ui.dashboard.lastExercises}</h3>
          <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            {data.botHistory.length === 0 && (
              <EmptyState icon={<PenLine />} title={ui.dashboard.noWritingHistoryTitle}>
                {ui.dashboard.noWritingHistory}
              </EmptyState>
            )}
            {data.botHistory.map((item) => (
              <SurfaceItem key={item.id}>{item.userText}</SurfaceItem>
            ))}
          </div>
        </Panel>

        <DashboardSettings settings={settings} busy={busy} onEdit={editSettings} onSave={saveSettings} onExport={exportData} />

        <ClearProgress open={showClearProgress} busy={busy} onToggle={setShowClearProgress} onConfirm={removeProgress} />
      </div>
    </section>
  );
}
