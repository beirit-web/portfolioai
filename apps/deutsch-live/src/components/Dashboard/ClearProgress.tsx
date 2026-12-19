import { Trash2 } from "lucide-react";
import { ui } from "../../i18n";

export default function ClearProgress({ open, busy, onToggle, onConfirm }: { open: boolean; busy: boolean; onToggle: (open: boolean) => void; onConfirm: () => void }) {
  return (
    <div className="dashboard-danger-zone rounded-xl bg-red-500/10 p-3 sm:rounded-[1.5rem] sm:p-5">
      <h3 className="flex items-center gap-2 text-xl font-black text-red-800 dark:text-red-200">
        <Trash2 className="h-6 w-6" />
        {ui.dashboard.clearProgress}
      </h3>
      <p className="mt-2 text-sm font-semibold text-red-700 dark:text-red-200">
        {ui.dashboard.clearProgressWarning}
      </p>
      {open ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-2xl bg-red-600 px-5 py-3 font-bold text-white" onClick={onConfirm} disabled={busy} type="button">
            {ui.dashboard.clearProgressConfirm}
          </button>
          <button className="rounded-2xl border border-slate-300/70 px-5 py-3 font-bold dark:border-slate-700" onClick={() => onToggle(false)} disabled={busy} type="button">
            {ui.dashboard.clearProgressCancel}
          </button>
        </div>
      ) : (
        <button className="mt-4 rounded-2xl border border-red-300/70 px-5 py-3 font-bold text-red-700 dark:border-red-500/40 dark:text-red-200" onClick={() => onToggle(true)} disabled={busy} type="button">
          {ui.dashboard.clearProgress}
        </button>
      )}
    </div>
  );
}
