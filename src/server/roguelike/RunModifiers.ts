import {IGame} from '../IGame';
import {IPlayer} from '../IPlayer';
import {ICard} from '../cards/ICard';
import {CardType} from '../../common/cards/CardType';
import {PlaceOceanTile} from '../deferredActions/PlaceOceanTile';
import {Resource} from '../../common/Resource';
import {Tag} from '../../common/cards/Tag';
import {TileType} from '../../common/TileType';
import {getGlobalParameterMaximums} from '../../common/boards/GlobalParameterMaximums';
import {
  BASE_SUPPLY_DROPS,
  MAX_SUPPLY_DROPS,
  PendingRelicDraft,
  RELIC_RARITY_LABELS,
  RunRelicDef,
  RunRelicId,
  getRelicRerollCost,
  getRunRelic,
  getSupplyDropGenerations,
  rollSupplyDropRelics,
} from '../../common/roguelike/RunRelics';
import {computeProtocolEffects} from '../../common/roguelike/RunProtocols';
import {
  CARD_EDITION_META,
  CardEdition,
  VINTAGE_SELL_GROWTH_PER_GEN,
  computeCardEditionChance,
  rollCardEdition,
  rollVintageSellValueBonus,
} from '../../common/roguelike/CardEditions';
import {
  BlackMarketOfferState,
  BlackMarketState,
  createBlackMarketState,
  getBlackMarketRerollCost,
  rollBlackMarketOffers,
} from '../../common/roguelike/BlackMarket';
import {
  BASE_CONTRACT_CHOICES,
  BASE_CONTRACT_SLOTS,
  MAX_CONTRACT_CHOICES,
  MAX_CONTRACT_SLOTS,
  PendingContractDraft,
  RunContractDef,
  RunContractId,
  RunContractMetrics,
  RunContractProgress,
  evaluateAllContracts,
  getRunContract,
  rollContractChoices,
} from '../../common/roguelike/RunContracts';
import {
  ALL_RUN_EVENT_TYPES,
  CompletedRunEvent,
  PendingRunEvent,
  RUN_EVENT_LABELS,
  RunEventReward,
  RunEventType,
  clampMarsDefenseScore,
  computeEffectiveEventChance,
  computeEffectiveEventRewardMultiplier,
  computeHiddenRelicSpawnChance,
  computeMarsDefenseRelicDropChance,
  computeRunEventReward,
  formatRunEventReward,
} from '../../common/roguelike/RunEvents';
import {getRoguelikeSettings, getUnlockedCustomCards} from './RoguelikeGameSetup';
import {ProfileManager} from './ProfileManager';
import {newProjectCard} from '../createCard';

/** Debug override value that hits every Luck cap (Mythic relics, Card Editions, Events, Minigames). */
export const DEBUG_MAX_LUCK = 200;

/** Compute the player's current total Luck (upgrade tree + ascension + protocols + luck relics). */
export function getPlayerTotalLuck(game: IGame, player: IPlayer): number {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  const upgradeLuck = settings?.upgradeBonuses.luckBonus ?? 0;
  const ascLuck = settings?.ascension.effects.luckBonus ?? 0;
  const protocolLuck = computeProtocolEffects(
    game.gameOptions.roguelikeProtocols ?? player.roguelikeData?.activeProtocols,
  ).luckBonus;
  const runLuck = player.roguelikeData?.runLuckBonus ?? 0;
  const normalTotal = Math.max(0, upgradeLuck + ascLuck + protocolLuck + runLuck);
  if (player.roguelikeData?.debugMaxLuck) {
    return Math.max(DEBUG_MAX_LUCK, normalTotal);
  }
  return normalTotal;
}

/** Compute how many Orbital Supply Drops this run gets from base + upgrades + ascension. */
export function getPlayerSupplyDropCount(game: IGame): number {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  const extra = (settings?.upgradeBonuses.supplyDropsBonus ?? 0) + (settings?.ascension.effects.supplyDropsBonus ?? 0);
  return Math.min(MAX_SUPPLY_DROPS, BASE_SUPPLY_DROPS + extra);
}

/** Compute how many Mission Contract slots this run gets from base + upgrades + ascension. */
export function getPlayerContractSlots(game: IGame): number {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  const extra = (settings?.upgradeBonuses.contractSlotsBonus ?? 0) + (settings?.ascension.effects.contractSlotsBonus ?? 0);
  return Math.min(MAX_CONTRACT_SLOTS, BASE_CONTRACT_SLOTS + extra);
}

/** Compute how many Mission Contract choices are offered per draft pick. */
export function getPlayerContractChoices(game: IGame): number {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  const extra = (settings?.upgradeBonuses.contractChoicesBonus ?? 0) + (settings?.ascension.effects.contractChoicesBonus ?? 0);
  return Math.min(MAX_CONTRACT_CHOICES, BASE_CONTRACT_CHOICES + extra);
}

/** Whether the profile has unlocked the Mid-Run Orbital Black Market in the Upgrade Tree. */
export function isBlackMarketUnlocked(game: IGame): boolean {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  return Boolean(settings?.upgradeBonuses.blackMarketUnlocked);
}

/** Whether the profile has unlocked Balatro-style Card Editions in the Ascension Tree. */
export function areCardEditionsUnlocked(game: IGame): boolean {
  const profileId = game.gameOptions.roguelikeProfileId;
  const settings = profileId ? getRoguelikeSettings(profileId) : undefined;
  return Boolean(settings?.ascension.effects.cardEditionsUnlocked);
}

/**
 * Apply the selected Relic effect to the solo player.
 */
