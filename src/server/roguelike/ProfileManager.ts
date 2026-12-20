import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'fs';
import * as path from 'path';
import {
  RoguelikeProfile,
  RoguelikeActiveRun,
  CreateProfileOptions,
  RunHistoryEntry,
  MAX_RUN_HISTORY,
  ProfileStats,
  createProfile,
  createProfileStats,
  isValidProfile,
  getCardProgress,
  setCardProgress,
  getAvailableUpgradePoints,
  isAscensionUnlocked,
  getAvailableAscensionPoints,
  getPendingAscensionPoints,
  getProfileProgressionSpeed,
  canAscend,
  isAscensionTreeAvailable,
  PROFILE_VERSION,
} from '../../common/roguelike/Profile';
import {RunRelicId} from '../../common/roguelike/RunRelics';
import {RunContractId} from '../../common/roguelike/RunContracts';
import {RunEventType} from '../../common/roguelike/RunEvents';
import {
  ALL_RUN_PROTOCOLS,
  RunProtocolId,
  computeProtocolEffects,
  evaluateRunProtocolUnlocks,
  getRunProtocol,
} from '../../common/roguelike/RunProtocols';
import {getEarnedAscensionPoints} from '../../common/roguelike/AscensionPoints';
import {createUpgradeTreeState} from '../../common/roguelike/UpgradeTreeState';
import {RunStats} from '../../common/roguelike/XPReward';
import {
  CardProgress,
  createCardProgress,
  recordCardPlays,
  applyCardProgressMultiplier,
  applyCardStartingLevel,
  getCardProgressMultiplier,
} from '../../common/roguelike/CardProgress';
import {
  AutoUpgradeStrategy,
  applyAutoCardUpgrade,
  purchaseCardUpgrade as purchaseCardUpgradeOnProgress,
  recomputeCardBonuses,
} from '../../common/roguelike/CardUpgrade';
import {
  UpgradeNodeId,
  getUpgradeNode,
  canUnlockNode,
} from '../../common/roguelike/UpgradeNode';
import {
  calculateUpgradeBonuses,
  ComputedUpgradeBonuses,
} from '../../common/roguelike/UpgradeTreeState';
import {
  AscensionNodeId,
  getAscensionNode,
  canUnlockAscensionNode,
  createAscensionTreeState,
  computeAscensionEffects,
  getAscensionCardProgressMultiplier,
  getAscensionUnlockCost,
  getSpentAscensionPointsFromUnlocks,
} from '../../common/roguelike/AscensionTree';
import {getLevel, getXPForUpgradePoints} from '../../common/roguelike/Leveling';
import {RunXPSummary} from '../../common/roguelike/XPReward';
import {CardName} from '../../common/cards/CardName';
import {CardType} from '../../common/cards/CardType';
import {newCard} from '../createCard';
import {FirestoreProfileStore, IProfileStore} from './FirestoreProfileStore';
import {getFirebaseProjectId} from './FirebaseAuthVerifier';

const defaultProfilesFolder = path.resolve(process.cwd(), './db/roguelike-profiles');
const SAFE_PROFILE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

interface CardMetadata {
  type: CardType;
  cost: number | undefined;
}

const cardMetadataCache = new Map<CardName, CardMetadata>();

function getCardMetadata(cardName: CardName): CardMetadata {
  let meta = cardMetadataCache.get(cardName);
  if (!meta) {
    const card = newCard(cardName);
    meta = {type: card.type, cost: card.cost};
    cardMetadataCache.set(cardName, meta);
  }
  return meta;
}

/**
 * Manages roguelike player profiles with either Firestore persistence
 * (when FIRESTORE_DATABASE_ID is set) or atomic JSON file persistence.
 */
export class ProfileManager {
  private static instance: ProfileManager | undefined;
  private readonly profilesFolder: string;
  private readonly store: IProfileStore | undefined;
  private profiles: Map<string, RoguelikeProfile> = new Map();
  private cardProgressIndex: Map<string, Map<CardName, CardProgress>> = new Map();

  constructor(profilesFolder?: string, store?: IProfileStore) {
    this.profilesFolder = path.resolve(profilesFolder ?? defaultProfilesFolder);
    if (store) {
      this.store = store;
    } else if (!profilesFolder && process.env.FIRESTORE_DATABASE_ID) {
      this.store = new FirestoreProfileStore({
        projectId: getFirebaseProjectId(),
        databaseId: process.env.FIRESTORE_DATABASE_ID,
      });
    }
  }

  public static getInstance(): ProfileManager {
    if (!ProfileManager.instance) {
      ProfileManager.instance = new ProfileManager();
    }
    return ProfileManager.instance;
  }

  /** Validate a profile ID to prevent path traversal. */
  public static isSafeProfileId(profileId: string): boolean {
    return SAFE_PROFILE_ID_RE.test(profileId);
  }

