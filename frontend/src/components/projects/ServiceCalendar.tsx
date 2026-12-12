import type { Language } from "../../types.ts";
import { useEffect } from "react";
import { loadServiceCalendar } from "../../lib/loadServiceCalendar.ts";

export default function ServiceCalendar({ language = "de" }: { language?: Language }) {
  useEffect(() => { loadServiceCalendar(); }, []);
  return <service-calendar id="terminkalender" lang={language}>
    <h2>{({ de: "Terminkalender", ru: "Календарь встреч", uk: "Календар зустрічей" })[language] || "Terminkalender"}</h2>
  </service-calendar>;
}
