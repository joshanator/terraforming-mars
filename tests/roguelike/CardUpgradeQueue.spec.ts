import {expect} from 'chai';
import {CardType} from '../../src/common/cards/CardType';
import {getUpgradeableCards} from '../../src/common/roguelike/CardUpgradeQueue';
import {createCardProgress} from '../../src/common/roguelike/CardProgress';

describe('CardUpgradeQueue', () => {
  it('lists cards with unspent upgrade points', () => {
    const spent = createCardProgress();
    spent.timesPlayed = 2;
    spent.upgrades = {cost_reduction: 2};

    const ready = createCardProgress();
    ready.timesPlayed = 3;

    const cards = getUpgradeableCards(
      [
        {cardName: 'Spent Card', progress: spent},
        {cardName: 'Ready Card', progress: ready},
      ],
      () => CardType.AUTOMATED,
    );

    expect(cards).to.have.length(1);
    expect(cards[0].cardName).to.eq('Ready Card');
  });

  it('excludes skipped cards', () => {
    const ready = createCardProgress();
    ready.timesPlayed = 2;

    const cards = getUpgradeableCards(
      [{cardName: 'Ready Card', progress: ready}],
      () => CardType.AUTOMATED,
      new Set(['Ready Card']),
    );

    expect(cards).to.have.length(0);
  });
});
