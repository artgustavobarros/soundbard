import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: "**/login.spec.ts",
  webServer: {
    command: "node scripts/e2e-server.ts --production",
    env: { SOUNDBARD_PASSWORD: "senha-de-teste-do-e2e-longa" },
    gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
    reuseExistingServer: false,
    timeout: 120_000,
    url: `${base.use?.baseURL}/entrar`,
  },
});
