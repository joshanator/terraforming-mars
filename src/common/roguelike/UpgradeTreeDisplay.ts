import {
  UpgradeBonusType,
  UpgradeCategory,
  UpgradeNode,
  UpgradeNodeId,
  UPGRADE_TREE,
  getUpgradeNode,
} from './UpgradeNode';

/** A single tile in the upgrade tree UI. Leveled upgrades share one tile. */
export interface UpgradeDisplayTile {
  id: string;
  name: string;
  category: UpgradeCategory;
  position: {x: number; y: number};
  levels: ReadonlyArray<UpgradeNode>;
}

/** Logical display order for upgrade categories. */
export const UPGRADE_CATEGORY_ORDER: ReadonlyArray<UpgradeCategory> = [
  UpgradeCategory.STARTING_RESOURCES,
  UpgradeCategory.PRODUCTION,
  UpgradeCategory.TERRAFORMING,
  UpgradeCategory.CORPORATIONS,
  UpgradeCategory.PRELUDES,
  UpgradeCategory.CARD_MANAGEMENT,
  UpgradeCategory.XP,
  UpgradeCategory.EVENTS,
  UpgradeCategory.ASCENSION,
  UpgradeCategory.EXPANSIONS,
];

/** Display order for tiles within a category (falls back to position sort). */
export const UPGRADE_TILE_ORDER: ReadonlyArray<string> = [
  'tr', 'mc', 'plants', 'steel', 'titanium', 'energy', 'heat',
  'prod_mc', 'prod_steel', 'prod_titanium', 'prod_plants', 'prod_energy', 'prod_heat',
  'generation',
  'corp_choices',
  'prelude_slots', 'prelude_choices',
  'card_draw', 'ban_slots', 'card_progress',
  'xp_mult', 'xp_param', 'xp_win', 'xp_streak',
  'supply_drops', 'luck', 'contract_slots', 'contract_choices', 'event_chance', 'event_reward',
  'ascension_unlock',
];

const UPGRADE_CATEGORY_LABELS: Record<UpgradeCategory, string> = {
  [UpgradeCategory.STARTING_RESOURCES]: 'Starting Resources',
  [UpgradeCategory.PRODUCTION]: 'Production',
  [UpgradeCategory.TERRAFORMING]: 'Run Length',
  [UpgradeCategory.CORPORATIONS]: 'Corporations',
  [UpgradeCategory.PRELUDES]: 'Preludes',
  [UpgradeCategory.CARD_MANAGEMENT]: 'Cards & Bans',
  [UpgradeCategory.XP]: 'XP Rewards',
  [UpgradeCategory.EVENTS]: 'Contracts, Relics & Events',
  [UpgradeCategory.EXPANSIONS]: 'Expansions',
  [UpgradeCategory.ASCENSION]: 'Ascension',
};

const UPGRADE_CATEGORY_DESCRIPTIONS: Partial<Record<UpgradeCategory, string>> = {
  [UpgradeCategory.STARTING_RESOURCES]: 'Extra TR, M€, and resources when you begin a run.',
  [UpgradeCategory.PRODUCTION]: 'Permanent production added when you play your corporation.',
  [UpgradeCategory.TERRAFORMING]: 'Extend how many generations each run lasts.',
  [UpgradeCategory.CORPORATIONS]: 'More corporations to choose from at game start.',
  [UpgradeCategory.PRELUDES]: 'Unlock and expand prelude options.',
  [UpgradeCategory.CARD_MANAGEMENT]: 'More starting cards, wildcard ban slots, and faster card leveling.',
  [UpgradeCategory.XP]: 'Earn more profile XP from runs.',
  [UpgradeCategory.EVENTS]: 'Expand Mission Contracts & draft choices, unlock Supply Drops, boost Luck for rarer Relics & Contracts, and increase Random Event odds.',
  [UpgradeCategory.ASCENSION]: 'Unlock the permanent ascension tree.',
};

export interface UpgradeDisplaySection {
  category: UpgradeCategory;
  title: string;
  description?: string;
  tiles: ReadonlyArray<UpgradeDisplayTile>;
}

