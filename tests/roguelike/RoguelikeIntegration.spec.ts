import {expect} from 'chai';
import {mkdtempSync, rmSync} from 'fs';
import * as os from 'os';
import * as path from 'path';
import {Game} from '../../src/server/Game';
import {Player} from '../../src/server/Player';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {
  applyDeckPriorityBias,
  buildRoguelikeGameOptions,
  drawRoguelikeInitialCards,
} from '../../src/server/roguelike/RoguelikeGameSetup';
import {XPCalculator} from '../../src/server/roguelike/XPCalculator';
import {ApiRoguelikeAbort} from '../../src/server/routes/ApiRoguelikeAbort';
import {RouteTestScaffolding} from '../routes/RouteTestScaffolding';
import {MockResponse} from '../routes/HttpMocks';
import {BoardName} from '../../src/common/boards/BoardName';
import {CardName} from '../../src/common/cards/CardName';
import {CardType} from '../../src/common/cards/CardType';
import {Phase} from '../../src/common/Phase';
import {SeededRandom} from '../../src/common/utils/Random';
import {createCardProgress, grantCardLevels} from '../../src/common/roguelike/CardProgress';
import {purchaseCardUpgrade} from '../../src/common/roguelike/CardUpgrade';
import {setCardProgress} from '../../src/common/roguelike/Profile';
import {toName} from '../../src/common/utils/utils';
import {TestPlayer} from '../TestPlayer';
import {testGame} from '../TestGame';

