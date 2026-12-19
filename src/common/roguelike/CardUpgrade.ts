import {CardType} from '../cards/CardType';
import {CardProgress, calculateCardLevel} from './CardProgress';

/**
 * Per-card upgrade catalog.
 *
 * THIS IS THE SINGLE SOURCE OF TRUTH for what upgrades a card can buy and how
 * they scale. Edit this array to change costs, ranks, or effects. Both the
 * client UI and the server purchase logic read from it.
 *
 * Each card earns 1 upgrade point per level (levels come from times played,
 * see CardProgress.ts). Points are spent freely across these upgrades; some
 * cost more than 1 point per rank.
 */

/** What a card upgrade affects. */
export type CardUpgradeEffect =
  | 'costReduction'
  | 'startingMegaCredits'
  | 'deckPosition'
  | 'canBan'
  | 'mastered'
  | 'freeDeckPurchase';

export interface CardUpgradeDef {
  /** Stable id, stored in save files */
  id: string;
  /** Display name */
  name: string;
  /** Display description (per rank) */
  description: string;
  /** Upgrade-point cost per rank */
  pointCost: number;
  /** Maximum ranks that can be purchased */
  maxRank: number;
  /** The effect this upgrade applies */
  effect: CardUpgradeEffect;
  /** Magnitude applied per rank */
  valuePerRank: number;
  /** Minimum card level required to buy the first rank */
  requiresLevel?: number;
}

export const CARD_UPGRADES: ReadonlyArray<CardUpgradeDef> = [
  {
    id: 'cost_reduction',
    name: 'Cost Reduction',
    description: '-1 M€ to this card\u2019s cost (up to its printed cost)',
    pointCost: 1,
    maxRank: 0,
    effect: 'costReduction',
    valuePerRank: 1,
  },
  {
    id: 'starting_cash',
    name: 'Starting Cash',
    description: '+1 M€ when you play this corporation or prelude',
    pointCost: 1,
    maxRank: 5,
    effect: 'startingMegaCredits',
    valuePerRank: 1,
  },
  {
    id: 'deck_priority',
    name: 'Deck Priority',
    description: '+1 deck position (more likely in your opening hand)',
    pointCost: 1,
    maxRank: 5,
    effect: 'deckPosition',
    valuePerRank: 1,
  },
  {
    id: 'free_deck_purchase',
    name: 'Free Deck Purchase',
    description: 'Free when purchasing this project card into your hand',
    pointCost: 2,
    maxRank: 1,
    effect: 'freeDeckPurchase',
    valuePerRank: 1,
  },
  {
    id: 'ban_eligibility',
    name: 'Ban Card',
    description: 'Permanently ban this card from your runs (does not use a wildcard ban slot)',
    pointCost: 2,
    maxRank: 1,
    effect: 'canBan',
    valuePerRank: 1,
  },
  {
    id: 'mastery',
    name: 'Mastery',
    description: 'Guarantee this card in your starting hand',
    pointCost: 3,
    maxRank: 1,
    effect: 'mastered',
    valuePerRank: 1,
  },
];

export function getCardUpgrade(id: string): CardUpgradeDef | undefined {
  return CARD_UPGRADES.find((u) => u.id === id);
}

/** Effective max rank for an upgrade, accounting for per-card limits. */
export function getCardUpgradeMaxRank(def: CardUpgradeDef, cardCost?: number): number {
  if (def.effect === 'costReduction') {
    if (cardCost !== undefined) {
      return Math.max(0, cardCost);
    }
    return def.maxRank > 0 ? def.maxRank : 0;
  }
  return def.maxRank;
}

/** Project cards that can be bought into the starting hand (not preludes or corps). */
export function isProjectCardType(cardType: CardType): boolean {
  return cardType === CardType.EVENT ||
    cardType === CardType.ACTIVE ||
    cardType === CardType.AUTOMATED;
}

