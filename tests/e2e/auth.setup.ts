import { test as setup } from "@playwright/test";
import { authFile, signIn, type Role } from "./helpers";

// One sign-in per role, then every test reuses the saved session: the API allows 5 sign-ins
// a minute per account and 120 requests a minute per user, and the suite must stay under both.
for (const role of ["struggling", "struggling2", "onTrack", "advisor"] as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await signIn(page, role);
    await page.context().storageState({ path: authFile(role) });
  });
}
