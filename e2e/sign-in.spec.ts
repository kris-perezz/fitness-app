import { createClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "./test";
import { open, pressAndExpect } from "./press";
import { shot } from "./shots";

const EMAIL = "someone@example.test";
const PASSWORD = "local-only-password";
const NO_CONNECTION = "No connection. Try again.";
const BROKEN = "Something went wrong. Try again.";
const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";
const EXPIRED = "That link has expired or was already used. Send a new one.";

type Form = { path: string; enter?: string; submit: string; fields: Record<string, string> };

const SIGN_IN: Form = { path: "/login", submit: "Sign in", fields: { Email: EMAIL, Password: PASSWORD } };
const SIGN_UP: Form = { path: "/login", enter: "Create an account", submit: "Create account", fields: { Email: EMAIL, Password: PASSWORD } };
const RESET: Form = { path: "/login", enter: "Forgot password?", submit: "Send reset link", fields: { Email: EMAIL } };
const LINK: Form = { path: "/login", enter: "Email me a link instead", submit: "Send link", fields: { Email: EMAIL } };
const NEW_PASSWORD: Form = { path: "/reset-password", submit: "Save password", fields: { "New password": PASSWORD } };

/** Every answer is made up here, so no account is touched and no limit of the server is used up. */
async function answerWith(page: Page, answer: "nothing" | { status: number; code: string }) {
  await page.unroute("**/auth/v1/**");
  await page.route("**/auth/v1/**", (route) =>
    answer === "nothing"
      ? route.abort()
      : route.fulfill({
          status: answer.status,
          headers: { "access-control-allow-origin": "*" },
          json: { error_code: answer.code, msg: `raw words of the server: ${answer.code}` },
        }),
  );
}

async function fill(page: Page, { path, enter, fields }: Form) {
  await open(page, path);
  if (enter) await page.getByRole("button", { name: enter, exact: true }).click();
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
}

const submit = (page: Page, form: Form) => page.getByRole("button", { name: form.submit, exact: true }).click();

async function expectMessage(page: Page, form: Form, message: string, when: string) {
  await expect.soft(page.locator("main").getByRole("alert"), when).toHaveText(message, { timeout: 3000 });
  for (const [label, value] of Object.entries(form.fields)) {
    await expect.soft(page.getByLabel(label, { exact: true }), `${when}: ${label} stays`).toHaveValue(value, { timeout: 1000 });
  }
}

const ALWAYS = [
  ["no connection", "nothing", NO_CONNECTION],
  ["a broken server", { status: 500, code: "unexpected_failure" }, BROKEN],
  ["too many emails", { status: 429, code: "over_email_send_rate_limit" }, TOO_MANY],
  ["too many requests", { status: 429, code: "over_request_rate_limit" }, TOO_MANY],
] as const;

async function expectPlainWords(page: Page, name: string, form: Form) {
  await fill(page, form);
  for (const [when, answer, message] of ALWAYS) {
    await answerWith(page, answer);
    await submit(page, form);
    await expectMessage(page, form, message, when);
    if (answer === "nothing") await shot(page, `${name}-no-connection`);
  }
}

const FORMS = { "signing in": SIGN_IN, "creating an account": SIGN_UP, "resetting a password": RESET, "asking for a link": LINK };

/** Lets the server say yes to everything, as if a mail had gone out. */
const acceptAll = (page: Page) =>
  page.route("**/auth/v1/**", (route) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, json: {} }));

/** Buttons lower than a thumb needs, and those whose words leave the button or the screen. */
function faultsInButtons(main: Element) {
  return [...main.querySelectorAll("button")].flatMap((button) => {
    const box = button.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(button);
    const { left, right, top, bottom } = words.getBoundingClientRect();
    const faults: string[] = [];
    if (box.height < 44) faults.push(`${button.textContent} is ${box.height} px tall`);
    if (left < box.left || right > box.right || top < box.top || bottom > box.bottom) faults.push(`${button.textContent} spills its words`);
    if (box.left < 0 || box.right > document.documentElement.clientWidth) faults.push(`${button.textContent} leaves the screen`);
    return faults;
  });
}

