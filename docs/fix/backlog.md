# Fix backlog

One row per cause, in working order: phase, then severity. `scripts/fix/backlog.mjs` writes the columns up to
phase; the rest are edited by hand and survive a rerun. Only Kristian fills in `approved`.
The first number in `before → after` is how many review rows failed for this cause.

| id | title | source | rules | sev | screens | phase | test | manual | status | approved | before → after | commits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-001 | Open Food Facts foods are shown without the licence notice or link | review | LIC-06, TRU-06 | S1 | foods, addsheet | L | e2e/licence.spec.ts "F-001 My foods carries the Open Food Facts licence notice"; e2e/licence.spec.ts "F-001 the add sheet carries the notice with an Open Food Facts result"; e2e/licence.spec.ts "F-001 the amount step carries the notice for an Open Food Facts food"; e2e/licence.spec.ts "F-001 the food detail carries the notice for an Open Food Facts food"; e2e/licence.spec.ts "F-001 a logged Open Food Facts food carries the notice in its detail"; e2e/licence.spec.ts "F-001 a recipe ingredient from Open Food Facts carries the notice"; e2e/licence.spec.ts "F-001 a food from another source does not credit Open Food Facts" |  | fixed |  | 4 → 0 | 575bc94, 398d1c3, b7b6253 |
| F-002 | Focus ring is drawn at half strength and stays under 3:1 | review | A11Y-03, COL-02, COL-07 | S2 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound, addsheet, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, weighin, exercisepicker | A | e2e/focus.spec.ts "F-002 every Tab stop on ${view} shows its focus at 3:1"; e2e/focus.spec.ts "F-002 a ring is measured against the colour it is drawn on"; e2e/focus.spec.ts "F-002 a ring that a parent cuts off does not count as seen"; e2e/today.spec.ts "F-002 the ring around today can be seen on a logged day"; e2e/today.spec.ts "F-002 today keeps its ring in the day picker once it is picked" |  | fixed |  | 66 → 0 for focus; COL-02 on log, logmonth, progress, trends and exercise still counts chart marks (F-105), COL-07 on logmonth, progress and train disabled days (F-005) | 6f8d995, e18c504, 7e65e4f, de3607a, 76b0d83, 35fc34d, d81b5ad, 7e2de40, ef39617, f63089e, d46da6d, b59e2a8 |
| F-003 | Keyboard highlight in dropdown menus is 1.18:1 with no ring | review | A11Y-03, COL-02, COL-07 | S2 | addsheetmenu, thememenu | A | e2e/focus.spec.ts "F-003 the arrow keys show the current item of ${view} at 3:1" |  | fixed |  | 6 → 0 | 7db82ad, 3161f06 |
| F-004 | Open Food Facts badge is amber, the colour of Fat, too faint in light, and unlike the other source badges | review | A11Y-01, COL-01, COL-04, VIS-03 | S2 | foods, addsheet | A | e2e/badge.spec.ts "F-004 every food source badge on My foods looks the same"; e2e/badge.spec.ts "F-004 the Open Food Facts badge in the add sheet looks like the others" |  | fixed |  | 6 → 0 | fcae0c7, 2b74646 |
| F-005 | Calendar digits outside the month and on disabled days are too faint | review | COL-01, COL-07 | S2 | logmonth, whichday | A | e2e/calendar.spec.ts "F-005 the digits of ${view} can be read outside the month and on disabled days"; e2e/calendar.spec.ts "F-005 a logged day outside the month stands out from the card on ${view}"; e2e/calendar.spec.ts "F-005 the number of a day can be read under a mouse on ${view}" |  | fixed |  | 2 → 0 | b9daf05, 33f9065, d81b5ad, 7e2de40, 626e1b0, 74fc2ff |
| F-006 | Sign out is red, the colour kept for deleting and errors | review | COL-04 | S2 | goals | A | e2e/account.spec.ts "F-006 Sign out has the colour of an ordinary row and Delete my account does not" |  | fixed |  | 1 → 0 | eccaec7, 5e4b806, eb4b02a |
| F-011 | Too many font sizes, some under 12 px, many fixed in px so they ignore large text | review | A11Y-06, COD-03, TYP-01, TYP-02 | S2 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound, entrydrawer, thememenu, whichday | A | e2e/type.spec.ts "F-011 every text is on the type scale and grows with the text size: ${names}"; e2e/type.spec.ts "F-011 no class sets a font size of its own" |  | fixed |  | 52 → 0 | ba95b05, 5e7a8b3 |
| F-129 | The rate slider and Profile's switches have no accessible name | review | A11Y-01, A11Y-04, FRM-02 | S2 | goals | A | e2e/goals.spec.ts "F-129 the rate slider and the switches on Profile have a name" |  | fixed |  | 3 → 0 | 2b970db, 4f50055 |
| F-190 | The month view's Calories ring is red, the colour kept for deleting and errors (Kristian must choose the new colour) | review | COL-04 | S2 | logmonth | A | e2e/colour.spec.ts "F-190 the Calories ring is orange, apart from the red of deleting and every other ring" |  | fixed |  | 1 → 0 | 353b469, 49f49db |
| F-192 | Pop-up messages keep their library's own look: faint focus, fixed text size, values off the scales and a small Undo button | critic A-1 | A11Y-03, A11Y-06, COL-02, COL-07, INT-01, LAY-01, SHP-01, TYP-01 | S2 | progress | A | e2e/toast.spec.ts "F-192 a pop-up message and its Undo button show their focus at 3:1"; e2e/toast.spec.ts "F-192 a pop-up message keeps to the type, spacing and corner scales and grows with the text"; e2e/toast.spec.ts "F-192 Undo is at least 44 by 44 px, on screen, and brings the row back at ${textSize} text" |  | fixed |  | 4 failing tests → 0 | 7857d8b, c06cbfa |
| F-193 | Amber text is too faint in the light and strawberry themes, on finished days and on the weigh-in warning | critic A-2 | COL-01 | S2 | log, weighin | A | src/lib/theme-contrast.test.mts "F-193 amber text can be read in every theme"; e2e/contrast.spec.ts "F-193 a finished day that fell short can be read in every theme"; e2e/contrast.spec.ts "F-193 the question about an unlikely weight can be read in every theme" |  | fixed |  | 3 failing tests → 0 | 5d4b8bf, 791b36c |
| F-194 | Red text is too faint on the page colour in the light and strawberry themes | critic A-2 | COL-01 | S2 | entrydrawer | A | src/lib/theme-contrast.test.mts "F-194 red text can be read in every theme, on the page too"; e2e/contrast.spec.ts "F-194 Delete in the food detail can be read in every theme"; e2e/contrast.spec.ts "F-194 the error on the new-password page can be read on the strongest pink"; e2e/contrast.spec.ts "F-194 the error on the sign-in page can be read on the strongest pink" |  | fixed |  | 4 failing tests → 0 | 5d4b8bf, 791b36c, 0b1fb39, 0f740de |
| F-196 | The edge of a text field, a select list or a switch that is off can hardly be seen | critic A-2 | COL-02 | S2 | foods, recipe, goals, workout, addsheet, entrydrawer, foodsave, newrecipe, addingredient, weighin, exercisepicker | A | src/lib/theme-contrast.test.mts "F-196 the edge of a field and a switch that is off stand out in every theme"; src/lib/theme-contrast.test.mts "F-196 the edge of a field stands out from the strongest pink behind the strawberry page"; e2e/field.spec.ts "F-196 the edge of every field on ${view} is seen at 3:1"; e2e/field.spec.ts "F-196 the edge of every field on the sign-in page is seen at 3:1" |  | fixed |  | 69 → 0 | 75d27d9, 81b1430, 47bfff7, c5ef160, de610d6 |
| F-197 | Browser tests fail on any day after the last day of the test data, because they run on the real clock (tests only) | critic A-3 |  | S2 |  | A | e2e/clock.spec.ts "F-197 the server and the browser are on the last day of the test data"; e2e/clock.spec.ts "F-197 every browser spec uses the shared clock" |  | fixed |  | 10 failing tests → 0 | 7cbbbfc, b706c6c |
| F-007 | Spacing uses 6, 10 and 14 px, off the scale | review | LAY-01 | S3 | all | A | e2e/spacing.spec.ts "F-007 every padding, margin and gap is on the 4 px grid: ${names}"; e2e/spacing.spec.ts "F-007 no class sets a spacing of 6, 10 or 14 px" |  | fixed |  | 26 → 0 | c5f9814, d151992 |
| F-008 | Cards sit closer together than their own padding | review | LAY-06 | S3 | log, recipe, goals, progress, trends, train, workout, exercise | A | e2e/spacing.spec.ts "F-008 cards sit 12 px apart, and so do the two columns of a wide screen" |  | fixed | kristian: cards sit 12 px apart, so the test asks for 12 and no longer for more than the card padding (2026-12-23, "change the test to what I said it to be") | 8 → 0 | 5b5ecfd, 18e274c, f774db8, a881da8 |
| F-009 | Page margins differ: 8 px on app pages, 24 px on legal pages | review | LAY-07, VIS-04 | S3 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound | A | e2e/spacing.spec.ts "F-009 page margins are 16 px on phones and 24 px from 768 px: ${names}" |  | fixed |  | 16 → 0 | a87bb85, 2ee7757 |
| F-010 | Calendar cards have only 4 to 8 px of padding | review | VIS-04 | S3 | logmonth, progress, train | A | e2e/spacing.spec.ts "F-010 calendar cards have the same 16 px padding as other cards" |  | fixed |  | 3 → 0 | d7d4369, 786c79d |
| F-012 | Too many corner radii, and nested corners that do not match their parent | review | COD-06, SHP-01, SHP-02 | S3 | foods, recipe, goals, progress, addsheet, entrydrawer, foodsave, addingredient, weighin, exercisepicker | A | e2e/shape.spec.ts "F-012 every corner is 8, 12, 16 or a pill, by kind of component: ${names}"; e2e/shape.spec.ts "F-012 no class sets a corner radius of its own"; e2e/shape.spec.ts "F-012 chart bars on ${view} have square corners" |  | fixed |  | 15 → 0, 2 failing tests → 0 | 743a887, 6abe796, 4b9b9bf, ea6870e |
| F-013 | Cards have the strongest shadow, sheets and menus the weakest | review | COD-06, SHP-04 | S3 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, notfound, addsheet, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker | A | e2e/shadow.spec.ts "F-013 cards have the smallest shadow, menus a medium one, sheets and dialogs the strongest"; e2e/shadow.spec.ts "F-013 no component sets a shadow outside the three steps"; e2e/shadow.spec.ts "F-013 everything that floats above the page has a line around it"; src/lib/classes.test.mts "F-013 every class name in the app exists in the stylesheet" |  | fixed |  | 35 → 0 | 7f4d5fb, 947a349, 7ba111e, 8f8bff6 |
| F-014 | Colours are hard-coded in the chart, slider and overlay components | review | COD-01 | S3 | goals, progress, trends, train, exercise, addsheet, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, whichday, weighin, exercisepicker | A | e2e/colour.spec.ts "F-014 the backdrop, slider, camera, ring and chart colours come from the theme"; e2e/colour.spec.ts "F-014 no component names a colour outside the theme"; e2e/colour.spec.ts "F-014 the grab handle of a sheet follows the theme and shows at 3:1" |  | fixed |  | 14 → 0 | 6acb653, 5d75d54, a226eae, 651e361 |
| F-015 | Arbitrary pixel sizes in components without a reason | review | COD-02 | S3 | logmonth, goals, train, workout, addsheet, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, thememenu, whichday, weighin, exercisepicker | A | e2e/size.spec.ts "F-015 a switch grows with the text and keeps its thumb inside"; e2e/size.spec.ts "F-015 the grab handle of a sheet grows with the text"; e2e/size.spec.ts "F-015 no class sets a fixed size without a reason"; e2e/size.spec.ts "F-015 the grab handle is 4 px high, grows with the text and keeps its touch area" |  | fixed |  | 14 → 0 | f15271d, c278e09, a226eae, 651e361 |
| F-199 | Red delete buttons lose their red under a mouse | critic A-4 | COL-04 | S3 | goals, workout, entrydrawer | A | e2e/contrast.spec.ts "F-199 the delete button of ${view} stays red and readable under a mouse" |  | fixed |  | 5 failing tests → 0 | 5bb10e9, 19765e1 |
| F-200 | In the strawberry theme, the text of a disabled main button is too faint | critic A-4 | COL-07 | S3 | recipe, goals, addsheet, newrecipe, exercisepicker | A | e2e/contrast.spec.ts "F-200 the disabled main button of ${view} can be read in every theme" |  | fixed |  | COL-07 in strawberry 3 → 0, 5 failing tests → 0 | 19afe56, afdbcfe |
| F-201 | The empty part of the rate slider on Profile can hardly be seen | critic A-4 | COL-02 | S3 | goals | A | e2e/field.spec.ts "F-201 the rate slider shows how far it is filled and how far it can go in every theme"; e2e/field.spec.ts "F-196 the edge of every field on ${view} is seen at 3:1" |  | fixed |  | COL-02 in each theme 1 → 0, 2 failing tests → 0 | ec95902, 83cd283 |
| F-016 | Fixed sizes are set through inline styles | review | COD-09 | S4 | log, workout | A | e2e/size.spec.ts "F-016 no inline style sets a size"; e2e/size.spec.ts "F-016 the blocks of every loading screen grow with the text" |  | fixed |  | 2 → 0 | b81b9fc, 4c01c31 |
| F-191 | The frame-time test fails on 0.1 ms of timing noise | gate 0 | PRF-10 | S4 |  | A | e2e/rules.spec.ts "P1-P3: opening the sheet on ${sheet.page} is smooth and fast" |  | open | kristian: allow 1 ms for timing noise, limit 50 to 51 ms (2026-12-22) |  | 52df7ba |
| F-195 | In the strawberry theme, a secondary button's text gets too faint under a mouse | critic A-2 | COL-01 | S4 | log | A | src/lib/theme-contrast.test.mts "F-195 text on a secondary button can be read at rest and under a mouse"; e2e/contrast.spec.ts "F-195 a secondary button can be read under a mouse in every theme" |  | fixed |  | 2 failing tests → 0 | 5d4b8bf, 791b36c |
| F-017 | Workout load and reps overlap at 200% text | bug B-01 | A11Y-06, CNT-08 | S2 | workout | B | e2e/large-text.spec.ts "F-017 the columns of a set table stay apart at 100% and 200% text"; e2e/large-text.spec.ts "F-017 the form for changing a set shows its figures inside the card at 200% text" |  | fixed |  | 2 → 0 | bdc3832, 0fed084 |
| F-018 | Trends says the lighter bar is today, which is false in dark theme | bug B-02 | CNT-07, COL-03 | S2 | trends | B | e2e/colour.spec.ts "F-018 today's bar on Trends is outlined, as its caption says, in every theme" |  | fixed |  | 2 → 0 | defa779, d4fac71 |
| F-019 | The set form allows values the server rejects, and the server message is wrong | bug B-03 | FRM-05, USA-05 | S2 | workout | B | e2e/set-form.spec.ts "F-019 the form behind ${opener} refuses what the server refuses and says why"; e2e/set-form.spec.ts "F-019 a refused field, its focus and its message can be seen in every theme"; src/lib/training.test.mts "F-019 a possible set has no faults, up to and including each limit"; src/lib/training.test.mts "F-019 an impossible value is refused under the name its field has on screen"; src/lib/training.test.mts "F-019 the limit for a load is given in the reader's unit" |  | fixed |  | 2 → 0 | 4f8801a, 715c0d4 |
| F-020 | Overlays lose keyboard focus when closed, and two drawers never take it when opened | bug B-04 | A11Y-02, A11Y-03, COL-02, INT-08 | S2 | addsheet, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, whichday, weighin, exercisepicker | B |  |  | open |  | 13 → |  |
| F-021 | The month calendar is wider than 360 and 320 px phones | bug B-05 | A11Y-07, CHT-09, LAY-02 | S2 | logmonth | B |  |  | open |  | 3 → |  |
| F-022 | Chart labels keep the chart library's grey, 3.12:1 in dark theme | bug B-06 | COL-01, COL-05 | S2 | progress, trends, train, exercise | B |  |  | open |  | 8 → |  |
| F-023 | Strawberry's green is too light for button text and green text | bug B-07 | COL-01 | S2 | log, goals, workout, notfound, entrydrawer, whichday, weighin | B | src/lib/theme-contrast.test.mts "F-023 green text and text on a main button can be read in every theme" |  | fixed |  | 7 → 0 | 5d4b8bf, 791b36c |
| F-027 | From 00:00 to 04:00 the today ring marks a disabled day | bug B-11 | CNT-03 | S2 | logmonth, progress, train, whichday | B |  |  | open |  | 4 → |  |
| F-028 | Train grows wider than the phone at 200% text and pushes Past day off screen | bug B-12 | A11Y-06 | S2 | train, whichday | B |  |  | open |  | 2 → |  |
| F-029 | Which day? in phone landscape hides its only action button | bug B-13 | LAY-11 | S2 | whichday | B |  |  | open |  | 1 → |  |
| F-030 | The month calendar hides weekdays at 200% text | bug B-14 | A11Y-06 | S2 | logmonth | B |  |  | open |  | 1 → |  |
| F-031 | Recipe ingredient names cover their amount fields at 200% text | bug B-15 | A11Y-06 | S2 | recipe | B |  |  | open |  | 1 → |  |
| F-024 | Dropdown fields in Create an exercise are 32 px tall although the code asks for 44 | bug B-08 | INT-01 | S3 | exercisepicker | B |  |  | open |  |  |  |
| F-025 | Going back from a lift to Progress loses the scroll position | bug B-09 | NAV-08 | S3 | progress | B |  |  | open |  | 1 → |  |
| F-026 | The bottom navigation lacks the comment that explains why it is hand-written | bug B-10 | COD-04 | S4 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound | B |  |  | open |  | 14 → |  |
| F-032 | Show more draws a full box where one top line was meant | bug B-16 | VIS-08 | S4 | foods, recipes, progress, exercise | B |  |  | open |  | 4 → |  |
| F-033 | Nothing says the app is offline, and every control looks usable | review | RES-01, USA-01 | S2 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, addsheet, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, whichday, weighin, exercisepicker | C |  |  | open |  | 23 → |  |
| F-034 | Opening a page offline shows the browser's error page | review | INT-05, RES-02 | S2 | log, train | C |  |  | open |  | 3 → |  |
| F-035 | A half-typed set is lost on reload | review | GYM-06, RES-04 | S2 | workout | C |  |  | open |  | 2 → |  |
| F-036 | No field shows an error beside it; errors are brief pop-ups or a silent reset | review | FRM-04, USA-09 | S2 | recipe, goals, workout, addsheet, entrydrawer, foodsave, newrecipe, addingredient, weighin | C |  |  | open |  | 14 → |  |
| F-037 | Goal fields accept impossible values | review | FRM-05 | S2 | goals | C |  |  | open |  | 1 → |  |
| F-038 | Search fields and the add sheet's Close button are 32 px tall | review | GYM-03, INT-01 | S2 | foods, addsheet, foodsave, addingredient, exercisepicker | C |  |  | open |  | 6 → |  |
| F-039 | Calendar days are 40 px and closer than 8 px | review | GYM-03, INT-01, INT-02 | S2 | progress, train | C |  |  | open |  | 4 → |  |
| F-040 | Weigh-in rows look tappable but only the small number responds; pinned lift links are 20 px tall | review | INT-01, INT-03, VIS-03 | S2 | progress | C |  |  | open |  | 3 → |  |
| F-041 | Profile's slider handle, switches, unit buttons and footer links are too small to tap | review | INT-01 | S2 | goals | C |  |  | open |  | 1 → |  |
| F-042 | Set form buttons are 40 px and exercise name links 18 px tall, and Add set runs off screen at 200% text | review | GYM-03, INT-01 | S2 | workout | C |  |  | open |  | 2 → |  |
| F-043 | Buttons in confirmations and on the 404 page are 32 px tall | review | INT-01 | S2 | notfound, deleterecipeconfirm | C |  |  | open |  | 2 → |  |
| F-044 | Meal buttons in the entry drawer are 40 px tall | review | INT-01 | S2 | entrydrawer | C |  |  | open |  | 1 → |  |
| F-045 | Dropdown menu items are 28 px tall and touch each other | review | INT-01, INT-02 | S2 | thememenu | C |  |  | open |  | 2 → |  |
| F-046 | Desktop shows one widened phone column, and chart pages differ in width | review | CHT-09, LAY-03, LAY-05 | S2 | log, logmonth, foods, recipes, recipe, goals, trends, workout, exercise | C |  |  | open |  | 12 → |  |
| F-048 | The Appearance menu stretches to the width of its row on desktop | review | LAY-03, VIS-04 | S2 | thememenu | C |  |  | open |  | 2 → |  |
| F-171 | Check the limits of the recipe, food, entry and weigh-in fields against the server | gap | FRM-05 | S2 | recipe, addsheet, entrydrawer, foodsave, addingredient, weighin | C |  |  | open |  |  |  |
| F-172 | Check what each page and sheet does when a request fails | gap | INT-05 | S2 | logmonth, foods, recipes, recipe, goals, progress, trends, exercise, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker | C |  |  | open |  |  |  |
| F-198 | In the steps of the add sheet, Back and Vitamins and minerals are 28 px tall and the grams field 32 | critic A-3 | INT-01 | S2 | addsheet | C |  |  | open |  |  |  |
| F-047 | Load and reps of one set sit far apart on wide screens | review | VIS-02, VIS-08 | S3 | workout | C |  |  | open |  | 2 → |  |
| F-049 | Picker dialogs keep full height on desktop and stay partly empty | review | VIS-04 | S3 | addsheet, foodsave, addingredient, exercisepicker | C |  |  | open |  | 4 → |  |
| F-124 | Recipe delete shows no progress and can be confirmed again while it runs | review | INT-03, INT-07 | S1 | recipes | D |  |  | open |  | 2 → |  |
| F-169 | The repo has no LICENSE file (Kristian must choose the licence) | review | LIC-01 | S1 | terms | D |  |  | open |  | 1 → |  |
| F-050 | The current theme is marked only by a slightly bolder word | review | SHP-08, TYP-05, USA-01 | S2 | thememenu | D |  |  | open |  | 3 → |  |
| F-057 | Delete touches a safe button on the recipe, Profile, entry and weigh-in | review | INT-02, LAY-08, USA-05, VIS-10 | S2 | recipe, goals, entrydrawer, weighin | D |  |  | open |  | 9 → |  |
| F-058 | The final Delete button in every confirmation looks like the normal main action | review | COL-04, INT-06, USA-05, VIS-03, VIS-10 | S2 | foods, recipes, recipe, goals, workout, deleterecipeconfirm | D |  |  | open |  | 11 → |  |
| F-059 | Save a food and Add ingredient show no recent foods | review | USA-06 | S2 | foodsave, addingredient | D |  |  | open |  | 2 → |  |
| F-062 | The 404 page says the page may have been deleted, even for a mistyped link | review | CNT-07, USA-09 | S2 | notfound | D |  |  | open |  | 2 → |  |
| F-068 | Train is 2 px wider than a 320 px phone | review | A11Y-07, LAY-02 | S2 | train, whichday | D |  |  | open |  | 3 → |  |
| F-069 | The bottom bar can cover the focused control | review | LAY-09 | S2 | foods, goals, progress, workout, terms | D |  |  | open |  | 5 → |  |
| F-074 | The Food page's three tool buttons overflow at 200% text, and on a past day Today and Next day lie off screen | review | A11Y-06, CNT-08 | S2 | log | D |  |  | open |  | 2 → |  |
| F-075 | Profile's switches, unit buttons and Delete my account are cut off at 200% text | review | A11Y-06 | S2 | goals | D |  |  | open |  | 1 → |  |
| F-076 | Progress hides calendar columns and the last range button at 200% text | review | A11Y-06 | S2 | progress | D |  |  | open |  | 1 → |  |
| F-077 | The add sheet's buttons run off screen at 200% text, Upload in the label and describe steps included | review | A11Y-06 | S2 | addsheet | D |  |  | open |  | 1 → |  |
| F-078 | The entry drawer's Delete runs off screen at 200% text | review | A11Y-06 | S2 | entrydrawer | D |  |  | open |  | 1 → |  |
| F-079 | Info popovers are wider than the phone at 200% text | review | A11Y-06 | S2 | goalshint | D |  |  | open |  | 1 → |  |
| F-080 | Workout and lift titles are cut off at 200% text with no way to read them | review | A11Y-06, TYP-10 | S2 | workout, exercise | D |  |  | open |  | 2 → |  |
| F-089 | Pinned lift lines differ only by colour and reuse the macro colours | review | COL-03, COL-04 | S2 | progress | D |  |  | open |  | 2 → |  |
| F-090 | Some delete buttons are grey while others are red | review | COL-04 | S2 | recipe, weighin | D |  |  | open |  | 2 → |  |
| F-097 | The selected tab is marked only by a faint shade change and a tiny dot | review | SHP-08 | S2 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound | D |  |  | open |  | 14 → |  |
| F-098 | Chart axes and titles show no units | review | CHT-01, CNT-01 | S2 | progress, trends, exercise | D |  |  | open |  | 6 → |  |
| F-099 | The calorie ring and meal rows show no unit | review | CHT-01, CHT-10, CNT-01 | S2 | log | D |  |  | open |  | 3 → |  |
| F-100 | The month rings show no numbers | review | CHT-01, CHT-10, CHT-11 | S2 | logmonth | D |  |  | open |  | 3 → |  |
| F-101 | The month rings differ only by colour, and their legend sits outside the card | review | CHT-05, COL-03, VIS-02 | S2 | logmonth | D |  |  | open |  | 3 → |  |
| F-105 | Ring tracks, chart dots and faded bars are under 3:1 | review | CHT-06 | S2 | log, logmonth, progress, trends, exercise | D |  |  | open |  | 5 → |  |
| F-106 | Pinned lifts and Sets per muscle have no text alternative | review | CHT-07 | S2 | progress, train | D |  |  | open |  | 2 → |  |
| F-107 | Lift charts draw a straight line across long gaps with no training | review | CHT-08 | S2 | progress, exercise | D |  |  | open |  | 2 → |  |
| F-110 | Chart values can only be read with a mouse | review | CHT-11, INT-11 | S2 | progress, trends, exercise | D |  |  | open |  | 6 → |  |
| F-127 | Search fields have no lasting label | review | FRM-02 | S2 | foods, addsheet, foodsave, addingredient, exercisepicker | D |  |  | open |  | 5 → |  |
| F-128 | The entry amount and weigh-in fields have no visible label | review | FRM-02 | S2 | entrydrawer, weighin | D |  |  | open |  | 2 → |  |
| F-130 | Portions never start from the last amount used | review | FRM-03 | S2 | addsheet, addingredient | D |  |  | open |  | 2 → |  |
| F-135 | Lift and legal pages light no tab | review | NAV-02 | S2 | exercise, privacy, terms | D |  |  | open |  | 3 → |  |
| F-136 | Legal pages have no back button | review | NAV-03 | S2 | privacy, terms | D |  |  | open |  | 2 → |  |
| F-140 | Calendar day buttons have names that do not contain the visible number | review | A11Y-01, A11Y-04 | S2 | logmonth, progress, train, whichday | D |  |  | open |  | 7 → |  |
| F-141 | Weigh-in rows never read out the weight | review | A11Y-04 | S2 | progress | D |  |  | open |  | 1 → |  |
| F-142 | Info popovers are dialogs without a name | review | A11Y-01, A11Y-04, A11Y-11 | S2 | goalshint | D |  |  | open |  | 3 → |  |
| F-143 | An open menu hides the page from screen readers but leaves its links focusable | review | A11Y-01, A11Y-11 | S2 | thememenu | D |  |  | open |  | 2 → |  |
| F-159 | The log's main content takes just over 2.5 s on a slow phone | review | PRF-01, USA-13 | S2 | log | D |  |  | open |  | 2 → |  |
| F-164 | Retrying a save after a lost reply can store it twice (may need a database change) | review | RES-07 | S2 | log, workout, addsheet, newrecipe, addingredient, exercisepicker | D |  |  | open |  | 6 → |  |
| F-166 | The app does not say which foods, recipes and exercises others can see | review | TRU-04 | S2 | foodsave, newrecipe, exercisepicker | D |  |  | open |  | 3 → |  |
| F-167 | Describe never says it uses AI or that estimates can be wrong | review | TRU-05 | S2 | addsheet | D |  |  | open |  | 1 → |  |
| F-170 | The Lucide icon licence notice is missing | review | LIC-03 | S2 | log | D |  |  | open |  | 1 → |  |
| F-176 | Time the response to taps on every page and sheet | gap | PRF-02 | S2 | logmonth, foods, recipes, recipe, goals, trends, workout, exercise, privacy, terms, notfound, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker | D |  |  | open |  |  |  |
| F-179 | Check that the data export holds every kind of data the privacy policy names | gap | TRU-01 | S2 | goals | D |  |  | open |  |  |  |
| F-183 | Check sign-in, password reset and creating an account | gap |  | S2 |  | D |  |  | open |  |  |  |
| F-184 | Check every page with an empty account (known: Set targets on an empty Food page is cut off at 200% text) | gap |  | S2 |  | D |  |  | open |  |  |  |
| F-185 | Check saving, failed saves, undo and deleting | gap |  | S2 |  | D |  |  | open |  |  |  |
| F-186 | Check the scan, label photo and AI estimate steps | gap |  | S2 |  | D | manual: needs a camera and a paid request | On a real phone, scan a barcode, photograph a label and describe a meal. Each step shows progress, can be cancelled, and fills in values that can be edited. | open |  |  |  |
| F-187 | Check the app on a real phone | gap |  | S2 |  | D | manual: a simulated phone has no on-screen keyboard | Run the real phone, screen reader, gym use, 200% text and offline checks in section 10 of the plan. | open |  |  |  |
| F-051 | Food badges and search buttons show internal source names | review | USA-02 | S3 | foods, addsheet, entrydrawer | D |  |  | open |  | 3 → |  |
| F-052 | Strict mode and Adaptive expenditure are internal feature names | review | USA-02 | S3 | goals | D |  |  | open |  | 1 → |  |
| F-053 | One place is called Food, My foods and Foods | review | CNT-09, NAV-09, USA-04 | S3 | foods | D |  |  | open |  | 3 → |  |
| F-054 | Recipe amounts save by themselves while other fields wait for Save changes | review | USA-04 | S3 | recipe | D |  |  | open |  | 1 → |  |
| F-055 | Two segmented controls on Profile look different | review | USA-04, VIS-03 | S3 | goals | D |  |  | open |  | 2 → |  |
| F-056 | The weigh-in button reads as a status and competes with the trend weight | review | CNT-05, USA-04, VIS-01, VIS-10 | S3 | progress | D |  |  | open |  | 4 → |  |
| F-060 | Save a food opens on text about searching foods already saved | review | CNT-07 | S3 | foodsave | D |  |  | open |  | 1 → |  |
| F-061 | The same caption is repeated under both Trends charts | review | USA-08 | S3 | trends | D |  |  | open |  | 1 → |  |
| F-063 | RIR, 1RM and trend weight are not explained | review | CNT-06, USA-10 | S3 | progress, workout, exercise | D |  |  | open |  | 5 → |  |
| F-064 | The daily log has 7 equal entry points | review | USA-11 | S3 | log | D |  |  | open |  | 1 → |  |
| F-065 | The Train tab's destination changes when a session is open | review | USA-12 | S3 | train | D |  |  | open |  | 1 → |  |
| F-066 | Drawers take 500 ms to open | review | INT-09, USA-13 | S3 | addsheet, entrydrawer, foodsave, newrecipe, addingredient, whichday, weighin, exercisepicker | D |  |  | open |  | 16 → |  |
| F-067 | Recipe, workout and lift pages load behind placeholders that do not match them | review | INT-04, USA-13 | S3 | recipe, workout, exercise | D |  |  | open |  | 5 → |  |
| F-070 | Section headings start 1 px left of their rows, and a workout's table and Add set start 4 px right of the lift's name | review | LAY-08 | S3 | log, recipe, trends | D |  |  | open |  | 3 → |  |
| F-071 | Source badges drift a few pixels from row to row, and the Foods search field misses the card edge | review | LAY-08 | S3 | foods, addsheet | D |  |  | open |  | 2 → |  |
| F-072 | Profile's title and values miss the card's edges, and Save sits far below the first field | review | LAY-08, VIS-08 | S3 | goals | D |  |  | open |  | 2 → |  |
| F-081 | Legal text runs up to 101 characters per line | review | TYP-03 | S3 | privacy, terms | D |  |  | open |  | 2 → |  |
| F-082 | Page titles have 5 styles, some weaker than the text under them | review | COD-05, TYP-06, TYP-09 | S3 | log, logmonth, foods, recipes, recipe, goals, privacy, terms, notfound | D |  |  | open |  | 15 → |  |
| F-083 | Section titles have 5 styles, including capitals beside sentence case | review | CNT-04, COD-05, TYP-05, TYP-06, TYP-09 | S3 | log, recipe, goals, progress, trends, train, workout, exercise | D |  |  | open |  | 13 → |  |
| F-084 | Sheet titles have 3 styles | review | TYP-05, TYP-06 | S3 | addsheet, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, whichday, weighin, exercisepicker | D |  |  | open |  | 18 → |  |
| F-085 | The calorie goal and chart axis figures are not tabular | review | TYP-07 | S3 | log, progress, trends, exercise | D |  |  | open |  | 4 → |  |
| F-091 | Dark sheets and menus are no lighter than the cards under them | review | COL-06 | S3 | addsheet, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker | D |  |  | open |  | 12 → |  |
| F-092 | Month ring colours are full strength in dark and uneven in brightness | review | COL-06, COL-10 | S3 | logmonth | D |  |  | open |  | 2 → |  |
| F-093 | Profile's disabled Save gives no reason | review | COL-08 | S3 | goals | D |  |  | open |  | 1 → |  |
| F-094 | Borders use three or more colours on one screen | review | SHP-03 | S3 | foods, workout | D |  |  | open |  | 2 → |  |
| F-096 | Icon-only buttons with unclear icons have no visible label | review | SHP-07 | S3 | recipe, goals, workout, exercise, weighin | D |  |  | open |  | 5 → |  |
| F-102 | The month page is dense with equal rings and has no focal point | review | CHT-03, VIS-01 | S3 | logmonth | D |  |  | open |  | 2 → |  |
| F-103 | The lift chart mixes three kinds of mark with no legend | review | CHT-03, CHT-05 | S3 | exercise | D |  |  | open |  | 2 → |  |
| F-104 | Charts have no shared axis settings: mixed date formats, uneven steps, plain numbers and text that does not scale | review | CHT-04, CNT-02, CNT-03, VIS-08 | S3 | progress, trends, train, exercise | D |  |  | open |  | 7 → |  |
| F-108 | Sets per muscle bars use a fifth of the card | review | CHT-09 | S3 | train | D |  |  | open |  | 1 → |  |
| F-109 | Untrained muscles show an empty row with no zero and no hint | review | VIS-08, VIS-09 | S3 | train | D |  |  | open |  | 2 → |  |
| F-111 | The calorie ring draws a dot for zero calories, unlike the month rings | review | VIS-03 | S3 | log | D |  |  | open |  | 1 → |  |
| F-112 | Delete recipe is the most prominent button on the recipe page | review | VIS-01, VIS-10 | S3 | recipe | D |  |  | open |  | 2 → |  |
| F-113 | Selected segments on Profile outweigh the calorie target and Save | review | VIS-01, VIS-10 | S3 | goals | D |  |  | open |  | 2 → |  |
| F-114 | Trends shows two equal charts with no focal point | review | VIS-01 | S3 | trends | D |  |  | open |  | 1 → |  |
| F-115 | Profile puts 8 groups of settings in one card | review | VIS-02 | S3 | goals | D |  |  | open |  | 1 → |  |
| F-116 | The two chart cards on Progress place their controls differently | review | VIS-02 | S3 | progress | D |  |  | open |  | 1 → |  |
| F-117 | Sets run together in the lift history | review | VIS-02 | S3 | exercise | D |  |  | open |  | 1 → |  |
| F-118 | Bottom sheets use two header layouts | review | VIS-03 | S3 | addsheet, entrydrawer, addingredient, exercisepicker | D |  |  | open |  | 4 → |  |
| F-119 | The Appearance row's arrow suggests a new page but opens a menu | review | VIS-03 | S3 | thememenu | D |  |  | open |  | 1 → |  |
| F-122 | The log and the 404 page show no app name or mark | review | VIS-06 | S3 | log, notfound | D |  |  | open |  | 2 → |  |
| F-123 | The entry drawer uses the browser's date field, with a different date format | review | CNT-03, VIS-11 | S3 | entrydrawer | D |  |  | open |  | 2 → |  |
| F-125 | Saving a food from My foods shows no progress | review | INT-03 | S3 | foods | D |  |  | open |  | 1 → |  |
| F-126 | The Sets per muscle card is blank while its chart loads | review | INT-04 | S3 | train | D |  |  | open |  | 1 → |  |
| F-131 | Suggested load and reps look like placeholders | review | FRM-07 | S3 | workout | D |  |  | open |  | 1 → |  |
| F-133 | The phone keyboard's Enter key is not set up on forms, and submits a set too early | review | FRM-11 | S3 | recipe, goals, workout | D |  |  | open |  | 3 → |  |
| F-134 | Optional fields are not marked | review | FRM-12 | S3 | goals, workout | D |  |  | open |  | 2 → |  |
| F-137 | Three tabs open pages that do not show the tab's name | review | NAV-05 | S3 | log, progress, train | D |  |  | open |  | 3 → |  |
| F-138 | There is no shared page header, so every page builds its own | review | COD-05, NAV-06 | S3 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms | D |  |  | open |  | 20 → |  |
| F-139 | Browser titles of the month and 404 pages do not describe them | review | NAV-09 | S3 | logmonth, notfound | D |  |  | open |  | 2 → |  |
| F-144 | Seven pages have no main heading | review | A11Y-05 | S3 | logmonth, progress, trends, train, workout, exercise, notfound | D |  |  | open |  | 7 → |  |
| F-145 | Logged sets and calories left are too small to read at arm's length | review | GYM-02 | S3 | log, workout | D |  |  | open |  | 2 → |  |
| F-146 | Goal and set figures are too pale for bright light | review | GYM-04 | S3 | log, workout | D |  |  | open |  | 2 → |  |
| F-148 | Load and reps have no plus and minus buttons | review | GYM-08 | S3 | workout | D |  |  | open |  | 1 → |  |
| F-149 | Add on My foods and New on Recipes exist only in the top corner | review | GYM-10 | S3 | foods, recipes | D |  |  | open |  | 2 → |  |
| F-150 | Recipe macros mix whole numbers and decimals in one row | review | CNT-02 | S3 | recipe | D |  |  | open |  | 1 → |  |
| F-151 | The macro total on Profile has no thousands separator | review | CNT-02 | S3 | goals | D |  |  | open |  | 1 → |  |
| F-152 | Legal pages show the date as year-month-day numbers | review | CNT-03 | S3 | privacy, terms | D |  |  | open |  | 2 → |  |
| F-153 | Food and exercise names mix capital styles | review | CNT-04 | S3 | foods, workout, addsheet, exercisepicker | D |  |  | open |  | 4 → |  |
| F-154 | The buttons New and Past day are not verbs | review | CNT-05 | S3 | recipes, train | D |  |  | open |  | 2 → |  |
| F-155 | The Label button does not say it photographs a nutrition label | review | CNT-05 | S3 | addsheet, foodsave, addingredient | D |  |  | open |  | 3 → |  |
| F-156 | Recipe units stay singular for amounts above one | review | CNT-09 | S3 | recipe | D |  |  | open |  | 1 → |  |
| F-157 | Recent foods mix four calorie bases, so rows cannot be compared | review | CNT-09 | S3 | addsheet | D |  |  | open |  | 1 → |  |
| F-158 | The legal pages give a personal mailbox as the contact | review | CNT-10 | S3 | privacy, terms | D |  |  | open |  | 2 → |  |
| F-160 | Progress, Trends and Train block input for too long while loading | review | PRF-04 | S3 | progress, trends, train | D |  |  | open |  | 3 → |  |
| F-161 | Every page loads about twice the JavaScript budget | review | PRF-05 | S3 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound | D |  |  | open |  | 14 → |  |
| F-162 | Opening the add sheet drops frames | review | PRF-10 | S3 | addsheet | D |  |  | open |  | 1 → |  |
| F-163 | One failed section replaces the whole page | review | RES-05 | S3 | progress, trends | D |  |  | open |  | 2 → |  |
| F-165 | The install icon set has no 192 px icon and no safe zone | review | RES-08 | S3 | log | D |  |  | open |  | 1 → |  |
| F-174 | Check that the manual food form marks optional fields | gap | FRM-12 | S3 | foodsave | D |  |  | open |  |  |  |
| F-175 | Check that the chosen month survives a reload | gap | NAV-07 | S3 | logmonth | D |  |  | open |  |  |  |
| F-177 | Check that every sheet and menu opens without dropped frames | gap | PRF-10 | S3 | addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker | D |  |  | open |  |  |  |
| F-178 | Check that legal and 404 pages are not blank on a slow network | gap | RES-03 | S3 | privacy, terms, notfound | D |  |  | open |  |  |  |
| F-180 | Check that the recipe page loads its fonts without a shift | gap | TYP-12 | S3 | recipe | D |  |  | open |  |  |  |
| F-182 | Check the empty day on the log | gap | VIS-09 | S3 | log | D |  |  | open |  |  |  |
| F-188 | Check strawberry and light themes at the widths and text sizes the review skipped | gap |  | S3 |  | D |  |  | open |  |  |  |
| F-189 | Measure load times with Lighthouse, which the review could not run | gap |  | S3 |  | D |  |  | open |  |  |  |
| F-073 | Recipe amount fields start at different positions | review | VIS-08 | S4 | recipe | D |  |  | open |  | 1 → |  |
| F-086 | Capital labels use three letter spacings, and one label is too long for capitals | review | TYP-08 | S4 | log, progress, train | D |  |  | open |  | 3 → |  |
| F-087 | Calendar cards use three greys for text | review | TYP-09 | S4 | progress, train | D |  |  | open |  | 2 → |  |
| F-088 | Titles can wrap to a single word on the last line | review | TYP-11 | S4 | recipe, deleterecipeconfirm | D |  |  | open |  | 2 → |  |
| F-095 | The same icon appears in different sizes | review | SHP-06 | S4 | log, goals | D |  |  | open |  | 2 → |  |
| F-120 | The Today title sits off centre | review | VIS-05, VIS-07 | S4 | log | D |  |  | open |  | 2 → |  |
| F-121 | Today on the month page is a square outline among round rings | review | VIS-05, VIS-08 | S4 | logmonth | D |  |  | open |  | 2 → |  |
| F-132 | Fields for short numbers span the full width | review | FRM-10 | S4 | goals, weighin | D |  |  | open |  | 2 → |  |
| F-147 | The screen can sleep between sets | review | GYM-07 | S4 | workout | D |  |  | open |  | 1 → |  |
| F-168 | The drawer component differs from the project's pinned style | review | COD-07 | S4 | addsheet, entrydrawer, foodsave, newrecipe, addingredient, whichday, weighin, exercisepicker | D |  |  | open |  | 8 → |  |
| F-173 | Compare the interface components with the registry's pinned style | gap | COD-07 | S4 | log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound, addsheetmenu, deleterecipeconfirm, goalshint, thememenu | D |  |  | open |  |  |  |
| F-181 | Check that an open session shows progress through its exercises | gap | USA-14 | S4 | workout | D |  |  | open |  |  |  |