/** UI state for a single upgrade tile. */
export interface UpgradeTileNodeState {
  level: number;
  maxLevel: number;
  currentBonus?: string;
  nextDescription?: string;
  nextCost?: number;
  nextNodeId?: UpgradeNodeId;
  canUnlock: boolean;
  isMaxed: boolean;
  lockReason?: string;
}

/** Strip trailing Roman-numeral level suffixes such as " I", " IV", " VI". */
export function stripUpgradeLevelSuffix(name: string): string {
  return name.replace(/\s+(X|IX|VIII|VII|VI|V|IV|III|II|I)$/u, '');
}

/** Build UI tiles from raw upgrade nodes, merging leveled chains. */
export function getUpgradeDisplayTiles(): ReadonlyArray<UpgradeDisplayTile> {
  const chains = new Map<string, UpgradeNode[]>();
  const standalone: UpgradeNode[] = [];

  for (const node of UPGRADE_TREE) {
    if (node.chainId !== undefined) {
      const levels = chains.get(node.chainId) ?? [];
      levels.push(node);
      chains.set(node.chainId, levels);
    } else {
      standalone.push(node);
    }
  }

  const tiles: UpgradeDisplayTile[] = [];

  for (const [chainId, nodes] of chains) {
    const levels = [...nodes].sort((a, b) => (a.chainLevel ?? 0) - (b.chainLevel ?? 0));
    const first = levels[0];
    tiles.push({
      id: chainId,
      name: first.displayName ?? stripUpgradeLevelSuffix(first.name),
      category: first.category,
      position: first.position,
      levels,
    });
  }

  for (const node of standalone) {
    tiles.push({
      id: node.id,
      name: node.displayName ?? node.name,
      category: node.category,
      position: node.position,
      levels: [node],
    });
  }

  return tiles.sort(compareUpgradeTiles);
}

function compareUpgradeTiles(a: UpgradeDisplayTile, b: UpgradeDisplayTile): number {
  const orderA = UPGRADE_TILE_ORDER.indexOf(a.id);
  const orderB = UPGRADE_TILE_ORDER.indexOf(b.id);
  if (orderA !== -1 || orderB !== -1) {
    const rankA = orderA === -1 ? Number.MAX_SAFE_INTEGER : orderA;
    const rankB = orderB === -1 ? Number.MAX_SAFE_INTEGER : orderB;
    if (rankA !== rankB) {
      return rankA - rankB;
    }
  }
  return a.position.x - b.position.x || a.position.y - b.position.y;
}

/** Group upgrade tiles into labeled sections for the UI. */
export function getUpgradeDisplaySections(
  tiles: ReadonlyArray<UpgradeDisplayTile> = getUpgradeDisplayTiles(),
): ReadonlyArray<UpgradeDisplaySection> {
  const byCategory = new Map<UpgradeCategory, UpgradeDisplayTile[]>();
  for (const tile of tiles) {
    const group = byCategory.get(tile.category) ?? [];
    group.push(tile);
    byCategory.set(tile.category, group);
  }

  const sections: UpgradeDisplaySection[] = [];
  for (const category of UPGRADE_CATEGORY_ORDER) {
    const categoryTiles = byCategory.get(category);
    if (!categoryTiles || categoryTiles.length === 0) {
      continue;
    }
    categoryTiles.sort(compareUpgradeTiles);
    sections.push({
      category,
      title: UPGRADE_CATEGORY_LABELS[category],
      description: UPGRADE_CATEGORY_DESCRIPTIONS[category],
      tiles: categoryTiles,
    });
  }
  return sections;
}

