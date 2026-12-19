/**
 * Random events system for the Terraforming Mars Roguelike mode.
 *
 * At the start of each generation's action phase (Gen 2+, or Gen 1+ in debug mode),
 * a roguelike run rolls against the player's effective event chance. When triggered,
 * a pending event is attached to `player.roguelikeData.pendingEvent` and presented
 * to the client as an interactive minigame overlay. Completing (or skipping) the
 * minigame submits the score to the server, which clamps/validates it and awards
 * tiered in-run bonuses.
 */

export const RunEventType = {
  MARS_DEFENSE: 'mars_defense',
} as const;
export type RunEventType = typeof RunEventType[keyof typeof RunEventType];

/** Base per-generation random event chance (rare by default; upgradeable in the trees). */
export const BASE_RANDOM_EVENT_CHANCE = 0.02;

/** Hard cap on per-generation random event chance in normal (non-debug) runs. */
export const MAX_RANDOM_EVENT_CHANCE = 0.35;

/** Server-side upper bound on submitted Mars Defense score to prevent abuse. */
export const MARS_DEFENSE_MAX_SCORE = 8000;

/** Pending random event persisted on the player until resolved or skipped. */
export interface PendingRunEvent {
  /** Unique token for this trigger instance (prevents double-claiming). */
  id: string;
  type: RunEventType;
  generation: number;
  /** Resource reward multiplier (1.0 = base). */
  rewardMultiplier: number;
  triggeredByDebug?: boolean;
}

/** Record of a resolved random event during the current run. */
export interface CompletedRunEvent {
  id: string;
  type: RunEventType;
  generation: number;
  score: number;
  tierLabel: string;
  rewardSummary: string;
}

/** Concrete in-run reward bundle granted upon resolving an event. */
export interface RunEventReward {
  tier: number;
  tierLabel: string;
  megacredits: number;
  steel: number;
  titanium: number;
  plants: number;
  heat: number;
  tr: number;
}

export interface MarsDefenseTierDef {
  tier: number;
  minScore: number;
  label: string;
  megacredits: number;
  steel: number;
  titanium: number;
  plants: number;
  heat: number;
  tr: number;
}

/** Score thresholds and base rewards for the Mars Defense Space Invaders event. */
export const MARS_DEFENSE_TIERS: ReadonlyArray<MarsDefenseTierDef> = [
  {tier: 0, minScore: 0, label: 'Perimeter Breached', megacredits: 0, steel: 0, titanium: 0, plants: 0, heat: 0, tr: 0},
  {tier: 1, minScore: 200, label: 'Skirmish Repelled', megacredits: 5, steel: 0, titanium: 0, plants: 0, heat: 0, tr: 0},
  {tier: 2, minScore: 600, label: 'Sector Secured', megacredits: 8, steel: 2, titanium: 0, plants: 0, heat: 0, tr: 0},
  {tier: 3, minScore: 1200, label: 'Orbital Victory', megacredits: 12, steel: 2, titanium: 2, plants: 0, heat: 0, tr: 0},
  {tier: 4, minScore: 2000, label: 'Ace Defender', megacredits: 16, steel: 3, titanium: 2, plants: 3, heat: 0, tr: 0},
  {tier: 5, minScore: 3000, label: 'Hero of Mars', megacredits: 22, steel: 3, titanium: 3, plants: 4, heat: 0, tr: 1},
];

/** Compute effective per-generation event chance from upgrade + ascension bonuses. */
export function computeEffectiveEventChance(
  upgradeChanceBonus: number,
  ascensionChanceBonus: number,
  debugEvents: boolean = false,
): number {
  if (debugEvents) {
    return 1;
  }
  const raw = BASE_RANDOM_EVENT_CHANCE + Math.max(0, upgradeChanceBonus) + Math.max(0, ascensionChanceBonus);
  return Math.min(MAX_RANDOM_EVENT_CHANCE, Math.max(0, raw));
}

/** Compute effective event reward multiplier from upgrade + ascension bonuses. */
export function computeEffectiveEventRewardMultiplier(
  upgradeRewardBonus: number,
  ascensionRewardBonus: number,
): number {
  return Math.round((1 + Math.max(0, upgradeRewardBonus) + Math.max(0, ascensionRewardBonus)) * 100) / 100;
}

/** Clamp a raw score submitted for Mars Defense. */
export function clampMarsDefenseScore(rawScore: number): number {
  if (!Number.isFinite(rawScore) || rawScore <= 0) {
    return 0;
  }
  return Math.min(MARS_DEFENSE_MAX_SCORE, Math.floor(rawScore));
}

/** Map a Mars Defense score and reward multiplier to concrete in-run bonuses. */
export function computeMarsDefenseReward(
  rawScore: number,
  rewardMultiplier: number = 1,
): RunEventReward {
  const score = clampMarsDefenseScore(rawScore);
  const mult = Math.max(1, Number.isFinite(rewardMultiplier) ? rewardMultiplier : 1);
  let matched = MARS_DEFENSE_TIERS[0];
  for (const tier of MARS_DEFENSE_TIERS) {
    if (score >= tier.minScore) {
      matched = tier;
    }
  }
  const scale = (n: number): number => (n > 0 ? Math.round(n * mult) : 0);
  return {
    tier: matched.tier,
    tierLabel: matched.label,
    megacredits: scale(matched.megacredits),
    steel: scale(matched.steel),
    titanium: scale(matched.titanium),
    plants: scale(matched.plants),
    heat: scale(matched.heat),
    tr: matched.tr,
  };
}

/**
 * Chance [0..1] that a Mars Defense score awards a bonus Orbital Relic Cache.
 * Boosted by the player's Luck stat (+0.5% per Luck point).
 */
export function computeMarsDefenseRelicDropChance(rawScore: number, luck: number = 0): number {
  const score = clampMarsDefenseScore(rawScore);
  const luckBonus = Math.max(0, luck) * 0.005;
  if (score >= 3800) {
    return 1;
  }
  if (score >= 2800) {
    return Math.min(0.95, 0.60 + luckBonus);
  }
  if (score >= 1500) {
    return Math.min(0.75, 0.25 + luckBonus);
  }
  return 0;
}

/** Format a RunEventReward as a short human-readable string (e.g. "+12 M€, +2 Steel"). */
export function formatRunEventReward(reward: RunEventReward): string {
  const parts: string[] = [];
  if (reward.megacredits > 0) {
    parts.push(`+${reward.megacredits} M€`);
  }
  if (reward.steel > 0) {
    parts.push(`+${reward.steel} Steel`);
  }
  if (reward.titanium > 0) {
    parts.push(`+${reward.titanium} Titanium`);
  }
  if (reward.plants > 0) {
    parts.push(`+${reward.plants} Plants`);
  }
  if (reward.heat > 0) {
    parts.push(`+${reward.heat} Heat`);
  }
  if (reward.tr > 0) {
    parts.push(`+${reward.tr} TR`);
  }
  return parts.length > 0 ? parts.join(', ') : 'No salvage';
}
