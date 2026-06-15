/**
 * Ascension upgrade tree for the roguelike system.
 *
 * Unlike the main upgrade tree (which is paid for with leveling-derived
 * upgrade points), the ascension tree is paid for with ascension points and is
 * gated behind the "Ascension Protocol" main-tree upgrade. It contains a mix
 * of permanent buffs and difficulty increasers; difficulty nodes apply a
 * penalty to the run but grant a permanent XP multiplier bonus, accelerating
 * future progression.
 *
 * The tree is organized as parallel branches: each column is an independent
 * upgrade path where tiers only depend on earlier tiers in the same branch.
 * Late capstones may require deep investment in two branches.
 *
 * Costs ramp steeply within each branch: early tiers stay affordable, but each
 * subsequent level costs meaningfully more than the last.
 *
 * Base costs also reflect power: entry difficulty is cheap, strong buffs and
 * meta upgrades (prelude slots, cycle funding, card progress) cost more, and
 * capstones are priced as run-defining picks. The per-unlock multiplier still
 * compounds on top of each node's base cost.
 */

/** Unique identifier for an ascension node. */
export type AscensionNodeId = string;

/** Whether a node is a beneficial buff or a difficulty increaser. */
export enum AscensionNodeType {
  /** Beneficial, permanent bonus. */
  BUFF = 'buff',
  /** Difficulty increaser that grants an XP multiplier bonus. */
  DIFFICULTY = 'difficulty',
}

/**
 * Run effects contributed by an ascension node. Positive numbers are good for
 * the player (bonuses); penalties are expressed as negative bonuses (or, for
 * card cost, a positive increase). Effects from all unlocked nodes are summed.
 */
export interface AscensionEffects {
  /** Change to starting TR (negative = penalty). */
  trBonus: number;
  /** Change to starting M€ (negative = penalty). */
  mcBonus: number;
  /** Change to starting project cards dealt (negative = penalty). */
  cardDrawBonus: number;
  /** Change to the number of generations in the run (negative = shorter). */
  generationBonus: number;
  /** Increase to the cost of every project card (positive = harder). */
  cardCostIncrease: number;
  /** Bonus added to the run's XP multiplier (1.0 base + sum of these). */
  xpMultiplierBonus: number;
  /** Extra prelude cards to choose from beyond prelude slots. */
  preludeChoicesBonus: number;
  /** Bonus added to the card progress multiplier (1.0 base + sum of these). */
  cardProgressMultiplierBonus: number;
  /** Bonus upgrade points at the start of each ascension cycle. */
  upgradePointsBonus: number;
  /** Extra prelude slots played per run (not just extra choices). */
  preludeSlotsBonus: number;
  /** Extra starting corporation options per run. */
  corporationChoicesBonus: number;
  /** Free card levels granted to one chosen card each time you ascend. */
  ascensionCardLevelGrants: number;
}

/** Definition of an ascension tree node. */
export interface AscensionNode {
  id: AscensionNodeId;
  name: string;
  description: string;
  type: AscensionNodeType;
  /** Ascension-point cost to unlock. */
  cost: number;
  /** Node IDs that must be unlocked first. */
  prerequisites: AscensionNodeId[];
  /** Run effects this node contributes. */
  effects: Partial<AscensionEffects>;
  /** Position in the visual tree (for UI). */
  position: {x: number; y: number};
  /** When set, leveled nodes with the same chainId share one UI tile */
  chainId?: string;
  /** 1-based level within a chain */
  chainLevel?: number;
  /** Name shown on a shared tile */
  displayName?: string;
}

