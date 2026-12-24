import { offlinePage } from "@/lib/offline-page";

// Made at build, so a deploy that changes the page changes this file, and browsers then fetch it anew.
export const dynamic = "force-static";

/**
 * The page is carried inside the worker and nothing is ever cached, so no account data can stay behind.
 * Only opening a page is touched: Server Actions and data requests must fail as they do without it.
 */
const WORKER = (page: string) => `
const PAGE = ${JSON.stringify(page)};

self.addEventListener("install", () => self.skipWaiting());

// Without preload, every page would wait for this worker to start before it is asked for.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.registration.navigationPreload?.enable());
});

async function load(event) {
  try {
    return (await event.preloadResponse) || (await fetch(event.request));
  } catch {
    return new Response(PAGE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate" && event.request.method === "GET") event.respondWith(load(event));
});
`;

export function GET() {
  return new Response(WORKER(offlinePage()), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
