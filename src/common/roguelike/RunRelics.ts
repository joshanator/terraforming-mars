/**
 * Mid-run Relics with 5-tier Rarity, Luck scaling, and upgradeable drop frequency
 * for Terraforming Mars Roguelike.
 *
 * Base runs receive 1 Orbital Supply Drop (Gen 5). Buying Orbital Logistics in the
 * Upgrade Tree or Orbital Drop Network in the Ascension Tree increases drops per run
 * (up to 4). High scores in Mars Defense can also drop bonus Relic Caches.
 */

import {CardName} from '../cards/CardName';

export type RunRelicId =
  | 'relic_terraform_charter'
  | 'relic_polar_melt'
  | 'relic_atmo_seeder'
  | 'relic_cryo_drone'
  | 'relic_orbital_grant'
  | 'relic_megacorp_contract'
  | 'relic_deep_core_drill'
  | 'relic_asteroid_salvage'
  | 'relic_syndicate_loan'
  | 'relic_thermal_tap'
  | 'relic_bio_catalyst'
  | 'relic_fusion_relay'
  | 'relic_greenery_drop'
  | 'relic_zero_g_lab'
  | 'relic_nanite_overclock'
  | 'relic_emergency_subsidies'
  | 'relic_surveyor_dice'
  | 'relic_probability_matrix'
  | 'relic_astral_clover'
  | 'relic_olympus_monolith'
  | 'relic_martian_jackpot'
  | 'relic_cosmic_clover'
  | 'relic_bp_harvester'
  | 'relic_bp_forge'
  | 'relic_bp_biovault'
  | 'relic_bp_ocean_engine'
  | 'relic_bp_overdrive'
  | 'relic_bp_singularity'
  | 'relic_regolith_smelter'
  | 'relic_survey_drone'
  | 'relic_bp_condenser'
  | 'relic_bp_spire'
  | 'relic_bp_replicator'
  | 'relic_bp_dyson'
  | 'relic_akashic_archive'
  | 'relic_bp_chrono_erasure'
  | 'relic_bp_world_engine'
  | 'relic_bp_omega_core'
  | 'relic_syn_orbital_reclaimer'
  | 'relic_syn_mycelial_symbiont'
  | 'relic_syn_quantum_compiler'
  | 'relic_syn_kinetic_capacitor'
  | 'relic_syn_geothermal_dynamo'
  | 'relic_syn_prismatic_conduit'
  | 'relic_syn_chronos_overdrive'
  | 'relic_syn_singularity_prism'
  | 'relic_pact_obsidian_core'
  | 'relic_pact_blood_reactor'
  | 'relic_pact_void_engine';

export type RelicCategory = 'terraforming' | 'economy' | 'bio_energy' | 'science' | 'luck' | 'blueprint' | 'synergy' | 'pact';

export const RelicRarity = {
  COMMON: 'common',
  UNCOMMON: 'uncommon',
  RARE: 'rare',
  EPIC: 'epic',
  LEGENDARY: 'legendary',
  MYTHIC: 'mythic',
} as const;
export type RelicRarity = typeof RelicRarity[keyof typeof RelicRarity];

export const RELIC_RARITY_ORDER: ReadonlyArray<RelicRarity> = [
  RelicRarity.COMMON,
  RelicRarity.UNCOMMON,
  RelicRarity.RARE,
  RelicRarity.EPIC,
  RelicRarity.LEGENDARY,
  RelicRarity.MYTHIC,
];

export const RELIC_RARITY_LABELS: Record<RelicRarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
  mythic: 'Mythic',
};

export interface RunRelicDef {
  id: RunRelicId;
  name: string;
  category: RelicCategory;
  rarity: RelicRarity;
  description: string;
  flavor: string;
  /** Icon key rendered by RelicDraftModal.vue */
  icon: string;
  /** Optional permanent in-run Luck bonus granted when claimed */
  luckBonus?: number;
  /** Optional custom card added immediately to hand & unlocked in deck for the entire Ascension */
  unlockedCardName?: CardName;
  /** True for ongoing passive/triggered relics (Balatro Joker / StS Relic style) */
  isTriggered?: boolean;
  /** True for high-risk/high-reward Pact relics with a real trade-off */
  isPact?: boolean;
}