async function expectGoodButtons(page: Page, view: string) {
  for (const [width, percent] of [[390, 100], [320, 100], [390, 200], [360, 200], [320, 200]]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
    // A button animates its size.
    await page.waitForTimeout(300);
    const main = page.locator("main");
    expect.soft(await main.getByRole("button").count(), `${view}: buttons`).toBeGreaterThan(0);
    expect.soft(await main.evaluate(faultsInButtons), `${view} at ${width} px and ${percent}% text`).toEqual([]);
    if (["390-100", "320-200"].includes(`${width}-${percent}`)) await shot(page, `${view}-${width}-${percent}`);
  }
}

test("F-183 choosing a new password says in plain words what went wrong and keeps what was typed", async ({ page }) => {
  await expectPlainWords(page, "new-password", NEW_PASSWORD);
  await answerWith(page, { status: 422, code: "same_password" });
  await submit(page, NEW_PASSWORD);
  await expectMessage(page, NEW_PASSWORD, "New password must be different from the old one.", "the old password");
  await answerWith(page, { status: 422, code: "weak_password" });
  await submit(page, NEW_PASSWORD);
  await expectMessage(page, NEW_PASSWORD, "That password is too weak. Choose a longer one.", "a weak password");
});

test("F-183 choosing a new password after the login ran out leads to where a new link can be sent", async ({ page }) => {
  await fill(page, NEW_PASSWORD);
  await page.context().clearCookies();
  await submit(page, NEW_PASSWORD);
  await expect.soft(page).toHaveURL(/\/login(\?|$)/, { timeout: 5000 });
  await expect.soft(page.locator("main").getByRole("alert")).toHaveText(EXPIRED, { timeout: 1000 });
  await shot(page, "login-ran-out");
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const [name, form] of Object.entries({ "signing in": SIGN_IN, "creating an account": SIGN_UP, "resetting a password": RESET, "asking for a link": LINK })) {
    test(`F-183 ${name} says in plain words what went wrong and keeps what was typed`, async ({ page }) => {
      await expectPlainWords(page, name.replaceAll(" ", "-"), form);
      await answerWith(page, { status: 400, code: "email_address_invalid" });
      await submit(page, form);
      await expectMessage(page, form, "Check the email address.", "an address that cannot exist");
    });
  }

  for (const [name, form] of Object.entries(FORMS)) {
    test(`F-273 every button of ${name} is 44 px tall and holds its words at large text`, async ({ page }) => {
      await fill(page, form);
      const view = name.replaceAll(" ", "-");
      await expectGoodButtons(page, view);
      if (form === SIGN_IN) return;
      await acceptAll(page);
      await submit(page, form);
      await page.getByRole("button", { name: "Back", exact: true }).waitFor();
      await expectGoodButtons(page, `${view}-sent`);
    });
  }

  test("F-274 Forgot password? moves the focus to the title of what came", async ({ page }) => {
    await open(page, "/login");
    const title = page.getByRole("heading", { name: "Reset password", exact: true });
    await pressAndExpect(page, page.getByRole("button", { name: "Forgot password?" }), "the title", title);
    await shot(page, "forgot-password");
    await page.keyboard.press("Tab");
    await expect.soft(page.getByLabel("Email"), "Tab goes on to the first field").toBeFocused({ timeout: 1000 });
  });

  for (const [form, title, words] of [
    [SIGN_UP, "Create an account", `Confirm ${EMAIL}. Open the link in that email to continue.`],
    [RESET, "Reset password", `Sent to ${EMAIL}. Open the link in that email to choose a new password.`],
    [LINK, "Sign in", `Sent to ${EMAIL}. Open the link in that email to continue.`],
  ] as const) {
    test(`F-274 ${form.submit} moves the focus to what came, and Back to the title`, async ({ page }) => {
      await fill(page, form);
      await acceptAll(page);
      const back = page.getByRole("button", { name: "Back", exact: true });
      const focused = page.locator("main :focus");
      for (const how of ["key", "tap"]) {
        const send = page.getByRole("button", { name: form.submit, exact: true });
        if (how === "key") await send.press("Enter");
        else await send.click();
        await back.waitFor();
        await expect.soft(focused, `${how}: what came`).toHaveText(words, { timeout: 1000 });
        if (how === "key") await shot(page, `${form.submit.toLowerCase().replaceAll(" ", "-")}-sent`);
        if (how === "key") await back.press("Enter");
        else await back.click();
        await expect.soft(page.getByRole("heading", { name: title, exact: true }), `${how}: the title`).toBeFocused({ timeout: 1000 });
      }
    });
  }

  test("F-274 a button that only changes its words keeps the focus", async ({ page }) => {
    await open(page, "/login");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await pressAndExpect(page, button("Email me a link instead"), "asking for a link", button("Use a password instead"));
    await pressAndExpect(page, button("Use a password instead"), "back to the password", button("Email me a link instead"));
    await pressAndExpect(page, button("Create an account"), "creating an account", button("I already have an account"));
    await pressAndExpect(page, button("I already have an account"), "back to signing in", button("Create an account"));
  });

  for (const [name, from, address] of [
    ["a link that no longer works", "/auth/confirm?token_hash=used&type=recovery", "/login"],
    ["an error in the address", "/login?error=link&next=%2Ftrain", "/login?next=%2Ftrain"],
    ["an error behind the address", "/login?next=%2Ftrain#error=access_denied", "/login?next=%2Ftrain"],
  ]) {
    test(`F-275 the message about ${name} is gone after a reload`, async ({ page }) => {
      await open(page, from);
      const message = page.locator("main").getByRole("alert");
      await expect(message).toHaveText(EXPIRED);
      // The router writes the address too, a moment after the page.
      await page.waitForTimeout(1000);
      const { pathname, search, hash } = new URL(page.url());
      expect.soft(pathname + search + hash, "the address").toBe(address);
      await expect.soft(message, "the message stays until then").toHaveText(EXPIRED);

      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
      await expect.soft(message, "after a reload").toHaveCount(0);
      await shot(page, `${name.replaceAll(" ", "-")}-reloaded`);
    });
  }

  test("F-183 signing in says when the password is wrong or the address is not confirmed", async ({ page }) => {
    await fill(page, SIGN_IN);
    // The server's own answer, because nobody has this address.
    await submit(page, SIGN_IN);
    await expectMessage(page, SIGN_IN, "Wrong email or password.", "a wrong password");
    await answerWith(page, { status: 400, code: "email_not_confirmed" });
    await submit(page, SIGN_IN);
    await expectMessage(page, SIGN_IN, "Open the link in the email we sent to confirm your address first.", "not confirmed");
  });

  test("F-183 creating an account says when the address has one", async ({ page }) => {
    const taken = { ...SIGN_UP, fields: { Email: process.env.TEST_EMAIL!, Password: "not-the-password" } };
    await fill(page, taken);
    await submit(page, taken);
    await expectMessage(page, taken, "That email already has an account. Sign in instead.", "a taken address");
    await shot(page, "taken");
  });

  test("F-183 the link of a password reset works once and leads to a new password", async ({ page }) => {
    const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
    const email = `e2e-reset-${Date.now()}@example.test`;
    const { data, error } = await auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (error) throw error;
    try {
      // The local stack sends no mail, so this is the link the mail would hold.
      const link = await auth.admin.generateLink({ type: "recovery", email });
      const address = `/auth/confirm?token_hash=${link.data.properties!.hashed_token}&type=recovery`;
      await page.goto(address, { waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/reset-password$/);
      await page.getByLabel("New password").fill("another-password");
      await submit(page, NEW_PASSWORD);
      await page.waitForURL("**/log");

      await page.context().clearCookies();
      await page.goto(address, { waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/login(\?|$)/);
      await expect(page.locator("main").getByRole("alert")).toHaveText(EXPIRED);
      const again = { ...SIGN_IN, fields: { Email: email, Password: "another-password" } };
      await fill(page, again);
      await submit(page, again);
      await page.waitForURL("**/log");
    } finally {
      await auth.admin.deleteUser(data.user.id);
    }
  });
});
