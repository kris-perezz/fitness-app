const button = (name) => (page) => page.getByRole("button", { name }).first();
const dialog = (name) => (page) => page.getByRole("dialog", { name });
const dialogWith = (label) => (page) => page.getByRole("dialog").filter({ has: page.getByLabel(label) });

/**
 * The review's overlay names: the screen each opens on, what to press, and the area to measure.
 * The area is named by its content, so opening the wrong overlay stops the run instead of being counted.
 */
export const OVERLAYS = {
  addsheet: { on: "log", press: [button(/^Add food to/)], area: dialog(/^Add to/) },
  addsheetmenu: {
    on: "log",
    press: [button(/^Add food to/), button(/^Add to/)],
    area: (page) => page.getByRole("menu", { name: /^Add to/ }),
  },
  entrydrawer: {
    on: "log",
    press: [(page) => page.locator("main li button.text-left").first()],
    area: dialogWith("Day"),
  },
  foodsave: { on: "foods", press: [button("Add")], area: dialog("Save a food") },
  newrecipe: { on: "recipes", press: [button("New recipe")], area: dialog("New recipe") },
  addingredient: { on: "recipe", press: [button("Add ingredient")], area: dialog("Add ingredient") },
  deleterecipeconfirm: {
    on: "recipe",
    press: [button("Delete recipe")],
    area: (page) => page.getByRole("alertdialog"),
  },
  goalshint: {
    on: "goals",
    press: [(page) => page.locator("button:has(svg.lucide-info)").first()],
    area: (page) => page.locator("[data-slot=popover-content]"),
  },
  thememenu: {
    on: "goals",
    press: [button("Appearance")],
    area: (page) => page.getByRole("menu", { name: "Appearance" }),
  },
  whichday: { on: "train", press: [button("Past day")], area: dialog("Which day?") },
  // A day that has a weigh-in, because only that one offers Delete.
  weighin: { on: "progress", press: [button(/^Edit /)], area: dialogWith(/^Weight in/) },
  exercisepicker: { on: "workout", press: [button("Add exercise")], area: dialog("Add exercise") },
  setform: { on: "workout", press: [button("Add set")], area: (page) => page.locator("main form") },
};

/**
 * Pop-up messages, which the review never opened. Whoever opens this one must press `undo` before the page closes:
 * the delete is sent at that moment, too late for a blocked route to stop it.
 */
export const MESSAGES = {
  toast: {
    on: "progress",
    press: [
      button(/^Edit /),
      (page) => OVERLAYS.weighin.area(page).getByRole("button", { name: "Delete", exact: true }),
      // The pointer stays on the message, which stops it from closing after five seconds.
      (page) => page.locator("[data-sonner-toast] [data-title]"),
    ],
    area: (page) => page.locator("[data-sonner-toast]"),
    undo: (page) => page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }),
  },
};
