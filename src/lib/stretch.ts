"use client";

import { useCallback, useRef, useState } from "react";
import { reach } from "@/lib/reach";
import { changeAndHandOn } from "@/lib/return-focus";

export type Stretch = ReturnType<typeof useStretch>;

/**
 * Loads the next stretch of a screen that holds a window of days, one at a time.
 *
 * A failure is kept, because a day that did not load looks just like an empty
 * one. The screen's effect must depend on `attempt`, which is how `retry` runs
 * it again.
 */
export function useStretch() {
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(
    <T extends { error: string | null }>(call: () => Promise<T>, add: (res: T) => void) => {
      if (busy.current) return;
      busy.current = true;
      void reach(call())
        .then((res) => {
          if (res.error) return setError(res.error);
          // What arrives takes the place of the button that asked for it.
          changeAndHandOn(document.activeElement ?? document.body, () => {
            setError(null);
            add(res);
          });
        })
        // Even if `add` throws, or every later stretch would be skipped.
        .finally(() => {
          busy.current = false;
          setRetrying(false);
        });
    },
    [],
  );

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  }, []);

  return { load, retry, retrying, error, attempt };
}
