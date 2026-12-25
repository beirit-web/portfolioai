import type { ReactNode } from "react";

const tones = {
  amber: "bg-amber-400/15 text-amber-200",
  cyan: "bg-cyan-400/15 text-cyan-200",
  emerald: "bg-emerald-400/15 text-emerald-200",
  indigo: "bg-indigo-400/15 text-indigo-200"
};

export default function Stat({ icon, label, tone, value }: { icon: ReactNode; label: string; tone: keyof typeof tones; value: number | string }) {
  return (
    <div className="stat-card">
      <div className={`stat-card__icon ${tones[tone]}`}>{icon}</div>
      <p className="text-sm font-bold text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-black text-white">{value}</p>
    </div>
  );
}
