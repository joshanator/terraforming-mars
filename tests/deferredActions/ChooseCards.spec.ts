import {expect} from 'chai';
import {cast, toName} from '@/common/utils/utils';
import {CardName} from '../../src/common/cards/CardName';
import {IProjectCard} from '../../src/server/cards/IProjectCard';
import {newProjectCard} from '../../src/server/createCard';
import {ChooseCards} from '../../src/server/deferredActions/ChooseCards';
import {SelectCard} from '../../src/server/inputs/SelectCard';
import {LogMessageDataType} from '../../src/common/logs/LogMessageDataType';
import {runAllActions} from '../TestingUtils';
import {testGame} from '../TestGame';
import {TestPlayer} from '../TestPlayer';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {createProfile, setCardProgress} from '../../src/common/roguelike/Profile';
import {createCardProgress, grantCardLevels} from '../../src/common/roguelike/CardProgress';
import {purchaseCardUpgrade} from '../../src/common/roguelike/CardUpgrade';
import {CardType} from '../../src/common/cards/CardType';

describe('ChooseCards', () => {
  let player: TestPlayer;
  let aquiferPumping: IProjectCard;
  let ioMiningIndustries: IProjectCard;

  beforeEach(() => {
    [/* game */, player] = testGame(1);
    aquiferPumping = newProjectCard(CardName.AQUIFER_PUMPING)!;
    ioMiningIndustries = newProjectCard(CardName.IO_MINING_INDUSTRIES)!;
    player.megaCredits = 100;
  });

  it('shows calculated project costs when paying for cards', () => {
    player.megaCredits = player.cardCost;
    player.playedCards.push(newProjectCard(CardName.EARTH_CATAPULT)!);

    const selectCard = cast(
      new ChooseCards(player, [aquiferPumping, ioMiningIndustries], {paying: true}).execute(),
      SelectCard<IProjectCard>,
    );

    expect(selectCard.config.min).to.eq(0);
    expect(selectCard.config.max).to.eq(1);
    expect(selectCard.config.played).is.false;
    expect(selectCard.cards.map((card) => card.name)).deep.eq([
      CardName.AQUIFER_PUMPING,
      CardName.IO_MINING_INDUSTRIES,
    ]);

    const model = selectCard.toModel(player);

    expect(model.cards.map((card) => ({name: card.name, calculatedCost: card.calculatedCost}))).deep.eq([
      {name: CardName.AQUIFER_PUMPING, calculatedCost: 16},
      {name: CardName.IO_MINING_INDUSTRIES, calculatedCost: 39},
    ]);
  });

  it('logBoughtCards logs bought cards publicly by name', () => {
    const game = player.game;
    game.gameLog = [];
    const selectCard = cast(
      new ChooseCards(player, [aquiferPumping, ioMiningIndustries], {paying: true, logBoughtCards: true}).execute(),
      SelectCard<IProjectCard>,
    );

    selectCard.cb([aquiferPumping]);
    runAllActions(game);

    const publicMessages = game.gameLog.filter((entry) => entry.playerId === undefined);
    const bought = publicMessages.find((msg) => msg.message === '${0} bought ${1}')!;
    expect(bought.data[1].type).eq(LogMessageDataType.CARDS);
    expect(bought.data[1].value).to.have.members([aquiferPumping].map(toName));
  });

  it('allows buying free deck purchase cards without payment', () => {
    const profile = createProfile('free-deck-purchase-test');
    const progress = grantCardLevels(createCardProgress(), 2);
    purchaseCardUpgrade(progress, 'free_deck_purchase', CardType.ACTIVE);
    setCardProgress(profile, CardName.AQUIFER_PUMPING, progress);
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    player.game.gameOptions.roguelikeProfileId = profile.id;
    player.megaCredits = 0;

    const selectCard = cast(
      new ChooseCards(player, [aquiferPumping, ioMiningIndustries], {paying: true}).execute(),
      SelectCard<IProjectCard>,
    );

    expect(selectCard.config.max).to.eq(1);

    selectCard.cb([aquiferPumping]);
    runAllActions(player.game);

    expect(player.cardsInHand.map(toName)).to.have.members([CardName.AQUIFER_PUMPING]);
    expect(player.megaCredits).to.eq(0);
  });

  it('charges only for paid cards when mixing free and paid deck purchases', () => {
    const profile = createProfile('free-deck-purchase-mix-test');
    const progress = grantCardLevels(createCardProgress(), 2);
    purchaseCardUpgrade(progress, 'free_deck_purchase', CardType.ACTIVE);
    setCardProgress(profile, CardName.AQUIFER_PUMPING, progress);
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    player.game.gameOptions.roguelikeProfileId = profile.id;
    player.megaCredits = player.cardCost;

    const selectCard = cast(
      new ChooseCards(player, [aquiferPumping, ioMiningIndustries], {paying: true}).execute(),
      SelectCard<IProjectCard>,
    );

    expect(selectCard.config.max).to.eq(2);

    selectCard.cb([aquiferPumping, ioMiningIndustries]);
    runAllActions(player.game);

    expect(player.cardsInHand.map(toName)).to.have.members([
      CardName.AQUIFER_PUMPING,
      CardName.IO_MINING_INDUSTRIES,
    ]);
    expect(player.megaCredits).to.eq(0);
  });

  it('can buy cards at zero cost with no cash up to the offer limit', () => {
    player.cardCost = 0;
    player.megaCredits = 0;
    const selectCard = cast(
      new ChooseCards(player, [aquiferPumping, ioMiningIndustries], {paying: true, keepMax: 1}).execute(),
      SelectCard<IProjectCard>,
    );

    expect(selectCard.config.min).to.eq(0);
    expect(selectCard.config.max).to.eq(1);
    expect(() => selectCard.cb([aquiferPumping, ioMiningIndustries])).to.throw('Selected too many cards');
    selectCard.process({type: 'card', cards: [CardName.AQUIFER_PUMPING]});
    runAllActions(player.game);

    expect(player.cardsInHand.map(toName)).deep.eq([CardName.AQUIFER_PUMPING]);
    expect(player.megaCredits).to.eq(0);
  });
});
