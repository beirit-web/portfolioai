import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { HomeConfig } from "./types.ts";

interface NetworkInformation extends EventTarget {
  saveData?: boolean;
}

declare global {
  // Global "var" declarations also type the matching window properties.
  var BEIRIT_HOME_CONFIG: HomeConfig | undefined;
  var BEIRIT_DEFERRED_CSS: string[] | undefined;
  var BEIRIT_CRITICAL_CSS_READY: Promise<unknown> | undefined;
  var BEIRIT_LOAD_DEFERRED_CSS: (() => Promise<unknown>) | undefined;

  // Not part of the standard DOM types because support varies by browser.
  interface Navigator {
    connection?: NetworkInformation;
    deviceMemory?: number;
  }
}

declare module "react" {
  interface ImgHTMLAttributes<T> {
    /** Lowercase spelling that Preact writes to the DOM unchanged. */
    fetchpriority?: "high" | "low" | "auto";
  }
  interface HTMLAttributes<T> {
    /** Standard attribute that the React 18 types do not list yet. */
    inert?: boolean;
  }
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
  namespace JSX {
    interface IntrinsicElements {
      "service-calendar": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}
