"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authFault } from "@/lib/auth-fault";
import { PAGE_MARGIN } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Reached from the reset email, already signed in by /auth/confirm. */
export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setWorking(true);
    setError("");
    const { error } = await createClient().auth.updateUser({ password });
    // Without a login no try can work, so on to where a new link is sent.
    if (error?.name === "AuthSessionMissingError" && navigator.onLine) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      return location.assign("/login?error=link");
    }
    if (error) {
      setError(authFault(error));
      setWorking(false);
      return;
    }
    // A full load, like sign-in: the server has to read the refreshed session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/log");
  }

  return (
    <main className={cn(PAGE_MARGIN, "mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center")}>
      <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>
      <form onSubmit={save} className="mt-4 space-y-5">
        <Field>
          <FieldLabel htmlFor="password" className="text-xs font-normal text-muted-foreground">
            New password
          </FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 text-base"
          />
        </Field>
        {error && <Alert variant="destructive">{error}</Alert>}
        <Button type="submit" className="h-12 w-full text-base" disabled={working}>
          {working ? "Saving" : "Save password"}
        </Button>
      </form>
    </main>
  );
}
