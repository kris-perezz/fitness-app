// The shell of the CI steps: node scripts/fix/ci-shell.mjs <script file>
// GitHub shows logs only to people who are signed in, but annotations to everyone.
import { spawn } from "node:child_process";

const KEPT = 4000;

export function annotation(output) {
  const text = output.replace(/\u001b\[[\d;]*m/g, "").replaceAll("\r", "").trim().slice(-KEPT);
  return `::error title=End of the output::${text.replaceAll("%", "%25").replaceAll("\n", "%0A")}`;
}

if (import.meta.main) {
  const child = spawn("bash", ["-eo", "pipefail", process.argv[2]], { stdio: ["inherit", "pipe", "pipe"] });
  let output = "";
  for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    from.setEncoding("utf8").on("data", (text) => {
      to.write(text);
      output = (output + text).slice(-4 * KEPT);
    });
  }
  child.on("close", (code) => {
    if (code !== 0) console.log(`\n${annotation(output)}`);
    process.exitCode = code ?? 1;
  });
}
