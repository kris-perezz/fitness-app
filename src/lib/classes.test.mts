import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { __unstable__loadDesignSystem } from "@tailwindcss/node";
import ts from "typescript";

// Names other code looks for; they style nothing themselves.
const HOOKS = /^(?:(?:group|peer)(?:\/[\w-]+)?|toaster|cn-toast)$/;

const styles = readFileSync("src/app/globals.css", "utf8");
const written = new Set([...styles.matchAll(/\.([a-z][\w-]*)/gi)].map(([, name]) => name));
const design = await __unstable__loadDesignSystem(styles, { base: resolve("src/app") });

function unknown(names: string[]) {
  const css = design.candidatesToCss(names);
  return names.filter((name, i) => css[i] === null && !written.has(name) && !HOOKS.test(name));
}

/** True where a string can only hold classes: a className, or an argument of cn() or cva(). */
function holdsClasses(node: ts.Node): boolean {
  for (let at = node; at.parent; at = at.parent) {
    const { parent } = at;
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken && parent.operatorToken.kind !== ts.SyntaxKind.QuestionQuestionToken) return false;
    if (ts.isElementAccessExpression(parent) || (ts.isConditionalExpression(parent) && parent.condition === at)) return false;
    if (ts.isPropertyAssignment(parent) && (parent.name === at || parent.name.getText() === "defaultVariants")) return false;
    if (ts.isJsxAttribute(parent)) return /className$/i.test(parent.name.getText());
    if (ts.isCallExpression(parent)) return /^(?:cn|cva)$/.test(parent.expression.getText());
  }
  return false;
}

function missingIn(file: string, text: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      const names = node.text.split(/\s+/).filter(Boolean);
      const missing = unknown(names);
      // Class lists kept in a constant are told from prose by most of their words being classes.
      if (holdsClasses(node) || (names.length > 1 && missing.length * 2 < names.length)) {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        found.push(...missing.map((name) => `${file}:${line} ${name}`));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

test("F-013 every class name in the app exists in the stylesheet", () => {
  const glued = missingIn("glued.tsx", 'const a = <p className="flex ring-1ring-foreground/10" />;');
  assert.deepEqual(glued, ["glued.tsx:1 ring-1ring-foreground/10"]);

  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => `src/${file.replaceAll("\\", "/")}`);
  assert.deepEqual(files.flatMap((file) => missingIn(file, readFileSync(file, "utf8"))), []);
});
