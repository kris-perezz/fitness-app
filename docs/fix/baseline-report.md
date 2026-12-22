# First baseline report

Taken on 2026-12-22 on `fix/ui-backlog`, before any UI change. The counts are in [baseline.json](baseline.json).

**The baseline cannot be compared with 825 as a total.** The review's 825 is the number of rule and screen pairs that failed. The baseline counts every place that breaks a rule, so one failed pair can hold 90 places. It holds 4102 places, and that number only means something next to a later run of the same script.

## What it covers

| | Rules | Review failures |
|---|---|---|
| Counted by `npm run measure` | 15 | 230 |
| Not counted | 125 | 595 |
| All | 140 | 825 |

For the 595, the baseline cannot notice that something got worse. Only the test of each backlog row can. The reason for each of the 125 rules is in [unmeasured.json](../../scripts/fix/measure/unmeasured.json); most need a person to judge, an action such as saving or going offline, or another screen width.

Both measure a 390 px wide phone. The review used the production app with a real account and also looked at 1440 px. The baseline uses the local build, the seeded test user and a frozen clock.

## Screens and overlays that fail, review against baseline

There are 14 screens and 12 overlays. The baseline adds the workout set form as a view of its own, because the review counted it under the workout screen.

| Rule | What one count is | Review | Baseline | Places | Why they differ |
|---|---|---|---|---|---|
| INT-01 | A control under 44 px | 13 | 14 | 74 | Set form added |
| COL-01 | A text that is too faint, per theme | 14 | 15 | 119 | Set form and recipe delete dialog added, add sheet gone; see below |
| COL-02 | A focus mark or chart mark under 3:1, per theme | 25 | 26 | 944 | Set form added |
| COL-07 | A focus, today, selected or disabled mark under 3:1 | 25 | 26 | 331 | Set form added |
| LAY-01 | A spacing value that is not a multiple of 4 px | 26 | 27 | 634 | Set form added |
| SHP-01 | A box with a corner off the locked scale | 7 | 27 | 505 | Stricter rule; see below |
| TYP-01 | A text size off the locked scale | 15 | 16 | 232 | Entry drawer added; see below |
| TYP-02 | A text that is too small | 14 | 14 | 196 | Same screens |
| A11Y-01 | An axe violation, per theme | 8 | 13 | 589 | Strawberry added; see below |
| A11Y-06 | A text or control lost at 200% text | 18 | 19 | 415 | Set form added |

Except for the add sheet under COL-01, every screen and overlay that failed one of these rules in the review fails it here too.

The five code rules have no screens here. The review listed each finding under every screen that shows the component. The baseline counts it once, where it is written, apart for the app and for the registry components in `src/components/ui/`.

| Rule | What one count is | Review failures | App | Registry |
|---|---|---|---|---|
| COD-01 | A colour written into the code | 14 | 5 | 8 |
| COD-02 | A fixed size without a comment that gives the number | 14 | 4 | 10 |
| COD-03 | A fixed font size | 17 | 14 | 4 |
| COD-06 | A fixed corner or shadow | 18 | 4 | 12 |
| COD-09 | An inline style with a value that never changes | 2 | 2 | 0 |

## The large differences

- **SHP-01, 7 to 27.** The review accepted 14 and 19.6 px corners as the app's own steps. The locked scale (8, 12, 16 or a full pill) replaces them, so every view fails.
- **TYP-01, entry drawer.** Its 18 px text was one of the app's own steps too, and is not on the locked scale.
- **COL-01, add sheet.** The review found faint Open Food Facts badges in its recent foods. The seeded recent foods have no such badge, so the add sheet counts 0. The Foods screen shows the same badge and counts it. A fix for the badge must therefore be checked on Foods, or in the add sheet with another food.
- **COL-01, recipe delete dialog.** Its delete button measures 3.38:1 in strawberry. The review did not list it.
- **A11Y-01, 8 to 13.** The five extra views (Log, Workout, not found, the recipe delete dialog and the set form) fail only in strawberry. In dark and light, the same views fail for the same causes.
- **Counts within a screen** differ where they depend on the data. Train has 10 small targets here and had 3 in the review, Progress 31 and 28, Workout 4 and 8. The kinds are the same: calendar days, weigh-in rows and exercise links.

## How far to trust it

- Three measurements on this PC gave the same counts: the one that was saved and two after it.
- It has only run on Windows with Chrome. Fonts differ on the Linux machines of GitHub Actions, so text that only just fits may count differently there. That has not been tried.
- Only the first view of each overlay is measured. Other limits are listed per rule in `unmeasured.json`.

## Using it

- `node scripts/fix/with-local-db.mjs measure` fails when a count is higher than the baseline, missing from the new run, or not saved yet.
- Add `--save` to write lower counts. It refuses to save when any count rose or vanished, and `guard.mjs` refuses such a commit too.
- With `--now=<iso time>` the comparison is left out, because another moment shows other data.
