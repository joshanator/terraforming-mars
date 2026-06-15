/**
 * Ascension-point progression for the roguelike system.
 *
 * Ascension points are earned from XP accumulated during the *current ascension
 * cycle* (totalXP minus the cycle's starting XP baseline). The conversion rate is
 * flat and identical every cycle: cycle XP / XP_PER_POINT.
 *
 * Upgrade costs scale separately based on how many ascension nodes are already
 * unlocked (see AscensionTree.ts).
 */

/** Tunable constants for ascension-point earning. */
export const ASCENSION_POINTS = {
  /** Cycle XP required for each ascension point (same every ascension). */
  XP_PER_POINT: 1000,
} as const;

/** Total ascension points earned for cycle XP accumulated this ascension. */
export function getEarnedAscensionPoints(cycleXP: number): number {
  if (cycleXP <= 0) {
    return 0;
  }
  return Math.floor(cycleXP / ASCENSION_POINTS.XP_PER_POINT);
}

/** XP accumulated during the current ascension cycle (excludes the cycle baseline). */
export function getAscensionCycleXP(totalXP: number, cycleStartXP: number = 0): number {
  return Math.max(0, totalXP - cycleStartXP);
}

/** Progress toward the next ascension point, for display. */
export interface AscensionPointProgress {
  /** Ascension points earned so far this cycle. */
  earned: number;
  /** Cycle XP accumulated. */
  totalXP: number;
  /** Cycle XP earned toward the next point. */
  xpIntoCurrent: number;
  /** Cycle XP required for each ascension point. */
  xpForNext: number;
  /** Cycle XP still needed to earn the next point. */
  xpToNext: number;
}

/** Compute ascension-point progress details from cycle XP. */
export function getAscensionPointProgress(cycleXP: number): AscensionPointProgress {
  const earned = getEarnedAscensionPoints(cycleXP);
  const xpIntoCurrent = cycleXP % ASCENSION_POINTS.XP_PER_POINT;
  const xpForNext = ASCENSION_POINTS.XP_PER_POINT;
  return {
    earned,
    totalXP: cycleXP,
    xpIntoCurrent,
    xpForNext,
    xpToNext: xpForNext - xpIntoCurrent,
  };
}
