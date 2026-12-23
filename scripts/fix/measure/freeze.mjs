/**
 * Makes `new Date()` always give one moment, in Node or in a page. Sent into pages as text, so it may use nothing from outside.
 * Date.now() stays real: Supabase checks token expiry with it, and sign-in would fail otherwise.
 */
export function freezeDate(moment) {
  globalThis.Date = new Proxy(Date, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [moment], newTarget),
    apply: (target) => new target(moment).toString(),
  });
}
