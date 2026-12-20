import * as responses from '../server/responses';
import {Handler} from './Handler';
import {Context} from './IHandler';
import {Request} from '../Request';
import {Response} from '../Response';
import {readBody} from './readBody';
import {isPlayerId} from '../../common/Types';
import {CardName} from '../../common/cards/CardName';
import {RunRelicId} from '../../common/roguelike/RunRelics';
import {RunContractId} from '../../common/roguelike/RunContracts';
import {ALL_RUN_EVENT_TYPES, RunEventType} from '../../common/roguelike/RunEvents';
import {
  buyBlackMarketOffer,
  openBlackMarketNow,
  queueRelicDraft,
  rerollBlackMarket,
  rerollPendingRelicDraft,
  resolvePendingContractDraft,
  resolvePendingRelicDraft,
  resolvePendingRunEvent,
  triggerRandomEvent,
} from '../roguelike/RunModifiers';
import {isCardAutoActEligible} from '../roguelike/AutoActionCards';
import {ProfileManager} from '../roguelike/ProfileManager';
import {Server} from '../models/ServerModel';

/**
 * POST /api/roguelike/event-result
 * Body: { playerId: string, eventId: string, score: number }
 * Validates the player's pending random event, clamps the score, grants tiered
 * in-run bonuses (and potentially a bonus Relic Draft), saves the game, and
 * returns the updated player model + reward.
 */