/** Compute display state for an upgrade tile. */
export function getUpgradeTileNodeState(
  tile: UpgradeDisplayTile,
  unlockedNodes: Set<UpgradeNodeId>,
  availablePoints: number,
  profileLevel: number = Number.MAX_SAFE_INTEGER,
): UpgradeTileNodeState {
  const level = getTileUnlockedLevel(tile, unlockedNodes);
  const next = getTileNextLevel(tile, unlockedNodes);
  return {
    level,
    maxLevel: tile.levels.length,
    currentBonus: getTileCurrentBonusText(tile, unlockedNodes),
    nextDescription: next?.description ?? (level === 0 ? tile.levels[0].description : undefined),
    nextCost: next?.cost,
    nextNodeId: next?.id,
    canUnlock: canUnlockTileNextLevel(tile, unlockedNodes, availablePoints, profileLevel),
    isMaxed: isTileMaxed(tile, unlockedNodes),
    lockReason: getTileLockReason(tile, unlockedNodes, availablePoints, profileLevel),
  };
}

/** How many levels of this tile are currently unlocked. */
export function getTileUnlockedLevel(tile: UpgradeDisplayTile, unlockedNodes: Set<UpgradeNodeId>): number {
  return tile.levels.filter((node) => unlockedNodes.has(node.id)).length;
}

/** The next tier node to unlock, if any. */
export function getTileNextLevel(
  tile: UpgradeDisplayTile,
  unlockedNodes: Set<UpgradeNodeId>,
): UpgradeNode | undefined {
  return tile.levels.find((node) => !unlockedNodes.has(node.id));
}

/** Sum bonus values from unlocked tiers in this tile. */
export function getTileCurrentBonusValue(tile: UpgradeDisplayTile, unlockedNodes: Set<UpgradeNodeId>): number {
  return tile.levels
    .filter((node) => unlockedNodes.has(node.id))
    .reduce((sum, node) => sum + node.bonusValue, 0);
}