export function applyRunRelic(player: IPlayer, relic: RunRelicDef): void {
  const game = player.game;
  if (player.roguelikeData) {
    const list = player.roguelikeData.chosenRelics ?? [];
    if (!list.includes(relic.id)) {
      list.push(relic.id);
    }
    player.roguelikeData.chosenRelics = list;
    if (relic.luckBonus && relic.luckBonus > 0) {
      player.roguelikeData.runLuckBonus = (player.roguelikeData.runLuckBonus ?? 0) + relic.luckBonus;
    }
  }

  const profileId = game.gameOptions.roguelikeProfileId;
  if (profileId) {
    ProfileManager.getInstance().recordDiscoveredRelic(profileId, relic.id);
  }

  game.log('${0} claimed [${1}] Relic: ${2} (${3})', (b) =>
    b.player(player).string(RELIC_RARITY_LABELS[relic.rarity]).string(relic.name).string(relic.description),
  );

  if (relic.unlockedCardName) {
    if (profileId) {
      ProfileManager.getInstance().unlockAscensionCard(profileId, relic.unlockedCardName);
    }
    const card = newProjectCard(relic.unlockedCardName);
    if (card) {
      player.cardsInHand.push(card);
      game.log('${0} added custom blueprint ${1} to hand and unlocked it for this entire Ascension!', (b) =>
        b.player(player).card(card),
      );
    }
    return;
  }

  switch (relic.id) {
  // Common
  case 'relic_orbital_grant':
    player.stock.add(Resource.MEGACREDITS, 12, {log: true});
    break;
  case 'relic_deep_core_drill':
    player.production.add(Resource.STEEL, 1, {log: true});
    player.stock.add(Resource.STEEL, 3, {log: true});
    break;
  case 'relic_thermal_tap':
    player.production.add(Resource.HEAT, 1, {log: true});
    player.stock.add(Resource.HEAT, 4, {log: true});
    break;
  case 'relic_greenery_drop':
    player.stock.add(Resource.PLANTS, 4, {log: true});
    player.production.add(Resource.PLANTS, 1, {log: true});
    break;
  case 'relic_emergency_subsidies':
    player.stock.add(Resource.MEGACREDITS, 8, {log: true});
    player.drawCard(1);
    break;
  case 'relic_surveyor_dice':
    player.stock.add(Resource.MEGACREDITS, 6, {log: true});
    break;
  case 'relic_regolith_smelter':
    player.production.add(Resource.STEEL, 1, {log: true});
    player.production.add(Resource.HEAT, 1, {log: true});
    player.stock.add(Resource.MEGACREDITS, 3, {log: true});
    break;

  // Uncommon
  case 'relic_asteroid_salvage':
    player.production.add(Resource.TITANIUM, 1, {log: true});
    player.stock.add(Resource.TITANIUM, 3, {log: true});
    break;
  case 'relic_survey_drone':
    player.drawCard(2);
    player.stock.add(Resource.MEGACREDITS, 6, {log: true});
    break;
  case 'relic_syndicate_loan':
    player.stock.add(Resource.MEGACREDITS, 22, {log: true});
    player.production.add(Resource.MEGACREDITS, -1, {log: true});
    break;
  case 'relic_bio_catalyst':
    player.production.add(Resource.PLANTS, 2, {log: true});
    player.stock.add(Resource.PLANTS, 2, {log: true});
    break;
  case 'relic_fusion_relay':
    player.production.add(Resource.ENERGY, 2, {log: true});
    player.increaseTerraformRating(1);
    break;
  case 'relic_zero_g_lab':
    player.drawCard(3);
    player.stock.add(Resource.MEGACREDITS, 4, {log: true});
    break;

  // Rare
  case 'relic_terraform_charter':
    player.increaseTerraformRating(2);
    player.stock.add(Resource.MEGACREDITS, 6, {log: true});
    break;
  case 'relic_polar_melt':
    game.increaseTemperature(player, 2);
    break;
  case 'relic_atmo_seeder':
    game.increaseOxygenLevel(player, 2);
    break;
  case 'relic_cryo_drone':
    if (game.canAddOcean()) {
      game.defer(new PlaceOceanTile(player, {title: 'Cryo-Seeding Drone: Place an Ocean tile'}));
    } else {
      player.increaseTerraformRating(2);
    }
    break;
  case 'relic_probability_matrix':
    player.stock.add(Resource.MEGACREDITS, 10, {log: true});
    player.drawCard(1);
    break;

  // Epic
  case 'relic_megacorp_contract':
    player.production.add(Resource.MEGACREDITS, 3, {log: true});
    player.stock.add(Resource.MEGACREDITS, 10, {log: true});
    break;
  case 'relic_nanite_overclock':
    player.production.add(Resource.MEGACREDITS, 2, {log: true});
    player.increaseTerraformRating(1);
    player.drawCard(2);
    break;
  case 'relic_astral_clover':
    player.increaseTerraformRating(1);
    player.stock.add(Resource.MEGACREDITS, 14, {log: true});
    break;

  // Legendary
  case 'relic_olympus_monolith':
    player.increaseTerraformRating(3);
    player.stock.add(Resource.MEGACREDITS, 16, {log: true});
    player.drawCard(2);
    break;
  case 'relic_martian_jackpot':
    player.production.add(Resource.MEGACREDITS, 2, {log: true});
    player.production.add(Resource.STEEL, 2, {log: true});
    player.production.add(Resource.TITANIUM, 2, {log: true});
    player.production.add(Resource.PLANTS, 2, {log: true});
    player.production.add(Resource.ENERGY, 2, {log: true});
    player.production.add(Resource.HEAT, 2, {log: true});
    break;
  case 'relic_cosmic_clover':
    player.increaseTerraformRating(2);
    player.production.add(Resource.MEGACREDITS, 2, {log: true});
    player.drawCard(2);
    break;

  // Mythic
  case 'relic_akashic_archive':
    player.increaseTerraformRating(4);
    player.stock.add(Resource.MEGACREDITS, 25, {log: true});
    player.drawCard(4);
    break;

  // High-Stakes Pact Relics
  case 'relic_pact_obsidian_core':
    player.production.add(Resource.MEGACREDITS, 4, {log: true});
    player.production.add(Resource.TITANIUM, 2, {log: true});
    player.increaseTerraformRating(1);
    if (player.megaCredits > 0) {
      player.stock.deduct(Resource.MEGACREDITS, Math.min(10, player.megaCredits), {log: true});
    }
    break;
  case 'relic_pact_blood_reactor':
    player.production.add(Resource.HEAT, 5, {log: true});
    player.production.add(Resource.PLANTS, 3, {log: true});
    player.decreaseTerraformRating(2);
    break;
  case 'relic_pact_void_engine':
    player.drawCard(5);
    player.stock.add(Resource.MEGACREDITS, 18, {log: true});
    if (player.roguelikeData) {
      player.roguelikeData.cardCostIncrease = (player.roguelikeData.cardCostIncrease ?? 0) + 1;
    }
    break;
  }
}

