import assert from "node:assert/strict";
import { test } from "node:test";

const load = () => import("./guard.mjs");

test("anything in a .claude folder and any skill file is refused", async () => {
  const { agentFiles } = await load();
  const bad = [
    ".claude/settings.json",
    ".claude/skills/commit/SKILL.md",
    "docs/.claude/notes.md",
    "docs/fix/SKILL.md",
    ".CLAUDE/settings.json",
  ];
  assert.deepEqual(agentFiles([...bad, "src/app/page.tsx"]), bad);
});

test("ordinary files that only look similar are allowed", async () => {
  const { agentFiles } = await load();
  assert.deepEqual(agentFiles(["AGENTS.md", "docs/claude.md", "src/claude/x.ts", "src/skill.ts", ""]), []);
});
