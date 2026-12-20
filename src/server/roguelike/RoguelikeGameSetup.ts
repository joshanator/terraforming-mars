import {IPlayer} from '../IPlayer';
import {DEFAULT_GAME_OPTIONS, GameOptions} from '../game/GameOptions';
import {DEFAULT_EXPANSIONS} from '../../common/cards/GameModule';
import {BoardName} from '../../common/boards/BoardName';
import {CardName} from '../../common/cards/CardName';
import {Random, StrongRandom} from '../../common/utils/Random';
import {Deck} from '../cards/Deck';
import {Logger} from '../logs/Logger';
import {Named} from '../../common/Types';
import {ProfileManager} from './ProfileManager';
import {calculateUpgradeBonuses, ComputedUpgradeBonuses} from '../../common/roguelike/UpgradeTreeState';
import {AscensionEffects, computeAscensionEffects, getAscensionCardProgressMultiplier, getCardStartingLevel} from '../../common/roguelike/AscensionTree';
import {getProfileHighestAscensionRecordXPMultiplier} from '../../common/roguelike/Profile';
import {getCardProgressMultiplier} from '../../common/roguelike/CardProgress';
import {ROGUELIKE_BASE_TR, ROGUELIKE_BASE_STARTING_CARDS, ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES} from '../../common/roguelike/constants';
import {computeProtocolEffects, RunProtocolId} from '../../common/roguelike/RunProtocols';
import * as constants from '../../common/constants';

/**
 * Create a deterministic StrongRandom instance from a user-supplied string seed
 * (e.g. a Daily Mars Seed like "2026-12-19" or a custom challenge code).
 */
export function createDeterministicRoguelikeRng(seed: string): StrongRandom {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 2246822519) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31), 3266489917) >>> 0;
    h4 = ((h4 ^ h1 ^ h2 ^ h3) + 0x27d4eb2d) >>> 0;
  }
  const rng = new StrongRandom(h1, h2, h3, h4);
  for (let i = 0; i < 15; i++) {
    rng.next();
  }
  return rng;
}

/** Summary of the active ascension-tree effects for a run. */
export interface AscensionSummary {
  /** Combined effects from all unlocked ascension nodes. */
  effects: AscensionEffects;
  /** Run XP multiplier from ascension nodes (1.0 = no bonus). */
  xpMultiplier: number;
  /** Permanent XP multiplier from best single-ascend ascension-point haul. */
  highestAscensionRecordXPMultiplier: number;
}

/**
 * Computed roguelike settings for a game.
 * Combines upgrade-tree bonuses and ascension-tree effects.
 */
export interface RoguelikeGameSettings {
  /** Profile ID being used */
  profileId: string;
  /** Base starting TR before upgrade/ascension bonuses */
  baseTR: number;
  /** Base starting project cards before upgrade/ascension bonuses */
  baseStartingCards: number;
  /** Bonuses from the upgrade tree */
  upgradeBonuses: ComputedUpgradeBonuses;
  /** Active ascension-tree effects */
  ascension: AscensionSummary;
  /** Net TR adjustment (upgrade bonus + ascension effect + protocols) */
  netTRBonus: number;
  /** Net MC adjustment */
  netMCBonus: number;
  /** Net starting cards adjustment */
  netCardDrawBonus: number;
  /** Number of prelude slots (played) */
  preludeSlots: number;
  /** Extra prelude options to choose from (beyond slots) */
  preludeChoices: number;
  /** Number of starting corporations to choose from */
  corporationChoices: number;
  /** Card cost increase from ascension & protocols */
  cardCostIncrease: number;
  /** Total number of generations the run will last */
  totalGenerations: number;
  /** Multiplier applied to card play progress after each run */
  cardProgressMultiplier: number;
  /** Starting upgrade points granted at the beginning of each ascension cycle */
  startingUpgradePoints: number;
  /** Minimum level every card begins at from ascension bonuses */
  cardStartingLevel: number;
  /** Custom high-power project cards unlocked for this run (permanent Ascension + current-Ascension Blueprint Relics) */
  unlockedCustomCards: CardName[];
}

/** Base number of generations for a solo roguelike run before upgrades and ascension penalties. */
export const ROGUELIKE_BASE_GENERATIONS = 8;

/** A run can never be shortened below this many generations by ascension penalties. */
export const ROGUELIKE_MIN_GENERATIONS = 4;

/** All boards eligible for roguelike runs (official and fan-made). */
export const ROGUELIKE_BOARD_POOL: ReadonlyArray<BoardName> = Object.values(BoardName);

/** Pick a random board for a new roguelike run. */
export function pickRandomRoguelikeBoard(rng: Random): BoardName {
  return ROGUELIKE_BOARD_POOL[rng.nextInt(ROGUELIKE_BOARD_POOL.length)];
}