export class ApiRoguelikeEventResult extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeEventResult();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; eventId?: unknown; score?: unknown; relicFound?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; eventId?: unknown; score?: unknown; relicFound?: unknown};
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
      const relicFound = parsed.relicFound === true;

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const result = resolvePendingRunEvent(game, player, parsed.eventId, rawScore, relicFound);
      if (!result) {
        responses.badRequest(req, res, 'No matching pending event');
        return;
      }

      game.save();
      await ProfileManager.getInstance().flush();
      responses.writeJson(res, {
        ok: true,
        score: result.score,
        reward: result.reward,
        rewardSummary: result.rewardSummary,
        relicDropped: result.relicDropped,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/relic-choice
 * Body: { playerId: string, draftId: string, relicId: string }
 * Claims one of the 3 offered relics from a pending visual Relic Draft.
 */
export class ApiRoguelikeRelicChoice extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeRelicChoice();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; draftId?: unknown; relicId?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; draftId?: unknown; relicId?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.draftId !== 'string' || !parsed.draftId) {
        responses.badRequest(req, res, 'Missing draftId');
        return;
      }
      if (typeof parsed.relicId !== 'string' || !parsed.relicId) {
        responses.badRequest(req, res, 'Missing relicId');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const claimed = resolvePendingRelicDraft(player, parsed.draftId, parsed.relicId as RunRelicId);
      if (!claimed) {
        responses.badRequest(req, res, 'Invalid or expired relic draft');
        return;
      }

      // Run any deferred actions queued by the relic (e.g. Cryo-Seeding Drone ocean placement)
      // and restore the player's action-phase prompt once resolved.
      if (game.deferredActions.length > 0) {
        game.deferredActions.runAllFor(player, () => {
          if (!player.getWaitingFor()) {
            player.takeAction();
          }
        });
      }
      game.save();
      await ProfileManager.getInstance().flush();
      responses.writeJson(res, {
        ok: true,
        relic: claimed,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/relic-reroll
 * Body: { playerId: string, draftId: string }
 * Balatro-style M€ reroll for an active Relic Draft.
 */
export class ApiRoguelikeRelicReroll extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeRelicReroll();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; draftId?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; draftId?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.draftId !== 'string' || !parsed.draftId) {
        responses.badRequest(req, res, 'Missing draftId');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const result = rerollPendingRelicDraft(game, player, parsed.draftId);
      if ('error' in result) {
        responses.badRequest(req, res, result.error);
        return;
      }

      game.save();
      responses.writeJson(res, {
        ok: true,
        draft: result.draft,
        costPaid: result.costPaid,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/contract-choice
 * Body: { playerId: string, draftId: string, contractId: string }
 * Accepts one of the offered Mission Contracts from a pending Contract Draft.
 */
export class ApiRoguelikeContractChoice extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeContractChoice();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; draftId?: unknown; contractId?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; draftId?: unknown; contractId?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.draftId !== 'string' || !parsed.draftId) {
        responses.badRequest(req, res, 'Missing draftId');
        return;
      }
      if (typeof parsed.contractId !== 'string' || !parsed.contractId) {
        responses.badRequest(req, res, 'Missing contractId');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const accepted = resolvePendingContractDraft(
        game,
        player,
        parsed.draftId,
        parsed.contractId as RunContractId,
      );
      if (!accepted) {
        responses.badRequest(req, res, 'Invalid or expired contract draft');
        return;
      }

      game.save();
      await ProfileManager.getInstance().flush();
      responses.writeJson(res, {
        ok: true,
        contract: accepted,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/auto-action
 * Body: { playerId: string, cardName: CardName, enabled: boolean }
 * Toggles an eligible free/single-choice blue ActionCard to automatically run
 * at the start of each generation's action phase.
 */
export class ApiRoguelikeAutoAction extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeAutoAction();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; cardName?: unknown; enabled?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; cardName?: unknown; enabled?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.cardName !== 'string' || !parsed.cardName) {
        responses.badRequest(req, res, 'Missing cardName');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      if (!player.roguelikeData) {
        responses.badRequest(req, res, 'Missing roguelike data');
        return;
      }

      const cardName = parsed.cardName as CardName;
      const card = player.tableau.get(cardName);
      if (!card || !isCardAutoActEligible(card, player)) {
        responses.badRequest(req, res, 'Card is not eligible for auto-action');
        return;
      }

      const current = new Set<CardName>(player.roguelikeData.autoActionCards ?? []);
      if (parsed.enabled === true) {
        current.add(cardName);
      } else {
        current.delete(cardName);
      }
      player.roguelikeData.autoActionCards = Array.from(current);

      game.save();
      responses.writeJson(res, {
        ok: true,
        autoActionCards: player.roguelikeData.autoActionCards,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/debug-event
 * Body: { playerId: string, action: 'trigger' | 'trigger_relic' | 'toggle', enabled?: boolean }
 * Debug helper for toggling auto-events on an active run or immediately spawning
 * a Mars Defense event or Relic Draft.
 */
export class ApiRoguelikeDebugEvent extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeDebugEvent();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; action?: unknown; enabled?: unknown; eventType?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; action?: unknown; enabled?: unknown; eventType?: unknown};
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
        if (!player.roguelikeData.debugEvents) {
          player.roguelikeData.debugMaxLuck = false;
        }
      } else if (parsed.action === 'toggle_max_luck') {
        player.roguelikeData.debugEvents = true;
        player.roguelikeData.debugMaxLuck = Boolean(parsed.enabled);
      } else if (parsed.action === 'trigger_market') {
        player.roguelikeData.debugEvents = true;
        openBlackMarketNow(game);
      } else if (parsed.action === 'trigger_relic') {
        player.roguelikeData.debugEvents = true;
        queueRelicDraft(game, 'debug');
      } else {
        player.roguelikeData.debugEvents = true;
        const requested = typeof parsed.eventType === 'string' &&
          (ALL_RUN_EVENT_TYPES as ReadonlyArray<string>).includes(parsed.eventType) ?
          parsed.eventType as RunEventType :
          undefined;
        triggerRandomEvent(game, {forcedByDebug: true, eventType: requested});
      }

      game.save();
      responses.writeJson(res, {
        ok: true,
        debugEvents: Boolean(player.roguelikeData.debugEvents),
        debugMaxLuck: Boolean(player.roguelikeData.debugMaxLuck),
        pendingEvent: player.roguelikeData.pendingEvent ?? null,
        pendingRelicDraft: player.roguelikeData.pendingRelicDraft ?? null,
        blackMarket: player.roguelikeData.blackMarket ?? null,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/market-buy
 * Body: { playerId: string, offerId: string, targetCardName?: string }
 * Purchases an item from the current generation's Orbital Black Market.
 */
export class ApiRoguelikeMarketBuy extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeMarketBuy();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {playerId?: unknown; offerId?: unknown; targetCardName?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {playerId?: unknown; offerId?: unknown; targetCardName?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }
      if (typeof parsed.offerId !== 'string' || !parsed.offerId) {
        responses.badRequest(req, res, 'Missing offerId');
        return;
      }
      const targetCardName = typeof parsed.targetCardName === 'string' && parsed.targetCardName ?
        parsed.targetCardName : undefined;

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const result = buyBlackMarketOffer(game, player, parsed.offerId, targetCardName);
      if ('error' in result) {
        responses.badRequest(req, res, result.error);
        return;
      }

      if (game.deferredActions.length > 0) {
        game.deferredActions.runAllFor(player, () => {
          if (!player.getWaitingFor()) {
            player.takeAction();
          }
        });
      }
      game.save();
      await ProfileManager.getInstance().flush();
      responses.writeJson(res, {
        ok: true,
        offer: result.offer,
        market: result.market,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}

/**
 * POST /api/roguelike/market-reroll
 * Body: { playerId: string }
 * Balatro-style M€ reroll for the Orbital Black Market.
 */
export class ApiRoguelikeMarketReroll extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeMarketReroll();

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

      if (typeof parsed.playerId !== 'string' || !isPlayerId(parsed.playerId)) {
        responses.badRequest(req, res, 'Invalid playerId');
        return;
      }

      const game = await ctx.gameLoader.getGame(parsed.playerId);
      if (!game) {
        responses.notFound(req, res, 'Game not found');
        return;
      }

      const player = game.getPlayerById(parsed.playerId);
      const result = rerollBlackMarket(game, player);
      if ('error' in result) {
        responses.badRequest(req, res, result.error);
        return;
      }

      game.save();
      responses.writeJson(res, {
        ok: true,
        market: result.market,
        costPaid: result.costPaid,
        playerModel: Server.getPlayerModel(player),
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}