/** Human-readable summary of the tile's current total bonus. */
export function formatUpgradeBonusTotal(bonusType: UpgradeBonusType, total: number): string {
  switch (bonusType) {
  case UpgradeBonusType.STARTING_TR:
    return `+${total} Starting TR`;
  case UpgradeBonusType.STARTING_MC:
    return `+${total} Starting M€`;
  case UpgradeBonusType.STARTING_STEEL:
    return `+${total} Starting Steel`;
  case UpgradeBonusType.STARTING_TITANIUM:
    return `+${total} Starting Titanium`;
  case UpgradeBonusType.STARTING_PLANTS:
    return `+${total} Starting Plants`;
  case UpgradeBonusType.STARTING_ENERGY:
    return `+${total} Starting Energy`;
  case UpgradeBonusType.STARTING_HEAT:
    return `+${total} Starting Heat`;
  case UpgradeBonusType.PRODUCTION_MC:
    return `+${total} M€ production`;
  case UpgradeBonusType.PRODUCTION_STEEL:
    return `+${total} steel production`;
  case UpgradeBonusType.PRODUCTION_TITANIUM:
    return `+${total} titanium production`;
  case UpgradeBonusType.PRODUCTION_PLANTS:
    return `+${total} plants production`;
  case UpgradeBonusType.PRODUCTION_ENERGY:
    return `+${total} energy production`;
  case UpgradeBonusType.PRODUCTION_HEAT:
    return `+${total} heat production`;
  case UpgradeBonusType.CORPORATION_CHOICES:
    return `+${total} starting corporation option${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.PRELUDE_SLOTS:
    return `${total} Prelude card${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.PRELUDE_CHOICES:
    return `+${total} Prelude option${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.CARD_DRAW:
    return `+${total} starting project card${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.CARD_BAN_SLOTS:
    return `${total} wildcard ban slot${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.CARD_PROGRESS_MULTIPLIER: {
    const pct = Math.round(total * 100);
    return `+${pct}% card progress`;
  }
  case UpgradeBonusType.GENERATION:
    return `+${total} generation${total === 1 ? '' : 's'}`;
  case UpgradeBonusType.XP_MULTIPLIER: {
    const pct = Math.round(total * 100);
    return `+${pct}% XP`;
  }
  case UpgradeBonusType.XP_PARAMETER_BONUS:
    return `+${total} XP per completed parameter`;
  case UpgradeBonusType.XP_WIN_BONUS: {
    const rounded = Math.round(total * 100) / 100;
    return `+${rounded} win XP multiplier`;
  }
  case UpgradeBonusType.XP_STREAK_BONUS: {
    const pct = Math.round(total * 100);
    return `+${pct}% streak bonus per win`;
  }
  case UpgradeBonusType.EVENT_CHANCE: {
    const pct = Math.round(total * 100);
    return `+${pct}% random event chance`;
  }
  case UpgradeBonusType.EVENT_REWARD: {
    const pct = Math.round(total * 100);
    return `+${pct}% event rewards`;
  }
  case UpgradeBonusType.SUPPLY_DROPS:
    return `+${total} Supply Drop${total === 1 ? '' : 's'} per run`;
  case UpgradeBonusType.LUCK:
    return `+${total} Luck`;
  case UpgradeBonusType.UNLOCK_BLACK_MARKET:
    return total > 0 ? 'Orbital Black Market unlocked' : '';
  case UpgradeBonusType.UNLOCK_ASCENSION:
    return total > 0 ? 'Ascension tree unlocked' : '';
  case UpgradeBonusType.UNLOCK_EXPANSION:
    return total > 0 ? 'Expansion unlocked' : '';
  default:
    return '';
  }
}

/** Current bonus text for a tile, or undefined at level 0. */
export function getTileCurrentBonusText(tile: UpgradeDisplayTile, unlockedNodes: Set<UpgradeNodeId>): string | undefined {
  const level = getTileUnlockedLevel(tile, unlockedNodes);
  if (level === 0) {
    return undefined;
  }
  const bonusType = tile.levels[0].bonusType;
  if (
    bonusType === UpgradeBonusType.UNLOCK_ASCENSION ||
    bonusType === UpgradeBonusType.UNLOCK_EXPANSION ||
    bonusType === UpgradeBonusType.UNLOCK_BLACK_MARKET
  ) {
    return tile.levels[0].description;
  }
  const total = getTileCurrentBonusValue(tile, unlockedNodes);
  return formatUpgradeBonusTotal(bonusType, total);
}

/** Whether the next tier of this tile can be purchased now. */
export function canUnlockTileNextLevel(
  tile: UpgradeDisplayTile,
  unlockedNodes: Set<UpgradeNodeId>,
  availablePoints: number,
  profileLevel: number = Number.MAX_SAFE_INTEGER,
): boolean {
  if (isTileMaxed(tile, unlockedNodes)) {
    return false;
  }
  return getTileLockReason(tile, unlockedNodes, availablePoints, profileLevel) === undefined;
}

/** Display name for a prerequisite node in lock messages. */
export function getUpgradeNodeDisplayName(nodeId: UpgradeNodeId): string {
  const node = getUpgradeNode(nodeId);
  if (!node) {
    return nodeId;
  }
  return node.displayName ?? stripUpgradeLevelSuffix(node.name);
}

/** Why the next tier cannot be purchased yet, or undefined if it can be. */
export function getTileLockReason(
  tile: UpgradeDisplayTile,
  unlockedNodes: Set<UpgradeNodeId>,
  availablePoints: number,
  profileLevel: number = Number.MAX_SAFE_INTEGER,
): string | undefined {
  const next = getTileNextLevel(tile, unlockedNodes);
  if (!next) {
    return undefined;
  }

  if (next.requiredProfileLevel !== undefined && profileLevel < next.requiredProfileLevel) {
    return `Requires profile level ${next.requiredProfileLevel}`;
  }

  const missingPrereqs = next.prerequisites.filter((prereq) => !unlockedNodes.has(prereq));
  if (missingPrereqs.length > 0) {
    const names = missingPrereqs.map(getUpgradeNodeDisplayName);
    return `Requires ${names.join(', ')}`;
  }

  if (next.cost > availablePoints) {
    return `Need ${next.cost} upgrade pt${next.cost === 1 ? '' : 's'} (have ${availablePoints})`;
  }

  return undefined;
}

/** Whether every tier in this tile is unlocked. */
export function isTileMaxed(tile: UpgradeDisplayTile, unlockedNodes: Set<UpgradeNodeId>): boolean {
  return getTileUnlockedLevel(tile, unlockedNodes) >= tile.levels.length;
}