/** Build game options for a new roguelike run from a profile's progression. */
export function buildRoguelikeGameOptions(
  profileId: string,
  boardName: BoardName,
  protocols?: ReadonlyArray<RunProtocolId>,
): GameOptions | undefined {
  const settings = getRoguelikeSettings(profileId, protocols);
  if (!settings) {
    return undefined;
  }

  const effects = settings.ascension.effects;
  const moon = effects.moonExpansionUnlocked;
  const venus = effects.venusExpansionUnlocked;
  const colonies = effects.coloniesExpansionUnlocked;
  const turmoil = effects.turmoilExpansionUnlocked;
  const ares = effects.aresExpansionUnlocked;
  const pathfinders = effects.pathfindersExpansionUnlocked;

  return {
    ...DEFAULT_GAME_OPTIONS,
    boardName,
    roguelikeProfileId: profileId,
    roguelikeProtocols: protocols && protocols.length > 0 ? [...protocols] : undefined,
    soloTR: true,
    draftVariant: false,
    initialDraftVariant: false,
    expansions: {
      ...DEFAULT_EXPANSIONS,
      corpera: true,
      prelude: false,
      venus,
      colonies,
      moon,
      turmoil,
      ares,
      pathfinders,
    },
    // Expansion unlocks add modules and their rules only — never run length.
    requiresMoonTrackCompletion: moon,
    requiresVenusTrackCompletion: venus,
    undoOption: false,
    showTimers: false,
  };
}

/**
 * Get roguelike settings for a game based on the profile and optional active Mission Protocols.
 */
export function getRoguelikeSettings(
  profileId: string,
  protocols?: ReadonlyArray<RunProtocolId>,
): RoguelikeGameSettings | undefined {
  const profile = ProfileManager.getInstance().getProfile(profileId);
  if (!profile) {
    return undefined;
  }

  const upgradeBonuses = calculateUpgradeBonuses(profile.upgradeTree);
  const effects = computeAscensionEffects(profile.ascensionTree?.unlockedNodes ?? []);
  const protocolEffects = computeProtocolEffects(protocols);
  const ascension: AscensionSummary = {
    effects,
    xpMultiplier: effects.xpMultiplier,
    highestAscensionRecordXPMultiplier: getProfileHighestAscensionRecordXPMultiplier(profile),
  };

  return {
    profileId,
    baseTR: ROGUELIKE_BASE_TR,
    baseStartingCards: ROGUELIKE_BASE_STARTING_CARDS,
    upgradeBonuses,
    ascension,
    netTRBonus: upgradeBonuses.startingTRBonus + effects.trBonus + protocolEffects.trDelta,
    netMCBonus: upgradeBonuses.startingMCBonus + effects.mcBonus + protocolEffects.startingMCDelta,
    netCardDrawBonus: upgradeBonuses.extraCardDraw + effects.cardDrawBonus,
    preludeSlots: upgradeBonuses.preludeSlots + effects.preludeSlotsBonus,
    preludeChoices: Math.min(ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES, upgradeBonuses.preludeChoices) +
      effects.preludeChoicesBonus,
    corporationChoices: Math.max(
      1,
      constants.CORPORATION_CARDS_DEALT_PER_PLAYER + upgradeBonuses.corporationChoices +
        effects.corporationChoicesBonus + protocolEffects.corpChoiceDelta,
    ),
    cardCostIncrease: effects.cardCostIncrease + protocolEffects.cardCostIncrease,
    totalGenerations: Math.max(
      ROGUELIKE_MIN_GENERATIONS,
      ROGUELIKE_BASE_GENERATIONS + upgradeBonuses.generationBonus + effects.generationBonus + protocolEffects.generationDelta,
    ),
    cardProgressMultiplier: getCardProgressMultiplier(
      upgradeBonuses.cardProgressMultiplier,
      getAscensionCardProgressMultiplier(profile.ascensionTree?.unlockedNodes ?? []),
    ),
    startingUpgradePoints: effects.upgradePointsBonus,
    cardStartingLevel: getCardStartingLevel(profile.ascensionTree?.unlockedNodes ?? []),
    unlockedCustomCards: Array.from(new Set([
      ...effects.unlockedCustomCards,
      ...(profile.ascensionUnlockedCards ?? []),
    ])),
  };
}

/**
 * Apply roguelike starting bonuses to a solo player.
 * Called after the base TR is set.
 */
