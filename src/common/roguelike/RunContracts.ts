/**
 * Per-run Mission Contracts (Bounties) for Terraforming Mars Roguelike.
 *
 * Each run rolls 3 contracts (1 Tier-1 accessible, 1 Tier-2 build-focused,
 * 1 Tier-3 stretch/mastery). Completed contracts award bonus base XP at run end
 * and are tracked live in the in-run HUD.
 */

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
  | 'contract_high_vp';

export type ContractTier = 1 | 2 | 3;

export interface RunContractDef {
  id: RunContractId;
  name: string;
  tier: ContractTier;
  description: string;
  target: number;
  xpBonus: number;
}

export interface RunContractProgress {
  id: RunContractId;
  name: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
  xpBonus: number;
}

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
  // ── Tier 1: Accessible early-run goals ──────────────────────────────────
  {
    id: 'contract_card_starter',
    name: 'Active Colony',
    tier: 1,
    description: 'Play 8+ cards',
    target: 8,
    xpBonus: 25,
  },
  {
    id: 'contract_tile_pioneer',
    name: 'Frontier Survey',
    tier: 1,
    description: 'Place 3+ tiles on Mars',
    target: 3,
    xpBonus: 25,
  },
  {
    id: 'contract_tr_climber',
    name: 'Terraform Momentum',
    tier: 1,
    description: 'Gain +12 TR above starting TR',
    target: 12,
    xpBonus: 30,
  },
  {
    id: 'contract_prod_builder',
    name: 'Industrial Base',
    tier: 1,
    description: 'Reach 8+ total production',
    target: 8,
    xpBonus: 25,
  },

  // ── Tier 2: Build-defining archetype goals ──────────────────────────────
  {
    id: 'contract_card_shark',
    name: 'Card Engine',
    tier: 2,
    description: 'Play 16+ cards',
    target: 16,
    xpBonus: 45,
  },
  {
    id: 'contract_space_baron',
    name: 'Orbital Baron',
    tier: 2,
    description: 'Play 4+ Space tags',
    target: 4,
    xpBonus: 40,
  },
  {
    id: 'contract_science_guild',
    name: 'Science Consortium',
    tier: 2,
    description: 'Play 3+ Science tags',
    target: 3,
    xpBonus: 40,
  },
  {
    id: 'contract_green_thumb',
    name: 'Greening Mars',
    tier: 2,
    description: 'Place 3+ Greenery tiles',
    target: 3,
    xpBonus: 45,
  },
  {
    id: 'contract_builder_union',
    name: 'Builder Union',
    tier: 2,
    description: 'Play 5+ Building tags',
    target: 5,
    xpBonus: 40,
  },

  // ── Tier 3: Mastery & terraforming stretch goals ────────────────────────
  {
    id: 'contract_max_temp',
    name: 'Thermal Breakthrough',
    tier: 3,
    description: 'Max Temperature',
    target: 1,
    xpBonus: 50,
  },
  {
    id: 'contract_max_oxygen',
    name: 'Breathable Sky',
    tier: 3,
    description: 'Max Oxygen',
    target: 1,
    xpBonus: 50,
  },
  {
    id: 'contract_max_oceans',
    name: 'Blue Horizon',
    tier: 3,
    description: 'Max Oceans',
    target: 1,
    xpBonus: 50,
  },
  {
    id: 'contract_high_vp',
    name: 'Mars Legend',
    tier: 3,
    description: 'Earn 50+ VP above starting TR',
    target: 50,
    xpBonus: 55,
  },
];

const CONTRACT_MAP = new Map<RunContractId, RunContractDef>(RUN_CONTRACTS.map((c) => [c.id, c]));

export function getRunContract(id: RunContractId): RunContractDef | undefined {
  return CONTRACT_MAP.get(id);
}

/** Roll 3 contracts for a run: one from each tier (1, 2, 3). */
export function rollRunContracts(nextInt: (max: number) => number): RunContractId[] {
  const tiers: ContractTier[] = [1, 2, 3];
  const chosen: RunContractId[] = [];
  for (const tier of tiers) {
    const pool = RUN_CONTRACTS.filter((c) => c.tier === tier);
    if (pool.length > 0) {
      chosen.push(pool[nextInt(pool.length)].id);
    }
  }
  return chosen;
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
    current = metrics.cardsPlayed;
    break;
  case 'contract_tile_pioneer':
    current = metrics.tilesPlaced;
    break;
  case 'contract_tr_climber':
    current = Math.max(0, metrics.trGained);
    break;
  case 'contract_prod_builder':
    current = Math.max(0, metrics.totalProduction);
    break;
  case 'contract_space_baron':
    current = metrics.spaceTags;
    break;
  case 'contract_science_guild':
    current = metrics.scienceTags;
    break;
  case 'contract_green_thumb':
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
  }

  return {
    id: def.id,
    name: def.name,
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
