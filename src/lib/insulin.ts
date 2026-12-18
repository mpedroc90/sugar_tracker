/** A schedule entry: factor applies from `from` (hour 0-24, decimals ok) until the next entry. */
export interface Band {
  from: number;
  factor: number;
}

export interface DoseInput {
  /** Current blood glucose, mmol/L. Omit to skip correction. */
  glucose?: number | null;
  /** Carbohydrate units (KE) about to be eaten. */
  ke: number;
  /** KE factor: insulin units (IE) per 1 KE. */
  keFactor: number;
  /** Correction factor: mmol/L dropped by 1 IE. */
  correctionFactor: number;
  /** Correction target, mmol/L. */
  target: number;
  /** Add the correction part. Default true. Glucose warnings still apply when false. */
  applyCorrection?: boolean;
  /** Cap on the correction part, IE. Omit for no cap. */
  maxCorrection?: number | null;
  /** Insulin on board from earlier doses, IE. */
  insulinOnBoard?: number;
  /** Rounding step for the final dose, IE (e.g. 0.1, 0.5, 1). */
  step?: number;
}

export interface DoseResult {
  carbDose: number;
  /** Correction after cap. Negative when glucose is below target. */
  correctionDose: number;
  insulinOnBoard: number;
  /** Final dose rounded to step, never negative. */
  total: number;
  /** Unrounded total, never negative. */
  rawTotal: number;
  warnings: string[];
}

export const LOW_GLUCOSE_MMOL = 3.9;
export const HIGH_GLUCOSE_MMOL = 13.9;

export class InvalidDoseInputError extends Error {}

function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new InvalidDoseInputError(`${name} must be greater than 0`);
  }
}

function assertNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new InvalidDoseInputError(`${name} must be 0 or more`);
  }
}

/** Factor in effect at `hour` (0-24). Before the first band, the last band (previous day) applies. */
export function factorAt(bands: Band[], hour: number): number {
  if (bands.length === 0) throw new InvalidDoseInputError('No factor bands defined');
  const sorted = [...bands].sort((a, b) => a.from - b.from);
  let current = sorted[sorted.length - 1]!;
  for (const band of sorted) {
    if (band.from <= hour) current = band;
  }
  return current.factor;
}

export function calculateDose(input: DoseInput): DoseResult {
  const { ke, keFactor, correctionFactor, target } = input;
  const glucose = input.glucose ?? null;
  const applyCorrection = input.applyCorrection ?? true;
  const maxCorrection = input.maxCorrection ?? null;
  const insulinOnBoard = input.insulinOnBoard ?? 0;
  const step = input.step ?? 0.5;

  assertNonNegative('KE', ke);
  assertPositive('KE factor', keFactor);
  assertPositive('Correction factor', correctionFactor);
  assertPositive('Target glucose', target);
  assertNonNegative('Insulin on board', insulinOnBoard);
  assertPositive('Rounding step', step);
  if (glucose !== null) assertPositive('Glucose', glucose);
  if (maxCorrection !== null) assertNonNegative('Max correction', maxCorrection);

  const warnings: string[] = [];

  const carbDose = ke * keFactor;
  let correctionDose =
    glucose === null || !applyCorrection ? 0 : (glucose - target) / correctionFactor;
  if (maxCorrection !== null && correctionDose > maxCorrection) {
    correctionDose = maxCorrection;
    warnings.push(`Correction capped at the maximum of ${maxCorrection} IE.`);
  }

  const unclamped = carbDose + correctionDose - insulinOnBoard;
  const rawTotal = Math.max(0, unclamped);
  const total = Math.round(rawTotal / step) * step;

  if (glucose !== null && glucose < LOW_GLUCOSE_MMOL) {
    warnings.push(
      'Glucose is low (under 3.9 mmol/L). Treat the low first and ask your care team before dosing.',
    );
  }
  if (glucose !== null && glucose > HIGH_GLUCOSE_MMOL) {
    warnings.push(
      'Glucose is high (over 13.9 mmol/L). Check for ketones if advised by your care team.',
    );
  }
  if (unclamped < 0) {
    warnings.push('Insulin on board covers this need. Suggested dose is 0.');
  }

  return {
    carbDose,
    correctionDose,
    insulinOnBoard,
    total: Number(total.toFixed(2)),
    rawTotal,
    warnings,
  };
}