/**
 * Roll natural Luck-scaled Balatro Card Editions for newly drawn project cards.
 */
export function maybeRollCardEditions(
  player: IPlayer,
  cards: ReadonlyArray<ICard>,
  chanceMultiplier: number = 1,
): void {
  if (!player.roguelikeData || !player.game.gameOptions.roguelikeProfileId || cards.length === 0) {
    return;
  }
  if (!areCardEditionsUnlocked(player.game) && !player.roguelikeData.debugEvents) {
    return;
  }
  const luck = getPlayerTotalLuck(player.game, player);
  const chance = computeCardEditionChance(luck, chanceMultiplier);
  const editions = player.roguelikeData.cardEditions ?? {};
  let changed = false;

  for (const card of cards) {
    if (card.type === CardType.CORPORATION || card.type === CardType.PRELUDE || card.type === CardType.CEO) {
      continue;
    }
    if (editions[card.name]) {
      continue;
    }
    if (player.game.rng.next() < chance) {
      const edition = rollCardEdition((max) => player.game.rng.nextInt(max), luck);
      editions[card.name] = edition;
      changed = true;
      const meta = CARD_EDITION_META[edition];
      if (edition === CardEdition.VINTAGE) {
        const sellBonus = rollVintageSellValueBonus((max) => player.game.rng.nextInt(max), luck);
        const bonusMap = player.roguelikeData.cardSellValueBonus ?? {};
        bonusMap[card.name] = sellBonus;
        player.roguelikeData.cardSellValueBonus = bonusMap;
        player.game.log('${0} ${1} Edition rolled on ${2} (Sell value: ${3} M€, +2 M€/gen in hand)!', (b) =>
          b.string(meta.icon).string(meta.label).card(card).number(sellBonus + 1),
        );
      } else {
        player.game.log('${0} ${1} Edition rolled on ${2} (${3})!', (b) =>
          b.string(meta.icon).string(meta.label).card(card).string(meta.shortBadge),
        );
      }
    }
  }

  if (changed) {
    player.roguelikeData.cardEditions = editions;
  }
}

/**
 * Trigger Card Editions (Gilded / Terra-Charged) and passive Synergy Relics
 * whenever a solo roguelike player plays a project card.
 */
export function onRoguelikeCardPlayed(player: IPlayer, card: ICard): void {
  if (!player.roguelikeData) {
    return;
  }
  if (card.type === CardType.CORPORATION || card.type === CardType.PRELUDE || card.type === CardType.CEO) {
    return;
  }

  const edition = player.roguelikeData.cardEditions?.[card.name];
  if (edition === 'gilded') {
    player.stock.add(Resource.MEGACREDITS, 6, {log: true});
    player.game.log('✨ Gilded Edition rebate: ${0} gained +6 M€ from ${1}!', (b) => b.player(player).card(card));
  } else if (edition === 'terra_charged') {
    player.increaseTerraformRating(1, {log: true});
    player.game.log('🌍 Terra-Charged Edition: ${0} gained +1 TR from ${1}!', (b) => b.player(player).card(card));
  }

  const relics = player.roguelikeData.chosenRelics;
  if (!relics || relics.length === 0) {
    return;
  }

  const tags = card.tags ?? [];
  if (relics.includes('relic_syn_orbital_reclaimer')) {
    const spaceTags = tags.filter((t) => t === Tag.SPACE).length;
    if (spaceTags > 0) {
      player.stock.add(Resource.TITANIUM, spaceTags, {log: true});
    }
  }
  if (relics.includes('relic_syn_mycelial_symbiont')) {
    const bioTags = tags.filter((t) => t === Tag.PLANT || t === Tag.MICROBE).length;
    if (bioTags > 0) {
      player.stock.add(Resource.PLANTS, bioTags * 2, {log: true});
    }
  }
  if (relics.includes('relic_syn_quantum_compiler')) {
    const sciTags = tags.filter((t) => t === Tag.SCIENCE).length;
    if (sciTags > 0) {
      player.stock.add(Resource.MEGACREDITS, sciTags * 4, {log: true});
    }
  }
  if (relics.includes('relic_syn_kinetic_capacitor') && card.type === CardType.EVENT) {
    player.stock.add(Resource.MEGACREDITS, 3, {log: true});
    player.stock.add(Resource.HEAT, 2, {log: true});
  }
  if (relics.includes('relic_syn_prismatic_conduit') && tags.length >= 2) {
    player.drawCard(1);
  }
  if (relics.includes('relic_syn_singularity_prism')) {
    player.stock.add(Resource.MEGACREDITS, 3, {log: true});
    player.stock.add(Resource.HEAT, 1, {log: true});
    const count = (player.roguelikeData.cardsPlayedThisGen ?? 0) + 1;
    player.roguelikeData.cardsPlayedThisGen = count;
    if (count % 4 === 0) {
      player.increaseTerraformRating(1);
      player.game.log('✦ Singularity Prism triggered (+1 TR on 4th card this generation)!', () => {});
    }
  }
}

