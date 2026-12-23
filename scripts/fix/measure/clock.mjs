// Preloaded into the app server so its "today" is the seeded day: FROZEN_NOW=<iso> node --import <this file> ...
import { freezeDate } from "./freeze.mjs";

const frozen = Date.parse(process.env.FROZEN_NOW ?? "");
if (Number.isNaN(frozen)) throw new Error("FROZEN_NOW must be a valid time");
freezeDate(frozen);
