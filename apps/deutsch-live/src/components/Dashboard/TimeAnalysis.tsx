import { Flame } from "lucide-react";
import type { DashboardData } from "../../api";
import { ui } from "../../i18n";
import { EmptyState, Panel, SurfaceItem } from "../UiPrimitives/UiPrimitives";
import { difficultyLabel, formatDuration } from "./format";

export default function TimeAnalysis({ attempts }: { attempts: DashboardData["recentAttempts"] }) {
  const timedAttempts = attempts.filter((attempt) => attempt.durationSeconds > 0);
  const maxDuration = Math.max(...timedAttempts.map((attempt) => attempt.durationSeconds), 1);

  return (
    <Panel className="dashboard-time-panel mt-6">
      <h3 className="text-xl font-black">{ui.dashboard.timeAnalysis}</h3>
      {timedAttempts.length === 0 ? (
        <EmptyState className="mt-3" icon={<Flame />} title={ui.dashboard.timeAnalysisEmptyTitle}>
          {ui.dashboard.timeAnalysisEmpty}
        </EmptyState>
      ) : (
        <div className="mt-4 space-y-4">
          {timedAttempts.map((attempt) => (
            <SurfaceItem key={attempt.id}>
              <div className="flex items-center justify-between gap-3 text-sm font-bold">
                <span>{attempt.topicLabel} · {difficultyLabel(attempt.difficulty)}</span>
                <span>{formatDuration(attempt.durationSeconds)} · {attempt.percentage}%</span>
              </div>
              <div className="mt-3 grid gap-2">
                <Bar label={ui.dashboard.timeSpent} value={attempt.durationSeconds} max={maxDuration} tone="cyan" />
                <Bar label={ui.dashboard.average} value={attempt.percentage} max={100} tone="emerald" suffix="%" />
              </div>
            </SurfaceItem>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Bar({ label, value, max, tone, suffix = "" }: { label: string; value: number; max: number; tone: "cyan" | "emerald"; suffix?: string }) {
  const width = Math.max(4, Math.min(100, (value / max) * 100));
  const color = tone === "cyan" ? "bg-cyan-500" : "bg-emerald-500";

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500 dark:text-slate-400">
        <span>{label}</span>
        <span>{suffix ? `${value}${suffix}` : formatDuration(value)}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