function usesStartingCashUpgrade(cardType: CardType): boolean {
  return cardType === CardType.CORPORATION || cardType === CardType.PRELUDE;
}

/** Upgrades available for a given card type. */
export function getCardUpgradesForType(cardType: CardType): ReadonlyArray<CardUpgradeDef> {
  return CARD_UPGRADES.filter((def) => {
    if (def.id === 'cost_reduction') {
      return !usesStartingCashUpgrade(cardType);
    }
    if (def.id === 'starting_cash') {
      return usesStartingCashUpgrade(cardType);
    }
    if (def.id === 'free_deck_purchase') {
      return isProjectCardType(cardType);
    }
    return true;
  });
}

/** Total upgrade points a card has earned (1 per level). */
export function getEarnedPoints(progress: CardProgress): number {
  return calculateCardLevel(progress.timesPlayed);
}

function getLegacyCostReductionRanks(progress: CardProgress): number {
  return (progress.upgrades ?? {})['cost_reduction'] ?? 0;
}

/** Total upgrade points already spent. */
export function getSpentPoints(progress: CardProgress, cardType?: CardType): number {
  const upgrades = progress.upgrades ?? {};
  let spent = 0;

  if (cardType !== undefined && usesStartingCashUpgrade(cardType)) {
    for (const def of getCardUpgradesForType(cardType)) {
      spent += (upgrades[def.id] ?? 0) * def.pointCost;
    }
    const legacyRanks = getLegacyCostReductionRanks(progress);
    if (legacyRanks > 0) {
      const legacyDef = getCardUpgrade('cost_reduction');
      if (legacyDef) {
        spent += legacyRanks * legacyDef.pointCost;
      }
    }
    return spent;
  }

  const defs = cardType === undefined ? CARD_UPGRADES : getCardUpgradesForType(cardType);
  for (const def of defs) {
    spent += (upgrades[def.id] ?? 0) * def.pointCost;
  }
  return spent;
}

/** Upgrade points available to spend. */
export function getAvailablePoints(progress: CardProgress, cardType?: CardType): number {
  return getEarnedPoints(progress) - getSpentPoints(progress, cardType);
}

/** Whether the next rank of an upgrade can be purchased. */
export function canPurchaseCardUpgrade(
  progress: CardProgress,
  upgradeId: string,
  cardType?: CardType,
  cardCost?: number,
): {ok: boolean; reason?: string} {
  const def = getCardUpgrade(upgradeId);
  if (!def) {
    return {ok: false, reason: 'Unknown upgrade'};
  }
  if (cardType !== undefined && !getCardUpgradesForType(cardType).some((entry) => entry.id === upgradeId)) {
    return {ok: false, reason: 'Upgrade not available for this card type'};
  }
  if (def.effect === 'costReduction' && cardCost === undefined) {
    return {ok: false, reason: 'Unknown card cost'};
  }
  const currentRanks = (progress.upgrades ?? {})[upgradeId] ?? 0;
  const maxRank = getCardUpgradeMaxRank(def, cardCost);
  if (currentRanks >= maxRank) {
    return {ok: false, reason: 'Max rank reached'};
  }
  if (def.requiresLevel !== undefined && calculateCardLevel(progress.timesPlayed) < def.requiresLevel) {
    return {ok: false, reason: `Requires level ${def.requiresLevel}`};
  }
  if (getAvailablePoints(progress, cardType) < def.pointCost) {
    return {ok: false, reason: `Need ${def.pointCost} card pt${def.pointCost === 1 ? '' : 's'} (have ${getAvailablePoints(progress, cardType)})`};
  }
  return {ok: true};
}