/**
 * Trigger passive Synergy Relics whenever a solo roguelike player places a tile on Mars.
 */
export function onRoguelikeTilePlaced(player: IPlayer): void {
  const relics = player.roguelikeData?.chosenRelics;
  if (!relics || relics.length === 0) {
    return;
  }
  if (relics.includes('relic_syn_geothermal_dynamo')) {
    player.stock.add(Resource.MEGACREDITS, 4, {log: true});
  }
}

/**
 * Immediately stock/refresh the Orbital Black Market for the current generation.
 * Used automatically on Gen 2+ and on-demand via the Debug Market button.
 */
export function openBlackMarketNow(game: IGame): BlackMarketState | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  const luck = getPlayerTotalLuck(game, player);
  const allowEditions = areCardEditionsUnlocked(game) || Boolean(player.roguelikeData.debugEvents);
  const market = createBlackMarketState(
    (max) => game.rng.nextInt(max),
    game.generation,
    luck,
    allowEditions,
  );
  player.roguelikeData.blackMarket = market;
  game.log('🏪 Orbital Black Market docked for Gen ${0} — open Market in the top bar to browse!', (b) =>
    b.number(game.generation),
  );
  return market;
}

/**
 * Trigger start-of-generation Synergy Relics, refresh the Orbital Black Market (Gen 2+),
 * and reset per-generation counters.
 */
export function onRoguelikeGenerationStart(game: IGame): void {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return;
  }
  player.roguelikeData.cardsPlayedThisGen = 0;

  if (
    game.generation >= 2 &&
    isBlackMarketUnlocked(game) &&
    player.roguelikeData.blackMarket?.generation !== game.generation
  ) {
    openBlackMarketNow(game);
  }

  // Balatro Egg-style appreciation: Vintage cards held in hand gain +2 M€ sell value each generation
  const editions = player.roguelikeData.cardEditions;
  if (editions && game.generation >= 2) {
    let appreciatedCount = 0;
    const bonusMap = player.roguelikeData.cardSellValueBonus ?? {};
    for (const card of player.cardsInHand) {
      if (editions[card.name] === CardEdition.VINTAGE) {
        bonusMap[card.name] = (bonusMap[card.name] ?? 3) + VINTAGE_SELL_GROWTH_PER_GEN;
        appreciatedCount++;
      }
    }
    if (appreciatedCount > 0) {
      player.roguelikeData.cardSellValueBonus = bonusMap;
      game.log('💎 ${0} Vintage card(s) in hand appreciated (+${1} M€ sell value)!', (b) =>
        b.number(appreciatedCount).number(VINTAGE_SELL_GROWTH_PER_GEN),
      );
    }
  }

  const relics = player.roguelikeData.chosenRelics ?? [];
  if (relics.includes('relic_syn_chronos_overdrive')) {
    player.increaseTerraformRating(1);
    player.stock.add(Resource.MEGACREDITS, 5, {log: true});
    game.log('⏳ Chronos Overdrive triggered (+1 TR & +5 M€ for Gen ${0})', (b) => b.number(game.generation));
  }
}

/**
 * Purchase an item from the current generation's Orbital Black Market.
 */