/** All ascension tree nodes. */
export const ASCENSION_TREE: ReadonlyArray<AscensionNode> = [
  // ── Branch 0: Thin Atmosphere (difficulty) ──────────────────────────────
  {
    id: 'asc_tr_1',
    name: 'Thin Atmosphere I',
    displayName: 'Thin Atmosphere',
    description: '-1 Starting TR · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 1,
    prerequisites: [],
    effects: {trBonus: -1, xpMultiplierBonus: 0.2},
    position: {x: 0, y: 0},
    chainId: 'asc_tr',
    chainLevel: 1,
  },
  {
    id: 'asc_tr_2',
    name: 'Thin Atmosphere II',
    description: '-1 Starting TR · +0.4 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 6,
    prerequisites: ['asc_tr_1'],
    effects: {trBonus: -1, xpMultiplierBonus: 0.4},
    position: {x: 0, y: 1},
    chainId: 'asc_tr',
    chainLevel: 2,
  },

  // ── Branch 1: Budget Cuts (difficulty) ──────────────────────────────────
  {
    id: 'asc_mc_1',
    name: 'Budget Cuts I',
    displayName: 'Budget Cuts',
    description: '-5 Starting M€ · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 1,
    prerequisites: [],
    effects: {mcBonus: -5, xpMultiplierBonus: 0.2},
    position: {x: 1, y: 0},
    chainId: 'asc_mc',
    chainLevel: 1,
  },
  {
    id: 'asc_mc_2',
    name: 'Budget Cuts II',
    description: '-5 Starting M€ · +0.3 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 5,
    prerequisites: ['asc_mc_1'],
    effects: {mcBonus: -5, xpMultiplierBonus: 0.3},
    position: {x: 1, y: 1},
    chainId: 'asc_mc',
    chainLevel: 2,
  },

  // ── Branch 2: Veteran Stipend (buff) ────────────────────────────────────
  {
    id: 'asc_buff_mc',
    name: 'Veteran Stipend I',
    displayName: 'Veteran Stipend',
    description: '+8 Starting M€ (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 4,
    prerequisites: [],
    effects: {mcBonus: 8},
    position: {x: 2, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 1,
  },
  {
    id: 'asc_stipend_2',
    name: 'Veteran Stipend II',
    description: '+4 Starting M€',
    type: AscensionNodeType.BUFF,
    cost: 7,
    prerequisites: ['asc_buff_mc'],
    effects: {mcBonus: 4},
    position: {x: 2, y: 1},
    chainId: 'asc_stipend',
    chainLevel: 2,
  },

  // ── Branch 3: Field Research (buff) ─────────────────────────────────────
  {
    id: 'asc_buff_card',
    name: 'Field Research I',
    displayName: 'Field Research',
    description: '+1 Starting Project Card (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 4,
    prerequisites: [],
    effects: {cardDrawBonus: 1},
    position: {x: 3, y: 0},
    chainId: 'asc_field_research',
    chainLevel: 1,
  },
  {
    id: 'asc_field_2',
    name: 'Field Research II',
    description: '+1 Starting Project Card',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: ['asc_buff_card'],
    effects: {cardDrawBonus: 1},
    position: {x: 3, y: 1},
    chainId: 'asc_field_research',
    chainLevel: 2,
  },

  // ── Branch 4: Prelude Archives (buff) ─────────────────────────────────────
  {
    id: 'asc_buff_prelude_1',
    name: 'Prelude Archives I',
    displayName: 'Prelude Archives',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 3,
    prerequisites: [],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 0},
    chainId: 'asc_prelude_choices',
    chainLevel: 1,
  },
  {
    id: 'asc_buff_prelude_2',
    name: 'Prelude Archives II',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 6,
    prerequisites: ['asc_buff_prelude_1'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 1},
    chainId: 'asc_prelude_choices',
    chainLevel: 2,
  },
  {
    id: 'asc_buff_prelude_3',
    name: 'Prelude Archives III',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_buff_prelude_2'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 2},
    chainId: 'asc_prelude_choices',
    chainLevel: 3,
  },

  // ── Branch 5: Prelude Program (buff) ────────────────────────────────────
  {
    id: 'asc_prelude_slot_1',
    name: 'Prelude Program I',
    displayName: 'Prelude Program',
    description: '+1 Prelude slot',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: [],
    effects: {preludeSlotsBonus: 1},
    position: {x: 5, y: 0},
    chainId: 'asc_prelude_slots',
    chainLevel: 1,
  },
  {
    id: 'asc_prelude_slot_2',
    name: 'Prelude Program II',
    description: '+1 Prelude slot',
    type: AscensionNodeType.BUFF,
    cost: 14,
    prerequisites: ['asc_prelude_slot_1'],
    effects: {preludeSlotsBonus: 1},
    position: {x: 5, y: 1},
    chainId: 'asc_prelude_slots',
    chainLevel: 2,
  },

  // ── Branch 6: Rapid Prototyping (buff) ──────────────────────────────────
  {
    id: 'asc_progress_1',
    name: 'Rapid Prototyping I',
    displayName: 'Rapid Prototyping',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: [],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 6, y: 0},
    chainId: 'asc_progress',
    chainLevel: 1,
  },
  {
    id: 'asc_progress_2',
    name: 'Rapid Prototyping II',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: ['asc_progress_1'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 6, y: 1},
    chainId: 'asc_progress',
    chainLevel: 2,
  },
  {
    id: 'asc_progress_3',
    name: 'Rapid Prototyping III',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_progress_2'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 6, y: 2},
    chainId: 'asc_progress',
    chainLevel: 3,
  },
  {
    id: 'asc_archivist',
    name: 'Archivist Network',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 18,
    prerequisites: ['asc_progress_3'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 6, y: 3},
  },

  // ── Branch 7: Mentorship Program (buff) ───────────────────────────────────
  // Escalating card-progress bonuses; maxing this branch is more aggressive
  // than Rapid Prototyping alone, rewarding dedicated investment.
  {
    id: 'asc_mentor',
    name: 'Mentorship Program I',
    displayName: 'Mentorship Program',
    description: '+20% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: [],
    effects: {cardProgressMultiplierBonus: 0.20},
    position: {x: 7, y: 0},
    chainId: 'asc_mentor',
    chainLevel: 1,
  },
  {
    id: 'asc_mentor_2',
    name: 'Mentorship Program II',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: ['asc_mentor'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 7, y: 1},
    chainId: 'asc_mentor',
    chainLevel: 2,
  },
  {
    id: 'asc_mentor_3',
    name: 'Mentorship Program III',
    description: '+30% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_mentor_2'],
    effects: {cardProgressMultiplierBonus: 0.30},
    position: {x: 7, y: 2},
    chainId: 'asc_mentor',
    chainLevel: 3,
  },
  {
    id: 'asc_mentor_4',
    name: 'Mentorship Program IV',
    description: '+35% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 18,
    prerequisites: ['asc_mentor_3'],
    effects: {cardProgressMultiplierBonus: 0.35},
    position: {x: 7, y: 3},
    chainId: 'asc_mentor',
    chainLevel: 4,
  },
  {
    id: 'asc_mentor_5',
    name: 'Mentorship Program V',
    description: '+40% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 28,
    prerequisites: ['asc_mentor_4'],
    effects: {cardProgressMultiplierBonus: 0.40},
    position: {x: 7, y: 4},
    chainId: 'asc_mentor',
    chainLevel: 5,
  },

  // ── Branch 8: Cycle Funding (buff) ────────────────────────────────────────
  {
    id: 'asc_cycle_1',
    name: 'Cycle Funding I',
    displayName: 'Cycle Funding',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 7,
    prerequisites: [],
    effects: {upgradePointsBonus: 1},
    position: {x: 8, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 1,
  },
  {
    id: 'asc_cycle_2',
    name: 'Cycle Funding II',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_cycle_1'],
    effects: {upgradePointsBonus: 1},
    position: {x: 8, y: 1},
    chainId: 'asc_cycle_funding',
    chainLevel: 2,
  },
  {
    id: 'asc_cycle_3',
    name: 'Cycle Funding III',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 18,
    prerequisites: ['asc_cycle_2'],
    effects: {upgradePointsBonus: 1},
    position: {x: 8, y: 2},
    chainId: 'asc_cycle_funding',
    chainLevel: 3,
  },

  // ── Branch 9: Corporate Outreach (buff) ───────────────────────────────────
  {
    id: 'asc_corp_1',
    name: 'Corporate Outreach I',
    displayName: 'Corporate Outreach',
    description: '+1 starting corporation option',
    type: AscensionNodeType.BUFF,
    cost: 3,
    prerequisites: [],
    effects: {corporationChoicesBonus: 1},
    position: {x: 9, y: 0},
    chainId: 'asc_corp',
    chainLevel: 1,
  },
  {
    id: 'asc_corp_2',
    name: 'Corporate Outreach II',
    description: '+1 starting corporation option',
    type: AscensionNodeType.BUFF,
    cost: 7,
    prerequisites: ['asc_corp_1'],
    effects: {corporationChoicesBonus: 1},
    position: {x: 9, y: 1},
    chainId: 'asc_corp',
    chainLevel: 2,
  },

  // ── Branch 10: Compressed Timeline (difficulty) ───────────────────────────
  {
    id: 'asc_gen_1',
    name: 'Compressed Timeline I',
    displayName: 'Compressed Timeline',
    description: '-1 Generation · +0.3 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 2,
    prerequisites: [],
    effects: {generationBonus: -1, xpMultiplierBonus: 0.3},
    position: {x: 1, y: 2},
    chainId: 'asc_gen',
    chainLevel: 1,
  },
  {
    id: 'asc_gen_2',
    name: 'Compressed Timeline II',
    description: '-1 Generation · +0.4 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 7,
    prerequisites: ['asc_gen_1'],
    effects: {generationBonus: -1, xpMultiplierBonus: 0.4},
    position: {x: 1, y: 3},
    chainId: 'asc_gen',
    chainLevel: 2,
  },
  {
    id: 'asc_buff_gen',
    name: 'Extended Charter',
    description: '+1 Generation (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 16,
    prerequisites: ['asc_gen_2'],
    effects: {generationBonus: 1},
    position: {x: 1, y: 4},
  },

  // ── Branch 11: Timeline penalties (difficulty forks) ────────────────────────
  {
    id: 'asc_cost_1',
    name: 'Inflation',
    description: '+1 Card Cost · +0.3 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 3,
    prerequisites: ['asc_gen_1'],
    effects: {cardCostIncrease: 1, xpMultiplierBonus: 0.3},
    position: {x: 0, y: 3},
  },
  {
    id: 'asc_draw_penalty',
    name: 'Data Drought',
    description: '-1 Starting Project Card · +0.35 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 3,
    prerequisites: ['asc_gen_1'],
    effects: {cardDrawBonus: -1, xpMultiplierBonus: 0.35},
    position: {x: 2, y: 3},
  },

  // ── Capstone: Master Blueprint (requires two deep branches) ───────────────
  {
    id: 'asc_blueprint_1',
    name: 'Master Blueprint I',
    displayName: 'Master Blueprint',
    description: '+1 card level to a chosen card each ascension',
    type: AscensionNodeType.BUFF,
    cost: 28,
    prerequisites: ['asc_archivist', 'asc_cycle_3'],
    effects: {ascensionCardLevelGrants: 1},
    position: {x: 7, y: 4},
    chainId: 'asc_blueprint',
    chainLevel: 1,
  },
  {
    id: 'asc_blueprint_2',
    name: 'Master Blueprint II',
    description: '+1 card level to your chosen card each ascension',
    type: AscensionNodeType.BUFF,
    cost: 45,
    prerequisites: ['asc_blueprint_1'],
    effects: {ascensionCardLevelGrants: 1},
    position: {x: 7, y: 5},
    chainId: 'asc_blueprint',
    chainLevel: 2,
  },
];

