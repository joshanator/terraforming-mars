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
import {
  buildRoguelikeGameOptions,
  createDeterministicRoguelikeRng,
  pickRandomRoguelikeBoard,
} from '../roguelike/RoguelikeGameSetup';
import {StrongRandom} from '../../common/utils/Random';
import {authorizeProfileAccess} from './ApiRoguelike';
import {sanitizeProtocolIds} from '../../common/roguelike/RunProtocols';
import {computeAscensionEffects} from '../../common/roguelike/AscensionTree';

const MAX_SEED_LENGTH = 48;

export class ApiRoguelikeStart extends Handler {
  public static readonly INSTANCE = new ApiRoguelikeStart();

  public override async post(req: Request, res: Response, ctx: Context): Promise<void> {
    try {
      const rawBody = await readBody(req);
      let parsed: {profileId?: unknown; seed?: unknown; debugEvents?: unknown; protocols?: unknown};
      try {
        parsed = JSON.parse(rawBody) as {profileId?: unknown; seed?: unknown; debugEvents?: unknown; protocols?: unknown};
      } catch {
        responses.badRequest(req, res, 'Invalid JSON body');
        return;
      }

      if (typeof parsed.profileId !== 'string' || !parsed.profileId) {
        responses.badRequest(req, res, 'Missing profileId');
        return;
      }
      const profileId = parsed.profileId;

      const rawSeed = typeof parsed.seed === 'string' ? parsed.seed.trim().slice(0, MAX_SEED_LENGTH) : '';
      const seed = rawSeed.length > 0 ? rawSeed : undefined;
      const debugEvents = parsed.debugEvents === true;
      const requestedProtocols = sanitizeProtocolIds(parsed.protocols);

      const profile = await authorizeProfileAccess(req, res, profileId);
      if (!profile) {
        return;
      }

      const unlockedSet = new Set(profile.discoveredProtocols ?? []);
      const ascEffects = computeAscensionEffects(profile.ascensionTree?.unlockedNodes ?? []);
      const protocols = debugEvents ?
        requestedProtocols :
        (ascEffects.missionProtocolsUnlocked ? requestedProtocols.filter((id) => unlockedSet.has(id)) : []);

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

      const rng = seed ? createDeterministicRoguelikeRng(seed) : StrongRandom.newInstance();
      const boardName = pickRandomRoguelikeBoard(rng);

      const gameOptions = buildRoguelikeGameOptions(profileId, boardName, protocols);
      if (!gameOptions) {
        responses.badRequest(req, res, 'Profile not found');
        return;
      }

      const game = Game.newInstance(gameId, [player], player.id, spectatorId, gameOptions, rng);
      if (player.roguelikeData) {
        if (seed) {
          player.roguelikeData.seed = seed;
        }
        if (debugEvents) {
          player.roguelikeData.debugEvents = true;
        }
        if (protocols.length > 0) {
          player.roguelikeData.activeProtocols = protocols;
        }
      }
      ctx.gameLoader.add(game);
      ProfileManager.getInstance().setActiveRun(profileId, {
        gameId: game.id,
        playerId: player.id,
        startedAt: Date.now(),
      });
      await ProfileManager.getInstance().flush();

      responses.writeJson(res, {
        id: game.id,
        playerId: player.id,
        url: `/player?id=${player.id}`,
        seed,
        protocols,
      });
    } catch (error) {
      responses.internalServerError(req, res, error);
    }
  }
}
