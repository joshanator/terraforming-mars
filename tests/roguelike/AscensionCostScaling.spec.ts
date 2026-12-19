import {expect} from 'chai';
import {
  computeAscensionEffects,
  getAscensionNode,
  getAscensionUnlockCost,
  getAscensionXPMultiplier,
  getSpentAscensionPointsFromUnlocks,
} from '../../src/common/roguelike/AscensionTree';
import {createProfile, getAvailableAscensionPoints} from '../../src/common/roguelike/Profile';

describe('Ascension costs', () => {
  it('charges the base cost listed on each node', () => {
    const node = getAscensionNode('asc_tr_1')!;
    expect(getAscensionUnlockCost(node, [])).eq(1);
    expect(getAscensionUnlockCost(node, ['asc_freebie', 'asc_buff_mc', 'asc_moon'])).eq(1);
  });

  it('prices premium upgrades higher than entry picks', () => {
    expect(getAscensionNode('asc_tr_1')!.cost).lt(getAscensionNode('asc_prelude_slot_1')!.cost);
    expect(getAscensionNode('asc_cycle_2')!.cost).gt(getAscensionNode('asc_corp_1')!.cost);
    expect(getAscensionNode('asc_blueprint_1')!.cost).gt(getAscensionNode('asc_cycle_3')!.cost);
  });

  it('tracks spent points as the sum of base costs', () => {
    const spent = getSpentAscensionPointsFromUnlocks(['asc_buff_mc', 'asc_freebie']);
    expect(spent).eq(getAscensionNode('asc_buff_mc')!.cost + getAscensionNode('asc_freebie')!.cost);
  });

  it('reduces available points by each node base cost', () => {
    const profile = createProfile('scaling');
    profile.ascensionPoints = 10;
    profile.ascensionTree.unlockedNodes = ['asc_buff_mc'];

    const afterFirst = getAvailableAscensionPoints(profile);
    profile.ascensionTree.unlockedNodes.push('asc_stipend_2');
    const afterSecond = getAvailableAscensionPoints(profile);

    expect(afterFirst).eq(10 - getAscensionNode('asc_buff_mc')!.cost);
    expect(afterSecond).eq(afterFirst - getAscensionNode('asc_stipend_2')!.cost);
  });

  it('freebie costs one point and grants XP with no penalties', () => {
    const node = getAscensionNode('asc_freebie')!;
    expect(node.cost).eq(1);
    expect(getAscensionUnlockCost(node, [])).eq(1);

    const effects = computeAscensionEffects(['asc_freebie']);
    expect(effects.xpMultiplierBonus).eq(0.25);
    expect(effects.xpMultiplier).eq(1.25);
    expect(effects.trBonus).eq(0);
    expect(effects.mcBonus).eq(0);
    expect(effects.cardDrawBonus).eq(0);
    expect(effects.generationBonus).eq(0);
    expect(effects.cardCostIncrease).eq(0);
    expect(getAscensionXPMultiplier(['asc_freebie'])).eq(1.25);
  });

  it('multiplies ascension XP bonuses together', () => {
    expect(getAscensionXPMultiplier(['asc_tr_1', 'asc_freebie'])).eq(1.2 * 1.25);
  });
});