/** Pending relic draft presented in the visual RelicDraftModal. */
export interface PendingRelicDraft {
  id: string;
  source: 'supply_drop' | 'mars_defense' | 'debug';
  generation: number;
  luck: number;
  choices: RunRelicId[];
  /** Number of Balatro-style M€ rerolls already used on this draft */
  rerollCount?: number;
  /** Current M€ cost to reroll this draft */
  rerollCost?: number;
}

/** Compute M€ cost for the next Balatro-style Relic Draft reroll (6, 10, 14, ...). */
export function getRelicRerollCost(rerollCount: number = 0): number {
  return 6 + Math.max(0, Math.floor(rerollCount)) * 4;
}

/** Base number of Orbital Supply Drops per run before upgrades/ascensions. */
export const BASE_SUPPLY_DROPS = 1;

/** Maximum Orbital Supply Drops per run. */
export const MAX_SUPPLY_DROPS = 4;

/** Legacy default schedule kept for reference (3-drop schedule). */
export const SUPPLY_DROP_GENERATIONS: ReadonlyArray<number> = [3, 6, 9];

/** Number of relic choices offered per draft. */
export const SUPPLY_DROP_CHOICES = 3;

/** Map total supply drop count (0..4) to milestone generation numbers (fits 8+ gen runs). */
export function getSupplyDropGenerations(dropCount: number): ReadonlyArray<number> {
  const clamped = Math.max(0, Math.min(MAX_SUPPLY_DROPS, Math.floor(dropCount)));
  switch (clamped) {
  case 0:
    return [];
  case 1:
    return [4];
  case 2:
    return [3, 6];
  case 3:
    return [2, 5, 8];
  default:
    return [2, 4, 6, 8];
  }
}

