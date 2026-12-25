import type { SubmitEvent } from "react";
import { Download, Settings } from "lucide-react";
import type { UserSettings } from "../../api";
import { availableLocales, languageNames, ui } from "../../i18n";
import { PanelForm } from "../UiPrimitives/UiPrimitives";

type DashboardSettingsProps = {
  settings: UserSettings;
  busy: boolean;
  onEdit: (settings: UserSettings) => void;
  onSave: (event: SubmitEvent) => void;
  onExport: () => void;
};

const labelClass = "mt-4 block text-sm font-bold";
const fieldClass = "mt-2 w-full rounded-2xl border border-slate-200 bg-white/85 px-4 py-3 text-slate-950";

export default function DashboardSettings({ settings, busy, onEdit, onSave, onExport }: DashboardSettingsProps) {
  // Ändert ein einzelnes Feld und lässt die übrigen Einstellungen unverändert.
  const set = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => onEdit({ ...settings, [key]: value });

  return (
    <PanelForm className="dashboard-settings-panel" onSubmit={onSave}>
      <fieldset disabled={busy} className="min-w-0 border-0 p-0">
        <h3 className="flex items-center gap-2 text-xl font-black">
          <Settings className="h-6 w-6" />
          {ui.dashboard.settings}
        </h3>
        <label className={labelClass} htmlFor="level">{ui.dashboard.level}</label>
        <select className={fieldClass} id="level" onChange={(event) => set("level", event.target.value)} value={settings.level}>
          <option value="start">{ui.levels.easy}</option>
          <option value="a1">{ui.levels.easy}</option>
          <option value="a2">{ui.levels.medium}</option>
          <option value="b1">{ui.levels.hard}</option>
        </select>

        <label className={labelClass} htmlFor="goal">{ui.dashboard.goal}</label>
        <input className={fieldClass} id="goal" onChange={(event) => set("mainGoal", event.target.value)} value={settings.mainGoal} />

        <label className={labelClass} htmlFor="topic">{ui.dashboard.mainTopic}</label>
        <input className={fieldClass} id="topic" onChange={(event) => set("preferredTopic", event.target.value)} value={settings.preferredTopic} />

        <label className={labelClass} htmlFor="interface-language">{ui.dashboard.interfaceLanguage}</label>
        <select className={fieldClass} id="interface-language" onChange={(event) => set("interfaceLanguage", event.target.value)} value={settings.interfaceLanguage}>
          {availableLocales.map(locale => <option key={locale} value={locale} lang={locale}>{languageNames[locale]}</option>)}
        </select>

        <label className={labelClass} htmlFor="explanation-language">{ui.dashboard.explanationLanguage}</label>
        <select className={fieldClass} id="explanation-language" onChange={(event) => set("explanationLanguage", event.target.value)} value={settings.explanationLanguage}>
          <option value="ru">Русский</option>
          <option value="de">Deutsch</option>
        </select>

        <label className="mt-4 flex items-center gap-3 font-semibold">
          <input checked={settings.saveProgress} onChange={(event) => set("saveProgress", event.target.checked)} type="checkbox" />
          {ui.dashboard.saveProgress}
        </label>

        <div className="dashboard-settings-actions mt-5 flex flex-wrap gap-2">
          <button className="rounded-2xl bg-cyan-500 px-5 py-3 font-bold text-slate-950" type="submit">{ui.common.save}</button>
          <button className="inline-flex items-center gap-2 rounded-2xl border px-5 py-3 font-bold border-slate-700" onClick={onExport} type="button">
            <Download className="h-5 w-5" />
            {ui.dashboard.exportData}
          </button>
        </div>
      </fieldset>
    </PanelForm>
  );
}
