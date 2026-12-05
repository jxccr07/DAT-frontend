import { expect, test } from "@playwright/test";
import { authFile, openQuickSearch } from "./helpers";

test.describe("advisor", () => {
  test.use({ storageState: authFile("advisor") });

  test("today page shows the counters and the student list loads", async ({ page }) => {
    await page.goto("/en/advisor");
    await expect(page.getByText("Decisions awaiting you")).toBeVisible();
    await expect(page.getByText("Critical students")).toBeVisible();
    await page.goto("/en/advisor/students");
    await expect(page.getByRole("link").filter({ hasText: /\S/ }).first()).toBeVisible();
  });

  test("today gathers who needs the advisor in one queue, and its tabs filter it", async ({ page }) => {
    await page.goto("/en/advisor");
    const queue = page.getByRole("region", { name: "Needs you" });
    await expect(queue).toBeVisible();
    const tabs = queue.getByRole("tab");
    await expect(tabs).toHaveCount(4);
    // Each tab shows only rows carrying its tag (or the empty note).
    await tabs.filter({ hasText: "Replies" }).click();
    await expect(tabs.filter({ hasText: "Replies" })).toHaveAttribute("aria-selected", "true");
    const rows = queue.locator("li");
    for (const row of await rows.all()) await expect(row).toContainText("New reply");
  });

  test("quick search finds one of my students and opens their file", async ({ page }) => {
    await page.goto("/en/advisor/students");
    const first = page.locator('a[href*="/en/advisor/students/"]').first();
    // The row starts with the student's name, in English on this page (stored in Arabic): search by its first word.
    // (The row also shows risk and tier; a full name is three or four capitalised words in a row.)
    const name = (await first.innerText()).match(/([A-Z][a-z]+) [A-Z][a-z]+ [A-Z][a-z]+/)![1];
    await (await openQuickSearch(page)).fill(name);
    const option = page.getByRole("option").filter({ hasText: name }).first();
    await expect(option).toBeVisible();
    await option.click();
    await expect(page).toHaveURL(/\/en\/advisor\/students\/\d+/);
  });
});

test.describe("student", () => {
  test.use({ storageState: authFile("onTrack") });

  test("cannot open advisor pages", async ({ page }) => {
    await page.goto("/en/advisor");
    await expect(page).not.toHaveURL(/\/en\/advisor$/);
  });
});
