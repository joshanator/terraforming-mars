import {CardName} from '../cards/CardName';
import {CardProgress, SerializedCardProgress} from './CardProgress';
import {UpgradeTreeState, calculateSpentUpgradePoints, calculateUpgradeBonuses} from './UpgradeTreeState';
import {getLevel, getTotalUpgradePoints} from './Leveling';
import {AscensionTreeState, computeAscensionEffects, getSpentAscensionPointsFromUnlocks} from './AscensionTree';
import {
  getAscensionCycleXP,
  getEarnedAscensionPoints,
  getHighestAscensionRecordXPMultiplier,
} from './AscensionPoints';
import {PendingRelicDraft, RunRelicId} from './RunRelics';
import {PendingContractDraft, RunContractId} from './RunContracts';
import {CompletedRunEvent, PendingRunEvent, RunEventType} from './RunEvents';
import {ALL_MECHANIC_TUTORIAL_IDS} from './MechanicTutorials';

/**
 * Player's persistent roguelike progression profile.
 * Saved as JSON and persists across game sessions.
 */

/** Current profile schema version for migrations */
export const PROFILE_VERSION = 10;

/** Maximum number of recent runs retained in profile.runHistory */
export const MAX_RUN_HISTORY = 25;

/** Per-run roguelike bonuses persisted on the Player so mid-run reloads keep modifiers intact. */
export interface RoguelikePlayerData {
  startingVP?: number;
  startingMCBonus: number;
  startingSteelBonus: number;
  startingTitaniumBonus: number;
  startingPlantsBonus: number;
  startingEnergyBonus: number;
  startingHeatBonus: number;
  productionMegacreditsBonus: number;
  productionSteelBonus: number;
  productionTitaniumBonus: number;
  productionPlantsBonus: number;
  productionEnergyBonus: number;
  productionHeatBonus: number;
  cardCostIncrease: number;
  /** Relics claimed during Orbital Supply Drops this run */
  chosenRelics?: RunRelicId[];
  /** Generation numbers where a Supply Drop has already been queued */
  supplyDropGensTriggered?: number[];
  /** Mission contracts rolled for this run */
  contracts?: RunContractId[];
  /** Mission contracts completed by end of run */
  completedContracts?: RunContractId[];
  /** Optional deterministic run seed label */
  seed?: string;
  /** Currently active random event awaiting minigame resolution */
  pendingEvent?: PendingRunEvent;
  /** Generations where a random event has already fired */
  eventGensTriggered?: number[];
  /** Completed random events this run */
  completedEvents?: CompletedRunEvent[];
  /** Debug mode: auto-trigger random events every generation & expose manual trigger */
  debugEvents?: boolean;
  /** Debug mode: override Luck to maximum (200) to test max rarity & edition odds */
  debugMaxLuck?: boolean;
  /** Currently active 1-of-3 relic draft awaiting selection in RelicDraftModal */
  pendingRelicDraft?: PendingRelicDraft;
  /** Currently active contract draft awaiting selection in ContractDraftModal */
  pendingContractDraft?: PendingContractDraft;
  /** Cumulative in-run Luck gained from luck-promoting relics */
  runLuckBonus?: number;
  /** Played free/single-choice ActionCards toggled to auto-trigger at turn start */
  autoActionCards?: CardName[];
  /** Active opt-in Mission Protocols for this run */
  activeProtocols?: import('./RunProtocols').RunProtocolId[];
  /** Number of project cards played during the current generation (used by Mythic Singularity Prism) */
  cardsPlayedThisGen?: number;
  /** Balatro-style Card Editions assigned to cards during this run (keyed by CardName) */
  cardEditions?: Record<string, import('./CardEditions').CardEdition>;
  /** Variable bonus sell value (+M€ above base 1 M€) for Vintage-edition cards */
  cardSellValueBonus?: Record<string, number>;
  /** Current generation's Mid-Run Orbital Black Market shop state */
  blackMarket?: import('./BlackMarket').BlackMarketState;
}

/** Summary record of a completed roguelike run stored in profile.runHistory */
export interface RunHistoryEntry {
  timestamp: number;
  boardName: string;
  corporationName: string;
  won: boolean;
  aborted: boolean;
  finalVP: number;
  generations: number;
  cardsPlayed: number;
  tilesPlaced: number;
  xpEarned: number;
  relics: RunRelicId[];
  contractsCompleted: number;
  contractsTotal: number;
  seed?: string;
}

/** Lifetime statistics for the profile */
export interface ProfileStats {
  totalRuns: number;
  totalWins: number;
  totalLosses: number;
  totalVP: number;
  totalCardsPlayed: number;
  totalTilesPlaced: number;
  highestVP: number;
  fastestWin: number | null; // generation count, null if never won
  currentWinStreak: number;
  longestWinStreak: number;
}

/** Creates default profile stats */
export function createProfileStats(): ProfileStats {
  return {
    totalRuns: 0,
    totalWins: 0,
    totalLosses: 0,
    totalVP: 0,
    totalCardsPlayed: 0,
    totalTilesPlaced: 0,
    highestVP: 0,
    fastestWin: null,
    currentWinStreak: 0,
    longestWinStreak: 0,
  };
}

