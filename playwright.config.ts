import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a running app and API (they log in with the demo accounts).
 * Locally: start the API and `npm run start -- -p 3001`, then `npm run test:e2e`.
 * E2E_BASE_URL points them elsewhere, e.g. a staging server.
 */
const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false, // one demo session at a time keeps the API's rate limit happy
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    locale: "en-GB",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Signs in once per role: the API allows only 5 sign-ins a minute per account.
    { name: "setup", testMatch: /auth\.setup\.ts/, use: { channel } },
    // Locally use the installed Chrome (no browser download); CI installs Playwright's Chromium.
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel }, grepInvert: /@phone/, dependencies: ["setup"] },
    { name: "phone", use: { ...devices["Pixel 7"], channel }, grep: /@phone/, dependencies: ["setup"] },
  ],
});
