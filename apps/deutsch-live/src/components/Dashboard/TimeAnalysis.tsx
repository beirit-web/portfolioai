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
                <Bar label={ui.dashboard.timeSpent} text={formatDuration(attempt.durationSeconds)} share={attempt.durationSeconds / maxDuration} color="bg-cyan-500" />
                <Bar label={ui.dashboard.average} text={`${attempt.percentage}%`} share={attempt.percentage / 100} color="bg-emerald-500" />
              </div>
            </SurfaceItem>
          ))}
        </div>
      )}
    </Panel>
  );
}

// share ist der Anteil von 0 bis 1; ein schmaler Rest bleibt immer sichtbar.
function Bar({ label, text, share, color }: { label: string; text: string; share: number; color: string }) {
  const width = Math.max(4, Math.min(100, share * 100));

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-400">
        <span>{label}</span>
        <span>{text}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
