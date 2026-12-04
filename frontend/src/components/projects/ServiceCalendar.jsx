import React, { useEffect } from "react";
import { loadServiceCalendar } from "../../lib/loadServiceCalendar.js";

export default function ServiceCalendar({ language = "de" }) {
  useEffect(() => { loadServiceCalendar(); }, []);
  return <service-calendar id="terminkalender" lang={language}>
    <h2>{({ de: "Terminkalender", ru: "Календарь встреч", uk: "Календар зустрічей" })[language] || "Terminkalender"}</h2>
  </service-calendar>;
}