export function buyBlackMarketOffer(
  game: IGame,
  player: IPlayer,
  offerId: string,
  targetCardName?: string,
): {offer: BlackMarketOfferState; market: BlackMarketState} | {error: string} {
  const market = player.roguelikeData?.blackMarket;
  if (!market || !player.roguelikeData) {
    return {error: 'Orbital Black Market is not open yet (opens Gen 2)'};
  }
  const offer = market.offers.find((o) => o.id === offerId);
  if (!offer) {
    return {error: 'Offer not found in current market'};
  }
  if (offer.sold) {
    return {error: 'Offer already sold'};
  }
  const maxPurchases = market.maxPurchasesPerGen ?? 2;
  const purchasesSoFar = market.purchasesThisGen ?? 0;
  if (purchasesSoFar >= maxPurchases) {
    return {error: `Black Market limit reached (${maxPurchases} purchases per generation)`};
  }
  if (player.megaCredits < offer.cost) {
    return {error: `Not enough M€ (need ${offer.cost} M€)`};
  }

  // Validate hand card target before deducting M€
  let targetCard = undefined;
  if (offer.requiresHandCard) {
    if (!targetCardName) {
      return {error: 'Select a card in your hand first'};
    }
    targetCard = player.cardsInHand.find((c) => c.name === targetCardName);
    if (!targetCard) {
      return {error: 'Selected card is not in your hand'};
    }
  }

  if (offer.kind === 'mystery_relic_crate' && player.roguelikeData.pendingRelicDraft) {
    return {error: 'Claim your current Relic Draft before opening another crate'};
  }

  player.stock.deduct(Resource.MEGACREDITS, offer.cost, {log: true});
  offer.sold = true;
  market.purchasesThisGen = purchasesSoFar + 1;

  switch (offer.kind) {
  case 'forge_overclocked':
  case 'forge_gilded':
  case 'forge_vintage':
  case 'forge_terra_charged':
  case 'forge_echo': {
    const edition: CardEdition = offer.forgeEdition ?? 'overclocked';
    if (targetCard) {
      const editions = player.roguelikeData.cardEditions ?? {};
      editions[targetCard.name] = edition;
      player.roguelikeData.cardEditions = editions;
      const meta = CARD_EDITION_META[edition];
      if (edition === CardEdition.VINTAGE) {
        const luck = getPlayerTotalLuck(game, player);
        const sellBonus = Math.max(4, rollVintageSellValueBonus((max) => game.rng.nextInt(max), luck));
        const bonusMap = player.roguelikeData.cardSellValueBonus ?? {};
        bonusMap[targetCard.name] = sellBonus;
        player.roguelikeData.cardSellValueBonus = bonusMap;
        game.log('🏪 Black Market Forge: ${0} imbued ${1} with 💎 Vintage (Sell value: ${2} M€, +2 M€/gen)!', (b) =>
          b.player(player).card(targetCard).number(sellBonus + 1),
        );
      } else {
        game.log('🏪 Black Market Forge: ${0} imbued ${1} with ${2} ${3}!', (b) =>
          b.player(player).card(targetCard).string(meta.icon).string(meta.label),
        );
      }
    }
    break;
  }
  case 'scrap_and_draw': {
    let vintageBonus = 0;
    if (targetCard) {
      vintageBonus = player.roguelikeData.cardSellValueBonus?.[targetCard.name] ?? 0;
      player.discardCardFromHand(targetCard, {log: true});
    }
    player.drawCard(2);
    player.stock.add(Resource.MEGACREDITS, 3 + vintageBonus, {log: true});
    if (vintageBonus > 0) {
      game.log('♻️ Orbital Scrapper: ${0} scrapped a 💎 Vintage card for 2 fresh cards & +${1} M€!', (b) =>
        b.player(player).number(3 + vintageBonus),
      );
    } else {
      game.log('♻️ Orbital Scrapper: ${0} scrapped a card for 2 fresh cards & +3 M€!', (b) => b.player(player));
    }
    break;
  }
  case 'smuggled_blueprints': {
    const before = player.cardsInHand.length;
    player.drawCard(2);
    if (player.cardsInHand.length > before) {
      maybeRollCardEditions(player, player.cardsInHand.slice(before), 3);
    }
    game.log('📦 Smuggled Blueprints: ${0} drew 2 high-edition-odds project cards!', (b) => b.player(player));
    break;
  }
  case 'loaded_dice': {
    player.roguelikeData.runLuckBonus = (player.roguelikeData.runLuckBonus ?? 0) + 12;
    game.log('🍀 Loaded Holo-Dice: ${0} gained +12 Luck for this run!', (b) => b.player(player));
    break;
  }
  case 'illegal_thermal_vent': {
    game.increaseTemperature(player, 1);
    game.log('🔥 Illegal Thermal Vent: ${0} raised Temperature +1!', (b) => b.player(player));
    break;
  }
  case 'black_market_aquifer': {
    game.defer(new PlaceOceanTile(player));
    game.log('🌊 Black-Market Aquifer: ${0} deployed a contraband Ocean!', (b) => b.player(player));
    break;
  }
  case 'syndicate_foundry': {
    player.production.add(Resource.STEEL, 2, {log: true});
    player.stock.add(Resource.STEEL, 2, {log: true});
    break;
  }
  case 'smuggler_titanium': {
    player.production.add(Resource.TITANIUM, 1, {log: true});
    player.stock.add(Resource.TITANIUM, 3, {log: true});
    break;
  }
  case 'mystery_relic_crate': {
    queueRelicDraft(game, 'supply_drop');
    break;
  }
  }

  return {offer, market};
}

/**
 * Balatro-style M€ reroll for the Orbital Black Market (4, 7, 10, ... M€).
 */
export function rerollBlackMarket(
  game: IGame,
  player: IPlayer,
): {market: BlackMarketState; costPaid: number} | {error: string} {
  const market = player.roguelikeData?.blackMarket;
  if (!market || !player.roguelikeData) {
    return {error: 'Orbital Black Market is not open yet (opens Gen 2)'};
  }
  const cost = getBlackMarketRerollCost(market.rerollCount);
  if (player.megaCredits < cost) {
    return {error: `Not enough M€ to reroll market (need ${cost} M€)`};
  }

  player.stock.deduct(Resource.MEGACREDITS, cost, {log: true});
  const nextCount = market.rerollCount + 1;
  const luck = getPlayerTotalLuck(game, player);
  const allowEditions = areCardEditionsUnlocked(game) || Boolean(player.roguelikeData.debugEvents);
  market.rerollCount = nextCount;
  market.rerollCost = getBlackMarketRerollCost(nextCount);
  market.offers = rollBlackMarketOffers((max) => game.rng.nextInt(max), market.generation, luck, nextCount, allowEditions);

  game.log('🎲 ${0} rerolled the Orbital Black Market for ${1} M€!', (b) => b.player(player).number(cost));
  return {market, costPaid: cost};
}

/**
 * Create a pending Relic Draft weighted by the player's Luck stat.
 * Presented to the client via the visual RelicDraftModal.
 */
export function queueRelicDraft(
  game: IGame,
  source: PendingRelicDraft['source'],
): PendingRelicDraft | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  if (player.roguelikeData.pendingRelicDraft) {
    return player.roguelikeData.pendingRelicDraft;
  }

  const luck = getPlayerTotalLuck(game, player);
  const protocolEffects = computeProtocolEffects(
    game.gameOptions.roguelikeProtocols ?? player.roguelikeData.activeProtocols,
  );
  const choiceCount = Math.max(2, 3 + protocolEffects.relicChoiceDelta);
  const alreadyChosen: ReadonlyArray<RunRelicId> = player.roguelikeData.chosenRelics ?? [];
  const alreadyUnlockedCards = new Set(getUnlockedCustomCards(game.gameOptions.roguelikeProfileId));
  const choices = rollSupplyDropRelics((max) => game.rng.nextInt(max), alreadyChosen, choiceCount, luck, alreadyUnlockedCards);
  if (choices.length === 0) {
    return undefined;
  }

  const draft: PendingRelicDraft = {
    id: `rel_${game.id}_g${game.generation}_${Date.now().toString(36)}_${game.rng.nextInt(10000)}`,
    source,
    generation: game.generation,
    luck,
    choices: choices.map((c) => c.id),
    rerollCount: 0,
    rerollCost: getRelicRerollCost(0),
  };

  player.roguelikeData.pendingRelicDraft = draft;
  game.log('🚀 Orbital Relic Draft ready (Gen ${0}, Luck ${1}) — Choose 1 Relic!', (b) =>
    b.number(game.generation).number(luck),
  );
  return draft;
}

