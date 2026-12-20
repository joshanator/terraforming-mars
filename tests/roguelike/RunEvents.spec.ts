import {expect} from 'chai';
import {
  BASE_RANDOM_EVENT_CHANCE,
  MARS_DEFENSE_MAX_SCORE,
  MAX_RANDOM_EVENT_CHANCE,
  RunEventType,
  clampMarsDefenseScore,
  computeEffectiveEventChance,
  computeEffectiveEventRewardMultiplier,
  computeHiddenRelicSpawnChance,
  computeMarsDefenseRelicDropChance,
  computeMarsDefenseReward,
  computeRunEventReward,
  formatRunEventReward,
} from '../../src/common/roguelike/RunEvents';
import {
  getRelicRarityWeights,
  getRunRelic,
  getSupplyDropGenerations,
  rollSupplyDropRelics,
} from '../../src/common/roguelike/RunRelics';
import {CardName} from '../../src/common/cards/CardName';
import {newProjectCard} from '../../src/server/createCard';
import {getUnlockedCustomCards} from '../../src/server/roguelike/RoguelikeGameSetup';
import {calculateUpgradeBonuses, createUpgradeTreeState} from '../../src/common/roguelike/UpgradeTreeState';
import {computeAscensionEffects} from '../../src/common/roguelike/AscensionTree';
import {
  applyRunRelic,
  maybeTriggerRandomEvent,
  resolvePendingRelicDraft,
  resolvePendingRunEvent,
  triggerRandomEvent,
} from '../../src/server/roguelike/RunModifiers';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {testGame} from '../TestGame';
import {Resource} from '../../src/common/Resource';
import {calculateXPReward} from '../../src/common/roguelike/XPReward';

