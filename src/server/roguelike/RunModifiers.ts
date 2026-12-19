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
