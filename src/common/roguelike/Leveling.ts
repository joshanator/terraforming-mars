/**
 * Account-level leveling for the roguelike system.
 *
 * XP earned from runs is no longer spent directly on upgrades. Instead XP is
 * accumulated to gain levels (with a progressively increasing XP cost per
 * level), and each level grants upgrade points that are spent on the upgrade
 * tree. Level and upgrade points are always derived from `totalXP`, so nothing
 * extra needs to be persisted on the profile.
 *
 * Cumulative XP to reach level L follows an x·log(x) curve:
 *   floor(SCALE * L * ln(L + LOG_OFFSET))
 */

/** Tunable constants for the leveling curve. */
export const LEVELING = {
  /** Cumulative XP at ANCHOR_LEVEL sets the curve steepness. */
  ANCHOR_LEVEL: 1,
  /** Total XP required to reach ANCHOR_LEVEL (level 1 ≈ 50 XP by default). */
  ANCHOR_CUMULATIVE_XP: 50,
  /** Offset inside ln(level + offset); keeps cumulative XP at level 0 at zero. */
  LOG_OFFSET: 1,
  /** Upgrade points granted per level gained. */
  UPGRADE_POINTS_PER_LEVEL: 1,
} as const;

/** Scale factor for the x·log(x) cumulative curve. */
function levelingScale(): number {
  const {ANCHOR_LEVEL, ANCHOR_CUMULATIVE_XP, LOG_OFFSET} = LEVELING;
  const logTerm = ANCHOR_LEVEL * Math.log(ANCHOR_LEVEL + LOG_OFFSET);
  if (logTerm <= 0) {
    return ANCHOR_CUMULATIVE_XP;
  }
  return ANCHOR_CUMULATIVE_XP / logTerm;
}

/** Total cumulative XP required to reach `level` from scratch. */
export function cumulativeXPForLevel(level: number): number {
  if (level <= 0) {
    return 0;
  }
  return Math.floor(levelingScale() * level * Math.log(level + LEVELING.LOG_OFFSET));
}

/** XP needed to advance from `level` to `level + 1`. */
export function xpToAdvanceFromLevel(level: number): number {
  return cumulativeXPForLevel(level + 1) - cumulativeXPForLevel(level);
}

/** Current level for a given amount of accumulated XP. */
export function getLevel(totalXP: number): number {
  if (totalXP <= 0) {
    return 0;
  }
  let level = 0;
  while (totalXP >= cumulativeXPForLevel(level + 1)) {
    level++;
  }
  return level;
}

/** Progress toward the next level, for display. */
export interface LevelProgress {
  /** Current level. */
  level: number;
  /** Total XP accumulated. */
  totalXP: number;
  /** XP earned since reaching the current level. */
  xpIntoCurrentLevel: number;
  /** XP required to advance from the current level to the next. */
  xpForNextLevel: number;
  /** XP still needed to reach the next level. */
  xpToNextLevel: number;
}

/** Compute level progress details from accumulated XP. */
export function getLevelProgress(totalXP: number): LevelProgress {
  const level = getLevel(totalXP);
  const currentBase = cumulativeXPForLevel(level);
  const xpForNextLevel = xpToAdvanceFromLevel(level);
  const xpIntoCurrentLevel = totalXP - currentBase;
  return {
    level,
    totalXP,
    xpIntoCurrentLevel,
    xpForNextLevel,
    xpToNextLevel: xpForNextLevel - xpIntoCurrentLevel,
  };
}

/** Total upgrade points earned across all levels for the given XP. */
export function getTotalUpgradePoints(totalXP: number): number {
  return getLevel(totalXP) * LEVELING.UPGRADE_POINTS_PER_LEVEL;
}

/** XP total that corresponds to a number of upgrade points at cycle start. */
export function getXPForUpgradePoints(upgradePoints: number): number {
  return cumulativeXPForLevel(Math.max(0, upgradePoints));
}
