import {Game} from '../Game';
import {Player} from '../Player';
import {IPlayer} from '../IPlayer';
import {IGame} from '../IGame';
import {PlayerInput} from '../PlayerInput';
import {OrOptions} from '../inputs/OrOptions';
import {AndOptions} from '../inputs/AndOptions';
import {SelectInitialCards} from '../inputs/SelectInitialCards';
import {SelectOption} from '../inputs/SelectOption';
import {SelectCard} from '../inputs/SelectCard';
import {SelectProjectCardToPlay} from '../inputs/SelectProjectCardToPlay';
import {SelectStandardProjectToPlay} from '../inputs/SelectStandardProjectToPlay';
import {SelectSpace} from '../inputs/SelectSpace';
import {SelectPayment} from '../inputs/SelectPayment';
import {SelectAmount} from '../inputs/SelectAmount';
import {SelectPlayer} from '../inputs/SelectPlayer';
import {SelectColony} from '../inputs/SelectColony';
import {SelectParty} from '../inputs/SelectParty';
import {SelectDelegate} from '../inputs/SelectDelegate';
import {SelectProductionToLose} from '../inputs/SelectProductionToLose';
import {SelectResource} from '../inputs/SelectResource';
import {SelectResources} from '../inputs/SelectResources';
import {SelectGlobalEvent} from '../inputs/SelectGlobalEvent';
import {ShiftAresGlobalParameters} from '../inputs/ShiftAresGlobalParameters';
import {InputResponse} from '../../common/inputs/InputResponse';
import {Payment} from '../../common/inputs/Payment';
import {SpendableResource} from '../../common/inputs/Spendable';
import {Units} from '../../common/Units';
import {Phase} from '../../common/Phase';
import {BoardName} from '../../common/boards/BoardName';
import {CardName} from '../../common/cards/CardName';
import {Tag} from '../../common/cards/Tag';
import {StrongRandom} from '../../common/utils/Random';
import {safeCast, isGameId, isPlayerId, isSpectatorId, SpaceId} from '../../common/Types';
import {isIProjectCard} from '../cards/IProjectCard';
import {buildRoguelikeGameOptions, pickRandomRoguelikeBoard, getRoguelikeSettings} from './RoguelikeGameSetup';
import {
  buyBlackMarketOffer,
  rerollBlackMarket,
  rerollPendingRelicDraft,
  resolvePendingContractDraft,
  resolvePendingRelicDraft,
  resolvePendingRunEvent,
} from './RunModifiers';
import {RELIC_RARITY_ORDER, getRunRelic} from '../../common/roguelike/RunRelics';
import {getRunContract} from '../../common/roguelike/RunContracts';
import {RunProtocolId, computeProtocolEffects} from '../../common/roguelike/RunProtocols';
import {CardEdition} from '../../common/roguelike/CardEditions';
import {ProfileManager} from './ProfileManager';
import {RunXPSummary} from '../../common/roguelike/XPReward';
import {getLevel} from '../../common/roguelike/Leveling';
import {UPGRADE_TREE, canUnlockNode, UpgradeNode} from '../../common/roguelike/UpgradeNode';
import {ASCENSION_TREE, canUnlockAscensionNode, computeAscensionEffects, AscensionNode} from '../../common/roguelike/AscensionTree';
import {
  RoguelikeProfile,
  canAscend,
  getAvailableAscensionPoints,
  getAvailableUpgradePoints,
  getPendingAscensionPoints,
  isAscensionTreeAvailable,
} from '../../common/roguelike/Profile';
import {getCardUpgradesForType, canPurchaseCardUpgrade} from '../../common/roguelike/CardUpgrade';
import {newCard} from '../createCard';

export type PlaytestPersona = 'terraformer' | 'engine' | 'balanced';

export interface SimulatedRunResult {
  seed: number;
  board: BoardName;
  corporation: string;
  won: boolean;
  fullTerraformWin: boolean;
  finalTR: number;
  finalVP: number;
  startingTR: number;
  generations: number;
  maxGenerations: number;
  cardsPlayed: number;
  tilesPlaced: number;
  xpEarned: number;
  profileLevelBefore: number;
  profileLevelAfter: number;
  ascensionCount: number;
  actionsTaken: number;
  stalled: boolean;
  chosenRelics: string[];
  completedContracts: number;
  totalContracts: number;
  protocolHeat: number;
  eventsCompleted: number;
  blackMarketBuys: number;
  cardEditionsCount: number;
  xpSummary?: RunXPSummary;
}

const PASS_TEXT_RE = /\bpass\b/i;
const SELL_PATENTS_RE = /sell patents/i;
const DO_NOTHING_RE = /do nothing|skip|nothing/i;

function titleToString(title: unknown): string {
  if (typeof title === 'string') {
    return title;
  }
  if (title && typeof title === 'object' && 'message' in title && typeof (title as {message: unknown}).message === 'string') {
    return (title as {message: string}).message;
  }
  return '';
}

