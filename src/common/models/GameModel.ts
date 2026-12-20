import {GameOptionsModel} from './GameOptionsModel';
import {ColonyModel} from './ColonyModel';
import {Color} from '../Color';
import {TurmoilModel} from './TurmoilModel';
import {ClaimedMilestoneModel} from './ClaimedMilestoneModel';
import {FundedAwardModel} from './FundedAwardModel';
import {Phase} from '../Phase';
import {AresData} from '../ares/AresData';
import {SpaceModel} from './SpaceModel';
import {MoonModel} from './MoonModel';
import {PathfindersModel} from './PathfindersModel';
import {SpectatorId} from '../Types';
import {ColonyName} from '../colonies/ColonyName';
import {GlobalParameter} from '../GlobalParameter';
import {Tag} from '../cards/Tag';
import {CardName} from '../cards/CardName';
import {RunXPSummary} from '../roguelike/XPReward';
import {PendingContractDraft, RunContractProgress} from '../roguelike/RunContracts';
import {PendingRunEvent} from '../roguelike/RunEvents';
import {PendingRelicDraft, RelicRarity} from '../roguelike/RunRelics';

// Active roguelike run bonuses, shown in-game. Computed server-side so it
// stays in sync with the values actually applied to the game.
export type RoguelikeBonusesModel = {
  baseTR: number;
  startingTR: number;
  baseStartingCards: number;
  startingCards: number;
  netTRBonus: number;
  netMCBonus: number;
  startingSteelBonus: number;
  startingTitaniumBonus: number;
  startingPlantsBonus: number;
  startingEnergyBonus: number;
  startingHeatBonus: number;
  productionMegacreditsBonus: number;
  productionSteelBonus: number;
  productionTitaniumBonus: number;
  productionPlantsBonus: number;
  productionEnergyBonus: number;
  productionHeatBonus: number;
  netCardDrawBonus: number;
  preludeSlots: number;
  corporationChoices: number;
  cardCostIncrease: number;
  totalGenerations: number;
  xpMultiplier: number;
  startingUpgradePoints: number;
  masteredCount: number;
  winTRTarget?: number;
  chosenRelics?: Array<{id: string; name: string; description: string; rarity: RelicRarity}>;
  contracts?: RunContractProgress[];
  seed?: string;
  pendingEvent?: PendingRunEvent;
  pendingRelicDraft?: PendingRelicDraft;
  pendingContractDraft?: PendingContractDraft;
  eventChance?: number;
  eventRewardMultiplier?: number;
  completedEventsCount?: number;
  debugEvents?: boolean;
  debugMaxLuck?: boolean;
  totalLuck?: number;
  supplyDropsPerRun?: number;
  contractSlotsPerRun?: number;
  contractChoicesPerPick?: number;
  autoActionEligibleCards?: CardName[];
  autoActionCards?: CardName[];
  activeProtocols?: ReadonlyArray<import('../roguelike/RunProtocols').RunProtocolId>;
  protocolHeat?: number;
  cardEditions?: Record<string, import('../roguelike/CardEditions').CardEdition>;
  cardSellValueBonus?: Record<string, number>;
  blackMarketUnlocked?: boolean;
  blackMarket?: import('../roguelike/BlackMarket').BlackMarketState;
  seenTutorials?: ReadonlyArray<import('../roguelike/MechanicTutorials').MechanicTutorialId>;
};

// Per-card roguelike progression info, keyed by card name. Used to render
// level/usage badges and upgrade bonuses on cards during a run.
export type RoguelikeCardInfoModel = {
  level: number;
  timesPlayed: number;
  mastered: boolean;
  freeDeckPurchase: boolean;
  costReduction: number;
  startingMegaCreditsBonus: number;
  deckPositionBonus: number;
};

export type DeckSizeModel = {
  drawPile: number;
  discardPile: number;
};

// Sizes of the decks other than the project deck. A deck is undefined when its expansion is not in the game.
export type OtherDeckSizesModel = {
  corporations: DeckSizeModel;
  preludes: DeckSizeModel | undefined;
  ceos: DeckSizeModel | undefined;
  globalEvents: DeckSizeModel | undefined;
};

// Common data about a game not assocaited with a player (eg the temperature.)
export type GameModel = {
  aresData: AresData | undefined;
  awards: ReadonlyArray<FundedAwardModel>;
  colonies: ReadonlyArray<ColonyModel>;
  discardedColonies: ReadonlyArray<ColonyName>;
  deckSize: number;
  discardPileSize: number;
  otherDeckSizes: OtherDeckSizesModel;
  expectedPurgeTimeMs: number;
  gameAge: number;
  gameOptions: GameOptionsModel;
  generation: number;
  globalsPerGeneration: ReadonlyArray<Partial<Record<GlobalParameter, number>>>,
  isSoloModeWin: boolean;
  lastSoloGeneration: number,
  milestones: ReadonlyArray<ClaimedMilestoneModel>;
  moon: MoonModel | undefined;
  name: string;
  oceans: number;
  oxygenLevel: number;
  passedPlayers: ReadonlyArray<Color>;
  pathfinders: PathfindersModel | undefined;
  phase: Phase;
  spaces: ReadonlyArray<SpaceModel>;
  spectatorId: SpectatorId;
  step: number;
  tags: ReadonlyArray<Tag>;
  temperature: number;
  isTerraformed: boolean;
  turmoil: TurmoilModel | undefined;
  undoCount: number;
  venusScaleLevel: number;
  roguelikeProfileId?: string;
  roguelikeXPSummary?: RunXPSummary;
  roguelikeBonuses?: RoguelikeBonusesModel;
  roguelikeCardInfo?: Record<string, RoguelikeCardInfoModel>;
}