export const RUN_RELICS: ReadonlyArray<RunRelicDef> = [
  // ── Common ──────────────────────────────────────────────────────────────
  {
    id: 'relic_orbital_grant',
    name: 'Orbital Grant',
    category: 'economy',
    rarity: RelicRarity.COMMON,
    description: '+12 M€ immediately',
    flavor: 'Emergency liquidity beamed straight from Luna Treasury.',
    icon: 'credits',
  },
  {
    id: 'relic_deep_core_drill',
    name: 'Deep Core Drill',
    category: 'economy',
    rarity: RelicRarity.COMMON,
    description: '+1 Steel production & +3 Steel',
    flavor: 'Bores straight into iron-rich Tharsis basalt veins.',
    icon: 'drill',
  },
  {
    id: 'relic_thermal_tap',
    name: 'Thermal Vent Tap',
    category: 'bio_energy',
    rarity: RelicRarity.COMMON,
    description: '+1 Heat production & +4 Heat',
    flavor: 'Harnesses deep volcanic pockets under Elysium Mons.',
    icon: 'heat',
  },
  {
    id: 'relic_greenery_drop',
    name: 'Expedition Nurseries',
    category: 'bio_energy',
    rarity: RelicRarity.COMMON,
    description: '+4 Plants & +1 Plant production',
    flavor: 'Pressurized lichen pods ready for rapid regolith seeding.',
    icon: 'leaf',
  },
  {
    id: 'relic_emergency_subsidies',
    name: 'Emergency Subsidies',
    category: 'science',
    rarity: RelicRarity.COMMON,
    description: '+8 M€ & draw 1 project card',
    flavor: 'Fast-tracked blueprints with a modest corporate stipend.',
    icon: 'cards',
  },
  {
    id: 'relic_surveyor_dice',
    name: 'Surveyor’s Dice',
    category: 'luck',
    rarity: RelicRarity.COMMON,
    description: '+15 Luck & +6 M€',
    flavor: 'A lucky pair of weighted titanium dice from the first lander crew.',
    icon: 'dice',
    luckBonus: 15,
  },
  {
    id: 'relic_regolith_smelter',
    name: 'Regolith Smelter',
    category: 'economy',
    rarity: RelicRarity.COMMON,
    description: '+1 Steel prod, +1 Heat prod & +3 M€',
    flavor: 'Turns iron-oxide dust into girders and waste warmth in one pass.',
    icon: 'drill',
  },

  // ── Uncommon ────────────────────────────────────────────────────────────
  {
    id: 'relic_asteroid_salvage',
    name: 'Asteroid Salvage',
    category: 'economy',
    rarity: RelicRarity.UNCOMMON,
    description: '+1 Titanium production & +3 Titanium',
    flavor: 'Captured metallic fragments refined in low Mars orbit.',
    icon: 'asteroid',
  },
  {
    id: 'relic_survey_drone',
    name: 'Orbital Survey Drone',
    category: 'science',
    rarity: RelicRarity.UNCOMMON,
    description: 'Draw 2 project cards & +6 M€',
    flavor: 'Autonomous lidar scouts mapping prime colony corridors.',
    icon: 'cards',
  },
  {
    id: 'relic_syndicate_loan',
    name: 'Syndicate Leverage',
    category: 'economy',
    rarity: RelicRarity.UNCOMMON,
    description: '+22 M€ immediately, -1 M€ production',
    flavor: 'High-interest frontier capital—spend it before the interest bites.',
    icon: 'vault',
  },
  {
    id: 'relic_bio_catalyst',
    name: 'Bio-Dome Catalyst',
    category: 'bio_energy',
    rarity: RelicRarity.UNCOMMON,
    description: '+2 Plant production & +2 Plants',
    flavor: 'Engineered cyanobacteria thriving in thin Martian light.',
    icon: 'dome',
  },
  {
    id: 'relic_fusion_relay',
    name: 'Orbital Fusion Relay',
    category: 'bio_energy',
    rarity: RelicRarity.UNCOMMON,
    description: '+2 Energy production & +1 TR',
    flavor: 'Beamed microwave power from geostationary solar collectors.',
    icon: 'bolt',
  },
  {
    id: 'relic_zero_g_lab',
    name: 'Zero-G Research Lab',
    category: 'science',
    rarity: RelicRarity.UNCOMMON,
    description: 'Draw 3 project cards & +4 M€',
    flavor: 'Phobos-station breakthroughs delivered straight to your hand.',
    icon: 'flask',
  },

  // ── Rare ────────────────────────────────────────────────────────────────
  {
    id: 'relic_terraform_charter',
    name: 'Terraform Charter',
    category: 'terraforming',
    rarity: RelicRarity.RARE,
    description: '+2 TR & +6 M€ immediately',
    flavor: 'World Government mandate fast-tracking planetary stewardship.',
    icon: 'planet',
  },
  {
    id: 'relic_polar_melt',
    name: 'Polar Melt Protocol',
    category: 'terraforming',
    rarity: RelicRarity.RARE,
    description: 'Raise Temperature 2 steps (+2 TR + bonuses)',
    flavor: 'Focused orbital mirrors vaporizing the south polar ice cap.',
    icon: 'sun',
  },
  {
    id: 'relic_atmo_seeder',
    name: 'Atmosphere Seeder',
    category: 'terraforming',
    rarity: RelicRarity.RARE,
    description: 'Raise Oxygen 2 steps (+2 TR + bonuses)',
    flavor: 'High-altitude aerosol drones saturating the skies with O₂.',
    icon: 'wind',
  },
  {
    id: 'relic_cryo_drone',
    name: 'Cryo-Seeding Drone',
    category: 'terraforming',
    rarity: RelicRarity.RARE,
    description: 'Place 1 free Ocean (+1 TR, or +2 TR if Oceans maxed)',
    flavor: 'Autonomous ice-comet shepherd carving a new Martian sea.',
    icon: 'ocean',
  },
  {
    id: 'relic_probability_matrix',
    name: 'Probability Matrix',
    category: 'luck',
    rarity: RelicRarity.RARE,
    description: '+25 Luck, +10 M€, & draw 1 card',
    flavor: 'Predictive telemetry that steers high-grade drop pods your way.',
    icon: 'prism',
    luckBonus: 25,
  },

  // ── Epic ────────────────────────────────────────────────────────────────
  {
    id: 'relic_megacorp_contract',
    name: 'MegaCorp Contract',
    category: 'economy',
    rarity: RelicRarity.EPIC,
    description: '+3 M€ production & +10 M€',
    flavor: 'Exclusive off-world logistics monopoly with guaranteed dividends.',
    icon: 'crown',
  },
  {
    id: 'relic_nanite_overclock',
    name: 'Nanite Overclock',
    category: 'science',
    rarity: RelicRarity.EPIC,
    description: '+2 M€ production, +1 TR, & draw 2 cards',
    flavor: 'Self-assembling micro-fabs accelerating every colony sector.',
    icon: 'chip',
  },
  {
    id: 'relic_astral_clover',
    name: 'Astral Clover',
    category: 'luck',
    rarity: RelicRarity.EPIC,
    description: '+40 Luck, +1 TR, & +14 M€',
    flavor: 'Four-leaf hydroponic marvel prized by lucky frontier captains.',
    icon: 'clover',
    luckBonus: 40,
  },

  // ── Legendary ───────────────────────────────────────────────────────────
  {
    id: 'relic_olympus_monolith',
    name: 'Olympus Monolith',
    category: 'terraforming',
    rarity: RelicRarity.LEGENDARY,
    description: '+3 TR, +16 M€, & draw 2 cards',
    flavor: 'A monumental terraforming beacon crowning Olympus Mons.',
    icon: 'monolith',
  },
  {
    id: 'relic_martian_jackpot',
    name: 'Martian Jackpot Core',
    category: 'economy',
    rarity: RelicRarity.LEGENDARY,
    description: '+2 to ALL 6 production tracks',
    flavor: 'A pristine ancient reactor supercharging every industrial sector.',
    icon: 'reactor',
  },
  {
    id: 'relic_cosmic_clover',
    name: 'Cosmic Clover Engine',
    category: 'luck',
    rarity: RelicRarity.LEGENDARY,
    description: '+60 Luck, +2 TR, +2 M€ prod, & draw 2 cards',
    flavor: 'Quantum-entangled fortune array bending orbital odds in your favor.',
    icon: 'star',
    luckBonus: 60,
  },

  // ── Ascension Blueprint Relics (unlock custom cards for entire ascension) ─
  {
    id: 'relic_bp_harvester',
    name: 'Blueprint: Solar Harvester',
    category: 'blueprint',
    rarity: RelicRarity.RARE,
    description: 'Gain Orbital Solar Harvester now & unlock it in your deck for this entire Ascension!',
    flavor: '12 M€ · +2 Energy, +3 Heat, +2 M€ prod · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.ORBITAL_SOLAR_HARVESTER,
  },
  {
    id: 'relic_bp_forge',
    name: 'Blueprint: Quantum Forge',
    category: 'blueprint',
    rarity: RelicRarity.RARE,
    description: 'Gain Quantum Forge now & unlock it in your deck for this entire Ascension!',
    flavor: '14 M€ · +2 Steel & +2 Titanium prod, +2 each · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.QUANTUM_FORGE,
  },
  {
    id: 'relic_bp_biovault',
    name: 'Blueprint: Bio-Genesis Vault',
    category: 'blueprint',
    rarity: RelicRarity.EPIC,
    description: 'Gain Bio-Genesis Vault now & unlock it in your deck for this entire Ascension!',
    flavor: '15 M€ · +3 Plant prod, +5 Plants, Draw 1 · 2 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.BIO_GENESIS_VAULT,
  },
  {
    id: 'relic_bp_ocean_engine',
    name: 'Blueprint: Aether Ocean Engine',
    category: 'blueprint',
    rarity: RelicRarity.EPIC,
    description: 'Gain Aether Ocean Engine now & unlock it in your deck for this entire Ascension!',
    flavor: '14 M€ · 1 Ocean, +2 M€ & +2 Plant prod · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.AETHER_OCEAN_ENGINE,
  },
  {
    id: 'relic_bp_overdrive',
    name: 'Blueprint: Terraforming Overdrive',
    category: 'blueprint',
    rarity: RelicRarity.EPIC,
    description: 'Gain Terraforming Overdrive now & unlock it in your deck for this entire Ascension!',
    flavor: '16 M€ · +2 Temp, +1 O₂, +1 TR · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.TERRAFORMING_OVERDRIVE,
  },
  {
    id: 'relic_bp_singularity',
    name: 'Blueprint: Singularity Core',
    category: 'blueprint',
    rarity: RelicRarity.LEGENDARY,
    description: 'Gain Martian Singularity Core now & unlock it in your deck for this entire Ascension!',
    flavor: '18 M€ · +4 M€ prod, +1 TR, Draw 3 · 2 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.MARTIAN_SINGULARITY_CORE,
  },
  {
    id: 'relic_bp_condenser',
    name: 'Blueprint: Atmo Condenser',
    category: 'blueprint',
    rarity: RelicRarity.RARE,
    description: 'Gain Atmo Condenser Array now & unlock it in your deck for this entire Ascension!',
    flavor: '11 M€ · +1 Energy/+1 Heat prod · Action: +2 Heat & +1 Plant · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.ATMO_CONDENSER_ARRAY,
  },
  {
    id: 'relic_bp_spire',
    name: 'Blueprint: Cryo Spire',
    category: 'blueprint',
    rarity: RelicRarity.RARE,
    description: 'Gain Cryo-Terraforming Spire now & unlock it in your deck for this entire Ascension!',
    flavor: '13 M€ · 1 Ocean, +1 Temp, Draw 1 · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.CRYO_TERRAFORMING_SPIRE,
  },
  {
    id: 'relic_bp_replicator',
    name: 'Blueprint: Syndicate Replicator',
    category: 'blueprint',
    rarity: RelicRarity.EPIC,
    description: 'Gain Syndicate Replicator now & unlock it in your deck for this entire Ascension!',
    flavor: '15 M€ · +2 M€ prod · Action: +4 M€ & +1 Steel · 1 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.SYNDICATE_REPLICATOR,
  },
  {
    id: 'relic_bp_dyson',
    name: 'Blueprint: Helios Dyson Relay',
    category: 'blueprint',
    rarity: RelicRarity.LEGENDARY,
    description: 'Gain Helios Dyson Relay now & unlock it in your deck for this entire Ascension!',
    flavor: '19 M€ · +3 Energy/+3 Heat prod, +2 Temp, +2 TR · 2 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.HELIOS_DYSON_RELAY,
  },
  // ── Mythic (Ultimate Tier — 75+ Luck) ───────────────────────────────────
  {
    id: 'relic_akashic_archive',
    name: 'Akashic Archive',
    category: 'science',
    rarity: RelicRarity.MYTHIC,
    description: '+4 TR, Draw 4 cards, +25 M€ & +25 Luck',
    flavor: 'A forbidden quantum codex containing every timeline where Mars thrives.',
    icon: 'monolith',
    luckBonus: 25,
  },
  {
    id: 'relic_bp_chrono_erasure',
    name: 'Mythic: Chrono-Erasure Matrix',
    category: 'blueprint',
    rarity: RelicRarity.MYTHIC,
    description: 'Gain Chrono-Erasure Matrix now & unlock it for this Ascension! Permanently removes a card from the game!',
    flavor: '8 M€ · +2 TR, Draw 3, PERMANENTLY REMOVE 1 card from deck · 2 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.CHRONO_ERASURE_MATRIX,
  },
  {
    id: 'relic_bp_world_engine',
    name: 'Mythic: Genesis World-Engine',
    category: 'blueprint',
    rarity: RelicRarity.MYTHIC,
    description: 'Gain Genesis World-Engine now & unlock it in your deck for this entire Ascension!',
    flavor: '20 M€ · +2 Temp, +2 O₂, 2 Oceans, +2 M€/Plant/Heat prod · 3 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.GENESIS_WORLD_ENGINE,
  },
  {
    id: 'relic_bp_omega_core',
    name: 'Mythic: Omega Recursion Core',
    category: 'blueprint',
    rarity: RelicRarity.MYTHIC,
    description: 'Gain Omega Recursion Core now & unlock it in your deck for this entire Ascension!',
    flavor: '16 M€ · +3 M€/+1 Ti prod, Draw 2 · Free Action: Draw 1, +5 M€, +1 TR · 2 VP',
    icon: 'blueprint',
    unlockedCardName: CardName.OMEGA_RECURSION_CORE,
  },
  // ── TRIGGERED SYNERGY RELICS (Ongoing Build-Around Engines) ──
  {
    id: 'relic_syn_orbital_reclaimer',
    name: 'Orbital Reclaimer',
    category: 'synergy',
    rarity: RelicRarity.UNCOMMON,
    description: 'PASSIVE: Whenever you play a Space tag, gain +1 Titanium.',
    flavor: 'Every launch stage is recovered, smelted, and forged back into deep-space hulls.',
    icon: 'asteroid',
    isTriggered: true,
  },
  {
    id: 'relic_syn_mycelial_symbiont',
    name: 'Mycelial Symbiont',
    category: 'synergy',
    rarity: RelicRarity.UNCOMMON,
    description: 'PASSIVE: Whenever you play a Plant or Microbe tag, gain +2 Plants.',
    flavor: 'Underground fungal networks link every dome into one self-multiplying biosphere.',
    icon: 'bio',
    isTriggered: true,
  },
  {
    id: 'relic_syn_quantum_compiler',
    name: 'Quantum Compiler',
    category: 'synergy',
    rarity: RelicRarity.RARE,
    description: 'PASSIVE: Whenever you play a Science tag, gain +4 M€.',
    flavor: 'Patent royalties stream back to Mars before the ink dries on each discovery.',
    icon: 'science',
    isTriggered: true,
  },
  {
    id: 'relic_syn_kinetic_capacitor',
    name: 'Kinetic Capacitor',
    category: 'synergy',
    rarity: RelicRarity.RARE,
    description: 'PASSIVE: Whenever you play an Event card, gain +3 M€ & +2 Heat.',
    flavor: 'Captures the thermal and financial shockwaves of every one-shot operation.',
    icon: 'energy',
    isTriggered: true,
  },
  {
    id: 'relic_syn_geothermal_dynamo',
    name: 'Geothermal Dynamo',
    category: 'synergy',
    rarity: RelicRarity.RARE,
    description: 'PASSIVE: Whenever you place any tile on Mars, gain +4 M€.',
    flavor: 'Every foundation drilled into Martian bedrock taps pressurized thermal pockets.',
    icon: 'drill',
    isTriggered: true,
  },
  {
    id: 'relic_syn_prismatic_conduit',
    name: 'Prismatic Conduit',
    category: 'synergy',
    rarity: RelicRarity.EPIC,
    description: 'PASSIVE: Whenever you play a card with 2+ tags, draw 1 card.',
    flavor: 'Cross-disciplinary breakthroughs cascade directly into the next prototype.',
    icon: 'science',
    isTriggered: true,
  },
  {
    id: 'relic_syn_chronos_overdrive',
    name: 'Chronos Overdrive',
    category: 'synergy',
    rarity: RelicRarity.LEGENDARY,
    description: 'PASSIVE: At the start of every Generation, gain +1 TR & +5 M€.',
    flavor: 'Relativistic time-dilation chambers compress decades of terraforming into seasons.',
    icon: 'monolith',
    isTriggered: true,
  },
  {
    id: 'relic_syn_singularity_prism',
    name: 'Singularity Prism',
    category: 'synergy',
    rarity: RelicRarity.MYTHIC,
    description: 'PASSIVE: Every project card gives +3 M€ & +1 Heat; every 4th card per gen grants +1 TR!',
    flavor: 'Bends causality so every single card you play accelerates the entire planet.',
    icon: 'monolith',
    isTriggered: true,
  },
  // ── HIGH-STAKES PACT RELICS (Power at a Real Cost) ──
  {
    id: 'relic_pact_obsidian_core',
    name: 'Obsidian Core Pact',
    category: 'pact',
    rarity: RelicRarity.RARE,
    description: '+4 M€ prod, +2 Titanium prod & +1 TR — PACT: Lose 10 M€ now.',
    flavor: 'Drain your treasury today to own the Martian supply chain tomorrow.',
    icon: 'drill',
    isPact: true,
  },
  {
    id: 'relic_pact_blood_reactor',
    name: 'Blood-Heat Pact',
    category: 'pact',
    rarity: RelicRarity.EPIC,
    description: '+5 Heat prod & +3 Plant prod — PACT: Lose 2 TR immediately.',
    flavor: 'Unregulated terraforming reactors anger the World Government, but Mars will bloom.',
    icon: 'energy',
    isPact: true,
  },
  {
    id: 'relic_pact_void_engine',
    name: 'Void Engine Pact',
    category: 'pact',
    rarity: RelicRarity.LEGENDARY,
    description: 'Draw 5 cards & +18 M€ — PACT: All cards cost +1 M€ for this run.',
    flavor: 'Flood your hand with dark-matter blueprints, if you can afford the toll.',
    icon: 'monolith',
    isPact: true,
  },
];