function buildSmartPayment(
  player: IPlayer,
  amount: number,
  options: {
    steel?: boolean;
    titanium?: boolean;
    heat?: boolean;
    seeds?: boolean;
    auroraiData?: boolean;
    floaters?: boolean;
    microbes?: boolean;
    lunaTradeFederationTitanium?: boolean;
    graphene?: boolean;
    kuiperAsteroids?: boolean;
    spireScience?: boolean;
  },
  reserve?: Units,
): Payment {
  const payment = {...Payment.EMPTY};
  let remaining = Math.max(0, amount);
  const availSteel = Math.max(0, player.steel - (reserve?.steel ?? 0));
  const availTitanium = Math.max(0, player.titanium - (reserve?.titanium ?? 0));
  const availMc = Math.max(0, player.megaCredits - (reserve?.megacredits ?? 0));
  const availHeat = Math.max(0, player.availableHeat() - (reserve?.heat ?? 0));

  const spend = (key: SpendableResource, available: number, unitValue: number) => {
    if (remaining <= 0 || available <= 0 || unitValue <= 0) {
      return;
    }
    const maxNeeded = Math.floor(remaining / unitValue);
    const used = Math.min(available, maxNeeded);
    if (used > 0) {
      payment[key] = used;
      remaining -= used * unitValue;
    }
  };

  if (options.floaters) {
    spend('floaters', player.getSpendable('floaters'), 3);
  }
  if (options.microbes) {
    spend('microbes', player.getSpendable('microbes'), 2);
  }
  if (options.seeds) {
    spend('seeds', player.getSpendable('seeds'), 5);
  }
  if (options.graphene) {
    spend('graphene', player.getSpendable('graphene'), 4);
  }
  if (options.kuiperAsteroids) {
    spend('kuiperAsteroids', player.getSpendable('kuiperAsteroids'), 1);
  }
  if (options.titanium) {
    spend('titanium', availTitanium, player.getTitaniumValue());
  }
  if (options.steel) {
    spend('steel', availSteel, player.getSteelValue());
  }
  if (options.lunaTradeFederationTitanium && !options.titanium) {
    spend('titanium', availTitanium, Math.max(1, player.getTitaniumValue() - 1));
  }
  if (options.auroraiData) {
    spend('auroraiData', player.getSpendable('auroraiData'), 1);
  }
  if (options.spireScience) {
    spend('spireScience', player.getSpendable('spireScience'), 2);
  }

  // Pay with M€ first before heat (unless Helion needs heat to cover)
  const mcUsed = Math.min(availMc, remaining);
  payment.megacredits = mcUsed;
  remaining -= mcUsed;

  if (remaining > 0 && options.heat) {
    const heatUsed = Math.min(availHeat, remaining);
    payment.heat = heatUsed;
    remaining -= heatUsed;
  }

  // If still short by 1-2 due to floor rounding on steel/titanium, spend 1 extra resource
  if (remaining > 0 && options.steel && availSteel > payment.steel) {
    payment.steel += 1;
    remaining = Math.max(0, remaining - player.getSteelValue());
  }
  if (remaining > 0 && options.titanium && availTitanium > payment.titanium) {
    payment.titanium += 1;
    remaining = Math.max(0, remaining - player.getTitaniumValue());
  }

  return payment;
}

function asNumber(value: unknown): number {
  return typeof value === 'number' ? value : 0;
}

function scoreCardForPlay(cardName: CardName, player: IPlayer, game: IGame, persona: PlaytestPersona): number {
  const card = newCard(cardName);
  const cost = isIProjectCard(card) ? player.getCardCost(card) : (card.cost ?? 0);
  const gensLeft = Math.max(1, (getRoguelikeSettings(game.gameOptions.roguelikeProfileId ?? '')?.totalGenerations ?? 14) - game.generation + 1);

  let trGain = 0;
  let prodValue = 0;
  let drawValue = 0;
  if (card.behavior) {
    const b = card.behavior;
    if (b.tr) {
      trGain += asNumber(b.tr);
    }
    if (b.global) {
      trGain += asNumber(b.global.temperature) + asNumber(b.global.oxygen) + asNumber(b.global.venus);
    }
    if (b.ocean) {
      trGain += typeof b.ocean === 'number' ? b.ocean : 1;
    }
    if (b.greenery) {
      trGain += 1;
    }
    if (b.production) {
      const p = b.production;
      prodValue =
        asNumber(p.megacredits) * 1.1 +
        asNumber(p.steel) * 1.7 +
        asNumber(p.titanium) * 2.4 +
        asNumber(p.plants) * 2.8 +
        asNumber(p.energy) * 1.6 +
        asNumber(p.heat) * 2.2;
    }
    if (b.drawCard) {
      drawValue = (typeof b.drawCard === 'number' ? b.drawCard : 1) * 3.5;
    }
  }

  // In Solo TR63 mode, 1 TR via Asteroid/Buffer Gas costs ~14-16 M€.
  // Cards that give TR cheaper than 16 M€/TR or strong early production beat standard projects.
  const effectiveCost = Math.max(
    0,
    cost -
    (card.tags.includes(Tag.BUILDING) ? Math.min(cost, player.steel * player.getSteelValue()) * 0.4 : 0) -
    (card.tags.includes(Tag.SPACE) ? Math.min(cost, player.titanium * player.getTitaniumValue()) * 0.4 : 0),
  );

  const trValue = trGain * (persona === 'terraformer' ? 22 : 18);
  const prodHorizon = Math.max(0, gensLeft - 1) * (persona === 'engine' ? 1.3 : persona === 'balanced' ? 1.0 : 0.85);
  const vpValue = card.victoryPoints !== undefined ?
    (typeof card.victoryPoints === 'number' ? card.victoryPoints : 2) * (persona === 'engine' ? 2.5 : 0.8) :
    0;

  // Factor Balatro-style Card Editions (Overclocked is already reflected in player.getCardCost)
  const edition = player.roguelikeData?.cardEditions?.[cardName];
  let editionBonus = 0;
  let behaviorMultiplier = 1;
  if (edition === CardEdition.GILDED) {
    editionBonus += 6;
  } else if (edition === CardEdition.TERRA_CHARGED) {
    editionBonus += persona === 'terraformer' ? 22 : 18;
  } else if (edition === CardEdition.ECHO) {
    behaviorMultiplier = 2;
  } else if (edition === CardEdition.VINTAGE) {
    const sellBonus = player.roguelikeData?.cardSellValueBonus?.[cardName] ?? 3;
    // Prefer holding & selling high-value Vintage cards rather than playing them cheaply
    editionBonus -= (1 + sellBonus) * 1.15;
  }

  return (trValue + prodValue * prodHorizon + drawValue) * behaviorMultiplier + vpValue + editionBonus - effectiveCost;
}