describe('Roguelike integration, security, and regression checks', () => {
  let tmpDir: string;
  let manager: ProfileManager;

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tfm-roguelike-int-'));
    manager = new ProfileManager(tmpDir);
  });

  afterEach(() => {
    rmSync(tmpDir, {recursive: true, force: true});
  });

  describe('ProfileManager security and persistence', () => {
    it('rejects unsafe profile IDs to prevent path traversal', () => {
      expect(ProfileManager.isSafeProfileId('../etc/passwd')).eq(false);
      expect(ProfileManager.isSafeProfileId('foo/bar')).eq(false);
      expect(ProfileManager.isSafeProfileId('..')).eq(false);
      expect(ProfileManager.isSafeProfileId('')).eq(false);
      expect(ProfileManager.isSafeProfileId('profile_123-abc')).eq(true);
      expect(manager.reloadProfile('../secret')).eq(undefined);
    });

    it('persists profiles atomically and reloads cleanly from disk', async () => {
      const created = manager.createProfile('Explorer');
      manager.updateProfileName(created.id, 'Mars Pioneer');

      const fresh = new ProfileManager(tmpDir);
      await fresh.initialize();
      const loaded = fresh.getProfile(created.id);
      expect(loaded).is.not.undefined;
      expect(loaded!.name).eq('Mars Pioneer');
      expect(fresh.deleteProfile(created.id)).eq(true);
      expect(fresh.getProfile(created.id)).eq(undefined);
    });

    it('tracks fastestWin across winning runs', () => {
      const profile = manager.createProfile('Speedrunner');
      const baseSummary = {
        profileXP: {
          vpXP: 10, cardsPlayedXP: 5, tilesPlacedXP: 5, parameterBonusXP: 50,
          baseXP: 70, winMultiplier: 2, winStreakMultiplier: 1, winStreak: 1,
          ascensionMultiplier: 1, ascensionRecordMultiplier: 1, upgradeMultiplier: 1,
          abortPenaltyMultiplier: 1, subtotal: 140, total: 140,
          multiplierBreakdown: {groups: []},
        },
        cardsProgressed: [],
      };

      manager.applyRunRewards(profile.id, {
        ...baseSummary,
        runStats: {
          finalVP: 70, startingVP: 5, cardsPlayed: 10, tilesPlaced: 5,
          temperatureMaxed: true, oxygenMaxed: true, oceansMaxed: true, venusMaxed: false,
          won: true, winStreak: 1, cardsPlayedList: [], generations: 8,
        },
      });
      expect(manager.getProfile(profile.id)!.stats.fastestWin).eq(8);

      manager.applyRunRewards(profile.id, {
        ...baseSummary,
        runStats: {
          finalVP: 75, startingVP: 5, cardsPlayed: 10, tilesPlaced: 5,
          temperatureMaxed: true, oxygenMaxed: true, oceansMaxed: true, venusMaxed: false,
          won: true, winStreak: 2, cardsPlayedList: [], generations: 6,
        },
      });
      expect(manager.getProfile(profile.id)!.stats.fastestWin).eq(6);
    });
  });

  describe('Deck Priority, Mastery, Prelude Bans, and Serialization', () => {
    const singletonProfiles = () =>
      (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles;

    it('biases prioritized cards toward the top of the draw pile', () => {
      const profile = manager.createProfile('priority-test');
      const progress = grantCardLevels(createCardProgress(), 5);
      for (let i = 0; i < 5; i++) {
        purchaseCardUpgrade(progress, 'deck_priority', CardType.ACTIVE);
      }
      setCardProgress(profile, CardName.ANTS, progress);
      singletonProfiles().set(profile.id, profile);

      try {
        const [game] = testGame(1);
        const idx = game.projectDeck.drawPile.findIndex((c) => c.name === CardName.ANTS);
        expect(idx).to.be.greaterThan(-1);
        // Move ANTS to the very bottom (index 0) of the draw pile
        const [antsCard] = game.projectDeck.drawPile.splice(idx, 1);
        game.projectDeck.drawPile.unshift(antsCard);
        expect(game.projectDeck.drawPile[0].name).eq(CardName.ANTS);

        applyDeckPriorityBias(game.projectDeck, profile.id);
        const newIdx = game.projectDeck.drawPile.findIndex((c) => c.name === CardName.ANTS);
        // Rank 5 shifts 75% toward top (end of drawPile)
        expect(newIdx).to.be.greaterThan(Math.floor(game.projectDeck.drawPile.length * 0.6));
      } finally {
        singletonProfiles().delete(profile.id);
      }
    });

    it('guarantees mastered project, corporation, and prelude cards without wiping decks when inactive cards are mastered', () => {
      const profile = manager.createProfile('mastery-safe-test');
      const projectProg = grantCardLevels(createCardProgress(), 3);
      purchaseCardUpgrade(projectProg, 'mastery', CardType.ACTIVE);
      setCardProgress(profile, CardName.ANTS, projectProg);

      const corpProg = grantCardLevels(createCardProgress(), 3);
      purchaseCardUpgrade(corpProg, 'mastery', CardType.CORPORATION);
      setCardProgress(profile, CardName.ECOLINE, corpProg);

      // Master a Venus card while Venus expansion is NOT unlocked — must not throw or wipe deck
      const inactiveProg = grantCardLevels(createCardProgress(), 3);
      purchaseCardUpgrade(inactiveProg, 'mastery', CardType.ACTIVE);
      setCardProgress(profile, CardName.DIRIGIBLES, inactiveProg);

      singletonProfiles().set(profile.id, profile);

      try {
        const [game] = testGame(1);
        const initialSize = game.projectDeck.drawPile.length;
        const initialDiscardSize = game.projectDeck.discardPile.length;
        const drawnProjects = drawRoguelikeInitialCards(game.projectDeck, game, 5, profile.id);
        expect(drawnProjects.map(toName)).to.include(CardName.ANTS);
        expect(drawnProjects).to.have.length(5);
        // Verify deck was NOT wiped/discarded
        expect(game.projectDeck.discardPile).to.have.length(initialDiscardSize);
        expect(game.projectDeck.drawPile.length).eq(initialSize - 5);

        const drawnCorps = drawRoguelikeInitialCards(game.corporationDeck, game, 2, profile.id);
        expect(drawnCorps.map(toName)).to.include(CardName.ECOLINE);
      } finally {
        singletonProfiles().delete(profile.id);
      }
    });

    it('filters banned prelude cards even when prelude expansion flag is false', () => {
      const profile = manager.createProfile('prelude-ban-test');
      profile.upgradeTree.unlockedNodes = ['prelude_1', 'ban_slots_1'];
      profile.upgradeTree.bannedCards = [CardName.LOAN];
      singletonProfiles().set(profile.id, profile);

      try {
        const opts = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS)!;
        const player = new Player('Solo', 'blue', false, 0, 'p-ban-test');
        const game = Game.newInstance('g-ban-test', [player], player.id, 's-ban-test', opts, new SeededRandom(42));

        const allPreludes = [
          ...player.dealtPreludeCards.map(toName),
          ...game.preludeDeck.drawPile.map(toName),
        ];
        expect(allPreludes).to.not.include(CardName.LOAN);
      } finally {
        singletonProfiles().delete(profile.id);
      }
    });

    it('preserves roguelikeData and roguelikeXPSummary across serialize/deserialize', () => {
      const profile = manager.createProfile('serialize-test');
      profile.upgradeTree.unlockedNodes = ['mc_1', 'steel_1'];
      profile.ascensionTree.unlockedNodes = ['asc_cost_1'];
      singletonProfiles().set(profile.id, profile);

      try {
        const opts = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS)!;
        const player = new Player('Solo', 'blue', false, 0, 'p-ser-test');
        const game = Game.newInstance('g-ser-test', [player], player.id, 's-ser-test', opts, new SeededRandom(7));

        expect(player.roguelikeData).is.not.undefined;
        expect(player.roguelikeData!.cardCostIncrease).eq(1);
        expect(player.roguelikeData!.startingMCBonus).eq(5);

        const serialized = game.serialize();
        const restored = Game.deserialize(serialized);
        const restoredPlayer = restored.players[0];

        expect(restoredPlayer.roguelikeData).to.deep.equal(player.roguelikeData);
        expect(restoredPlayer.roguelikeData!.cardCostIncrease).eq(1);
      } finally {
        singletonProfiles().delete(profile.id);
      }
    });
  });

  describe('Abort exploit prevention and XPCalculator', () => {
    const singletonProfiles = () =>
      (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles;

    it('rejects duplicate abort requests and never counts aborted runs as wins', async () => {
      const profile = ProfileManager.getInstance().createProfile('abort-guard-test');
      try {
        const opts = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS)!;
        const player = TestPlayer.BLUE.newPlayer();
        const game = Game.newInstance('g-abort-test', [player], player.id, 's-abort-test', opts, new SeededRandom(99));
        // Even if player reached solo TR win threshold, aborting must NOT count as a win.
        player.setTerraformRating(65);

        const scaffolding = new RouteTestScaffolding();
        scaffolding.ctx.gameLoader.add(game);

        const sendAbort = async () => {
          scaffolding.req.method = 'POST';
          const res = new MockResponse();
          const promise = ApiRoguelikeAbort.INSTANCE.processRequest(scaffolding.req, res, scaffolding.ctx);
          scaffolding.req.emitString(JSON.stringify({playerId: player.id}));
          scaffolding.req.emitter.emit('end');
          await promise;
          return res;
        };

        const first = await sendAbort();
        expect(first.statusCode).eq(200);
        expect(game.phase).eq(Phase.END);
        expect(game.roguelikeXPSummary).is.not.undefined;
        expect(game.roguelikeXPSummary!.runStats.won).eq(false);
        const xpAfterFirst = ProfileManager.getInstance().getProfile(profile.id)!.totalXP;
        expect(xpAfterFirst).to.be.greaterThan(0);

        // Second abort attempt MUST fail with 400 and award zero additional XP.
        const second = await sendAbort();
        expect(second.statusCode).eq(400);
        expect(ProfileManager.getInstance().getProfile(profile.id)!.totalXP).eq(xpAfterFirst);
      } finally {
        ProfileManager.getInstance().deleteProfile(profile.id);
        singletonProfiles().delete(profile.id);
      }
    });

    it('collectRunStats treats aborted runs as losses even when globals are maxed', () => {
      const profile = manager.createProfile('xp-abort-loss');
      const [game, player] = testGame(1, {soloTR: true});
      player.setTerraformRating(70);
      const stats = XPCalculator.collectRunStats(game, player, profile, true);
      expect(stats.won).eq(false);
      expect(stats.winStreak).eq(0);
    });
  });
});