/**
 * Balatro-style M€ reroll for an active Relic Draft.
 * Deducts M€ (6, 10, 14, ...), avoids repeating the current choices when possible,
 * and updates the draft in place.
 */
export function rerollPendingRelicDraft(
  game: IGame,
  player: IPlayer,
  draftId: string,
): {draft: PendingRelicDraft; costPaid: number} | {error: string} {
  const draft = player.roguelikeData?.pendingRelicDraft;
  if (!draft || draft.id !== draftId || !player.roguelikeData) {
    return {error: 'No matching pending relic draft'};
  }
  const rerollCount = draft.rerollCount ?? 0;
  const cost = getRelicRerollCost(rerollCount);
  if (player.megaCredits < cost) {
    return {error: `Not enough M€ to reroll (need ${cost} M€)`};
  }

  const profileId = game.gameOptions.roguelikeProfileId;
  const alreadyUnlockedCards = profileId ? new Set(getUnlockedCustomCards(profileId)) : new Set<import('../../common/cards/CardName').CardName>();
  const alreadyChosen: ReadonlyArray<RunRelicId> = player.roguelikeData.chosenRelics ?? [];
  const choiceCount = Math.max(2, draft.choices.length);

  // Prefer fresh choices by excluding currently displayed ones first; fall back if pool is small
  let rolled = rollSupplyDropRelics(
    (max) => game.rng.nextInt(max),
    [...alreadyChosen, ...draft.choices],
    choiceCount,
    draft.luck,
    alreadyUnlockedCards,
  );
  if (rolled.length < choiceCount) {
    rolled = rollSupplyDropRelics(
      (max) => game.rng.nextInt(max),
      alreadyChosen,
      choiceCount,
      draft.luck,
      alreadyUnlockedCards,
    );
  }
  if (rolled.length === 0) {
    return {error: 'No remaining relics available to roll'};
  }

  player.stock.deduct(Resource.MEGACREDITS, cost, {log: true});
  draft.choices = rolled.map((c) => c.id);
  draft.rerollCount = rerollCount + 1;
  draft.rerollCost = getRelicRerollCost(draft.rerollCount);

  game.log('🎲 ${0} rerolled the Orbital Relic Draft for ${1} M€!', (b) => b.player(player).number(cost));
  return {draft, costPaid: cost};
}

/**
 * Resolve a player's pending Relic Draft by claiming one of the offered choices.
 */
export function resolvePendingRelicDraft(
  player: IPlayer,
  draftId: string,
  relicId: RunRelicId,
): RunRelicDef | undefined {
  const draft = player.roguelikeData?.pendingRelicDraft;
  if (!draft || draft.id !== draftId || !player.roguelikeData) {
    return undefined;
  }
  if (!draft.choices.includes(relicId)) {
    return undefined;
  }
  const relic = getRunRelic(relicId);
  if (!relic) {
    return undefined;
  }

  player.roguelikeData.pendingRelicDraft = undefined;
  applyRunRelic(player, relic);
  return relic;
}

/**
 * Queue an Orbital Supply Drop Relic Draft on milestone generations.
 * Base runs get 1 drop (Gen 5); Orbital Logistics & Orbital Drop Network add more (up to 4).
 */
export function maybeQueueSupplyDrop(game: IGame): PendingRelicDraft | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const dropCount = getPlayerSupplyDropCount(game);
  const dropGens = getSupplyDropGenerations(dropCount);
  if (!dropGens.includes(game.generation)) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  const triggered = player.roguelikeData.supplyDropGensTriggered ?? [];
  if (triggered.includes(game.generation)) {
    return undefined;
  }
  triggered.push(game.generation);
  player.roguelikeData.supplyDropGensTriggered = triggered;

  return queueRelicDraft(game, 'supply_drop');
}

/** Collect live metrics from an active or completed solo game for Run Contracts. */
export function collectContractMetrics(game: IGame, player: IPlayer): RunContractMetrics {
  const max = getGlobalParameterMaximums(game.gameOptions.boardName);
  const startingTR = player.roguelikeData?.startingVP ?? player.terraformRating;
  const vpb = player.getVictoryPoints();
  const ownedSpaces = game.board.spaces.filter(
    (s) => s.tile !== undefined && s.player?.id === player.id,
  );
  const greeneriesPlaced = ownedSpaces.filter((s) => s.tile?.tileType === TileType.GREENERY).length;
  const prod = player.production;
  const totalProduction =
    prod.megacredits + prod.steel + prod.titanium + prod.plants + prod.energy + prod.heat;

  return {
    cardsPlayed: player.playedCards.length,
    tilesPlaced: ownedSpaces.length,
    greeneriesPlaced,
    trGained: player.terraformRating - startingTR,
    totalProduction,
    earnedVP: vpb.total - startingTR,
    spaceTags: player.tags.count(Tag.SPACE, 'raw'),
    scienceTags: player.tags.count(Tag.SCIENCE, 'raw'),
    buildingTags: player.tags.count(Tag.BUILDING, 'raw'),
    temperatureMaxed: game.getTemperature() >= max.temperature,
    oxygenMaxed: game.getOxygenLevel() >= max.oxygen,
    oceansMaxed: game.board.getOceanSpaces().length >= max.oceans,
  };
}

/** Evaluate all active contracts on a roguelike player. */
export function getLiveContractProgress(game: IGame, player: IPlayer): RunContractProgress[] {
  const contractIds = player.roguelikeData?.contracts;
  if (!contractIds || contractIds.length === 0) {
    return [];
  }
  return evaluateAllContracts(contractIds, collectContractMetrics(game, player));
}

