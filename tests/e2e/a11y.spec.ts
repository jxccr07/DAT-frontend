import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";

/** Automated accessibility checks (WCAG 2.1 A/AA) on the main screens: no serious or critical issues. */
async function check(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800); // let the entrance animation settle (contrast is measured on final colours)
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes[0]?.target.join(" ")}`), path).toEqual([]);
}

test("sign-in pages", async ({ page }) => {
  for (const path of ["/ar/login", "/en/advisor-login"]) await check(page, path);
});

test.describe("student", () => {
  test.use({ storageState: authFile("struggling2") });
  test("main pages", async ({ page }) => {
    for (const path of ["/ar/dashboard", "/en/twin", "/ar/messages"]) await check(page, path);
  });
});

test.describe("student registration", () => {
  test.use({ storageState: authFile("onTrack") });
  test("registration", async ({ page }) => {
    await check(page, "/ar/registration");
  });
});

test.describe("advisor", () => {
  test.use({ storageState: authFile("advisor") });
  test("today and students", async ({ page }) => {
    for (const path of ["/ar/advisor", "/ar/advisor/students"]) await check(page, path);
  });
});