export function applyRoguelikeStartingBonuses(
  player: IPlayer,
  gameOptions: GameOptions,
): void {
  if (!gameOptions.roguelikeProfileId) {
    return;
  }

  const settings = getRoguelikeSettings(gameOptions.roguelikeProfileId, gameOptions.roguelikeProtocols);
  if (!settings) {
    console.log(`Roguelike profile ${gameOptions.roguelikeProfileId} not found`);
    return;
  }

  // Apply TR bonus/penalty on top of the roguelike base
  player.setTerraformRating(Math.max(1, ROGUELIKE_BASE_TR + settings.netTRBonus));

  // Store starting bonuses in typed, serialized roguelikeData on the player
  // so they survive database saves/reloads and are applied in Player.playCorporationCard().
  player.roguelikeData = {
    startingMCBonus: settings.netMCBonus,
    startingSteelBonus: settings.upgradeBonuses.startingSteelBonus,
    startingTitaniumBonus: settings.upgradeBonuses.startingTitaniumBonus,
    startingPlantsBonus: settings.upgradeBonuses.startingPlantsBonus,
    startingEnergyBonus: settings.upgradeBonuses.startingEnergyBonus,
    startingHeatBonus: settings.upgradeBonuses.startingHeatBonus,
    productionMegacreditsBonus: settings.upgradeBonuses.productionMegacreditsBonus + settings.ascension.effects.productionMCBonus,
    productionSteelBonus: settings.upgradeBonuses.productionSteelBonus,
    productionTitaniumBonus: settings.upgradeBonuses.productionTitaniumBonus,
    productionPlantsBonus: settings.upgradeBonuses.productionPlantsBonus,
    productionEnergyBonus: settings.upgradeBonuses.productionEnergyBonus,
    productionHeatBonus: settings.upgradeBonuses.productionHeatBonus,
    cardCostIncrease: settings.cardCostIncrease,
    activeProtocols: gameOptions.roguelikeProtocols && gameOptions.roguelikeProtocols.length > 0 ?
      [...gameOptions.roguelikeProtocols] : undefined,
  };
}

/**
 * Shift cards with Deck Priority upgrades closer to the top (end) of `deck.drawPile`.
 * Each rank moves a card 15% of its remaining distance toward the top of the pile (max 85%).
 */
export function applyDeckPriorityBias<T extends Named<CardName>>(
  deck: Deck<T>,
  profileId: string,
): void {
  const bonuses = getCardsWithDeckBonus(profileId);
  if (bonuses.size === 0 || deck.drawPile.length <= 1) {
    return;
  }

  // Process from top to bottom so higher-positioned cards keep their relative lead.
  const pile = deck.drawPile;
  for (let i = pile.length - 1; i >= 0; i--) {
    const bonus = bonuses.get(pile[i].name);
    if (!bonus || bonus <= 0) {
      continue;
    }
    const shiftFraction = Math.min(0.85, bonus * 0.15);
    const targetIdx = Math.min(
      pile.length - 1,
      Math.round(i + (pile.length - 1 - i) * shiftFraction),
    );
    if (targetIdx > i) {
      const [card] = pile.splice(i, 1);
      pile.splice(targetIdx, 0, card);
    }
  }
}

/**
 * Draw initial cards for a roguelike run from any deck (project, corporation, or prelude):
 * 1. Apply Deck Priority weighting to `deck.drawPile`.
 * 2. Pull mastered cards actually present in `deck.drawPile` (up to `count`) without
 *    discarding unrelated cards or throwing when mastered cards belong to another deck/module.
 * 3. Fill remaining slots via standard `deck.drawN`.
 */
export function drawRoguelikeInitialCards<T extends Named<CardName>>(
  deck: Deck<T>,
  logger: Logger,
  count: number,
  profileId: string,
): Array<T> {
  if (count <= 0) {
    return [];
  }

  applyDeckPriorityBias(deck, profileId);

  const masteredCards = getMasteredCards(profileId);
  const drawn: Array<T> = [];

  if (masteredCards.size > 0) {
    for (let i = deck.drawPile.length - 1; i >= 0 && drawn.length < count; i--) {
      if (masteredCards.has(deck.drawPile[i].name)) {
        const [card] = deck.drawPile.splice(i, 1);
        drawn.push(card);
      }
    }
  }

  const remaining = count - drawn.length;
  if (remaining > 0) {
    drawn.push(...deck.drawN(logger, remaining));
  }

  return drawn;
}

/**
 * Get the number of project cards to deal for a roguelike game.
 */
export function getRoguelikeCardDealCount(gameOptions: GameOptions): number {
  const baseCount = ROGUELIKE_BASE_STARTING_CARDS;

  if (!gameOptions.roguelikeProfileId) {
    return 10;
  }

  const settings = getRoguelikeSettings(gameOptions.roguelikeProfileId);
  if (!settings) {
    return baseCount;
  }

  return Math.max(1, baseCount + settings.netCardDrawBonus);
}

/**
 * Get the number of starting corporations to deal for a game.
 * In roguelike mode, extra options come from the upgrade tree.
 */
