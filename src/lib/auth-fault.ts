import type { AuthError } from "@supabase/supabase-js";

const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";
const BAD_EMAIL = "Check the email address.";

const WORDS: Record<string, string> = {
  invalid_credentials: "Wrong email or password.",
  email_not_confirmed: "Open the link in the email we sent to confirm your address first.",
  user_already_exists: "That email already has an account. Sign in instead.",
  email_exists: "That email already has an account. Sign in instead.",
  email_address_invalid: BAD_EMAIL,
  // The forms check everything else themselves, so an address is all that can be malformed.
  validation_failed: BAD_EMAIL,
  weak_password: "That password is too weak. Choose a longer one.",
  same_password: "New password must be different from the old one.",
  over_email_send_rate_limit: TOO_MANY,
  over_request_rate_limit: TOO_MANY,
};

/** What to tell somebody whose request to Supabase Auth failed. Its own words are never shown. */
export function authFault(error: AuthError): string {
  // The client gives a request that got no answer the status 0.
  if ((error.name === "AuthRetryableFetchError" && !error.status) || !navigator.onLine) {
    return "No connection. Try again.";
  }
  const words = error.code && WORDS[error.code];
  if (words) return words;
  console.error(error);
  return "Something went wrong. Try again.";
}
