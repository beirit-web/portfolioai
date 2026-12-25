// Values that the classic browser scripts share through the window object, and
// names that only some browsers know.

interface AuthSessionConfig {
  isAuthenticated: boolean;
  activityUrl: string;
  statusUrl: string;
  loginUrl: string;
  idleTimeoutMs: number;
  statusPollMs: number;
  activityThrottleMs: number;
}

interface Window {
  AUTH_SESSION_CONFIG: Partial<Record<keyof AuthSessionConfig, string | number | boolean>>;
  ContractInputs: { clear(fieldOrId: ContractField | string): void; refresh(root?: ParentNode): void };
  TRANSLATIONS: Record<string, any>;
}

interface DocumentEventMap {
  "app:translations-applied": CustomEvent<{ lang: string; save?: boolean }>;
  "contract-ai-apply": CustomEvent<{ template: string; data: Record<string, string> }>;
}

interface Navigator {
  /** Old Internet Explorer name of `language`. */
  userLanguage?: string;
}

/** Chromium offers this before it installs a web app. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type ContractField = HTMLInputElement | HTMLTextAreaElement;

// Node loads the vocabulary for the translation check.
declare var module: { exports: unknown } | undefined;
declare function require(path: string): any;
