import {CardName} from '../cards/CardName';
import {ASCENSION_TREE, AscensionNodeId} from './AscensionTree';
import {getHighestAscensionRecordXPMultiplier} from './AscensionPoints';
import {UPGRADE_TREE, UpgradeBonusType, UpgradeNodeId} from './UpgradeNode';
import {UpgradeXPEffects} from './UpgradeTreeState';
import {computeProtocolEffects, getRunProtocol, RunProtocolId} from './RunProtocols';

/**
 * XP reward calculation for post-game progression.
 */

/** One additive component within a multiplier group (e.g. Victory Lap II +0.25). */
export interface XPMultiplierComponent {
  label: string;
  /** Additive contribution within the group. */
  additiveValue: number;
  /** When true, shown as the base multiplier rather than a bonus. */
  isBase?: boolean;
}

/** A multiplier group that multiplies against other groups. */
export interface XPMultiplierGroup {
  label: string;
  multiplier: number;
  components: ReadonlyArray<XPMultiplierComponent>;
  /** Applied to base XP before ascension / upgrade bonuses. */
  appliesToSubtotal: boolean;
}

/** Full multiplier breakdown for the end-game screen. */
export interface XPMultiplierBreakdown {
  groups: ReadonlyArray<XPMultiplierGroup>;
}

export interface XPMultiplierContext {
  ascensionNodes: ReadonlyArray<AscensionNodeId>;
  upgradeNodes: ReadonlyArray<UpgradeNodeId>;
  /** Banked best ascension-point haul from a single ascend. */
  highestAscensionPointsRecord?: number;
  /** Active opt-in Mission Protocols for this run. */
  activeProtocols?: ReadonlyArray<RunProtocolId>;
  /** Profile progression speed multiplier (0.5, 1, 2, or 4; default 1). */
  progressionSpeed?: number;
}

/** Breakdown of XP earned from a single run */
export interface XPReward {
  /** XP from final victory points */
  vpXP: number;
  /** XP from cards played */
  cardsPlayedXP: number;
  /** XP from tiles placed */
  tilesPlacedXP: number;
  /** XP bonus for each completed global parameter */
  parameterBonusXP: number;
  /** XP from individual global parameter steps raised during the run */
  parameterStepsXP: number;
  /** XP earned from completed Mission Contracts */
  contractBonusXP: number;
  /** Bonus base XP for achieving a Full Terraform Mars victory */
  fullTerraformBonusXP?: number;
  /** Base XP before win / streak multipliers */
  baseXP: number;
  /** Multiplier applied to base XP when the run is a win (1 if lost) */
  winMultiplier: number;
  /** Multiplier from consecutive wins (1 if no streak bonus) */
  winStreakMultiplier: number;
  /** Win streak after this run (0 if lost or aborted without a win) */
  winStreak: number;
  /** Multiplier from ascension level */
  ascensionMultiplier: number;
  /** Multiplier from banked best ascension-point haul */
  ascensionRecordMultiplier: number;
  /** Multiplier from upgrade-tree XP bonuses */
  upgradeMultiplier: number;
  /** Multiplier applied when aborting early (1 = no penalty) */
  abortPenaltyMultiplier: number;
  /** Total XP after win/streak multipliers, before ascension/abort */
  subtotal: number;
  /** Final total XP earned */
  total: number;
  /** Active multipliers for the end-game breakdown */
  multiplierBreakdown: XPMultiplierBreakdown;
}

/** Complete XP summary for a run */
export interface RunXPSummary {
  /** Profile-level XP reward */
  profileXP: XPReward;
  /** Unique cards played this run (for per-card progress tracking) */
  cardsProgressed: CardName[];
  /** Raw run statistics, used to update lifetime profile stats */
  runStats: RunStats;
}

