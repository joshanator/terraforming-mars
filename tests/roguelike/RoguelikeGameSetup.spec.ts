import {expect} from 'chai';
import {mkdtempSync, rmSync} from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as constants from '../../src/common/constants';
import {calculateUpgradeBonuses} from '../../src/common/roguelike/UpgradeTreeState';
import {computeRoguelikePreludeCounts, buildRoguelikeGameOptions, getRoguelikeCorporationCount, getRoguelikeSettings, pickRandomRoguelikeBoard, ROGUELIKE_BOARD_POOL} from '../../src/server/roguelike/RoguelikeGameSetup';
import {ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES} from '../../src/common/roguelike/constants';
import {DEFAULT_GAME_OPTIONS} from '../../src/server/game/GameOptions';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {createProfile, getAvailableUpgradePoints} from '../../src/common/roguelike/Profile';
import {XPReward} from '../../src/common/roguelike/XPReward';
import {CardName} from '../../src/common/cards/CardName';
import {ConstRandom} from '../../src/common/utils/Random';
import {BoardName} from '../../src/common/boards/BoardName';

describe('RoguelikeGameSetup', () => {
  it('includes all official and fan-made boards in the roguelike pool', () => {
    expect(ROGUELIKE_BOARD_POOL).to.deep.equal(Object.values(BoardName));
  });

  it('picks a board from the roguelike pool', () => {
    const board = pickRandomRoguelikeBoard(new ConstRandom(0.5));
    expect(ROGUELIKE_BOARD_POOL).to.include(board);
  });

  it('calculates corporation choices from upgrade tree', () => {
    const bonuses = calculateUpgradeBonuses({
      unlockedNodes: ['corp_choices_1', 'corp_choices_2'],
      bannedCards: [],
    });
    expect(bonuses.corporationChoices).eq(2);
  });

  it('deals extra corporations in roguelike mode', () => {
    const profile = createProfile('test');
    profile.upgradeTree.unlockedNodes = ['corp_choices_1'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const count = getRoguelikeCorporationCount({
      ...DEFAULT_GAME_OPTIONS,
      roguelikeProfileId: profile.id,
    });

    expect(count).eq(constants.CORPORATION_CARDS_DEALT_PER_PLAYER + 1);
  });

  it('uses zero base prelude options and caps upgrade choices at six', () => {
    expect(computeRoguelikePreludeCounts(2, 0, 0)).to.deep.equal({
      extraChoices: 0,
      preludesDealt: 2,
      preludesKept: 2,
    });

    expect(computeRoguelikePreludeCounts(1, 2, 0)).to.deep.equal({
      extraChoices: 2,
      preludesDealt: 3,
      preludesKept: 1,
    });

    expect(computeRoguelikePreludeCounts(2, 999, 2)).to.deep.equal({
      extraChoices: ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES + 2,
      preludesDealt: 2 + ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES + 2,
      preludesKept: 2,
    });
  });

  it('applies ascension bonuses to run settings', () => {
    const profile = createProfile('ascension-test');
    profile.ascensionTree.unlockedNodes = [
      'asc_prelude_slot_1',
      'asc_prelude_slot_2',
      'asc_corp_1',
      'asc_cycle_1',
      'asc_cycle_2',
      'asc_cycle_3',
      'asc_blueprint_1',
      'asc_blueprint_2',
    ];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const settings = getRoguelikeSettings(profile.id)!;
    expect(settings.preludeSlots).eq(2);
    expect(settings.corporationChoices).eq(constants.CORPORATION_CARDS_DEALT_PER_PLAYER + 1);
    expect(settings.startingUpgradePoints).eq(3);
    expect(settings.cardStartingLevel).eq(2);
  });

  it('run length uses upgrade-tree and ascension generation bonuses', () => {
    const profile = createProfile('generation-test');
    profile.upgradeTree.unlockedNodes = ['generation_1'];
    profile.ascensionTree.unlockedNodes = ['asc_gen_1', 'asc_buff_gen'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const settings = getRoguelikeSettings(profile.id)!;
    expect(settings.totalGenerations).eq(11);

    profile.ascensionTree.unlockedNodes = ['asc_mandate_1'];
    expect(getRoguelikeSettings(profile.id)!.totalGenerations).eq(12);

    profile.upgradeTree.unlockedNodes = [];
    expect(getRoguelikeSettings(profile.id)!.totalGenerations).eq(11);
  });

  it('enables expansions from ascension unlocks when starting a run', () => {
    const profile = createProfile('expansion-test');
    profile.ascensionTree.unlockedNodes = ['asc_moon', 'asc_venus', 'asc_colonies', 'asc_turmoil', 'asc_ares', 'asc_pathfinders'];
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const gameOptions = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS)!;
    expect(gameOptions.expansions.moon).eq(true);
    expect(gameOptions.expansions.venus).eq(true);
    expect(gameOptions.expansions.colonies).eq(true);
    expect(gameOptions.expansions.turmoil).eq(true);
    expect(gameOptions.expansions.ares).eq(true);
    expect(gameOptions.expansions.pathfinders).eq(true);
    expect(gameOptions.requiresMoonTrackCompletion).eq(true);
    expect(gameOptions.requiresVenusTrackCompletion).eq(true);
    expect(getRoguelikeSettings(profile.id)!.totalGenerations).eq(10);

    profile.ascensionTree.unlockedNodes = [];
    const baseOptions = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS)!;
    expect(baseOptions.expansions.moon).eq(false);
    expect(baseOptions.expansions.venus).eq(false);
    expect(baseOptions.expansions.colonies).eq(false);
    expect(baseOptions.expansions.turmoil).eq(false);
    expect(baseOptions.expansions.ares).eq(false);
    expect(baseOptions.expansions.pathfinders).eq(false);
    expect(baseOptions.requiresMoonTrackCompletion).eq(false);
    expect(baseOptions.requiresVenusTrackCompletion).eq(false);
  });

  it('includes the banked highest ascension record in run XP settings', () => {
    const profile = createProfile('record-mult-test');
    profile.highestAscensionPointsRecord = 2;
    (ProfileManager.getInstance() as unknown as {profiles: Map<string, unknown>}).profiles.set(profile.id, profile);

    const settings = getRoguelikeSettings(profile.id)!;
    expect(settings.ascension.highestAscensionRecordXPMultiplier).eq(1.14);
  });
});

