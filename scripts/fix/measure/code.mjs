import ts from "typescript";

// The theme's variables do not exist here: generated images, the manifest, and the page shown when the layout itself failed.
const NO_THEME = new Set([
  "src/app/apple-icon.tsx",
  "src/app/global-error.tsx",
  "src/app/icon.tsx",
  "src/app/manifest.ts",
  "src/app/pwa-icon/route.tsx",
  "src/lib/dumbbell-icon.tsx",
]);
const REGISTRY = "src/components/ui/";

const HUES =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const PAINTED = "bg|text|border(?:-[trblxyse])?|ring|outline|fill|stroke|from|via|to|shadow|divide|accent|caret|decoration|placeholder";
const SIZED =
  "(?:min-|max-)?[wh]|size|basis|p[trblxyse]?|m[trblxyse]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|start|end|translate-[xy]|scroll-[pm][trblxyse]?";
export const LENGTH = String.raw`\[-?[\d.]+(?:px|rem|em)\]`;
const COLOUR = [
  String.raw`#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b`,
  String.raw`\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(`,
  String.raw`(?<=^|[\s:!])(?:${PAINTED})-(?:black|white|(?:${HUES})-\d+)(?![\w-])`,
].join("|");
/** A class at the start of the text, after a space, or after a variant such as `md:`. */
export const className = (pattern) => new RegExp(String.raw`(?<=^|[\s:!])-?(?:${pattern})`, "g");

export const TEXT_RULES = {
  "COD-01": new RegExp(COLOUR, "gi"),
  "COD-02": className(`(?:${SIZED})-${LENGTH}`),
  "COD-03": className(`text-${LENGTH}`),
  "COD-06": className(String.raw`(?:rounded(?:-[a-z]+)?|(?:drop-|inset-)?shadow)-\[[^\]\s]+\]`),
};

const isText = (node) =>
  ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);

/** The browser reads theme-color before any stylesheet, so it cannot be a variable. */
function isThemeColor(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isPropertyAssignment(n) && n.name.getText() === "themeColor") return true;
  }
  return false;
}

/** The comment on the line itself, plus the block right above it. */
function commentBeside(lines, index) {
  const found = [lines[index].match(/\/\/.*|\/\*.*/)?.[0] ?? ""];
  for (let i = index - 1; i >= 0 && /^\s*(\/\/|\{?\/\*|\*)/.test(lines[i]); i--) found.push(lines[i]);
  return found.join("\n");
}

function givesReason(what, comment) {
  const number = what.match(/[\d.]+/)[0].replace(".", String.raw`\.`);
  return new RegExp(String.raw`(?<![\d.])${number}(?![\d.]*\d)`).test(comment);
}

/** A literal, a CONSTANT, or a template made only of those. */
function isStatic(value) {
  if (ts.isIdentifier(value)) return /^[A-Z][A-Z\d_]*$/.test(value.text);
  if (ts.isPrefixUnaryExpression(value)) return isStatic(value.operand);
  if (ts.isTemplateExpression(value)) return value.templateSpans.every((span) => isStatic(span.expression));
  return ts.isStringLiteralLike(value) || ts.isNumericLiteral(value);
}

function staticStyles(attribute) {
  let value = attribute.initializer?.expression;
  while (value && (ts.isAsExpression(value) || ts.isParenthesizedExpression(value))) value = value.expression;
  if (!value || !ts.isObjectLiteralExpression(value)) return [];
  // Setting a variable hands a value to a class, which is how the class stays the one that styles.
  return value.properties
    .filter((p) => ts.isPropertyAssignment(p) && isStatic(p.initializer))
    .map((p) => p.name.text)
    .filter((name) => !name.startsWith("--"));
}

/** `{ rule: [{ where, what }] }` for `{ path: source }`. Works on parsed code, so comments never count. */
export function scanCode(sources, textRules = TEXT_RULES) {
  const found = Object.fromEntries([...Object.keys(textRules), "COD-09"].map((rule) => [rule, []]));
  for (const [path, source] of Object.entries(sources)) {
    if (NO_THEME.has(path)) continue;
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
    const lines = source.split("\n");
    const add = (rule, position, what) => {
      const line = file.getLineAndCharacterOfPosition(position).line;
      if (rule === "COD-02" && givesReason(what, commentBeside(lines, line))) return;
      found[rule].push({ where: `${path}:${line + 1}`, what });
    };
    const visit = (node) => {
      if (isText(node)) {
        const start = node.getStart() + 1;
        for (const [rule, pattern] of Object.entries(textRules)) {
          if (rule === "COD-01" && isThemeColor(node)) continue;
          for (const match of node.text.matchAll(pattern)) add(rule, start + match.index, match[0]);
        }
      } else if (ts.isJsxAttribute(node) && node.name.getText() === "style") {
        const names = staticStyles(node);
        if (names.length) add("COD-09", node.getStart(), names.join(", "));
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return found;
}

/** `{ rule: { app, registry } }`. Code is shared by many screens, so it is counted where it is written. */
export function countCode(sources) {
  return Object.fromEntries(
    Object.entries(scanCode(sources)).map(([rule, hits]) => {
      const registry = hits.filter((hit) => hit.where.startsWith(REGISTRY)).length;
      return [rule, { app: hits.length - registry, registry }];
    }),
  );
}