/** Get an ascension node by ID. */
export function getAscensionNode(id: AscensionNodeId): AscensionNode | undefined {
  return ASCENSION_TREE.find((node) => node.id === id);
}

/** Tunable constants for ascension upgrade cost scaling. */
export const ASCENSION_COST_SCALING = {
  /** Each prior unlock multiplies future costs by this factor (compounding). */
  PER_UNLOCK_MULTIPLIER: 1.20,
} as const;

/** Effective ascension-point cost for a node given how many nodes were unlocked before it. */
export function getEffectiveAscensionCost(baseCost: number, priorUnlockCount: number): number {
  if (priorUnlockCount <= 0) {
    return baseCost;
  }
  return Math.ceil(baseCost * Math.pow(ASCENSION_COST_SCALING.PER_UNLOCK_MULTIPLIER, priorUnlockCount));
}

/** Cost to unlock a node next, based on current unlock order. */
export function getAscensionUnlockCost(
  node: AscensionNode,
  unlockedNodeIds: ReadonlyArray<AscensionNodeId>,
): number {
  return getEffectiveAscensionCost(node.cost, unlockedNodeIds.length);
}

/** Total ascension points spent, using scaled costs at the time each node was bought. */
export function getSpentAscensionPointsFromUnlocks(
  unlockedNodeIds: ReadonlyArray<AscensionNodeId>,
): number {
  let spent = 0;
  for (let i = 0; i < unlockedNodeIds.length; i++) {
    const node = getAscensionNode(unlockedNodeIds[i]);
    if (node) {
      spent += getEffectiveAscensionCost(node.cost, i);
    }
  }
  return spent;
}