/** Constants for XP calculation */
export const XP_CONSTANTS = {
  /** Shared exponent for count → XP power curves (>1 rewards high totals more). */
  XP_CURVE_EXPONENT: 1.5,
  /** VP curve: ~90 earned VP is a good payout, ~150 is exceptional. */
  VP_XP_REFERENCE_COUNT: 90,
  VP_XP_REFERENCE_XP: 90,
  /** Cards curve: ~20 cards played is good, ~35 is exceptional. */
  CARDS_XP_REFERENCE_COUNT: 20,
  CARDS_XP_REFERENCE_XP: 20,
  /** Tiles curve: ~8 tiles placed is good, ~20 is exceptional. */
  TILES_XP_REFERENCE_COUNT: 8,
  TILES_XP_REFERENCE_XP: 24,
  /** XP per completed global parameter (temp, oxygen, ocean) */
  XP_PER_PARAMETER: 50,
  /** XP per individual global parameter step raised (rewards early terraforming progress) */
  XP_PER_PARAMETER_STEP: 4,
  /** Multiplier applied to base XP when the run is a win */
  WIN_XP_MULTIPLIER: 2,
  /** Additional streak multiplier per consecutive win beyond the first */
  WIN_STREAK_XP_MULTIPLIER_PER_WIN: 0.25,
  /** XP multiplier when aborting a run early */
  ABORT_XP_MULTIPLIER: 0.5,
  /** Extra base XP awarded for fully terraforming Mars */
  FULL_TERRAFORM_BONUS_XP: 100,
  /** Extra additive win XP multiplier for fully terraforming Mars (+0.5x -> 2.0x base) */
  FULL_TERRAFORM_WIN_BONUS_MULTIPLIER: 0.5,
} as const;

/** Run statistics needed for XP calculation */
export interface RunStats {
  finalVP: number;
  /** VP from starting TR (excluded from XP calculation) */
  startingVP: number;
  cardsPlayed: number;
  tilesPlaced: number;
  temperatureMaxed: boolean;
  oxygenMaxed: boolean;
  oceansMaxed: boolean;
  venusMaxed: boolean;
  won: boolean;
  /** True when Mars was fully terraformed (higher-tier victory than TR alone) */
  fullTerraformWin?: boolean;
  /** Whether the player aborted this run early */
  aborted?: boolean;
  /** Consecutive wins after this run (0 if the run was not a win) */
  winStreak: number;
  cardsPlayedList: CardName[];
  /** Number of generations completed in this run */
  generations?: number;
  /** Total global parameter steps raised during the run (temp + oxygen + oceans + venus) */
  globalParameterSteps?: number;
  /** Bonus XP earned from completed Mission Contracts */
  contractBonusXP?: number;
  contractsCompleted?: number;
  contractsTotal?: number;
  relicsChosen?: string[];
  boardName?: string;
  corporationName?: string;
  seed?: string;
  activeProtocols?: RunProtocolId[];
}

/** Streak multiplier on base XP (2+ consecutive wins in the current ascension cycle). */
export function calculateWinStreakMultiplier(
  won: boolean,
  winStreak: number,
  streakBonusPerWin: number = 0,
): number {
  if (!won || winStreak < 2) {
    return 1;
  }
  const perWin = XP_CONSTANTS.WIN_STREAK_XP_MULTIPLIER_PER_WIN + streakBonusPerWin;
  return 1 + (winStreak - 1) * perWin;
}

/**
 * XP from a count-based stat using a power curve calibrated at a reference point.
 */
export function calculateCurvedXP(
  count: number,
  referenceCount: number,
  referenceXP: number,
  exponent: number = XP_CONSTANTS.XP_CURVE_EXPONENT,
): number {
  if (count <= 0) {
    return 0;
  }
  const coefficient = referenceXP / Math.pow(referenceCount, exponent);
  return Math.floor(coefficient * Math.pow(count, exponent));
}

/** XP from earned victory points (final VP minus starting TR). */
export function calculateVPXP(earnedVP: number): number {
  return calculateCurvedXP(
    earnedVP,
    XP_CONSTANTS.VP_XP_REFERENCE_COUNT,
    XP_CONSTANTS.VP_XP_REFERENCE_XP,
  );
}