/**
 * Queue the run-start Mission Contract Draft weighted by the player's Luck.
 * Players start with 1 contract slot (drafted from 2 choices) and can expand
 * both slots and choices via the Upgrade Tree and Ascension Tree.
 */
export function queueInitialContractDraft(game: IGame): PendingContractDraft | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  if (player.roguelikeData.pendingContractDraft) {
    return player.roguelikeData.pendingContractDraft;
  }

  const totalPicks = getPlayerContractSlots(game);
  const choicesPerPick = getPlayerContractChoices(game);
  const luck = getPlayerTotalLuck(game, player);
  const alreadyChosen = player.roguelikeData.contracts ?? [];
  const choices = rollContractChoices((max) => game.rng.nextInt(max), alreadyChosen, choicesPerPick, luck);
  if (choices.length === 0) {
    return undefined;
  }

  const draft: PendingContractDraft = {
    id: `ctr_${game.id}_${Date.now().toString(36)}_${game.rng.nextInt(10000)}`,
    picksRemaining: totalPicks,
    totalPicks,
    choicesPerPick,
    luck,
    choices,
  };
  player.roguelikeData.pendingContractDraft = draft;
  return draft;
}

/**
 * Resolve one pick of the player's pending Mission Contract Draft.
 * If more contract slots remain, immediately rolls the next Luck-weighted set of choices.
 */
export function resolvePendingContractDraft(
  game: IGame,
  player: IPlayer,
  draftId: string,
  contractId: RunContractId,
): RunContractDef | undefined {
  const draft = player.roguelikeData?.pendingContractDraft;
  if (!draft || draft.id !== draftId || !player.roguelikeData) {
    return undefined;
  }
  if (!draft.choices.includes(contractId)) {
    return undefined;
  }
  const contract = getRunContract(contractId);
  if (!contract) {
    return undefined;
  }

  const chosen = player.roguelikeData.contracts ?? [];
  if (!chosen.includes(contractId)) {
    chosen.push(contractId);
  }
  player.roguelikeData.contracts = chosen;

  const profileId = game.gameOptions.roguelikeProfileId;
  if (profileId) {
    ProfileManager.getInstance().recordDiscoveredContract(profileId, contractId);
  }

  game.log('📜 ${0} accepted [${1}] Contract: ${2} (${3}, +${4} XP)', (b) =>
    b.player(player)
      .string(RELIC_RARITY_LABELS[contract.rarity])
      .string(contract.name)
      .string(contract.description)
      .number(contract.xpBonus),
  );

  const nextRemaining = draft.picksRemaining - 1;
  if (nextRemaining > 0) {
    const luck = getPlayerTotalLuck(game, player);
    const nextChoices = rollContractChoices(
      (max) => game.rng.nextInt(max),
      chosen,
      draft.choicesPerPick,
      luck,
    );
    if (nextChoices.length > 0) {
      player.roguelikeData.pendingContractDraft = {
        id: `ctr_${game.id}_${Date.now().toString(36)}_${game.rng.nextInt(10000)}`,
        picksRemaining: nextRemaining,
        totalPicks: draft.totalPicks,
        choicesPerPick: draft.choicesPerPick,
        luck,
        choices: nextChoices,
      };
      return contract;
    }
  }

  player.roguelikeData.pendingContractDraft = undefined;
  return contract;
}

/**
 * Trigger a random minigame event immediately on a solo roguelike game.
 * Picks randomly across Mars Defense, Asteroid Sweeper, and Solar Flare Runner
 * unless a specific `eventType` is requested (e.g. from Debug Mode).
 */
export function triggerRandomEvent(
  game: IGame,
  options?: {forcedByDebug?: boolean; eventType?: RunEventType},
): PendingRunEvent | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  if (player.roguelikeData.pendingEvent) {
    return player.roguelikeData.pendingEvent;
  }

  const settings = getRoguelikeSettings(game.gameOptions.roguelikeProfileId);
  const protocolEffects = computeProtocolEffects(
    game.gameOptions.roguelikeProtocols ?? player.roguelikeData.activeProtocols,
  );
  const rewardMultiplier = settings ?
    computeEffectiveEventRewardMultiplier(
      settings.upgradeBonuses.eventRewardBonus + protocolEffects.eventRewardBonus,
      settings.ascension.effects.eventRewardBonus,
    ) :
    1 + protocolEffects.eventRewardBonus;

  const eventType = options?.eventType ?? ALL_RUN_EVENT_TYPES[game.rng.nextInt(ALL_RUN_EVENT_TYPES.length)];
  const totalLuck = getPlayerTotalLuck(game, player);
  const canHaveHiddenRelic = eventType === RunEventType.ASTEROID_SWEEPER || eventType === RunEventType.SOLAR_FLARE;
  const hasHiddenRelic = canHaveHiddenRelic && (
    options?.forcedByDebug ? true : game.rng.next() < computeHiddenRelicSpawnChance(totalLuck)
  );

  const eventId = `evt_${game.id}_g${game.generation}_${Date.now().toString(36)}_${game.rng.nextInt(10000)}`;
  const pending: PendingRunEvent = {
    id: eventId,
    type: eventType,
    generation: game.generation,
    rewardMultiplier,
    ...(options?.forcedByDebug ? {triggeredByDebug: true} : {}),
    ...(hasHiddenRelic ? {hasHiddenRelic: true} : {}),
  };

  player.roguelikeData.pendingEvent = pending;
  game.log('👾 Random Event (Gen ${0}): ${1} initiated!', (b) =>
    b.number(game.generation).string(RUN_EVENT_LABELS[eventType]),
  );
  return pending;
}

/**
 * Roll for a random event at the start of each action phase.
 * Rare base chance (2%/gen, max 1 per normal run) upgraded via Orbital Radar Array /
 * Defense Veterans, or 100% every generation when `debugEvents` is enabled on the run.
 */
