import { test, expect, type Page } from "./test";
import { shot } from "./shots";

/** The rows of the chart as they are drawn. A row without a figure has none. */
function drawnRows(chart: Element) {
  const middle = (el: Element) => {
    const { top, height } = el.getBoundingClientRect();
    return top + height / 2;
  };
  const figures = [...chart.querySelectorAll(".recharts-label-list text")].filter((el) => el.textContent);
  return [...chart.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")].map((name) => {
    const figure = figures.find((el) => Math.abs(middle(el) - middle(name)) < 5);
    return {
      muscle: name.textContent!,
      figure: figure?.textContent ?? null,
      gap: figure ? figure.getBoundingClientRect().left - name.getBoundingClientRect().right : null,
    };
  });
}

test("F-106 Sets per muscle can be heard, for every muscle and every month", async ({ page }) => {
  await page.goto("/train", { waitUntil: "networkidle" });
  const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: /^Sets per muscle/ }) });
  const chart = card.locator("[data-slot=chart]");
  const heard: string[] = [];
  for (const month of ["this month", "the month before"]) {
    if (month !== "this month") await page.getByRole("button", { name: /previous month/i }).click();
    // The bars slide to their new length.
    await page.waitForTimeout(1200);
    const rows = await chart.evaluate(drawnRows);
    expect(rows.length, `${month}: muscles in the chart`).toBe(17);
    const said = await card.getByRole("listitem").allTextContents();
    expect.soft(said, `${month}: the list beside the chart`).toEqual(
      rows.map(({ muscle, figure }) => `${muscle}: ${figure ?? 0} ${figure === "1" ? "set" : "sets"}`),
    );
    heard.push(said.join());
  }
  expect.soft(heard[0], "the list follows the month").not.toBe(heard[1]);
  // Its figures would be read a second time, and without their names.
  await expect.soft(chart, "the drawing is left out").toHaveAttribute("aria-hidden", "true");
  await expect.soft(chart.locator("[tabindex='0']"), "stops for the keyboard in the drawing").toHaveCount(0);
});

test("F-109 a muscle without sets shows a zero, and the chart says what that means", async ({ page }) => {
  for (const [width, percent] of [[390, 100], [320, 100], [320, 200], [1024, 100]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/train", { waitUntil: "networkidle" });
    await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: /^Sets per muscle/ }) });
    const chart = card.locator("[data-slot=chart]");
    await expect(chart.locator(".recharts-bar-rectangle").first()).toBeVisible();
    await page.waitForTimeout(1200);
    await shot(page, `sets-${percent}-${width}`, chart);
    const rows = await chart.evaluate(drawnRows);
    expect(rows.length, `${state}: muscles in the chart`).toBe(17);
    expect.soft(rows.filter(({ figure }) => figure === null).map(({ muscle }) => muscle), `${state}: rows without a figure`).toEqual([]);
    expect.soft(rows.filter(({ figure }) => figure === "0").length, `${state}: muscles at zero`).toBeGreaterThan(0);
    expect.soft(rows.filter(({ gap }) => gap !== null && gap < 4).map(({ muscle }) => muscle), `${state}: figures too close to a name`).toEqual([]);
    await expect.soft(card.getByText("0 means no sets in December."), `${state}: what a zero means`).toBeVisible();
  }
});

async function discardSession(page: Page) {
  await page.getByRole("button", { name: /^(Discard|Delete) session$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Discard|Delete)$/ }).click();
  await expect(page).toHaveURL(/\/train$/);
}

