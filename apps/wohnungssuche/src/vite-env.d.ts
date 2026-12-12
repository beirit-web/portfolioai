/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
  readonly VITE_PASSWORD_RESET_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