const RELIC_MAP = new Map<RunRelicId, RunRelicDef>(RUN_RELICS.map((r) => [r.id, r]));

export function getRunRelic(id: RunRelicId): RunRelicDef | undefined {
  return RELIC_MAP.get(id);
}

const CUSTOM_CARD_RARITY_MAP = new Map<CardName, RelicRarity>(
  RUN_RELICS
    .filter((r): r is RunRelicDef & {unlockedCardName: CardName} => r.unlockedCardName !== undefined)
    .map((r) => [r.unlockedCardName, r.rarity]),
);

/** Returns the Blueprint Relic rarity for custom roguelike cards added by relics, or undefined for standard cards. */
export function getCustomCardRarity(cardName: CardName): RelicRarity | undefined {
  return CUSTOM_CARD_RARITY_MAP.get(cardName);
}

/**
 * Compute rarity roll weights given total Luck (0 = base, 120+ = max shift).
 * Early runs (0 Luck) are strictly Common/Uncommon/rare-Rare (78% / 20% / 2% / 0% / 0% / 0%):
 *  - Epic unlocks at 15+ Luck and scales convexly up to 18%
 *  - Legendary unlocks at 35+ Luck and scales convexly up to 7%
 *  - Mythic (ultimate tier) unlocks at 75+ Luck and scales convexly up to 2%
 */
