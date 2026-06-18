import {expect} from 'chai';
import {
  computeAscensionEffects,
  getAscensionNode,
  getAscensionUnlockCost,
  getAscensionXPMultiplier,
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
    expect(getEffectiveAscensionCost(2, 5)).eq(4);
    expect(getEffectiveAscensionCost(20, 10)).gt(120);
    expect(getEffectiveAscensionCost(20, 20)).gt(700);
  });

  it('rounds scaled costs down', () => {
    expect(getEffectiveAscensionCost(1, 3)).eq(1);
    expect(getAscensionUnlockCost(getAscensionNode('asc_progress_1')!, ['asc_buff_mc', 'asc_buff_card', 'asc_tr_1'])).eq(1);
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

  it('freebie costs one point and grants XP with no penalties', () => {
    const node = getAscensionNode('asc_freebie')!;
    expect(node.cost).eq(1);
    expect(getAscensionUnlockCost(node, [])).eq(1);

    const effects = computeAscensionEffects(['asc_freebie']);
    expect(effects.xpMultiplierBonus).eq(0.25);
    expect(effects.trBonus).eq(0);
    expect(effects.mcBonus).eq(0);
    expect(effects.cardDrawBonus).eq(0);
    expect(effects.generationBonus).eq(0);
    expect(effects.cardCostIncrease).eq(0);
    expect(getAscensionXPMultiplier(['asc_freebie'])).eq(1.25);
  });
});
