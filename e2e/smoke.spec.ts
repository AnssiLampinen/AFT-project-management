import { expect, test } from "@playwright/test";

test("signed-out users are redirected to /login", async ({ page }) => {
  await page.goto("/org");
  await expect(page).toHaveURL(/\/login\?next=%2Forg$/);
  await expect(page.getByRole("heading", { name: "AFT Portal" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign In with Google" })).toBeVisible();
});

test("login shows the domain error", async ({ page }) => {
  await page.goto("/login?error=domain");
  await expect(page.getByText("Only @aaltoformulateam.fi Google accounts can sign in.")).toBeVisible();
});

test("privacy notice is public", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy Notice" })).toBeVisible();
});
