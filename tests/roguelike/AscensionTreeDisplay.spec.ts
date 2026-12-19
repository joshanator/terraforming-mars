import {expect} from 'chai';
import {
  getAscensionDisplayTiles,
  getAscensionTileUnlockedLevel,
  getAscensionTileNextLevel,
  getAscensionTileCurrentBonusText,
  canUnlockAscensionTileNextLevel,
  isAscensionTileMaxed,
  formatAscensionEffectsSummary,
  getAscensionTileEdges,
  getAscensionTreeLayout,
  getAscensionTileEdgeLine,
  isAscensionTileEdgeActive,
  isAscensionBackwardEdge,
  getAscensionTileNodeState,
} from '../../src/common/roguelike/AscensionTreeDisplay';

describe('AscensionTreeDisplay', () => {
  it('merges leveled ascension nodes into one tile', () => {
    const tiles = getAscensionDisplayTiles();
    const thinAtmosphere = tiles.find((tile) => tile.id === 'asc_tr');
    expect(thinAtmosphere).is.not.undefined;
    expect(thinAtmosphere!.name).eq('Thin Atmosphere');
    expect(thinAtmosphere!.levels).to.have.length(2);
  });

  it('merges budget cuts into a leveled tile', () => {
    const tiles = getAscensionDisplayTiles();
    const budgetCuts = tiles.find((tile) => tile.id === 'asc_mc');
    expect(budgetCuts).is.not.undefined;
    expect(budgetCuts!.name).eq('Budget Cuts');
    expect(budgetCuts!.levels).to.have.length(2);
  });

  it('merges mentorship into a five-level chain', () => {
    const tiles = getAscensionDisplayTiles();
    const mentorship = tiles.find((tile) => tile.id === 'asc_mentor');
    expect(mentorship).is.not.undefined;
    expect(mentorship!.levels).to.have.length(5);
    expect(mentorship!.levels[4].effects.cardProgressMultiplierBonus).eq(0.40);
  });

  it('merges cycle funding into a four-level chain', () => {
    const tiles = getAscensionDisplayTiles();
    const cycleFunding = tiles.find((tile) => tile.id === 'asc_cycle_funding');
    expect(cycleFunding).is.not.undefined;
    expect(cycleFunding!.name).eq('Cycle Funding');
    expect(cycleFunding!.levels).to.have.length(4);
    expect(getAscensionTileCurrentBonusText(cycleFunding!, new Set([
      'asc_cycle_1',
      'asc_cycle_2',
      'asc_cycle_3',
      'asc_cycle_4',
    ]))).eq('+4 starting upgrade points');
  });

  it('keeps standalone ascension nodes as single-level tiles', () => {
    const tiles = getAscensionDisplayTiles();
    const freebie = tiles.find((tile) => tile.id === 'asc_freebie');
    expect(freebie).is.not.undefined;
    expect(freebie!.levels).to.have.length(1);
  });

  it('tracks level, current bonus, and next tier', () => {
    const tile = getAscensionDisplayTiles().find((entry) => entry.id === 'asc_tr')!;
    const unlocked = new Set(['asc_tr_1']);

    expect(getAscensionTileUnlockedLevel(tile, unlocked)).eq(1);
    expect(getAscensionTileCurrentBonusText(tile, unlocked)).eq('-1 Starting TR · +0.2 XP multiplier');
    expect(getAscensionTileNextLevel(tile, unlocked)?.id).eq('asc_tr_2');
    expect(canUnlockAscensionTileNextLevel(tile, unlocked, [], 2)).eq(false);
    expect(isAscensionTileMaxed(tile, unlocked)).eq(false);
  });

  it('formats combined ascension effects', () => {
    const summary = formatAscensionEffectsSummary({
      trBonus: -2,
      mcBonus: 0,
      cardDrawBonus: 0,
      generationBonus: 0,
      cardCostIncrease: 0,
      xpMultiplierBonus: 0.6,
      xpMultiplier: 1.6,
      preludeChoicesBonus: 0,
      cardProgressMultiplierBonus: 0,
      upgradePointsBonus: 0,
      preludeSlotsBonus: 0,
      corporationChoicesBonus: 0,
      cardStartingLevel: 0,
      moonExpansionUnlocked: false,
      venusExpansionUnlocked: false,
      coloniesExpansionUnlocked: false,
    });
    expect(summary).eq('-2 Starting TR · x1.6 XP multiplier');
  });

  it('builds cross-tile prerequisite edges for branch forks and capstones', () => {
    const edges = getAscensionTileEdges();
    expect(edges.some((edge) => edge.fromTileId === 'asc_gen' && edge.toTileId === 'asc_cost')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_gen' && edge.toTileId === 'asc_draw')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_gen' && edge.toTileId === 'asc_buff_gen')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_progress' && edge.toTileId === 'asc_archivist')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_archivist' && edge.toTileId === 'asc_blueprint')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_cycle_funding' && edge.toTileId === 'asc_blueprint')).eq(true);
    expect(edges.some((edge) => edge.fromTileId === 'asc_tr' && edge.toTileId === 'asc_field_research')).eq(false);
    expect(edges.some((edge) => edge.fromTileId === 'asc_mc' && edge.toTileId === 'asc_stipend')).eq(false);
  });

  it('lays out tiles on a grid from tree coordinates', () => {
    const tiles = getAscensionDisplayTiles();
    const layout = getAscensionTreeLayout(tiles);
    const thinAtmosphere = layout.positions.get('asc_tr');
    const inflation = layout.positions.get('asc_cost');
    expect(thinAtmosphere).is.not.undefined;
    expect(inflation).is.not.undefined;
    expect(inflation!.top).gt(thinAtmosphere!.top);
    expect(layout.width).gt(0);
    expect(layout.height).gt(0);
  });

  it('draws edge lines between tile centers', () => {
    const tiles = getAscensionDisplayTiles();
    const layout = getAscensionTreeLayout(tiles);
    const edge = getAscensionTileEdges(tiles).find((entry) =>
      entry.fromTileId === 'asc_gen' && entry.toTileId === 'asc_cost')!;
    const line = getAscensionTileEdgeLine(edge, layout);
    expect(line).is.not.undefined;
    expect(line!.y2).gt(line!.y1);
  });

  it('marks edges active when prerequisites are unlocked', () => {
    const edge = getAscensionTileEdges().find((entry) =>
      entry.fromTileId === 'asc_gen' && entry.toTileId === 'asc_cost')!;
    expect(isAscensionTileEdgeActive(edge, new Set())).eq(false);
    expect(isAscensionTileEdgeActive(edge, new Set(['asc_gen_1']))).eq(true);
  });

  it('treats capstone edges as forward connections', () => {
    const edge = getAscensionTileEdges().find((entry) =>
      entry.fromTileId === 'asc_cycle_funding' && entry.toTileId === 'asc_blueprint')!;
    expect(isAscensionBackwardEdge(edge)).eq(false);
  });

  it('computes tile node state for the flow UI', () => {
    const tile = getAscensionDisplayTiles().find((entry) => entry.id === 'asc_tr')!;
    const state = getAscensionTileNodeState(tile, new Set(['asc_tr_1']), ['asc_tr_1'], 2);
    expect(state.level).eq(1);
    expect(state.nextNodeId).eq('asc_tr_2');
    expect(state.canUnlock).eq(false);
  });

  it('shows maxed instead of upgrade on single-level tiles like Freebie', () => {
    const tile = getAscensionDisplayTiles().find((entry) => entry.id === 'asc_freebie')!;
    expect(tile!.levels).to.have.length(1);

    const unlocked = new Set(['asc_freebie']);
    const state = getAscensionTileNodeState(tile, unlocked, ['asc_freebie'], 10);
    expect(state.isMaxed).eq(true);
    expect(state.canUnlock).eq(false);
    expect(state.nextNodeId).eq(undefined);
  });

  it('formats card progress bonuses', () => {
    const summary = formatAscensionEffectsSummary({
      trBonus: 0,
      mcBonus: 0,
      cardDrawBonus: 0,
      generationBonus: 0,
      cardCostIncrease: 0,
      xpMultiplierBonus: 0,
      xpMultiplier: 1,
      preludeChoicesBonus: 0,
      cardProgressMultiplierBonus: 0.5,
      upgradePointsBonus: 0,
      preludeSlotsBonus: 0,
      corporationChoicesBonus: 0,
      cardStartingLevel: 0,
      moonExpansionUnlocked: false,
      venusExpansionUnlocked: false,
      coloniesExpansionUnlocked: false,
    });
    expect(summary).eq('+50% card progress');
  });

  it('formats starting bonuses and ascension card grants', () => {
    const summary = formatAscensionEffectsSummary({
      trBonus: 0,
      mcBonus: 0,
      cardDrawBonus: 0,
      generationBonus: 0,
      cardCostIncrease: 0,
      xpMultiplierBonus: 0,
      xpMultiplier: 1,
      preludeChoicesBonus: 0,
      cardProgressMultiplierBonus: 0,
      upgradePointsBonus: 2,
      preludeSlotsBonus: 1,
      corporationChoicesBonus: 1,
      cardStartingLevel: 2,
      moonExpansionUnlocked: true,
      venusExpansionUnlocked: false,
      coloniesExpansionUnlocked: true,
    });
    expect(summary).eq('+2 starting upgrade points · +1 Prelude slot · +1 corporation option · Cards start at level 2 · Moon expansion · terraform the Moon · Colonies expansion');
  });
});