  /** Rebuild the O(1) card progress lookup index for a profile. */
  private indexProfileCards(profile: RoguelikeProfile): Map<CardName, CardProgress> {
    const map = new Map<CardName, CardProgress>();
    for (const entry of profile.cardProgress) {
      const meta = getCardMetadata(entry.cardName);
      recomputeCardBonuses(entry.progress, meta.type, meta.cost);
      map.set(entry.cardName, entry.progress);
    }
    this.cardProgressIndex.set(profile.id, map);
    return map;
  }

  /** Get or build the O(1) card progress lookup map for a profile. */
  private getCardProgressMap(profile: RoguelikeProfile): Map<CardName, CardProgress> {
    const existing = this.cardProgressIndex.get(profile.id);
    if (existing && existing.size === profile.cardProgress.length) {
      return existing;
    }
    return this.indexProfileCards(profile);
  }

  /** Initialize the profile manager and load existing profiles */
  public async initialize(): Promise<void> {
    if (this.store) {
      console.log('Initializing roguelike profiles from Firestore');
      const rawProfiles = await this.store.loadAll();
      for (const raw of rawProfiles) {
        if (isValidProfile(raw)) {
          const migratedProfile = this.migrateProfile(raw);
          this.profiles.set(migratedProfile.id, migratedProfile);
          this.indexProfileCards(migratedProfile);
        }
      }
      console.log(`Loaded ${this.profiles.size} roguelike profiles from Firestore`);
      return;
    }

    console.log(`Initializing roguelike profiles at ${this.profilesFolder}`);

    if (!existsSync(this.profilesFolder)) {
      mkdirSync(this.profilesFolder, {recursive: true});
    }

    this.loadAllProfiles();
  }

  /** Flush any pending async persistence writes (used in tests/shutdown). */
  public async flush(): Promise<void> {
    if (this.store) {
      await this.store.flush();
    }
  }

  /** Load all profiles from disk */
  private loadAllProfiles(): void {
    const entries = readdirSync(this.profilesFolder, {withFileTypes: true});

    for (const dirent of entries) {
      if (dirent.isFile() && dirent.name.endsWith('.json')) {
        this.loadProfileFromFile(dirent.name);
      }
    }

    console.log(`Loaded ${this.profiles.size} roguelike profiles`);
  }

  /**
   * Read a single profile file from disk, validate/migrate it, and cache it in
   * memory. Returns the loaded profile, or undefined if the file is missing or
   * invalid. Used both on startup and for on-demand hard reloads.
   */
  private loadProfileFromFile(fileName: string): RoguelikeProfile | undefined {
    try {
      const filePath = path.resolve(this.profilesFolder, fileName);
      if (!filePath.startsWith(this.profilesFolder + path.sep)) {
        console.error(`Rejected out-of-bounds profile path: ${fileName}`);
        return undefined;
      }
      const text = readFileSync(filePath, 'utf-8');
      const profile = JSON.parse(text);

      if (isValidProfile(profile)) {
        const migratedProfile = this.migrateProfile(profile);
        this.profiles.set(migratedProfile.id, migratedProfile);
        this.indexProfileCards(migratedProfile);
        return migratedProfile;
      }

      console.error(`Invalid profile format: ${fileName}`);
    } catch (e) {
      console.error(`Error loading profile ${fileName}:`, e);
    }
    return undefined;
  }

  /**
   * Force a re-read of a single profile from disk, replacing the in-memory copy.
   * Rejects unsafe profile IDs to prevent path traversal.
   */
  public reloadProfile(profileId: string): RoguelikeProfile | undefined {
    if (!ProfileManager.isSafeProfileId(profileId)) {
      return undefined;
    }
    if (this.store) {
      return this.profiles.get(profileId);
    }
    const filePath = this.getFilename(profileId);
    if (!existsSync(filePath)) {
      this.profiles.delete(profileId);
      this.cardProgressIndex.delete(profileId);
      return undefined;
    }
    return this.loadProfileFromFile(`${profileId}.json`);
  }

