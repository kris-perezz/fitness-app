let pressing = false;
const waiting = new Set<() => void>();

function landed() {
  // The click follows the release, and must still find its button where it was.
  setTimeout(() => {
    pressing = false;
    const due = [...waiting];
    waiting.clear();
    due.forEach((run) => run());
  });
}

if (typeof window !== "undefined") {
  // A tap sends these too, and like a mouse it moves the focus between the two.
  window.addEventListener("mousedown", () => (pressing = true), { capture: true });
  // Dragging something or opening a menu can swallow the release.
  for (const end of ["mouseup", "dragend", "contextmenu"]) window.addEventListener(end, landed, { capture: true });
}

/**
 * Runs what moves the page: at once, or as soon as the press under way has landed. A button that moves
 * under a press misses it, and leaving a field is usually the start of one.
 */
export function afterPress(run: () => void): () => void {
  if (!pressing) {
    run();
    return () => {};
  }
  waiting.add(run);
  return () => waiting.delete(run);
}
