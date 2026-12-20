import {expect} from 'chai';
import {
  cumulativeXPForAscensionPoints,
  getAscensionCycleXP,
  getAscensionPointProgress,
  getEarnedAscensionPoints,
  getHighestAscensionRecordXPMultiplier,
  xpRequiredForAscensionPoint,
} from '../../src/common/roguelike/AscensionPoints';
import {
  createProfile,
  getAvailableUpgradePoints,
  getPendingAscensionPoints,
  getProfileAscensionCycleXP,
} from '../../src/common/roguelike/Profile';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';

describe('Highest ascension record XP multiplier', () => {
  it('grants no bonus with no record', () => {
    expect(getHighestAscensionRecordXPMultiplier(0)).eq(1);
    expect(getHighestAscensionRecordXPMultiplier(1)).eq(1);
  });

  it('scales sublinearly as coefficient × ln(points) with no cap', () => {
    expect(getHighestAscensionRecordXPMultiplier(2)).eq(1.38);
    expect(getHighestAscensionRecordXPMultiplier(4)).eq(1.76);
    expect(getHighestAscensionRecordXPMultiplier(10)).eq(2.27);
    expect(getHighestAscensionRecordXPMultiplier(50)).gt(3);
  });
});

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

  it('cycle funding grants free upgrade points without affecting ascension XP', () => {
    const profile = createProfile('cycle-funding');
    profile.ascensionTree.unlockedNodes = ['asc_cycle_1', 'asc_cycle_2'];
    profile.totalXP = 1000;
    profile.ascensionCycleStartXP = 0;

    expect(getProfileAscensionCycleXP(profile)).eq(1000);
    expect(getAvailableUpgradePoints({...profile, totalXP: 0})).eq(2);
  });

  it('resets XP on ascend and keeps cycle funding as free upgrade points', () => {
    const profile = createProfile('ascend-cycle');
    profile.upgradeTree.unlockedNodes = ['ascension_unlock'];
    profile.totalXP = 1000;
    profile.ascensionCycleStartXP = 0;
    profile.ascensionTree.unlockedNodes = ['asc_cycle_1', 'asc_cycle_2'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const result = ProfileManager.getInstance().ascend(profile.id);
    expect(result.success).eq(true);
    expect(result.profile!.totalXP).eq(0);
    expect(result.profile!.ascensionCycleStartXP).eq(0);
    expect(getAvailableUpgradePoints(result.profile!)).eq(2);
    expect(getPendingAscensionPoints(result.profile!)).eq(0);
  });

  it('grants cycle funding upgrade points when unlocking mid-cycle', () => {
    const profile = createProfile('cycle-funding-unlock');
    profile.ascensionPoints = 5;
    profile.ascensionCount = 1;
    profile.totalXP = 100;
    profile.ascensionCycleStartXP = 0;
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const beforePoints = getAvailableUpgradePoints(profile);
    const beforeCycleXP = getProfileAscensionCycleXP(profile);

    const result = ProfileManager.getInstance().unlockAscensionNode(profile.id, 'asc_cycle_1');
    expect(result.success).eq(true);

    const updated = ProfileManager.getInstance().getProfile(profile.id)!;
    expect(getAvailableUpgradePoints(updated)).eq(beforePoints + 1);
    expect(getProfileAscensionCycleXP(updated)).eq(beforeCycleXP);
    expect(updated.totalXP).eq(100);
    expect(updated.ascensionCycleStartXP).eq(0);
  });
});