export function getRelicRarityWeights(luck: number = 0): Record<RelicRarity, number> {
  const safeLuck = Math.max(0, luck);
  const t = Math.min(1, safeLuck / 120);
  const mythic = safeLuck < 75 ? 0 : Math.round(2.0 * Math.pow(Math.min(1, (safeLuck - 75) / 45), 1.8) * 10) / 10;
  const legendary = safeLuck < 35 ? 0 : Math.round(7.0 * Math.pow(Math.min(1, (safeLuck - 35) / 85), 1.6) * 10) / 10;
  const epic = safeLuck < 15 ? 0 : Math.round(18.0 * Math.pow(Math.min(1, (safeLuck - 15) / 105), 1.35) * 10) / 10;
  const rare = Math.round((2.0 + 29.0 * Math.pow(t, 1.15)) * 10) / 10;
  const uncommon = Math.round((20.0 + 8.0 * t) * 10) / 10;
  const common = Math.max(0, Math.round((100 - uncommon - rare - epic - legendary - mythic) * 10) / 10);
  return {common, uncommon, rare, epic, legendary, mythic};
}

function rollWeightedRarity(
  nextInt: (max: number) => number,
  availableRarities: ReadonlySet<RelicRarity>,
  luck: number,
): RelicRarity {
  const weights = getRelicRarityWeights(luck);
  const present = RELIC_RARITY_ORDER.filter((r) => availableRarities.has(r));
  const weighted = present
    .map((r) => ({rarity: r, weight: Math.round(weights[r] * 10)}))
    .filter((e) => e.weight > 0);
  const entries = weighted.length > 0 ? weighted : present.map((r) => ({rarity: r, weight: 1}));

  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  if (total <= 0) {
    return RelicRarity.COMMON;
  }
  let roll = nextInt(total);
  for (const e of entries) {
    roll -= e.weight;
    if (roll < 0) {
      return e.rarity;
    }
  }
  return entries[entries.length - 1].rarity;
}