/** XP from cards played this run. */
export function calculateCardsPlayedXP(cardsPlayed: number): number {
  return calculateCurvedXP(
    cardsPlayed,
    XP_CONSTANTS.CARDS_XP_REFERENCE_COUNT,
    XP_CONSTANTS.CARDS_XP_REFERENCE_XP,
  );
}

/** XP from tiles placed this run. */
export function calculateTilesPlacedXP(tilesPlaced: number): number {
  return calculateCurvedXP(
    tilesPlaced,
    XP_CONSTANTS.TILES_XP_REFERENCE_COUNT,
    XP_CONSTANTS.TILES_XP_REFERENCE_XP,
  );
}

function getUnlockedUpgradeBonusNodes(
  upgradeNodes: ReadonlyArray<UpgradeNodeId>,
  bonusType: UpgradeBonusType,
): ReadonlyArray<{label: string; value: number}> {
  const unlocked = new Set(upgradeNodes);
  return UPGRADE_TREE
    .filter((node) => unlocked.has(node.id) && node.bonusType === bonusType)
    .map((node) => ({
      label: node.displayName ?? node.name,
      value: node.bonusValue,
    }));
}

function getUnlockedAscensionXPMultiplierNodes(
  ascensionNodes: ReadonlyArray<AscensionNodeId>,
): ReadonlyArray<{label: string; value: number}> {
  const unlocked = new Set(ascensionNodes);
  return ASCENSION_TREE
    .filter((node) => unlocked.has(node.id) && (node.effects.xpMultiplierBonus ?? 0) > 0)
    .map((node) => ({
      label: node.displayName ?? node.name,
      value: node.effects.xpMultiplierBonus ?? 0,
    }));
}