/** Check if a node can be unlocked given the currently unlocked set. */
export function canUnlockAscensionNode(nodeId: AscensionNodeId, unlockedNodes: Set<AscensionNodeId>): boolean {
  const node = getAscensionNode(nodeId);
  if (!node) return false;
  if (unlockedNodes.has(nodeId)) return false;
  return node.prerequisites.every((prereq) => unlockedNodes.has(prereq));
}

/** Empty ascension effects. */
export function emptyAscensionEffects(): AscensionEffects {
  return {
    trBonus: 0,
    mcBonus: 0,
    cardDrawBonus: 0,
    generationBonus: 0,
    cardCostIncrease: 0,
    xpMultiplierBonus: 0,
    preludeChoicesBonus: 0,
    cardProgressMultiplierBonus: 0,
    upgradePointsBonus: 0,
    preludeSlotsBonus: 0,
    corporationChoicesBonus: 0,
    ascensionCardLevelGrants: 0,
  };
}

/** Sum the effects of all unlocked ascension nodes. */
export function computeAscensionEffects(unlockedNodes: ReadonlyArray<AscensionNodeId>): AscensionEffects {
  const unlockedSet = new Set(unlockedNodes);
  const totals = emptyAscensionEffects();
  for (const node of ASCENSION_TREE) {
    if (!unlockedSet.has(node.id)) {
      continue;
    }
    totals.trBonus += node.effects.trBonus ?? 0;
    totals.mcBonus += node.effects.mcBonus ?? 0;
    totals.cardDrawBonus += node.effects.cardDrawBonus ?? 0;
    totals.generationBonus += node.effects.generationBonus ?? 0;
    totals.cardCostIncrease += node.effects.cardCostIncrease ?? 0;
    totals.xpMultiplierBonus += node.effects.xpMultiplierBonus ?? 0;
    totals.preludeChoicesBonus += node.effects.preludeChoicesBonus ?? 0;
    totals.cardProgressMultiplierBonus += node.effects.cardProgressMultiplierBonus ?? 0;
    totals.upgradePointsBonus += node.effects.upgradePointsBonus ?? 0;
    totals.preludeSlotsBonus += node.effects.preludeSlotsBonus ?? 0;
    totals.corporationChoicesBonus += node.effects.corporationChoicesBonus ?? 0;
    totals.ascensionCardLevelGrants += node.effects.ascensionCardLevelGrants ?? 0;
  }
  return totals;
}

/** Free card levels granted when ascending with the current ascension tree. */
export function getAscensionCardLevelGrants(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return computeAscensionEffects(unlockedNodes).ascensionCardLevelGrants;
}

/** The run card-progress multiplier for a given set of unlocked ascension nodes. */
export function getAscensionCardProgressMultiplier(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return 1.0 + computeAscensionEffects(unlockedNodes).cardProgressMultiplierBonus;
}

/** The run XP multiplier for a given set of unlocked ascension nodes. */
export function getAscensionXPMultiplier(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return 1.0 + computeAscensionEffects(unlockedNodes).xpMultiplierBonus;
}

/** State of a player's ascension tree. */
export interface AscensionTreeState {
  unlockedNodes: AscensionNodeId[];
}

/** Create an empty ascension tree state. */
export function createAscensionTreeState(): AscensionTreeState {
  return {unlockedNodes: []};
}