/**
 * Pick `count` distinct relics excluding already-chosen ones, rolling rarity
 * weighted by the player's Luck stat and preferring diverse categories.
 */
export function rollSupplyDropRelics(
  nextInt: (max: number) => number,
  alreadyChosen: ReadonlyArray<RunRelicId>,
  count: number = SUPPLY_DROP_CHOICES,
  luck: number = 0,
  alreadyUnlockedCards: ReadonlySet<CardName> = new Set(),
): RunRelicDef[] {
  const excluded = new Set<RunRelicId>(alreadyChosen);
  const pool = RUN_RELICS.filter((r) =>
    !excluded.has(r.id) &&
    (!r.unlockedCardName || !alreadyUnlockedCards.has(r.unlockedCardName)),
  );
  const picked: RunRelicDef[] = [];
  const usedCategories = new Set<RelicCategory>();

  while (picked.length < count && pool.length > 0) {
    const availableRarities = new Set<RelicRarity>(pool.map((r) => r.rarity));
    const rolledRarity = rollWeightedRarity(nextInt, availableRarities, luck);
    const ofRarity = pool.filter((r) => r.rarity === rolledRarity);
    const diverseOfRarity = ofRarity.filter((r) => !usedCategories.has(r.category));
    const candidates = diverseOfRarity.length > 0 ? diverseOfRarity : ofRarity;

    const chosen = candidates[nextInt(candidates.length)];
    picked.push(chosen);
    usedCategories.add(chosen.category);
    const poolIdx = pool.indexOf(chosen);
    if (poolIdx >= 0) {
      pool.splice(poolIdx, 1);
    }
  }

  return picked;
}
