import { test, expect } from "./test";
import { open } from "./press";
import { shot } from "./shots";

test("a weigh-in saves, lists and deletes for good", async ({ page }) => {
  await page.goto("/progress");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /^(Weigh in|Weighed in)/ }).click();
  await dialog.getByLabel("Weight in pounds").fill("150");
  await dialog.getByRole("button", { name: /^(Weigh in|Save)$/ }).click();
  await expect(dialog).toBeHidden();

  try {
    const row = page.getByRole("listitem").filter({ hasText: "Today" });
    await expect(row).toContainText("150.0 lb");
  } finally {
    await page.getByRole("button", { name: /^Weighed in/ }).click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    // The delete is only committed once the 5s undo toast closes.
    await expect(page.getByRole("button", { name: "Undo" })).toBeHidden({ timeout: 10_000 });
    await page.waitForTimeout(500);
    await page.reload();
  }
  await expect(page.getByRole("button", { name: /^Weigh in/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Weighed in/ })).toHaveCount(0);
});

test("F-141 the name of a weigh-in row holds its day, weight and change", async ({ page }) => {
  await open(page, "/progress");
  const rows = page.locator("main li button[data-slot=item]");
  await expect(rows.first()).toBeVisible();
  await shot(page, "rows", rows.first());
  expect(await rows.count(), "rows").toBeGreaterThan(3);
  for (const row of await rows.all()) {
    const [day, weight, change] = (await row.innerText()).split("\n").map((part) => part.trim()).filter(Boolean);
    expect(weight).toMatch(/^\d+\.\d (lb|kg)$/);
    // The first weigh-in of all shows a dash, which says nothing aloud.
    const spoken = [day, weight, ...(change === "—" ? [] : [change])].join(".*").replaceAll("+", "\\+");
    await expect.soft(row, day).toHaveAccessibleName(new RegExp(`^Edit ${spoken}$`), { timeout: 500 });
  }
});

test("F-222 Progress says that it could not load older weigh-ins, and Try again brings them back", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  const day = page.getByRole("button", { name: /May 10th, 2026/ });
  const row = page.getByRole("listitem").filter({ hasText: "150.0 lb" });
  await open(page, "/progress?month=2026-05");
  await day.click();
  await dialog.getByLabel("Weight in pounds").fill("150");
  await dialog.getByRole("button", { name: "Weigh in", exact: true }).click();
  // An unlikely weight is asked about first.
  const anyway = dialog.getByRole("button", { name: "Save anyway" });
  await expect(anyway.or(row)).toBeVisible();
  if (await anyway.isVisible()) {
    // Time to read the question: pressed at once, it counts as the second press of a double click.
    await page.waitForTimeout(600);
    await anyway.click();
  }
  await expect(dialog).toBeHidden();

  try {
    await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await open(page, "/progress?month=2026-05&window=ALL");
    const message = page.getByText("Couldn't load this month");
    await expect.soft(message, "the message").toBeVisible({ timeout: 3000 });
    await expect.soft(page.getByText("Couldn't load older weigh-ins"), "the message at the chart").toBeVisible({ timeout: 1000 });
    await expect.soft(page.getByText("Nothing logged this month"), "a false claim").toHaveCount(0, { timeout: 1000 });
    await shot(page, "progress-chart-failed");
    await shot(page, "progress-list-failed", message);

    await page.unroute("**/*");
    const again = page.getByRole("button", { name: "Try again" });
    await again.last().press("Enter", { timeout: 3000 });
    await expect(row).toHaveCount(1);
    await expect(again).toHaveCount(0);
    await expect(page.locator("main :focus"), "the focus stays on the page").toHaveCount(1);
  } finally {
    await page.unroute("**/*");
    await open(page, "/progress?month=2026-05");
    await day.click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    // The delete is only committed once the 5s undo toast closes.
    await expect(page.getByRole("button", { name: "Undo" })).toBeHidden({ timeout: 10_000 });
    await page.waitForTimeout(500);
  }
});
