import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";

test.use({ storageState: authFile("struggling") });

// Writes one message to the API's database: run it against a local or staging API, never production.
test("a student's message appears at once and is marked sent", async ({ page }) => {
  await page.goto("/en/messages");
  const text = `e2e check ${Date.now()}`;
  await page.getByPlaceholder("Write your message…").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  const bubble = page.locator("li", { hasText: text });
  await expect(bubble).toBeVisible();
  await expect(page.getByPlaceholder("Write your message…")).toHaveValue("");
  // After a reload it is still there: it reached the server, not just the screen.
  await page.reload();
  await expect(page.locator("li", { hasText: text })).toBeVisible();
});
