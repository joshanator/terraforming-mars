/**
 * Per-run Mission Contracts (Bounties) for Terraforming Mars Roguelike.
 *
 * Players start with 1 Mission Contract slot (upgradeable up to 4) and draft
 * each contract from 2 Luck-weighted choices (upgradeable up to 5).
 * Contracts share the 5-tier rarity scale (Common → Legendary) impacted by Luck.
 * Completed contracts award bonus base XP at run end and are tracked live as
 * mini cards in the in-run HUD.
 */

import {RelicRarity, getRelicRarityWeights} from './RunRelics';

export type RunContractId =
  | 'contract_card_starter'
  | 'contract_tile_pioneer'
  | 'contract_tr_climber'
  | 'contract_prod_builder'
  | 'contract_card_shark'
  | 'contract_space_baron'
  | 'contract_science_guild'
  | 'contract_green_thumb'
  | 'contract_builder_union'
  | 'contract_max_temp'
  | 'contract_max_oxygen'
  | 'contract_max_oceans'
  | 'contract_high_vp'
  | 'contract_industrial_titan'
  | 'contract_forest_world'
  | 'contract_full_terraform'
  | 'contract_grand_engine'
  | 'contract_mythic_ascendant';

export type ContractRarity = RelicRarity;

export type ContractIcon =
  | 'cards'
  | 'tile'
  | 'tr'
  | 'factory'
  | 'space'
  | 'science'
  | 'greenery'
  | 'building'
  | 'temp'
  | 'oxygen'
  | 'ocean'
  | 'trophy'
  | 'planet';

export interface RunContractDef {
  id: RunContractId;
  name: string;
  rarity: ContractRarity;
  icon: ContractIcon;
  description: string;
  target: number;
  xpBonus: number;
}

export interface RunContractProgress {
  id: RunContractId;
  name: string;
  rarity: ContractRarity;
  icon: ContractIcon;
  description: string;
  current: number;
  target: number;
  completed: boolean;
  xpBonus: number;
}

/** Pending contract draft presented at run start via ContractDraftModal. */
export interface PendingContractDraft {
  id: string;
  /** Number of contract picks still remaining (including the current one). */
  picksRemaining: number;
  /** Total contracts the player gets to draft for this run. */
  totalPicks: number;
  /** Number of contract options offered per pick. */
  choicesPerPick: number;
  /** Player Luck at the time of this roll. */
  luck: number;
  /** Offered contract IDs for the current pick. */
  choices: RunContractId[];
}

/** Base number of Mission Contract slots per run before upgrades/ascension. */
export const BASE_CONTRACT_SLOTS = 1;

/** Maximum Mission Contract slots per run. */
export const MAX_CONTRACT_SLOTS = 4;

/** Base number of choices offered when drafting each contract. */
export const BASE_CONTRACT_CHOICES = 2;

/** Maximum number of choices offered when drafting each contract. */
export const MAX_CONTRACT_CHOICES = 5;

/** Snapshot of run metrics used to evaluate contract progress live and at run end. */
export interface RunContractMetrics {
  cardsPlayed: number;
  tilesPlaced: number;
  greeneriesPlaced: number;
  trGained: number;
  totalProduction: number;
  earnedVP: number;
  spaceTags: number;
  scienceTags: number;
  buildingTags: number;
  temperatureMaxed: boolean;
  oxygenMaxed: boolean;
  oceansMaxed: boolean;
}

