import {expect} from 'chai';
import {testGame} from '../TestGame';
import {SelectInitialCards} from '../../src/server/inputs/SelectInitialCards';
import {TestPlayer} from '../TestPlayer';
import {CardName} from '../../src/common/cards/CardName';
import {ICorporationCard} from '../../src/server/cards/corporation/ICorporationCard';
import {cardsFromJSON, ceosFromJSON, corporationCardsFromJSON, newCard, preludesFromJSON} from '../../src/server/createCard';
import {toName} from '../../src/common/utils/utils';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {createProfile, setCardProgress} from '../../src/common/roguelike/Profile';
import {createCardProgress, grantCardLevels} from '../../src/common/roguelike/CardProgress';
import {purchaseCardUpgrade} from '../../src/common/roguelike/CardUpgrade';
import {CardType} from '../../src/common/cards/CardType';
import {getCard} from '../../src/server/cards/ClientCardManifest';

describe('SelectInitialCards', () => {
  let player: TestPlayer;
  let corp: ICorporationCard | undefined = undefined;
  let selectInitialCards: SelectInitialCards;

  function cb(corporation: ICorporationCard) {
    corp = corporation;
    return undefined;
  }

  beforeEach(() => {
    [/* game */, player] = testGame(1);
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX, CardName.HELION]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS, CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES]);
    selectInitialCards = new SelectInitialCards(player, cb);
  });

  it('fail, no corporations', () => {
    expect(() =>
      selectInitialCards.process({type: 'initialCards', responses: [
        {type: 'card', cards: []},
        {type: 'card', cards: []},
      ]}, player))
      .to.throw(/Not enough cards selected/);
  });

  it('fail, invalid corporation', () => {
    expect(() =>
      selectInitialCards.process({type: 'initialCards', responses: [
        {type: 'card', cards: [CardName.THARSIS_REPUBLIC]},
        {type: 'card', cards: []},
      ]}, player))
      .to.throw(/Card Tharsis Republic not found/);
  });

  it('fail, too many corporations', () => {
    expect(() =>
      selectInitialCards.process({type: 'initialCards', responses: [
        {type: 'card', cards: [CardName.INVENTRIX, CardName.HELION]},
        {type: 'card', cards: []},
      ]}, player))
      .to.throw(/Too many cards selected/);
  });

  it('Simple', () => {
    player.game.projectDeck.discardPile.length = 0; // Emptying the discard pile, which has 4 cards setting up the solo opponent.
    // player.game.corporationDeck.discardPile.length = 0;

    selectInitialCards.process({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.INVENTRIX]},
      {type: 'card', cards: [CardName.ANTS]},
    ]}, player);

    expect(player.playedCards.corporations()).is.empty; // This input object doesn't set the player's corporation card
    expect(corp!.name).eq(CardName.INVENTRIX);
    expect(player.cardsInHand.map(toName)).to.have.members([CardName.ANTS]); // But it does set their cards in hand.

    expect(player.game.projectDeck.discardPile.map(toName)).to.have.members([CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES]);
    expect(player.game.corporationDeck.discardPile.map(toName)).to.have.members([CardName.HELION]);
  });

  it('Full', () => {
    const [/* game */, player] = testGame(1, {expansions: {ceo: true, prelude: true}});
    player.game.projectDeck.discardPile.length = 0; // Emptying the discard pile, which has 4 cards setting up the solo opponent.
    player.game.corporationDeck.discardPile.length = 0;
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX, CardName.HELION]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS, CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES]);
    player.dealtPreludeCards = preludesFromJSON([CardName.LOAN, CardName.BIOLAB, CardName.DONATION, CardName.SUPPLIER]);
    player.dealtCeoCards = ceosFromJSON([CardName.ASIMOV, CardName.MUSK]);
    selectInitialCards = new SelectInitialCards(player, cb);

    selectInitialCards.process({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.INVENTRIX]},
      {type: 'card', cards: [CardName.LOAN, CardName.BIOLAB]},
      {type: 'card', cards: [CardName.ASIMOV]},
      {type: 'card', cards: [CardName.ANTS]},
    ]}, player);

    expect(player.playedCards.corporations()).is.empty; // This input object doesn't set the player's corporation card
    expect(corp!.name).eq(CardName.INVENTRIX);
    expect(player.cardsInHand.map(toName)).to.have.members([CardName.ANTS]); // But it does set their cards in hand.
    expect(Array.from(player.ceoCardsInHand).map(toName)).to.have.members([CardName.ASIMOV]);
    expect(player.preludeCardsInHand.map(toName)).to.have.members([CardName.LOAN, CardName.BIOLAB]);

    expect(player.game.projectDeck.discardPile.map(toName)).to.have.members([CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES]);
    expect(player.game.corporationDeck.discardPile.map(toName)).to.have.members([CardName.HELION]);
    expect(player.game.ceoDeck.discardPile.map(toName)).to.have.members([CardName.MUSK]);
    expect(player.game.preludeDeck.discardPile.map(toName)).to.have.members([CardName.DONATION, CardName.SUPPLIER]);
  });

  it('Roguelike preludes without prelude extension', () => {
    const [/* game */, player] = testGame(1);
    const profile = createProfile('test');
    profile.upgradeTree.unlockedNodes = ['prelude_1', 'prelude_choices'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    player.game.gameOptions.roguelikeProfileId = profile.id;
    player.game.gameOptions.expansions.prelude = false;
    player.game.projectDeck.discardPile.length = 0;
    player.game.corporationDeck.discardPile.length = 0;
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX, CardName.HELION]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS]);
    player.dealtPreludeCards = preludesFromJSON([
      CardName.LOAN,
      CardName.BIOLAB,
      CardName.DONATION,
    ]);
    selectInitialCards = new SelectInitialCards(player, cb);

    const preludeOption = selectInitialCards.inputs.prelude?.toModel(player);
    expect(preludeOption).is.not.undefined;
    expect(preludeOption!.type).eq('card');
    if (preludeOption!.type === 'card') {
      expect(preludeOption!.min).eq(1);
      expect(preludeOption!.max).eq(1);
      expect(preludeOption!.cards).to.have.length(3);
    }

    selectInitialCards.process({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.INVENTRIX]},
      {type: 'card', cards: [CardName.LOAN]},
      {type: 'card', cards: [CardName.ANTS]},
    ]}, player);

    expect(player.preludeCardsInHand.map(toName)).to.have.members([CardName.LOAN]);
    expect(player.game.preludeDeck.discardPile.map(toName)).to.have.members([
      CardName.BIOLAB,
      CardName.DONATION,
    ]);
  });

  it('includes roguelike card cost reductions in project card models', () => {
    const [/* game */, player] = testGame(1);
    const profile = createProfile('cost-reduction-test');
    const progress = grantCardLevels(createCardProgress(), 3);
    const baseCost = newCard(CardName.ANTS).cost!;
    purchaseCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, baseCost);
    purchaseCardUpgrade(progress, 'cost_reduction', CardType.ACTIVE, baseCost);
    setCardProgress(profile, CardName.ANTS, progress);
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    player.game.gameOptions.roguelikeProfileId = profile.id;
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS, CardName.BACTOVIRAL_RESEARCH]);
    selectInitialCards = new SelectInitialCards(player, cb);

    const projectOption = selectInitialCards.inputs.project?.toModel(player);
    expect(projectOption).is.not.undefined;
    expect(projectOption!.type).eq('card');
    if (projectOption!.type === 'card') {
      const ants = projectOption!.cards.find((card) => card.name === CardName.ANTS);
      const baseCost = newCard(CardName.ANTS).cost!;
      expect(ants?.calculatedCost).eq(baseCost - 2);
    }
  });

  it('Roguelike preludes use dynamic selection title', () => {
    const [/* game */, player] = testGame(1);
    const profile = createProfile('test');
    profile.upgradeTree.unlockedNodes = ['prelude_1', 'prelude_2', 'prelude_3'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    player.game.gameOptions.roguelikeProfileId = profile.id;
    player.game.gameOptions.expansions.prelude = false;
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS]);
    player.dealtPreludeCards = preludesFromJSON([
      CardName.LOAN,
      CardName.BIOLAB,
      CardName.DONATION,
    ]);
    selectInitialCards = new SelectInitialCards(player, cb);

    const preludeOption = selectInitialCards.inputs.prelude?.toModel(player);
    expect(preludeOption).is.not.undefined;
    expect(preludeOption!.type).eq('card');
    if (preludeOption!.type === 'card') {
      expect(preludeOption!.title).eq('Select 3 Prelude cards');
      expect(preludeOption!.min).eq(3);
      expect(preludeOption!.max).eq(3);
    }
  });

  it('A failed selection leaves the hands unchanged', () => {
    const [/* game */, player] = testGame(1, {expansions: {ceo: true, prelude: true}});
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.INVENTRIX, CardName.HELION]);
    player.dealtProjectCards = cardsFromJSON([CardName.ANTS, CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES]);
    player.dealtPreludeCards = preludesFromJSON([CardName.LOAN, CardName.BIOLAB, CardName.DONATION, CardName.SUPPLIER]);
    player.dealtCeoCards = ceosFromJSON([CardName.ASIMOV, CardName.MUSK]);
    selectInitialCards = new SelectInitialCards(player, cb);

    // Preludes and CEO are fine, the project card is not: nothing may stay in the hands
    expect(() => selectInitialCards.process({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.INVENTRIX]},
      {type: 'card', cards: [CardName.LOAN, CardName.BIOLAB]},
      {type: 'card', cards: [CardName.ASIMOV]},
      {type: 'card', cards: [CardName.THARSIS_REPUBLIC]},
    ]}, player)).to.throw(/not found/);

    expect(player.preludeCardsInHand).is.empty;
    expect(player.ceoCardsInHand.size).eq(0);
    expect(player.cardsInHand).is.empty;
  });

  it('Luna Trade Federation may use its starting titanium to keep cards', () => {
    const projectCards = [
      CardName.ANTS, CardName.BACTOVIRAL_RESEARCH, CardName.COMET_AIMING, CardName.DIRIGIBLES, CardName.ALGAE,
      CardName.ARCHAEBACTERIA, CardName.ASTEROID, CardName.BIRDS, CardName.FISH, CardName.PETS,
    ];
    player.dealtCorporationCards = corporationCardsFromJSON([CardName.LUNA_TRADE_FEDERATION, CardName.HELION]);
    player.dealtProjectCards = cardsFromJSON(projectCards);
    selectInitialCards = new SelectInitialCards(player, cb);

    selectInitialCards.process({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.LUNA_TRADE_FEDERATION]},
      {type: 'card', cards: projectCards},
    ]}, player);

    expect(corp!.name).eq(CardName.LUNA_TRADE_FEDERATION);
    expect(player.cardsInHand.map(toName)).to.have.members(projectCards);
  });
});
