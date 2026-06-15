import {expect} from 'chai';
import {CardType} from '../../src/common/cards/CardType';
import {createCardProgress} from '../../src/common/roguelike/CardProgress';
import {
  canPurchaseCardUpgrade,
  getAvailablePoints,
  getCardUpgradesForType,
  purchaseCardUpgrade,
  recomputeCardBonuses,
} from '../../src/common/roguelike/CardUpgrade';
import {grantCardLevels} from '../../src/common/roguelike/CardProgress';

describe('CardUpgrade corporation starting cash', () => {
  it('offers starting cash instead of cost reduction for corporations', () => {
    const corpUpgrades = getCardUpgradesForType(CardType.CORPORATION);
    expect(corpUpgrades.some((def) => def.id === 'starting_cash')).eq(true);
    expect(corpUpgrades.some((def) => def.id === 'cost_reduction')).eq(false);

    const projectUpgrades = getCardUpgradesForType(CardType.ACTIVE);
    expect(projectUpgrades.some((def) => def.id === 'cost_reduction')).eq(true);
    expect(projectUpgrades.some((def) => def.id === 'starting_cash')).eq(false);
  });

  it('applies starting cash bonus to corporations and cost reduction to project cards', () => {
    const corpProgress = grantCardLevels(createCardProgress(), 3);
    purchaseCardUpgrade(corpProgress, 'starting_cash', CardType.CORPORATION);
    purchaseCardUpgrade(corpProgress, 'starting_cash', CardType.CORPORATION);
    expect(corpProgress.startingMegaCreditsBonus).eq(2);
    expect(corpProgress.costReduction).eq(0);

    const projectProgress = grantCardLevels(createCardProgress(), 3);
    purchaseCardUpgrade(projectProgress, 'cost_reduction', CardType.ACTIVE);
    expect(projectProgress.costReduction).eq(1);
    expect(projectProgress.startingMegaCreditsBonus).eq(0);
  });

  it('treats legacy corporation cost reduction ranks as starting cash', () => {
    const progress = grantCardLevels(createCardProgress(), 2);
    progress.upgrades = {cost_reduction: 2};
    recomputeCardBonuses(progress, CardType.CORPORATION);
    expect(progress.startingMegaCreditsBonus).eq(2);
    expect(progress.costReduction).eq(0);
    expect(getAvailablePoints(progress, CardType.CORPORATION)).eq(0);
  });

  it('rejects cost reduction purchases on corporations', () => {
    const progress = grantCardLevels(createCardProgress(), 1);
    const result = canPurchaseCardUpgrade(progress, 'cost_reduction', CardType.CORPORATION);
    expect(result.ok).eq(false);
    expect(result.reason).eq('Upgrade not available for this card type');
  });

  it('rejects starting cash purchases on project cards', () => {
    const progress = grantCardLevels(createCardProgress(), 1);
    const result = canPurchaseCardUpgrade(progress, 'starting_cash', CardType.EVENT);
    expect(result.ok).eq(false);
    expect(result.reason).eq('Upgrade not available for this card type');
  });
});

describe('CardUpgrade free deck purchase', () => {
  it('offers free deck purchase only for project cards', () => {
    expect(getCardUpgradesForType(CardType.ACTIVE).some((def) => def.id === 'free_deck_purchase')).eq(true);
    expect(getCardUpgradesForType(CardType.CORPORATION).some((def) => def.id === 'free_deck_purchase')).eq(false);
    expect(getCardUpgradesForType(CardType.PRELUDE).some((def) => def.id === 'free_deck_purchase')).eq(false);
  });

  it('marks project cards as free to buy into the starting hand', () => {
    const progress = grantCardLevels(createCardProgress(), 2);
    purchaseCardUpgrade(progress, 'free_deck_purchase', CardType.EVENT);
    expect(progress.freeDeckPurchase).eq(true);
  });

  it('rejects free deck purchase on corporations', () => {
    const progress = grantCardLevels(createCardProgress(), 2);
    const result = canPurchaseCardUpgrade(progress, 'free_deck_purchase', CardType.CORPORATION);
    expect(result.ok).eq(false);
    expect(result.reason).eq('Upgrade not available for this card type');
  });
});
