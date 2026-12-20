import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {readBody} from './readBody';
import {isPlayerId} from '../../common/Types';
import {XPCalculator} from '../roguelike/XPCalculator';
import {Phase} from '../../common/Phase';
import {authorizeProfileAccess} from './ApiRoguelike';
import {ProfileManager} from '../roguelike/ProfileManager';

export class ApiRoguelikeAbort extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeAbort();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      const playerId = parsed.playerId;
      if (typeof playerId !== 'string' || !isPlayerId(playerId)) {
        responses.badRequest(req, res, 'Invalid player ID');
        return;
      }

      const game = await ctx.gameLoader.getGame(playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const profileId = game.gameOptions.roguelikeProfileId;
      if (!profileId) {
        responses.badRequest(req, res, 'Not a roguelike game');
        return;
      }

      const authorized = await authorizeProfileAccess(req, res, profileId);
      if (!authorized) {
        return;
      }

      if (game.phase === Phase.END) {
        responses.badRequest(req, res, 'Game has already ended');
        return;
      }

      // Mark ended before awarding XP so concurrent/repeated requests cannot double-award.
      game.phase = Phase.END;

      // Calculate XP based on current state (aborted runs never count as wins).
      const xpSummary = XPCalculator.processGameEnd(game, profileId, true);
      if (xpSummary) {
        game.roguelikeXPSummary = xpSummary;
      }

      await ctx.gameLoader.saveGame(game);
      await ProfileManager.getInstance().flush();

      responses.writeJson(res, {
        success: true,
        xpSummary,
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}
