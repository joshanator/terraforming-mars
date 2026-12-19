import {expect} from 'chai';
import {mkdtempSync, rmSync} from 'fs';
import * as os from 'os';
import * as path from 'path';
import {testGame} from '../TestGame';
import {
  RUN_RELICS,
  RunRelicId,
  SUPPLY_DROP_GENERATIONS,
  getRunRelic,
  rollSupplyDropRelics,
} from '../../src/common/roguelike/RunRelics';
import {
  RunContractMetrics,
  evaluateAllContracts,
  getRunContract,
  rollContractChoices,
  rollRunContracts,
} from '../../src/common/roguelike/RunContracts';
import {calculateXPReward} from '../../src/common/roguelike/XPReward';
import {ROGUELIKE_WIN_TR} from '../../src/common/roguelike/constants';
import {MAX_RUN_HISTORY} from '../../src/common/roguelike/Profile';
import {
  applyRunRelic,
  maybeQueueSupplyDrop,
  queueInitialContractDraft,
  resolvePendingContractDraft,
} from '../../src/server/roguelike/RunModifiers';
import {
  createDeterministicRoguelikeRng,
  pickRandomRoguelikeBoard,
} from '../../src/server/roguelike/RoguelikeGameSetup';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {simulateSingleRun} from '../../src/server/roguelike/PlaytestAgent';
import {OrOptions} from '../../src/server/inputs/OrOptions';
import {CardName} from '../../src/common/cards/CardName';

