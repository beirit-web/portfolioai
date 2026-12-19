import type { ReactNode } from "react";

export default function Stat({ icon, label, tone, value }: { icon: ReactNode; label: string; tone: "indigo" | "cyan" | "emerald" | "amber"; value: number | string }) {
  const toneClass = {
    amber: "text-amber-600 bg-amber-400/15 dark:text-amber-200",
    cyan: "text-cyan-600 bg-cyan-400/15 dark:text-cyan-200",
    emerald: "text-emerald-600 bg-emerald-400/15 dark:text-emerald-200",
    indigo: "text-indigo-600 bg-indigo-400/15 dark:text-indigo-200"
  }[tone];

  return (
    <div className="stat-card">
      <div className={`stat-card__icon ${toneClass}`}>{icon}</div>
      <p className="text-sm font-bold text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-black text-slate-950 dark:text-white">{value}</p>
    </div>
  );
}