/** Tracks an in-progress roguelike run so players can resume across devices. */
export interface RoguelikeActiveRun {
  gameId: string;
  playerId: string;
  startedAt: number;
}

/** Complete roguelike profile */
export interface RoguelikeProfile {
  /** Schema version for migrations */
  version: number;
  /** Profile unique identifier */
  id: string;
  /** Optional Firebase Auth UID of the user who owns this profile */
  ownerUid?: string;
  /** Display name */
  name: string;
  /** Total XP accumulated */
  totalXP: number;
  /**
   * XP baseline at the start of the current ascension cycle. Ascension-point
   * math uses only XP earned above this value during the cycle.
   */
  ascensionCycleStartXP: number;
  /**
   * Number of times the player has ascended (prestiged). Also serves as the
   * profile's current ascension level.
   */
  ascensionCount: number;
  /**
   * Legacy: previously the selected linear ascension level. Retained for
   * backwards compatibility with older saves; no longer drives gameplay.
   * Ascension is now an upgrade tree (see `ascensionTree`).
   */
  ascensionLevel: number;
  /**
   * Total ascension points earned across all ascensions. Points are granted by
   * the explicit Ascend action (which resets the rest of the profile), not
   * derived from `totalXP`. Available points = this minus points already spent
   * on the ascension tree.
   */
  ascensionPoints: number;
  /** Upgrade tree state */
  upgradeTree: UpgradeTreeState;
  /** Ascension tree state (nodes bought with ascension points) */
  ascensionTree: AscensionTreeState;
  /** Per-card progress (serialized as array) */
  cardProgress: SerializedCardProgress[];
  /** Lifetime statistics across the entire profile (kept through ascensions) */
  stats: ProfileStats;
  /** Statistics for the current ascension cycle (reset on each ascend) */
  ascensionStats: ProfileStats;
  /**
   * Most ascension points earned in a single ascend. Banked when ascending and
   * used for a permanent XP multiplier on future runs.
   */
  highestAscensionPointsRecord?: number;
  /** Optional active run metadata for cross-device resume */
  activeRun?: RoguelikeActiveRun;
  /** Recent completed runs (newest first, capped at MAX_RUN_HISTORY) */
  runHistory?: RunHistoryEntry[];
  /** Custom cards unlocked by rare Blueprint Relics for the duration of the current ascension */
  ascensionUnlockedCards?: CardName[];
  /** Lifetime Codex discoveries kept across ascensions */
  discoveredRelics?: RunRelicId[];
  discoveredContracts?: RunContractId[];
  discoveredEvents?: RunEventType[];
  discoveredProtocols?: import('./RunProtocols').RunProtocolId[];
  /** Mechanic tutorial popups already shown/dismissed on this profile */
  seenTutorials?: import('./MechanicTutorials').MechanicTutorialId[];
  /**
   * Profile-wide XP & card progression speed multiplier chosen at profile creation.
   * All balancing and testing uses the default 1x speed.
   */
  progressionSpeed?: ProgressionSpeed;
  /** Timestamp of profile creation */
  createdAt: number;
  /** Timestamp of last update */
  updatedAt: number;
}

export const PROGRESSION_SPEED_OPTIONS = [0.5, 1, 2, 4] as const;
export type ProgressionSpeed = typeof PROGRESSION_SPEED_OPTIONS[number];

export interface CreateProfileOptions {
  skipTutorials?: boolean;
  progressionSpeed?: ProgressionSpeed;
}

export function isValidProgressionSpeed(value: unknown): value is ProgressionSpeed {
  return typeof value === 'number' &&
    (PROGRESSION_SPEED_OPTIONS as ReadonlyArray<number>).includes(value);
}

export function getProfileProgressionSpeed(
  profile?: Pick<RoguelikeProfile, 'progressionSpeed'>,
): ProgressionSpeed {
  const speed = profile?.progressionSpeed;
  return isValidProgressionSpeed(speed) ? speed : 1;
}