function chooseSpace(spaces: ReadonlyArray<{id: SpaceId; bonus: ReadonlyArray<unknown>}>): SpaceId {
  // Prefer spaces with the most placement bonuses (plants, cards, titanium, steel)
  let best = spaces[0];
  let bestScore = -1;
  for (const s of spaces) {
    const score = s.bonus.length;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best.id;
}

function decideInput(
  input: PlayerInput,
  player: IPlayer,
  game: IGame,
  persona: PlaytestPersona,
  maxGenerations: number,
  skipOrIndices: Set<number> = new Set(),
): InputResponse {
  if (input instanceof SelectOption) {
    return {type: 'option'};
  }

  if (input instanceof SelectInitialCards) {
    const responses: InputResponse[] = [];
    let budget = player.megaCredits + (player.roguelikeData?.startingMCBonus ?? 0);
    let corpCardCostBonus = 0;

    for (const opt of input.options) {
      if (opt instanceof SelectCard) {
        const title = titleToString(opt.title).toLowerCase();
        if (title.includes('corporation')) {
          // Pick corporation with best starting M€ + production feel
          let best = opt.cards[0];
          let bestScore = -Infinity;
          for (const c of opt.cards) {
            const cardObj = c as {name: CardName; startingMegaCredits?: number};
            const mc = cardObj.startingMegaCredits ?? 35;
            const bonus = ProfileManager.getInstance().getCardStartingMegaCreditsBonus(
              game.gameOptions.roguelikeProfileId ?? '',
              cardObj.name,
            );
            const s = mc + bonus;
            if (s > bestScore) {
              bestScore = s;
              best = c;
              corpCardCostBonus = mc + bonus;
            }
          }
          budget = corpCardCostBonus + (player.roguelikeData?.startingMCBonus ?? 0);
          responses.push({type: 'card', cards: [best.name]});
        } else if (title.includes('prelude')) {
          const min = opt.config.min ?? 0;
          const max = opt.config.max ?? min;
          const count = Math.min(opt.cards.length, max);
          const ranked = [...opt.cards]
            .sort((a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona))
            .slice(0, count);
          responses.push({type: 'card', cards: ranked.map((c) => c.name)});
        } else {
          // Project cards to buy (keep affordable high-value cards)
          const min = opt.config.min ?? 0;
          const max = opt.config.max ?? opt.cards.length;
          const cardCost = player.cardCost;
          const maxAffordable = cardCost > 0 ? Math.floor(Math.max(0, budget - 10) / cardCost) : max;
          const targetBuy = Math.min(max, Math.max(min, Math.min(maxAffordable, persona === 'engine' ? 5 : 4)));
          const ranked = [...opt.cards]
            .sort((a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona));
          const picked: CardName[] = [];
          for (const c of ranked) {
            if (picked.length >= targetBuy) {
              break;
            }
            const score = scoreCardForPlay(c.name, player, game, persona);
            if (picked.length < min || score > 6) {
              picked.push(c.name);
            }
          }
          responses.push({type: 'card', cards: picked});
        }
      } else {
        responses.push(decideInput(opt, player, game, persona, maxGenerations));
      }
    }
    return {type: 'initialCards', responses};
  }

  if (input instanceof SelectProjectCardToPlay) {
    const enabledCards = input.cards.filter((_c, idx) => input.config?.enabled?.[idx] !== false);
    const ranked = [...enabledCards]
      .sort((a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona));
    const chosen = ranked[0] ?? input.cards[0];
    const details = input.extras.get(chosen.name);
    const reserve = details?.reserveUnits;
    const cost = details?.overriddenCost ?? player.getCardCost(chosen);
    const payment = buildSmartPayment(player, cost, {
      steel: chosen.tags.includes(Tag.BUILDING),
      titanium: chosen.tags.includes(Tag.SPACE),
      heat: player.canUseHeatAsMegaCredits,
      lunaTradeFederationTitanium: player.canUseTitaniumAsMegacredits,
    }, reserve);
    return {type: 'projectCard', card: chosen.name, payment};
  }

  if (input instanceof SelectStandardProjectToPlay) {
    const enabled = input.cards.filter((_c, idx) => input.config?.enabled?.[idx] !== false);
    const nonSell = enabled.filter((c) => !SELL_PATENTS_RE.test(c.name));
    const pool = nonSell.length > 0 ? nonSell : enabled;
    const priorityOrder: string[] = [
      CardName.ASTEROID_STANDARD_PROJECT,
      CardName.BUFFER_GAS_STANDARD_PROJECT,
      CardName.AQUIFER_STANDARD_PROJECT,
      CardName.GREENERY_STANDARD_PROJECT,
      CardName.AIR_SCRAPPING_STANDARD_PROJECT,
      CardName.POWER_PLANT_STANDARD_PROJECT,
    ];
    let pick = pool[0];
    for (const preferred of priorityOrder) {
      const found = pool.find((c) => c.name === preferred);
      if (found) {
        pick = found;
        break;
      }
    }
    const details = input.extras.get(pick.name);
    const cost = details?.overriddenCost ?? pick.getAdjustedCost(player);
    const canPayWith = pick.canPayWith(player);
    const payment = buildSmartPayment(player, cost, {
      steel: canPayWith.steel,
      titanium: canPayWith.titanium,
      heat: player.canUseHeatAsMegaCredits,
      lunaTradeFederationTitanium: player.canUseTitaniumAsMegacredits,
      seeds: canPayWith.seeds,
    }, details?.reserveUnits);
    return {type: 'projectCard', card: pick.name, payment};
  }

  if (input instanceof SelectCard) {
    const enabledCards = input.cards.filter((_c, idx) => input.config?.enabled?.[idx] !== false);
    const min = input.config?.min ?? 1;
    const max = input.config?.max ?? enabledCards.length;
    const title = titleToString(input.title).toLowerCase();

    // Research phase card buying (Select cards to buy into hand)
    if (input.config?.selectBlueCardAction !== true && (title.includes('buy') || title.includes('keep')) && min === 0) {
      const gensLeft = Math.max(1, maxGenerations - game.generation + 1);
      const maxBuy = Math.min(
        max,
        player.cardCost > 0 ? Math.floor(Math.max(0, player.megaCredits - 6) / player.cardCost) : max,
        gensLeft <= 1 ? 1 : 3,
      );
      const ranked = [...enabledCards]
        .sort((a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona));
      const picked: CardName[] = [];
      for (const c of ranked) {
        if (picked.length >= maxBuy) {
          break;
        }
        const s = scoreCardForPlay(c.name, player, game, persona);
        if (s > (gensLeft <= 2 ? 12 : 7)) {
          picked.push(c.name);
        }
      }
      return {type: 'card', cards: picked};
    }

    // Sell Patents: cash in appreciated Vintage cards (bonus >= 6 M€ or final generation)
    if (title.includes('sell patents')) {
      const gensLeft = Math.max(1, maxGenerations - game.generation + 1);
      const bonusMap = player.roguelikeData?.cardSellValueBonus;
      const vintageToSell = enabledCards.filter((c) => {
        const bonus = bonusMap?.[c.name] ?? 0;
        return bonus >= 6 || (gensLeft <= 1 && bonus > 0);
      });
      if (vintageToSell.length > 0) {
        return {type: 'card', cards: vintageToSell.slice(0, max).map((c) => c.name)};
      }
    }

    const count = Math.min(enabledCards.length, Math.max(min, Math.min(max, 1)));
    const ranked = [...enabledCards]
      .sort((a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona));
    return {type: 'card', cards: ranked.slice(0, count).map((c) => c.name)};
  }

  if (input instanceof SelectSpace) {
    return {type: 'space', spaceId: chooseSpace(input.spaces)};
  }

  if (input instanceof SelectPayment) {
    const payment = buildSmartPayment(player, input.amount, input.paymentOptions);
    return {type: 'payment', payment};
  }

  if (input instanceof SelectAmount) {
    return {type: 'amount', amount: input.min};
  }

  if (input instanceof SelectPlayer) {
    return {type: 'player', player: input.players[0].color};
  }

  if (input instanceof SelectColony) {
    return {type: 'colony', colonyName: input.colonies[0].name};
  }

  if (input instanceof SelectParty) {
    return {type: 'party', partyName: input.parties[0]};
  }

  if (input instanceof SelectDelegate) {
    const first = input.players[0];
    return {type: 'delegate', player: first === 'NEUTRAL' ? 'NEUTRAL' : first.color};
  }

  if (input instanceof SelectProductionToLose) {
    const units = {...Units.EMPTY};
    let rem = input.unitsToLose;
    const order: Array<keyof Units> = ['heat', 'energy', 'megacredits', 'steel', 'plants', 'titanium'];
    for (const k of order) {
      if (rem <= 0) {
        break;
      }
      const minFloor = k === 'megacredits' ? -5 : 0;
      const avail = Math.max(0, player.production[k] - minFloor);
      const take = Math.min(avail, rem);
      units[k] = take;
      rem -= take;
    }
    return {type: 'productionToLose', units};
  }

  if (input instanceof SelectResource) {
    return {type: 'resource', resource: input.include[0] ?? 'megacredits'};
  }

  if (input instanceof SelectResources) {
    const units = {...Units.EMPTY};
    units.megacredits = input.count;
    return {type: 'resources', units};
  }

  if (input instanceof SelectGlobalEvent) {
    return {type: 'globalEvent', globalEventName: input.globalEvents[0].name};
  }

  if (input instanceof ShiftAresGlobalParameters) {
    return {
      type: 'aresGlobalParameters',
      response: {lowOceanDelta: 0, highOceanDelta: 0, temperatureDelta: 0, oxygenDelta: 0},
    };
  }

  if (input instanceof AndOptions) {
    return {
      type: 'and',
      responses: input.options.map((opt) => decideInput(opt, player, game, persona, maxGenerations)),
    };
  }

  if (input instanceof OrOptions) {
    const title = titleToString(input.title).toLowerCase();
    const isActionPhase = title.includes('take your') || title.includes('next action');
    const gensLeft = Math.max(1, maxGenerations - game.generation + 1);

    let bestIndex = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < input.options.length; i++) {
      if (skipOrIndices.has(i)) {
        continue;
      }
      const opt = input.options[i];
      const optTitle = titleToString(opt.title).toLowerCase();
      let score = 0;

      if (isActionPhase) {
        if (PASS_TEXT_RE.test(optTitle)) {
          score = 1; // Baseline: pass if no productive action scores > 1
        } else if (SELL_PATENTS_RE.test(optTitle)) {
          score = -50; // Never sell cards in hand unless forced
        } else if (optTitle.includes('convert') && optTitle.includes('plant')) {
          score = 85;
        } else if (optTitle.includes('convert') && optTitle.includes('heat')) {
          score = opt.warning === 'maxtemp' ? -10 : 82;
        } else if (opt instanceof SelectProjectCardToPlay) {
          const enabled = opt.cards.filter((_c, idx) => opt.config?.enabled?.[idx] !== false);
          if (enabled.length === 0) {
            score = -100;
          } else {
            const topCardScore = Math.max(...enabled.map((c) => scoreCardForPlay(c.name, player, game, persona)));
            score = 45 + topCardScore;
          }
        } else if (opt instanceof SelectCard && optTitle.includes('action from a played card')) {
          score = 72;
        } else if (optTitle.includes('trade with a colony')) {
          score = 68;
        } else if (opt instanceof SelectStandardProjectToPlay) {
          const enabled = opt.cards.filter((_c, idx) => opt.config?.enabled?.[idx] !== false);
          const nonSell = enabled.filter((c) => !SELL_PATENTS_RE.test(c.name));
          if (nonSell.length === 0) {
            score = -50;
          } else {
            const hasTrProject = nonSell.some((c) =>
              c.name === CardName.GREENERY_STANDARD_PROJECT ||
              c.name === CardName.AQUIFER_STANDARD_PROJECT ||
              c.name === CardName.ASTEROID_STANDARD_PROJECT ||
              c.name === CardName.BUFFER_GAS_STANDARD_PROJECT,
            );
            if (hasTrProject && (gensLeft <= 5 || player.megaCredits >= 16 || persona === 'terraformer')) {
              score = 52;
            } else {
              score = -5;
            }
          }
        } else if (optTitle.includes('delegate')) {
          score = 30;
        } else {
          score = 15;
        }
      } else if (title.includes('orbital supply drop') || title.includes('relic')) {
        // Score mid-run relics by persona preference
        score = 20;
        if (persona === 'terraformer' && (optTitle.includes('tr') || optTitle.includes('temp') || optTitle.includes('oxygen') || optTitle.includes('ocean'))) {
          score += 25;
        }
        if (persona === 'engine' && (optTitle.includes('prod') || optTitle.includes('draw') || optTitle.includes('m€'))) {
          score += 20;
        }
        if (optTitle.includes('grant') || optTitle.includes('charter') || optTitle.includes('overclock')) {
          score += 10;
        }
      } else {
        // Generic OrOptions (card choice, bonus choice, WGT, etc.)
        score = DO_NOTHING_RE.test(optTitle) ? 0 : 10 - i * 0.1;
        if (optTitle.includes('temperature') || optTitle.includes('oxygen') || optTitle.includes('ocean')) {
          score += 15;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    if (bestIndex < 0) {
      bestIndex = 0;
    }

    return {
      type: 'or',
      index: bestIndex,
      response: decideInput(input.options[bestIndex], player, game, persona, maxGenerations),
    };
  }

  return {type: 'option'};
}

/**
 * Choose opt-in Mission Protocols for a simulated run once asc_mission_protocols is unlocked.
 * Scales Heat progressively with Ascension depth so deep careers test high-Heat risk/reward.
 */
function chooseProtocolsForRun(profile: RoguelikeProfile, persona: PlaytestPersona): RunProtocolId[] {
  const ascEffects = computeAscensionEffects(profile.ascensionTree?.unlockedNodes ?? []);
  if (!ascEffects.missionProtocolsUnlocked) {
    return [];
  }
  const discovered = profile.discoveredProtocols ?? [];
  if (discovered.length === 0) {
    return [];
  }
  const asc = profile.ascensionCount ?? 0;
  const rebuiltUpgrades = profile.upgradeTree.unlockedNodes.length;
  const maxProtocols = rebuiltUpgrades < 3 ? 1 : asc >= 5 ? 3 : asc >= 2 ? 2 : 1;
  const preferenceOrder: RunProtocolId[] = persona === 'terraformer' ?
    ['protocol_austerity', 'protocol_thin_atmosphere', 'protocol_ironman_draft', 'protocol_solar_storm', 'protocol_compressed_orbit'] :
    ['protocol_austerity', 'protocol_ironman_draft', 'protocol_thin_atmosphere', 'protocol_solar_storm', 'protocol_compressed_orbit'];
  const picked: RunProtocolId[] = [];
  for (const id of preferenceOrder) {
    if (picked.length >= maxProtocols) {
      break;
    }
    if (discovered.includes(id)) {
      picked.push(id);
    }
  }
  return picked;
}

/**
 * Strategically shop the Mid-Run Orbital Black Market when docked and affordable.
 * Returns the number of items purchased during this visit.
 */
function maybeShopBlackMarket(
  game: IGame,
  player: IPlayer,
  persona: PlaytestPersona,
  maxGenerations: number,
): number {
  const market = player.roguelikeData?.blackMarket;
  if (!market || game.phase !== Phase.ACTION) {
    return 0;
  }
  let buys = 0;
  const gensLeft = Math.max(1, maxGenerations - game.generation + 1);

  const tryShopPass = (): boolean => {
    let boughtAny = false;
    for (const offer of market.offers) {
      if (offer.sold || player.megaCredits < offer.cost) {
        continue;
      }
      if (offer.kind === 'mystery_relic_crate') {
        if (!player.roguelikeData?.pendingRelicDraft && player.megaCredits >= offer.cost + 4) {
          const res = buyBlackMarketOffer(game, player, offer.id);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
        continue;
      }
      if (offer.kind === 'illegal_thermal_vent' && game.getTemperature() < game.max.temperature) {
        if (gensLeft <= 5 || persona === 'terraformer' || player.megaCredits >= offer.cost + 8) {
          const res = buyBlackMarketOffer(game, player, offer.id);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
        continue;
      }
      if (offer.kind === 'black_market_aquifer' && game.canAddOcean()) {
        if (gensLeft <= 5 || persona === 'terraformer' || player.megaCredits >= offer.cost + 8) {
          const res = buyBlackMarketOffer(game, player, offer.id);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
        continue;
      }
      if ((offer.kind === 'syndicate_foundry' || offer.kind === 'smuggler_titanium') && gensLeft >= 4) {
        if (player.megaCredits >= offer.cost + 4) {
          const res = buyBlackMarketOffer(game, player, offer.id);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
        continue;
      }
      if (offer.kind === 'loaded_dice' && gensLeft >= 4 && player.megaCredits >= offer.cost + 8) {
        const res = buyBlackMarketOffer(game, player, offer.id);
        if (!('error' in res)) {
          buys++;
          boughtAny = true;
        }
        continue;
      }
      if (offer.kind === 'smuggled_blueprints' && gensLeft >= 3 && player.megaCredits >= offer.cost + 6) {
        const res = buyBlackMarketOffer(game, player, offer.id);
        if (!('error' in res)) {
          buys++;
          boughtAny = true;
        }
        continue;
      }
      if (offer.kind === 'scrap_and_draw' && player.cardsInHand.length > 0 && gensLeft >= 2) {
        const bonusMap = player.roguelikeData?.cardSellValueBonus;
        const vintageTarget = player.cardsInHand.find((c) => (bonusMap?.[c.name] ?? 0) >= 4);
        const worstTarget = [...player.cardsInHand].sort(
          (a, b) => scoreCardForPlay(a.name, player, game, persona) - scoreCardForPlay(b.name, player, game, persona),
        )[0];
        const target = vintageTarget ?? (worstTarget && scoreCardForPlay(worstTarget.name, player, game, persona) < -4 ? worstTarget : undefined);
        if (target) {
          const res = buyBlackMarketOffer(game, player, offer.id, target.name);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
        continue;
      }
      if (offer.forgeEdition && player.cardsInHand.length > 0 && player.megaCredits >= offer.cost + 6) {
        const editions = player.roguelikeData?.cardEditions ?? {};
        const unedited = player.cardsInHand.filter((c) => !editions[c.name]);
        if (unedited.length > 0) {
          const sorted = [...unedited].sort(
            (a, b) => scoreCardForPlay(b.name, player, game, persona) - scoreCardForPlay(a.name, player, game, persona),
          );
          const target = offer.forgeEdition === CardEdition.VINTAGE ? sorted[sorted.length - 1] : sorted[0];
          const res = buyBlackMarketOffer(game, player, offer.id, target.name);
          if (!('error' in res)) {
            buys++;
            boughtAny = true;
          }
        }
      }
    }
    return boughtAny;
  };

  tryShopPass();
  if (market.rerollCount === 0 && gensLeft >= 2 && player.megaCredits >= market.rerollCost + 24) {
    const reroll = rerollBlackMarket(game, player);
    if (!('error' in reroll)) {
      tryShopPass();
    }
  }
  return buys;
}

/**
 * Run a single complete headless solo roguelike game for a given profile and seed.
 */
export function simulateSingleRun(options: {
  profileId: string;
  seed: number;
  persona?: PlaytestPersona;
  boardName?: BoardName;
  maxSteps?: number;
  protocols?: ReadonlyArray<RunProtocolId>;
}): SimulatedRunResult {
  const persona = options.persona ?? 'balanced';
  const maxSteps = options.maxSteps ?? 3000;
  const pm = ProfileManager.getInstance();
  const profileBefore = pm.getProfile(options.profileId);
  if (!profileBefore) {
    throw new Error(`Profile not found: ${options.profileId}`);
  }
  const levelBefore = getLevel(profileBefore.totalXP);
  const ascensionBefore = profileBefore.ascensionCount ?? 0;

  const s1 = (options.seed ^ 0x9e3779b9) >>> 0;
  const s2 = Math.imul(options.seed ^ 0x85ebca6b, 2246822519) >>> 0;
  const s3 = Math.imul(options.seed ^ 0xc2b2ae35, 3266489917) >>> 0;
  const s4 = (s1 ^ s2 ^ s3) >>> 0;
  const rng = new StrongRandom(s1, s2, s3, s4);
  for (let w = 0; w < 15; w++) {
    rng.next();
  }
  const boardName = options.boardName ?? pickRandomRoguelikeBoard(rng);
  const activeProtocols = options.protocols ? [...options.protocols] : chooseProtocolsForRun(profileBefore, persona);
  const gameOptions = buildRoguelikeGameOptions(options.profileId, boardName, activeProtocols);
  if (!gameOptions) {
    throw new Error(`Could not build roguelike game options for ${options.profileId}`);
  }
  const settings = getRoguelikeSettings(options.profileId, activeProtocols);
  if (!settings) {
    throw new Error(`Could not load roguelike settings for ${options.profileId}`);
  }

  const gameId = safeCast(`g${options.seed.toString(36).slice(0, 10)}`, isGameId);
  const playerId = safeCast(`p${options.seed.toString(36).slice(0, 10)}`, isPlayerId);
  const spectatorId = safeCast(`s${options.seed.toString(36).slice(0, 10)}`, isSpectatorId);

  const player = new Player(profileBefore.name, 'blue', false, 0, playerId);
  const game = Game.newInstance(gameId, [player], player.id, spectatorId, gameOptions, rng);
  if (player.roguelikeData && activeProtocols.length > 0) {
    player.roguelikeData.activeProtocols = activeProtocols;
  }
  const startingTR = player.terraformRating;

  let steps = 0;
  let stalled = false;
  let blackMarketBuys = 0;
  let lastMarketShopGen = 0;

  while (game.phase !== Phase.END && steps < maxSteps) {
    if (player.roguelikeData?.pendingContractDraft) {
      const draft = player.roguelikeData.pendingContractDraft;
      const best = [...draft.choices].sort((a, b) => {
        const ca = getRunContract(a);
        const cb = getRunContract(b);
        return (cb?.xpBonus ?? 0) - (ca?.xpBonus ?? 0);
      })[0];
      if (best) {
        resolvePendingContractDraft(game, player, draft.id, best);
      }
    }
    if (player.roguelikeData?.pendingEvent) {
      const ev = player.roguelikeData.pendingEvent;
      // Realistic human minigame scores per event type + hidden relic discovery chance
      const simScore = ev.type === 'mars_defense' ?
        700 + game.rng.nextInt(1500) :
        ev.type === 'solar_flare' ?
          600 + game.rng.nextInt(1300) :
          500 + game.rng.nextInt(1100);
      const relicFound = Boolean(ev.hasHiddenRelic && game.rng.next() < 0.65);
      resolvePendingRunEvent(game, player, ev.id, simScore, relicFound);
    }
    if (player.roguelikeData?.pendingRelicDraft) {
      let draft = player.roguelikeData.pendingRelicDraft;
      const allCommon = draft.choices.every((id) => getRunRelic(id)?.rarity === 'common');
      const rerollCost = draft.rerollCost ?? 6;
      if (allCommon && (draft.rerollCount ?? 0) === 0 && player.megaCredits >= rerollCost + 14) {
        const rerolled = rerollPendingRelicDraft(game, player, draft.id);
        if (!('error' in rerolled)) {
          draft = rerolled.draft;
        }
      }
      const best = [...draft.choices].sort((a, b) => {
        const ra = getRunRelic(a);
        const rb = getRunRelic(b);
        return (rb ? RELIC_RARITY_ORDER.indexOf(rb.rarity) : -1) - (ra ? RELIC_RARITY_ORDER.indexOf(ra.rarity) : -1);
      })[0];
      if (best) {
        resolvePendingRelicDraft(player, draft.id, best);
        if (game.deferredActions.length > 0) {
          game.deferredActions.runAllFor(player, () => {
            if (!player.getWaitingFor()) {
              player.takeAction();
            }
          });
        }
      }
    }
    if (
      game.phase === Phase.ACTION &&
      player.roguelikeData?.blackMarket &&
      lastMarketShopGen !== game.generation
    ) {
      lastMarketShopGen = game.generation;
      blackMarketBuys += maybeShopBlackMarket(game, player, persona, settings.totalGenerations);
      if (game.deferredActions.length > 0) {
        game.deferredActions.runAllFor(player, () => {
          if (!player.getWaitingFor()) {
            player.takeAction();
          }
        });
      }
    }
    const waiting = player.getWaitingFor();
    if (!waiting) {
      stalled = true;
      break;
    }
    steps++;

    let succeeded = false;
    const skipOr = new Set<number>();

    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        const response = decideInput(waiting, player, game, persona, settings.totalGenerations, skipOr);
        player.process(response);
        succeeded = true;
        break;
      } catch {
        if (waiting instanceof OrOptions) {
          // Exclude the index that threw and retry next best option
          const last = decideInput(waiting, player, game, persona, settings.totalGenerations, skipOr);
          if (last.type === 'or') {
            skipOr.add(last.index);
            continue;
          }
        }
        break;
      }
    }

    if (!succeeded) {
      // Ultimate fallback: if OrOptions has a Pass/Do-nothing option, force it
      if (waiting instanceof OrOptions) {
        const passIdx = waiting.options.findIndex((o) =>
          PASS_TEXT_RE.test(titleToString(o.title)) || DO_NOTHING_RE.test(titleToString(o.title)),
        );
        if (passIdx >= 0) {
          try {
            player.process({type: 'or', index: passIdx, response: {type: 'option'}});
            continue;
          } catch {
            // fall through
          }
        }
      }
      stalled = true;
      break;
    }
  }

  const profileAfter = pm.getProfile(options.profileId) ?? profileBefore;
  const corpName = player.playedCards.asArray().find((c) => c.type === 'corporation')?.name ?? 'None';
  const summary = game.roguelikeXPSummary;
  const completedContracts = player.roguelikeData?.completedContracts?.length ?? 0;
  const totalContracts = player.roguelikeData?.contracts?.length ?? 0;
  const protocolHeat = computeProtocolEffects(activeProtocols).totalHeat;
  const eventsCompleted = player.roguelikeData?.completedEvents?.length ?? 0;
  const cardEditionsCount = Object.keys(player.roguelikeData?.cardEditions ?? {}).length;

  return {
    seed: options.seed,
    board: boardName,
    corporation: corpName,
    won: summary?.runStats.won ?? false,
    fullTerraformWin: summary?.runStats.fullTerraformWin ?? false,
    finalTR: player.terraformRating,
    finalVP: summary?.runStats.finalVP ?? player.getVictoryPoints().total,
    startingTR,
    generations: game.generation,
    maxGenerations: settings.totalGenerations,
    cardsPlayed: summary?.runStats.cardsPlayed ?? player.playedCards.length,
    tilesPlaced: summary?.runStats.tilesPlaced ?? 0,
    xpEarned: summary?.profileXP.total ?? 0,
    profileLevelBefore: levelBefore,
    profileLevelAfter: getLevel(profileAfter.totalXP),
    ascensionCount: ascensionBefore,
    actionsTaken: steps,
    stalled,
    chosenRelics: [...(player.roguelikeData?.chosenRelics ?? [])],
    completedContracts,
    totalContracts,
    protocolHeat,
    eventsCompleted,
    blackMarketBuys,
    cardEditionsCount,
    xpSummary: summary,
  };
}

/**
 * Automatically spend available upgrade points, card upgrade points, and ascension points
 * on a profile between simulated runs.
 */
export function autoInvestProfile(profileId: string, persona: PlaytestPersona): void {
  const pm = ProfileManager.getInstance();

  // 1. Spend main upgrade tree points
  for (let guard = 0; guard < 30; guard++) {
    const profile = pm.getProfile(profileId);
    if (!profile) {
      return;
    }
    const points = getAvailableUpgradePoints(profile);
    const level = getLevel(profile.totalXP);
    const unlocked = new Set(profile.upgradeTree.unlockedNodes);
    const candidates = UPGRADE_TREE.filter((n) =>
      n.cost <= points && canUnlockNode(n.id, unlocked, level),
    );
    if (candidates.length === 0) {
      break;
    }

    const scoreNode = (n: UpgradeNode): number => {
      if (n.id === 'ascension_unlock') {
        return 1000;
      }
      if (n.bonusType === 'generation') {
        return 260;
      }
      if (n.bonusType === 'prelude_slots') {
        return 210;
      }
      if (n.bonusType === 'unlock_black_market') {
        return 205;
      }
      if (n.bonusType === 'starting_tr') {
        return persona === 'terraformer' ? 180 : 145;
      }
      if (n.bonusType === 'luck') {
        return 165 - n.cost * 3;
      }
      if (n.bonusType === 'production_mc' || n.bonusType === 'production_plants' || n.bonusType === 'production_heat') {
        return persona === 'engine' ? 175 : 140;
      }
      if (n.bonusType === 'starting_mc') {
        return 150;
      }
      if (n.bonusType === 'card_draw' || n.bonusType === 'corporation_choices') {
        return 135;
      }
      if (n.bonusType === 'xp_multiplier' || n.bonusType === 'xp_win_bonus' || n.bonusType === 'xp_parameter_bonus') {
        return 130;
      }
      return 60 - n.cost * 5;
    };

    // Smart saving: if Extended Mandate I (generation_1) is unlocked-eligible and within reach, save for it once level >= 4
    const nextGenNode = UPGRADE_TREE.find((n) =>
      n.bonusType === 'generation' && canUnlockNode(n.id, unlocked, level),
    );
    if (nextGenNode && points < nextGenNode.cost && level >= 4 && nextGenNode.cost - points <= 4) {
      // Only buy free ascension_unlock while saving
      const freeAsc = candidates.find((c) => c.id === 'ascension_unlock');
      if (freeAsc) {
        pm.unlockUpgrade(profileId, freeAsc.id);
      }
      break;
    }

    candidates.sort((a, b) => scoreNode(b) - scoreNode(a));
    const res = pm.unlockUpgrade(profileId, candidates[0].id);
    if (!res.success) {
      break;
    }
  }

  // 2. Buy available card upgrades
  const profileForCards = pm.getProfile(profileId);
  if (profileForCards) {
    for (const cp of profileForCards.cardProgress) {
      const card = newCard(cp.cardName as CardName);
      const avail = getCardUpgradesForType(card.type)
        .filter((u) => canPurchaseCardUpgrade(cp.progress, u.id, card.type, card.cost).ok);
      if (avail.length > 0) {
        pm.purchaseCardUpgrade(profileId, cp.cardName as CardName, avail[0].id);
      }
    }
  }

  // 3. Ascend once meaningful ascension points are pending (scaling haul target each cycle
  //    so deeper ascensions save up for 10-28 AP expansions, blueprints, and capstones)
  const profileForAsc = pm.getProfile(profileId);
  const currentAscCount = profileForAsc?.ascensionCount ?? 0;
  const targetAscHaul = Math.min(24, 3 + currentAscCount * 2);
  if (profileForAsc && canAscend(profileForAsc) && getPendingAscensionPoints(profileForAsc) >= targetAscHaul) {
    pm.ascend(profileId);
  }

  // 4. Spend available ascension points
  for (let guard = 0; guard < 20; guard++) {
    const profile = pm.getProfile(profileId);
    if (!profile || !isAscensionTreeAvailable(profile)) {
      break;
    }
    const pts = getAvailableAscensionPoints(profile);
    const unlocked = new Set(profile.ascensionTree.unlockedNodes);
    const candidates = ASCENSION_TREE.filter((n) =>
      n.cost <= pts && canUnlockAscensionNode(n.id, unlocked),
    );
    if (candidates.length === 0) {
      break;
    }
    const scoreAsc = (n: AscensionNode): number => {
      if (n.id === 'asc_freebie') {
        return 500;
      }
      if (n.effects.cardEditionsUnlocked) {
        return 275;
      }
      if (n.effects.missionProtocolsUnlocked) {
        return 270;
      }
      if (n.id === 'asc_cycle_1' || n.id === 'asc_buff_mc') {
        return 265;
      }
      if (n.effects.unlockedCustomCards && n.effects.unlockedCustomCards.length > 0) {
        return 260;
      }
      if (
        n.effects.coloniesExpansionUnlocked ||
        n.effects.venusExpansionUnlocked ||
        n.effects.moonExpansionUnlocked ||
        n.effects.turmoilExpansionUnlocked ||
        n.effects.aresExpansionUnlocked ||
        n.effects.pathfindersExpansionUnlocked
      ) {
        return 245;
      }
      if (n.effects.upgradePointsBonus) {
        return 250;
      }
      if (n.effects.generationBonus && n.effects.generationBonus > 0) {
        return 235;
      }
      if (n.effects.preludeSlotsBonus) {
        return 200;
      }
      if ((n.effects.trBonus ?? 0) > 0) {
        return 240;
      }
      if (n.effects.productionMCBonus) {
        return 210;
      }
      if (n.type === 'buff') {
        return 150 - n.cost;
      }
      return 95 - n.cost;
    };
    candidates.sort((a, b) => scoreAsc(b) - scoreAsc(a));
    const res = pm.unlockAscensionNode(profileId, candidates[0].id);
    if (!res.success) {
      break;
    }
  }
}