/** Recompute the cached effect fields from purchased upgrades. */
export function recomputeCardBonuses(progress: CardProgress, cardType?: CardType, cardCost?: number): void {
  const upgrades = progress.upgrades ?? {};
  let costReduction = 0;
  let startingMegaCreditsBonus = 0;
  let deckPositionBonus = 0;
  let canBan = false;
  let mastered = false;
  let freeDeckPurchase = false;

  for (const def of CARD_UPGRADES) {
    const ranks = upgrades[def.id] ?? 0;
    if (ranks <= 0) {
      continue;
    }
    switch (def.effect) {
    case 'costReduction': {
      const effectiveRanks = cardCost !== undefined ?
        Math.min(ranks, getCardUpgradeMaxRank(def, cardCost)) :
        ranks;
      if (cardType !== undefined && usesStartingCashUpgrade(cardType)) {
        startingMegaCreditsBonus += def.valuePerRank * effectiveRanks;
      } else {
        costReduction += def.valuePerRank * effectiveRanks;
      }
      break;
    }
    case 'startingMegaCredits':
      startingMegaCreditsBonus += def.valuePerRank * ranks;
      break;
    case 'deckPosition':
      deckPositionBonus += def.valuePerRank * ranks;
      break;
    case 'canBan':
      canBan = true;
      break;
    case 'mastered':
      mastered = true;
      break;
    case 'freeDeckPurchase':
      freeDeckPurchase = true;
      break;
    }
  }

  progress.costReduction = costReduction;
  progress.startingMegaCreditsBonus = startingMegaCreditsBonus;
  progress.deckPositionBonus = deckPositionBonus;
  progress.canBan = canBan;
  progress.mastered = mastered;
  progress.freeDeckPurchase = freeDeckPurchase;
}

/**
 * Purchase one rank of an upgrade, mutating the progress object.
 * Returns success and an optional error reason.
 */
export function purchaseCardUpgrade(
  progress: CardProgress,
  upgradeId: string,
  cardType?: CardType,
  cardCost?: number,
): {ok: boolean; reason?: string} {
  const check = canPurchaseCardUpgrade(progress, upgradeId, cardType, cardCost);
  if (!check.ok) {
    return check;
  }
  if (!progress.upgrades) {
    progress.upgrades = {};
  }
  progress.upgrades[upgradeId] = (progress.upgrades[upgradeId] ?? 0) + 1;
  recomputeCardBonuses(progress, cardType, cardCost);
  return {ok: true};
}

/**
 * Strategy for Auto-Upgrade All / Max-Row spending.
 * - 'auto': smart priority order (never buys ban_eligibility).
 * - specific upgrade id: spends points ONLY on that exact upgrade, leaving
 *   any leftover points unspent (never spilling into another category).
 */
export type AutoUpgradeStrategy =
  | 'auto'
  | 'cost_reduction'
  | 'starting_cash'
  | 'deck_priority'
  | 'free_deck_purchase'
  | 'mastery';

export const AUTO_UPGRADE_STRATEGIES: ReadonlyArray<AutoUpgradeStrategy> = [
  'auto',
  'cost_reduction',
  'starting_cash',
  'deck_priority',
  'free_deck_purchase',
  'mastery',
];

const SMART_AUTO_ORDER: ReadonlyArray<string> = [
  'cost_reduction',
  'starting_cash',
  'free_deck_purchase',
  'mastery',
  'deck_priority',
];

/**
 * Spend available card upgrade points according to `strategy`, mutating `progress`.
 * Returns the number of upgrade ranks purchased.
 */
export function applyAutoCardUpgrade(
  progress: CardProgress,
  strategy: AutoUpgradeStrategy,
  cardType?: CardType,
  cardCost?: number,
): number {
  const order = strategy === 'auto' ? SMART_AUTO_ORDER : [strategy];
  let bought = 0;

  for (const upgradeId of order) {
    // Safety cap to prevent any infinite loop
    let guard = 0;
    while (guard < 100) {
      guard++;
      const res = purchaseCardUpgrade(progress, upgradeId, cardType, cardCost);
      if (!res.ok) {
        break;
      }
      bought++;
    }
  }

  return bought;
}

