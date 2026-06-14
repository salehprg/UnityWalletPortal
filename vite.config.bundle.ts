import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  return {
    envPrefix: ["NEXT_PUBLIC_"],
    publicDir: false,
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
        "@wagmi/core/tempo": path.resolve(
          __dirname,
          "lib/shims/wagmi-tempo.ts",
        ),
      },
    },
    define: {
      "process.env.NODE_ENV": JSON.stringify(
        mode === "production" ? "production" : "development",
      ),
    },
    build: {
      lib: {
        entry: path.resolve(__dirname, "portal-bundle/index.tsx"),
        name: "WalletPortalBundle",
        formats: ["iife"],
        fileName: () => "portal-bundle.js",
      },
      outDir: "public",
      emptyOutDir: false,
      sourcemap: true,
      rollupOptions: {
        output: {
          extend: true,
          inlineDynamicImports: true,
          banner:
            'var process=typeof process!="undefined"?process:{env:{NODE_ENV:"production"}};',
        },
      },
      commonjsOptions: {
        transformMixedEsModules: true,
      },
    },
  };
});
