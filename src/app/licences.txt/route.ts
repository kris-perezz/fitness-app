import { readFileSync } from "node:fs";
import { join } from "node:path";

export const dynamic = "force-static";

/** The icons' licence asks to come with every copy, and the built app holds none of the package's own comments. */
export function GET() {
  return new Response(readFileSync(join(process.cwd(), "src/lib/licences/lucide.txt"), "utf8"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
