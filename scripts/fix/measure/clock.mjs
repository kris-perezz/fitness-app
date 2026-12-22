// Preloaded into the app server so its "today" is the seeded day: FROZEN_NOW=<iso> node --import <this file> ...
const frozen = Date.parse(process.env.FROZEN_NOW ?? "");
if (Number.isNaN(frozen)) throw new Error("FROZEN_NOW must be a valid time");

// Only `new Date()` is frozen. Supabase checks token expiry with Date.now(), which must stay real for sign-in to work.
globalThis.Date = new Proxy(Date, {
  construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [frozen], newTarget),
  apply: (target) => new target(frozen).toString(),
});
