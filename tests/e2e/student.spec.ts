import { expect, test } from "@playwright/test";
import { authFile, openQuickSearch, signIn, signOut } from "./helpers";

test.use({ storageState: authFile("struggling") });

test("dashboard, navigation and sign-out", async ({ browser }) => {
  // A fresh session of its own: signing out revokes it, and the others share the saved one.
  const context = await browser.newContext({ storageState: undefined });
  const page = await context.newPage();
  await signIn(page, "struggling");
  // The real dashboard, not the error screen (which also has a heading): its four figures are there.
  await expect(page.getByText("Cumulative GPA").first()).toBeVisible();
  for (const [name, url] of [["Schedule", /schedule/], ["Academic record", /grades/], ["Study plan", /plan/]] as const) {
    await page.getByRole("navigation").getByRole("link", { name }).first().click();
    await expect(page).toHaveURL(url);
  }
  await signOut(page);
  // Signed out: the portal is closed again.
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/\/en\/login/);
  await context.close();
});

test("dropping a course shows its price first, and keeping it changes nothing", async ({ page }) => {
  await page.goto("/en/registration");
  await page.waitForLoadState("networkidle");
  const drops = page.getByRole("button", { name: /^Drop / });
  const before = await drops.count();
  test.skip(before === 0, "this demo student has no registered courses");

  await drops.first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Price of the decision")).toBeVisible();
  await expect(dialog.getByRole("heading")).not.toHaveText(/^\s*$/); // the course name is filled in
  // Both roads are side by side, and picking one lights it.
  const roads = dialog.getByRole("button", { pressed: true });
  await expect(roads).toHaveCount(1);
  await dialog.getByRole("button", { pressed: false }).filter({ hasText: /%/ }).first().click();
  await expect(dialog.getByRole("button", { pressed: true })).toHaveCount(1);

  await dialog.getByRole("button", { name: "Keep the course" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /^Drop / })).toHaveCount(before);
});



test("the header and pages fit common laptop widths in both languages", async ({ page }) => {
  for (const width of [1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/en/dashboard", "/ar/dashboard"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test.describe("newer screens", () => {
  test.use({ storageState: authFile("onTrack") });

  test("the time machine opens from 'What if?' on the dashboard", async ({ page }) => {
    await page.goto("/en/dashboard");
    await expect(page.getByText("Cumulative GPA").first()).toBeVisible();
    // The on-track demo student is mid-plan, so the time machine is always offered.
    const whatIf = page.getByText("What if? The time machine");
    await expect(whatIf).toBeVisible();
    await whatIf.click();
    await expect(page.getByRole("heading", { name: /time machine/i }).last()).toBeVisible();
  });

  test("the method page explains the idea in three steps with the real accuracy", async ({ page }) => {
    await page.goto("/en/twin");
    await expect(page.getByRole("heading", { name: /From students before you/ })).toBeVisible();
    await expect(page.getByText("AUC").first()).toBeVisible();
    // The full table is one click away, not gone.
    await page.getByText("Technical details").click();
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("two minutes before the session ends, a warning with a countdown appears", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "dat_exp", value: String(Date.now() + 90_000), url: baseURL! }]);
    await page.goto("/en/dashboard");
    const dialog = page.getByRole("dialog", { name: /Your session ends in/ });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/1:[0-5]\d/);
    await dialog.getByRole("button", { name: "OK" }).click();
    await expect(dialog).toBeHidden();
  });

  test("Ctrl+K opens the quick search and jumps to a page", async ({ page }) => {
    await page.goto("/en/dashboard");
    await expect(page.getByText("Cumulative GPA").first()).toBeVisible();
    const box = await openQuickSearch(page);
    await box.fill("plan");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/en\/plan/);
  });

  test("the page fits a phone screen without sideways scrolling @phone", async ({ page }) => {
    for (const path of ["/en/dashboard", "/en/registration", "/en/schedule", "/en/messages"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // Let the page's short entry animation finish before measuring.
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});

// Local check that the screen and the API agree: needs direct access to the API (E2E_API_URL).
test("each course's price on screen is exactly the API's number for that course", async ({ browser }) => {
  test.setTimeout(120_000);
  const api = process.env.E2E_API_URL ?? "http://127.0.0.1:8001/api/v1";
  const context = await browser.newContext({ storageState: authFile("struggling2") });
  const raw = (await context.cookies()).find((c) => c.name === "dat_session")?.value;
  const token = raw && decodeURIComponent(raw); // the cookie stores the token URL-encoded
  test.skip(!token, "no saved session");
  const get = async (path: string) => {
    // The demo students are shared by every test: on the API's per-user limit, wait it out instead of skipping.
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(`${api}${path}`, { headers: { Accept: "application/json", "Accept-Language": "en", Authorization: `Bearer ${token}` } }).catch(() => null);
      if (res?.status === 429) {
        await new Promise((r) => setTimeout(r, 20_000));
        continue;
      }
      return res?.ok ? (await res.json()).data : null;
    }
    return null;
  };
  const registration = await get("/me/registration");
  test.skip(!registration, "API not reachable from the test runner");

  const page = await context.newPage();
  await page.goto("/en/registration");
  await page.waitForLoadState("networkidle");
  const big = (v: number) => (v * 100 < 0.5 ? "under 1%" : v * 100 > 99.5 ? "over 99%" : `${Math.round(v * 100)}%`);
  const seen = new Set<string>();
  for (const course of registration.registered as { id: number; name: string }[]) {
    const expected = (await get(`/me/twin/decision?action=drop&course=${course.id}`))?.headline;
    await page.getByRole("button", { name: `Drop ${course.name}` }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading")).toContainText(course.name);
    if (expected) {
      await expect(dialog.locator('[data-share="with"]')).toHaveText(big(expected.delayed_with));
      await expect(dialog.locator('[data-share="without"]')).toHaveText(big(expected.delayed_without));
      seen.add(`${expected.delayed_with}/${expected.delayed_without}`);
    }
    await dialog.getByRole("button", { name: "Keep the course" }).click();
    await expect(dialog).toBeHidden();
  }
  // Course by course, the numbers are not one shared figure.
  if (registration.registered.length > 1) expect(seen.size).toBeGreaterThan(1);
  await context.close();
});
