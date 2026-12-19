import {expect} from 'chai';
import {
  BASE_RANDOM_EVENT_CHANCE,
  MARS_DEFENSE_MAX_SCORE,
  MAX_RANDOM_EVENT_CHANCE,
  RunEventType,
  clampMarsDefenseScore,
  computeEffectiveEventChance,
  computeEffectiveEventRewardMultiplier,
  computeMarsDefenseRelicDropChance,
  computeMarsDefenseReward,
  formatRunEventReward,
} from '../../src/common/roguelike/RunEvents';
import {
  getRelicRarityWeights,
  getRunRelic,
  getSupplyDropGenerations,
} from '../../src/common/roguelike/RunRelics';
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

describe('Roguelike Random Events, Relics & Mars Defense', () => {
  it('computes effective event chance with upgrade & ascension bonuses and debug override', () => {
    expect(computeEffectiveEventChance(0, 0, false)).to.equal(BASE_RANDOM_EVENT_CHANCE);
    expect(computeEffectiveEventChance(0.04, 0.03, false)).to.be.closeTo(0.09, 1e-6);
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
    expect(luckyWeights.legendary).to.be.greaterThan(baseWeights.legendary);
    expect(luckyWeights.epic).to.be.greaterThan(baseWeights.epic);
    expect(luckyWeights.common).to.be.lessThan(baseWeights.common);

    expect(getSupplyDropGenerations(1)).to.deep.equal([5]);
    expect(getSupplyDropGenerations(2)).to.deep.equal([4, 8]);
    expect(getSupplyDropGenerations(3)).to.deep.equal([3, 6, 9]);
    expect(getSupplyDropGenerations(4)).to.deep.equal([2, 5, 8, 10]);

    expect(computeMarsDefenseRelicDropChance(1000, 0)).to.equal(0);
    expect(computeMarsDefenseRelicDropChance(2000, 0)).to.be.closeTo(0.25, 1e-6);
    expect(computeMarsDefenseRelicDropChance(2000, 40)).to.be.closeTo(0.45, 1e-6);
    expect(computeMarsDefenseRelicDropChance(3800, 0)).to.equal(1);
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

      // Debug mode triggers on Gen 1 immediately
      player.roguelikeData.debugEvents = true;
      const evt = maybeTriggerRandomEvent(game);
      expect(evt).to.not.be.undefined;
      expect(evt?.type).to.equal(RunEventType.MARS_DEFENSE);
      expect(evt?.triggeredByDebug).to.be.true;

      const mcBefore = player.stock.get(Resource.MEGACREDITS);
      const steelBefore = player.stock.get(Resource.STEEL);
      const tiBefore = player.stock.get(Resource.TITANIUM);
      const trBefore = player.terraformRating;

      // Mismatched eventId is rejected
      expect(resolvePendingRunEvent(game, player, 'wrong_id', 3500)).to.be.undefined;

      // Valid submission grants Hero of Mars tier (score 3500 -> +22 M€, +3 Steel, +3 Ti, +4 Plants, +1 TR)
      const res = resolvePendingRunEvent(game, player, evt ? evt.id : '', 3500);
      expect(res).to.not.be.undefined;
      expect(player.stock.get(Resource.MEGACREDITS)).to.equal(mcBefore + 22);
      expect(player.stock.get(Resource.STEEL)).to.equal(steelBefore + 3);
      expect(player.stock.get(Resource.TITANIUM)).to.equal(tiBefore + 3);
      expect(player.terraformRating).to.equal(trBefore + 1);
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
});