describe('Roguelike Random Events, Relics & Mars Defense', () => {
  it('computes effective event chance with upgrade & ascension bonuses and debug override', () => {
    expect(computeEffectiveEventChance(0, 0, false)).to.equal(BASE_RANDOM_EVENT_CHANCE);
    expect(computeEffectiveEventChance(0.04, 0.03, false)).to.be.closeTo(0.085, 1e-6);
    expect(computeEffectiveEventChance(0.90, 0.50, false)).to.equal(MAX_RANDOM_EVENT_CHANCE);
    expect(computeEffectiveEventChance(0, 0, true)).to.equal(1);
  });

  it('aggregates event, supply_drops, and luck nodes from the upgrade tree and ascension tree', () => {
    const state = createUpgradeTreeState();
    state.unlockedNodes.push('event_chance_1', 'event_chance_2', 'event_reward_1', 'supply_drops_1', 'luck_1', 'luck_2');
    const bonuses = calculateUpgradeBonuses(state);
    expect(bonuses.eventChanceBonus).to.be.closeTo(0.04, 1e-6);
    expect(bonuses.eventRewardBonus).to.be.closeTo(0.15, 1e-6);
    expect(bonuses.supplyDropsBonus).to.equal(1);
    expect(bonuses.luckBonus).to.equal(20);

    const asc = computeAscensionEffects(['asc_defense_1', 'asc_legacy_1', 'asc_industry_1', 'asc_luck_1', 'asc_supply_drop_1']);
    expect(asc.eventChanceBonus).to.be.closeTo(0.03, 1e-6);
    expect(asc.eventRewardBonus).to.be.closeTo(0.15, 1e-6);
    expect(asc.trBonus).to.equal(2);
    expect(asc.productionMCBonus).to.equal(2);
    expect(asc.luckBonus).to.equal(15);
    expect(asc.supplyDropsBonus).to.equal(1);

    const mult = computeEffectiveEventRewardMultiplier(bonuses.eventRewardBonus, asc.eventRewardBonus);
    expect(mult).to.equal(1.3);
  });

  it('scales relic rarity weights with Luck, maps supply drop counts, and computes Mars Defense relic drop odds', () => {
    const baseWeights = getRelicRarityWeights(0);
    const luckyWeights = getRelicRarityWeights(80);
    expect(baseWeights.epic).to.equal(0);
    expect(baseWeights.legendary).to.equal(0);
    expect(baseWeights.common).to.equal(78);
    expect(luckyWeights.legendary).to.be.greaterThan(baseWeights.legendary);
    expect(luckyWeights.epic).to.be.greaterThan(baseWeights.epic);
    expect(luckyWeights.common).to.be.lessThan(baseWeights.common);

    expect(getSupplyDropGenerations(1)).to.deep.equal([4]);
    expect(getSupplyDropGenerations(2)).to.deep.equal([3, 6]);
    expect(getSupplyDropGenerations(3)).to.deep.equal([2, 5, 8]);
    expect(getSupplyDropGenerations(4)).to.deep.equal([2, 4, 6, 8]);

    // Luck increases per-generation minigame frequency (+1% per 10 Luck)
    expect(computeEffectiveEventChance(0, 0, false, 50)).to.be.closeTo(0.065, 1e-6);

    // Full Terraform Win awards +100 base XP and +0.5x win multiplier over a standard TR win
    const baseStats = {
      finalVP: 60,
      startingVP: 8,
      cardsPlayed: 15,
      tilesPlaced: 6,
      temperatureMaxed: true,
      oxygenMaxed: true,
      oceansMaxed: true,
      venusMaxed: false,
      won: true,
      winStreak: 1,
      cardsPlayedList: [],
    };
    const trWinXP = calculateXPReward({...baseStats, fullTerraformWin: false}, 1);
    const fullTfWinXP = calculateXPReward({...baseStats, fullTerraformWin: true}, 1);
    expect(fullTfWinXP.fullTerraformBonusXP).to.equal(100);
    expect(fullTfWinXP.winMultiplier).to.be.closeTo(trWinXP.winMultiplier + 0.5, 1e-6);
    expect(fullTfWinXP.total).to.be.greaterThan(trWinXP.total);

    expect(computeMarsDefenseRelicDropChance(1000, 0)).to.equal(0);
    expect(computeMarsDefenseRelicDropChance(2000, 0)).to.be.closeTo(0.03, 1e-6);
    expect(computeMarsDefenseRelicDropChance(2000, 40)).to.be.closeTo(0.13, 1e-6);
    expect(computeMarsDefenseRelicDropChance(3800, 0)).to.be.closeTo(0.18, 1e-6);
    expect(computeMarsDefenseRelicDropChance(3800, 100)).to.be.closeTo(0.58, 1e-6);
  });

  it('applies Luck-promoting relics and resolves pendingRelicDraft safely', () => {
    const [game, player] = testGame(1, {soloTR: true});
    player.roguelikeData = {
      startingMCBonus: 0,
      startingSteelBonus: 0,
      startingTitaniumBonus: 0,
      startingPlantsBonus: 0,
      startingEnergyBonus: 0,
      startingHeatBonus: 0,
      productionMegacreditsBonus: 0,
      productionSteelBonus: 0,
      productionTitaniumBonus: 0,
      productionPlantsBonus: 0,
      productionEnergyBonus: 0,
      productionHeatBonus: 0,
      cardCostIncrease: 0,
    };

    const clover = getRunRelic('relic_astral_clover');
    expect(clover).to.not.be.undefined;
    if (clover) {
      applyRunRelic(player, clover);
    }
    expect(player.roguelikeData.runLuckBonus).to.equal(40);

    player.roguelikeData.pendingRelicDraft = {
      id: 'draft_1',
      source: 'mars_defense',
      generation: game.generation,
      luck: 40,
      choices: ['relic_surveyor_dice', 'relic_orbital_grant', 'relic_olympus_monolith'],
    };
    expect(resolvePendingRelicDraft(player, 'wrong', 'relic_surveyor_dice')).to.be.undefined;
    const claimed = resolvePendingRelicDraft(player, 'draft_1', 'relic_surveyor_dice');
    expect(claimed?.id).to.equal('relic_surveyor_dice');
    expect(player.roguelikeData.runLuckBonus).to.equal(55);
    expect(player.roguelikeData.pendingRelicDraft).to.be.undefined;
  });

  it('clamps scores and maps Mars Defense scores to tiered rewards with multiplier scaling', () => {
    expect(clampMarsDefenseScore(-100)).to.equal(0);
    expect(clampMarsDefenseScore(Number.NaN)).to.equal(0);
    expect(clampMarsDefenseScore(99999)).to.equal(MARS_DEFENSE_MAX_SCORE);

    const zero = computeMarsDefenseReward(0, 1);
    expect(zero.tier).to.equal(0);
    expect(formatRunEventReward(zero)).to.equal('No salvage');

    const gold = computeMarsDefenseReward(1400, 1);
    expect(gold.tier).to.equal(3);
    expect(gold.megacredits).to.equal(12);
    expect(gold.steel).to.equal(2);
    expect(gold.titanium).to.equal(2);
    expect(gold.tr).to.equal(0);

    const heroScaled = computeMarsDefenseReward(3500, 1.5);
    expect(heroScaled.tier).to.equal(5);
    expect(heroScaled.megacredits).to.equal(33);
    expect(heroScaled.tr).to.equal(1); // TR stays +1 even with reward multiplier
  });

  it('auto-triggers on Gen 1 in debug mode, grants rewards, and prevents double-claiming', () => {
    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('EventTestPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      player.roguelikeData = {
        startingMCBonus: 0,
        startingSteelBonus: 0,
        startingTitaniumBonus: 0,
        startingPlantsBonus: 0,
        startingEnergyBonus: 0,
        startingHeatBonus: 0,
        productionMegacreditsBonus: 0,
        productionSteelBonus: 0,
        productionTitaniumBonus: 0,
        productionPlantsBonus: 0,
        productionEnergyBonus: 0,
        productionHeatBonus: 0,
        cardCostIncrease: 0,
        debugEvents: false,
      };

      // Normal mode does not trigger on Gen 1
      expect(maybeTriggerRandomEvent(game)).to.be.undefined;

      // Debug mode triggers on Gen 1 immediately (any of the 3 event types)
      player.roguelikeData.debugEvents = true;
      const evt = maybeTriggerRandomEvent(game);
      expect(evt).to.not.be.undefined;
      expect(evt?.triggeredByDebug).to.be.true;

      const mcBefore = player.stock.get(Resource.MEGACREDITS);
      const trBefore = player.terraformRating;

      // Mismatched eventId is rejected
      expect(resolvePendingRunEvent(game, player, 'wrong_id', 3500)).to.be.undefined;

      // Valid submission grants top tier (+1 TR and M€ matching that event type)
      const expected = computeRunEventReward(evt ? evt.type : RunEventType.MARS_DEFENSE, 3500, 1);
      const res = resolvePendingRunEvent(game, player, evt ? evt.id : '', 3500);
      expect(res).to.not.be.undefined;
      expect(player.stock.get(Resource.MEGACREDITS)).to.equal(mcBefore + expected.megacredits);
      expect(player.terraformRating).to.equal(trBefore + expected.tr);
      expect(player.roguelikeData.pendingEvent).to.be.undefined;
      expect(player.roguelikeData.completedEvents?.length).to.equal(1);

      // Double-claim is rejected
      expect(resolvePendingRunEvent(game, player, evt ? evt.id : '', 3500)).to.be.undefined;

      // Manual debug trigger creates a new event even in the same generation
      const manual = triggerRandomEvent(game, {forcedByDebug: true});
      expect(manual).to.not.be.undefined;
      expect(player.roguelikeData.pendingEvent?.id).to.equal(manual?.id);
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('unlocks custom cards via Ascension Tree & Blueprint Relics, injects them into roguelike decks, and resets relic unlocks on ascend()', () => {
    const customNames: CardName[] = [
      CardName.ORBITAL_SOLAR_HARVESTER,
      CardName.QUANTUM_FORGE,
      CardName.BIO_GENESIS_VAULT,
      CardName.AETHER_OCEAN_ENGINE,
      CardName.TERRAFORMING_OVERDRIVE,
      CardName.MARTIAN_SINGULARITY_CORE,
    ];
    for (const name of customNames) {
      expect(newProjectCard(name)).to.not.be.undefined;
    }

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('BlueprintTestPilot');
    try {
      // Standard non-roguelike game does NOT include custom roguelike cards
      const [stdGame] = testGame(1, {soloTR: true});
      const stdNames = new Set(stdGame.projectDeck.drawPile.map((c) => c.name));
      expect(stdNames.has(CardName.MARTIAN_SINGULARITY_CORE)).to.be.false;

      // Unlock one card permanently in Ascension Tree
      profile.ascensionTree.unlockedNodes.push('asc_card_harvester');
      expect(getUnlockedCustomCards(profile.id)).to.include(CardName.ORBITAL_SOLAR_HARVESTER);

      // Start a roguelike game and claim a Blueprint Relic mid-run
      const [rlGame, rlPlayer] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      const rlDeckNames = new Set([
        ...rlGame.projectDeck.drawPile.map((c) => c.name),
        ...rlPlayer.dealtProjectCards.map((c) => c.name),
        ...rlPlayer.cardsInHand.map((c) => c.name),
      ]);
      expect(rlDeckNames.has(CardName.ORBITAL_SOLAR_HARVESTER)).to.be.true;

      const bpRelic = getRunRelic('relic_bp_singularity');
      expect(bpRelic).to.not.be.undefined;
      if (bpRelic) {
        applyRunRelic(rlPlayer, bpRelic);
      }
      // Added immediately to hand AND unlocked for the entire ascension
      expect(rlPlayer.cardsInHand.some((c) => c.name === CardName.MARTIAN_SINGULARITY_CORE)).to.be.true;
      expect(getUnlockedCustomCards(profile.id)).to.include(CardName.MARTIAN_SINGULARITY_CORE);

      // Already-unlocked custom cards are excluded from future blueprint relic rolls
      const unlockedSet = new Set(getUnlockedCustomCards(profile.id));
      const rolled = rollSupplyDropRelics(() => 0, [], 28, 100, unlockedSet);
      expect(rolled.some((r) => r.id === 'relic_bp_singularity')).to.be.false;
      expect(rolled.some((r) => r.id === 'relic_bp_harvester')).to.be.false;

      // Next run in the same ascension gets Singularity Core in its deck automatically
      const [run2, p2] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      const run2Names = new Set([
        ...run2.projectDeck.drawPile.map((c) => c.name),
        ...p2.dealtProjectCards.map((c) => c.name),
        ...p2.cardsInHand.map((c) => c.name),
      ]);
      expect(run2Names.has(CardName.MARTIAN_SINGULARITY_CORE)).to.be.true;

      // Ascending clears Blueprint Relic unlocks while preserving permanent Ascension Tree unlocks
      profile.upgradeTree.unlockedNodes.push('ascension_unlock');
      profile.totalXP = 5000;
      const ascRes = pm.ascend(profile.id);
      expect(ascRes.success).to.be.true;
      expect(getUnlockedCustomCards(profile.id)).to.include(CardName.ORBITAL_SOLAR_HARVESTER);
      expect(getUnlockedCustomCards(profile.id)).to.not.include(CardName.MARTIAN_SINGULARITY_CORE);
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('supports Asteroid Sweeper & Solar Flare rewards and server-validated hidden relic discovery', () => {
    expect(computeHiddenRelicSpawnChance(0)).to.be.closeTo(0.03, 1e-6);
    expect(computeHiddenRelicSpawnChance(50)).to.be.closeTo(0.18, 1e-6);
    expect(computeHiddenRelicSpawnChance(200)).to.equal(0.40);

    const sweeperReward = computeRunEventReward(RunEventType.ASTEROID_SWEEPER, 1600, 1);
    expect(sweeperReward.steel).to.equal(5);
    expect(sweeperReward.titanium).to.equal(3);

    const flareReward = computeRunEventReward(RunEventType.SOLAR_FLARE, 2100, 1);
    expect(flareReward.energy).to.equal(5);
    expect(flareReward.heat).to.equal(9);

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('SweeperTestPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      player.roguelikeData = {
        startingMCBonus: 0,
        startingSteelBonus: 0,
        startingTitaniumBonus: 0,
        startingPlantsBonus: 0,
        startingEnergyBonus: 0,
        startingHeatBonus: 0,
        productionMegacreditsBonus: 0,
        productionSteelBonus: 0,
        productionTitaniumBonus: 0,
        productionPlantsBonus: 0,
        productionEnergyBonus: 0,
        productionHeatBonus: 0,
        cardCostIncrease: 0,
      };

      // Trigger Asteroid Sweeper in debug mode -> server seeds hasHiddenRelic: true
      const evt = triggerRandomEvent(game, {forcedByDebug: true, eventType: RunEventType.ASTEROID_SWEEPER});
      expect(evt?.type).to.equal(RunEventType.ASTEROID_SWEEPER);
      expect(evt?.hasHiddenRelic).to.be.true;

      // Resolving with relicFound=true queues a Relic Draft immediately
      const res = resolvePendingRunEvent(game, player, evt ? evt.id : '', 1000, true);
      expect(res?.relicDropped).to.be.true;
      expect(player.roguelikeData.pendingRelicDraft).to.not.be.undefined;

      // Spoofing relicFound=true when hasHiddenRelic is false does NOT drop a relic
      player.roguelikeData.pendingRelicDraft = undefined;
      const evt2 = triggerRandomEvent(game, {forcedByDebug: false, eventType: RunEventType.SOLAR_FLARE});
      if (evt2) {
        evt2.hasHiddenRelic = false;
        const res2 = resolvePendingRunEvent(game, player, evt2.id, 1300, true);
        expect(res2?.relicDropped).to.be.false;
        expect(player.roguelikeData.pendingRelicDraft).to.be.undefined;
      }
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('gates Mythic rarity behind 75+ Luck and supports Mythic relics and Chrono Erasure Matrix permanent card erasure', () => {
    const w0 = getRelicRarityWeights(0);
    const w74 = getRelicRarityWeights(74);
    const w100 = getRelicRarityWeights(100);
    const w120 = getRelicRarityWeights(120);
    expect(w0.mythic).to.equal(0);
    expect(w74.mythic).to.equal(0);
    expect(w100.mythic).to.be.greaterThan(0);
    expect(w120.mythic).to.equal(2);
    for (const w of [w0, w74, w100, w120]) {
      expect(w.common + w.uncommon + w.rare + w.epic + w.legendary + w.mythic).to.be.closeTo(100, 0.2);
    }

    // All 3 Mythic custom cards instantiate
    const chrono = newProjectCard(CardName.CHRONO_ERASURE_MATRIX);
    const genesis = newProjectCard(CardName.GENESIS_WORLD_ENGINE);
    const omega = newProjectCard(CardName.OMEGA_RECURSION_CORE);
    expect(chrono).to.not.be.undefined;
    expect(genesis).to.not.be.undefined;
    expect(omega).to.not.be.undefined;

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('MythicTestPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      player.roguelikeData = {
        startingMCBonus: 0,
        startingSteelBonus: 0,
        startingTitaniumBonus: 0,
        startingPlantsBonus: 0,
        startingEnergyBonus: 0,
        startingHeatBonus: 0,
        productionMegacreditsBonus: 0,
        productionSteelBonus: 0,
        productionTitaniumBonus: 0,
        productionPlantsBonus: 0,
        productionEnergyBonus: 0,
        productionHeatBonus: 0,
        cardCostIncrease: 0,
      };

      // Akashic Archive Mythic relic grants +4 TR, +25 M€, +25 Luck, Draw 4
      const trBefore = player.terraformRating;
      const mcBefore = player.stock.get(Resource.MEGACREDITS);
      const handBefore = player.cardsInHand.length;
      const akashic = getRunRelic('relic_akashic_archive');
      expect(akashic?.rarity).to.equal('mythic');
      if (akashic) {
        applyRunRelic(player, akashic);
      }
      expect(player.terraformRating).to.equal(trBefore + 4);
      expect(player.stock.get(Resource.MEGACREDITS)).to.equal(mcBefore + 25);
      expect(player.roguelikeData.runLuckBonus).to.equal(25);
      expect(player.cardsInHand.length).to.equal(handBefore + 4);

      // Chrono Erasure Matrix queues a SelectCard that removes the chosen card and permanently bans it
      const victim = newProjectCard(CardName.MICRO_MILLS);
      expect(victim).to.not.be.undefined;
      if (chrono && victim) {
        player.cardsInHand = [victim];
        chrono.play(player);
        expect(game.deferredActions.length).to.be.greaterThan(0);
        const action = game.deferredActions.pop();
        const selectCard = action?.execute();
        expect(selectCard).to.not.be.undefined;
        if (selectCard && 'cb' in selectCard && typeof selectCard.cb === 'function') {
          selectCard.cb([victim]);
        }
        expect(player.cardsInHand.some((c) => c.name === CardName.MICRO_MILLS)).to.be.false;
        expect(pm.getEffectiveBannedCards(profile.id)).to.include(CardName.MICRO_MILLS);
      }
    } finally {
      pm.deleteProfile(profile.id);
    }
  });
});