export function getRoguelikeCorporationCount(gameOptions: GameOptions): number {
  const baseCount = constants.CORPORATION_CARDS_DEALT_PER_PLAYER;

  if (!gameOptions.roguelikeProfileId) {
    return gameOptions.startingCorporations ?? baseCount;
  }

  const settings = getRoguelikeSettings(gameOptions.roguelikeProfileId, gameOptions.roguelikeProtocols);
  if (!settings) {
    return gameOptions.startingCorporations ?? baseCount;
  }

  return settings.corporationChoices;
}

/** Compute prelude deal/keep counts for roguelike mode. */
export function computeRoguelikePreludeCounts(
  preludeSlots: number,
  upgradePreludeChoices: number,
  ascensionPreludeChoices: number,
): {preludesDealt: number; preludesKept: number; extraChoices: number} {
  const extraChoices = Math.min(ROGUELIKE_MAX_UPGRADE_PRELUDE_CHOICES, upgradePreludeChoices) +
    ascensionPreludeChoices;
  const preludesDealt = preludeSlots + extraChoices;
  const preludesKept = Math.min(preludeSlots, preludesDealt);
  return {preludesDealt, preludesKept, extraChoices};
}

/**
 * Get prelude configuration for roguelike mode.
 */
export function getRoguelikePreludeConfig(gameOptions: GameOptions): {
  shouldDealPreludes: boolean;
  preludesDealt: number;
  preludesKept: number;
} {
  if (!gameOptions.roguelikeProfileId) {
    return {
      shouldDealPreludes: gameOptions.expansions.prelude,
      preludesDealt: gameOptions.startingPreludes ?? 4,
      preludesKept: 2,
    };
  }

  const settings = getRoguelikeSettings(gameOptions.roguelikeProfileId, gameOptions.roguelikeProtocols);
  if (!settings) {
    return {
      shouldDealPreludes: gameOptions.expansions.prelude,
      preludesDealt: gameOptions.startingPreludes ?? 4,
      preludesKept: 2,
    };
  }

  // In roguelike mode, preludes are unlocked through the upgrade tree
  const shouldDealPreludes = settings.preludeSlots > 0;
  const {preludesDealt, preludesKept} = computeRoguelikePreludeCounts(
    settings.preludeSlots,
    settings.upgradeBonuses.preludeChoices,
    settings.ascension.effects.preludeChoicesBonus,
  );

  return {
    shouldDealPreludes,
    preludesDealt,
    preludesKept,
  };
}

/**
 * Get the last generation for a roguelike solo game.
 *
 * Run length comes from the roguelike base plus upgrade-tree and ascension
 * generation bonuses only. Expansion unlocks (Moon, Venus, Colonies) do not
 * change generation count.
 */
export function getRoguelikeLastGeneration(gameOptions: GameOptions): number {
  // Match upstream: Amazonis Planitia grants +1 generation in full-terraforming mode, not TR-target mode.
  const amazonisBonus =
    !gameOptions.soloTR &&
    (gameOptions.boardName === BoardName.AMAZONIS_PLANITIA ||
      gameOptions.boardName === BoardName.AMAZONIS_PLANITIA_FAN) ? 1 : 0;

  if (!gameOptions.roguelikeProfileId) {
    return ROGUELIKE_BASE_GENERATIONS + amazonisBonus;
  }

  const settings = getRoguelikeSettings(gameOptions.roguelikeProfileId, gameOptions.roguelikeProtocols);
  if (!settings) {
    return ROGUELIKE_BASE_GENERATIONS + amazonisBonus;
  }

  return settings.totalGenerations + amazonisBonus;
}

/**
 * Get mastered cards that should be guaranteed in starting hand.
 */
export function getMasteredCards(profileId: string): Set<string> {
  return new Set(ProfileManager.getInstance().getMasteredCards(profileId));
}

/**
 * Get all cards banned for this profile's runs: wildcard-banned cards plus
 * cards permanently banned via their own "Ban Card" upgrade.
 */
export function getBannedCards(profileId: string): ReadonlyArray<CardName> {
  return ProfileManager.getInstance().getEffectiveBannedCards(profileId);
}

/**
 * Get cards with deck position bonuses for weighted drawing.
 */
export function getCardsWithDeckBonus(profileId: string): Map<string, number> {
  return ProfileManager.getInstance().getCardsWithDeckBonus(profileId);
}

/**
 * Get all custom roguelike project cards unlocked for this profile's runs
 * (permanent Ascension Tree unlocks + current-Ascension Blueprint Relic unlocks,
 * excluding any banned cards).
 */
export function getUnlockedCustomCards(profileId: string): ReadonlyArray<CardName> {
  const settings = getRoguelikeSettings(profileId);
  if (!settings || settings.unlockedCustomCards.length === 0) {
    return [];
  }
  const banned = new Set<CardName>(getBannedCards(profileId));
  return settings.unlockedCustomCards.filter((name) => !banned.has(name));
}
