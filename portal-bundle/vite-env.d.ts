/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NEXT_PUBLIC_REOWN_PROJECT_ID?: string;
  readonly NEXT_PUBLIC_APP_URL?: string;
  readonly NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS?: string;
  readonly NEXT_PUBLIC_PORTAL_BRIDGE_DEBUG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
