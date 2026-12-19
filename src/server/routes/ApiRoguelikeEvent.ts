import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {readBody} from './readBody';
import {isPlayerId} from '../../common/Types';
import {resolvePendingRunEvent, triggerRandomEvent} from '../roguelike/RunModifiers';
import {Server} from '../models/ServerModel';

/**
 * POST /api/roguelike/event-result
 * Body: { playerId: string, eventId: string, score: number }
 * Validates the player's pending random event, clamps the score, grants tiered
 * in-run bonuses, saves the game, and returns the updated player model + reward.
 */
export class ApiRoguelikeEventResult extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeEventResult();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; eventId?: unknown; score?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; eventId?: unknown; score?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.eventId !== 'string' || !parsed.eventId) {
        responses.badRequest(req, res, 'Missing eventId');
        return;
      }
      const rawScore = typeof parsed.score === 'number' ? parsed.score : 0;

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const result = resolvePendingRunEvent(game, player, parsed.eventId, rawScore);
      if (!result) {
        responses.badRequest(req, res, 'No matching pending event');
        return;
      }

      game.save();
      responses.writeJson(res, {
        ok: true,
        score: result.score,
        reward: result.reward,
        rewardSummary: result.rewardSummary,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/debug-event
 * Body: { playerId: string, action: 'trigger' | 'toggle', enabled?: boolean }
 * Debug helper for toggling auto-events on an active run or immediately spawning
 * a Mars Defense event.
 */
export class ApiRoguelikeDebugEvent extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeDebugEvent();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; action?: unknown; enabled?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; action?: unknown; enabled?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }
      if (!game.gameOptions.roguelikeProfileId) {
        responses.badRequest(req, res, 'Not a roguelike game');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      if (!player.roguelikeData) {
        responses.badRequest(req, res, 'Missing roguelike data');
        return;
      }

      if (parsed.action === 'toggle') {
        player.roguelikeData.debugEvents = Boolean(parsed.enabled);
      } else {
        player.roguelikeData.debugEvents = true;
        triggerRandomEvent(game, {forcedByDebug: true});
      }

      game.save();
      responses.writeJson(res, {
        ok: true,
        debugEvents: Boolean(player.roguelikeData.debugEvents),
        pendingEvent: player.roguelikeData.pendingEvent ?? null,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}