describe('ProfileManager ascend', () => {
  let tmpDir: string;
  let manager: ProfileManager;

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tfm-roguelike-test-'));
    manager = new ProfileManager(tmpDir);
  });

  afterEach(() => {
    rmSync(tmpDir, {recursive: true, force: true});
  });

  it('resets the cycle with starting upgrade points', () => {
    const profile = manager.createProfile('ascend-test');
    profile.upgradeTree.unlockedNodes = ['ascension_unlock'];
    profile.totalXP = 1000;
    profile.ascensionTree.unlockedNodes = ['asc_cycle_1', 'asc_cycle_2', 'asc_blueprint_1'];

    const result = manager.ascend(profile.id);
    expect(result.success).eq(true);
    expect(result.pointsEarned).eq(1);
    expect(result.profile!.totalXP).eq(0);
    expect(result.profile!.ascensionCycleStartXP).eq(0);
    expect(getAvailableUpgradePoints(result.profile!)).eq(2);
    expect(result.profile!.upgradeTree.unlockedNodes).to.deep.equal([]);
    expect(result.profile!.ascensionCount).eq(1);
    expect(result.profile!.ascensionPoints).eq(1);
    expect(result.profile!.cardProgress).to.deep.equal([]);
    expect(result.profile!.highestAscensionPointsRecord).eq(1);
  });

  it('applies card starting level when recording card progress', () => {
    const profile = manager.createProfile('ascend-starting-level');
    profile.ascensionTree.unlockedNodes = ['asc_blueprint_1'];

    const zeroXP: XPReward = {
      vpXP: 0,
      cardsPlayedXP: 0,
      tilesPlacedXP: 0,
      parameterBonusXP: 0,
      baseXP: 0,
      winMultiplier: 1,
      winStreakMultiplier: 1,
      winStreak: 0,
      ascensionMultiplier: 1,
      ascensionRecordMultiplier: 1,
      upgradeMultiplier: 1,
      abortPenaltyMultiplier: 1,
      subtotal: 0,
      total: 0,
      multiplierBreakdown: {groups: []},
    };

    const updated = manager.applyRunRewards(profile.id, {
      profileXP: zeroXP,
      runStats: {
        finalVP: 0,
        startingVP: 0,
        won: false,
        cardsPlayed: 1,
        cardsPlayedList: [CardName.ANTS],
        tilesPlaced: 0,
        temperatureMaxed: false,
        oxygenMaxed: false,
        oceansMaxed: false,
        venusMaxed: false,
        winStreak: 0,
      },
      cardsProgressed: [CardName.ANTS],
    });
    const cardProgress = updated!.cardProgress.find((entry) => entry.cardName === CardName.ANTS);
    expect(cardProgress?.progress.level).eq(1);
  });
});
