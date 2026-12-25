import type { ReactNode } from "react";
import { BookOpenCheck, Flame, Target, type LucideIcon } from "lucide-react";
import type { DashboardData } from "../../api";
import { ui } from "../../i18n";
import { Panel } from "../UiPrimitives/UiPrimitives";
import { percentage } from "./format";

export default function ProgressOverview({ data }: { data: DashboardData }) {
  const { progress, goals, badges } = data;
  const sceneProgress = percentage(progress.completedScenes, progress.totalScenes);
  const dailySceneProgress = percentage(Math.min(progress.startedScenes || progress.completedScenes, goals.dailyScenes), goals.dailyScenes);

  return (
    <div className="dashboard-progress-grid">
      <ProgressCard tone="indigo" icon={BookOpenCheck} label={ui.dashboard.learningProgress} value={`${sceneProgress}%`} bar={sceneProgress}>
        {progress.completedScenes} {ui.dashboard.of} {progress.totalScenes} {ui.dashboard.scenesCompleted}
      </ProgressCard>
      <ProgressCard
        tone="cyan"
        icon={Target}
        label={ui.dashboard.dailyGoal}
        value={`${goals.dailyScenes} ${ui.dashboard.scenesShort} · ${goals.dailyMinutes} ${ui.dashboard.minutesShort}`}
        bar={dailySceneProgress}
      >
        {ui.dashboard.dailyGoalHint}
      </ProgressCard>
      <ProgressCard tone="amber" icon={Flame} label={ui.dashboard.streakPrep} value={badges.length}>
        {badges.length > 0 ? ui.dashboard.badgesUnlocked : ui.dashboard.streakPrepHint}
      </ProgressCard>
    </div>
  );
}

// Volle Klassennamen, damit Tailwind sie beim Bauen findet.
const tones = {
  indigo: { kicker: "text-indigo-200", icon: "text-indigo-200", bar: "bg-indigo-600" },
  cyan: { kicker: "text-cyan-200", icon: "text-cyan-200", bar: "bg-cyan-500" },
  amber: { kicker: "text-amber-200", icon: "text-amber-200", bar: "" }
};

type ProgressCardProps = {
  tone: keyof typeof tones;
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  // Fortschritt in Prozent; ohne Wert erscheint kein Balken.
  bar?: number;
  children: ReactNode;
};

function ProgressCard({ tone, icon: Icon, label, value, bar, children }: ProgressCardProps) {
  const color = tones[tone];
  return (
    <Panel className="dashboard-progress-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={`text-kicker ${color.kicker}`}>{label}</p>
          <h3 className="mt-2 text-2xl font-black leading-tight text-white">{value}</h3>
        </div>
        <Icon className={`h-7 w-7 ${color.icon}`} />
      </div>
      {bar !== undefined && (
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
          <div className={`h-full rounded-full ${color.bar}`} style={{ width: `${bar}%` }} />
        </div>
      )}
      <p className="mt-3 text-sm font-semibold text-slate-300">{children}</p>
    </Panel>
  );
}
