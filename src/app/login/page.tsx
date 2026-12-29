"use client";

import { useEffect, useRef, useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { createClient } from "@/lib/supabase/client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authFault } from "@/lib/auth-fault";
import { safeNext } from "@/lib/next-path";
import { changeAndHandOn, useAnswerFocus } from "@/lib/return-focus";
import { PAGE_MARGIN } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Mode = "password" | "email" | "signup" | "reset";

/** Whatever Supabase or a link put in the address is not shown verbatim. */
const LINK_ERROR = "That link has expired or was already used. Send a new one.";

/** Where to go after signing in: the page that sent you here, or Food. */
function destination(): string {
  return safeNext(new URLSearchParams(location.search).get("next"));
}
type Status = "idle" | "working" | "sent";

const fieldLabel = "text-xs font-normal text-muted-foreground";
const quietButton = "h-auto min-h-11 w-full py-2 whitespace-normal text-muted-foreground";
const focusable = "rounded-lg outline-offset-4 outline-ring focus-visible:outline-3";

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  /** Which email is waiting to be opened, so the wait screen can name it. */
  const [sent, setSent] = useState<EmailOtpType>("email");
  const [next, setNext] = useState("/log");
  const title = useRef<HTMLHeadingElement>(null);
  const waiting = useAnswerFocus<HTMLParagraphElement>(status === "sent");

  // Supabase reports link failures in the fragment, which never reaches the
  // server. Read it here, then strip it so a refresh does not re-show it.
  //
  // This deliberately stays in an effect rather than moving to a render-time
  // read the way add-sheet.tsx does. That pattern works there because the value
  // comes from a prop, which exists on the server too. Here it comes from
  // `location`, and /login is prerendered -- so the build-time HTML carries no
  // error, and computing one during the first client render would disagree with
  // it and trip a hydration mismatch. One extra render on a page that renders
  // once is the cheaper of the two.
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.slice(1));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNext(destination());
    if (hash.get("error") || query.get("error")) {
      setError(LINK_ERROR);
      const keep = query.get("next");
      const clean = keep ? `${location.pathname}?next=${encodeURIComponent(keep)}` : location.pathname;
      // Later, because the router notices a changed address only once its own effects have run,
      // and until then it puts the old one back.
      const timer = setTimeout(() => history.replaceState(null, "", clean), 0);
      return () => clearTimeout(timer);
    }
  }, []);

  function fail(message: string) {
    setError(message);
    setStatus("idle");
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setStatus("working");
    setError("");

    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) return fail(authFault(error));
    // A full reload, not router.push(): the browser client has just written the
    // session cookie, and only a fresh document request makes the server read it
    // and render as the signed-in user. A client-side navigation would keep the
    // signed-out server state and bounce straight back off the middleware.
     
    location.assign(next);
  }

  /** Where a link in an email brings you back to, carrying `next` along. */
  const confirmUrl = (to: string) => `${location.origin}/auth/confirm?next=${encodeURIComponent(to)}`;

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    setStatus("working");
    setError("");

    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: confirmUrl("/reset-password"),
    });
    if (error) return fail(authFault(error));
    setSent("recovery");
    setStatus("sent");
  }

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("working");
    setError("");

    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: confirmUrl(next) },
    });
    if (error) return fail(authFault(error));
    setSent("email");
    setStatus("sent");
  }

  /**
   * Creating an account was previously only a SIDE EFFECT of asking for a link
   * -- signInWithOtp creates an unknown email by default -- so the one screen
   * that had to work for somebody who has never been here said "Sign in" and
   * offered no way in. This is that way.
   */
  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setStatus("working");
    setError("");

    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: confirmUrl(next) },
    });
    if (error) return fail(authFault(error));

    // A session here means the project confirms addresses on sight, so there is
    // nothing to wait for. Otherwise the address has to be confirmed first.
    if (data.session) {
       
      location.assign(next);
      return;
    }
    setSent("signup");
    setStatus("sent");
  }

  const busy = status === "working";

  return (
    <main className={cn(PAGE_MARGIN, "mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center")}>
      <h1 ref={title} tabIndex={-1} className={cn(focusable, "w-fit text-xl font-semibold tracking-tight")}>
        {mode === "signup" ? "Create an account" : mode === "reset" ? "Reset password" : "Sign in"}
      </h1>

      {status === "sent" ? (
        /* The link is the whole flow. A code entry box lived here too, and the
           built-in email sender cannot carry one: customising a template needs
           custom SMTP, so the box asked for six digits nothing ever sent. */
        <div className="mt-4 space-y-5">
          <p ref={waiting} tabIndex={-1} className={cn(focusable, "text-sm text-muted-foreground")}>
            {sent === "signup" ? "Confirm " : "Sent to "}
            <span className="text-foreground">{email}</span>.{" "}
            {sent === "recovery"
              ? "Open the link in that email to choose a new password."
              : "Open the link in that email to continue."}
          </p>

          <Button
            type="button"
            variant="ghost"
            className={quietButton}
            onClick={(e) =>
              changeAndHandOn(
                e.currentTarget,
                () => {
                  setStatus("idle");
                  setError("");
                },
                title.current,
              )
            }
          >
            Back
          </Button>
        </div>
      ) : (
        <form
          onSubmit={
            mode === "password"
              ? signInWithPassword
              : mode === "signup"
                ? signUp
                : mode === "reset"
                  ? sendReset
                  : sendLink
          }
          className="mt-4 space-y-5"
        >
          <Field>
            <FieldLabel htmlFor="email" className={fieldLabel}>
              Email
            </FieldLabel>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 text-base"
            />
          </Field>

          {(mode === "password" || mode === "signup") && (
            <Field>
              <FieldLabel htmlFor="password" className={fieldLabel}>
                Password
              </FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                // Supabase's own floor. Stated by the browser before the
                // round trip rather than as an error after it.
                minLength={mode === "signup" ? 6 : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 text-base"
              />
            </Field>
          )}

          {error && <Alert variant="destructive">{error}</Alert>}

          <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
            {busy
              ? "Working"
              : mode === "password"
                ? "Sign in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send reset link"
                    : "Send link"}
          </Button>

          <div className="space-y-1">
            {mode === "password" && (
              <Button
                type="button"
                variant="ghost"
                className={quietButton}
                onClick={(e) =>
                  changeAndHandOn(
                    e.currentTarget,
                    () => {
                      setMode("reset");
                      setError("");
                    },
                    title.current,
                  )
                }
              >
                Forgot password?
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              className={quietButton}
              onClick={() => {
                setMode(mode === "email" || mode === "reset" ? "password" : "email");
                setError("");
              }}
            >
              {mode === "email" || mode === "reset" ? "Use a password instead" : "Email me a link instead"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className={quietButton}
              onClick={() => {
                setMode(mode === "signup" ? "password" : "signup");
                setError("");
              }}
            >
              {mode === "signup" ? "I already have an account" : "Create an account"}
            </Button>
          </div>

          {mode === "signup" && (
            <p className="text-center text-xs text-muted-foreground">
              By creating an account you agree to the{" "}
              <ScreenLink href="/terms" className="underline underline-offset-4">
                Terms
              </ScreenLink>{" "}
              and{" "}
              <ScreenLink href="/privacy" className="underline underline-offset-4">
                Privacy Policy
              </ScreenLink>
              .
            </p>
          )}
        </form>
      )}
    </main>
  );
}