describe('Phase 4 Roguelike Features', () => {
  describe('Orbital Supply Drop Relics', () => {
    it('rolls 3 distinct relics from diverse categories and excludes already-chosen relics', () => {
      const rng = createDeterministicRoguelikeRng('relic-test-seed');
      const firstDrop = rollSupplyDropRelics((max) => rng.nextInt(max), []);
      expect(firstDrop).to.have.length(3);
      expect(new Set(firstDrop.map((r) => r.id)).size).to.eq(3);
      expect(new Set(firstDrop.map((r) => r.category)).size).to.eq(3);

      const secondDrop = rollSupplyDropRelics(
        (max) => rng.nextInt(max),
        firstDrop.map((r) => r.id),
      );
      expect(secondDrop).to.have.length(3);
      for (const relic of secondDrop) {
        expect(firstDrop.map((r) => r.id)).to.not.include(relic.id);
      }
    });

    it('applies relic effects and records chosenRelics on player roguelikeData', () => {
      const [game, player] = testGame(1, {soloTR: true});
      player.roguelikeData = {startingVP: player.terraformRating};

      const startTR = player.terraformRating;
      const startMC = player.megaCredits;
      applyRunRelic(player, getRunRelic('relic_terraform_charter')!);
      expect(player.terraformRating).to.eq(startTR + 2);
      expect(player.megaCredits).to.eq(startMC + 6);
      expect(player.roguelikeData.chosenRelics).to.deep.eq(['relic_terraform_charter']);

      const startSteelProd = player.production.steel;
      const startSteel = player.steel;
      applyRunRelic(player, getRunRelic('relic_deep_core_drill')!);
      expect(player.production.steel).to.eq(startSteelProd + 1);
      expect(player.steel).to.eq(startSteel + 3);
      expect(player.roguelikeData.chosenRelics).to.deep.eq([
        'relic_terraform_charter',
        'relic_deep_core_drill',
      ]);
    });

    it('queues a pendingRelicDraft once on the base milestone generation (Gen 4)', () => {
      const [game, player] = testGame(1, {soloTR: true, roguelikeProfileId: 'test-profile'});
      player.roguelikeData = {startingVP: player.terraformRating};

      game.generation = 2;
      maybeQueueSupplyDrop(game);
      expect(player.roguelikeData.pendingRelicDraft).to.be.undefined;

      game.generation = 4;
      const draft = maybeQueueSupplyDrop(game);
      expect(draft).to.not.be.undefined;
      expect(draft?.choices).to.have.length(3);
      expect(player.roguelikeData.pendingRelicDraft?.id).to.eq(draft?.id);

      // Re-invoking on the same generation does not queue a duplicate supply drop.
      const second = maybeQueueSupplyDrop(game);
      expect(second).to.be.undefined;
    });

    it('has valid definitions for every relic', () => {
      const ids = new Set<RunRelicId>();
      for (const relic of RUN_RELICS) {
        expect(relic.name.length).to.be.greaterThan(0);
        expect(relic.description.length).to.be.greaterThan(0);
        ids.add(relic.id);
      }
      expect(ids.size).to.eq(RUN_RELICS.length);
    });
  });

  describe('Mission Contracts & Step XP', () => {
    it('starts with 1 contract slot drafted from 2 distinct Luck-weighted choices', () => {
      const [game, player] = testGame(1, {soloTR: true, roguelikeProfileId: 'test-profile'});
      player.roguelikeData = {startingVP: player.terraformRating};

      const draft = queueInitialContractDraft(game);
      expect(draft).to.not.be.undefined;
      expect(draft!.picksRemaining).to.eq(1);
      expect(draft!.totalPicks).to.eq(1);
      expect(draft!.choicesPerPick).to.eq(2);
      expect(draft!.choices).to.have.length(2);
      expect(new Set(draft!.choices).size).to.eq(2);

      const picked = resolvePendingContractDraft(game, player, draft!.id, draft!.choices[0]);
      expect(picked).to.not.be.undefined;
      expect(player.roguelikeData.contracts).to.deep.eq([draft!.choices[0]]);
      expect(player.roguelikeData.pendingContractDraft).to.be.undefined;
    });

    it('shifts rolled contract rarities toward Rare/Epic/Legendary with higher Luck', () => {
      const rngLow = createDeterministicRoguelikeRng('contract-luck-low');
      const rngHigh = createDeterministicRoguelikeRng('contract-luck-high');
      const highRarities = new Set(['rare', 'epic', 'legendary']);
      let lowHighCount = 0;
      let highHighCount = 0;

      for (let i = 0; i < 300; i++) {
        const low = rollContractChoices((max) => rngLow.nextInt(max), [], 2, 0);
        const high = rollContractChoices((max) => rngHigh.nextInt(max), [], 2, 60);
        for (const id of low) {
          if (highRarities.has(getRunContract(id)!.rarity)) {
            lowHighCount++;
          }
        }
        for (const id of high) {
          if (highRarities.has(getRunContract(id)!.rarity)) {
            highHighCount++;
          }
        }
      }
      expect(highHighCount).to.be.greaterThan(lowHighCount);
    });

    it('evaluates contract progress and completion accurately', () => {
      const metrics: RunContractMetrics = {
        cardsPlayed: 10,
        tilesPlaced: 4,
        greeneriesPlaced: 3,
        trGained: 15,
        totalProduction: 9,
        earnedVP: 52,
        spaceTags: 4,
        scienceTags: 2,
        buildingTags: 5,
        temperatureMaxed: true,
        oxygenMaxed: false,
        oceansMaxed: false,
      };
      const progress = evaluateAllContracts(
        ['contract_card_starter', 'contract_science_guild', 'contract_max_temp', 'contract_full_terraform'],
        metrics,
      );
      expect(progress[0].completed).to.eq(true);
      expect(progress[0].current).to.eq(8);
      expect(progress[0].rarity).to.eq('common');
      expect(progress[1].completed).to.eq(false);
      expect(progress[1].current).to.eq(2);
      expect(progress[2].completed).to.eq(true);
      expect(progress[3].completed).to.eq(false);
      expect(progress[3].current).to.eq(1);
      expect(progress[3].target).to.eq(3);
      expect(progress[3].rarity).to.eq('legendary');
    });

    it('includes global parameter step XP and contract bonus XP in baseXP', () => {
      const reward = calculateXPReward({
        finalVP: 30,
        startingVP: 10,
        won: false,
        cardsPlayed: 8,
        cardsPlayedList: [],
        tilesPlaced: 2,
        temperatureMaxed: false,
        oxygenMaxed: false,
        oceansMaxed: false,
        venusMaxed: false,
        winStreak: 0,
        globalParameterSteps: 10,
        contractBonusXP: 65,
      }, 1);
      expect(reward.parameterStepsXP).to.eq(20);
      expect(reward.contractBonusXP).to.eq(65);
      expect(reward.baseXP).to.eq(
        reward.vpXP +
        reward.cardsPlayedXP +
        reward.tilesPlacedXP +
        reward.parameterBonusXP +
        20 +
        65,
      );
    });
  });

  describe('Deterministic Seeded Runs, Win Target, & Run History', () => {
    it('produces identical board and RNG sequences for the same seed', () => {
      const rngA = createDeterministicRoguelikeRng('2026-12-19');
      const rngB = createDeterministicRoguelikeRng('2026-12-19');
      const rngC = createDeterministicRoguelikeRng('2026-12-20');

      expect(pickRandomRoguelikeBoard(rngA)).to.eq(pickRandomRoguelikeBoard(rngB));
      expect(rollRunContracts((m) => rngA.nextInt(m))).to.deep.eq(
        rollRunContracts((m) => rngB.nextInt(m)),
      );
      const seqA = Array.from({length: 5}, () => rngA.nextInt(1000));
      const seqB = Array.from({length: 5}, () => rngB.nextInt(1000));
      const seqC = Array.from({length: 5}, () => rngC.nextInt(1000));
      expect(seqA).to.deep.eq(seqB);
      expect(seqA).to.not.deep.eq(seqC);
    });

    it('uses ROGUELIKE_WIN_TR for roguelike soloTR while preserving 63 TR for standard soloTR', () => {
      const [roguelikeGame, rlPlayer] = testGame(1, {soloTR: true, roguelikeProfileId: 'rl-win-test'});
      rlPlayer.setTerraformRating(ROGUELIKE_WIN_TR - 1);
      expect(roguelikeGame.isSoloModeWin()).to.eq(false);
      rlPlayer.setTerraformRating(ROGUELIKE_WIN_TR);
      expect(roguelikeGame.isSoloModeWin()).to.eq(true);

      const [standardGame, stdPlayer] = testGame(1, {soloTR: true});
      stdPlayer.setTerraformRating(ROGUELIKE_WIN_TR);
      expect(standardGame.isSoloModeWin()).to.eq(false);
      stdPlayer.setTerraformRating(63);
      expect(standardGame.isSoloModeWin()).to.eq(true);
    });

    it('records capped runHistory entries in ProfileManager.applyRunRewards', () => {
      const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tfm-rl-history-'));
      try {
        const manager = new ProfileManager(tmpDir);
        const profile = manager.createProfile('history-tester');
        const xp = calculateXPReward({
          finalVP: 40,
          startingVP: 10,
          won: true,
          cardsPlayed: 10,
          cardsPlayedList: [CardName.ANTS],
          tilesPlaced: 3,
          temperatureMaxed: false,
          oxygenMaxed: false,
          oceansMaxed: false,
          venusMaxed: false,
          winStreak: 1,
        }, 1);

        for (let i = 0; i < MAX_RUN_HISTORY + 5; i++) {
          manager.applyRunRewards(profile.id, {
            profileXP: xp,
            runStats: {
              finalVP: 40 + i,
              startingVP: 10,
              won: i % 2 === 0,
              cardsPlayed: 10,
              cardsPlayedList: [CardName.ANTS],
              tilesPlaced: 3,
              temperatureMaxed: false,
              oxygenMaxed: false,
              oceansMaxed: false,
              venusMaxed: false,
              winStreak: 1,
              generations: 10,
              boardName: 'tharsis',
              corporationName: 'CrediCor',
              relicsChosen: ['relic_orbital_grant'],
              contractsCompleted: 2,
              contractsTotal: 3,
              seed: `seed-${i}`,
            },
            cardsProgressed: [CardName.ANTS],
          });
        }

        const updated = manager.getProfile(profile.id)!;
        expect(updated.runHistory).to.have.length(MAX_RUN_HISTORY);
        // Most recent run is stored first
        expect(updated.runHistory![0].seed).to.eq(`seed-${MAX_RUN_HISTORY + 4}`);
        expect(updated.runHistory![0].corporationName).to.eq('CrediCor');
        expect(updated.runHistory![0].relics).to.deep.eq(['relic_orbital_grant']);
        expect(updated.runHistory![0].contractsCompleted).to.eq(2);
      } finally {
        rmSync(tmpDir, {recursive: true, force: true});
      }
    });
  });

  describe('Headless PlaytestAgent smoke test', () => {
    it('completes a full seeded roguelike run cleanly with zero stalls', () => {
      const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tfm-rl-agent-'));
      try {
        const manager = new ProfileManager(tmpDir);
        const profile = manager.createProfile('agent-smoke');
        (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(
          profile.id,
          profile,
        );

        const result = simulateSingleRun({
          profileId: profile.id,
          seed: 20261219,
          persona: 'terraformer',
        });
        expect(result.stalled).to.eq(false);
        expect(result.generations).to.be.at.least(8);
        expect(result.finalTR).to.be.greaterThan(10);
        expect(result.chosenRelics.length).to.be.at.least(1);
        expect(result.xpEarned).to.be.greaterThan(0);
      } finally {
        rmSync(tmpDir, {recursive: true, force: true});
      }
    });
  });
});