/** Generate a unique profile ID */
export function generateProfileId(): string {
  return 'profile_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

/** Creates a new empty profile */
export function createProfile(name: string, options?: CreateProfileOptions): RoguelikeProfile {
  const now = Date.now();
  const progressionSpeed: ProgressionSpeed = isValidProgressionSpeed(options?.progressionSpeed) ?
    options.progressionSpeed : 1;
  return {
    version: PROFILE_VERSION,
    id: generateProfileId(),
    name,
    totalXP: 0,
    ascensionCycleStartXP: 0,
    ascensionCount: 0,
    ascensionLevel: 0,
    ascensionPoints: 0,
    upgradeTree: {
      unlockedNodes: [],
      bannedCards: [],
    },
    ascensionTree: {
      unlockedNodes: [],
    },
    cardProgress: [],
    stats: createProfileStats(),
    ascensionStats: createProfileStats(),
    seenTutorials: options?.skipTutorials ? [...ALL_MECHANIC_TUTORIAL_IDS] : [],
    progressionSpeed,
    createdAt: now,
    updatedAt: now,
  };
}

/** Helper to get card progress from profile */
export function getCardProgress(profile: RoguelikeProfile, cardName: CardName): CardProgress | undefined {
  const entry = profile.cardProgress.find((cp) => cp.cardName === cardName);
  return entry?.progress;
}

/** Helper to set card progress in profile */
export function setCardProgress(profile: RoguelikeProfile, cardName: CardName, progress: CardProgress): void {
  const existingIndex = profile.cardProgress.findIndex((cp) => cp.cardName === cardName);
  if (existingIndex >= 0) {
    profile.cardProgress[existingIndex].progress = progress;
  } else {
    profile.cardProgress.push({cardName, progress});
  }
  profile.updatedAt = Date.now();
}

/** Current account level derived from accumulated XP. */
export function getProfileLevel(profile: RoguelikeProfile): number {
  return getLevel(profile.totalXP);
}

/** Upgrade points already spent unlocking tree nodes. */
export function getSpentUpgradePoints(profile: RoguelikeProfile): number {
  return calculateSpentUpgradePoints(profile.upgradeTree);
}

/** Free upgrade points from cycle-funding ascension unlocks (not from XP or level). */
export function getCycleFundingUpgradePoints(profile: RoguelikeProfile): number {
  return computeAscensionEffects(profile.ascensionTree?.unlockedNodes ?? []).upgradePointsBonus;
}

/** Upgrade points available to spend (from leveling, cycle funding, minus spent). */
export function getAvailableUpgradePoints(profile: RoguelikeProfile): number {
  return getTotalUpgradePoints(profile.totalXP) +
    getCycleFundingUpgradePoints(profile) -
    getSpentUpgradePoints(profile);
}

/**
 * Whether the player currently has the Ascension Protocol upgrade unlocked.
 * This gates the *Ascend* action (which resets the upgrade tree, removing this
 * unlock), so it must be re-bought before ascending again.
 */
export function isAscensionUnlocked(profile: RoguelikeProfile): boolean {
  return calculateUpgradeBonuses(profile.upgradeTree).ascensionUnlocked;
}

/**
 * Whether the ascension tree should be visible and spendable. Once a player has
 * unlocked ascension at least once (or already earned/banked ascension points),
 * they keep access to the ascension tree even after ascending resets the
 * Ascension Protocol upgrade.
 */
export function isAscensionTreeAvailable(profile: RoguelikeProfile): boolean {
  return isAscensionUnlocked(profile) ||
    (profile.ascensionCount ?? 0) > 0 ||
    (profile.ascensionPoints ?? 0) > 0;
}

/** Ascension points already spent unlocking ascension tree nodes. */
export function getSpentAscensionPoints(profile: RoguelikeProfile): number {
  return getSpentAscensionPointsFromUnlocks(profile.ascensionTree?.unlockedNodes ?? []);
}

/** Ascension points available to spend (lifetime earned minus already spent). */
export function getAvailableAscensionPoints(profile: RoguelikeProfile): number {
  return (profile.ascensionPoints ?? 0) - getSpentAscensionPoints(profile);
}

/**
 * XP earned during the current ascension cycle (excludes starting-cycle bonuses).
 */
export function getProfileAscensionCycleXP(profile: RoguelikeProfile): number {
  return getAscensionCycleXP(profile.totalXP, profile.ascensionCycleStartXP ?? 0);
}

/**
 * Ascension points the player would earn by ascending right now, based on the
 * XP accumulated this cycle. This is what gets converted into permanent
 * ascension points (and added to `ascensionPoints`) when ascending.
 */
export function getPendingAscensionPoints(profile: RoguelikeProfile): number {
  return getEarnedAscensionPoints(getProfileAscensionCycleXP(profile));
}

/** Best single-ascend haul of ascension points (0 if never ascended). */
export function getHighestAscensionPointsRecord(profile: RoguelikeProfile): number {
  return profile.highestAscensionPointsRecord ?? 0;
}

/** Permanent XP multiplier from the best ascension-point haul. */
export function getProfileHighestAscensionRecordXPMultiplier(profile: RoguelikeProfile): number {
  return getHighestAscensionRecordXPMultiplier(getHighestAscensionPointsRecord(profile));
}

/**
 * Whether the player may ascend: they must have unlocked Ascension Protocol and
 * have accumulated enough XP this cycle to earn at least one ascension point.
 */
export function canAscend(profile: RoguelikeProfile): boolean {
  return isAscensionUnlocked(profile) && getPendingAscensionPoints(profile) >= 1;
}

/** Validate profile structure */
export function isValidProfile(obj: unknown): obj is RoguelikeProfile {
  if (typeof obj !== 'object' || obj === null) {
    return false;
  }
  const profile = obj as Record<string, unknown>;

  return (
    typeof profile.version === 'number' &&
    typeof profile.id === 'string' &&
    typeof profile.name === 'string' &&
    typeof profile.totalXP === 'number' &&
    typeof profile.ascensionLevel === 'number' &&
    typeof profile.ascensionPoints === 'number' &&
    typeof profile.upgradeTree === 'object' &&
    Array.isArray(profile.cardProgress) &&
    typeof profile.stats === 'object'
  );
}
