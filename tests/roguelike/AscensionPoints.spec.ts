import {expect} from 'chai';
import {
  cumulativeXPForAscensionPoints,
  getAscensionCycleXP,
  getAscensionPointProgress,
  getEarnedAscensionPoints,
  xpRequiredForAscensionPoint,
} from '../../src/common/roguelike/AscensionPoints';
import {
  createProfile,
  getPendingAscensionPoints,
  getProfileAscensionCycleXP,
} from '../../src/common/roguelike/Profile';
import {getXPForUpgradePoints} from '../../src/common/roguelike/Leveling';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {CardName} from '../../src/common/cards/CardName';

describe('AscensionPoints', () => {
  it('charges more cycle XP for each successive ascension point', () => {
    expect(xpRequiredForAscensionPoint(1)).eq(1000);
    expect(xpRequiredForAscensionPoint(2)).eq(1250);
    expect(xpRequiredForAscensionPoint(3)).eq(1500);

    expect(cumulativeXPForAscensionPoints(1)).eq(1000);
    expect(cumulativeXPForAscensionPoints(2)).eq(2250);
    expect(cumulativeXPForAscensionPoints(3)).eq(3750);
  });

  it('awards points using escalating cycle XP thresholds', () => {
    expect(getEarnedAscensionPoints(999)).eq(0);
    expect(getEarnedAscensionPoints(1000)).eq(1);
    expect(getEarnedAscensionPoints(2249)).eq(1);
    expect(getEarnedAscensionPoints(2250)).eq(2);
    expect(getEarnedAscensionPoints(3749)).eq(2);
    expect(getEarnedAscensionPoints(3750)).eq(3);
  });

  it('tracks progress toward the next escalating point', () => {
    const progress = getAscensionPointProgress(1100);
    expect(progress.earned).eq(1);
    expect(progress.xpIntoCurrent).eq(100);
    expect(progress.xpForNext).eq(1250);
    expect(progress.xpToNext).eq(1150);
  });

  it('excludes the cycle XP baseline from ascension progress', () => {
    const cycleXP = getAscensionCycleXP(1150, 150);
    expect(cycleXP).eq(1000);
    expect(getEarnedAscensionPoints(cycleXP)).eq(1);
    expect(getAscensionPointProgress(cycleXP).xpIntoCurrent).eq(0);
  });

  it('does not count starting-cycle upgrade-point XP toward pending points', () => {
    const profile = createProfile('cycle-baseline');
    profile.ascensionCycleStartXP = getXPForUpgradePoints(2);
    profile.totalXP = profile.ascensionCycleStartXP;

    expect(getProfileAscensionCycleXP(profile)).eq(0);
    expect(getPendingAscensionPoints(profile)).eq(0);
    expect(getAscensionPointProgress(getProfileAscensionCycleXP(profile)).xpToNext).eq(1000);
  });

  it('resets the cycle baseline when ascending', () => {
    const profile = createProfile('ascend-cycle');
    profile.upgradeTree.unlockedNodes = ['ascension_unlock'];
    profile.totalXP = 1000;
    profile.ascensionCycleStartXP = 0;
    profile.ascensionTree.unlockedNodes = ['asc_cycle_1', 'asc_cycle_2'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const result = ProfileManager.getInstance().ascend(profile.id, CardName.ANTS);
    expect(result.success).eq(true);
    expect(result.profile!.ascensionCycleStartXP).eq(getXPForUpgradePoints(2));
    expect(result.profile!.totalXP).eq(getXPForUpgradePoints(2));
    expect(getPendingAscensionPoints(result.profile!)).eq(0);
  });
});
