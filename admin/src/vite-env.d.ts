/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the KSI Postgres backend the console reads/writes (e.g. https://api.ksi…/). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
