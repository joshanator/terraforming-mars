import {CardName} from '../cards/CardName';
import {calculateMultiplicativeBonus, calculateTotalBonus, UpgradeBonusType, UpgradeNodeId} from './UpgradeNode';

/**
 * Current state of the player's upgrade tree.
 * Tracks which nodes are unlocked and provides computed bonuses.
 */
export interface UpgradeTreeState {
  /** Set of unlocked node IDs */
  unlockedNodes: UpgradeNodeId[];
  /** Cards the player has chosen to ban */
  bannedCards: CardName[];
}

/** Creates a new empty upgrade tree state */
export function createUpgradeTreeState(): UpgradeTreeState {
  return {
    unlockedNodes: [],
    bannedCards: [],
  };
}

/** XP bonuses from the main upgrade tree, applied at run end. */
export interface UpgradeXPEffects {
  /** Combined Mission Debrief XP multiplier (product of each tier). */
  xpMultiplier: number;
  xpParameterBonus: number;
  xpWinBonus: number;
  xpStreakBonus: number;
}

/** Extract XP effects from computed upgrade bonuses. */
export function getUpgradeXPEffects(state: UpgradeTreeState): UpgradeXPEffects {
  const bonuses = calculateUpgradeBonuses(state);
  return {
    xpMultiplier: bonuses.xpMultiplier,
    xpParameterBonus: bonuses.xpParameterBonus,
    xpWinBonus: bonuses.xpWinBonus,
    xpStreakBonus: bonuses.xpStreakBonus,
  };
}

/** Computed bonuses from the upgrade tree */
export interface ComputedUpgradeBonuses {
  startingTRBonus: number;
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
  corporationChoices: number;
  preludeSlots: number;
  preludeChoices: number;
  extraCardDraw: number;
  maxBanSlots: number;
  /** Sum of card-progress bonus fractions (for display). */
  cardProgressMultiplierBonus: number;
  /** Combined Card Familiarity multiplier (product of each tier). */
  cardProgressMultiplier: number;
  generationBonus: number;
  xpMultiplierBonus: number;
  /** Combined Mission Debrief XP multiplier (product of each tier). */
  xpMultiplier: number;
  xpParameterBonus: number;
  xpWinBonus: number;
  xpStreakBonus: number;
  ascensionUnlocked: boolean;
}

/** Calculate all bonuses from current upgrade tree state */
export function calculateUpgradeBonuses(state: UpgradeTreeState): ComputedUpgradeBonuses {
  const unlockedSet = new Set(state.unlockedNodes);

  return {
    startingTRBonus: calculateTotalBonus(UpgradeBonusType.STARTING_TR, unlockedSet),
    startingMCBonus: calculateTotalBonus(UpgradeBonusType.STARTING_MC, unlockedSet),
    startingSteelBonus: calculateTotalBonus(UpgradeBonusType.STARTING_STEEL, unlockedSet),
    startingTitaniumBonus: calculateTotalBonus(UpgradeBonusType.STARTING_TITANIUM, unlockedSet),
    startingPlantsBonus: calculateTotalBonus(UpgradeBonusType.STARTING_PLANTS, unlockedSet),
    startingEnergyBonus: calculateTotalBonus(UpgradeBonusType.STARTING_ENERGY, unlockedSet),
    startingHeatBonus: calculateTotalBonus(UpgradeBonusType.STARTING_HEAT, unlockedSet),
    productionMegacreditsBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_MC, unlockedSet),
    productionSteelBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_STEEL, unlockedSet),
    productionTitaniumBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_TITANIUM, unlockedSet),
    productionPlantsBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_PLANTS, unlockedSet),
    productionEnergyBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_ENERGY, unlockedSet),
    productionHeatBonus: calculateTotalBonus(UpgradeBonusType.PRODUCTION_HEAT, unlockedSet),
    corporationChoices: calculateTotalBonus(UpgradeBonusType.CORPORATION_CHOICES, unlockedSet),
    preludeSlots: calculateTotalBonus(UpgradeBonusType.PRELUDE_SLOTS, unlockedSet),
    preludeChoices: calculateTotalBonus(UpgradeBonusType.PRELUDE_CHOICES, unlockedSet),
    extraCardDraw: calculateTotalBonus(UpgradeBonusType.CARD_DRAW, unlockedSet),
    maxBanSlots: calculateTotalBonus(UpgradeBonusType.CARD_BAN_SLOTS, unlockedSet),
    cardProgressMultiplierBonus: calculateTotalBonus(UpgradeBonusType.CARD_PROGRESS_MULTIPLIER, unlockedSet),
    cardProgressMultiplier: calculateMultiplicativeBonus(UpgradeBonusType.CARD_PROGRESS_MULTIPLIER, unlockedSet),
    generationBonus: calculateTotalBonus(UpgradeBonusType.GENERATION, unlockedSet),
    xpMultiplierBonus: calculateTotalBonus(UpgradeBonusType.XP_MULTIPLIER, unlockedSet),
    xpMultiplier: calculateMultiplicativeBonus(UpgradeBonusType.XP_MULTIPLIER, unlockedSet),
    xpParameterBonus: calculateTotalBonus(UpgradeBonusType.XP_PARAMETER_BONUS, unlockedSet),
    xpWinBonus: calculateTotalBonus(UpgradeBonusType.XP_WIN_BONUS, unlockedSet),
    xpStreakBonus: calculateTotalBonus(UpgradeBonusType.XP_STREAK_BONUS, unlockedSet),
    ascensionUnlocked: calculateTotalBonus(UpgradeBonusType.UNLOCK_ASCENSION, unlockedSet) > 0,
  };
}

/** Calculate total upgrade points spent unlocking nodes */
export function calculateSpentUpgradePoints(state: UpgradeTreeState): number {
  const {UPGRADE_TREE} = require('./UpgradeNode');
  return UPGRADE_TREE
    .filter((node: {id: UpgradeNodeId; cost: number}) => state.unlockedNodes.includes(node.id))
    .reduce((sum: number, node: {cost: number}) => sum + node.cost, 0);
}
