import { execFileSync } from "node:child_process";

const BASE = "origin/main";

/** R12: agent folders and skill files stay out of the public repo. */
export function agentFiles(paths) {
  return paths.filter((p) => /(^|\/)\.claude\/|(^|\/)skill\.md$/i.test(p));
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);

if (import.meta.main) {
  // Every commit counts, since a file deleted later still shows in public history.
  const committed = git("log", "--name-only", "--format=", `${BASE}..HEAD`);
  const staged = git("diff", "--cached", "--name-only");
  const found = [...new Set(agentFiles([...committed, ...staged]))];
  if (found.length) {
    console.error(`R12: agent files must stay out of the repo: ${found.join(", ")}`);
    process.exit(1);
  }
  console.log("guard: ok");
}
