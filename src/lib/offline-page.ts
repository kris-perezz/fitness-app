import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The three palettes, taken from the stylesheet so that this page cannot drift from the app. */
function palettes() {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [":root", ".dark", ".strawberry-matcha"]
    .map((name) => {
      const block = css.match(new RegExp(`^${name.replace(".", "\\.")} \\{[^}]*\\}`, "m"));
      if (!block) throw new Error(`globals.css has no ${name} palette`);
      return block[0].replace(/\s+/g, " ");
    })
    .join("\n");
}

const STYLE = `
* { box-sizing: border-box; margin: 0; }
body {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem;
  min-height: 100dvh;
  padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
  background: var(--background); color: var(--foreground);
  font: 1rem/1.5 ui-sans-serif, system-ui, sans-serif; text-align: center;
}
h1 { font-size: 1rem; font-weight: 500; }
p { color: var(--muted-foreground); }
button {
  min-height: max(2.75rem, 44px); padding: 0.5rem 1rem;
  border: 0; border-radius: var(--radius);
  background: var(--primary); color: var(--primary-foreground);
  font: inherit; font-weight: 500; cursor: pointer;
}
button:focus-visible { outline: 0.1875rem solid var(--ring); outline-offset: 0.125rem; }
`;

// The theme is where next-themes keeps it. Storage can be blocked, and the page must still show.
const THEME = `
var theme;
try { theme = localStorage.getItem("theme"); } catch (e) {}
if (theme !== "light" && theme !== "strawberry-matcha" && (theme === "dark" || matchMedia("(prefers-color-scheme: dark)").matches)) theme = "dark";
if (theme === "dark" || theme === "strawberry-matcha") document.documentElement.classList.add(theme);
document.documentElement.style.colorScheme = theme === "dark" ? "dark" : "light";
document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--theme-color").trim();
`;

const RETRY = `
function again() { location.reload(); }
document.querySelector("button").addEventListener("click", again);
addEventListener("online", again);
`;

/**
 * Shown when the browser cannot reach the app at all. The registry's Empty and Button need React and
 * the app's stylesheet, and neither loads then, so this is one document that asks for nothing else.
 */
export function offlinePage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="">
<title>Couldn't load this page · Jacked AF</title>
<style>
${palettes()}
${STYLE}</style>
<script>${THEME}</script>
</head>
<body>
<main>
<h1>Couldn't load this page</h1>
<p>Check your connection and try again.</p>
</main>
<button type="button">Try again</button>
<script>${RETRY}</script>
</body>
</html>`;
}