  /** Migrate profile to current version if needed */
  private migrateProfile(profile: RoguelikeProfile): RoguelikeProfile {
    if (profile.version === PROFILE_VERSION &&
        profile.ascensionTree !== undefined &&
        profile.ascensionStats !== undefined &&
        profile.ascensionCycleStartXP !== undefined) {
      return profile;
    }

    let migrated = profile;

    if (migrated.version < 3 ||
        migrated.ascensionTree === undefined ||
        migrated.ascensionStats === undefined) {
      // v1 -> v2: ascension became an upgrade tree. Add an empty ascension tree
      // for profiles that predate it.
      const ascensionTree = migrated.ascensionTree ?? createAscensionTreeState();

      // v2 -> v3: ascension points became an explicit, persisted currency earned
      // by ascending (rather than being derived from totalXP). Grandfather
      // existing players by crediting them the points their current XP had
      // earned, so previously-spent ascension nodes stay paid for. Also seed the
      // current-ascension stats from their lifetime stats (they're still on their
      // first ascension cycle).
      const migratedAscensionPoints = Math.max(
        migrated.ascensionPoints ?? 0,
        getEarnedAscensionPoints(migrated.totalXP),
      );

      migrated = {
        ...migrated,
        ascensionTree,
        ascensionCount: migrated.ascensionCount ?? 0,
        ascensionPoints: migratedAscensionPoints,
        ascensionStats: migrated.ascensionStats ?? {...migrated.stats},
        version: 3,
      };
    }

    if (migrated.version < 4) {
      // v3 -> v4: steel/titanium became 3-level chains (+1 per level instead of
      // +2 in one tier). Grandfather existing unlocks so players keep their +2.
      const unlocked = new Set(migrated.upgradeTree.unlockedNodes);
      if (unlocked.has('steel_1') && !unlocked.has('steel_2')) {
        unlocked.add('steel_2');
      }
      if (unlocked.has('titanium_1') && !unlocked.has('titanium_2')) {
        unlocked.add('titanium_2');
      }
      migrated = {
        ...migrated,
        upgradeTree: {
          ...migrated.upgradeTree,
          unlockedNodes: [...unlocked],
        },
        version: 4,
      };
    }

    if (migrated.version < 5) {
      // v4 -> v5: ascension points are computed from XP earned this cycle only.
      migrated = {
        ...migrated,
        ascensionCycleStartXP: migrated.ascensionCycleStartXP ?? 0,
        version: 5,
      };
    }

    if (migrated.version < 6) {
      // v5 -> v6: prelude choices now grant +1 per level (was +2). Grandfather
      // extra free tiers so existing players keep their total bonus.
      const PRELUDE_CHOICE_IDS = [
        'prelude_choices',
        'prelude_choices_2',
        'prelude_choices_3',
        'prelude_choices_4',
        'prelude_choices_5',
        'prelude_choices_6',
      ];
      const unlocked = new Set(migrated.upgradeTree.unlockedNodes);
      const ownedCount = PRELUDE_CHOICE_IDS.filter((id) => unlocked.has(id)).length;
      if (ownedCount > 0) {
        const oldBonus = ownedCount * 2;
        let newBonus = ownedCount;
        for (let i = ownedCount; newBonus < oldBonus && i < PRELUDE_CHOICE_IDS.length; i++) {
          unlocked.add(PRELUDE_CHOICE_IDS[i]);
          newBonus++;
        }
      }
      migrated = {
        ...migrated,
        upgradeTree: {
          ...migrated.upgradeTree,
          unlockedNodes: [...unlocked],
        },
        version: 6,
      };
    }

    if (migrated.version < 7) {
      // v6 -> v7: ascension points use a flat cycle XP rate; upgrade costs scale
      // with prior unlocks. Grandfather earned points so available never goes negative.
      const spent = getSpentAscensionPointsFromUnlocks(migrated.ascensionTree?.unlockedNodes ?? []);
      migrated = {
        ...migrated,
        ascensionPoints: Math.max(migrated.ascensionPoints ?? 0, spent),
        version: 7,
      };
    }

    if (migrated.version < 8) {
      // v7 -> v8: cycle funding grants free upgrade points, not XP.
      const bonus = computeAscensionEffects(migrated.ascensionTree?.unlockedNodes ?? []).upgradePointsBonus;
      if (bonus > 0) {
        const fundingXP = getXPForUpgradePoints(bonus);
        const cycleStart = migrated.ascensionCycleStartXP ?? 0;
        const remove = Math.min(fundingXP, cycleStart);
        migrated = {
          ...migrated,
          ascensionCycleStartXP: cycleStart - remove,
          totalXP: Math.max(cycleStart - remove, migrated.totalXP - remove),
        };
      }
      migrated = {
        ...migrated,
        version: 8,
      };
    }

    if (migrated.version < 9) {
      migrated = {
        ...migrated,
        version: 9,
      };
    }

    if (migrated.version < 10) {
      const legacy = migrated as RoguelikeProfile & {highestAscensionScoreVP?: number};
      migrated = {
        ...legacy,
        highestAscensionPointsRecord: legacy.highestAscensionPointsRecord ?? 0,
        version: PROFILE_VERSION,
      };
      delete (migrated as {highestAscensionScoreVP?: number}).highestAscensionScoreVP;
    }

    return migrated;
  }

  /** Get filename for a profile, rejecting unsafe IDs to prevent path traversal */
  private getFilename(profileId: string): string {
    if (!ProfileManager.isSafeProfileId(profileId)) {
      throw new Error(`Invalid profile ID: ${profileId}`);
    }
    const resolved = path.resolve(this.profilesFolder, `${profileId}.json`);
    if (!resolved.startsWith(this.profilesFolder + path.sep)) {
      throw new Error(`Profile path escaped profiles folder: ${profileId}`);
    }
    return resolved;
  }

