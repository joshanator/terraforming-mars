import {expect} from 'chai';
import {CardName} from '../../src/common/cards/CardName';
import {CardType} from '../../src/common/cards/CardType';
import {createCardProgress} from '../../src/common/roguelike/CardProgress';
import {
  applyAutoCardUpgrade,
  canPurchaseCardUpgrade,
  getAvailablePoints,
  getCardUpgradeMaxRank,
  getCardUpgradesForType,
  getCardUpgrade,
  purchaseCardUpgrade,
  recomputeCardBonuses,
} from '../../src/common/roguelike/CardUpgrade';
import {grantCardLevels, calculateCardLevel} from '../../src/common/roguelike/CardProgress';
import {getCustomCardRarity} from '../../src/common/roguelike/RunRelics';
import {newCard} from '../../src/server/createCard';

describe('CardUpgrade corporation and prelude starting cash', () => {
  it('offers starting cash instead of cost reduction for corporations and preludes', () => {
    const corpUpgrades = getCardUpgradesForType(CardType.CORPORATION);
    expect(corpUpgrades.some((def) => def.id === 'starting_cash')).eq(true);
    expect(corpUpgrades.some((def) => def.id === 'cost_reduction')).eq(false);

    const preludeUpgrades = getCardUpgradesForType(CardType.PRELUDE);
    expect(preludeUpgrades.some((def) => def.id === 'starting_cash')).eq(true);
    expect(preludeUpgrades.some((def) => def.id === 'cost_reduction')).eq(false);

    const projectUpgrades = getCardUpgradesForType(CardType.ACTIVE);
    expect(projectUpgrades.some((def) => def.id === 'cost_reduction')).eq(true);
    expect(projectUpgrades.some((def) => def.id === 'starting_cash')).eq(false);
  });

  it('applies starting cash bonus to corporations and preludes and cost reduction to project cards', () => {
    const corpProgress = grantCardLevels(createCardProgress(), 3);
    purchaseCardUpgrade(corpProgress, 'starting_cash', CardType.CORPORATION);
    purchaseCardUpgrade(corpProgress, 'starting_cash', CardType.CORPORATION);
    expect(corpProgress.startingMegaCreditsBonus).eq(2);
    expect(corpProgress.costReduction).eq(0);

    const preludeProgress = grantCardLevels(createCardProgress(), 2);
    purchaseCardUpgrade(preludeProgress, 'starting_cash', CardType.PRELUDE);
    expect(preludeProgress.startingMegaCreditsBonus).eq(1);
    expect(preludeProgress.costReduction).eq(0);

    const projectProgress = grantCardLevels(createCardProgress(), 3);
    const antsCost = newCard(CardName.ANTS).cost!;
    purchaseCardUpgrade(projectProgress, 'cost_reduction', CardType.ACTIVE, antsCost);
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

  it('treats legacy prelude cost reduction ranks as starting cash', () => {
    const progress = grantCardLevels(createCardProgress(), 2);
    progress.upgrades = {cost_reduction: 2};
    recomputeCardBonuses(progress, CardType.PRELUDE);
    expect(progress.startingMegaCreditsBonus).eq(2);
    expect(progress.costReduction).eq(0);
    expect(getAvailablePoints(progress, CardType.PRELUDE)).eq(0);
  });

  it('rejects cost reduction purchases on corporations and preludes', () => {
    const corpProgress = grantCardLevels(createCardProgress(), 1);
    expect(canPurchaseCardUpgrade(corpProgress, 'cost_reduction', CardType.CORPORATION).ok).eq(false);

    const preludeProgress = grantCardLevels(createCardProgress(), 1);
    expect(canPurchaseCardUpgrade(preludeProgress, 'cost_reduction', CardType.PRELUDE).ok).eq(false);
  });

  it('rejects starting cash purchases on project cards', () => {
    const progress = grantCardLevels(createCardProgress(), 1);
    const result = canPurchaseCardUpgrade(progress, 'starting_cash', CardType.EVENT);
    expect(result.ok).eq(false);
    expect(result.reason).eq('Upgrade not available for this card type');
  });
});

describe('CardUpgrade cost reduction cap', () => {
  const costReductionDef = getCardUpgrade('cost_reduction')!;

  it('caps max rank at the card base cost', () => {
    const algaeCost = newCard(CardName.ALGAE).cost;
    expect(getCardUpgradeMaxRank(costReductionDef, algaeCost)).eq(algaeCost);
  });

  it('stops cost reduction purchases once the card would reach 0 cost', () => {
    const cardCost = 3;
    const progress = grantCardLevels(createCardProgress(), cardCost);
    for (let i = 0; i < cardCost; i++) {
      const result = purchaseCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, cardCost);
      expect(result.ok).eq(true);
    }
    expect(progress.costReduction).eq(cardCost);
    expect(getAvailablePoints(progress, CardType.ACTIVE)).eq(0);

    const blocked = canPurchaseCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, cardCost);
    expect(blocked.ok).eq(false);
    expect(blocked.reason).eq('Max rank reached');
  });

  it('only applies cost reduction up to the card base cost', () => {
    const cardCost = 3;
    const progress = grantCardLevels(createCardProgress(), 5);
    progress.upgrades = {cost_reduction: 5};
    recomputeCardBonuses(progress, CardType.ACTIVE, cardCost);
    expect(progress.costReduction).eq(cardCost);
  });

  it('allows enough levels to fully reduce an expensive card', () => {
    const cardCost = 39;
    const progress = grantCardLevels(createCardProgress(), cardCost);
    expect(calculateCardLevel(progress.timesPlayed)).eq(cardCost);
    for (let i = 0; i < cardCost; i++) {
      expect(purchaseCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, cardCost).ok).eq(true);
    }
    expect(progress.costReduction).eq(cardCost);
    expect(getAvailablePoints(progress, CardType.ACTIVE)).eq(0);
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

describe('CardUpgrade auto-upgrade & relic card rarity', () => {
  it('spends points ONLY on the selected category and keeps leftover points unspent', () => {
    const cardCost = 3;
    const progress = grantCardLevels(createCardProgress(), 8);
    const bought = applyAutoCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, cardCost);

    expect(bought).eq(3);
    expect(progress.costReduction).eq(3);
    expect(progress.deckPositionBonus).eq(0);
    expect(progress.freeDeckPurchase).eq(false);
    expect(progress.mastered).eq(false);
    expect(progress.canBan).eq(false);
    expect(getAvailablePoints(progress, CardType.ACTIVE)).eq(5);
  });

  it('spends points in smart priority order for auto mode without ever banning cards', () => {
    const cardCost = 2;
    const progress = grantCardLevels(createCardProgress(), 12);
    const bought = applyAutoCardUpgrade(progress, 'auto', CardType.ACTIVE, cardCost);

    expect(bought).eq(9); // 2 cost + 1 free (2pt) + 1 mastery (3pt) + 5 deck (5pt) = 12 pts
    expect(progress.costReduction).eq(2);
    expect(progress.freeDeckPurchase).eq(true);
    expect(progress.mastered).eq(true);
    expect(progress.deckPositionBonus).eq(5);
    expect(progress.canBan).eq(false);
    expect(getAvailablePoints(progress, CardType.ACTIVE)).eq(0);
  });

  it('maps Blueprint Relic custom cards to their Fortnite-style rarity tiers', () => {
    expect(getCustomCardRarity(CardName.ORBITAL_SOLAR_HARVESTER)).eq('rare');
    expect(getCustomCardRarity(CardName.BIO_GENESIS_VAULT)).eq('epic');
    expect(getCustomCardRarity(CardName.MARTIAN_SINGULARITY_CORE)).eq('legendary');
    expect(getCustomCardRarity(CardName.ALGAE)).eq(undefined);
  });
});

