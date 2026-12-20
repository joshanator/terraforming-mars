import {IGame} from '../IGame';
import {IPlayer} from '../IPlayer';
import {CardName} from '../../common/cards/CardName';
import {
  RunStats,
  RunXPSummary,
  calculateRunXPSummary,
} from '../../common/roguelike/XPReward';
import {getAscensionXPMultiplier} from '../../common/roguelike/AscensionTree';
import {getUpgradeXPEffects} from '../../common/roguelike/UpgradeTreeState';
import {ProfileManager} from './ProfileManager';
import {getRoguelikeSettings} from './RoguelikeGameSetup';
import {RoguelikeProfile, createProfileStats, getProfileProgressionSpeed} from '../../common/roguelike/Profile';
import {getGlobalParameterMaximums} from '../../common/boards/GlobalParameterMaximums';
import * as constants from '../../common/constants';
import {CardType} from '../../common/cards/CardType';
import {getLiveContractProgress} from './RunModifiers';

/**
 * Calculates XP rewards at the end of a solo game.
 * Tracks cards played, tiles placed, and global parameter completion.
 */
export class XPCalculator {
  /**
   * Calculate and apply XP rewards for a completed solo game.
   * @param game The completed game
   * @param profileId The roguelike profile ID (if any)
   * @param aborted Whether the player aborted the run early
   * @returns The XP summary, or undefined if not a roguelike game
   */
  public static processGameEnd(
    game: IGame,
    profileId: string | undefined,
    aborted: boolean = false,
  ): RunXPSummary | undefined {
    if (!game.isSoloMode()) {
      return undefined;
    }

    if (!profileId) {
      return undefined;
    }

    const profile = ProfileManager.getInstance().getProfile(profileId);
    if (!profile) {
      console.log(`Roguelike profile ${profileId} not found for XP calculation`);
      return undefined;
    }

    const player = game.players[0];
    const stats = XPCalculator.collectRunStats(game, player, profile, aborted);
    const ascensionMultiplier = getAscensionXPMultiplier(profile.ascensionTree?.unlockedNodes ?? []);
    const upgradeXP = getUpgradeXPEffects(profile.upgradeTree);
    const multiplierContext = {
      ascensionNodes: profile.ascensionTree?.unlockedNodes ?? [],
      upgradeNodes: profile.upgradeTree.unlockedNodes,
      highestAscensionPointsRecord: profile.highestAscensionPointsRecord ?? 0,
      activeProtocols: game.gameOptions.roguelikeProtocols ?? player.roguelikeData?.activeProtocols ?? [],
      progressionSpeed: getProfileProgressionSpeed(profile),
    };
    const summary = calculateRunXPSummary(stats, ascensionMultiplier, aborted, upgradeXP, multiplierContext);

    // Apply rewards to profile
    ProfileManager.getInstance().applyRunRewards(profileId, summary);

    console.log(`Roguelike XP awarded: ${summary.profileXP.total} XP to profile ${profileId}`);

    return summary;
  }

  /**
   * Collect statistics from a completed game for XP calculation.
   */
  public static collectRunStats(
    game: IGame,
    player: IPlayer,
    profile: RoguelikeProfile,
    aborted: boolean = false,
  ): RunStats {
    const vpb = player.getVictoryPoints();

    // Collect cards played (from playedCards tableau)
    const playedArray = player.playedCards.asArray();
    const cardsPlayedList: CardName[] = playedArray.map((card) => card.name);
    const corporationName = playedArray.find((card) => card.type === CardType.CORPORATION)?.name ?? 'None';

    // Count tiles placed by the player
    const tilesPlaced = game.board.spaces.filter((space) =>
      space.tile !== undefined && space.player?.id === player.id,
    ).length;

    // Check global parameter completion using per-board maximums (supports Amazonis Planitia)
    const max = getGlobalParameterMaximums(game.gameOptions.boardName);
    const temperatureMaxed = game.getTemperature() >= max.temperature;
    const oxygenMaxed = game.getOxygenLevel() >= max.oxygen;
    const oceansMaxed = game.board.getOceanSpaces().length >= max.oceans;

    const tempSteps = Math.max(0, Math.floor((game.getTemperature() - constants.MIN_TEMPERATURE) / 2));
    const oxygenSteps = Math.max(0, game.getOxygenLevel() - constants.MIN_OXYGEN_LEVEL);
    const oceanSteps = game.board.getOceanSpaces().length;

    // Venus (if applicable)
    let venusMaxed = false;
    let venusSteps = 0;
    if (game.gameOptions.expansions.venus) {
      venusMaxed = game.getVenusScaleLevel() >= max.venus;
      venusSteps = Math.max(0, Math.floor((game.getVenusScaleLevel() - constants.MIN_VENUS_SCALE) / 2));
    }

    const globalParameterSteps = tempSteps + oxygenSteps + oceanSteps + venusSteps;

    // Evaluate per-run Mission Contracts
    const contractProgress = getLiveContractProgress(game, player);
    const completedList = contractProgress.filter((c) => c.completed);
    if (player.roguelikeData) {
      player.roguelikeData.completedContracts = completedList.map((c) => c.id);
    }
    const contractBonusXP = completedList.reduce((sum, c) => sum + c.xpBonus, 0);

    // Aborted runs never count as wins or extend win streaks.
    const won = aborted ? false : game.isSoloModeWin();
    const fullTerraformWin = !aborted && game.marsIsTerraformed();
    const ascensionStats = profile.ascensionStats ?? createProfileStats();
    const winStreak = won ? ascensionStats.currentWinStreak + 1 : 0;

    return {
      finalVP: vpb.total,
      startingVP: XPCalculator.getStartingVP(player, game),
      cardsPlayed: cardsPlayedList.length,
      tilesPlaced,
      temperatureMaxed,
      oxygenMaxed,
      oceansMaxed,
      venusMaxed,
      won,
      fullTerraformWin,
      aborted,
      winStreak,
      cardsPlayedList,
      generations: game.generation,
      globalParameterSteps,
      contractBonusXP,
      contractsCompleted: completedList.length,
      contractsTotal: contractProgress.length,
      relicsChosen: [...(player.roguelikeData?.chosenRelics ?? [])],
      boardName: game.gameOptions.boardName,
      corporationName,
      seed: player.roguelikeData?.seed,
      activeProtocols: [...(game.gameOptions.roguelikeProtocols ?? player.roguelikeData?.activeProtocols ?? [])],
    };
  }

  /**
   * VP from starting TR, excluded from XP gain. Captured at game init for roguelike runs.
   */
  private static getStartingVP(player: IPlayer, game: IGame): number {
    const stored = player.roguelikeData?.startingVP;
    if (typeof stored === 'number') {
      return stored;
    }

    if (!game.gameOptions.roguelikeProfileId) {
      return 0;
    }

    const settings = getRoguelikeSettings(game.gameOptions.roguelikeProfileId);
    if (!settings) {
      return 0;
    }

    return settings.baseTR + settings.netTRBonus + player.handicap;
  }

  /**
   * Get cards played during a game (for tracking).
   * Called during gameplay to track individual card plays.
   */
  public static getCardsPlayedThisGame(player: IPlayer): CardName[] {
    return player.playedCards.asArray().map((card) => card.name);
  }
}
