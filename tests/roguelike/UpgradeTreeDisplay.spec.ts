import {expect} from 'chai';
import {
  getUpgradeDisplayTiles,
  getTileUnlockedLevel,
  getTileNextLevel,
  getTileCurrentBonusText,
  canUnlockTileNextLevel,
  getTileLockReason,
  isTileMaxed,
  stripUpgradeLevelSuffix,
} from '../../src/common/roguelike/UpgradeTreeDisplay';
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

  it('includes the new plants upgrade chain', () => {
    const plants = getUpgradeDisplayTiles().find((tile) => tile.id === 'plants');
    expect(plants).is.not.undefined;
    expect(plants!.levels).to.have.length(4);
    expect(plants!.levels[0].prerequisites).to.deep.equal(['mc_2']);
  });

  it('keeps standalone upgrades as single-level tiles', () => {
    const tiles = getUpgradeDisplayTiles();
    const ascension = tiles.find((tile) => tile.id === 'ascension_unlock');
    expect(ascension).is.not.undefined;
    expect(ascension!.levels).to.have.length(1);
    expect(ascension!.levels[0].cost).eq(12);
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
    const plants = getUpgradeDisplayTiles().find((tile) => tile.id === 'plants')!;
    const unlocked = new Set<string>();

    expect(getTileLockReason(plants, unlocked, 10)).eq('Requires Seed Funding');
    expect(getTileLockReason(plants, new Set(['mc_2']), 0)).eq('Need 1 upgrade pt (have 0)');
    expect(getTileLockReason(plants, new Set(['mc_2']), 1)).eq(undefined);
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
});
