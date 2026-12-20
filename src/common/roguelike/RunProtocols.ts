/**
 * Opt-in Risk/Reward "Mission Protocols" (inspired by Hades' Pact of Punishment
 * and Slay the Spire's Ascension modifiers). Players can toggle any combination
 * before launching a run to increase difficulty in exchange for stacked XP
 * multipliers and bonus Luck (unlocking higher rarity drops earlier).
 */

export type RunProtocolId =
  | 'protocol_austerity'
  | 'protocol_solar_storm'
  | 'protocol_compressed_orbit'
  | 'protocol_thin_atmosphere'
  | 'protocol_overclocked_hazards'
  | 'protocol_ironman_draft';

export interface RunProtocolDef {
  id: RunProtocolId;
  name: string;
  icon: string;
  /** Short tactical constraint description */
  constraint: string;
  /** Hint explaining how to find & unlock this protocol */
  unlockHint: string;
  /** Fractional XP multiplier bonus (e.g. 0.25 = +25% XP) */
  xpBonus: number;
  /** Flat Luck bonus for this run */
  luckBonus: number;
  /** Difficulty heat rating (1–3) */
  heat: 1 | 2 | 3;
  startingMCDelta?: number;
  cardCostIncrease?: number;
  generationDelta?: number;
  trDelta?: number;
  eventChanceBonus?: number;
  eventRewardBonus?: number;
  corpChoiceDelta?: number;
  relicChoiceDelta?: number;
}

export const ALL_RUN_PROTOCOLS: ReadonlyArray<RunProtocolDef> = [
  {
    id: 'protocol_austerity',
    name: 'Austerity Mandate',
    icon: '💸',
    constraint: 'Start with -6 M€',
    unlockHint: 'Complete your first run or any Random Event minigame',
    xpBonus: 0.20,
    luckBonus: 5,
    heat: 1,
    startingMCDelta: -6,
  },
  {
    id: 'protocol_thin_atmosphere',
    name: 'Thin Atmosphere',
    icon: '🌫️',
    constraint: 'Start with -2 TR',
    unlockHint: 'Max any global parameter in a run or score 1,400+ in a minigame',
    xpBonus: 0.25,
    luckBonus: 6,
    heat: 1,
    trDelta: -2,
  },
  {
    id: 'protocol_overclocked_hazards',
    name: 'Overclocked Hazards',
    icon: '⚡',
    constraint: '+8% minigame frequency/gen & +25% minigame rewards',
    unlockHint: 'Complete any Random Event minigame',
    xpBonus: 0.20,
    luckBonus: 10,
    heat: 1,
    eventChanceBonus: 0.08,
    eventRewardBonus: 0.25,
  },
  {
    id: 'protocol_solar_storm',
    name: 'Solar Storm Front',
    icon: '☀️',
    constraint: 'All project cards cost +1 M€',
    unlockHint: 'Win a roguelike run or reach Profile Level 4',
    xpBonus: 0.25,
    luckBonus: 8,
    heat: 2,
    cardCostIncrease: 1,
  },
  {
    id: 'protocol_compressed_orbit',
    name: 'Compressed Orbit',
    icon: '⏱️',
    constraint: '-1 Generation run length',
    unlockHint: 'Win a run with any Mission Protocol active or achieve a Full Terraform Victory',
    xpBonus: 0.30,
    luckBonus: 10,
    heat: 2,
    generationDelta: -1,
  },
  {
    id: 'protocol_ironman_draft',
    name: 'Ironman Directive',
    icon: '🛡️',
    constraint: '-1 Corp choice (min 1) & -1 Relic choice (min 2)',
    unlockHint: 'Ascend at least once or win a run at Heat 3+',
    xpBonus: 0.35,
    luckBonus: 12,
    heat: 3,
    corpChoiceDelta: -1,
    relicChoiceDelta: -1,
  },
];

export interface ProtocolUnlockCheckInput {
  alreadyUnlocked: ReadonlyArray<RunProtocolId>;
  totalRuns: number;
  totalWins: number;
  ascensionCount: number;
  profileLevel: number;
  runWon: boolean;
  fullTerraformWin: boolean;
  anyGlobalMaxed: boolean;
  activeProtocolCount: number;
  activeProtocolHeat: number;
}

