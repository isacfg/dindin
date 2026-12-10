import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "dindin",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/server/index.ts",
    workersDev: true,
    previewUrls: false,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/.well-known/agent-configuration", "/mcp"],
    },
    triggers: [triggers.scheduled({ schedule: "0 10,22 * * *" })],
    env: {
      DB: bindings.d1({ name: "dindin", id: process.env.DINDIN_D1_DATABASE_ID || undefined }),
    },
  },
});
