import { BookOpenCheck, Flame, Target } from "lucide-react";
import type { DashboardData } from "../../api";
import { ui } from "../../i18n";
import { Panel } from "../UiPrimitives/UiPrimitives";
import { percentage } from "./format";

export default function ProgressOverview({ data }: { data: DashboardData }) {
  const sceneProgress = percentage(data.progress.completedScenes, data.progress.totalScenes);
  const dailySceneProgress = percentage(Math.min(data.progress.startedScenes || data.progress.completedScenes, data.goals.dailyScenes), data.goals.dailyScenes);
  const dailyMinutesLabel = `${data.goals.dailyMinutes} ${ui.dashboard.minutesShort}`;

  return (
    <div className="dashboard-progress-grid">
      <Panel className="dashboard-progress-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-kicker text-indigo-700 dark:text-indigo-200">{ui.dashboard.learningProgress}</p>
            <h3 className="mt-2 text-2xl font-black leading-tight text-slate-950 dark:text-white">
              {sceneProgress}%
            </h3>
          </div>
          <BookOpenCheck className="h-7 w-7 text-indigo-600 dark:text-indigo-200" />
        </div>
        <ProgressBar value={sceneProgress} />
        <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {data.progress.completedScenes} {ui.dashboard.of} {data.progress.totalScenes} {ui.dashboard.scenesCompleted}
        </p>
      </Panel>

      <Panel className="dashboard-progress-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-kicker text-cyan-700 dark:text-cyan-200">{ui.dashboard.dailyGoal}</p>
            <h3 className="mt-2 text-2xl font-black leading-tight text-slate-950 dark:text-white">
              {data.goals.dailyScenes} {ui.dashboard.scenesShort} · {dailyMinutesLabel}
            </h3>
          </div>
          <Target className="h-7 w-7 text-cyan-600 dark:text-cyan-200" />
        </div>
        <ProgressBar tone="cyan" value={dailySceneProgress} />
        <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {ui.dashboard.dailyGoalHint}
        </p>
      </Panel>

      <Panel className="dashboard-progress-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-kicker text-amber-700 dark:text-amber-200">{ui.dashboard.streakPrep}</p>
            <h3 className="mt-2 text-2xl font-black leading-tight text-slate-950 dark:text-white">
              {data.badges.length}
            </h3>
          </div>
          <Flame className="h-7 w-7 text-amber-600 dark:text-amber-200" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {data.badges.length > 0 ? ui.dashboard.badgesUnlocked : ui.dashboard.streakPrepHint}
        </p>
      </Panel>
    </div>
  );
}

function ProgressBar({ value, tone = "indigo" }: { value: number; tone?: "indigo" | "cyan" | "emerald" }) {
  const color = tone === "cyan" ? "bg-cyan-500" : tone === "emerald" ? "bg-emerald-500" : "bg-indigo-600";

  return (
    <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" aria-hidden="true">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}
