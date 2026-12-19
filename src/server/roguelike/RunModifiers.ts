import {IGame} from '../IGame';
import {IPlayer} from '../IPlayer';
import {OrOptions} from '../inputs/OrOptions';
import {SelectOption} from '../inputs/SelectOption';
import {SimpleDeferredAction} from '../deferredActions/DeferredAction';
import {PlaceOceanTile} from '../deferredActions/PlaceOceanTile';
import {Priority} from '../deferredActions/Priority';
import {Resource} from '../../common/Resource';
import {Tag} from '../../common/cards/Tag';
import {TileType} from '../../common/TileType';
import {getGlobalParameterMaximums} from '../../common/boards/GlobalParameterMaximums';
import {
  RunRelicDef,
  RunRelicId,
  SUPPLY_DROP_GENERATIONS,
  rollSupplyDropRelics,
} from '../../common/roguelike/RunRelics';
import {
  RunContractMetrics,
  RunContractProgress,
  evaluateAllContracts,
} from '../../common/roguelike/RunContracts';
import {
  CompletedRunEvent,
  PendingRunEvent,
  RunEventReward,
  RunEventType,
  clampMarsDefenseScore,
  computeEffectiveEventChance,
  computeEffectiveEventRewardMultiplier,
  computeMarsDefenseReward,
  formatRunEventReward,
} from '../../common/roguelike/RunEvents';
import {getRoguelikeSettings} from './RoguelikeGameSetup';
import {message} from '../logs/MessageBuilder';

/**
 * Apply the selected Orbital Supply Drop relic effect to the solo player.
 */
export function applyRunRelic(player: IPlayer, relic: RunRelicDef): void {
  const game = player.game;
  if (player.roguelikeData) {
    const list = player.roguelikeData.chosenRelics ?? [];
    if (!list.includes(relic.id)) {
      list.push(relic.id);
    }
    player.roguelikeData.chosenRelics = list;
  }

  game.log('${0} claimed Orbital Supply Drop: ${1} (${2})', (b) =>
    b.player(player).string(relic.name).string(relic.description),
  );

  switch (relic.id) {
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
  case 'relic_orbital_grant':
    player.stock.add(Resource.MEGACREDITS, 20, {log: true});
    break;
  case 'relic_megacorp_contract':
    player.production.add(Resource.MEGACREDITS, 3, {log: true});
    break;
  case 'relic_deep_core_drill':
    player.production.add(Resource.STEEL, 2, {log: true});
    player.stock.add(Resource.STEEL, 4, {log: true});
    break;
  case 'relic_asteroid_salvage':
    player.production.add(Resource.TITANIUM, 1, {log: true});
    player.stock.add(Resource.TITANIUM, 3, {log: true});
    break;
  case 'relic_syndicate_loan':
    player.stock.add(Resource.MEGACREDITS, 26, {log: true});
    player.production.add(Resource.MEGACREDITS, -1, {log: true});
    break;
  case 'relic_thermal_tap':
    player.production.add(Resource.HEAT, 2, {log: true});
    player.stock.add(Resource.HEAT, 4, {log: true});
    break;
  case 'relic_bio_catalyst':
    player.production.add(Resource.PLANTS, 2, {log: true});
    player.stock.add(Resource.PLANTS, 3, {log: true});
    break;
  case 'relic_fusion_relay':
    player.production.add(Resource.ENERGY, 2, {log: true});
    player.increaseTerraformRating(1);
    break;
  case 'relic_greenery_drop':
    player.stock.add(Resource.PLANTS, 6, {log: true});
    player.production.add(Resource.PLANTS, 1, {log: true});
    break;
  case 'relic_zero_g_lab':
    player.drawCard(3);
    player.stock.add(Resource.MEGACREDITS, 4, {log: true});
    break;
  case 'relic_nanite_overclock':
    player.production.add(Resource.MEGACREDITS, 2, {log: true});
    player.drawCard(2);
    break;
  case 'relic_emergency_subsidies':
    player.stock.add(Resource.MEGACREDITS, 10, {log: true});
    player.increaseTerraformRating(1);
    player.drawCard(1);
    break;
  }
}

/**
 * Queue an Orbital Supply Drop 1-of-3 relic choice at milestone generations (3, 6, 9).
 */