  /** Save a profile to Firestore (when configured) or atomically to disk */
  private saveProfile(profile: RoguelikeProfile): void {
    profile.updatedAt = Date.now();
    this.profiles.set(profile.id, profile);
    this.indexProfileCards(profile);

    if (this.store) {
      this.store.save(profile);
      return;
    }

    if (!existsSync(this.profilesFolder)) {
      mkdirSync(this.profilesFolder, {recursive: true});
    }
    const targetPath = this.getFilename(profile.id);
    const tmpPath = `${targetPath}.${process.pid}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(profile));
    renameSync(tmpPath, targetPath);
  }

  /** Create a new profile (optionally bound to a Firebase Auth ownerUid) */
  public createProfile(
    name: string,
    ownerUid?: string,
    options?: CreateProfileOptions,
  ): RoguelikeProfile {
    const profile = createProfile(name, options);
    if (ownerUid) {
      profile.ownerUid = ownerUid;
    }
    this.saveProfile(profile);
    return profile;
  }

  /** Get a profile by ID */
  public getProfile(profileId: string): RoguelikeProfile | undefined {
    return this.profiles.get(profileId);
  }

  /** Get all profiles */
  public getAllProfiles(): RoguelikeProfile[] {
    return Array.from(this.profiles.values());
  }

  /**
   * List profiles visible to a caller:
   * - Signed-in caller (ownerUid defined): profiles owned by ownerUid.
   * - Anonymous/guest caller (ownerUid undefined): unclaimed profiles without an ownerUid.
   */
  public getProfilesForOwner(ownerUid?: string): RoguelikeProfile[] {
    return Array.from(this.profiles.values()).filter((p) => {
      if (ownerUid) {
        return p.ownerUid === ownerUid;
      }
      return !p.ownerUid;
    });
  }

  /** Attach an unclaimed guest profile to a signed-in user's UID */
  public claimProfile(profileId: string, ownerUid: string): RoguelikeProfile | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile || (profile.ownerUid && profile.ownerUid !== ownerUid)) {
      return undefined;
    }
    profile.ownerUid = ownerUid;
    this.saveProfile(profile);
    return profile;
  }

  /** Record or clear an active in-progress run for cross-device resume */
  public setActiveRun(profileId: string, activeRun: RoguelikeActiveRun | undefined): RoguelikeProfile | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }
    profile.activeRun = activeRun;
    this.saveProfile(profile);
    return profile;
  }

  /** Delete a profile */
  public deleteProfile(profileId: string): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }

    try {
      this.profiles.delete(profileId);
      this.cardProgressIndex.delete(profileId);
      if (this.store) {
        this.store.delete(profileId);
        return true;
      }
      const filePath = this.getFilename(profileId);
      if (existsSync(filePath)) {
        unlinkSync(filePath);
      }
      return true;
    } catch (e) {
      console.error(`Error deleting profile ${profileId}:`, e);
      return false;
    }
  }

  /** Update profile name */
  public updateProfileName(profileId: string, name: string): RoguelikeProfile | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }

    profile.name = name;
    this.saveProfile(profile);
    return profile;
  }

  /** Apply XP rewards from a completed run */
  public applyRunRewards(profileId: string, rewards: RunXPSummary): RoguelikeProfile | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }

    // Add profile XP. Levels, upgrade points and ascension points are all
    // derived from totalXP, so no separate currencies need to be incremented.
    profile.totalXP += rewards.profileXP.total;

    // Update per-card progress from play counts this run.
    const playCounts = new Map<string, number>();
    for (const cardName of rewards.runStats.cardsPlayedList) {
      playCounts.set(cardName, (playCounts.get(cardName) ?? 0) + 1);
    }
    const upgradeBonuses = calculateUpgradeBonuses(profile.upgradeTree);
    const cardProgressMultiplier = getCardProgressMultiplier(
      upgradeBonuses.cardProgressMultiplier,
      getAscensionCardProgressMultiplier(profile.ascensionTree?.unlockedNodes ?? []),
      getProfileProgressionSpeed(profile),
    );
    for (const cardName of rewards.cardsProgressed) {
      let progress = getCardProgress(profile, cardName);
      if (!progress) {
        progress = createCardProgress();
      }
      progress = this.applyCardStartingLevel(profile, progress);
      const plays = playCounts.get(cardName) ?? 1;
      const effectivePlays = applyCardProgressMultiplier(plays, cardProgressMultiplier);
      progress = recordCardPlays(progress, effectivePlays);
      // Keep cached bonuses consistent (e.g. after migrating older saves).
      const meta = getCardMetadata(cardName as CardName);
      recomputeCardBonuses(progress, meta.type, meta.cost);
      setCardProgress(profile, cardName, progress);
    }

    // Update both lifetime stats and current-ascension-cycle stats.
    if (!profile.ascensionStats) {
      profile.ascensionStats = createProfileStats();
    }
    ProfileManager.recordRunInStats(profile.stats, rewards.runStats);
    ProfileManager.recordRunInStats(profile.ascensionStats, rewards.runStats);
    profile.activeRun = undefined;

    const historyEntry: RunHistoryEntry = {
      timestamp: Date.now(),
      boardName: rewards.runStats.boardName ?? 'Unknown',
      corporationName: rewards.runStats.corporationName ?? 'None',
      won: rewards.runStats.won,
      aborted: rewards.runStats.aborted ?? false,
      finalVP: rewards.runStats.finalVP,
      generations: rewards.runStats.generations ?? 0,
      cardsPlayed: rewards.runStats.cardsPlayed,
      tilesPlaced: rewards.runStats.tilesPlaced,
      xpEarned: rewards.profileXP.total,
      relics: (rewards.runStats.relicsChosen ?? []) as RunRelicId[],
      contractsCompleted: rewards.runStats.contractsCompleted ?? 0,
      contractsTotal: rewards.runStats.contractsTotal ?? 0,
      seed: rewards.runStats.seed,
    };
    const history = [historyEntry, ...(profile.runHistory ?? [])];
    profile.runHistory = history.slice(0, MAX_RUN_HISTORY);

    const activeProtocols = rewards.runStats.activeProtocols ?? [];
    const activeProtocolEffects = computeProtocolEffects(activeProtocols);
    const newlyUnlockedProtocols = evaluateRunProtocolUnlocks({
      alreadyUnlocked: profile.discoveredProtocols ?? [],
      totalRuns: profile.stats.totalRuns,
      totalWins: profile.stats.totalWins,
      ascensionCount: profile.ascensionCount ?? 0,
      profileLevel: getLevel(profile.totalXP),
      runWon: rewards.runStats.won,
      fullTerraformWin: Boolean(rewards.runStats.fullTerraformWin),
      anyGlobalMaxed: rewards.runStats.temperatureMaxed || rewards.runStats.oxygenMaxed || rewards.runStats.oceansMaxed || rewards.runStats.venusMaxed,
      activeProtocolCount: activeProtocolEffects.activeProtocols.length,
      activeProtocolHeat: activeProtocolEffects.totalHeat,
    });
    if (newlyUnlockedProtocols.length > 0) {
      profile.discoveredProtocols = [...(profile.discoveredProtocols ?? []), ...newlyUnlockedProtocols];
    }

    this.saveProfile(profile);
    return profile;
  }

  /** Fold a single run's results into a ProfileStats bucket. */
  private static recordRunInStats(stats: ProfileStats, runStats: RunStats): void {
    stats.totalRuns++;
    stats.totalVP += runStats.finalVP;
    stats.totalCardsPlayed += runStats.cardsPlayed;
    stats.totalTilesPlaced += runStats.tilesPlaced;
    stats.highestVP = Math.max(stats.highestVP, runStats.finalVP);

    if (runStats.won) {
      stats.totalWins++;
      stats.currentWinStreak++;
      stats.longestWinStreak = Math.max(stats.longestWinStreak, stats.currentWinStreak);
      if (typeof runStats.generations === 'number' && runStats.generations > 0) {
        stats.fastestWin = stats.fastestWin === null ?
          runStats.generations :
          Math.min(stats.fastestWin, runStats.generations);
      }
    } else {
      stats.totalLosses++;
      stats.currentWinStreak = 0;
    }
  }

  /** Unlock an upgrade node */
  public unlockUpgrade(profileId: string, nodeId: UpgradeNodeId): {success: boolean; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    const node = getUpgradeNode(nodeId);
    if (!node) {
      return {success: false, error: 'Invalid upgrade node'};
    }

    const unlockedSet = new Set(profile.upgradeTree.unlockedNodes);
    if (!canUnlockNode(nodeId, unlockedSet, getLevel(profile.totalXP))) {
      return {success: false, error: 'Prerequisites not met or already unlocked'};
    }

    const availablePoints = getAvailableUpgradePoints(profile);
    if (availablePoints < node.cost) {
      return {success: false, error: `Not enough upgrade points (need ${node.cost}, have ${availablePoints})`};
    }

    profile.upgradeTree.unlockedNodes.push(nodeId);
    this.saveProfile(profile);

    return {success: true};
  }

  /** Purchase one rank of a per-card upgrade using that card's upgrade points. */
  public purchaseCardUpgrade(profileId: string, cardName: CardName, upgradeId: string): {success: boolean; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    let progress = getCardProgress(profile, cardName);
    if (!progress) {
      progress = createCardProgress();
    }
    progress = this.applyCardStartingLevel(profile, progress);

    const card = newCard(cardName);
    const result = purchaseCardUpgradeOnProgress(progress, upgradeId, card.type, card.cost);
    if (!result.ok) {
      return {success: false, error: result.reason ?? 'Cannot purchase upgrade'};
    }

    setCardProgress(profile, cardName, progress);

    // If this card was occupying a wildcard ban slot and just became
    // permanently self-banned via its own upgrade, free the slot.
    if (progress.canBan) {
      const index = profile.upgradeTree.bannedCards.indexOf(cardName);
      if (index !== -1) {
        profile.upgradeTree.bannedCards.splice(index, 1);
      }
    }

    this.saveProfile(profile);
    return {success: true};
  }

  /**
   * Bulk auto-upgrade cards on a profile using a single-category strict strategy
   * or smart 'auto' priority. Skips banned cards and leaves leftover points unspent
   * when a specific upgrade category is chosen.
   */
  public autoUpgradeCards(
    profileId: string,
    strategy: AutoUpgradeStrategy,
    cardNames?: ReadonlyArray<CardName>,
  ): {success: boolean; cardsUpgraded: number; ranksPurchased: number; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, cardsUpgraded: 0, ranksPurchased: 0, error: 'Profile not found'};
    }

    const wildcardBanned = new Set<CardName>(profile.upgradeTree?.bannedCards ?? []);
    const targetNames: ReadonlyArray<CardName> = cardNames && cardNames.length > 0 ?
      cardNames :
      profile.cardProgress.map((cp) => cp.cardName);

    let cardsUpgraded = 0;
    let ranksPurchased = 0;

    for (const cardName of targetNames) {
      const existing = getCardProgress(profile, cardName);
      if (!existing || existing.canBan || wildcardBanned.has(cardName)) {
        continue;
      }
      const progress = this.applyCardStartingLevel(profile, existing);
      let card;
      try {
        card = newCard(cardName);
      } catch {
        continue;
      }
      const bought = applyAutoCardUpgrade(progress, strategy, card.type, card.cost);
      if (bought > 0) {
        setCardProgress(profile, cardName, progress);
        cardsUpgraded++;
        ranksPurchased += bought;
      }
    }

    if (ranksPurchased > 0) {
      this.saveProfile(profile);
    }
    return {success: true, cardsUpgraded, ranksPurchased};
  }

  /**
   * Ban a card using one of the player's wildcard ban slots (from the upgrade
   * tree). Wildcard slots can ban ANY card. Cards banned permanently via their
   * own "Ban Card" upgrade are tracked separately and do not use a slot, so
   * they are rejected here as redundant.
   */
  public banCard(profileId: string, cardName: CardName): {success: boolean; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    if (this.isSelfBanned(profile, cardName)) {
      return {success: false, error: 'Card is already permanently banned via its own upgrade'};
    }

    if (profile.upgradeTree.bannedCards.includes(cardName)) {
      return {success: false, error: 'Card already banned'};
    }

    const bonuses = calculateUpgradeBonuses(profile.upgradeTree);
    if (profile.upgradeTree.bannedCards.length >= bonuses.maxBanSlots) {
      return {success: false, error: 'No wildcard ban slots available'};
    }

    profile.upgradeTree.bannedCards.push(cardName);
    this.saveProfile(profile);

    return {success: true};
  }

  /**
   * Unban a card from a wildcard ban slot. Cards banned permanently via their
   * own "Ban Card" upgrade cannot be unbanned here (that is a permanent effect
   * of the purchased upgrade).
   */
  public unbanCard(profileId: string, cardName: CardName): {success: boolean; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    const index = profile.upgradeTree.bannedCards.indexOf(cardName);
    if (index === -1) {
      if (this.isSelfBanned(profile, cardName)) {
        return {success: false, error: 'Card is permanently banned via its own upgrade and cannot be unbanned'};
      }
      return {success: false, error: 'Card not banned'};
    }

    profile.upgradeTree.bannedCards.splice(index, 1);
    this.saveProfile(profile);

    return {success: true};
  }

  /** Whether a card is permanently banned via its own "Ban Card" upgrade. */
  private isSelfBanned(profile: RoguelikeProfile, cardName: CardName): boolean {
    return getCardProgress(profile, cardName)?.canBan === true;
  }

  /** Cards permanently banned via their own "Ban Card" upgrade. */
  public getSelfBannedCards(profileId: string): CardName[] {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return [];
    }
    return profile.cardProgress
      .filter((cp) => cp.progress.canBan)
      .map((cp) => cp.cardName);
  }

  /**
   * Permanently erase (self-ban) a card from a profile's roguelike deck without
   * consuming a wildcard ban slot (used by Mythic Chrono-Erasure Matrix).
   */
  public permanentlyEraseCard(profileId: string, cardName: CardName): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    let entry = profile.cardProgress.find((cp) => cp.cardName === cardName);
    if (!entry) {
      entry = {
        cardName,
        progress: createCardProgress(),
      };
      profile.cardProgress.push(entry);
    }
    entry.progress.upgrades = entry.progress.upgrades ?? {};
    entry.progress.upgrades.ban_eligibility = 1;
    entry.progress.canBan = true;
    const wildcardIdx = profile.upgradeTree.bannedCards.indexOf(cardName);
    if (wildcardIdx !== -1) {
      profile.upgradeTree.bannedCards.splice(wildcardIdx, 1);
    }
    this.saveProfile(profile);
    return true;
  }

  /**
   * All cards that should be removed from a run's deck: wildcard-banned cards
   * plus cards permanently banned via their own upgrade.
   */
  public getEffectiveBannedCards(profileId: string): CardName[] {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return [];
    }
    const banned = new Set<CardName>(profile.upgradeTree.bannedCards);
    for (const name of this.getSelfBannedCards(profileId)) {
      banned.add(name);
    }
    return Array.from(banned);
  }

  /** Unlock an ascension tree node using ascension points. */
  public unlockAscensionNode(profileId: string, nodeId: AscensionNodeId): {success: boolean; error?: string} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    if (!isAscensionTreeAvailable(profile)) {
      return {success: false, error: 'Ascension is locked. Buy the Ascension Protocol upgrade first.'};
    }

    const node = getAscensionNode(nodeId);
    if (!node) {
      return {success: false, error: 'Invalid ascension node'};
    }

    if (!profile.ascensionTree) {
      profile.ascensionTree = createAscensionTreeState();
    }

    const unlockedSet = new Set(profile.ascensionTree.unlockedNodes);
    if (!canUnlockAscensionNode(nodeId, unlockedSet)) {
      return {success: false, error: 'Prerequisites not met or already unlocked'};
    }

    const available = getAvailableAscensionPoints(profile);
    const cost = getAscensionUnlockCost(node, profile.ascensionTree.unlockedNodes);
    if (available < cost) {
      return {success: false, error: `Not enough ascension points (need ${cost}, have ${available})`};
    }

    profile.ascensionTree.unlockedNodes.push(nodeId);
    this.saveProfile(profile);

    return {success: true};
  }

  /**
   * Ascend (prestige). Converts the XP earned this cycle into permanent
   * ascension points and resets the rest of the profile: total XP, the main
   * upgrade tree (including the Ascension Protocol unlock), banned cards, per-
   * card progress, and the current-ascension stats. The ascension tree and
   * lifetime stats are preserved.
   */
  public ascend(
    profileId: string,
  ): {success: boolean; error?: string; pointsEarned?: number; profile?: RoguelikeProfile} {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return {success: false, error: 'Profile not found'};
    }

    if (!isAscensionUnlocked(profile)) {
      return {success: false, error: 'Ascension is locked. Buy the Ascension Protocol upgrade first.'};
    }

    const pointsEarned = getPendingAscensionPoints(profile);
    if (!canAscend(profile) || pointsEarned < 1) {
      return {success: false, error: 'Not enough XP earned this ascension to gain an ascension point.'};
    }

    // Grant permanent ascension points and advance the ascension level.
    profile.ascensionPoints = (profile.ascensionPoints ?? 0) + pointsEarned;
    profile.ascensionCount = (profile.ascensionCount ?? 0) + 1;

    profile.highestAscensionPointsRecord = Math.max(
      profile.highestAscensionPointsRecord ?? 0,
      pointsEarned,
    );

    // Reset everything that is not the ascension tree or lifetime stats.
    profile.totalXP = 0;
    profile.ascensionCycleStartXP = 0;
    profile.upgradeTree = createUpgradeTreeState();
    profile.cardProgress = [];
    profile.ascensionStats = createProfileStats();
    profile.ascensionUnlockedCards = [];
    const discoveredProtocols = profile.discoveredProtocols ?? [];
    if (!discoveredProtocols.includes('protocol_ironman_draft')) {
      discoveredProtocols.push('protocol_ironman_draft');
      profile.discoveredProtocols = discoveredProtocols;
    }

    this.saveProfile(profile);
    return {success: true, pointsEarned, profile};
  }

  /**
   * Unlock a custom card for the remainder of the current ascension cycle
   * (granted by Rare/Epic/Legendary Blueprint Relics).
   */
  public unlockAscensionCard(profileId: string, cardName: CardName): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    const list = profile.ascensionUnlockedCards ?? [];
    if (list.includes(cardName)) {
      return false;
    }
    list.push(cardName);
    profile.ascensionUnlockedCards = list;
    this.saveProfile(profile);
    return true;
  }

  /** Record a lifetime Codex relic discovery on the profile. */
  public recordDiscoveredRelic(profileId: string, relicId: RunRelicId): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    const list = profile.discoveredRelics ?? [];
    if (list.includes(relicId)) {
      return false;
    }
    list.push(relicId);
    profile.discoveredRelics = list;
    this.saveProfile(profile);
    return true;
  }

  /** Record a lifetime Codex contract discovery on the profile. */
  public recordDiscoveredContract(profileId: string, contractId: RunContractId): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    const list = profile.discoveredContracts ?? [];
    if (list.includes(contractId)) {
      return false;
    }
    list.push(contractId);
    profile.discoveredContracts = list;
    this.saveProfile(profile);
    return true;
  }

  /** Record a lifetime Codex random event discovery on the profile. */
  public recordDiscoveredEvent(profileId: string, eventType: RunEventType): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    const list = profile.discoveredEvents ?? [];
    if (list.includes(eventType)) {
      return false;
    }
    list.push(eventType);
    profile.discoveredEvents = list;
    this.saveProfile(profile);
    return true;
  }

  /** Record a lifetime Mission Protocol discovery on the profile. */
  public recordDiscoveredProtocol(profileId: string, protocolId: RunProtocolId): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }
    const list = profile.discoveredProtocols ?? [];
    if (list.includes(protocolId)) {
      return false;
    }
    list.push(protocolId);
    profile.discoveredProtocols = list;
    this.saveProfile(profile);
    return true;
  }

  /** Discover one random still-locked Mission Protocol (rare minigame signal drop). */
  public discoverRandomLockedProtocol(profileId: string, nextInt: (max: number) => number): string | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }
    const owned = new Set(profile.discoveredProtocols ?? []);
    const locked = ALL_RUN_PROTOCOLS.filter((p) => !owned.has(p.id));
    if (locked.length === 0) {
      return undefined;
    }
    const picked = locked[nextInt(locked.length)];
    this.recordDiscoveredProtocol(profileId, picked.id);
    return getRunProtocol(picked.id)?.name ?? picked.id;
  }

  /** Get computed bonuses for a profile */
  public getComputedBonuses(profileId: string): ComputedUpgradeBonuses | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }

    return calculateUpgradeBonuses(profile.upgradeTree);
  }

  /** Get mastered cards for a profile (for deck manipulation) */
  public getMasteredCards(profileId: string): CardName[] {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return [];
    }

    return profile.cardProgress
      .filter((cp) => cp.progress.mastered)
      .map((cp) => cp.cardName);
  }

  /** Get cards with deck position bonuses */
  public getCardsWithDeckBonus(profileId: string): Map<CardName, number> {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return new Map();
    }

    const result = new Map<CardName, number>();
    for (const cp of profile.cardProgress) {
      if (cp.progress.deckPositionBonus > 0) {
        result.set(cp.cardName, cp.progress.deckPositionBonus);
      }
    }
    return result;
  }

  /** Get card cost reduction for a specific card (O(1) cached lookup, zero allocations) */
  public getCardCostReduction(profileId: string, cardName: CardName): number {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return 0;
    }

    const progress = this.getCardProgressMap(profile).get(cardName);
    if (!progress) {
      return 0;
    }

    const meta = getCardMetadata(cardName);
    if (meta.type === CardType.CORPORATION || meta.type === CardType.PRELUDE) {
      return 0;
    }

    return progress.costReduction ?? 0;
  }

  /** Get bonus starting M€ when playing a corporation or prelude card (O(1) cached lookup) */
  public getCardStartingMegaCreditsBonus(profileId: string, cardName: CardName): number {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return 0;
    }

    const progress = this.getCardProgressMap(profile).get(cardName);
    if (!progress) {
      return 0;
    }

    const meta = getCardMetadata(cardName);
    if (meta.type !== CardType.CORPORATION && meta.type !== CardType.PRELUDE) {
      return 0;
    }

    return progress.startingMegaCreditsBonus ?? 0;
  }

  /** Whether a project card is free when bought into the starting hand (O(1) cached lookup) */
  public getCardFreeDeckPurchase(profileId: string, cardName: CardName): boolean {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return false;
    }

    const progress = this.getCardProgressMap(profile).get(cardName);
    if (!progress) {
      return false;
    }

    const meta = getCardMetadata(cardName);
    if (meta.type !== CardType.EVENT && meta.type !== CardType.ACTIVE && meta.type !== CardType.AUTOMATED) {
      return false;
    }

    return progress.freeDeckPurchase ?? false;
  }

  /** Record one or more first-time mechanic tutorials as seen on a profile. */
  public markTutorialsSeen(
    profileId: string,
    tutorialIds: ReadonlyArray<import('../../common/roguelike/MechanicTutorials').MechanicTutorialId>,
  ): RoguelikeProfile | undefined {
    const profile = this.profiles.get(profileId);
    if (!profile) {
      return undefined;
    }
    const existing = new Set(profile.seenTutorials ?? []);
    let changed = false;
    for (const id of tutorialIds) {
      if (!existing.has(id)) {
        existing.add(id);
        changed = true;
      }
    }
    if (changed || !profile.seenTutorials) {
      profile.seenTutorials = Array.from(existing);
      profile.updatedAt = Date.now();
      this.saveProfile(profile);
    }
    return profile;
  }

  private applyCardStartingLevel(profile: RoguelikeProfile, progress: CardProgress): CardProgress {
    const startingLevel = computeAscensionEffects(profile.ascensionTree?.unlockedNodes ?? []).cardStartingLevel;
    return applyCardStartingLevel(progress, startingLevel);
  }
}
