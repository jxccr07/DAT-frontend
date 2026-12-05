import { expect, type Page } from "@playwright/test";

export type Role = "struggling" | "struggling2" | "onTrack" | "advisor";

/** Saved sign-ins written by auth.setup.ts, so most tests start already signed in. */
export const authFile = (role: Role) => `tests/e2e/.auth/${role}.json`;

/** Sign in with one of the demo accounts the login pages offer (English UI). */
export async function signIn(page: Page, who: Role): Promise<string> {
  if (who === "advisor") {
    await page.goto("/en/advisor-login");
    await page.getByRole("button", { name: "Use a demo advisor account" }).click();
  } else {
    await page.goto("/en/login");
    await page.getByRole("button", { name: who === "onTrack" ? "On-track student" : "Struggling student (full loop)" }).click();
  }
  // The demo button fills the form; wait for it, then sign in.
  await expect(page.getByLabel(/email/i).first()).not.toHaveValue("");
  const email = await page.getByLabel(/email/i).first().inputValue();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const target = who === "advisor" ? /\/en\/advisor(\/|\?|$)/ : /\/en\/dashboard/;
  // Fail fast with the form's message (e.g. the API's rate limit) instead of a bare timeout.
  await Promise.race([
    page.waitForURL(target),
    page
      .getByRole("alert")
      .filter({ hasText: /\S/ })
      .waitFor()
      .then(async () => {
        if (!target.test(page.url())) throw new Error(`Sign-in refused: ${await page.getByRole("alert").first().innerText()}`);
      }),
  ]);
  await page.waitForURL(target);
  return email;
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: /^My account:/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Yes, sign me out" }).click();
  await page.waitForURL(/login/);
}

/** Ctrl+K, retried until the page is interactive (a press before hydration does nothing). */
export async function openQuickSearch(page: Page) {
  const box = page.getByRole("combobox", { name: "Quick search" });
  await expect(async () => {
    if (!(await box.isVisible())) await page.keyboard.press("Control+k");
    await expect(box).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  return box;
}
