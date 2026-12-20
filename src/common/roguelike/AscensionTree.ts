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
 * The tree is organized as an interconnected 5-tier skill web rooted in 7
 * affordable starter nodes. Branches fork and converge across pillars
 * (Challenges, Economy & Expansions, Research & Blueprints, and Fortune &
 * Defense), culminating in multi-prerequisite capstones.
 *
 * Base costs reflect power: entry difficulty is cheap, strong buffs and
 * meta upgrades (prelude slots, cycle funding, card progress) cost more, and
 * capstones are priced as run-defining picks.
 */

import {CardName} from '../cards/CardName';

/** Unique identifier for an ascension node. */
export type AscensionNodeId = string;

/** Whether a node is a beneficial buff or a difficulty increaser. */
export const AscensionNodeType = {
  /** Beneficial, permanent bonus. */
  BUFF: 'buff',
  /** Difficulty increaser that grants an XP multiplier bonus. */
  DIFFICULTY: 'difficulty',
} as const;
export type AscensionNodeType = typeof AscensionNodeType[keyof typeof AscensionNodeType];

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
  /** Combined ascension XP multiplier (product of each node's 1 + xpMultiplierBonus). */
  xpMultiplier: number;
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
  /** Minimum level every card begins at (0 = default). */
  cardStartingLevel: number;
  /** Unlocks the Moon expansion in roguelike runs. */
  moonExpansionUnlocked: boolean;
  /** Unlocks the Venus Next expansion in roguelike runs. */
  venusExpansionUnlocked: boolean;
  /** Unlocks the Colonies expansion in roguelike runs. */
  coloniesExpansionUnlocked: boolean;
  /** Unlocks the Turmoil expansion in roguelike runs. */
  turmoilExpansionUnlocked: boolean;
  /** Unlocks the Ares expansion in roguelike runs. */
  aresExpansionUnlocked: boolean;
  /** Unlocks the Pathfinders expansion in roguelike runs. */
  pathfindersExpansionUnlocked: boolean;
  /** Extra starting M€ production. */
  productionMCBonus: number;
  /** Added per-generation random event chance (0.03 = +3%). */
  eventChanceBonus: number;
  /** Added random event reward multiplier (0.15 = +15%). */
  eventRewardBonus: number;
  /** Extra Orbital Supply Drops per run. */
  supplyDropsBonus: number;
  /** Permanent Luck bonus for rarer relics, contracts, and higher event/relic drop odds. */
  luckBonus: number;
  /** Extra Mission Contract slots per run. */
  contractSlotsBonus: number;
  /** Extra Contract choices offered per draft pick. */
  contractChoicesBonus: number;
  /** Custom high-power project cards permanently added to your roguelike deck. */
  unlockedCustomCards: CardName[];
  /** Unlocks Balatro-style Card Editions on drawn cards & in the Black Market Forge. */
  cardEditionsUnlocked: boolean;
  /** Unlocks opt-in Mission Protocols (Heat risk/reward modifiers). */
  missionProtocolsUnlocked: boolean;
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
  // ── Branch 0: Thin Atmosphere (difficulty, Tier 0 root) ─────────────────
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
    position: {x: 0, y: 0},
    chainId: 'asc_tr',
    chainLevel: 2,
  },

  // ── Branch 1: Budget Cuts (difficulty, Tier 0 root) ─────────────────────
  {
    id: 'asc_mc_1',
    name: 'Budget Cuts I',
    displayName: 'Budget Cuts',
    description: '-5 Starting M€ · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 1,
    prerequisites: [],
    effects: {mcBonus: -5, xpMultiplierBonus: 0.2},
    position: {x: 2, y: 0},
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
    position: {x: 2, y: 0},
    chainId: 'asc_mc',
    chainLevel: 2,
  },

  // ── Branch 2: Veteran Stipend (buff, Tier 0 root) ───────────────────────
  {
    id: 'asc_buff_mc',
    name: 'Veteran Stipend I',
    displayName: 'Veteran Stipend',
    description: '+3 Starting M€ (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: [],
    effects: {mcBonus: 3},
    position: {x: 4, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 1,
  },
  {
    id: 'asc_stipend_2',
    name: 'Veteran Stipend II',
    description: '+3 Starting M€',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: ['asc_buff_mc'],
    effects: {mcBonus: 3},
    position: {x: 4, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 2,
  },
  {
    id: 'asc_stipend_3',
    name: 'Veteran Stipend III',
    description: '+3 Starting M€',
    type: AscensionNodeType.BUFF,
    cost: 16,
    prerequisites: ['asc_stipend_2'],
    effects: {mcBonus: 3},
    position: {x: 4, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 3,
  },
  {
    id: 'asc_stipend_4',
    name: 'Veteran Stipend IV',
    description: '+3 Starting M€',
    type: AscensionNodeType.BUFF,
    cost: 32,
    prerequisites: ['asc_stipend_3'],
    effects: {mcBonus: 3},
    position: {x: 4, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 4,
  },
  {
    id: 'asc_stipend_5',
    name: 'Veteran Stipend V',
    description: '+3 Starting M€',
    type: AscensionNodeType.BUFF,
    cost: 64,
    prerequisites: ['asc_stipend_4'],
    effects: {mcBonus: 3},
    position: {x: 4, y: 0},
    chainId: 'asc_stipend',
    chainLevel: 5,
  },

  // ── Branch 3: Field Research (buff, Tier 1 under Rapid Prototyping) ─────
  {
    id: 'asc_field_1',
    name: 'Field Research I',
    displayName: 'Field Research',
    description: '+1 Starting Project Card Option (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: ['asc_progress_1'],
    effects: {cardDrawBonus: 1},
    position: {x: 8, y: 1},
    chainId: 'asc_field_research',
    chainLevel: 1,
  },
  {
    id: 'asc_field_2',
    name: 'Field Research II',
    description: '+1 Starting Project Card Option',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_field_1'],
    effects: {cardDrawBonus: 1},
    position: {x: 8, y: 1},
    chainId: 'asc_field_research',
    chainLevel: 2,
  },
  {
    id: 'asc_field_3',
    name: 'Field Research III',
    description: '+1 Starting Project Card Option',
    type: AscensionNodeType.BUFF,
    cost: 25,
    prerequisites: ['asc_field_2'],
    effects: {cardDrawBonus: 1},
    position: {x: 8, y: 1},
    chainId: 'asc_field_research',
    chainLevel: 3,
  },
  {
    id: 'asc_field_4',
    name: 'Field Research IV',
    description: '+1 Starting Project Card Option',
    type: AscensionNodeType.BUFF,
    cost: 100,
    prerequisites: ['asc_field_3'],
    effects: {cardDrawBonus: 1},
    position: {x: 8, y: 1},
    chainId: 'asc_field_research',
    chainLevel: 4,
  },

  // ── Branch 4: Prelude Archives (buff, Tier 3 under Prelude Program) ─────
  {
    id: 'asc_buff_prelude_1',
    name: 'Prelude Archives I',
    displayName: 'Prelude Archives',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 3,
    prerequisites: ['asc_prelude_slot_1'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 3},
    chainId: 'asc_prelude_choices',
    chainLevel: 1,
  },
  {
    id: 'asc_buff_prelude_2',
    name: 'Prelude Archives II',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 15,
    prerequisites: ['asc_buff_prelude_1'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 3},
    chainId: 'asc_prelude_choices',
    chainLevel: 2,
  },
  {
    id: 'asc_buff_prelude_3',
    name: 'Prelude Archives III',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 50,
    prerequisites: ['asc_buff_prelude_2'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 3},
    chainId: 'asc_prelude_choices',
    chainLevel: 3,
  },
  {
    id: 'asc_buff_prelude_4',
    name: 'Prelude Archives IV',
    description: '+1 Prelude option to choose from',
    type: AscensionNodeType.BUFF,
    cost: 125,
    prerequisites: ['asc_buff_prelude_3'],
    effects: {preludeChoicesBonus: 1},
    position: {x: 4, y: 3},
    chainId: 'asc_prelude_choices',
    chainLevel: 4,
  },

  // ── Branch 5: Prelude Program (buff, Tier 2 under Corporate Outreach) ───
  {
    id: 'asc_prelude_slot_1',
    name: 'Prelude Program I',
    displayName: 'Prelude Program',
    description: '+1 Prelude slot',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_corp_1'],
    effects: {preludeSlotsBonus: 1},
    position: {x: 4, y: 2},
    chainId: 'asc_prelude_slots',
    chainLevel: 1,
  },
  {
    id: 'asc_prelude_slot_2',
    name: 'Prelude Program II',
    description: '+1 Prelude slot',
    type: AscensionNodeType.BUFF,
    cost: 150,
    prerequisites: ['asc_prelude_slot_1'],
    effects: {preludeSlotsBonus: 1},
    position: {x: 4, y: 2},
    chainId: 'asc_prelude_slots',
    chainLevel: 2,
  },
  {
    id: 'asc_prelude_slot_3',
    name: 'Prelude Program III',
    description: '+1 Prelude slot',
    type: AscensionNodeType.BUFF,
    cost: 1000,
    prerequisites: ['asc_prelude_slot_2'],
    effects: {preludeSlotsBonus: 1},
    position: {x: 4, y: 2},
    chainId: 'asc_prelude_slots',
    chainLevel: 3,
  },

  // ── Branch 6: Rapid Prototyping (buff, Tier 0 root) ─────────────────────
  {
    id: 'asc_progress_1',
    name: 'Rapid Prototyping I',
    displayName: 'Rapid Prototyping',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: [],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 8, y: 0},
    chainId: 'asc_progress',
    chainLevel: 1,
  },
  {
    id: 'asc_progress_2',
    name: 'Rapid Prototyping II',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_progress_1'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 8, y: 0},
    chainId: 'asc_progress',
    chainLevel: 2,
  },
  {
    id: 'asc_progress_3',
    name: 'Rapid Prototyping III',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_progress_2'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 8, y: 0},
    chainId: 'asc_progress',
    chainLevel: 3,
  },
  {
    id: 'asc_progress_4',
    name: 'Rapid Prototyping IV',
    description: '+25% card progress rate',
    type: AscensionNodeType.BUFF,
    cost: 25,
    prerequisites: ['asc_progress_3'],
    effects: {cardProgressMultiplierBonus: 0.25},
    position: {x: 8, y: 0},
    chainId: 'asc_progress',
    chainLevel: 4,
  },

  // ── Branch 8: Cycle Funding (buff, Tier 0 root) ─────────────────────────
  {
    id: 'asc_cycle_1',
    name: 'Cycle Funding I',
    displayName: 'Cycle Funding',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: [],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 1,
  },
  {
    id: 'asc_cycle_2',
    name: 'Cycle Funding II',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 2,
    prerequisites: ['asc_cycle_1'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 2,
  },
  {
    id: 'asc_cycle_3',
    name: 'Cycle Funding III',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 3,
    prerequisites: ['asc_cycle_2'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 3,
  },
  {
    id: 'asc_cycle_4',
    name: 'Cycle Funding IV',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_cycle_3'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 4,
  },
  {
    id: 'asc_cycle_5',
    name: 'Cycle Funding V',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_cycle_4'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 5,
  },
  {
    id: 'asc_cycle_6',
    name: 'Cycle Funding VI',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 25,
    prerequisites: ['asc_cycle_5'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 6,
  },
  {
    id: 'asc_cycle_7',
    name: 'Cycle Funding VII',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 50,
    prerequisites: ['asc_cycle_6'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 7,
  },
  {
    id: 'asc_cycle_8',
    name: 'Cycle Funding VIII',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 100,
    prerequisites: ['asc_cycle_7'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 8,
  },
  {
    id: 'asc_cycle_9',
    name: 'Cycle Funding IX',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 250,
    prerequisites: ['asc_cycle_8'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 9,
  },
  {
    id: 'asc_cycle_10',
    name: 'Cycle Funding X',
    description: '+1 starting upgrade point each ascension',
    type: AscensionNodeType.BUFF,
    cost: 500,
    prerequisites: ['asc_cycle_9'],
    effects: {upgradePointsBonus: 1},
    position: {x: 10, y: 0},
    chainId: 'asc_cycle_funding',
    chainLevel: 10,
  },


  // ── Branch 9: Corporate Outreach (buff, Tier 1 under Veteran Stipend) ───
  {
    id: 'asc_corp_1',
    name: 'Corporate Outreach I',
    displayName: 'Corporate Outreach',
    description: '+1 starting corporation option',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: ['asc_buff_mc'],
    effects: {corporationChoicesBonus: 1},
    position: {x: 3, y: 1},
    chainId: 'asc_corp',
    chainLevel: 1,
  },
  {
    id: 'asc_corp_2',
    name: 'Corporate Outreach II',
    description: '+1 starting corporation option',
    type: AscensionNodeType.BUFF,
    cost: 25,
    prerequisites: ['asc_corp_1'],
    effects: {corporationChoicesBonus: 1},
    position: {x: 3, y: 1},
    chainId: 'asc_corp',
    chainLevel: 2,
  },

  // ── Branch 10: Compressed Timeline (difficulty, Tier 1 converging) ──────
  {
    id: 'asc_gen_1',
    name: 'Compressed Timeline I',
    displayName: 'Compressed Timeline',
    description: '-1 Generation · +0.3 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 2,
    prerequisites: ['asc_tr_1', 'asc_mc_1'],
    effects: {generationBonus: -1, xpMultiplierBonus: 0.3},
    position: {x: 1, y: 1},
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
    position: {x: 1, y: 1},
    chainId: 'asc_gen',
    chainLevel: 2,
  },
  {
    id: 'asc_buff_gen',
    name: 'Extended Charter',
    description: '+1 Generation (permanent buff)',
    type: AscensionNodeType.BUFF,
    cost: 16,
    prerequisites: ['asc_mandate_1', 'asc_industry_1'],
    effects: {generationBonus: 1},
    position: {x: 6, y: 2},
  },

  // ── Branch 11: Timeline penalties (difficulty forks, Tier 1) ────────────
  {
    id: 'asc_cost_1',
    name: 'Inflation I',
    displayName: 'Inflation',
    description: '+1 Card Cost · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 2,
    prerequisites: ['asc_mc_1'],
    effects: {cardCostIncrease: 1, xpMultiplierBonus: 0.2},
    position: {x: 2, y: 1},
    chainId: 'asc_cost',
    chainLevel: 1,
  },
  {
    id: 'asc_cost_2',
    name: 'Inflation II',
    description: '+1 Card Cost · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 3,
    prerequisites: ['asc_cost_1'],
    effects: {cardCostIncrease: 1, xpMultiplierBonus: 0.2},
    position: {x: 2, y: 1},
    chainId: 'asc_cost',
    chainLevel: 2,
  },
  {
    id: 'asc_cost_3',
    name: 'Inflation III',
    description: '+1 Card Cost · +0.2 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 5,
    prerequisites: ['asc_cost_2'],
    effects: {cardCostIncrease: 1, xpMultiplierBonus: 0.2},
    position: {x: 2, y: 1},
    chainId: 'asc_cost',
    chainLevel: 3,
  },
  {
    id: 'asc_draw_penalty',
    name: 'Data Drought I',
    displayName: 'Data Drought',
    description: '-1 Starting Project Card · +0.1 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 1,
    prerequisites: ['asc_tr_1'],
    effects: {cardDrawBonus: -1, xpMultiplierBonus: 0.11},
    position: {x: 0, y: 1},
    chainId: 'asc_draw',
    chainLevel: 1,
  },
  {
    id: 'asc_draw_2',
    name: 'Data Drought II',
    description: '-1 Starting Project Card · +0.1 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 3,
    prerequisites: ['asc_draw_penalty'],
    effects: {cardDrawBonus: -1, xpMultiplierBonus: 0.1},
    position: {x: 0, y: 1},
    chainId: 'asc_draw',
    chainLevel: 2,
  },
  {
    id: 'asc_draw_3',
    name: 'Data Drought III',
    description: '-1 Starting Project Card · +0.1 XP multiplier',
    type: AscensionNodeType.DIFFICULTY,
    cost: 5,
    prerequisites: ['asc_draw_2'],
    effects: {cardDrawBonus: -1, xpMultiplierBonus: 0.1},
    position: {x: 0, y: 1},
    chainId: 'asc_draw',
    chainLevel: 3,
  },

  // ── Capstone: Master Blueprint (Tier 3, requires two deep branches) ─────
  {
    id: 'asc_blueprint_1',
    name: 'Master Blueprint I',
    displayName: 'Master Blueprint',
    description: 'Every card starts at level 1',
    type: AscensionNodeType.BUFF,
    cost: 28,
    prerequisites: ['asc_progress_4', 'asc_cycle_3'],
    effects: {cardStartingLevel: 1},
    position: {x: 11, y: 3},
    chainId: 'asc_blueprint',
    chainLevel: 1,
  },
  {
    id: 'asc_blueprint_2',
    name: 'Master Blueprint II',
    description: 'Every card starts at level 2',
    type: AscensionNodeType.BUFF,
    cost: 45,
    prerequisites: ['asc_blueprint_1'],
    effects: {cardStartingLevel: 2},
    position: {x: 11, y: 3},
    chainId: 'asc_blueprint',
    chainLevel: 2,
  },

  // ── Branch 12: Freebie (buff, Tier 2 reward under Data Drought) ─────────
  {
    id: 'asc_freebie',
    name: 'Freebie',
    description: '+25% XP multiplier (no penalty)',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: ['asc_draw_penalty'],
    effects: {xpMultiplierBonus: 0.25},
    position: {x: 0, y: 2},
  },

  // ── Branch 13: Extended Mandate (buff, Tier 1 under Terraforming Legacy) ─
  {
    id: 'asc_mandate_1',
    name: 'Extended Mandate I',
    displayName: 'Extended Mandate',
    description: '+1 Generation',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_legacy_1'],
    effects: {generationBonus: 1},
    position: {x: 6, y: 1},
    chainId: 'asc_mandate',
    chainLevel: 1,
  },
  {
    id: 'asc_mandate_2',
    name: 'Extended Mandate II',
    description: '+1 Generation',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_mandate_1'],
    effects: {generationBonus: 1},
    position: {x: 6, y: 1},
    chainId: 'asc_mandate',
    chainLevel: 2,
  },

  // ── Branch 14: Expansion unlocks (Tiers 2-4 across pillars) ─────────────
  {
    id: 'asc_moon',
    name: 'Lunar Program',
    description: 'Unlock Moon expansion · Require terraforming the Moon',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_industry_1'],
    effects: {moonExpansionUnlocked: true},
    position: {x: 5, y: 2},
  },
  {
    id: 'asc_venus',
    name: 'Venus Initiative',
    description: 'Unlock Venus Next · Require terraforming Venus',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_mandate_1'],
    effects: {venusExpansionUnlocked: true},
    position: {x: 7, y: 2},
  },
  {
    id: 'asc_colonies',
    name: 'Orbital Colonies',
    description: 'Unlock Colonies expansion',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_prelude_slot_1', 'asc_industry_1'],
    effects: {coloniesExpansionUnlocked: true},
    position: {x: 5, y: 3},
  },
  {
    id: 'asc_turmoil',
    name: 'Political Mandate',
    description: 'Unlock Turmoil expansion · +0.25 XP multiplier',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_cost_1', 'asc_corp_1'],
    effects: {turmoilExpansionUnlocked: true, xpMultiplierBonus: 0.25},
    position: {x: 2, y: 2},
  },
  {
    id: 'asc_ares',
    name: 'Hazardous Frontier',
    description: 'Unlock Ares expansion (hazards & adjacency) · +0.2 XP multiplier',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_gen_1'],
    effects: {aresExpansionUnlocked: true, xpMultiplierBonus: 0.2},
    position: {x: 1, y: 2},
  },
  {
    id: 'asc_pathfinders',
    name: 'Planetary Tracks',
    description: 'Unlock Pathfinders expansion · +0.25 XP multiplier',
    type: AscensionNodeType.BUFF,
    cost: 12,
    prerequisites: ['asc_venus', 'asc_colonies'],
    effects: {pathfindersExpansionUnlocked: true, xpMultiplierBonus: 0.25},
    position: {x: 6, y: 4},
  },

  // ── Branch 15: Terraforming Legacy (buff, Tier 0 root) ──────────────────
  // Ascension-only starting TR. Base runs are tuned so a win needs this kind of
  // permanent power on top of a well-developed upgrade tree.
  ...[1, 3, 6, 10, 15].map((cost, i): AscensionNode => ({
    id: `asc_legacy_${i + 1}`,
    name: `Terraforming Legacy ${['I', 'II', 'III', 'IV', 'V'][i]}`,
    ...(i === 0 ? {displayName: 'Terraforming Legacy'} : {}),
    description: '+2 Starting TR (carries across ascensions)',
    type: AscensionNodeType.BUFF,
    cost,
    prerequisites: i === 0 ? [] : [`asc_legacy_${i}`],
    effects: {trBonus: 2},
    position: {x: 6, y: 0},
    chainId: 'asc_legacy',
    chainLevel: i + 1,
  })),

  // ── Branch 16: Orbital Industry (buff, Tier 1 under Veteran Stipend) ────
  ...[2, 5, 10].map((cost, i): AscensionNode => ({
    id: `asc_industry_${i + 1}`,
    name: `Orbital Industry ${['I', 'II', 'III'][i]}`,
    ...(i === 0 ? {displayName: 'Orbital Industry'} : {}),
    description: '+2 M€ production (carries across ascensions)',
    type: AscensionNodeType.BUFF,
    cost,
    prerequisites: i === 0 ? ['asc_buff_mc'] : [`asc_industry_${i}`],
    effects: {productionMCBonus: 2},
    position: {x: 5, y: 1},
    chainId: 'asc_industry',
    chainLevel: i + 1,
  })),

  // ── Branch 17: Defense Veterans (buff, Tier 1 under Serendipity Engine) ─
  ...[2, 6].map((cost, i): AscensionNode => ({
    id: `asc_defense_${i + 1}`,
    name: `Defense Veterans ${['I', 'II'][i]}`,
    ...(i === 0 ? {displayName: 'Defense Veterans'} : {}),
    description: '+3% random event chance · +15% event rewards',
    type: AscensionNodeType.BUFF,
    cost,
    prerequisites: i === 0 ? ['asc_luck_1'] : [`asc_defense_${i}`],
    effects: {eventChanceBonus: 0.03, eventRewardBonus: 0.15},
    position: {x: 12, y: 1},
    chainId: 'asc_defense',
    chainLevel: i + 1,
  })),

  // ── Branch 18: Serendipity Engine (buff, Tier 0 root) ───────────────────
  ...[1, 5, 10].map((cost, i): AscensionNode => ({
    id: `asc_luck_${i + 1}`,
    name: `Serendipity Engine ${['I', 'II', 'III'][i]}`,
    ...(i === 0 ? {displayName: 'Serendipity Engine'} : {}),
    description: '+15 Luck (rarer Relics & better Mars Defense relic drops)',
    type: AscensionNodeType.BUFF,
    cost,
    prerequisites: i === 0 ? [] : [`asc_luck_${i}`],
    effects: {luckBonus: 15},
    position: {x: 12, y: 0},
    chainId: 'asc_luck',
    chainLevel: i + 1,
  })),

  // ── Branch 19: Orbital Drop Network (buff, Tier 2 converging) ───────────
  {
    id: 'asc_supply_drop_1',
    name: 'Orbital Drop Network',
    displayName: 'Orbital Drop Network',
    description: '+1 Orbital Supply Drop per run (carries across ascensions)',
    type: AscensionNodeType.BUFF,
    cost: 6,
    prerequisites: ['asc_defense_1', 'asc_cycle_1'],
    effects: {supplyDropsBonus: 1},
    position: {x: 12, y: 2},
    chainId: 'asc_supply_drop',
    chainLevel: 1,
  },

  // ── Branch 20: Custom Blueprints (Tiers 2-4, cross-pillar synergies) ────
  {
    id: 'asc_card_harvester',
    name: 'Blueprint: Solar Harvester',
    description: 'Permanently add Orbital Solar Harvester (12M€, +2 Energy/+3 Heat/+2 M€ prod) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 4,
    prerequisites: ['asc_field_1'],
    effects: {unlockedCustomCards: [CardName.ORBITAL_SOLAR_HARVESTER]},
    position: {x: 8, y: 2},
  },
  {
    id: 'asc_card_forge',
    name: 'Blueprint: Quantum Forge',
    description: 'Permanently add Quantum Forge (14M€, +2 Steel/+2 Ti prod & +2 each) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_cycle_1', 'asc_industry_1'],
    effects: {unlockedCustomCards: [CardName.QUANTUM_FORGE]},
    position: {x: 10, y: 2},
  },
  {
    id: 'asc_card_biovault',
    name: 'Blueprint: Bio-Genesis Vault',
    description: 'Permanently add Bio-Genesis Vault (15M€, +3 Plant prod, +5 Plants, +1 Card, 2 VP) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 6,
    prerequisites: ['asc_card_harvester'],
    effects: {unlockedCustomCards: [CardName.BIO_GENESIS_VAULT]},
    position: {x: 8, y: 3},
  },
  {
    id: 'asc_card_ocean_engine',
    name: 'Blueprint: Aether Ocean Engine',
    description: 'Permanently add Aether Ocean Engine (14M€, 1 Ocean, +2 M€/+2 Plant prod) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 6,
    prerequisites: ['asc_card_harvester', 'asc_legacy_1'],
    effects: {unlockedCustomCards: [CardName.AETHER_OCEAN_ENGINE]},
    position: {x: 7, y: 3},
  },
  {
    id: 'asc_card_overdrive',
    name: 'Blueprint: Terraforming Overdrive',
    description: 'Permanently add Terraforming Overdrive (16M€, +2 Temp, +1 O2, +1 TR) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 8,
    prerequisites: ['asc_card_forge', 'asc_mandate_1'],
    effects: {unlockedCustomCards: [CardName.TERRAFORMING_OVERDRIVE]},
    position: {x: 9, y: 3},
  },
  {
    id: 'asc_card_singularity',
    name: 'Blueprint: Singularity Core',
    description: 'Permanently add Martian Singularity Core (18M€, +4 M€ prod, +1 TR, Draw 3, 2 VP) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_card_biovault', 'asc_card_overdrive'],
    effects: {unlockedCustomCards: [CardName.MARTIAN_SINGULARITY_CORE]},
    position: {x: 9, y: 4},
  },
  {
    id: 'asc_card_condenser',
    name: 'Blueprint: Atmo Condenser',
    description: 'Permanently add Atmo Condenser Array (11M€, +1 Energy/+1 Heat prod, Action: +2 Heat & +1 Plant) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 4,
    prerequisites: ['asc_field_1'],
    effects: {unlockedCustomCards: [CardName.ATMO_CONDENSER_ARRAY]},
    position: {x: 7, y: 2},
  },
  {
    id: 'asc_card_spire',
    name: 'Blueprint: Cryo Spire',
    description: 'Permanently add Cryo-Terraforming Spire (13M€, 1 Ocean, +1 Temp, Draw 1) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 5,
    prerequisites: ['asc_card_condenser', 'asc_legacy_1'],
    effects: {unlockedCustomCards: [CardName.CRYO_TERRAFORMING_SPIRE]},
    position: {x: 6, y: 3},
  },
  {
    id: 'asc_card_replicator',
    name: 'Blueprint: Syndicate Replicator',
    description: 'Permanently add Syndicate Replicator (15M€, +2 M€ prod, Action: +4 M€ & +1 Steel) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 7,
    prerequisites: ['asc_card_forge', 'asc_contract_choices_1'],
    effects: {unlockedCustomCards: [CardName.SYNDICATE_REPLICATOR]},
    position: {x: 10, y: 3},
  },
  {
    id: 'asc_card_dyson',
    name: 'Blueprint: Helios Dyson Relay',
    description: 'Permanently add Helios Dyson Relay (19M€, +3 Energy/+3 Heat prod, +2 Temp, +2 TR, 2 VP) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 10,
    prerequisites: ['asc_card_spire', 'asc_card_overdrive'],
    effects: {unlockedCustomCards: [CardName.HELIOS_DYSON_RELAY]},
    position: {x: 8, y: 4},
  },
  {
    id: 'asc_card_chrono_erasure',
    name: 'Mythic: Chrono-Erasure Matrix',
    description: 'Permanently add Chrono-Erasure Matrix (8M€, +2 TR, Draw 3, PERMANENTLY REMOVE 1 card from game) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 22,
    prerequisites: ['asc_card_singularity', 'asc_blueprint_1'],
    effects: {unlockedCustomCards: [CardName.CHRONO_ERASURE_MATRIX]},
    position: {x: 10, y: 5},
  },
  {
    id: 'asc_card_world_engine',
    name: 'Mythic: Genesis World-Engine',
    description: 'Permanently add Genesis World-Engine (20M€, +2 Temp, +2 O2, 2 Oceans, +2 M€/Plant/Heat prod, 3 VP) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 24,
    prerequisites: ['asc_card_dyson', 'asc_pathfinders'],
    effects: {unlockedCustomCards: [CardName.GENESIS_WORLD_ENGINE]},
    position: {x: 7, y: 5},
  },
  {
    id: 'asc_card_omega_core',
    name: 'Mythic: Omega Recursion Core',
    description: 'Permanently add Omega Recursion Core (16M€, +3 M€/+1 Ti prod, Draw 2, Action: Draw 1, +5 M€, +1 TR) to your deck',
    type: AscensionNodeType.BUFF,
    cost: 24,
    prerequisites: ['asc_card_singularity', 'asc_card_replicator'],
    effects: {unlockedCustomCards: [CardName.OMEGA_RECURSION_CORE]},
    position: {x: 9, y: 5},
  },

  // ── Branch 21: Syndicate Charter (Tiers 2-3, Contracts) ─────────────────
  {
    id: 'asc_contract_slots_1',
    name: 'Syndicate Charter',
    description: '+1 Mission Contract slot per run (permanent)',
    type: AscensionNodeType.BUFF,
    cost: 4,
    prerequisites: ['asc_contract_choices_1'],
    effects: {contractSlotsBonus: 1},
    position: {x: 3, y: 3},
  },
  {
    id: 'asc_contract_choices_1',
    name: 'Executive Dossier',
    description: '+1 Mission Contract choice offered when drafting (permanent)',
    type: AscensionNodeType.BUFF,
    cost: 3,
    prerequisites: ['asc_corp_1', 'asc_luck_1'],
    effects: {contractChoicesBonus: 1},
    position: {x: 3, y: 2},
  },

  // ── Early Ascension Mechanic Unlocks (Tier 1) ───────────────────────────
  {
    id: 'asc_mission_protocols',
    name: 'Mission Protocols',
    displayName: 'Mission Protocols',
    description: 'Unlocks opt-in Mission Protocols (Heat risk/reward modifiers that multiply Luck and Run XP)',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: ['asc_buff_mc'],
    effects: {missionProtocolsUnlocked: true},
    position: {x: 4, y: 1},
  },
  {
    id: 'asc_card_editions',
    name: 'Holographic Card Editions',
    displayName: 'Card Editions',
    description: 'Unlocks glowing Balatro-style Card Editions (⚡ Overclocked, ✨ Gilded, 💎 Vintage, 🌍 Terra-Charged, 🔁 Echo) on drawn cards & in the Black Market Forge',
    type: AscensionNodeType.BUFF,
    cost: 1,
    prerequisites: ['asc_cycle_1'],
    effects: {cardEditionsUnlocked: true},
    position: {x: 10, y: 1},
  },
];

/** Get an ascension node by ID. */
export function getAscensionNode(id: AscensionNodeId): AscensionNode | undefined {
  return ASCENSION_TREE.find((node) => node.id === id);
}

/** Ascension-point cost to unlock a node (always the node's base cost). */
export function getAscensionUnlockCost(
  node: AscensionNode,
  _unlockedNodeIds?: ReadonlyArray<AscensionNodeId>,
): number {
  return node.cost;
}

/** Total ascension points spent on unlocked nodes. */
export function getSpentAscensionPointsFromUnlocks(
  unlockedNodeIds: ReadonlyArray<AscensionNodeId>,
): number {
  let spent = 0;
  for (const nodeId of unlockedNodeIds) {
    const node = getAscensionNode(nodeId);
    if (node) {
      spent += node.cost;
    }
  }
  return spent;
}

/** Check if a node can be unlocked given the currently unlocked set. */
export function canUnlockAscensionNode(nodeId: AscensionNodeId, unlockedNodes: Set<AscensionNodeId>): boolean {
  const node = getAscensionNode(nodeId);
  if (!node) {
    return false;
  }
  if (unlockedNodes.has(nodeId)) {
    return false;
  }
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
    xpMultiplier: 1,
    preludeChoicesBonus: 0,
    cardProgressMultiplierBonus: 0,
    upgradePointsBonus: 0,
    preludeSlotsBonus: 0,
    corporationChoicesBonus: 0,
    cardStartingLevel: 0,
    moonExpansionUnlocked: false,
    venusExpansionUnlocked: false,
    coloniesExpansionUnlocked: false,
    turmoilExpansionUnlocked: false,
    aresExpansionUnlocked: false,
    pathfindersExpansionUnlocked: false,
    productionMCBonus: 0,
    eventChanceBonus: 0,
    eventRewardBonus: 0,
    supplyDropsBonus: 0,
    luckBonus: 0,
    contractSlotsBonus: 0,
    contractChoicesBonus: 0,
    unlockedCustomCards: [],
    cardEditionsUnlocked: false,
    missionProtocolsUnlocked: false,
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
    if ((node.effects.xpMultiplierBonus ?? 0) > 0) {
      totals.xpMultiplier *= 1 + (node.effects.xpMultiplierBonus ?? 0);
    }
    totals.preludeChoicesBonus += node.effects.preludeChoicesBonus ?? 0;
    totals.cardProgressMultiplierBonus += node.effects.cardProgressMultiplierBonus ?? 0;
    totals.upgradePointsBonus += node.effects.upgradePointsBonus ?? 0;
    totals.preludeSlotsBonus += node.effects.preludeSlotsBonus ?? 0;
    totals.corporationChoicesBonus += node.effects.corporationChoicesBonus ?? 0;
    totals.cardStartingLevel = Math.max(totals.cardStartingLevel, node.effects.cardStartingLevel ?? 0);
    totals.moonExpansionUnlocked = totals.moonExpansionUnlocked || (node.effects.moonExpansionUnlocked ?? false);
    totals.venusExpansionUnlocked = totals.venusExpansionUnlocked || (node.effects.venusExpansionUnlocked ?? false);
    totals.coloniesExpansionUnlocked = totals.coloniesExpansionUnlocked || (node.effects.coloniesExpansionUnlocked ?? false);
    totals.turmoilExpansionUnlocked = totals.turmoilExpansionUnlocked || (node.effects.turmoilExpansionUnlocked ?? false);
    totals.aresExpansionUnlocked = totals.aresExpansionUnlocked || (node.effects.aresExpansionUnlocked ?? false);
    totals.pathfindersExpansionUnlocked = totals.pathfindersExpansionUnlocked || (node.effects.pathfindersExpansionUnlocked ?? false);
    totals.productionMCBonus += node.effects.productionMCBonus ?? 0;
    totals.eventChanceBonus += node.effects.eventChanceBonus ?? 0;
    totals.eventRewardBonus += node.effects.eventRewardBonus ?? 0;
    totals.supplyDropsBonus += node.effects.supplyDropsBonus ?? 0;
    totals.luckBonus += node.effects.luckBonus ?? 0;
    totals.contractSlotsBonus += node.effects.contractSlotsBonus ?? 0;
    totals.contractChoicesBonus += node.effects.contractChoicesBonus ?? 0;
    totals.cardEditionsUnlocked = totals.cardEditionsUnlocked || (node.effects.cardEditionsUnlocked ?? false);
    totals.missionProtocolsUnlocked = totals.missionProtocolsUnlocked || (node.effects.missionProtocolsUnlocked ?? false);
    if (node.effects.unlockedCustomCards) {
      for (const card of node.effects.unlockedCustomCards) {
        if (!totals.unlockedCustomCards.includes(card)) {
          totals.unlockedCustomCards.push(card);
        }
      }
    }
  }
  return totals;
}

/** Minimum starting level for all cards with the current ascension tree. */
export function getCardStartingLevel(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return computeAscensionEffects(unlockedNodes).cardStartingLevel;
}

/** The run card-progress multiplier for a given set of unlocked ascension nodes. */
export function getAscensionCardProgressMultiplier(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return 1.0 + computeAscensionEffects(unlockedNodes).cardProgressMultiplierBonus;
}

/** The run XP multiplier for a given set of unlocked ascension nodes. */
export function getAscensionXPMultiplier(unlockedNodes: ReadonlyArray<AscensionNodeId>): number {
  return computeAscensionEffects(unlockedNodes).xpMultiplier;
}

/** State of a player's ascension tree. */
export interface AscensionTreeState {
  unlockedNodes: AscensionNodeId[];
}

/** Create an empty ascension tree state. */
export function createAscensionTreeState(): AscensionTreeState {
  return {unlockedNodes: []};
}
