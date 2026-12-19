import {CardName} from '../../common/cards/CardName';
import {IGame} from '../IGame';
import {IPlayer} from '../IPlayer';
import {ICard, isIActionCard} from '../cards/ICard';
import {ActionCard} from '../cards/ActionCard';
import {Behavior} from '../behavior/Behavior';
import {CountableUnits} from '../behavior/Countable';

function hasNegativeUnit(units?: Partial<CountableUnits>): boolean {
  if (!units) {
    return false;
  }
  for (const val of Object.values(units)) {
    if (typeof val === 'number' && val < 0) {
      return true;
    }
  }
  return false;
}

/**
 * Determine whether a played ActionCard is "obviously free & single-choice":
 * - Must be a data-driven ActionCard with no bespoke interactive prompt
 * - Costs nothing to spend/lose and has no multi-choice `or` branch
 * - Does not require choosing a board space, standard resource, colony, delegate, or card payment
 * - If it uses `addResourcesToAnyCard`, only eligible when the player has <= 1 matching target card
 */
export function isCardAutoActEligible(card: ICard, player: IPlayer): boolean {
  if (!(card instanceof ActionCard)) {
    return false;
  }
  const action: Behavior | undefined = card.actionBehavior;
  if (!action) {
    return false;
  }
  // Exclude cards with custom bespokeAction implementations (they may prompt or cost resources)
  if (card.bespokeAction !== ActionCard.prototype.bespokeAction) {
    return false;
  }

  // Must not cost anything, lose anything, or present multiple options
  if (
    action.spend !== undefined ||
    action.lose !== undefined ||
    action.or !== undefined ||
    action.removeResourcesFromAnyCard !== undefined ||
    action.decreaseAnyProduction !== undefined ||
    action.removeAnyPlants !== undefined
  ) {
    return false;
  }

  // Must not require interactive player choices (placement, resource choice, paid draw, etc.)
  if (
    action.standardResource !== undefined ||
    action.city !== undefined ||
    action.greenery !== undefined ||
    action.ocean !== undefined ||
    action.tile !== undefined ||
    action.colonies?.buildColony !== undefined ||
    action.turmoil?.sendDelegates !== undefined ||
    action.moon?.habitatTile !== undefined ||
    action.moon?.mineTile !== undefined ||
    action.moon?.roadTile !== undefined ||
    action.moon?.tile !== undefined ||
    action.underworld?.identify !== undefined ||
    action.underworld?.excavate !== undefined
  ) {
    return false;
  }

  if (hasNegativeUnit(action.stock) || hasNegativeUnit(action.production)) {
    return false;
  }

  // DrawCard object with keep or pay requires a choice/payment
  if (action.drawCard !== undefined && typeof action.drawCard === 'object') {
    if (action.drawCard.keep !== undefined || action.drawCard.pay === true) {
      return false;
    }
  }

  // addResourcesToAnyCard is only single-choice when at most 1 matching card exists in tableau
  if (action.addResourcesToAnyCard !== undefined) {
    if (Array.isArray(action.addResourcesToAnyCard)) {
      return false;
    }
    const targetType = action.addResourcesToAnyCard.type;
    if (targetType !== undefined) {
      const targets = player.getResourceCards(targetType);
      if (targets.length > 1) {
        return false;
      }
    } else {
      return false;
    }
  }

  // Must have at least one positive automatic effect
  const hasPositiveEffect =
    action.drawCard !== undefined ||
    action.addResources !== undefined ||
    action.addResourcesToAnyCard !== undefined ||
    action.stock !== undefined ||
    action.production !== undefined ||
    action.tr !== undefined ||
    action.global !== undefined ||
    action.moon?.habitatRate !== undefined ||
    action.moon?.miningRate !== undefined ||
    action.moon?.logisticRate !== undefined ||
    action.underworld?.corruption !== undefined;

  return hasPositiveEffect;
}

/** Return all played blue Action cards on the player's tableau eligible for the Auto-Action toggle. */
export function getAutoActEligibleCards(player: IPlayer): CardName[] {
  const eligible: CardName[] = [];
  for (const card of player.tableau) {
    if (isIActionCard(card) && isCardAutoActEligible(card, player)) {
      eligible.push(card.name);
    }
  }
  return eligible;
}

/**
 * Automatically trigger all enabled, eligible Auto-Action cards at the start of
 * the player's turn (once per generation, before normal action-phase input).
 */
export function runAutoActionCardsAtTurnStart(game: IGame, player: IPlayer): number {
  const enabled = player.roguelikeData?.autoActionCards;
  if (!enabled || enabled.length === 0) {
    return 0;
  }

  let triggered = 0;
  for (const cardName of enabled) {
    if (player.actionsThisGeneration.has(cardName)) {
      continue;
    }
    const card = player.tableau.get(cardName);
    if (!card || !isIActionCard(card)) {
      continue;
    }
    if (!isCardAutoActEligible(card, player) || !card.canAct(player)) {
      continue;
    }

    game.log('⚡ Auto-Action: ${0} used ${1}', (b) => b.player(player).card(card));
    const input = card.action(player);
    if (input !== undefined) {
      player.defer(input);
    }
    player.actionsThisGeneration.add(card.name);
    triggered++;
  }

  return triggered;
}
