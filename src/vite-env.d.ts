/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TABLES_WORKER_URL?: string;
  readonly VITE_PUBLIC_APP_URL?: string;
  readonly VITE_DEBUG_PANEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.pbn?raw' {
  const content: string;
  export default content;
}