/** Build the active multiplier breakdown shown on the end-game screen. */
export function buildXPMultiplierBreakdown(
  stats: RunStats,
  upgradeXP: UpgradeXPEffects,
  multiplierContext: XPMultiplierContext,
  aborted: boolean,
): XPMultiplierBreakdown {
  const groups: XPMultiplierGroup[] = [];

  if (stats.won) {
    const winComponents: XPMultiplierComponent[] = [
      {label: 'Win bonus', additiveValue: XP_CONSTANTS.WIN_XP_MULTIPLIER, isBase: true},
    ];
    let fullTfBonus = 0;
    if (stats.fullTerraformWin) {
      fullTfBonus = XP_CONSTANTS.FULL_TERRAFORM_WIN_BONUS_MULTIPLIER;
      winComponents.push({label: '🌍 Full Terraform Victory', additiveValue: fullTfBonus});
    }
    for (const node of getUnlockedUpgradeBonusNodes(multiplierContext.upgradeNodes, UpgradeBonusType.XP_WIN_BONUS)) {
      winComponents.push({label: node.label, additiveValue: node.value});
    }
    groups.push({
      label: stats.fullTerraformWin ? 'Full Terraform Win' : 'Win',
      multiplier: XP_CONSTANTS.WIN_XP_MULTIPLIER + fullTfBonus + upgradeXP.xpWinBonus,
      components: winComponents,
      appliesToSubtotal: true,
    });

    if (stats.winStreak >= 2) {
      const streakComponents: XPMultiplierComponent[] = [
        {
          label: 'Streak rate per extra win',
          additiveValue: XP_CONSTANTS.WIN_STREAK_XP_MULTIPLIER_PER_WIN,
          isBase: true,
        },
      ];
      for (const node of getUnlockedUpgradeBonusNodes(multiplierContext.upgradeNodes, UpgradeBonusType.XP_STREAK_BONUS)) {
        streakComponents.push({label: node.label, additiveValue: node.value});
      }
      groups.push({
        label: `Win streak (${stats.winStreak})`,
        multiplier: calculateWinStreakMultiplier(stats.won, stats.winStreak, upgradeXP.xpStreakBonus),
        components: streakComponents,
        appliesToSubtotal: true,
      });
    }
  }

  const ascensionNodes = getUnlockedAscensionXPMultiplierNodes(multiplierContext.ascensionNodes);
  if (ascensionNodes.length > 0) {
    const ascensionMultiplier = ascensionNodes.reduce((product, node) => product * (1 + node.value), 1);
    groups.push({
      label: 'Ascension',
      multiplier: ascensionMultiplier,
      components: ascensionNodes.map((node) => ({label: node.label, additiveValue: node.value})),
      appliesToSubtotal: false,
    });
  }

  const recordPoints = multiplierContext.highestAscensionPointsRecord ?? 0;
  const ascensionRecordMultiplier = getHighestAscensionRecordXPMultiplier(recordPoints);
  if (ascensionRecordMultiplier > 1) {
    groups.push({
      label: `Best ascension (${recordPoints} pt${recordPoints === 1 ? '' : 's'})`,
      multiplier: ascensionRecordMultiplier,
      components: [{label: 'Ascension record bonus', additiveValue: ascensionRecordMultiplier - 1}],
      appliesToSubtotal: false,
    });
  }

  const upgradeMultiplierNodes = getUnlockedUpgradeBonusNodes(
    multiplierContext.upgradeNodes,
    UpgradeBonusType.XP_MULTIPLIER,
  );
  if (upgradeMultiplierNodes.length > 0) {
    const upgradeMultiplier = upgradeMultiplierNodes.reduce((product, node) => product * (1 + node.value), 1);
    groups.push({
      label: 'Mission Debrief',
      multiplier: upgradeMultiplier,
      components: upgradeMultiplierNodes.map((node) => ({label: node.label, additiveValue: node.value})),
      appliesToSubtotal: false,
    });
  }

  const protocolEffects = computeProtocolEffects(multiplierContext.activeProtocols);
  if (protocolEffects.activeProtocols.length > 0 && protocolEffects.xpMultiplier > 1) {
    const components: XPMultiplierComponent[] = [];
    for (const id of protocolEffects.activeProtocols) {
      const def = getRunProtocol(id);
      if (def) {
        components.push({label: `${def.icon} ${def.name}`, additiveValue: def.xpBonus});
      }
    }
    groups.push({
      label: `Mission Protocols (Heat ${protocolEffects.totalHeat})`,
      multiplier: protocolEffects.xpMultiplier,
      components,
      appliesToSubtotal: false,
    });
  }

  const progressionSpeed = multiplierContext.progressionSpeed ?? 1;
  if (progressionSpeed !== 1 && progressionSpeed > 0) {
    groups.push({
      label: 'Progression Speed',
      multiplier: progressionSpeed,
      components: [{label: `${progressionSpeed}× profile speed`, additiveValue: progressionSpeed, isBase: true}],
      appliesToSubtotal: false,
    });
  }

  if (aborted) {
    groups.push({
      label: 'Abort penalty',
      multiplier: XP_CONSTANTS.ABORT_XP_MULTIPLIER,
      components: [{label: 'Early abort', additiveValue: XP_CONSTANTS.ABORT_XP_MULTIPLIER, isBase: true}],
      appliesToSubtotal: false,
    });
  }

  return {groups};
}

/**
 * Calculate XP reward for a completed run.
 * @param ascensionMultiplier The run's XP multiplier, derived from the player's
 * unlocked ascension tree (1.0 = no ascension bonus).
 * @param upgradeXP Permanent XP bonuses from the main upgrade tree.
 */
