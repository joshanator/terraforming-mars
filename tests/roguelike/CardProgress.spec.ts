import {expect} from 'chai';
import {
  applyCardProgressMultiplier,
  applyCardStartingLevel,
  calculateCardLevel,
  createCardProgress,
  getCardProgressMultiplier,
  grantCardLevels,
  playsForLevel,
  playsToNextLevel,
  recordCardPlays,
} from '../../src/common/roguelike/CardProgress';
import {
  computeAscensionEffects,
  getAscensionCardProgressMultiplier,
} from '../../src/common/roguelike/AscensionTree';
import {calculateUpgradeBonuses} from '../../src/common/roguelike/UpgradeTreeState';
describe('CardProgress leveling', () => {
  it('matches the legacy level thresholds through level 10', () => {
    const legacy = [0, 2, 5, 9, 14, 20, 27, 35, 44, 54, 65];
    for (let level = 0; level < legacy.length; level++) {
      expect(playsForLevel(level)).eq(legacy[level]);
      expect(calculateCardLevel(legacy[level])).eq(level);
    }
  });

  it('continues past level 10 without a cap', () => {
    expect(calculateCardLevel(65)).eq(10);
    expect(calculateCardLevel(77)).eq(11);
    expect(playsToNextLevel(65)).eq(12);
    expect(playsForLevel(20)).eq(230);
  });
});

describe('CardProgress ascension multiplier', () => {
  it('leaves play counts unchanged at 1x', () => {
    expect(applyCardProgressMultiplier(3, 1)).eq(3);
  });

  it('rounds boosted play counts up at higher multipliers', () => {
    expect(applyCardProgressMultiplier(3, 1.25)).eq(4);
    expect(applyCardProgressMultiplier(4, 1.5)).eq(6);
  });

  it('never awards fewer plays than were actually played', () => {
    expect(applyCardProgressMultiplier(1, 1.15)).eq(1);
  });

  it('sums card progress bonuses from ascension nodes', () => {
    const effects = computeAscensionEffects(['asc_progress_1', 'asc_mentor']);
    expect(effects.cardProgressMultiplierBonus).eq(0.45);
    expect(getAscensionCardProgressMultiplier(['asc_progress_1', 'asc_mentor'])).eq(1.45);
  });

  it('combines upgrade-tree and ascension card progress bonuses multiplicatively', () => {
    const upgradeBonuses = calculateUpgradeBonuses({
      unlockedNodes: ['card_progress_1', 'card_progress_2'],
      bannedCards: [],
    });
    expect(upgradeBonuses.cardProgressMultiplierBonus).eq(0.50);
    expect(upgradeBonuses.cardProgressMultiplier).closeTo(1.25 * 1.25, 0.0001);
    expect(getCardProgressMultiplier(
      upgradeBonuses.cardProgressMultiplier,
      getAscensionCardProgressMultiplier(['asc_progress_1']),
    )).closeTo(1.25 * 1.25 * 1.25, 0.0001);
  });

  it('maxing card familiarity yields a strong upgrade-tree multiplier', () => {
    const upgradeBonuses = calculateUpgradeBonuses({
      unlockedNodes: [
        'card_progress_1',
        'card_progress_2',
        'card_progress_3',
        'card_progress_4',
      ],
      bannedCards: [],
    });
    expect(upgradeBonuses.cardProgressMultiplierBonus).eq(1.0);
    expect(upgradeBonuses.cardProgressMultiplier).closeTo(1.25 ** 4, 0.0001);
    expect(getCardProgressMultiplier(upgradeBonuses.cardProgressMultiplier, 1)).closeTo(1.25 ** 4, 0.0001);
  });

  it('maxing mentorship yields an aggressive standalone multiplier', () => {
    const effects = computeAscensionEffects([
      'asc_mentor',
      'asc_mentor_2',
      'asc_mentor_3',
      'asc_mentor_4',
      'asc_mentor_5',
    ]);
    expect(effects.cardProgressMultiplierBonus).eq(1.5);
    expect(getAscensionCardProgressMultiplier([
      'asc_mentor',
      'asc_mentor_2',
      'asc_mentor_3',
      'asc_mentor_4',
      'asc_mentor_5',
    ])).eq(2.5);
  });

  it('levels cards faster when boosted plays are recorded', () => {
    const boosted = recordCardPlays(
      {timesPlayed: 0, level: 0, upgrades: {}, costReduction: 0, startingMegaCreditsBonus: 0, bonusMultiplier: 1, canBan: false, deckPositionBonus: 0, mastered: false, freeDeckPurchase: false},
      applyCardProgressMultiplier(4, 1.5),
    );
    const normal = recordCardPlays(
      {timesPlayed: 0, level: 0, upgrades: {}, costReduction: 0, startingMegaCreditsBonus: 0, bonusMultiplier: 1, canBan: false, deckPositionBonus: 0, mastered: false, freeDeckPurchase: false},
      4,
    );
    expect(calculateCardLevel(boosted.timesPlayed)).gt(calculateCardLevel(normal.timesPlayed));
  });

  it('grants card levels without additional plays', () => {
    const progress = grantCardLevels(
      {timesPlayed: 0, level: 0, upgrades: {}, costReduction: 0, startingMegaCreditsBonus: 0, bonusMultiplier: 1, canBan: false, deckPositionBonus: 0, mastered: false, freeDeckPurchase: false},
      2,
    );
    expect(progress.level).eq(2);
    expect(progress.timesPlayed).eq(5);
  });

  it('sums new ascension effects from unlocked nodes', () => {
    const effects = computeAscensionEffects([
      'asc_cycle_1',
      'asc_cycle_2',
      'asc_prelude_slot_1',
      'asc_corp_1',
      'asc_blueprint_1',
    ]);
    expect(effects.upgradePointsBonus).eq(2);
    expect(effects.preludeSlotsBonus).eq(1);
    expect(effects.corporationChoicesBonus).eq(1);
    expect(effects.cardStartingLevel).eq(1);

    const bothBlueprint = computeAscensionEffects(['asc_blueprint_1', 'asc_blueprint_2']);
    expect(bothBlueprint.cardStartingLevel).eq(2);
  });

  it('applies card starting level floor', () => {
    const progress = applyCardStartingLevel(createCardProgress(), 2);
    expect(progress.level).eq(2);
    expect(applyCardStartingLevel(progress, 1).level).eq(2);
  });
});
