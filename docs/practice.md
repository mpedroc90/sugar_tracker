# Practice page

`/practice` drills the insulin calculation. Each round gives the factors, a blood sugar history and a meal. The user types the dose and gets marked, with the working shown.

It is a training aid, not medical advice.

## Files

| File                                                                                | Role                                                                                |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/pages/PracticePage.vue`                                                        | UI: factors card, chart, question, answer input, feedback, score.                   |
| `src/lib/practice.ts`                                                               | Pure logic: round generation, the liver rule, solving, answer parsing and checking. |
| `src/lib/localSettings.ts`                                                          | Factor source shared with the Calculator: local defaults and `buildSchedule`.       |
| `src/lib/insulin.ts`                                                                | `calculateDose`, the same dose maths the Calculator uses.                           |
| `src/lib/__tests__/practice.test.ts` and `src/pages/__tests__/PracticePage.test.ts` | Tests.                                                                              |

## Where the factors come from

`buildSchedule(source, patient, local)` returns the KE windows, correction windows, goal (`target`), max correction and rounding step.

- A patient is selected in the menu: that patient's factors.
- No patient: "This device" factors (care-plan defaults, or what was saved locally).

If a patient is selected but their factors are still loading, the page shows "Loading factors…". It does not fall back to the device factors.

Factors change with time of day. A round picks a meal time, and `factorForTime` finds the KE factor and correction factor for it. Times with no factor window are skipped.

## The dose

Same as the Calculator (`calculateDose`):

```
carb dose        = KE × KE factor
correction dose  = (blood sugar − goal) ÷ correction factor     capped at the max
total            = carb dose + correction dose, never below 0, rounded to the step (0.5)
```

A blood sugar below the goal gives a negative correction, so it lowers the dose.

## The liver rule

After a low, the liver releases stored sugar, so blood sugar climbs back by itself. Correcting that rise would overshoot into another low, so the correction is skipped and only the carb dose is given.

`isRebound(history, glucose, mealTime)` is true when:

- a reading below 3.9 mmol/L (`LOW_GLUCOSE_MMOL`) was taken at most 2 hours (`REBOUND_WINDOW_MIN`, 120 minutes) before the meal, and
- the current blood sugar is back at or above 3.9.

A low older than 2 hours no longer blocks the correction. The correction is then given as usual, and the feedback says why the old low was ignored. Times are compared across midnight.

## Too low for insulin

If the current blood sugar is under 3.9 mmol/L, the expected dose is **0 IE**: treat the low first, whatever the carbs. `solve` returns `tooLow: true` and zeroes the dose. This is not a rebound, and the rule above does not apply.

This is only in the practice page. The Calculator still just warns and shows a dose.

The lowest value the exercises use is 2.5 mmol/L (`MIN_GLUCOSE`).

When `isRebound` is true, `solve` computes the dose with `applyCorrection: false`. It also computes the dose with the correction (`withCorrection`) so feedback can tell the user they corrected a rebound.

## How a round is generated

`generateRound(factorsAt, rng, reboundShare = 0.4, oldLowShare = 0.15, tooLowShare = 0.15)`:

1. Pick a meal time in 5 minute steps. Skip it if there are no factors for that time.
2. Make 3 or 4 earlier readings, 45–90 minutes apart, ending before the meal.
3. Pick a kind of round:
   - **Rebound (about 40%):** one reading in the 2 hour window is 2.5–3.8, the ones before it are higher (falling) and the ones after it climb. The current value is higher again.
   - **Old low (about 15%):** same shape, but the low is more than 2 hours before the meal. The correction applies. This is the trap for over-applying the rule.
   - **Too low (about 15%):** the current value is 2.5–3.8 after a falling series. The answer is 0 IE.
   - **No low (the rest):** a wandering series that never goes below 4.2.
4. Pick KE from 0.5 to 6 in 0.5 steps.
5. For rebound rounds, discard the round if skipping the correction would give the same rounded dose. This keeps the trap real. It retries up to 60 times, then returns `null`.

Pass a seeded `rng` for repeatable rounds, as the tests do.

## Marking

- The answer field has a calculator button. It opens a bottom sheet with a normal calculator (`CalculatorSheet.vue`: digits, `+ − × ÷`, brackets, `=`, `C`, backspace). **Use result** puts the number in the field. It is not rounded to the step: round it yourself. `evaluate` in `practice.ts` parses the sum (no `eval`).
- `parseDose` accepts `2.5` and `2,5`. Empty, non-numeric or negative input is rejected and does not count toward the score.
- `isCorrect` compares with a 0.001 tolerance against the rounded expected total.
- The feedback shows the carb line, the correction line (or the skipped line naming the low reading), warnings such as the max cap, and the total.
- Two tips: answering with the correction on a rebound round, and answering carbs only on a normal round.
- The score (correct / total) lives in the page and resets when the factors or patient change.

## Changing it

- Different liver rule: change `isRebound` and the generator in `generateRound` so the rounds match the rule. The generator tests check that every round matches `solve`.
- More or fewer rebound or old-low rounds: `reboundShare`, `oldLowShare`, `tooLowShare`.
- Longer or shorter window: `REBOUND_WINDOW_MIN`.
- Longer history: `MIN_HISTORY` and `MAX_HISTORY` in `practice.ts`. The minimum must stay at 3.
