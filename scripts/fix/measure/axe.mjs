/** Runs in the page with axe loaded. Every place on the whole page that breaks WCAG 2.2 A or AA, and whether it is in the area. */
export async function collectViolations(area) {
  const { violations, passes } = await axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    // axe files a dialog without a name under best practice, but WCAG 4.1.2 asks for the name.
    rules: { "aria-dialog-name": { enabled: true } },
    elementRef: true,
  });
  if (!passes.length) throw new Error("axe checked nothing");
  return violations.flatMap(({ id, impact, nodes }) =>
    nodes.map(({ element, target }) => ({ rule: id, impact, target: target.join(" "), inside: area.contains(element) })),
  );
}

/** The screen behind an overlay is counted on its own, but only the overlay hides that screen from screen readers. */
export const violationsIn = (found) => found.filter(({ inside, rule }) => inside || rule === "aria-hidden-focus");
