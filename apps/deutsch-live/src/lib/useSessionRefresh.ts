import { useEffect } from "react";
import { fetchMe, type CurrentUser } from "../api";

// Hält die Anmeldung aktuell, wenn sie in einem anderen Tab endet oder beginnt:
// beim Zurückkehren in den Tab und alle 30 Sekunden, solange er sichtbar ist.
export function useSessionRefresh(onUserChange: (user: CurrentUser | null) => void) {
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetchMe();
        if (active) onUserChange(response.user);
      } catch {
        // Ein fehlgeschlagener Abruf macht aus einem angemeldeten Konto keinen Gast.
      }
    }
    function onVisibility() { if (document.visibilityState === "visible") void refresh(); }
    const timer = setInterval(onVisibility, 30000);
    addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      clearInterval(timer);
      removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [onUserChange]);
}