export const RUN_CONTRACTS: ReadonlyArray<RunContractDef> = [
  // ── Common: Accessible early-run goals ──────────────────────────────────
  {
    id: 'contract_card_starter',
    name: 'Active Colony',
    rarity: 'common',
    icon: 'cards',
    description: 'Play 6+ cards',
    target: 6,
    xpBonus: 40,
  },
  {
    id: 'contract_tile_pioneer',
    name: 'Frontier Survey',
    rarity: 'common',
    icon: 'tile',
    description: 'Place 2+ tiles on Mars',
    target: 2,
    xpBonus: 40,
  },
  {
    id: 'contract_prod_builder',
    name: 'Industrial Base',
    rarity: 'common',
    icon: 'factory',
    description: 'Reach 6+ total production',
    target: 6,
    xpBonus: 40,
  },
  {
    id: 'contract_tr_climber',
    name: 'Terraform Momentum',
    rarity: 'common',
    icon: 'tr',
    description: 'Gain +12 TR above starting TR',
    target: 12,
    xpBonus: 35,
  },

  // ── Uncommon: Build-focused archetype goals ─────────────────────────────
  {
    id: 'contract_space_baron',
    name: 'Orbital Baron',
    rarity: 'uncommon',
    icon: 'space',
    description: 'Play 4+ Space tags',
    target: 4,
    xpBonus: 50,
  },
  {
    id: 'contract_science_guild',
    name: 'Science Consortium',
    rarity: 'uncommon',
    icon: 'science',
    description: 'Play 3+ Science tags',
    target: 3,
    xpBonus: 50,
  },
  {
    id: 'contract_builder_union',
    name: 'Builder Union',
    rarity: 'uncommon',
    icon: 'building',
    description: 'Play 5+ Building tags',
    target: 5,
    xpBonus: 50,
  },
  {
    id: 'contract_green_thumb',
    name: 'Greening Mars',
    rarity: 'uncommon',
    icon: 'greenery',
    description: 'Place 3+ Greenery tiles',
    target: 3,
    xpBonus: 55,
  },

  // ── Rare: Ambitious engine & parameter goals ────────────────────────────
  {
    id: 'contract_card_shark',
    name: 'Card Engine',
    rarity: 'rare',
    icon: 'cards',
    description: 'Play 16+ cards',
    target: 16,
    xpBonus: 80,
  },
  {
    id: 'contract_max_temp',
    name: 'Thermal Breakthrough',
    rarity: 'rare',
    icon: 'temp',
    description: 'Max Temperature (+8°C)',
    target: 1,
    xpBonus: 85,
  },
  {
    id: 'contract_max_oxygen',
    name: 'Breathable Sky',
    rarity: 'rare',
    icon: 'oxygen',
    description: 'Max Oxygen (14%)',
    target: 1,
    xpBonus: 85,
  },
  {
    id: 'contract_max_oceans',
    name: 'Blue Horizon',
    rarity: 'rare',
    icon: 'ocean',
    description: 'Max Oceans (9)',
    target: 1,
    xpBonus: 85,
  },

  // ── Epic: High-payout mastery contracts ─────────────────────────────────
  {
    id: 'contract_high_vp',
    name: 'Mars Legend',
    rarity: 'epic',
    icon: 'trophy',
    description: 'Earn 50+ VP above starting TR',
    target: 50,
    xpBonus: 125,
  },
  {
    id: 'contract_industrial_titan',
    name: 'Industrial Titan',
    rarity: 'epic',
    icon: 'factory',
    description: 'Reach 18+ total production',
    target: 18,
    xpBonus: 130,
  },
  {
    id: 'contract_forest_world',
    name: 'Verdant Frontier',
    rarity: 'epic',
    icon: 'greenery',
    description: 'Place 6+ Greenery tiles',
    target: 6,
    xpBonus: 135,
  },

  // ── Legendary: Huge bounty jackpots ─────────────────────────────────────
  {
    id: 'contract_grand_engine',
    name: 'Grand Syndicate',
    rarity: 'legendary',
    icon: 'cards',
    description: 'Play 22+ cards',
    target: 22,
    xpBonus: 200,
  },
  {
    id: 'contract_full_terraform',
    name: 'Planetary Architect',
    rarity: 'legendary',
    icon: 'planet',
    description: 'Max Temp, Oxygen & Oceans',
    target: 3,
    xpBonus: 220,
  },
  // ── Mythic: Ultimate endgame mastery contract ───────────────────────────
  {
    id: 'contract_mythic_ascendant',
    name: 'Ascendant Architect',
    rarity: 'mythic',
    icon: 'planet',
    description: 'Max all 3 Globals & earn 75+ VP',
    target: 4,
    xpBonus: 360,
  },
];

const CONTRACT_MAP = new Map<RunContractId, RunContractDef>(RUN_CONTRACTS.map((c) => [c.id, c]));

export function getRunContract(id: RunContractId): RunContractDef | undefined {
  return CONTRACT_MAP.get(id);
}

/**
 * Roll `count` distinct contracts weighted by Luck-adjusted rarity odds
 * (using the same 5-tier rarity weights as Orbital Relics).
 */
