/**
 * Ascension-point progression for the roguelike system.
 *
 * Ascension points are earned from XP accumulated during the *current ascension
 * cycle* (totalXP minus the cycle's starting XP baseline). Each successive point
 * in a cycle costs more cycle XP than the last.
 *
 * Upgrade costs scale separately based on how many ascension nodes are already
 * unlocked (see AscensionTree.ts).
 */

/** Tunable constants for ascension-point earning. */
export const ASCENSION_POINTS = {
  /** Cycle XP required to earn the first ascension point in a cycle. */
  BASE_XP_PER_POINT: 1000,
  /** Extra cycle XP added to each successive point cost in the same cycle. */
  XP_INCREMENT_PER_POINT: 250,
} as const;

/** Cycle XP required to earn the nth ascension point in a cycle (1-based). */
export function xpRequiredForAscensionPoint(pointNumber: number): number {
  if (pointNumber <= 0) {
    return 0;
  }
  return ASCENSION_POINTS.BASE_XP_PER_POINT +
    (pointNumber - 1) * ASCENSION_POINTS.XP_INCREMENT_PER_POINT;
}

/** Total cycle XP required to have earned `points` ascension points. */
export function cumulativeXPForAscensionPoints(points: number): number {
  if (points <= 0) {
    return 0;
  }
  const {BASE_XP_PER_POINT, XP_INCREMENT_PER_POINT} = ASCENSION_POINTS;
  return points * BASE_XP_PER_POINT + XP_INCREMENT_PER_POINT * (points * (points - 1)) / 2;
}

/** Total ascension points earned for cycle XP accumulated this ascension. */
export function getEarnedAscensionPoints(cycleXP: number): number {
  if (cycleXP <= 0) {
    return 0;
  }
  let earned = 0;
  while (cumulativeXPForAscensionPoints(earned + 1) <= cycleXP) {
    earned++;
  }
  return earned;
}

/** Tunable constants for the permanent XP multiplier from your best ascension haul. */
export const HIGHEST_ASCENSION_RECORD_XP = {
  /** Scales bonus sublinearly as coefficient × ln(points) (no cap, no runaway explosion). */
  CURVE_COEFFICIENT: 0.55,
} as const;

/** Bonus multiplier from a logarithmic curve (no cap, smooth across deep ascensions). */
export function getAscensionRecordXPBonus(points: number): number {
  if (points <= 1) {
    return 0;
  }
  return HIGHEST_ASCENSION_RECORD_XP.CURVE_COEFFICIENT * Math.log(points);
}

/** Permanent XP multiplier from the most ascension points earned in a single ascend. */
export function getHighestAscensionRecordXPMultiplier(points: number): number {
  const bonus = getAscensionRecordXPBonus(points);
  if (bonus <= 0) {
    return 1;
  }
  return Math.round((1 + bonus) * 100) / 100;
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
  /** Cycle XP required for the next ascension point. */
  xpForNext: number;
  /** Cycle XP still needed to earn the next point. */
  xpToNext: number;
}

/** Compute ascension-point progress details from cycle XP. */
export function getAscensionPointProgress(cycleXP: number): AscensionPointProgress {
  const earned = getEarnedAscensionPoints(cycleXP);
  const xpSpentOnEarned = cumulativeXPForAscensionPoints(earned);
  const xpIntoCurrent = cycleXP - xpSpentOnEarned;
  const xpForNext = xpRequiredForAscensionPoint(earned + 1);
  return {
    earned,
    totalXP: cycleXP,
    xpIntoCurrent,
    xpForNext,
    xpToNext: xpForNext - xpIntoCurrent,
  };
}