export function maybeQueueSupplyDrop(game: IGame): void {
  if (!game.isSoloMode() || !game.gameOptions.roguelikeProfileId) {
    return;
  }
  if (!SUPPLY_DROP_GENERATIONS.includes(game.generation)) {
    return;
  }
  const player = game.players[0];
  if (!player?.roguelikeData) {
    return;
  }
  const triggered = player.roguelikeData.supplyDropGensTriggered ?? [];
  if (triggered.includes(game.generation)) {
    return;
  }
  triggered.push(game.generation);
  player.roguelikeData.supplyDropGensTriggered = triggered;

  const alreadyChosen: ReadonlyArray<RunRelicId> = player.roguelikeData.chosenRelics ?? [];
  const choices = rollSupplyDropRelics((max) => game.rng.nextInt(max), alreadyChosen);
  if (choices.length === 0) {
    return;
  }

  const gen = game.generation;
  game.defer(new SimpleDeferredAction(player, () => {
    const orOptions = new OrOptions(
      ...choices.map((relic) =>
        new SelectOption(
          message('${0}: ${1}', (b) => b.string(relic.name).string(relic.description)),
          'Claim Relic',
        ).andThen(() => {
          applyRunRelic(player, relic);
          return undefined;
        }),
      ),
    );
    orOptions.title = message('🚀 Orbital Supply Drop (Gen ${0}) — Choose 1 Relic', (b) => b.number(gen));
    return orOptions;
  }), Priority.GAIN_RESOURCE_OR_PRODUCTION);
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
 * Trigger a Mars Defense random event immediately on a solo roguelike game.
 * Returns the newly created PendingRunEvent, or undefined if not applicable.
 */
export function triggerRandomEvent(
  game: IGame,
  options?: {forcedByDebug?: boolean},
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
  const rewardMultiplier = settings ?
    computeEffectiveEventRewardMultiplier(
      settings.upgradeBonuses.eventRewardBonus,
      settings.ascension.effects.eventRewardBonus,
    ) :
    1;

  const eventId = `evt_${game.id}_g${game.generation}_${Date.now().toString(36)}_${game.rng.nextInt(10000)}`;
  const pending: PendingRunEvent = {
    id: eventId,
    type: RunEventType.MARS_DEFENSE,
    generation: game.generation,
    rewardMultiplier,
    ...(options?.forcedByDebug ? {triggeredByDebug: true} : {}),
  };

  player.roguelikeData.pendingEvent = pending;
  game.log('👾 Incoming Orbital Threat (Gen ${0}): Mars Defense initiated!', (b) => b.number(game.generation));
  return pending;
}

/**
 * Roll for a random event at the start of each action phase.
 * Low base chance (6%) upgraded via Orbital Radar Array / Defense Veterans,
 * or 100% every generation when `debugEvents` is enabled on the run.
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
  const minGen = debugEvents ? 1 : 2;
  if (game.generation < minGen) {
    return undefined;
  }

  const triggered = player.roguelikeData.eventGensTriggered ?? [];
  if (triggered.includes(game.generation)) {
    return undefined;
  }

  const settings = getRoguelikeSettings(game.gameOptions.roguelikeProfileId);
  const chance = computeEffectiveEventChance(
    settings?.upgradeBonuses.eventChanceBonus ?? 0,
    settings?.ascension.effects.eventChanceBonus ?? 0,
    debugEvents,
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
 * in-run rewards, clear the pending event, and log the result.
 */
export function resolvePendingRunEvent(
  game: IGame,
  player: IPlayer,
  eventId: string,
  rawScore: number,
): {score: number; reward: RunEventReward; rewardSummary: string; completed: CompletedRunEvent} | undefined {
  const pending = player.roguelikeData?.pendingEvent;
  if (!pending || pending.id !== eventId || !player.roguelikeData) {
    return undefined;
  }

  const score = clampMarsDefenseScore(rawScore);
  const reward = computeMarsDefenseReward(score, pending.rewardMultiplier);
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

  game.log('🛡️ Mars Defense complete — Score ${0} (${1}): ${2}', (b) =>
    b.number(score).string(reward.tierLabel).string(rewardSummary),
  );

  return {score, reward, rewardSummary, completed};
}