/** Return any Mission Protocols newly earned from a completed run or profile milestone. */
export function evaluateRunProtocolUnlocks(input: ProtocolUnlockCheckInput): RunProtocolId[] {
  const owned = new Set<RunProtocolId>(input.alreadyUnlocked);
  const newlyUnlocked: RunProtocolId[] = [];
  const grant = (id: RunProtocolId) => {
    if (!owned.has(id)) {
      owned.add(id);
      newlyUnlocked.push(id);
    }
  };

  if (input.totalRuns >= 1) {
    grant('protocol_austerity');
  }
  if (input.anyGlobalMaxed) {
    grant('protocol_thin_atmosphere');
  }
  if (input.totalWins >= 1 || input.runWon || input.profileLevel >= 4) {
    grant('protocol_solar_storm');
  }
  if ((input.runWon && input.activeProtocolCount >= 1) || (input.runWon && input.fullTerraformWin)) {
    grant('protocol_compressed_orbit');
  }
  if (input.ascensionCount >= 1 || (input.runWon && input.activeProtocolHeat >= 3)) {
    grant('protocol_ironman_draft');
  }

  return newlyUnlocked;
}

const PROTOCOL_BY_ID = new Map<RunProtocolId, RunProtocolDef>(
  ALL_RUN_PROTOCOLS.map((p) => [p.id, p]),
);

export function getRunProtocol(id: RunProtocolId): RunProtocolDef | undefined {
  return PROTOCOL_BY_ID.get(id);
}

export function sanitizeProtocolIds(raw: unknown): RunProtocolId[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<RunProtocolId>();
  for (const item of raw) {
    if (typeof item === 'string' && PROTOCOL_BY_ID.has(item as RunProtocolId)) {
      seen.add(item as RunProtocolId);
    }
  }
  return Array.from(seen);
}

export interface ComputedProtocolEffects {
  activeProtocols: RunProtocolId[];
  totalHeat: number;
  xpMultiplier: number;
  luckBonus: number;
  startingMCDelta: number;
  cardCostIncrease: number;
  generationDelta: number;
  trDelta: number;
  eventChanceBonus: number;
  eventRewardBonus: number;
  corpChoiceDelta: number;
  relicChoiceDelta: number;
}

export function computeProtocolEffects(protocolIds: ReadonlyArray<RunProtocolId> | undefined): ComputedProtocolEffects {
  const unique = sanitizeProtocolIds(protocolIds ?? []);
  let totalHeat = 0;
  let xpBonusSum = 0;
  let luckBonus = 0;
  let startingMCDelta = 0;
  let cardCostIncrease = 0;
  let generationDelta = 0;
  let trDelta = 0;
  let eventChanceBonus = 0;
  let eventRewardBonus = 0;
  let corpChoiceDelta = 0;
  let relicChoiceDelta = 0;

  for (const id of unique) {
    const def = PROTOCOL_BY_ID.get(id);
    if (!def) {
      continue;
    }
    totalHeat += def.heat;
    xpBonusSum += def.xpBonus;
    luckBonus += def.luckBonus;
    startingMCDelta += def.startingMCDelta ?? 0;
    cardCostIncrease += def.cardCostIncrease ?? 0;
    generationDelta += def.generationDelta ?? 0;
    trDelta += def.trDelta ?? 0;
    eventChanceBonus += def.eventChanceBonus ?? 0;
    eventRewardBonus += def.eventRewardBonus ?? 0;
    corpChoiceDelta += def.corpChoiceDelta ?? 0;
    relicChoiceDelta += def.relicChoiceDelta ?? 0;
  }

  return {
    activeProtocols: unique,
    totalHeat,
    xpMultiplier: 1 + xpBonusSum,
    luckBonus,
    startingMCDelta,
    cardCostIncrease,
    generationDelta,
    trDelta,
    eventChanceBonus,
    eventRewardBonus,
    corpChoiceDelta,
    relicChoiceDelta,
  };
}
