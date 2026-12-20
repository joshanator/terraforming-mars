import {expect} from 'chai';
import {
  computeProtocolEffects,
  sanitizeProtocolIds,
} from '../../src/common/roguelike/RunProtocols';
import {calculateXPReward} from '../../src/common/roguelike/XPReward';
import {getRelicRerollCost, getRunRelic} from '../../src/common/roguelike/RunRelics';
import {
  DEBUG_MAX_LUCK,
  applyRunRelic,
  buyBlackMarketOffer,
  getPlayerTotalLuck,
  onRoguelikeCardPlayed,
  onRoguelikeGenerationStart,
  onRoguelikeTilePlaced,
  queueRelicDraft,
  rerollBlackMarket,
  rerollPendingRelicDraft,
} from '../../src/server/roguelike/RunModifiers';
import {CardEdition, getCardEditionWeights, rollVintageSellValueBonus} from '../../src/common/roguelike/CardEditions';
import {SellPatentsStandardProject} from '../../src/server/cards/base/standardProjects/SellPatentsStandardProject';
import {getBlackMarketRerollCost} from '../../src/common/roguelike/BlackMarket';
import {
  ALL_MECHANIC_TUTORIAL_IDS,
  getMechanicTutorial,
  isMechanicTutorialId,
} from '../../src/common/roguelike/MechanicTutorials';
import {
  buildRoguelikeGameOptions,
  getRoguelikeCorporationCount,
  getRoguelikeLastGeneration,
} from '../../src/server/roguelike/RoguelikeGameSetup';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {testGame} from '../TestGame';
import {Resource} from '../../src/common/Resource';
import {CardName} from '../../src/common/cards/CardName';
import {newProjectCard} from '../../src/server/createCard';
import {BoardName} from '../../src/common/boards/BoardName';