test("editing a set and tapping Add set leaves one form open", async ({ page }) => {
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  try {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByPlaceholder("Search exercises").fill("barbell bench press");
    await page.getByRole("dialog").locator("li button").first().click();

    await page.getByRole("button", { name: "Add set" }).click();
    await page.getByLabel(/^Load/).fill("100");
    await page.getByLabel("Reps", { exact: true }).fill("5");
    await page.getByRole("button", { name: "Add set" }).click();
    await expect(page.getByRole("button", { name: "Edit set 1" })).toBeEnabled();

    await page.getByRole("button", { name: "Edit set 1" }).click();
    await expect(page.getByLabel("Reps", { exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "Add set" }).click();
    await expect(page.getByLabel("Reps", { exact: true })).toHaveCount(1);
  } finally {
    await discardSession(page);
  }
});

test("F-202 the focus stays close by when a set is saved or deleted and when a lift is removed", async ({ page }) => {
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  try {
    const removers = page.getByRole("button", { name: /^Remove / });
    for (const [n, lift] of ["barbell bench press", "deadlift"].entries()) {
      await page.getByRole("button", { name: "Add exercise" }).click();
      await page.getByPlaceholder("Search exercises").fill(lift);
      await page.getByRole("dialog").locator("li button").first().click();
      await expect(removers).toHaveCount(n + 1);
      await expect(page.getByRole("dialog")).toBeHidden();
    }
    const form = page.locator("main form");
    const addSet = page.getByRole("button", { name: "Add set" }).first();
    const editSet = page.getByRole("button", { name: "Edit set 1" });

    await addSet.press("Enter");
    await form.getByLabel(/^Load/).fill("100");
    await form.getByLabel("Reps", { exact: true }).fill("5");
    await form.getByRole("button", { name: "Add set" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(addSet, "after adding a set").toBeFocused();
    await expect(editSet).toBeEnabled();

    await editSet.press("Enter");
    await form.getByRole("button", { name: "Save" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(editSet, "after saving a set").toBeFocused();

    await editSet.press("Enter");
    await form.getByRole("button", { name: "Delete this set" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(addSet, "after deleting the only set").toBeFocused();

    const removeFirst = async () => {
      const left = (await removers.count()) - 1;
      await removers.first().press("Enter");
      await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).press("Enter");
      await expect(page.getByRole("alertdialog")).toBeHidden();
      await expect(removers).toHaveCount(left);
    };
    await removeFirst();
    await expect.soft(page.locator("main h2 a"), "the next lift after removing the first").toBeFocused();
    await removeFirst();
    await expect.soft(page.getByRole("button", { name: "Add exercise" }), "after removing the last lift").toBeFocused();
  } finally {
    await discardSession(page);
  }
});

for (const { name, arrives, left, saved } of [
  { name: "is offered again after the next one was saved", arrives: false, left: "102.5", saved: 1 },
  { name: "is not offered after a reload when it had reached the server", arrives: true, left: null, saved: 2 },
]) {
  test(`F-252 a set whose save failed ${name}`, async ({ page }) => {
    await page.goto("/train");
    await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
    await expect(page).toHaveURL(/\/train\/[\w-]+$/);
    const form = page.locator("main form");
    const load = form.getByLabel(/^Load/);
    const addSet = page.locator('main [id$=":add"]');
    const rows = page.getByRole("button", { name: /^Edit set / });
    const send = async (weight: string, reps: string) => {
      await addSet.click();
      await load.fill(weight);
      await form.getByLabel("Reps", { exact: true }).fill(reps);
      await form.locator("button[type=submit]").click();
      await expect(form).toHaveCount(0);
    };
    const reload = async () => {
      await page.reload({ waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      await page.waitForTimeout(500);
    };
    try {
      await page.getByRole("button", { name: "Add exercise" }).click();
      await page.getByPlaceholder("Search exercises").fill("barbell bench press");
      await page.getByRole("dialog").locator("li button").first().click();
      await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(1);

      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      let posts = 0;
      await page.route("**/train/*", async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        posts += 1;
        if (posts > 1) return route.continue();
        await released;
        if (arrives) await route.fetch();
        return route.abort();
      });
      await send("102.5", "5");
      await send("95", "9");
      release();
      await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
      await expect.poll(() => posts, "requests sent").toBe(2);
      await expect(rows).toHaveCount(saved);
      await expect(rows.last()).toBeEnabled();
      await expect(load, "after the failure").toHaveValue("102.5");

      await reload();
      await expect(rows, "saved sets").toHaveCount(saved);
      if (left === null) return await expect(form, "after a reload").toHaveCount(0);
      await expect(load, "after a reload").toHaveValue(left);
      await form.locator("button[type=submit]").click();
      await expect(rows).toHaveCount(saved + 1);
      await expect(rows.last()).toBeEnabled();
      await reload();
      await expect(form, "once it is saved").toHaveCount(0);
    } finally {
      await discardSession(page);
    }
  });
}

/** What happens to each save, in the order they are sent. Any after these are saved as usual. */
type Fate = "answer lost" | "fails once released" | "saved";

/** Starts a session with one lift, whose saves meet these fates, and discards it afterwards. */
async function withLift(page: Page, fates: Fate[], steps: (lift: Lift) => Promise<void>) {
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  try {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByPlaceholder("Search exercises").fill("barbell bench press");
    await page.getByRole("dialog").locator("li button").first().click();
    await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(1);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/train/*", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const fate = fates.shift() ?? "saved";
      if (fate === "saved") return route.continue();
      if (fate === "answer lost") await route.fetch();
      else await released;
      return route.abort();
    });
    await steps({ ...liftOn(page), release });
  } finally {
    await page.unroute("**/train/*");
    await discardSession(page);
  }
}

type Lift = ReturnType<typeof liftOn> & { release: () => void };
function liftOn(page: Page) {
  const form = page.locator("main form");
  const load = form.getByLabel(/^Load/);
  const reps = form.getByLabel("Reps", { exact: true });
  const rows = page.getByRole("button", { name: /^Edit set / });
  const submit = () => form.locator("button[type=submit]").click();
  return {
    form,
    load,
    reps,
    submit,
    async send(weight: string, count: string) {
      await page.locator('main [id$=":add"]').click();
      await load.fill(weight);
      await reps.fill(count);
      await submit();
    },
    async offered(weight: string, count: string, failures: number) {
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: "No connection" })).toHaveCount(failures);
      await expect(load, "offered again").toHaveValue(weight);
      await expect(reps, "offered again").toHaveValue(count);
    },
    async holds(count: number) {
      await expect(form, "nothing left to send").toHaveCount(0);
      await expect(rows.last()).toBeEnabled();
      await expect.soft(rows, "sets on the screen").toHaveCount(count);
      await page.reload({ waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      await page.waitForTimeout(500);
      await expect(rows, "sets after a reload").toHaveCount(count);
      await expect(form, "nothing left to send after a reload").toHaveCount(0);
    },
  };
}

test("F-260 a set whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withLift(page, ["answer lost"], async ({ send, offered, submit, holds }) => {
    await send("112", "4");
    await offered("112", "4", 1);
    await submit();
    await expect.soft(page.getByText("That set was already saved")).toBeVisible();
    await shot(page, "sent-again");
    await holds(1);
  });
});

test("F-260 a set is stored once when the answer is lost twice", async ({ page }) => {
  await withLift(page, ["answer lost", "answer lost"], async ({ send, offered, submit, holds }) => {
    await send("112", "4");
    await offered("112", "4", 1);
    await submit();
    await offered("112", "4", 2);
    await submit();
    await holds(1);
  });
});

test("F-260 a set whose answer was lost is stored once when it was changed and changed back", async ({ page }) => {
  await withLift(page, ["answer lost"], async ({ send, offered, reps, submit, holds }) => {
    await send("112", "4");
    await offered("112", "4", 1);
    await reps.fill("5");
    await reps.fill("4");
    await submit();
    await holds(1);
  });
});

test("F-260 a set that never arrived is stored beside an equal one that did", async ({ page }) => {
  await withLift(page, ["fails once released", "saved"], async ({ form, send, load, reps, release, submit, holds }) => {
    for (let n = 0; n < 2; n += 1) {
      await send("112", "4");
      await expect(form).toHaveCount(0);
    }
    release();
    await expect(page.getByRole("button", { name: "Edit set 1" })).toBeEnabled();
    await expect(load, "the one that failed").toHaveValue("112");
    await expect(reps, "the one that failed").toHaveValue("4");
    await submit();
    await holds(2);
  });
});

test("F-260 a set with other numbers is stored beside the one whose answer was lost", async ({ page }) => {
  await withLift(page, ["answer lost"], async ({ send, offered, reps, submit, holds }) => {
    await send("112", "4");
    await offered("112", "4", 1);
    await reps.fill("5");
    await submit();
    await holds(2);
  });
});

test("F-267 Finish session asks about a set that is not saved, and only then", async ({ page }) => {
  await withLift(page, ["answer lost"], async ({ form, load, reps, send, offered, submit }) => {
    const path = new URL(page.url()).pathname;
    const finish = page.getByRole("button", { name: "Finish session" });
    const question = page.getByRole("alertdialog", { name: "Finish without the set you typed?" });

    try {
      await send("112", "4");
      await offered("112", "4", 1);
      await reps.fill("5");
      await finish.press("Enter");
      await shot(page, "finish-session");
      await expect(question, "a set whose save failed").toBeVisible({ timeout: 5000 });
      await question.getByRole("button", { name: "Cancel" }).press("Enter");
      await expect(question).toHaveCount(0);
      await expect.soft(finish, "after Cancel").toBeFocused();
      await expect(load, "after Cancel").toHaveValue("112");
      await expect(reps, "after Cancel").toHaveValue("5");

      await submit();
      await expect(form).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Edit set 2" })).toBeEnabled();
      await finish.click();
      await expect(page, "once everything is saved").toHaveURL(/\/train$/);
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    } finally {
      // Finishing leaves the workout, and it is discarded from its own page.
      await page.goto(path, { waitUntil: "networkidle" });
    }
    await expect(page.getByRole("button", { name: "Done", exact: true })).toBeVisible();
  });
});

test("F-035 a half-typed set comes back until it is saved, and never over a set that has changed", async ({ page, browser }) => {
  const settled = async (target: Page, path: string) => {
    await target.goto(path, { waitUntil: "networkidle" });
    await target.locator("main:not([aria-busy])").waitFor();
    // The form opens after the first render, so give one that should stay away time to appear.
    await target.waitForTimeout(500);
  };
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  const path = new URL(page.url()).pathname;
  const form = page.locator("main form");
  const load = form.getByLabel(/^Load/);
  const reps = form.getByLabel("Reps", { exact: true });
  const addSet = page.getByRole("button", { name: "Add set" });
  const editSet = page.getByRole("button", { name: "Edit set 1" });
  try {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByPlaceholder("Search exercises").fill("barbell bench press");
    await page.getByRole("dialog").locator("li button").first().click();
    await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(1);

    await addSet.click();
    await load.fill("102.5");
    await reps.fill("5");
    await page.route("**/train/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await form.getByRole("button", { name: "Add set" }).click();
    await expect(page.locator("[data-sonner-toast]")).toBeVisible();
    await expect(load, "after a save that failed").toHaveValue("102.5");
    await expect(reps, "after a save that failed").toHaveValue("5");
    await page.unroute("**/train/*");
    await settled(page, path);
    await expect(form, "after a save that failed and a reload").toBeVisible();
    await expect(load, "after a save that failed and a reload").toHaveValue("102.5");
    await expect(reps, "after a save that failed and a reload").toHaveValue("5");

    await form.getByRole("button", { name: "Add set" }).click();
    await expect(editSet).toBeEnabled();
    await settled(page, path);
    await expect(form, "a saved set does not come back").toHaveCount(0);
    await expect(editSet).toHaveCount(1);

    await editSet.click();
    await reps.fill("9");
    await settled(page, path);
    await expect(reps, "a half-typed change").toHaveValue("9");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await settled(page, path);
    await expect(form, "a saved change does not come back").toHaveCount(0);

    await editSet.click();
    await reps.fill("11");
    const elsewhere = await browser.newContext();
    const other = await elsewhere.newPage();
    await settled(other, path);
    await other.getByRole("button", { name: "Edit set 1" }).click();
    await other.locator("main form").getByLabel("Reps", { exact: true }).fill("6");
    await other.locator("main form").getByRole("button", { name: "Save" }).click();
    await expect(other.locator("main form")).toBeHidden();
    await elsewhere.close();
    await settled(page, path);
    await expect(form, "the set was changed on another phone").toHaveCount(0);
    await editSet.click();
    await expect(reps, "the set as it is now").toHaveValue("6");

    await reps.fill("12");
    await page.getByRole("button", { name: "Finish session" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Finish", exact: true }).click();
    await expect(page).toHaveURL(/\/train$/);
    await settled(page, path);
    await expect(form, "finishing the session drops what was half typed").toHaveCount(0);
  } finally {
    await discardSession(page);
  }
});
