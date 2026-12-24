// Which review rows share one cause. `fail` and `gap` map a rule to screens; "*" takes the rest of that rule.
// Ids are written out because commits and tests name them: never renumber or reuse one.
// This file is public, so titles describe the app and never quote what the account holds.
export const CAUSES = [
  // Phase L: licence notice
  { id: "F-001", phase: "L", title: "Open Food Facts foods are shown without the licence notice or link", fail: { "LIC-06": "*", "TRU-06": "*" } },

  // Phase A: design tokens
  { id: "F-002", phase: "A", title: "Focus ring is drawn at half strength and stays under 3:1", fail: { "A11Y-03": "*", "COL-02": "*", "COL-07": "*" } },
  { id: "F-003", phase: "A", title: "Keyboard highlight in dropdown menus is 1.18:1 with no ring", fail: { "A11Y-03": "addsheetmenu thememenu", "COL-02": "addsheetmenu thememenu", "COL-07": "addsheetmenu thememenu" } },
  { id: "F-004", phase: "A", title: "Open Food Facts badge is amber, the colour of Fat, too faint in light, and unlike the other source badges", fail: { "A11Y-01": "foods", "COL-01": "foods addsheet", "COL-04": "foods addsheet", "VIS-03": "foods" } },
  { id: "F-005", phase: "A", title: "Calendar digits outside the month and on disabled days are too faint", fail: { "COL-01": "logmonth", "COL-07": "whichday" } },
  { id: "F-006", phase: "A", title: "Sign out is red, the colour kept for deleting and errors", fail: { "COL-04": "goals" } },
  { id: "F-190", phase: "A", title: "The month view's Calories ring is red, the colour kept for deleting and errors (Kristian must choose the new colour)", fail: { "COL-04": "logmonth" } },
  { id: "F-191", phase: "A", source: "gate 0", sev: "S4", title: "The frame-time test fails on 0.1 ms of timing noise", rules: "PRF-10", test: 'e2e/rules.spec.ts "P1-P3: opening the sheet on ${sheet.page} is smooth and fast"' },
  { id: "F-192", phase: "A", source: "critic A-1", sev: "S2", title: "Pop-up messages keep their library's own look: faint focus, fixed text size, values off the scales and a small Undo button", rules: "A11Y-03 A11Y-06 COL-02 COL-07 INT-01 LAY-01 SHP-01 TYP-01", screens: "progress", test: 'e2e/toast.spec.ts "F-192 a pop-up message and its Undo button show their focus at 3:1"; e2e/toast.spec.ts "F-192 a pop-up message keeps to the type, spacing and corner scales and grows with the text"; e2e/toast.spec.ts "F-192 Undo is at least 44 by 44 px, on screen, and brings the row back at ${textSize} text"' },
  { id: "F-193", phase: "A", source: "critic A-2", sev: "S2", title: "Amber text is too faint in the light and strawberry themes, on finished days and on the weigh-in warning", rules: "COL-01", screens: "log weighin", test: 'src/lib/theme-contrast.test.mts "F-193 amber text can be read in every theme"; e2e/contrast.spec.ts "F-193 a finished day that fell short can be read in every theme"; e2e/contrast.spec.ts "F-193 the question about an unlikely weight can be read in every theme"' },
  { id: "F-194", phase: "A", source: "critic A-2", sev: "S2", title: "Red text is too faint on the page colour in the light and strawberry themes", rules: "COL-01", screens: "entrydrawer", test: 'src/lib/theme-contrast.test.mts "F-194 red text can be read in every theme, on the page too"; e2e/contrast.spec.ts "F-194 Delete in the food detail can be read in every theme"; e2e/contrast.spec.ts "F-194 the error on the new-password page can be read on the strongest pink"; e2e/contrast.spec.ts "F-194 the error on the sign-in page can be read on the strongest pink"' },
  { id: "F-195", phase: "A", source: "critic A-2", sev: "S4", title: "In the strawberry theme, a secondary button's text gets too faint under a mouse", rules: "COL-01", screens: "log", test: 'src/lib/theme-contrast.test.mts "F-195 text on a secondary button can be read at rest and under a mouse"; e2e/contrast.spec.ts "F-195 a secondary button can be read under a mouse in every theme"' },
  { id: "F-196", phase: "A", source: "critic A-2", sev: "S2", title: "The edge of a text field, a select list or a switch that is off can hardly be seen", rules: "COL-02", screens: "foods goals recipe workout addsheet entrydrawer foodsave newrecipe addingredient weighin exercisepicker", test: 'src/lib/theme-contrast.test.mts "F-196 the edge of a field and a switch that is off stand out in every theme"; src/lib/theme-contrast.test.mts "F-196 the edge of a field stands out from the strongest pink behind the strawberry page"; e2e/field.spec.ts "F-196 the edge of every field on ${view} is seen at 3:1"; e2e/field.spec.ts "F-196 the edge of every field on the sign-in page is seen at 3:1"' },
  { id: "F-197", phase: "A", source: "critic A-3", sev: "S2", title: "Browser tests fail on any day after the last day of the test data, because they run on the real clock (tests only)", rules: "", test: 'e2e/clock.spec.ts "F-197 the server and the browser are on the last day of the test data"; e2e/clock.spec.ts "F-197 every browser spec uses the shared clock"' },
  { id: "F-199", phase: "A", source: "critic A-4", sev: "S3", title: "Red delete buttons lose their red under a mouse", rules: "COL-04", screens: "goals workout entrydrawer", test: 'e2e/contrast.spec.ts "F-199 the delete button of ${view} stays red and readable under a mouse"' },
  { id: "F-200", phase: "A", source: "critic A-4", sev: "S3", title: "In the strawberry theme, the text of a disabled main button is too faint", rules: "COL-07", screens: "goals recipe newrecipe addsheet exercisepicker", test: 'e2e/contrast.spec.ts "F-200 the disabled main button of ${view} can be read in every theme"' },
  { id: "F-201", phase: "A", source: "critic A-4", sev: "S3", title: "The empty part of the rate slider on Profile can hardly be seen", rules: "COL-02", screens: "goals", test: 'e2e/field.spec.ts "F-201 the rate slider shows how far it is filled and how far it can go in every theme"; e2e/field.spec.ts "F-196 the edge of every field on ${view} is seen at 3:1"' },
  { id: "F-007", phase: "A", title: "Spacing uses 6, 10 and 14 px, off the scale", fail: { "LAY-01": "*" } },
  { id: "F-008", phase: "A", title: "Cards sit closer together than their own padding", fail: { "LAY-06": "*" } },
  { id: "F-009", phase: "A", title: "Page margins differ: 8 px on app pages, 24 px on legal pages", fail: { "LAY-07": "*", "VIS-04": "privacy terms" } },
  { id: "F-010", phase: "A", title: "Calendar cards have only 4 to 8 px of padding", fail: { "VIS-04": "logmonth progress train" } },
  { id: "F-011", phase: "A", title: "Too many font sizes, some under 12 px, many fixed in px so they ignore large text", fail: { "TYP-01": "*", "TYP-02": "*", "COD-03": "*", "A11Y-06": "foods recipes trends privacy terms notfound" } },
  { id: "F-012", phase: "A", title: "Too many corner radii, and nested corners that do not match their parent", fail: { "SHP-01": "*", "SHP-02": "*", "COD-06": "addsheet entrydrawer foodsave addingredient weighin exercisepicker" } },
  { id: "F-013", phase: "A", title: "Cards have the strongest shadow, sheets and menus the weakest", fail: { "SHP-04": "*", "COD-06": "*" } },
  { id: "F-014", phase: "A", title: "Colours are hard-coded in the chart, slider and overlay components", fail: { "COD-01": "*" } },
  { id: "F-015", phase: "A", title: "Arbitrary pixel sizes in components without a reason", fail: { "COD-02": "*" } },
  { id: "F-016", phase: "A", title: "Fixed sizes are set through inline styles", fail: { "COD-09": "*" } },

  // Phase B: the proven bugs
  { id: "F-017", phase: "B", source: "bug B-01", sev: "S2", title: "Workout load and reps overlap at 200% text", fail: { "A11Y-06": "workout", "CNT-08": "workout" } },
  { id: "F-018", phase: "B", source: "bug B-02", sev: "S2", title: "Trends says the lighter bar is today, which is false in dark theme", fail: { "CNT-07": "trends", "COL-03": "trends" } },
  { id: "F-019", phase: "B", source: "bug B-03", sev: "S2", title: "The set form allows values the server rejects, and the server message is wrong", fail: { "FRM-05": "workout", "USA-05": "workout" } },
  { id: "F-020", phase: "B", source: "bug B-04", sev: "S2", title: "Overlays lose keyboard focus when closed, and two drawers never take it when opened", fail: { "A11Y-02": "*", "A11Y-03": "whichday", "COL-02": "whichday", "INT-08": "*" } },
  { id: "F-202", phase: "B", source: "critic B-1", sev: "S2", title: "A button that closes, hides or removes itself drops the keyboard focus: steps of the food sheets, the set form, the last Show more and Remove on a lift", rules: "A11Y-02", screens: "addsheet foodsave addingredient workout foods recipes progress train exercise", test: 'e2e/focus.spec.ts "F-202 the focus stays in ${view} on the way to ${step} and back, ${size} width"; e2e/focus.spec.ts "F-202 Cancel gives the focus back to ${name}, ${size} width"; e2e/show-more.spec.ts "F-202 the last Show more on ${view} hands the focus to the first new row"; e2e/train.spec.ts "F-202 the focus stays close by when a set is saved or deleted and when a lift is removed"' },
  { id: "F-021", phase: "B", source: "bug B-05", sev: "S2", title: "The month calendar is wider than 360 and 320 px phones", fail: { "A11Y-07": "logmonth", "LAY-02": "logmonth", "CHT-09": "logmonth" } },
  { id: "F-022", phase: "B", source: "bug B-06", sev: "S2", title: "Chart labels keep the chart library's grey, 3.12:1 in dark theme", fail: { "COL-01": "progress trends train exercise", "COL-05": "*" } },
  { id: "F-023", phase: "B", source: "bug B-07", sev: "S2", title: "Strawberry's green is too light for button text and green text", fail: { "COL-01": "log goals workout notfound entrydrawer whichday weighin" } },
  { id: "F-024", phase: "B", source: "bug B-08", sev: "S3", title: "Dropdown fields in Create an exercise are 32 px tall although the code asks for 44", rules: "INT-01", screens: "exercisepicker" },
  { id: "F-025", phase: "B", source: "bug B-09", sev: "S3", title: "Going back from a lift to Progress loses the scroll position", fail: { "NAV-08": "*" } },
  { id: "F-026", phase: "B", source: "bug B-10", sev: "S4", title: "The bottom navigation lacks the comment that explains why it is hand-written", fail: { "COD-04": "*" } },
  { id: "F-027", phase: "B", source: "bug B-11", sev: "S2", title: "From 00:00 to 04:00 the today ring marks a disabled day", fail: { "CNT-03": "logmonth progress train whichday" } },
  { id: "F-028", phase: "B", source: "bug B-12", sev: "S2", title: "Train grows wider than the phone at 200% text and pushes Past day off screen", fail: { "A11Y-06": "train whichday" } },
  { id: "F-029", phase: "B", source: "bug B-13", sev: "S2", title: "Which day? in phone landscape hides its only action button", fail: { "LAY-11": "*" } },
  { id: "F-203", phase: "B", source: "critic B-1", sev: "S3", title: "With 200% text on a phone on its side, Which day? hides its calendar", rules: "LAY-11 A11Y-06", screens: "whichday", test: 'e2e/large-text.spec.ts "F-203 Which day? shows its days at 200% text on a phone on its side"' },
  { id: "F-204", phase: "B", source: "critic B-1", sev: "S3", title: "With 200% text on a phone on its side, the lists in Create an exercise start above the screen and hide their first option", rules: "LAY-11 A11Y-06", screens: "exercisepicker", test: 'e2e/large-text.spec.ts "F-204 the lists in Create an exercise stay on screen at 200% text, ${width} × ${height}"' },
  { id: "F-030", phase: "B", source: "bug B-14", sev: "S2", title: "The month calendar hides weekdays at 200% text", fail: { "A11Y-06": "logmonth" } },
  { id: "F-031", phase: "B", source: "bug B-15", sev: "S2", title: "Recipe ingredient names cover their amount fields at 200% text", fail: { "A11Y-06": "recipe" } },
  { id: "F-032", phase: "B", source: "bug B-16", sev: "S4", title: "Show more draws a full box where one top line was meant", fail: { "VIS-08": "foods recipes progress exercise" } },

  // Phase C: offline
  { id: "F-033", phase: "C", title: "Nothing says the app is offline, and every control looks usable", fail: { "RES-01": "*", "USA-01": "log goals workout" } },
  { id: "F-034", phase: "C", title: "Opening a page offline shows the browser's error page", fail: { "RES-02": "*", "INT-05": "*" } },
  { id: "F-035", phase: "C", title: "A half-typed set is lost on reload", fail: { "RES-04": "*", "GYM-06": "*" } },

  // Phase C: form validation
  { id: "F-036", phase: "C", title: "No field shows an error beside it; errors are brief pop-ups or a silent reset", fail: { "FRM-04": "*", "USA-09": "recipe goals workout addsheet weighin" } },
  { id: "F-037", phase: "C", title: "Goal fields accept impossible values", fail: { "FRM-05": "goals" } },

  // Phase C: tap targets
  { id: "F-038", phase: "C", title: "Search fields and the add sheet's Close button are 32 px tall", fail: { "INT-01": "foods addsheet foodsave addingredient exercisepicker", "GYM-03": "exercisepicker" } },
  { id: "F-198", phase: "C", source: "critic A-3", sev: "S2", title: "In the steps of the add sheet, Back and Vitamins and minerals are 28 px tall and the grams field 32", rules: "INT-01", screens: "addsheet" },
  { id: "F-039", phase: "C", title: "Calendar days are 40 px and closer than 8 px", fail: { "INT-01": "train", "INT-02": "progress train", "GYM-03": "train" } },
  { id: "F-040", phase: "C", title: "Weigh-in rows look tappable but only the small number responds; pinned lift links are 20 px tall", fail: { "INT-01": "progress", "INT-03": "progress", "VIS-03": "progress" } },
  { id: "F-041", phase: "C", title: "Profile's slider handle, switches, unit buttons and footer links are too small to tap", fail: { "INT-01": "goals" } },
  { id: "F-042", phase: "C", title: "Set form buttons are 40 px and exercise name links 18 px tall, and Add set runs off screen at 200% text", fail: { "INT-01": "workout", "GYM-03": "workout" } },
  { id: "F-043", phase: "C", title: "Buttons in confirmations and on the 404 page are 32 px tall", fail: { "INT-01": "deleterecipeconfirm notfound" } },
  { id: "F-044", phase: "C", title: "Meal buttons in the entry drawer are 40 px tall", fail: { "INT-01": "entrydrawer" } },
  { id: "F-045", phase: "C", title: "Dropdown menu items are 28 px tall and touch each other", fail: { "INT-01": "thememenu", "INT-02": "thememenu" } },

  // Phase C: desktop layout
  { id: "F-046", phase: "C", title: "Desktop shows one widened phone column, and chart pages differ in width", fail: { "LAY-03": "*", "LAY-05": "*", "CHT-09": "log" } },
  { id: "F-047", phase: "C", title: "Load and reps of one set sit far apart on wide screens", fail: { "VIS-02": "workout", "VIS-08": "workout" } },
  { id: "F-048", phase: "C", title: "The Appearance menu stretches to the width of its row on desktop", fail: { "LAY-03": "thememenu", "VIS-04": "thememenu" } },
  { id: "F-049", phase: "C", title: "Picker dialogs keep full height on desktop and stay partly empty", fail: { "VIS-04": "addsheet foodsave addingredient exercisepicker" } },

  // Phase D: usability
  { id: "F-050", phase: "D", title: "The current theme is marked only by a slightly bolder word", fail: { "USA-01": "thememenu", "SHP-08": "thememenu", "TYP-05": "thememenu" } },
  { id: "F-051", phase: "D", title: "Food badges and search buttons show internal source names", fail: { "USA-02": "foods addsheet entrydrawer" } },
  { id: "F-052", phase: "D", title: "Strict mode and Adaptive expenditure are internal feature names", fail: { "USA-02": "goals" } },
  { id: "F-053", phase: "D", title: "One place is called Food, My foods and Foods", fail: { "USA-04": "foods", "CNT-09": "foods", "NAV-09": "foods" } },
  { id: "F-054", phase: "D", title: "Recipe amounts save by themselves while other fields wait for Save changes", fail: { "USA-04": "recipe" } },
  { id: "F-055", phase: "D", title: "Two segmented controls on Profile look different", fail: { "USA-04": "goals", "VIS-03": "goals" } },
  { id: "F-056", phase: "D", title: "The weigh-in button reads as a status and competes with the trend weight", fail: { "CNT-05": "progress", "USA-04": "progress", "VIS-01": "progress", "VIS-10": "progress" } },
  { id: "F-057", phase: "D", title: "Delete touches a safe button on the recipe, Profile, entry and weigh-in", fail: { "USA-05": "recipe goals entrydrawer weighin", "INT-02": "recipe goals entrydrawer", "VIS-10": "entrydrawer", "LAY-08": "entrydrawer" } },
  { id: "F-058", phase: "D", title: "The final Delete button in every confirmation looks like the normal main action", fail: { "INT-06": "*", "USA-05": "deleterecipeconfirm", "COL-04": "deleterecipeconfirm", "VIS-03": "recipe deleterecipeconfirm", "VIS-10": "deleterecipeconfirm" } },
  { id: "F-059", phase: "D", title: "Save a food and Add ingredient show no recent foods", fail: { "USA-06": "*" } },
  { id: "F-060", phase: "D", title: "Save a food opens on text about searching foods already saved", fail: { "CNT-07": "foodsave" } },
  { id: "F-061", phase: "D", title: "The same caption is repeated under both Trends charts", fail: { "USA-08": "*" } },
  { id: "F-062", phase: "D", title: "The 404 page says the page may have been deleted, even for a mistyped link", fail: { "USA-09": "notfound", "CNT-07": "notfound" } },
  { id: "F-063", phase: "D", title: "RIR, 1RM and trend weight are not explained", fail: { "USA-10": "*", "CNT-06": "*" } },
  { id: "F-064", phase: "D", title: "The daily log has 7 equal entry points", fail: { "USA-11": "*" } },
  { id: "F-065", phase: "D", title: "The Train tab's destination changes when a session is open", fail: { "USA-12": "*" } },
  { id: "F-066", phase: "D", title: "Drawers take 500 ms to open", fail: { "INT-09": "*", "USA-13": "addsheet entrydrawer foodsave newrecipe addingredient whichday weighin exercisepicker" } },
  { id: "F-067", phase: "D", title: "Recipe, workout and lift pages load behind placeholders that do not match them", fail: { "USA-13": "recipe workout exercise", "INT-04": "workout exercise" } },

  // Phase D: layout
  { id: "F-068", phase: "D", title: "Train is 2 px wider than a 320 px phone", fail: { "A11Y-07": "train whichday", "LAY-02": "whichday" } },
  { id: "F-069", phase: "D", title: "The bottom bar can cover the focused control", fail: { "LAY-09": "*" } },
  { id: "F-070", phase: "D", title: "Section headings start 1 px left of their rows, and a workout's table and Add set start 4 px right of the lift's name", fail: { "LAY-08": "log recipe trends" } },
  { id: "F-071", phase: "D", title: "Source badges drift a few pixels from row to row, and the Foods search field misses the card edge", fail: { "LAY-08": "foods addsheet" } },
  { id: "F-072", phase: "D", title: "Profile's title and values miss the card's edges, and Save sits far below the first field", fail: { "LAY-08": "goals", "VIS-08": "goals" } },
  { id: "F-073", phase: "D", title: "Recipe amount fields start at different positions", fail: { "VIS-08": "recipe" } },

  // Phase D: large text
  { id: "F-074", phase: "D", title: "The Food page's three tool buttons overflow at 200% text, and on a past day Today and Next day lie off screen", fail: { "A11Y-06": "log", "CNT-08": "log" } },
  { id: "F-075", phase: "D", title: "Profile's switches, unit buttons and Delete my account are cut off at 200% text", fail: { "A11Y-06": "goals" } },
  { id: "F-076", phase: "D", title: "Progress hides calendar columns and the last range button at 200% text", fail: { "A11Y-06": "progress" } },
  { id: "F-077", phase: "D", title: "The add sheet's buttons run off screen at 200% text, Upload in the label and describe steps included", fail: { "A11Y-06": "addsheet" } },
  { id: "F-078", phase: "D", title: "The entry drawer's Delete runs off screen at 200% text", fail: { "A11Y-06": "entrydrawer" } },
  { id: "F-079", phase: "D", title: "Info popovers are wider than the phone at 200% text", fail: { "A11Y-06": "goalshint" } },
  { id: "F-080", phase: "D", title: "Workout and lift titles are cut off at 200% text with no way to read them", fail: { "A11Y-06": "exercise", "TYP-10": "*" } },

  // Phase D: type
  { id: "F-081", phase: "D", title: "Legal text runs up to 101 characters per line", fail: { "TYP-03": "*" } },
  { id: "F-082", phase: "D", title: "Page titles have 5 styles, some weaker than the text under them", fail: { "TYP-06": "log logmonth foods recipes recipe goals privacy terms notfound", "TYP-09": "log foods recipes recipe", "COD-05": "privacy terms" } },
  { id: "F-083", phase: "D", title: "Section titles have 5 styles, including capitals beside sentence case", fail: { "TYP-06": "progress trends train workout exercise", "TYP-05": "recipe trends", "TYP-09": "trends", "COD-05": "log goals progress", "CNT-04": "progress train" } },
  { id: "F-084", phase: "D", title: "Sheet titles have 3 styles", fail: { "TYP-05": "*", "TYP-06": "*" } },
  { id: "F-085", phase: "D", title: "The calorie goal and chart axis figures are not tabular", fail: { "TYP-07": "*" } },
  { id: "F-086", phase: "D", title: "Capital labels use three letter spacings, and one label is too long for capitals", fail: { "TYP-08": "*" } },
  { id: "F-087", phase: "D", title: "Calendar cards use three greys for text", fail: { "TYP-09": "progress train" } },
  { id: "F-088", phase: "D", title: "Titles can wrap to a single word on the last line", fail: { "TYP-11": "*" } },

  // Phase D: colour and shape
  { id: "F-089", phase: "D", title: "Pinned lift lines differ only by colour and reuse the macro colours", fail: { "COL-03": "progress", "COL-04": "progress" } },
  { id: "F-090", phase: "D", title: "Some delete buttons are grey while others are red", fail: { "COL-04": "recipe weighin" } },
  { id: "F-091", phase: "D", title: "Dark sheets and menus are no lighter than the cards under them", fail: { "COL-06": "*" } },
  { id: "F-092", phase: "D", title: "Month ring colours are full strength in dark and uneven in brightness", fail: { "COL-06": "logmonth", "COL-10": "*" } },
  { id: "F-093", phase: "D", title: "Profile's disabled Save gives no reason", fail: { "COL-08": "*" } },
  { id: "F-094", phase: "D", title: "Borders use three or more colours on one screen", fail: { "SHP-03": "*" } },
  { id: "F-095", phase: "D", title: "The same icon appears in different sizes", fail: { "SHP-06": "*" } },
  { id: "F-096", phase: "D", title: "Icon-only buttons with unclear icons have no visible label", fail: { "SHP-07": "*" } },
  { id: "F-097", phase: "D", title: "The selected tab is marked only by a faint shade change and a tiny dot", fail: { "SHP-08": "*" } },

  // Phase D: charts
  { id: "F-098", phase: "D", title: "Chart axes and titles show no units", fail: { "CHT-01": "progress trends exercise", "CNT-01": "progress trends exercise" } },
  { id: "F-099", phase: "D", title: "The calorie ring and meal rows show no unit", fail: { "CHT-01": "log", "CNT-01": "log", "CHT-10": "log" } },
  { id: "F-100", phase: "D", title: "The month rings show no numbers", fail: { "CHT-01": "logmonth", "CHT-10": "logmonth", "CHT-11": "logmonth" } },
  { id: "F-101", phase: "D", title: "The month rings differ only by colour, and their legend sits outside the card", fail: { "COL-03": "logmonth", "CHT-05": "logmonth", "VIS-02": "logmonth" } },
  { id: "F-102", phase: "D", title: "The month page is dense with equal rings and has no focal point", fail: { "CHT-03": "logmonth", "VIS-01": "logmonth" } },
  { id: "F-103", phase: "D", title: "The lift chart mixes three kinds of mark with no legend", fail: { "CHT-03": "exercise", "CHT-05": "exercise" } },
  { id: "F-104", phase: "D", title: "Charts have no shared axis settings: mixed date formats, uneven steps, plain numbers and text that does not scale", fail: { "CHT-04": "*", "CNT-02": "trends", "CNT-03": "exercise", "VIS-08": "trends" } },
  { id: "F-105", phase: "D", title: "Ring tracks, chart dots and faded bars are under 3:1", fail: { "CHT-06": "*" } },
  { id: "F-106", phase: "D", title: "Pinned lifts and Sets per muscle have no text alternative", fail: { "CHT-07": "*" } },
  { id: "F-107", phase: "D", title: "Lift charts draw a straight line across long gaps with no training", fail: { "CHT-08": "*" } },
  { id: "F-108", phase: "D", title: "Sets per muscle bars use a fifth of the card", fail: { "CHT-09": "train" } },
  { id: "F-109", phase: "D", title: "Untrained muscles show an empty row with no zero and no hint", fail: { "VIS-08": "train", "VIS-09": "*" } },
  { id: "F-110", phase: "D", title: "Chart values can only be read with a mouse", fail: { "CHT-11": "*", "INT-11": "*" } },
  { id: "F-111", phase: "D", title: "The calorie ring draws a dot for zero calories, unlike the month rings", fail: { "VIS-03": "log" } },

  // Phase D: visual design
  { id: "F-112", phase: "D", title: "Delete recipe is the most prominent button on the recipe page", fail: { "VIS-01": "recipe", "VIS-10": "recipe" } },
  { id: "F-113", phase: "D", title: "Selected segments on Profile outweigh the calorie target and Save", fail: { "VIS-01": "goals", "VIS-10": "goals" } },
  { id: "F-114", phase: "D", title: "Trends shows two equal charts with no focal point", fail: { "VIS-01": "trends" } },
  { id: "F-115", phase: "D", title: "Profile puts 8 groups of settings in one card", fail: { "VIS-02": "goals" } },
  { id: "F-116", phase: "D", title: "The two chart cards on Progress place their controls differently", fail: { "VIS-02": "progress" } },
  { id: "F-117", phase: "D", title: "Sets run together in the lift history", fail: { "VIS-02": "exercise" } },
  { id: "F-118", phase: "D", title: "Bottom sheets use two header layouts", fail: { "VIS-03": "addsheet entrydrawer addingredient exercisepicker" } },
  { id: "F-119", phase: "D", title: "The Appearance row's arrow suggests a new page but opens a menu", fail: { "VIS-03": "thememenu" } },
  { id: "F-120", phase: "D", title: "The Today title sits off centre", fail: { "VIS-05": "log", "VIS-07": "*" } },
  { id: "F-121", phase: "D", title: "Today on the month page is a square outline among round rings", fail: { "VIS-05": "logmonth", "VIS-08": "logmonth" } },
  { id: "F-122", phase: "D", title: "The log and the 404 page show no app name or mark", fail: { "VIS-06": "*" } },
  { id: "F-123", phase: "D", title: "The entry drawer uses the browser's date field, with a different date format", fail: { "VIS-11": "*", "CNT-03": "entrydrawer" } },

  // Phase D: interaction
  { id: "F-124", phase: "D", title: "Recipe delete shows no progress and can be confirmed again while it runs", fail: { "INT-07": "*", "INT-03": "recipes" } },
  { id: "F-125", phase: "D", title: "Saving a food from My foods shows no progress", fail: { "INT-03": "foods" } },
  { id: "F-126", phase: "D", title: "The Sets per muscle card is blank while its chart loads", fail: { "INT-04": "train" } },

  // Phase D: forms
  { id: "F-127", phase: "D", title: "Search fields have no lasting label", fail: { "FRM-02": "foods addsheet foodsave addingredient exercisepicker" } },
  { id: "F-128", phase: "D", title: "The entry amount and weigh-in fields have no visible label", fail: { "FRM-02": "entrydrawer weighin" } },
  { id: "F-129", phase: "A", title: "The rate slider and Profile's switches have no accessible name", fail: { "FRM-02": "goals", "A11Y-01": "goals", "A11Y-04": "goals" } },
  { id: "F-130", phase: "D", title: "Portions never start from the last amount used", fail: { "FRM-03": "*" } },
  { id: "F-131", phase: "D", title: "Suggested load and reps look like placeholders", fail: { "FRM-07": "*" } },
  { id: "F-132", phase: "D", title: "Fields for short numbers span the full width", fail: { "FRM-10": "*" } },
  { id: "F-133", phase: "D", title: "The phone keyboard's Enter key is not set up on forms, and submits a set too early", fail: { "FRM-11": "*" } },
  { id: "F-134", phase: "D", title: "Optional fields are not marked", fail: { "FRM-12": "*" } },

  // Phase D: navigation
  { id: "F-135", phase: "D", title: "Lift and legal pages light no tab", fail: { "NAV-02": "*" } },
  { id: "F-136", phase: "D", title: "Legal pages have no back button", fail: { "NAV-03": "*" } },
  { id: "F-137", phase: "D", title: "Three tabs open pages that do not show the tab's name", fail: { "NAV-05": "*" } },
  { id: "F-138", phase: "D", title: "There is no shared page header, so every page builds its own", fail: { "NAV-06": "*", "COD-05": "*" } },
  { id: "F-139", phase: "D", title: "Browser titles of the month and 404 pages do not describe them", fail: { "NAV-09": "*" } },

  // Phase D: accessibility
  { id: "F-140", phase: "D", title: "Calendar day buttons have names that do not contain the visible number", fail: { "A11Y-01": "logmonth progress train whichday", "A11Y-04": "logmonth train whichday" } },
  { id: "F-141", phase: "D", title: "Weigh-in rows never read out the weight", fail: { "A11Y-04": "progress" } },
  { id: "F-142", phase: "D", title: "Info popovers are dialogs without a name", fail: { "A11Y-01": "goalshint", "A11Y-04": "goalshint", "A11Y-11": "goalshint" } },
  { id: "F-143", phase: "D", title: "An open menu hides the page from screen readers but leaves its links focusable", fail: { "A11Y-01": "thememenu", "A11Y-11": "thememenu" } },
  { id: "F-144", phase: "D", title: "Seven pages have no main heading", fail: { "A11Y-05": "*" } },

  // Phase D: gym use
  { id: "F-145", phase: "D", title: "Logged sets and calories left are too small to read at arm's length", fail: { "GYM-02": "*" } },
  { id: "F-146", phase: "D", title: "Goal and set figures are too pale for bright light", fail: { "GYM-04": "*" } },
  { id: "F-147", phase: "D", title: "The screen can sleep between sets", sev: "S4", fail: { "GYM-07": "*" } },
  { id: "F-148", phase: "D", title: "Load and reps have no plus and minus buttons", fail: { "GYM-08": "*" } },
  { id: "F-149", phase: "D", title: "Add on My foods and New on Recipes exist only in the top corner", fail: { "GYM-10": "*" } },

  // Phase D: content
  { id: "F-150", phase: "D", title: "Recipe macros mix whole numbers and decimals in one row", fail: { "CNT-02": "recipe" } },
  { id: "F-151", phase: "D", title: "The macro total on Profile has no thousands separator", fail: { "CNT-02": "goals" } },
  { id: "F-152", phase: "D", title: "Legal pages show the date as year-month-day numbers", fail: { "CNT-03": "privacy terms" } },
  { id: "F-153", phase: "D", title: "Food and exercise names mix capital styles", fail: { "CNT-04": "*" } },
  { id: "F-154", phase: "D", title: "The buttons New and Past day are not verbs", fail: { "CNT-05": "recipes train" } },
  { id: "F-155", phase: "D", title: "The Label button does not say it photographs a nutrition label", fail: { "CNT-05": "addsheet foodsave addingredient" } },
  { id: "F-156", phase: "D", title: "Recipe units stay singular for amounts above one", fail: { "CNT-09": "recipe" } },
  { id: "F-157", phase: "D", title: "Recent foods mix four calorie bases, so rows cannot be compared", fail: { "CNT-09": "addsheet" } },
  { id: "F-158", phase: "D", title: "The legal pages give a personal mailbox as the contact", fail: { "CNT-10": "*" } },

  // Phase D: performance and resilience
  { id: "F-159", phase: "D", title: "The log's main content takes just over 2.5 s on a slow phone", fail: { "PRF-01": "*", "USA-13": "log" } },
  { id: "F-160", phase: "D", title: "Progress, Trends and Train block input for too long while loading", fail: { "PRF-04": "*" } },
  { id: "F-161", phase: "D", title: "Every page loads about twice the JavaScript budget", fail: { "PRF-05": "*" } },
  { id: "F-162", phase: "D", title: "Opening the add sheet drops frames", fail: { "PRF-10": "*" } },
  { id: "F-163", phase: "D", title: "One failed section replaces the whole page", fail: { "RES-05": "*" } },
  { id: "F-164", phase: "D", title: "Retrying a save after a lost reply can store it twice (may need a database change)", fail: { "RES-07": "*" } },
  { id: "F-165", phase: "D", title: "The install icon set has no 192 px icon and no safe zone", fail: { "RES-08": "*" } },

  // Phase D: trust, code and licences
  { id: "F-166", phase: "D", title: "The app does not say which foods, recipes and exercises others can see", fail: { "TRU-04": "*" } },
  { id: "F-167", phase: "D", title: "Describe never says it uses AI or that estimates can be wrong", fail: { "TRU-05": "*" } },
  { id: "F-168", phase: "D", title: "The drawer component differs from the project's pinned style", fail: { "COD-07": "*" } },
  { id: "F-169", phase: "D", title: "The repo has no LICENSE file (Kristian must choose the licence)", fail: { "LIC-01": "*" } },
  { id: "F-170", phase: "D", title: "The Lucide icon licence notice is missing", fail: { "LIC-03": "*" } },

  // What the review could not check
  { id: "F-171", phase: "C", source: "gap", title: "Check the limits of the recipe, food, entry and weigh-in fields against the server", gap: { "FRM-05": "*" } },
  { id: "F-172", phase: "C", source: "gap", title: "Check what each page and sheet does when a request fails", gap: { "INT-05": "*" } },
  { id: "F-173", phase: "D", source: "gap", title: "Compare the interface components with the registry's pinned style", gap: { "COD-07": "*" } },
  { id: "F-174", phase: "D", source: "gap", title: "Check that the manual food form marks optional fields", gap: { "FRM-12": "*" } },
  { id: "F-175", phase: "D", source: "gap", title: "Check that the chosen month survives a reload", gap: { "NAV-07": "*" } },
  { id: "F-176", phase: "D", source: "gap", title: "Time the response to taps on every page and sheet", gap: { "PRF-02": "*" } },
  { id: "F-177", phase: "D", source: "gap", title: "Check that every sheet and menu opens without dropped frames", gap: { "PRF-10": "*" } },
  { id: "F-178", phase: "D", source: "gap", title: "Check that legal and 404 pages are not blank on a slow network", gap: { "RES-03": "*" } },
  { id: "F-179", phase: "D", source: "gap", title: "Check that the data export holds every kind of data the privacy policy names", gap: { "TRU-01": "*" } },
  { id: "F-180", phase: "D", source: "gap", title: "Check that the recipe page loads its fonts without a shift", gap: { "TYP-12": "*" } },
  { id: "F-181", phase: "D", source: "gap", title: "Check that an open session shows progress through its exercises", gap: { "USA-14": "*" } },
  { id: "F-182", phase: "D", source: "gap", title: "Check the empty day on the log", gap: { "VIS-09": "*" } },
  { id: "F-183", phase: "D", source: "gap", sev: "S2", title: "Check sign-in, password reset and creating an account" },
  { id: "F-184", phase: "D", source: "gap", sev: "S2", title: "Check every page with an empty account (known: Set targets on an empty Food page is cut off at 200% text)" },
  { id: "F-185", phase: "D", source: "gap", sev: "S2", title: "Check saving, failed saves, undo and deleting" },
  { id: "F-186", phase: "D", source: "gap", sev: "S2", title: "Check the scan, label photo and AI estimate steps", test: "manual: needs a camera and a paid request", manual: "On a real phone, scan a barcode, photograph a label and describe a meal. Each step shows progress, can be cancelled, and fills in values that can be edited." },
  { id: "F-187", phase: "D", source: "gap", sev: "S2", title: "Check the app on a real phone", test: "manual: a simulated phone has no on-screen keyboard", manual: "Run the real phone, screen reader, gym use, 200% text and offline checks in section 10 of the plan." },
  { id: "F-188", phase: "D", source: "gap", sev: "S3", title: "Check strawberry and light themes at the widths and text sizes the review skipped" },
  { id: "F-189", phase: "D", source: "gap", sev: "S3", title: "Measure load times with Lighthouse, which the review could not run" },
];