export function maybeTriggerRandomEvent(game: IGame): PendingRunEvent | undefined {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return undefined;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return undefined;
  }
  if (player.roguelikeData.pendingEvent) {
    return undefined;
  }

  const debugEvents = Boolean(player.roguelikeData.debugEvents);
  const protocolEffects = computeProtocolEffects(
    game.gameOptions.roguelikeProtocols ?? player.roguelikeData.activeProtocols,
  );
  const maxNormalEvents = protocolEffects.activeProtocols.includes('protocol_overclocked_hazards') ? 2 : 1;
  // In normal mode, limit random events so they feel special (up to 2 with Overclocked Hazards)
  if (!debugEvents && (player.roguelikeData.completedEvents?.length ?? 0) >= maxNormalEvents) {
    return undefined;
  }

  const minGen = debugEvents ? 1 : 2;
  if (game.generation < minGen) {
    return undefined;
  }

  const triggered = player.roguelikeData.eventGensTriggered ?? [];
  if (triggered.includes(game.generation)) {
    return undefined;
  }

  const settings = getRoguelikeSettings(game.gameOptions.roguelikeProfileId);
  const totalLuck = getPlayerTotalLuck(game, player);
  const chance = computeEffectiveEventChance(
    (settings?.upgradeBonuses.eventChanceBonus ?? 0) + protocolEffects.eventChanceBonus,
    settings?.ascension.effects.eventChanceBonus ?? 0,
    debugEvents,
    totalLuck,
  );

  // Mark generation as rolled so reloads/re-entries don't re-roll the same generation
  triggered.push(game.generation);
  player.roguelikeData.eventGensTriggered = triggered;

  if (game.rng.next() >= chance) {
    return undefined;
  }

  return triggerRandomEvent(game, {forcedByDebug: debugEvents});
}

/**
 * Resolve a player's pending random event with a submitted score, grant tiered
 * in-run rewards, roll for a bonus Mars Defense Relic Cache (boosted by Luck),
 * clear the pending event, and log the result.
 */
export function resolvePendingRunEvent(
  game: IGame,
  player: IPlayer,
  eventId: string,
  rawScore: number,
  relicFound: boolean = false,
): {
  score: number;
  reward: RunEventReward;
  rewardSummary: string;
  completed: CompletedRunEvent;
  relicDropped: boolean;
} | undefined {
  const pending = player.roguelikeData?.pendingEvent;
  if (!pending || pending.id !== eventId || !player.roguelikeData) {
    return undefined;
  }

  const score = clampMarsDefenseScore(rawScore);
  const reward = computeRunEventReward(pending.type, score, pending.rewardMultiplier);
  const rewardSummary = formatRunEventReward(reward);

  if (reward.megacredits > 0) {
    player.stock.add(Resource.MEGACREDITS, reward.megacredits, {log: true});
  }
  if (reward.steel > 0) {
    player.stock.add(Resource.STEEL, reward.steel, {log: true});
  }
  if (reward.titanium > 0) {
    player.stock.add(Resource.TITANIUM, reward.titanium, {log: true});
  }
  if (reward.plants > 0) {
    player.stock.add(Resource.PLANTS, reward.plants, {log: true});
  }
  if (reward.energy > 0) {
    player.stock.add(Resource.ENERGY, reward.energy, {log: true});
  }
  if (reward.heat > 0) {
    player.stock.add(Resource.HEAT, reward.heat, {log: true});
  }
  if (reward.tr > 0) {
    player.increaseTerraformRating(reward.tr, {log: true});
  }

  const completed: CompletedRunEvent = {
    id: pending.id,
    type: pending.type,
    generation: pending.generation,
    score,
    tierLabel: reward.tierLabel,
    rewardSummary,
  };

  const history = player.roguelikeData.completedEvents ?? [];
  history.push(completed);
  player.roguelikeData.completedEvents = history;
  player.roguelikeData.pendingEvent = undefined;

  const profileId = game.gameOptions.roguelikeProfileId;
  if (profileId) {
    const pm = ProfileManager.getInstance();
    pm.recordDiscoveredEvent(profileId, pending.type);
    pm.recordDiscoveredProtocol(profileId, 'protocol_overclocked_hazards');
    pm.recordDiscoveredProtocol(profileId, 'protocol_austerity');
    if (score >= 1400) {
      pm.recordDiscoveredProtocol(profileId, 'protocol_thin_atmosphere');
    }
    if (score >= 2200 && game.rng.next() < 0.15) {
      const discovered = pm.discoverRandomLockedProtocol(profileId, (max) => game.rng.nextInt(max));
      if (discovered) {
        game.log('📡 Intercepted encrypted Mission Protocol signal: ${0} unlocked!', (b) => b.string(discovered));
      }
    }
  }

  game.log('🛡️ ${0} complete — Score ${1} (${2}): ${3}', (b) =>
    b.string(RUN_EVENT_LABELS[pending.type]).number(score).string(reward.tierLabel).string(rewardSummary),
  );

  // Grant bonus Relic Draft if the player uncovered a server-seeded hidden relic
  // OR rolled a high-score relic drop in Mars Defense.
  let relicDropped = false;
  const uncoveredHiddenRelic = Boolean(pending.hasHiddenRelic && relicFound);
  const totalLuck = getPlayerTotalLuck(game, player);
  const scoreDropChance = pending.type === RunEventType.MARS_DEFENSE ?
    computeMarsDefenseRelicDropChance(score, totalLuck) :
    0;

  if (!player.roguelikeData.pendingRelicDraft && (uncoveredHiddenRelic || (scoreDropChance > 0 && game.rng.next() < scoreDropChance))) {
    const draft = queueRelicDraft(game, 'mars_defense');
    relicDropped = draft !== undefined;
  }

  return {score, reward, rewardSummary, completed, relicDropped};
}
