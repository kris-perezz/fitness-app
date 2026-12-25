import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

function reason(error: unknown): string {
  // Trying again cannot help: this page's code calls an action the new deploy no longer has.
  if (unstable_isUnrecognizedActionError(error)) return "The app was updated. Reload to continue.";
  // Every browser reports a request that got no answer as a TypeError.
  if (error instanceof TypeError || !navigator.onLine) return "No connection. Try again.";
  return "Something went wrong. Try again.";
}

/**
 * A server action throws when it never reached the server, or broke there.
 * Reported as a failed result, the same shape every action already returns,
 * so the caller's error path keeps the form open instead of the screen going
 * to the error boundary with what was typed.
 */
export function reach<T>(call: Promise<T>): Promise<T> {
  return call.catch((error: unknown) => {
    // An action that redirects has worked, and the router needs to hear of it.
    unstable_rethrow(error);
    console.error(error);
    const message = reason(error);
    // Actions name their failure in three ways, and the cast hides a missing one.
    return { error: message, source: "error", status: "error", message } as T;
  });
}

/**
 * POST JSON to one of this app's own routes. A failure comes back as an error
 * result, like `reach`; an abort the caller asked for comes back as null,
 * which the caller ignores.
 */
export async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    return (await res.json()) as T;
  } catch (error) {
    if (signal?.aborted) return null;
    console.error(error);
    return { status: "error", message: reason(error) } as T;
  }
}