export function rollContractChoices(
  nextInt: (max: number) => number,
  excludeIds: ReadonlyArray<RunContractId> = [],
  count: number = BASE_CONTRACT_CHOICES,
  luck: number = 0,
): RunContractId[] {
  const excluded = new Set<RunContractId>(excludeIds);
  const available = RUN_CONTRACTS.filter((c) => !excluded.has(c.id));
  if (available.length === 0) {
    return [];
  }

  const rarityWeights = getRelicRarityWeights(luck);
  const chosen: RunContractId[] = [];
  const remaining = [...available];
  const targetCount = Math.min(Math.max(1, count), remaining.length);

  for (let i = 0; i < targetCount; i++) {
    // Group remaining contracts by rarity so each rarity's total weight matches
    // the Luck-adjusted rarity odds (not skewed by pool size).
    const byRarity = new Map<ContractRarity, RunContractDef[]>();
    for (const c of remaining) {
      const list = byRarity.get(c.rarity);
      if (list) {
        list.push(c);
      } else {
        byRarity.set(c.rarity, [c]);
      }
    }

    const presentRarities = Array.from(byRarity.keys());
    const positiveRarities = presentRarities.filter((r) => Math.round(rarityWeights[r] * 1000) > 0);
    const activeRarities = positiveRarities.length > 0 ? positiveRarities : presentRarities;
    const scaledWeights = activeRarities.map((r) => Math.max(1, Math.round(rarityWeights[r] * 1000)));
    const totalWeight = scaledWeights.reduce((sum, w) => sum + w, 0);
    let roll = nextInt(totalWeight);
    let pickedRarity = activeRarities[0];
    for (let idx = 0; idx < activeRarities.length; idx++) {
      roll -= scaledWeights[idx];
      if (roll < 0) {
        pickedRarity = activeRarities[idx];
        break;
      }
    }

    const pool = byRarity.get(pickedRarity) ?? remaining;
    const picked = pool[nextInt(pool.length)];
    chosen.push(picked.id);
    const removeIdx = remaining.findIndex((c) => c.id === picked.id);
    if (removeIdx >= 0) {
      remaining.splice(removeIdx, 1);
    }
  }

  return chosen;
}

/**
 * Legacy/helper convenience wrapper: roll `count` Luck-weighted contracts directly.
 */
export function rollRunContracts(
  nextInt: (max: number) => number,
  count: number = BASE_CONTRACT_SLOTS,
  luck: number = 0,
): RunContractId[] {
  return rollContractChoices(nextInt, [], count, luck);
}

export function evaluateContractProgress(
  contractId: RunContractId,
  metrics: RunContractMetrics,
): RunContractProgress | undefined {
  const def = CONTRACT_MAP.get(contractId);
  if (!def) {
    return undefined;
  }

  let current = 0;
  switch (contractId) {
  case 'contract_card_starter':
  case 'contract_card_shark':
  case 'contract_grand_engine':
    current = metrics.cardsPlayed;
    break;
  case 'contract_tile_pioneer':
    current = metrics.tilesPlaced;
    break;
  case 'contract_tr_climber':
    current = Math.max(0, metrics.trGained);
    break;
  case 'contract_prod_builder':
  case 'contract_industrial_titan':
    current = Math.max(0, metrics.totalProduction);
    break;
  case 'contract_space_baron':
    current = metrics.spaceTags;
    break;
  case 'contract_science_guild':
    current = metrics.scienceTags;
    break;
  case 'contract_green_thumb':
  case 'contract_forest_world':
    current = metrics.greeneriesPlaced;
    break;
  case 'contract_builder_union':
    current = metrics.buildingTags;
    break;
  case 'contract_max_temp':
    current = metrics.temperatureMaxed ? 1 : 0;
    break;
  case 'contract_max_oxygen':
    current = metrics.oxygenMaxed ? 1 : 0;
    break;
  case 'contract_max_oceans':
    current = metrics.oceansMaxed ? 1 : 0;
    break;
  case 'contract_high_vp':
    current = Math.max(0, metrics.earnedVP);
    break;
  case 'contract_full_terraform':
    current = (metrics.temperatureMaxed ? 1 : 0) +
      (metrics.oxygenMaxed ? 1 : 0) +
      (metrics.oceansMaxed ? 1 : 0);
    break;
  case 'contract_mythic_ascendant':
    current = (metrics.temperatureMaxed ? 1 : 0) +
      (metrics.oxygenMaxed ? 1 : 0) +
      (metrics.oceansMaxed ? 1 : 0) +
      (metrics.earnedVP >= 75 ? 1 : 0);
    break;
  }

  return {
    id: def.id,
    name: def.name,
    rarity: def.rarity,
    icon: def.icon,
    description: def.description,
    current: Math.min(current, def.target),
    target: def.target,
    completed: current >= def.target,
    xpBonus: def.xpBonus,
  };
}

export function evaluateAllContracts(
  contractIds: ReadonlyArray<RunContractId>,
  metrics: RunContractMetrics,
): RunContractProgress[] {
  const results: RunContractProgress[] = [];
  for (const id of contractIds) {
    const progress = evaluateContractProgress(id, metrics);
    if (progress) {
      results.push(progress);
    }
  }
  return results;
}
