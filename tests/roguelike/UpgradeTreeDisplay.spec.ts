import {expect} from 'chai';
import {
  getUpgradeDisplayTiles,
  getTileUnlockedLevel,
  getTileNextLevel,
  getTileCurrentBonusText,
  canUnlockTileNextLevel,
  getTileLockReason,
  getUpgradeDisplaySections,
  isTileMaxed,
  stripUpgradeLevelSuffix,
} from '../../src/common/roguelike/UpgradeTreeDisplay';
import {UpgradeCategory} from '../../src/common/roguelike/UpgradeNode';
import {calculateUpgradeBonuses} from '../../src/common/roguelike/UpgradeTreeState';

describe('UpgradeTreeDisplay', () => {
  it('merges leveled upgrades into one tile', () => {
    const tiles = getUpgradeDisplayTiles();
    const tr = tiles.find((tile) => tile.id === 'tr');
    expect(tr).is.not.undefined;
    expect(tr!.name).eq('Terraforming Initiative');
    expect(tr!.levels).to.have.length(5);
  });

  it('merges steel and titanium into leveled chains', () => {
    const tiles = getUpgradeDisplayTiles();
    const steel = tiles.find((tile) => tile.id === 'steel');
    const titanium = tiles.find((tile) => tile.id === 'titanium');
    expect(steel).is.not.undefined;
    expect(steel!.name).eq('Steel Stockpile');
    expect(steel!.levels).to.have.length(5);
    expect(titanium).is.not.undefined;
    expect(titanium!.name).eq('Titanium Reserve');
    expect(titanium!.levels).to.have.length(5);
  });

  it('includes the plants upgrade chain', () => {
    const plants = getUpgradeDisplayTiles().find((tile) => tile.id === 'plants');
    expect(plants).is.not.undefined;
    expect(plants!.levels).to.have.length(4);
    expect(plants!.levels[0].prerequisites).to.deep.equal([]);
  });

  it('includes the card familiarity progress chain', () => {
    const cardProgress = getUpgradeDisplayTiles().find((tile) => tile.id === 'card_progress');
    expect(cardProgress).is.not.undefined;
    expect(cardProgress!.name).eq('Card Familiarity');
    expect(cardProgress!.levels.length).gte(4);
    expect(getTileCurrentBonusText(cardProgress!, new Set(['card_progress_1', 'card_progress_2']))).eq('+50% card progress');
  });

  it('multiplies Card Familiarity tiers together', () => {
    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['card_progress_1', 'card_progress_2', 'card_progress_3'],
      bannedCards: [],
    });
    expect(bonuses.cardProgressMultiplierBonus).closeTo(0.75, 0.0001);
    expect(bonuses.cardProgressMultiplier).closeTo(1.25 * 1.25 * 1.25, 0.0001);
  });

  it('keeps standalone upgrades as single-level tiles', () => {
    const tiles = getUpgradeDisplayTiles();
    const ascension = tiles.find((tile) => tile.id === 'ascension_unlock');
    expect(ascension).is.not.undefined;
    expect(ascension!.levels).to.have.length(1);
    expect(ascension!.levels[0].cost).eq(0);
    expect(ascension!.levels[0].requiredProfileLevel).eq(6);
  });

  it('shows ascension protocol as locked before profile level 6', () => {
    const tiles = getUpgradeDisplayTiles();
    const ascension = tiles.find((tile) => tile.id === 'ascension_unlock')!;

    const sectionsBelow = getUpgradeDisplaySections(tiles);
    expect(sectionsBelow.some((section) => section.category === UpgradeCategory.ASCENSION)).eq(true);
    expect(canUnlockTileNextLevel(ascension, new Set(), 0, 5)).eq(false);
    expect(getTileLockReason(ascension, new Set(), 0, 5)).eq('Requires profile level 6');

    const sectionsAt = getUpgradeDisplaySections(tiles);
    expect(sectionsAt.some((section) => section.category === UpgradeCategory.ASCENSION)).eq(true);
    expect(canUnlockTileNextLevel(ascension, new Set(), 0, 6)).eq(true);
  });

  it('allows free ascension protocol unlock at profile level 6', () => {
    const ascension = getUpgradeDisplayTiles().find((tile) => tile.id === 'ascension_unlock')!;
    expect(getTileLockReason(ascension, new Set(), 0, 6)).eq(undefined);
  });

  it('tracks level, current bonus, and next tier', () => {
    const tr = getUpgradeDisplayTiles().find((tile) => tile.id === 'tr')!;
    const unlocked = new Set(['tr_1']);

    expect(getTileUnlockedLevel(tr, unlocked)).eq(1);
    expect(getTileCurrentBonusText(tr, unlocked)).eq('+1 Starting TR');
    expect(getTileNextLevel(tr, unlocked)?.id).eq('tr_2');
    expect(canUnlockTileNextLevel(tr, unlocked, 2)).eq(true);
    expect(isTileMaxed(tr, unlocked)).eq(false);
    expect(isTileMaxed(tr, new Set(['tr_1', 'tr_2', 'tr_3', 'tr_4', 'tr_5']))).eq(true);
  });

  it('explains why a tile is locked', () => {
    const prodMc = getUpgradeDisplayTiles().find((tile) => tile.id === 'prod_mc')!;
    const unlocked = new Set<string>();

    expect(getTileLockReason(prodMc, unlocked, 10)).eq('Requires Seed Funding');
    expect(getTileLockReason(prodMc, new Set(['mc_1']), 0)).eq('Need 2 upgrade pts (have 0)');
    expect(getTileLockReason(prodMc, new Set(['mc_1']), 2)).eq(undefined);
  });

  it('includes energy, heat, and production upgrade chains', () => {
    const tiles = getUpgradeDisplayTiles();
    expect(tiles.find((tile) => tile.id === 'energy')?.levels).to.have.length(4);
    expect(tiles.find((tile) => tile.id === 'heat')?.levels).to.have.length(4);
    expect(tiles.find((tile) => tile.id === 'prod_mc')?.levels).to.have.length(3);
    expect(tiles.find((tile) => tile.id === 'prod_heat')?.levels).to.have.length(3);

    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['energy_1', 'heat_1', 'heat_2', 'prod_steel_1', 'prod_steel_2'],
      bannedCards: [],
    });
    expect(bonuses.startingEnergyBonus).eq(1);
    expect(bonuses.startingHeatBonus).eq(2);
    expect(bonuses.productionSteelBonus).eq(2);
  });

  it('groups tiles into logical sections', () => {
    const sections = getUpgradeDisplaySections();
    expect(sections.map((section) => section.category)).to.deep.equal([
      UpgradeCategory.STARTING_RESOURCES,
      UpgradeCategory.PRODUCTION,
      UpgradeCategory.TERRAFORMING,
      UpgradeCategory.CORPORATIONS,
      UpgradeCategory.PRELUDES,
      UpgradeCategory.CARD_MANAGEMENT,
      UpgradeCategory.XP,
      UpgradeCategory.EVENTS,
      UpgradeCategory.ASCENSION,
    ]);
    expect(sections[0].title).eq('Starting Resources');
    expect(sections[0].tiles[0].id).eq('tr');
    expect(sections[1].tiles[0].id).eq('prod_mc');
  });

  it('strips roman numeral suffixes through VI', () => {
    expect(stripUpgradeLevelSuffix('Seed Funding IV')).eq('Seed Funding');
    expect(stripUpgradeLevelSuffix('Research Grant II')).eq('Research Grant');
    expect(stripUpgradeLevelSuffix('Prelude Selection VI')).eq('Prelude Selection');
    expect(stripUpgradeLevelSuffix('Terraforming Initiative V')).eq('Terraforming Initiative');
  });

  it('sums incremental prelude choice bonuses', () => {
    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['prelude_choices', 'prelude_choices_2'],
      bannedCards: [],
    });
    expect(bonuses.preludeChoices).eq(2);
  });

  it('includes XP reward upgrade chains', () => {
    const tiles = getUpgradeDisplayTiles();
    expect(tiles.find((tile) => tile.id === 'xp_mult')?.levels).to.have.length(5);
    expect(tiles.find((tile) => tile.id === 'xp_param')?.levels).to.have.length(3);
    expect(tiles.find((tile) => tile.id === 'xp_win')?.levels).to.have.length(2);
    expect(tiles.find((tile) => tile.id === 'xp_streak')?.levels).to.have.length(2);

    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['xp_mult_1', 'xp_mult_2', 'xp_param_1', 'xp_win_1', 'xp_streak_1'],
      bannedCards: [],
    });
    expect(bonuses.xpMultiplierBonus).eq(0.2);
    expect(bonuses.xpMultiplier).closeTo(1.1 * 1.1, 0.0001);
    expect(bonuses.xpParameterBonus).eq(25);
    expect(bonuses.xpWinBonus).eq(0.25);
    expect(bonuses.xpStreakBonus).eq(0.05);
  });

  it('multiplies Mission Debrief tiers together', () => {
    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['xp_mult_1', 'xp_mult_2', 'xp_mult_3'],
      bannedCards: [],
    });
    expect(bonuses.xpMultiplierBonus).closeTo(0.3, 0.0001);
    expect(bonuses.xpMultiplier).closeTo(1.1 * 1.1 * 1.1, 0.0001);
  });
});
