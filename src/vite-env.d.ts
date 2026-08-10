/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend base URL. Defaults to http://127.0.0.1:8000 when unset (see src/lib/api.ts).
   *  Set this in .env.local for a deployed backend, or when testing from a phone
   *  through an HTTPS tunnel. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
