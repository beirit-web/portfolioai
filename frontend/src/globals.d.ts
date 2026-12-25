import type { HomeConfig } from "./types.ts";

interface NetworkInformation extends EventTarget {
  saveData?: boolean;
}

declare global {
  // Globale „var“-Deklarationen typisieren auch die passenden window-Eigenschaften.
  var BEIRIT_HOME_CONFIG: HomeConfig | undefined;
  var BEIRIT_DEFERRED_CSS: string[] | undefined;
  var BEIRIT_CRITICAL_CSS_READY: Promise<unknown> | undefined;
  var BEIRIT_LOAD_DEFERRED_CSS: (() => Promise<unknown>) | undefined;

  // Nicht Teil der Standard-DOM-Typen, weil die Unterstützung je nach Browser schwankt.
  interface Navigator {
    connection?: NetworkInformation;
    deviceMemory?: number;
  }
}

declare module "react" {
  interface ImgHTMLAttributes<T> {
    /** Kleingeschriebene Form, die Preact unverändert ins DOM schreibt. */
    fetchpriority?: "high" | "low" | "auto";
  }
  interface HTMLAttributes<T> {
    /** Standardattribut, das die React-18-Typen noch nicht kennen. */
    inert?: boolean;
  }
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
