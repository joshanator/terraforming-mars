import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Game} from '../Game';
import {Player} from '../Player';
import {safeCast, isGameId, isSpectatorId, isPlayerId} from '../../common/Types';
import {generateRandomId} from '../utils/server-ids';
import {Request} from '../Request';
import {Response} from '../Response';
import {readBody} from './readBody';
import {ProfileManager} from '../roguelike/ProfileManager';
import {buildRoguelikeGameOptions, pickRandomRoguelikeBoard} from '../roguelike/RoguelikeGameSetup';
import {StrongRandom} from '../../common/utils/Random';
import {authorizeProfileAccess} from './ApiRoguelike';

export class ApiRoguelikeStart extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeStart();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {profileId?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {profileId?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.profileId !== 'string' || !parsed.profileId) {
        responses.badRequest(req, res, 'Missing profileId');
        return;
      }
      const profileId = parsed.profileId;

      const profile = await authorizeProfileAccess(req, res, profileId);
      if (!profile) {
        return;
      }

      const gameId = safeCast(generateRandomId('g'), isGameId);
      const spectatorId = safeCast(generateRandomId('s'), isSpectatorId);
      const playerId = safeCast(generateRandomId('p'), isPlayerId);

      const player = new Player(
        profile.name,
        'blue',
        false,
        0,
        playerId,
      );

      const rng = StrongRandom.newInstance();
      const boardName = pickRandomRoguelikeBoard(rng);

      const gameOptions = buildRoguelikeGameOptions(profileId, boardName);
      if (!gameOptions) {
        responses.badRequest(req, res, 'Profile not found');
        return;
      }

      const game = Game.newInstance(gameId, [player], player.id, spectatorId, gameOptions, rng);
      ctx.gameLoader.add(game);
      ProfileManager.getInstance().setActiveRun(profileId, {
        gameId: game.id,
        playerId: player.id,
        startedAt: Date.now(),
      });

      responses.writeJson(res, {
        id: game.id,
        playerId: player.id,
        url: `/player?id=${player.id}`,
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}
