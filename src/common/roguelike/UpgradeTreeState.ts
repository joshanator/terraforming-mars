import {CardName} from '../cards/CardName';
import {UPGRADE_TREE, UpgradeBonusType, UpgradeNodeId} from './UpgradeNode';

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
  eventChanceBonus: number;
  eventRewardBonus: number;
  supplyDropsBonus: number;
  luckBonus: number;
  contractSlotsBonus: number;
  contractChoicesBonus: number;
  blackMarketUnlocked: boolean;
  ascensionUnlocked: boolean;
}

/** Calculate all bonuses from current upgrade tree state in a single pass */
export function calculateUpgradeBonuses(state: UpgradeTreeState): ComputedUpgradeBonuses {
  const unlockedSet = new Set(state.unlockedNodes);
  const bonuses: ComputedUpgradeBonuses = {
    startingTRBonus: 0,
    startingMCBonus: 0,
    startingSteelBonus: 0,
    startingTitaniumBonus: 0,
    startingPlantsBonus: 0,
    startingEnergyBonus: 0,
    startingHeatBonus: 0,
    productionMegacreditsBonus: 0,
    productionSteelBonus: 0,
    productionTitaniumBonus: 0,
    productionPlantsBonus: 0,
    productionEnergyBonus: 0,
    productionHeatBonus: 0,
    corporationChoices: 0,
    preludeSlots: 0,
    preludeChoices: 0,
    extraCardDraw: 0,
    maxBanSlots: 0,
    cardProgressMultiplierBonus: 0,
    cardProgressMultiplier: 1,
    generationBonus: 0,
    xpMultiplierBonus: 0,
    xpMultiplier: 1,
    xpParameterBonus: 0,
    xpWinBonus: 0,
    xpStreakBonus: 0,
    eventChanceBonus: 0,
    eventRewardBonus: 0,
    supplyDropsBonus: 0,
    luckBonus: 0,
    contractSlotsBonus: 0,
    contractChoicesBonus: 0,
    blackMarketUnlocked: false,
    ascensionUnlocked: false,
  };

  for (const node of UPGRADE_TREE) {
    if (!unlockedSet.has(node.id)) {
      continue;
    }
    switch (node.bonusType) {
    case UpgradeBonusType.STARTING_TR:
      bonuses.startingTRBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_MC:
      bonuses.startingMCBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_STEEL:
      bonuses.startingSteelBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_TITANIUM:
      bonuses.startingTitaniumBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_PLANTS:
      bonuses.startingPlantsBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_ENERGY:
      bonuses.startingEnergyBonus += node.bonusValue;
      break;
    case UpgradeBonusType.STARTING_HEAT:
      bonuses.startingHeatBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_MC:
      bonuses.productionMegacreditsBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_STEEL:
      bonuses.productionSteelBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_TITANIUM:
      bonuses.productionTitaniumBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_PLANTS:
      bonuses.productionPlantsBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_ENERGY:
      bonuses.productionEnergyBonus += node.bonusValue;
      break;
    case UpgradeBonusType.PRODUCTION_HEAT:
      bonuses.productionHeatBonus += node.bonusValue;
      break;
    case UpgradeBonusType.CORPORATION_CHOICES:
      bonuses.corporationChoices += node.bonusValue;
      break;
    case UpgradeBonusType.PRELUDE_SLOTS:
      bonuses.preludeSlots += node.bonusValue;
      break;
    case UpgradeBonusType.PRELUDE_CHOICES:
      bonuses.preludeChoices += node.bonusValue;
      break;
    case UpgradeBonusType.CARD_DRAW:
      bonuses.extraCardDraw += node.bonusValue;
      break;
    case UpgradeBonusType.CARD_BAN_SLOTS:
      bonuses.maxBanSlots += node.bonusValue;
      break;
    case UpgradeBonusType.CARD_PROGRESS_MULTIPLIER:
      bonuses.cardProgressMultiplierBonus += node.bonusValue;
      bonuses.cardProgressMultiplier *= (1 + node.bonusValue);
      break;
    case UpgradeBonusType.GENERATION:
      bonuses.generationBonus += node.bonusValue;
      break;
    case UpgradeBonusType.XP_MULTIPLIER:
      bonuses.xpMultiplierBonus += node.bonusValue;
      bonuses.xpMultiplier *= (1 + node.bonusValue);
      break;
    case UpgradeBonusType.XP_PARAMETER_BONUS:
      bonuses.xpParameterBonus += node.bonusValue;
      break;
    case UpgradeBonusType.XP_WIN_BONUS:
      bonuses.xpWinBonus += node.bonusValue;
      break;
    case UpgradeBonusType.XP_STREAK_BONUS:
      bonuses.xpStreakBonus += node.bonusValue;
      break;
    case UpgradeBonusType.EVENT_CHANCE:
      bonuses.eventChanceBonus += node.bonusValue;
      break;
    case UpgradeBonusType.EVENT_REWARD:
      bonuses.eventRewardBonus += node.bonusValue;
      break;
    case UpgradeBonusType.SUPPLY_DROPS:
      bonuses.supplyDropsBonus += node.bonusValue;
      break;
    case UpgradeBonusType.LUCK:
      bonuses.luckBonus += node.bonusValue;
      break;
    case UpgradeBonusType.CONTRACT_SLOTS:
      bonuses.contractSlotsBonus += node.bonusValue;
      break;
    case UpgradeBonusType.CONTRACT_CHOICES:
      bonuses.contractChoicesBonus += node.bonusValue;
      break;
    case UpgradeBonusType.UNLOCK_BLACK_MARKET:
      bonuses.blackMarketUnlocked = true;
      break;
    case UpgradeBonusType.UNLOCK_ASCENSION:
      if (node.bonusValue > 0) {
        bonuses.ascensionUnlocked = true;
      }
      break;
    }
  }

  return bonuses;
}

/** Calculate total upgrade points spent unlocking nodes */
export function calculateSpentUpgradePoints(state: UpgradeTreeState): number {
  const unlockedSet = new Set(state.unlockedNodes);
  let sum = 0;
  for (const node of UPGRADE_TREE) {
    if (unlockedSet.has(node.id)) {
      sum += node.cost;
    }
  }
  return sum;
}
