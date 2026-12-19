import * as titles from '../../common/inputs/SelectInitialCards';
import {ICorporationCard} from '../cards/corporation/ICorporationCard';
import {IPlayer} from '../IPlayer';
import {SelectCard} from './SelectCard';
import {Merger} from '../cards/promo/Merger';
import {CardName} from '../../common/cards/CardName';
import {SelectInitialCardsModel} from '../../common/models/PlayerInputModel';
import {InputError} from './InputError';
import {OptionsInput} from './OptionsPlayerInput';
import {InputResponse, isSelectInitialCardsResponse} from '../../common/inputs/InputResponse';
import {PlayerInput} from '../PlayerInput';
import {getRoguelikePreludeConfig} from '../roguelike/RoguelikeGameSetup';
import {ProfileManager} from '../roguelike/ProfileManager';

type Inputs = {
  corp: PlayerInput | undefined,
  project: PlayerInput | undefined,
  prelude: PlayerInput | undefined,
  ceo: PlayerInput | undefined
}
export class SelectInitialCards extends OptionsInput<undefined> {
  public readonly inputs: Inputs = {
    corp: undefined,
    project: undefined,
    prelude: undefined,
    ceo: undefined,
  };

  private push(name: keyof Inputs, input: PlayerInput) {
    this.inputs[name] = input;
    this.options.push(input);
  }

  constructor(private player: IPlayer, cb: (corporation: ICorporationCard) => undefined) {
    super('initialCards', '', []);
    const game = player.game;
    let corporation: ICorporationCard;
    this.title = ' ';
    this.buttonLabel = 'Start';


    this.push('corp',
      new SelectCard<ICorporationCard>(
        titles.SELECT_CORPORATION_TITLE, undefined, player.dealtCorporationCards, {min: 1, max: 1}).andThen(
        (cards) => {
          if (cards.length !== 1) {
            throw new InputError('Only select 1 corporation card');
          }
          corporation = cards[0];
          return undefined;
        }),
    );

    // Give each player Merger in this variant
    if (game.gameOptions.twoCorpsVariant) {
      player.dealtPreludeCards.push(new Merger());
    }

    const preludeConfig = getRoguelikePreludeConfig(game.gameOptions);
    if (preludeConfig.shouldDealPreludes) {
      const preludesToKeep = Math.min(
        preludeConfig.preludesKept,
        player.dealtPreludeCards.length,
      );
      if (preludesToKeep > 0) {
        this.push('prelude',
          new SelectCard(titles.formatSelectPreludeTitle(preludesToKeep), undefined, player.dealtPreludeCards, {min: preludesToKeep, max: preludesToKeep})
            .andThen((preludeCards) => {
              if (preludeCards.length !== preludesToKeep) {
                throw new InputError(`Only select ${preludesToKeep} preludes`);
              }
              player.preludeCardsInHand.push(...preludeCards);
              return undefined;
            }));
      }
    }

    if (game.gameOptions.expansions.ceo) {
      this.push('ceo',
        new SelectCard(titles.SELECT_CEO_TITLE, undefined, player.dealtCeoCards, {min: 1, max: 1}).andThen((ceoCards) => {
          if (ceoCards.length !== 1) {
            throw new InputError('Only select 1 CEO');
          }
          player.ceoCardsInHand.add(ceoCards[0]);
          return undefined;
        }));
    }

    this.push('project',
      new SelectCard(titles.SELECT_PROJECTS_TITLE, undefined, player.dealtProjectCards, {min: 0, max: Math.max(10, player.dealtProjectCards.length), played: false})
        .andThen((cards) => {
          player.cardsInHand.push(...cards);
          return undefined;
        }),
    );
    this.andThen(() => {
      this.completed(corporation);
      // TODO(kberg): This is probably broken. Stop subclassing AndOptions.
      cb(corporation);
      return undefined;
    });
  }

  private completed(corporation: ICorporationCard) {
    const player = this.player;
    const game = player.game;
    // Check for negative M€
    const cardCost = corporation.cardCost !== undefined ? corporation.cardCost : player.cardCost;
    const paidCardCount = this.countPaidStartingCards(player);
    let budget = corporation.startingMegaCredits;
    if (corporation.name === CardName.LUNA_TRADE_FEDERATION) {
      // Its 10 starting titanium is worth 2 M€ each.
      budget += 20;
    }
    const roguelikeProfileId = game.gameOptions.roguelikeProfileId;
    if (roguelikeProfileId) {
      budget += ProfileManager.getInstance().getCardStartingMegaCreditsBonus(roguelikeProfileId, corporation.name);
      const mcBonus = player.roguelikeData?.startingMCBonus ?? 0;
      budget = Math.max(0, budget + mcBonus);
    }
    if (corporation.name !== CardName.BEGINNER_CORPORATION && paidCardCount * cardCost > budget) {
      player.cardsInHand = [];
      player.preludeCardsInHand = [];
      throw new InputError('Too many cards selected');
    }

    for (const card of player.dealtProjectCards) {
      if (player.cardsInHand.includes(card) === false) {
        game.projectDeck.discard(card);
      }
    }

    for (const card of player.dealtCorporationCards) {
      if (card.name !== corporation.name) {
        game.corporationDeck.discard(card);
      }
    }

    for (const card of player.dealtPreludeCards) {
      if (player.preludeCardsInHand.includes(card) === false) {
        game.preludeDeck.discard(card);
      }
    }

    for (const card of player.dealtCeoCards) {
      if (player.ceoCardsInHand.has(card) === false) {
        game.ceoDeck.discard(card);
      }
    }
  }

  private countPaidStartingCards(player: IPlayer): number {
    const profileId = player.game.gameOptions.roguelikeProfileId;
    if (!profileId) {
      return player.cardsInHand.length;
    }
    return player.cardsInHand.filter((card) =>
      !ProfileManager.getInstance().getCardFreeDeckPurchase(profileId, card.name),
    ).length;
  }

  public toModel(player: IPlayer): SelectInitialCardsModel {
    return {
      title: this.title,
      buttonLabel: this.buttonLabel,
      type: 'initialCards',
      options: this.options.map((option) => option.toModel(player)),
    };
  }

  public process(input: InputResponse, player: IPlayer) {
    if (!isSelectInitialCardsResponse(input)) {
      throw new InputError('Not a valid SelectInitialCardsResponse');
    }
    if (input.responses.length !== this.options.length) {
      throw new InputError('Incorrect options provided');
    }
    // Each response is processed individually. This provides a rollback on failure,
    // preventing a bad state with extra cards in hand, good for cheating.
    const saved = {
      cards: [...player.cardsInHand],
      preludeCards: [...player.preludeCardsInHand],
      ceoCards: new Set(player.ceoCardsInHand),
    };

    try {
      for (let i = 0; i < input.responses.length; i++) {
        player.defer(this.options[i].process(input.responses[i], player));
      }
      return this.cb(undefined);
    } catch (error) {
      player.cardsInHand = saved.cards;
      player.preludeCardsInHand = saved.preludeCards;
      player.ceoCardsInHand = saved.ceoCards;
      throw error;
    }
  }
}
