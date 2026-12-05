import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";

test("a bare URL gets a locale and an anonymous visitor lands on sign-in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/ar\/login$/);
});

test("security headers are sent on every page", async ({ request }) => {
  const res = await request.get("/en/login");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("the session cookie is httpOnly and never readable by scripts", async ({ browser }) => {
  const context = await browser.newContext({ storageState: authFile("onTrack") });
  const page = await context.newPage();
  await page.goto("/en/dashboard");
  const cookie = (await context.cookies()).find((c) => c.name === "dat_session");
  expect(cookie?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("dat_session");
  await context.close();
});

test("wrong password shows an error and stays on sign-in", async ({ page }) => {
  await page.goto("/en/login");
  await page.getByLabel(/email/i).first().fill("nobody@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/login/);
});

test("a link to the session-expired route cannot sign out a working session", async ({ browser }) => {
  const context = await browser.newContext({ storageState: authFile("struggling2") });
  const page = await context.newPage();
  await page.goto("/api/session/expired?lang=en");
  await expect(page).toHaveURL(/\/en\/dashboard/);
  expect((await context.cookies()).some((c) => c.name === "dat_session")).toBe(true);
  await context.close();
});

test("a dead token is cleared and the visitor is sent to sign in", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "dat_session", value: "1|not-a-real-token", url: baseURL! }]);
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/\/en\/login\?expired=1/);
  expect((await context.cookies()).some((c) => c.name === "dat_session")).toBe(false);
});

test("the theme toggle works on sign-in and survives a language switch both ways", async ({ page }) => {
  await page.goto("/en/login");
  await page.evaluate(() => localStorage.setItem("dat-theme", "light"));
  await page.reload();
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  const toggle = page.getByRole("switch", { name: "Dark mode" });
  await expect(async () => {
    await toggle.click();
    await expect(html).toHaveClass(/dark/, { timeout: 1000 });
  }).toPass({ timeout: 10_000 });

  await page.locator('a[href="/ar/login"]').click();
  await expect(page).toHaveURL(/\/ar\/login/);
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveClass(/dark/);

  await page.getByRole("switch").click();
  await expect(html).not.toHaveClass(/dark/);
  await page.locator('a[href="/en/login"]').click();
  await expect(page).toHaveURL(/\/en\/login/);
  await expect(html).not.toHaveClass(/dark/);
});

test("a wrong device clock (expiry already past) never loops: the session stays and the hint is dropped", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ storageState: authFile("onTrack") });
  await context.addCookies([{ name: "dat_exp", value: String(Date.now() - 3600_000), url: baseURL! }]);
  const page = await context.newPage();
  let navigations = 0;
  page.on("framenavigated", (f) => f === page.mainFrame() && navigations++);
  await page.goto("/en/dashboard");
  await page.waitForTimeout(6000);
  await expect(page).toHaveURL(/\/en(\/dashboard)?$/);
  expect(navigations, "no redirect loop").toBeLessThan(6);
  expect((await context.cookies()).some((c) => c.name === "dat_exp")).toBe(false);
  await context.close();
});
