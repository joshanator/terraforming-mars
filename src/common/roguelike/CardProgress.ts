import {CardName} from '../cards/CardName';

/**
 * Per-card progression tracking for the roguelike system.
 *
 * A card levels up by being PLAYED a certain number of times (see
 * playsForLevel). Each level grants 1 upgrade point, which the player spends
 * freely on that card's upgrades (see CardUpgrade.ts). There is no maximum
 * level — expensive cards need more levels to fully reduce their play cost.
 */

/** Plays required to advance from level `level` to `level + 1`. */
export function playsToAdvanceFromLevel(level: number): number {
  return level + 2;
}

/**
 * Cumulative plays required to reach `level` from scratch.
 * Level 0 = 0 plays; each step adds one more play than the previous step.
 */
export function playsForLevel(level: number): number {
  if (level <= 0) {
    return 0;
  }
  return (level + 1) * (level + 2) / 2 - 1;
}
export interface CardProgress {
  /** Number of times this card has been played across all runs (drives level) */
  timesPlayed: number;
  /** Current level, derived from timesPlayed. Each level grants 1 upgrade point. */
  level: number;
  /** Purchased upgrades: upgrade id -> ranks bought */
  upgrades: Record<string, number>;
  /** Cached: total M€ cost reduction from purchased upgrades */
  costReduction: number;
  /** Cached: bonus starting M€ when playing this corporation */
  startingMegaCreditsBonus: number;
  /** Cached: bonus multiplier for card effects (reserved; 1.0 = none) */
  bonusMultiplier: number;
  /**
   * Cached: whether this card is permanently banned via its own "Ban Card"
   * upgrade. A self-banned card never appears in runs and does NOT consume a
   * wildcard ban slot from the upgrade tree.
   */
  canBan: boolean;
  /** Cached: bonus to deck position (higher = more likely in opening hand) */
  deckPositionBonus: number;
  /** Cached: guaranteed to appear in starting project cards */
  mastered: boolean;
  /** Cached: free to keep when buying starting project cards */
  freeDeckPurchase: boolean;
}

/**
 * Legacy thresholds for levels 0–10 (matches the old fixed table).
 * Prefer playsForLevel() for new code.
 */
export const CARD_LEVEL_PLAY_THRESHOLDS: ReadonlyArray<number> = Array.from(
  {length: 11},
  (_, level) => playsForLevel(level),
);

/** Creates a new CardProgress with default values */
export function createCardProgress(): CardProgress {
  return {
    timesPlayed: 0,
    level: 0,
    upgrades: {},
    costReduction: 0,
    startingMegaCreditsBonus: 0,
    bonusMultiplier: 1.0,
    canBan: false,
    deckPositionBonus: 0,
    mastered: false,
    freeDeckPurchase: false,
  };
}

/** Calculate level from number of times played */
export function calculateCardLevel(timesPlayed: number): number {
  if (timesPlayed <= 0) {
    return 0;
  }
  return Math.max(0, Math.floor((-3 + Math.sqrt(9 + 8 * timesPlayed)) / 2));
}

/** Plays needed to reach the next level */
export function playsToNextLevel(timesPlayed: number): number {
  const level = calculateCardLevel(timesPlayed);
  return playsForLevel(level + 1) - timesPlayed;
}

/**
 * Combined card-progress multiplier from upgrade-tree and ascension-tree bonuses.
 * Each tree contributes a multiplier (product of its tiers); the trees multiply together.
 */
export function getCardProgressMultiplier(
  upgradeMultiplier: number = 1,
  ascensionMultiplier: number = 1,
  progressionSpeed: number = 1,
): number {
  return upgradeMultiplier * ascensionMultiplier * progressionSpeed;
}

/**
 * Scale play counts by combined card-progress multiplier (upgrades * ascension * profile speed).
 * Preserves fractional progress for 0.5x speed profiles and rounds for >1x multipliers.
 */
export function applyCardProgressMultiplier(plays: number, multiplier: number): number {
  if (plays <= 0 || multiplier === 1 || multiplier <= 0) {
    return plays;
  }
  if (multiplier < 1) {
    return Math.round(plays * multiplier * 100) / 100;
  }
  return Math.max(plays, Math.round(plays * multiplier));
}

/** Ensure card progress meets the ascension minimum starting level. */
export function applyCardStartingLevel(progress: CardProgress, startingLevel: number): CardProgress {
  if (startingLevel <= 0) {
    return progress;
  }
  const currentLevel = calculateCardLevel(progress.timesPlayed);
  if (currentLevel >= startingLevel) {
    return progress;
  }
  return grantCardLevels(progress, startingLevel - currentLevel);
}

/** Grant extra card levels without requiring additional plays. */
export function grantCardLevels(progress: CardProgress, levelsToGrant: number): CardProgress {
  if (levelsToGrant <= 0) {
    return progress;
  }
  const currentLevel = calculateCardLevel(progress.timesPlayed);
  const targetLevel = currentLevel + levelsToGrant;
  const timesPlayed = Math.max(progress.timesPlayed, playsForLevel(targetLevel));
  return {
    ...progress,
    timesPlayed,
    level: calculateCardLevel(timesPlayed),
    upgrades: progress.upgrades ?? {},
  };
}

/**
 * Record that a card was played `plays` times, updating timesPlayed and level.
 * Does NOT change purchased upgrades.
 */
export function recordCardPlays(progress: CardProgress, plays: number): CardProgress {
  const timesPlayed = progress.timesPlayed + plays;
  return {
    ...progress,
    timesPlayed,
    level: calculateCardLevel(timesPlayed),
    upgrades: progress.upgrades ?? {},
  };
}

/** Serialized format for CardProgress map */
export interface SerializedCardProgress {
  cardName: CardName;
  progress: CardProgress;
}