describe('Roguelike Depth Mechanics: Mission Protocols, Synergy & Pact Relics, and Draft Rerolls', () => {
  it('computes Mission Protocol Heat, Luck, and XP multiplier and applies them to game setup & XP rewards', () => {
    expect(sanitizeProtocolIds(['protocol_austerity', 'invalid_id', 'protocol_austerity'])).to.deep.equal([
      'protocol_austerity',
    ]);

    const fx = computeProtocolEffects([
      'protocol_austerity',
      'protocol_compressed_orbit',
      'protocol_solar_storm',
    ]);
    expect(fx.totalHeat).to.equal(5);
    expect(fx.xpMultiplier).to.be.closeTo(1.75, 1e-6);
    expect(fx.luckBonus).to.equal(23);
    expect(fx.startingMCDelta).to.equal(-6);
    expect(fx.generationDelta).to.equal(-1);
    expect(fx.cardCostIncrease).to.equal(1);

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('ProtocolPilot');
    try {
      const baseOpts = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS);
      const hotOpts = buildRoguelikeGameOptions(profile.id, BoardName.THARSIS, [
        'protocol_compressed_orbit',
        'protocol_ironman_draft',
        'protocol_thin_atmosphere',
      ]);
      expect(baseOpts).to.not.be.undefined;
      expect(hotOpts).to.not.be.undefined;
      if (baseOpts && hotOpts) {
        expect(getRoguelikeLastGeneration(hotOpts)).to.equal(getRoguelikeLastGeneration(baseOpts) - 1);
        expect(getRoguelikeCorporationCount(hotOpts)).to.equal(Math.max(1, getRoguelikeCorporationCount(baseOpts) - 1));
      }

      const [game, player] = testGame(1, {
        roguelikeProfileId: profile.id,
        roguelikeProtocols: ['protocol_austerity', 'protocol_compressed_orbit'],
        soloTR: true,
      });
      // Protocol Luck (+5 + +10 = +15) is reflected in getPlayerTotalLuck
      expect(getPlayerTotalLuck(game, player)).to.be.at.least(15);

      const baseStats = {
        finalVP: 50,
        startingVP: 8,
        cardsPlayed: 14,
        tilesPlaced: 5,
        temperatureMaxed: false,
        oxygenMaxed: false,
        oceansMaxed: false,
        venusMaxed: false,
        won: true,
        winStreak: 1,
        cardsPlayedList: [],
      };
      const normalXP = calculateXPReward(baseStats, 1);
      const protocolXP = calculateXPReward(baseStats, 1, false, undefined, {
        ascensionNodes: [],
        upgradeNodes: [],
        activeProtocols: ['protocol_austerity', 'protocol_compressed_orbit'],
      });
      expect(protocolXP.total).to.equal(Math.floor(normalXP.subtotal * 1.5));
      expect(protocolXP.multiplierBreakdown.groups.some((g) => g.label.includes('Mission Protocols'))).to.be.true;
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('triggers passive Synergy Relics on card play, tile placement, and generation start', () => {
    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('SynergyPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      if (!player.roguelikeData) {
        throw new Error('Expected roguelikeData');
      }

      const synIds = [
        'relic_syn_orbital_reclaimer',
        'relic_syn_quantum_compiler',
        'relic_syn_kinetic_capacitor',
        'relic_syn_geothermal_dynamo',
        'relic_syn_prismatic_conduit',
        'relic_syn_chronos_overdrive',
        'relic_syn_singularity_prism',
      ] as const;
      for (const id of synIds) {
        const def = getRunRelic(id);
        expect(def?.isTriggered).to.be.true;
        if (def) {
          applyRunRelic(player, def);
        }
      }

      // Generation start: Chronos Overdrive grants +1 TR & +5 M€
      const tr0 = player.terraformRating;
      const mc0 = player.megaCredits;
      onRoguelikeGenerationStart(game);
      expect(player.terraformRating).to.equal(tr0 + 1);
      expect(player.megaCredits).to.equal(mc0 + 5);

      // Tile placement: Geothermal Dynamo grants +4 M€
      const mcBeforeTile = player.megaCredits;
      onRoguelikeTilePlaced(player);
      expect(player.megaCredits).to.equal(mcBeforeTile + 4);

      // Space + Science + Event card triggers Orbital Reclaimer (+1 Ti), Quantum Compiler (+4 M€),
      // Kinetic Capacitor (+3 M€, +2 Heat), Prismatic Conduit (Draw 1), and Singularity Prism (+3 M€, +1 Heat)
      const spaceEvent = newProjectCard(CardName.INTERSTELLAR_COLONY_SHIP); // Event, Space, Earth (2+ tags)
      expect(spaceEvent).to.not.be.undefined;
      if (spaceEvent) {
        const tiBefore = player.titanium;
        const mcBefore = player.megaCredits;
        const heatBefore = player.heat;
        const handBefore = player.cardsInHand.length;
        onRoguelikeCardPlayed(player, spaceEvent);
        expect(player.titanium).to.equal(tiBefore + 1);
        expect(player.megaCredits).to.equal(mcBefore + 6); // +3 Kinetic +3 Singularity
        expect(player.heat).to.equal(heatBefore + 3); // +2 Kinetic +1 Singularity
        expect(player.cardsInHand.length).to.equal(handBefore + 1); // Prismatic Conduit draw
      }

      // Singularity Prism triggers +1 TR on the 4th card played in the generation
      const filler = newProjectCard(CardName.MICRO_MILLS);
      expect(filler).to.not.be.undefined;
      if (filler) {
        const trBeforeBurst = player.terraformRating;
        onRoguelikeCardPlayed(player, filler); // 2nd
        onRoguelikeCardPlayed(player, filler); // 3rd
        expect(player.terraformRating).to.equal(trBeforeBurst);
        onRoguelikeCardPlayed(player, filler); // 4th -> +1 TR!
        expect(player.terraformRating).to.equal(trBeforeBurst + 1);
      }
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('applies High-Stakes Pact Relics with both upsides and real trade-offs', () => {
    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('PactPilot');
    try {
      const [, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      player.stock.add(Resource.MEGACREDITS, 20);
      const mcBefore = player.megaCredits;
      const mcProdBefore = player.production.megacredits;
      const obsidian = getRunRelic('relic_pact_obsidian_core');
      expect(obsidian?.isPact).to.be.true;
      if (obsidian) {
        applyRunRelic(player, obsidian);
      }
      expect(player.production.megacredits).to.equal(mcProdBefore + 4);
      expect(player.megaCredits).to.equal(mcBefore - 10);

      const trBefore = player.terraformRating;
      const blood = getRunRelic('relic_pact_blood_reactor');
      if (blood) {
        applyRunRelic(player, blood);
      }
      expect(player.terraformRating).to.equal(trBefore - 2);
      expect(player.production.heat).to.be.at.least(5);

      const costBefore = player.roguelikeData?.cardCostIncrease ?? 0;
      const voidEngine = getRunRelic('relic_pact_void_engine');
      if (voidEngine) {
        applyRunRelic(player, voidEngine);
      }
      expect(player.roguelikeData?.cardCostIncrease).to.equal(costBefore + 1);
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('supports Balatro-style M€ Relic Draft rerolls with escalating cost', () => {
    expect(getRelicRerollCost(0)).to.equal(6);
    expect(getRelicRerollCost(1)).to.equal(10);
    expect(getRelicRerollCost(2)).to.equal(14);

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('RerollPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      const draft = queueRelicDraft(game, 'supply_drop');
      expect(draft).to.not.be.undefined;
      if (!draft) {
        return;
      }
      expect(draft.rerollCost).to.equal(6);

      // Fails with insufficient M€
      player.stock.deduct(Resource.MEGACREDITS, player.megaCredits);
      const brokeRes = rerollPendingRelicDraft(game, player, draft.id);
      expect('error' in brokeRes).to.be.true;

      // Succeeds with M€, deducts 6 M€, escalates next reroll to 10 M€, and refreshes choices
      player.stock.add(Resource.MEGACREDITS, 20);
      const firstChoices = [...draft.choices];
      const okRes = rerollPendingRelicDraft(game, player, draft.id);
      expect('error' in okRes).to.be.false;
      if (!('error' in okRes)) {
        expect(okRes.costPaid).to.equal(6);
        expect(player.megaCredits).to.equal(14);
        expect(okRes.draft.rerollCount).to.equal(1);
        expect(okRes.draft.rerollCost).to.equal(10);
        expect(okRes.draft.choices.every((c) => !firstChoices.includes(c))).to.be.true;
      }
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('requires discovering Mission Protocols via runs, milestones, and ascension', () => {
    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('DiscoveryPilot');
    try {
      // Fresh profile starts with zero discovered protocols
      expect(profile.discoveredProtocols ?? []).to.deep.equal([]);

      // Completing a run that maxes temperature and wins unlocks austerity, thin_atmosphere, and solar_storm
      const runStats = {
        finalVP: 65,
        startingVP: 8,
        cardsPlayed: 16,
        tilesPlaced: 6,
        temperatureMaxed: true,
        oxygenMaxed: false,
        oceansMaxed: false,
        venusMaxed: false,
        won: true,
        winStreak: 1,
        cardsPlayedList: [],
        activeProtocols: [],
      };
      const xp = calculateXPReward(runStats, 1);
      pm.applyRunRewards(profile.id, {profileXP: xp, cardsProgressed: [], runStats});
      expect(profile.discoveredProtocols).to.include('protocol_austerity');
      expect(profile.discoveredProtocols).to.include('protocol_thin_atmosphere');
      expect(profile.discoveredProtocols).to.include('protocol_solar_storm');
      expect(profile.discoveredProtocols).to.not.include('protocol_compressed_orbit');
      expect(profile.discoveredProtocols).to.not.include('protocol_ironman_draft');

      // Winning with a protocol active unlocks Compressed Orbit
      const protoStats = {...runStats, activeProtocols: ['protocol_austerity' as const]};
      pm.applyRunRewards(profile.id, {profileXP: xp, cardsProgressed: [], runStats: protoStats});
      expect(profile.discoveredProtocols).to.include('protocol_compressed_orbit');

      // Ascending unlocks Ironman Directive
      profile.upgradeTree.unlockedNodes.push('ascension_unlock');
      profile.totalXP = 5000;
      const asc = pm.ascend(profile.id);
      expect(asc.success).to.be.true;
      expect(profile.discoveredProtocols).to.include('protocol_ironman_draft');
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('applies Balatro-style Card Editions (Overclocked, Gilded, Terra-Charged, Echo)', () => {
    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('EditionPilot');
    try {
      const [, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      if (!player.roguelikeData) {
        throw new Error('Expected roguelikeData');
      }
      player.roguelikeData.cardEditions = {};

      // Overclocked: -3 M€ cost
      const asteroid = newProjectCard(CardName.ASTEROID);
      expect(asteroid).to.not.be.undefined;
      if (asteroid) {
        const baseCost = player.getCardCost(asteroid);
        player.roguelikeData.cardEditions[asteroid.name] = CardEdition.OVERCLOCKED;
        expect(player.getCardCost(asteroid)).to.equal(Math.max(0, baseCost - 3));
      }

      // Gilded: +6 M€ rebate on play
      const sponsor = newProjectCard(CardName.SPONSORS);
      expect(sponsor).to.not.be.undefined;
      if (sponsor) {
        player.roguelikeData.cardEditions[sponsor.name] = CardEdition.GILDED;
        const mcBefore = player.megaCredits;
        onRoguelikeCardPlayed(player, sponsor);
        expect(player.megaCredits).to.equal(mcBefore + 6);
      }

      // Terra-Charged: +1 TR on play
      const mines = newProjectCard(CardName.MINE);
      expect(mines).to.not.be.undefined;
      if (mines) {
        player.roguelikeData.cardEditions[mines.name] = CardEdition.TERRA_CHARGED;
        const trBefore = player.terraformRating;
        onRoguelikeCardPlayed(player, mines);
        expect(player.terraformRating).to.equal(trBefore + 1);
      }

      // Echo: triggers card play effect TWICE! (MicroMills normally gives +1 heat prod -> +2 with Echo)
      const microMills = newProjectCard(CardName.MICRO_MILLS);
      expect(microMills).to.not.be.undefined;
      if (microMills) {
        player.roguelikeData.cardEditions[microMills.name] = CardEdition.ECHO;
        player.cardsInHand.push(microMills);
        const heatProdBefore = player.production.heat;
        player.playCard(microMills);
        expect(player.production.heat).to.equal(heatProdBefore + 2);
      }

      // Edition weights scale with Luck and sum to 100
      const baseWeights = getCardEditionWeights(0);
      const maxWeights = getCardEditionWeights(DEBUG_MAX_LUCK);
      expect(baseWeights.overclocked + baseWeights.gilded + baseWeights.vintage + baseWeights.terra_charged + baseWeights.echo).to.equal(100);
      expect(maxWeights.overclocked + maxWeights.gilded + maxWeights.vintage + maxWeights.terra_charged + maxWeights.echo).to.equal(100);
      expect(maxWeights.echo).to.be.greaterThan(baseWeights.echo);

      // Vintage: variable Luck-scaled sell value, appreciates +2 M€/gen in hand, and pays out via Sell Patents
      const lowRoll = rollVintageSellValueBonus(() => 0, 0);
      const highRoll = rollVintageSellValueBonus((max) => max - 1, 100);
      expect(lowRoll).to.equal(3);
      expect(highRoll).to.equal(12);

      const vintageCard = newProjectCard(CardName.BUSHES);
      expect(vintageCard).to.not.be.undefined;
      if (vintageCard) {
        player.roguelikeData.cardEditions[vintageCard.name] = CardEdition.VINTAGE;
        player.roguelikeData.cardSellValueBonus = {[vintageCard.name]: 5};
        player.cardsInHand.push(vintageCard);

        // Holding into Gen 2 appreciates sell value by +2 M€ (5 -> 7 bonus, 8 M€ total sell)
        player.game.generation = 2;
        onRoguelikeGenerationStart(player.game);
        expect(player.roguelikeData.cardSellValueBonus[vintageCard.name]).to.equal(7);

        // Selling via Sell Patents pays base 1 M€ + 7 M€ Vintage bonus = +8 M€
        const mcBeforeSell = player.megaCredits;
        const sellInput = new SellPatentsStandardProject().action(player);
        sellInput.cb([vintageCard]);
        expect(player.megaCredits).to.equal(mcBeforeSell + 8);
      }

      // Debug Max Luck overrides getPlayerTotalLuck to at least DEBUG_MAX_LUCK (200)
      player.roguelikeData.debugMaxLuck = false;
      expect(getPlayerTotalLuck(player.game, player)).to.be.lessThan(DEBUG_MAX_LUCK);
      player.roguelikeData.debugMaxLuck = true;
      expect(getPlayerTotalLuck(player.game, player)).to.equal(DEBUG_MAX_LUCK);
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('opens the Orbital Black Market at Gen 2+, supports forging, scrapping, relic crates, and escalating rerolls', () => {
    expect(getBlackMarketRerollCost(0)).to.equal(6);
    expect(getBlackMarketRerollCost(1)).to.equal(10);
    expect(getBlackMarketRerollCost(2)).to.equal(14);

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('MarketPilot');
    try {
      const [game, player] = testGame(1, {roguelikeProfileId: profile.id, soloTR: true});
      if (!player.roguelikeData) {
        throw new Error('Expected roguelikeData');
      }

      // Without black_market_unlock, Gen 2 does NOT dock the Black Market
      game.generation = 2;
      onRoguelikeGenerationStart(game);
      expect(player.roguelikeData.blackMarket).to.be.undefined;

      // Unlock Black Market in Upgrade Tree (without Card Editions Ascension -> no Forge slot yet)
      profile.upgradeTree.unlockedNodes.push('luck_1', 'black_market_unlock');
      onRoguelikeGenerationStart(game);
      expect(player.roguelikeData.blackMarket).to.not.be.undefined;
      expect(player.roguelikeData.blackMarket?.offers.some((o) => o.slot === 'forge')).to.be.false;

      // Unlock Card Editions in Ascension Tree -> Gen 3 Black Market includes the Card Forge slot!
      profile.ascensionTree.unlockedNodes.push('asc_cycle_1', 'asc_card_editions');
      game.generation = 3;
      onRoguelikeGenerationStart(game);
      const market = player.roguelikeData.blackMarket;
      expect(market).to.not.be.undefined;
      if (!market) {
        return;
      }
      expect(market.offers.length).to.equal(4);
      expect(market.rerollCost).to.equal(6);

      // Add a card to hand and test Card Forge imbuement
      const targetCard = newProjectCard(CardName.MICRO_MILLS);
      expect(targetCard).to.not.be.undefined;
      if (!targetCard) {
        return;
      }
      player.cardsInHand.push(targetCard);

      // Force forge offer to known cost & verify insufficient M€ rejection
      const forgeOffer = market.offers.find((o) => o.slot === 'forge');
      expect(forgeOffer).to.not.be.undefined;
      if (!forgeOffer) {
        return;
      }
      player.stock.deduct(Resource.MEGACREDITS, player.megaCredits);
      const brokeRes = buyBlackMarketOffer(game, player, forgeOffer.id, targetCard.name);
      expect('error' in brokeRes).to.be.true;

      // Give M€ and forge an edition onto targetCard (Purchase #1 of 2)
      player.stock.add(Resource.MEGACREDITS, 100);
      const buyForge = buyBlackMarketOffer(game, player, forgeOffer.id, targetCard.name);
      expect('error' in buyForge).to.be.false;
      expect(forgeOffer.sold).to.be.true;
      expect(player.roguelikeData.cardEditions?.[targetCard.name]).to.not.be.undefined;

      // Test Mystery Relic Crate offer queues a Relic Draft (Purchase #2 of 2)
      const crateOffer = market.offers.find((o) => o.slot === 'crate');
      expect(crateOffer).to.not.be.undefined;
      if (crateOffer) {
        const buyCrate = buyBlackMarketOffer(game, player, crateOffer.id);
        expect('error' in buyCrate).to.be.false;
        expect(player.roguelikeData.pendingRelicDraft).to.not.be.undefined;
      }

      // 3rd purchase in same generation is blocked by 2-per-gen cap
      market.offers[1] = {
        id: 'test_scrap',
        kind: 'scrap_and_draw',
        slot: 'utility',
        name: 'Orbital Scrapper',
        icon: '♻️',
        description: 'Discard 1, draw 2',
        cost: 5,
        sold: false,
        requiresHandCard: true,
      };
      const cappedRes = buyBlackMarketOffer(game, player, 'test_scrap', targetCard.name);
      expect('error' in cappedRes).to.be.true;

      // Next generation resets the cap and allows Orbital Scrapper
      game.generation = 4;
      onRoguelikeGenerationStart(game);
      const gen4Market = player.roguelikeData.blackMarket;
      expect(gen4Market).to.not.be.undefined;
      if (gen4Market) {
        gen4Market.offers[1] = {
          id: 'test_scrap_g4',
          kind: 'scrap_and_draw',
          slot: 'utility',
          name: 'Orbital Scrapper',
          icon: '♻️',
          description: 'Discard 1, draw 2',
          cost: 5,
          sold: false,
          requiresHandCard: true,
        };
        const handBeforeScrap = player.cardsInHand.length;
        const scrapRes = buyBlackMarketOffer(game, player, 'test_scrap_g4', targetCard.name);
        expect('error' in scrapRes).to.be.false;
        expect(player.cardsInHand.some((c) => c.name === targetCard.name)).to.be.false;
        expect(player.cardsInHand.length).to.equal(handBeforeScrap - 1 + 2);

        // Test Reroll Market: deducts 6 M€, escalates next cost to 10 M€, replaces offers
        const mcBeforeReroll = player.megaCredits;
        const rerollRes = rerollBlackMarket(game, player);
        expect('error' in rerollRes).to.be.false;
        if (!('error' in rerollRes)) {
          expect(rerollRes.costPaid).to.equal(6);
          expect(player.megaCredits).to.equal(mcBeforeReroll - 6);
          expect(rerollRes.market.rerollCount).to.equal(1);
          expect(rerollRes.market.rerollCost).to.equal(10);
          expect(rerollRes.market.offers.every((o) => !o.sold)).to.be.true;
        }
      }
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('tracks first-time mechanic tutorials per profile and supports dismissing one or all', () => {
    for (const id of ALL_MECHANIC_TUTORIAL_IDS) {
      expect(isMechanicTutorialId(id)).to.be.true;
      const def = getMechanicTutorial(id);
      expect(def.title.length).to.be.greaterThan(0);
      expect(def.bullets.length).to.be.greaterThan(0);
    }
    expect(isMechanicTutorialId('not_a_tutorial')).to.be.false;

    const pm = ProfileManager.getInstance();
    const profile = pm.createProfile('TutorialPilot');
    try {
      expect(profile.seenTutorials).to.deep.equal([]);

      // Mark one tutorial seen (and deduplicate)
      pm.markTutorialsSeen(profile.id, ['first_run', 'first_run', 'black_market']);
      expect(profile.seenTutorials).to.deep.equal(['first_run', 'black_market']);

      // Mark all seen
      pm.markTutorialsSeen(profile.id, ALL_MECHANIC_TUTORIAL_IDS);
      expect(profile.seenTutorials?.length).to.equal(ALL_MECHANIC_TUTORIAL_IDS.length);
    } finally {
      pm.deleteProfile(profile.id);
    }
  });

  it('supports pre-start profile options: skipTutorials and 0.5x/1x/2x/4x progression speed for XP and cards', () => {
    const pm = ProfileManager.getInstance();
    const slowProfile = pm.createProfile('SlowPilot', undefined, {skipTutorials: true, progressionSpeed: 0.5});
    const fastProfile = pm.createProfile('TurboPilot', undefined, {skipTutorials: false, progressionSpeed: 4});
    const defaultProfile = pm.createProfile('StdPilot');
    try {
      expect(defaultProfile.progressionSpeed).to.equal(1);
      expect(defaultProfile.seenTutorials).to.deep.equal([]);
      expect(slowProfile.seenTutorials?.length).to.equal(ALL_MECHANIC_TUTORIAL_IDS.length);
      expect(fastProfile.seenTutorials).to.deep.equal([]);

      const stats = {
        finalVP: 60,
        startingVP: 8,
        cardsPlayed: 15,
        tilesPlaced: 5,
        temperatureMaxed: false,
        oxygenMaxed: false,
        oceansMaxed: false,
        venusMaxed: false,
        won: false,
        winStreak: 0,
        cardsPlayedList: [CardName.MICRO_MILLS],
      };

      const xp1x = calculateXPReward(stats, 1, false, undefined, {ascensionNodes: [], upgradeNodes: [], progressionSpeed: 1});
      const xpHalf = calculateXPReward(stats, 1, false, undefined, {ascensionNodes: [], upgradeNodes: [], progressionSpeed: 0.5});
      const xp4x = calculateXPReward(stats, 1, false, undefined, {ascensionNodes: [], upgradeNodes: [], progressionSpeed: 4});
      expect(xpHalf.total).to.equal(Math.floor(xp1x.subtotal * 0.5));
      expect(xp4x.total).to.equal(Math.floor(xp1x.subtotal * 4));
      expect(xp1x.multiplierBreakdown.groups.some((g) => g.label === 'Progression Speed')).to.be.false;
      expect(xp4x.multiplierBreakdown.groups.some((g) => g.label === 'Progression Speed')).to.be.true;

      // Apply rewards and verify card progression scales with progressionSpeed (0.5x vs 4x)
      pm.applyRunRewards(slowProfile.id, {profileXP: xpHalf, cardsProgressed: [CardName.MICRO_MILLS], runStats: stats});
      pm.applyRunRewards(fastProfile.id, {profileXP: xp4x, cardsProgressed: [CardName.MICRO_MILLS], runStats: stats});
      const slowCard = slowProfile.cardProgress.find((c) => c.cardName === CardName.MICRO_MILLS)?.progress;
      const fastCard = fastProfile.cardProgress.find((c) => c.cardName === CardName.MICRO_MILLS)?.progress;
      expect(slowCard?.timesPlayed).to.equal(0.5);
      expect(fastCard?.timesPlayed).to.equal(4);
    } finally {
      pm.deleteProfile(slowProfile.id);
      pm.deleteProfile(fastProfile.id);
      pm.deleteProfile(defaultProfile.id);
    }
  });
});
