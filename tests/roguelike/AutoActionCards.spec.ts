import {expect} from 'chai';
import {testGame} from '../TestGame';
import {AICentral} from '../../src/server/cards/base/AICentral';
import {Birds} from '../../src/server/cards/base/Birds';
import {RestrictedArea} from '../../src/server/cards/base/RestrictedArea';
import {InventorsGuild} from '../../src/server/cards/base/InventorsGuild';
import {RegolithEaters} from '../../src/server/cards/base/RegolithEaters';
import {SymbioticFungus} from '../../src/server/cards/base/SymbioticFungus';
import {Tardigrades} from '../../src/server/cards/base/Tardigrades';
import {Ants} from '../../src/server/cards/base/Ants';
import {CardName} from '../../src/common/cards/CardName';
import {
  getAutoActEligibleCards,
  isCardAutoActEligible,
  runAutoActionCardsAtTurnStart,
} from '../../src/server/roguelike/AutoActionCards';

describe('AutoActionCards (turn-start free/single-choice action cards)', () => {
  it('marks free zero-choice action cards (AI Central, Birds) as eligible and excludes paid/choice cards', () => {
    const [, player] = testGame(1, {soloTR: true});
    const aiCentral = new AICentral();
    const birds = new Birds();
    const restricted = new RestrictedArea();
    const inventors = new InventorsGuild();
    const regolith = new RegolithEaters();

    expect(isCardAutoActEligible(aiCentral, player)).to.be.true;
    expect(isCardAutoActEligible(birds, player)).to.be.true;
    expect(isCardAutoActEligible(restricted, player)).to.be.false; // costs 2 M€
    expect(isCardAutoActEligible(inventors, player)).to.be.false; // paid keep choice
    expect(isCardAutoActEligible(regolith, player)).to.be.false; // multi-choice `or`
  });

  it('treats addResourcesToAnyCard (Symbiotic Fungus) as eligible only when player has <= 1 target card', () => {
    const [, player] = testGame(1, {soloTR: true});
    const fungus = new SymbioticFungus();
    const tardigrades = new Tardigrades();
    const ants = new Ants();

    player.tableau.push(fungus, tardigrades);
    expect(isCardAutoActEligible(fungus, player)).to.be.true;

    // Adding a second microbe card creates a real target choice -> no longer auto-eligible
    player.tableau.push(ants);
    expect(isCardAutoActEligible(fungus, player)).to.be.false;
  });

  it('runs enabled Auto-Action cards once at turn start and marks them used this generation', () => {
    const [game, player] = testGame(1, {soloTR: true});
    const aiCentral = new AICentral();
    const birds = new Birds();
    player.tableau.push(aiCentral, birds);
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
      autoActionCards: [CardName.AI_CENTRAL, CardName.BIRDS],
    };

    expect(getAutoActEligibleCards(player)).to.include.members([CardName.AI_CENTRAL, CardName.BIRDS]);

    const handBefore = player.cardsInHand.length;
    const triggered = runAutoActionCardsAtTurnStart(game, player);
    game.deferredActions.runAllFor(player, () => {});
    expect(triggered).to.equal(2);
    expect(player.cardsInHand.length).to.equal(handBefore + 2);
    expect(birds.resourceCount).to.equal(1);
    expect(player.actionsThisGeneration.has(CardName.AI_CENTRAL)).to.be.true;
    expect(player.actionsThisGeneration.has(CardName.BIRDS)).to.be.true;

    // Calling again in the same generation does not double-trigger
    expect(runAutoActionCardsAtTurnStart(game, player)).to.equal(0);
  });
});
