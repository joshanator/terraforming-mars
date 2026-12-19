/**
 * Mid-run Orbital Supply Drop Relics for Terraforming Mars Roguelike.
 *
 * At the start of Generations 3, 6, and 9, the player is offered a 1-of-3
 * choice of run-specific boons via Terraforming Mars's native OrOptions prompt.
 * Relics create mid-run build identity without modifying standard TM rules.
 */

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
  | 'relic_emergency_subsidies';

export type RelicCategory = 'terraforming' | 'economy' | 'bio_energy' | 'science';

export interface RunRelicDef {
  id: RunRelicId;
  name: string;
  category: RelicCategory;
  description: string;
}

/** Generations at which an Orbital Supply Drop is offered during a roguelike run. */
export const SUPPLY_DROP_GENERATIONS: ReadonlyArray<number> = [3, 6, 9];

/** Number of relic choices offered per Orbital Supply Drop. */
export const SUPPLY_DROP_CHOICES = 3;

export const RUN_RELICS: ReadonlyArray<RunRelicDef> = [
  // ── Terraforming ────────────────────────────────────────────────────────
  {
    id: 'relic_terraform_charter',
    name: 'Terraform Charter',
    category: 'terraforming',
    description: '+2 TR & +6 M€ immediately',
  },
  {
    id: 'relic_polar_melt',
    name: 'Polar Melt Protocol',
    category: 'terraforming',
    description: 'Raise Temperature 2 steps (+2 TR + bonuses)',
  },
  {
    id: 'relic_atmo_seeder',
    name: 'Atmosphere Seeder',
    category: 'terraforming',
    description: 'Raise Oxygen 2 steps (+2 TR + bonuses)',
  },
  {
    id: 'relic_cryo_drone',
    name: 'Cryo-Seeding Drone',
    category: 'terraforming',
    description: 'Place 1 free Ocean tile (+1 TR, or +2 TR if Oceans maxed)',
  },

  // ── Economy / Production ────────────────────────────────────────────────
  {
    id: 'relic_orbital_grant',
    name: 'Orbital Grant',
    category: 'economy',
    description: '+20 M€ immediately',
  },
  {
    id: 'relic_megacorp_contract',
    name: 'MegaCorp Contract',
    category: 'economy',
    description: '+3 M€ production',
  },
  {
    id: 'relic_deep_core_drill',
    name: 'Deep Core Drill',
    category: 'economy',
    description: '+2 Steel production & +4 Steel',
  },
  {
    id: 'relic_asteroid_salvage',
    name: 'Asteroid Salvage',
    category: 'economy',
    description: '+1 Titanium production & +3 Titanium',
  },
  {
    id: 'relic_syndicate_loan',
    name: 'Syndicate Leverage',
    category: 'economy',
    description: '+26 M€ immediately, -1 M€ production',
  },

  // ── Bio / Energy / Heat ─────────────────────────────────────────────────
  {
    id: 'relic_thermal_tap',
    name: 'Thermal Vent Tap',
    category: 'bio_energy',
    description: '+2 Heat production & +4 Heat',
  },
  {
    id: 'relic_bio_catalyst',
    name: 'Bio-Dome Catalyst',
    category: 'bio_energy',
    description: '+2 Plant production & +3 Plants',
  },
  {
    id: 'relic_fusion_relay',
    name: 'Orbital Fusion Relay',
    category: 'bio_energy',
    description: '+2 Energy production & +1 TR',
  },
  {
    id: 'relic_greenery_drop',
    name: 'Expedition Nurseries',
    category: 'bio_energy',
    description: '+6 Plants & +1 Plant production',
  },

  // ── Science / Cards ─────────────────────────────────────────────────────
  {
    id: 'relic_zero_g_lab',
    name: 'Zero-G Research Lab',
    category: 'science',
    description: 'Draw 3 project cards for free & +4 M€',
  },
  {
    id: 'relic_nanite_overclock',
    name: 'Nanite Overclock',
    category: 'science',
    description: '+2 M€ production & draw 2 cards for free',
  },
  {
    id: 'relic_emergency_subsidies',
    name: 'Emergency Subsidies',
    category: 'science',
    description: '+10 M€, +1 TR, & draw 1 card for free',
  },
];

const RELIC_MAP = new Map<RunRelicId, RunRelicDef>(RUN_RELICS.map((r) => [r.id, r]));

export function getRunRelic(id: RunRelicId): RunRelicDef | undefined {
  return RELIC_MAP.get(id);
}

/**
 * Pick `count` distinct relics excluding already-chosen ones, preferring diverse categories.
 */
export function rollSupplyDropRelics(
  nextInt: (max: number) => number,
  alreadyChosen: ReadonlyArray<RunRelicId>,
  count: number = SUPPLY_DROP_CHOICES,
): RunRelicDef[] {
  const excluded = new Set<RunRelicId>(alreadyChosen);
  const pool = RUN_RELICS.filter((r) => !excluded.has(r.id));
  const picked: RunRelicDef[] = [];
  const usedCategories = new Set<RelicCategory>();

  while (picked.length < count && pool.length > 0) {
    // Prefer picking from an unused category so the 3 choices feel tactically distinct
    const diverse = pool.filter((r) => !usedCategories.has(r.category));
    const candidates = diverse.length > 0 ? diverse : pool;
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