export function calculateXPReward(
  stats: RunStats,
  ascensionMultiplier: number,
  aborted: boolean = false,
  upgradeXP: UpgradeXPEffects = {xpMultiplier: 1, xpParameterBonus: 0, xpWinBonus: 0, xpStreakBonus: 0},
  multiplierContext: XPMultiplierContext = {ascensionNodes: [], upgradeNodes: []},
): XPReward {
  const earnedVP = Math.max(0, stats.finalVP - stats.startingVP);
  const vpXP = calculateVPXP(earnedVP);
  const cardsPlayedXP = calculateCardsPlayedXP(stats.cardsPlayed);
  const tilesPlacedXP = calculateTilesPlacedXP(stats.tilesPlaced);

  let completedParams = 0;
  if (stats.temperatureMaxed) {
    completedParams++;
  }
  if (stats.oxygenMaxed) {
    completedParams++;
  }
  if (stats.oceansMaxed) {
    completedParams++;
  }
  if (stats.venusMaxed) {
    completedParams++;
  }

  const parameterBonusXP = completedParams * (XP_CONSTANTS.XP_PER_PARAMETER + upgradeXP.xpParameterBonus);
  const parameterStepsXP = Math.max(0, stats.globalParameterSteps ?? 0) * XP_CONSTANTS.XP_PER_PARAMETER_STEP;
  const contractBonusXP = Math.max(0, stats.contractBonusXP ?? 0);
  const fullTerraformBonusXP = stats.won && stats.fullTerraformWin ? XP_CONSTANTS.FULL_TERRAFORM_BONUS_XP : 0;
  const baseXP = vpXP + cardsPlayedXP + tilesPlacedXP + parameterBonusXP + parameterStepsXP + contractBonusXP + fullTerraformBonusXP;
  const fullTerraformWinMult = stats.won && stats.fullTerraformWin ? XP_CONSTANTS.FULL_TERRAFORM_WIN_BONUS_MULTIPLIER : 0;
  const winMultiplier = stats.won ? XP_CONSTANTS.WIN_XP_MULTIPLIER + fullTerraformWinMult + upgradeXP.xpWinBonus : 1;
  const winStreakMultiplier = calculateWinStreakMultiplier(stats.won, stats.winStreak, upgradeXP.xpStreakBonus);

  const subtotal = Math.floor(baseXP * winMultiplier * winStreakMultiplier);
  const abortPenaltyMultiplier = aborted ? XP_CONSTANTS.ABORT_XP_MULTIPLIER : 1;
  const upgradeMultiplier = upgradeXP.xpMultiplier;
  const protocolMultiplier = computeProtocolEffects(multiplierContext.activeProtocols).xpMultiplier;
  const ascensionRecordMultiplier = getHighestAscensionRecordXPMultiplier(
    multiplierContext.highestAscensionPointsRecord ?? 0,
  );
  const progressionSpeed = (multiplierContext.progressionSpeed ?? 1) > 0 ?
    (multiplierContext.progressionSpeed ?? 1) : 1;
  const total = Math.floor(
    subtotal * ascensionMultiplier * ascensionRecordMultiplier * upgradeMultiplier * protocolMultiplier * progressionSpeed * abortPenaltyMultiplier,
  );

  return {
    vpXP,
    cardsPlayedXP,
    tilesPlacedXP,
    parameterBonusXP,
    parameterStepsXP,
    contractBonusXP,
    fullTerraformBonusXP,
    baseXP,
    winMultiplier,
    winStreakMultiplier,
    winStreak: stats.won ? stats.winStreak : 0,
    ascensionMultiplier,
    ascensionRecordMultiplier,
    upgradeMultiplier,
    abortPenaltyMultiplier,
    subtotal,
    total,
    multiplierBreakdown: buildXPMultiplierBreakdown(stats, upgradeXP, multiplierContext, aborted),
  };
}

/** Unique cards played during a run */
export function getUniqueCardsPlayed(cardsPlayed: CardName[]): CardName[] {
  return Array.from(new Set(cardsPlayed));
}

/** Calculate complete XP summary for a run */
export function calculateRunXPSummary(
  stats: RunStats,
  ascensionMultiplier: number,
  aborted: boolean = false,
  upgradeXP: UpgradeXPEffects = {xpMultiplier: 1, xpParameterBonus: 0, xpWinBonus: 0, xpStreakBonus: 0},
  multiplierContext: XPMultiplierContext = {ascensionNodes: [], upgradeNodes: []},
): RunXPSummary {
  return {
    profileXP: calculateXPReward(stats, ascensionMultiplier, aborted, upgradeXP, multiplierContext),
    cardsProgressed: getUniqueCardsPlayed(stats.cardsPlayedList),
    runStats: stats,
  };
}
