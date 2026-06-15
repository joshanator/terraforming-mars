import {expect} from 'chai';
import {
  getAscensionNode,
  getAscensionUnlockCost,
  getEffectiveAscensionCost,
  getSpentAscensionPointsFromUnlocks,
} from '../../src/common/roguelike/AscensionTree';
import {createProfile, getAvailableAscensionPoints} from '../../src/common/roguelike/Profile';

describe('Ascension cost scaling', () => {
  it('keeps the first unlock at base cost', () => {
    const node = getAscensionNode('asc_buff_mc')!;
    expect(getAscensionUnlockCost(node, [])).eq(4);
  });

  it('prices premium upgrades higher than entry picks', () => {
    expect(getAscensionNode('asc_tr_1')!.cost).lt(getAscensionNode('asc_prelude_slot_1')!.cost);
    expect(getAscensionNode('asc_cycle_1')!.cost).gt(getAscensionNode('asc_corp_1')!.cost);
    expect(getAscensionNode('asc_blueprint_1')!.cost).gt(getAscensionNode('asc_archivist')!.cost);
  });

  it('compounds cost for each prior unlock', () => {
    expect(getEffectiveAscensionCost(2, 0)).eq(2);
    expect(getEffectiveAscensionCost(2, 5)).eq(5);
    expect(getEffectiveAscensionCost(20, 10)).gt(120);
    expect(getEffectiveAscensionCost(20, 20)).gt(700);
  });

  it('tracks scaled spend in unlock order', () => {
    const spent = getSpentAscensionPointsFromUnlocks(['asc_buff_mc', 'asc_buff_card']);
    expect(spent).eq(getEffectiveAscensionCost(4, 0) + getEffectiveAscensionCost(4, 1));
  });

  it('reduces available points as deeper upgrades are bought', () => {
    const profile = createProfile('scaling');
    profile.ascensionPoints = 10;
    profile.ascensionTree.unlockedNodes = ['asc_buff_mc'];

    const afterFirst = getAvailableAscensionPoints(profile);
    profile.ascensionTree.unlockedNodes.push('asc_buff_card');
    const afterSecond = getAvailableAscensionPoints(profile);

    expect(afterFirst).eq(10 - getEffectiveAscensionCost(4, 0));
    expect(afterSecond).lt(afterFirst);
  });
});
