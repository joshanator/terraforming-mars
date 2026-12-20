import {CardName} from '../../../common/cards/CardName';
import {CardType} from '../../../common/cards/CardType';
import {Tag} from '../../../common/cards/Tag';
import {ActionCard} from '../ActionCard';
import {Card} from '../Card';
import {IProjectCard} from '../IProjectCard';
import {CardRenderer} from '../render/CardRenderer';
import {IPlayer} from '../../IPlayer';
import {SelectCard} from '../../inputs/SelectCard';
import {SimpleDeferredAction} from '../../deferredActions/DeferredAction';
import {Priority} from '../../deferredActions/Priority';
import {ProfileManager} from '../../roguelike/ProfileManager';

export class OrbitalSolarHarvester extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.ORBITAL_SOLAR_HARVESTER,
      type: CardType.AUTOMATED,
      tags: [Tag.SPACE, Tag.POWER],
      cost: 12,
      victoryPoints: 1,
      behavior: {
        production: {energy: 2, heat: 3, megacredits: 2},
      },
      metadata: {
        cardNumber: 'RL-01',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => {
            pb.energy(2).heat(3).megacredits(2);
          });
        }),
        description: 'Increase your energy production 2 steps, heat production 3 steps, and M€ production 2 steps.',
      },
    });
  }
}

export class QuantumForge extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.QUANTUM_FORGE,
      type: CardType.AUTOMATED,
      tags: [Tag.BUILDING, Tag.SCIENCE],
      cost: 14,
      victoryPoints: 1,
      behavior: {
        production: {steel: 2, titanium: 2},
        stock: {steel: 2, titanium: 2},
      },
      metadata: {
        cardNumber: 'RL-02',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.steel(2).titanium(2)).br;
          b.steel(2).titanium(2);
        }),
        description: 'Increase your steel and titanium production 2 steps each. Gain 2 steel and 2 titanium.',
      },
    });
  }
}

export class BioGenesisVault extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.BIO_GENESIS_VAULT,
      type: CardType.AUTOMATED,
      tags: [Tag.PLANT, Tag.MICROBE],
      cost: 15,
      victoryPoints: 2,
      behavior: {
        production: {plants: 3},
        stock: {plants: 5},
        drawCard: 1,
      },
      metadata: {
        cardNumber: 'RL-03',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.plants(3)).br;
          b.plants(5).cards(1);
        }),
        description: 'Increase your plant production 3 steps. Gain 5 plants and draw 1 card.',
      },
    });
  }
}

export class AetherOceanEngine extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.AETHER_OCEAN_ENGINE,
      type: CardType.EVENT,
      tags: [Tag.SPACE, Tag.PLANT],
      cost: 14,
      victoryPoints: 1,
      behavior: {
        ocean: {},
        production: {megacredits: 2, plants: 2},
      },
      metadata: {
        cardNumber: 'RL-04',
        renderData: CardRenderer.builder((b) => {
          b.oceans(1).br;
          b.production((pb) => pb.megacredits(2).plants(2));
        }),
        description: 'Place an ocean tile. Increase your M€ production 2 steps and plant production 2 steps.',
      },
    });
  }
}

export class TerraformingOverdrive extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.TERRAFORMING_OVERDRIVE,
      type: CardType.EVENT,
      tags: [Tag.SPACE, Tag.EARTH],
      cost: 16,
      victoryPoints: 1,
      behavior: {
        global: {temperature: 2, oxygen: 1},
        tr: 1,
      },
      metadata: {
        cardNumber: 'RL-05',
        renderData: CardRenderer.builder((b) => {
          b.temperature(2).oxygen(1).tr(1);
        }),
        description: 'Raise temperature 2 steps, oxygen 1 step, and your TR 1 step.',
      },
    });
  }
}

export class MartianSingularityCore extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.MARTIAN_SINGULARITY_CORE,
      type: CardType.AUTOMATED,
      tags: [Tag.SCIENCE, Tag.WILD],
      cost: 18,
      victoryPoints: 2,
      behavior: {
        production: {megacredits: 4},
        drawCard: 3,
        tr: 1,
      },
      metadata: {
        cardNumber: 'RL-06',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.megacredits(4)).tr(1).br;
          b.cards(3);
        }),
        description: 'Increase your M€ production 4 steps, raise your TR 1 step, and draw 3 cards.',
      },
    });
  }
}

export class AtmoCondenserArray extends ActionCard implements IProjectCard {
  constructor() {
    super({
      name: CardName.ATMO_CONDENSER_ARRAY,
      type: CardType.ACTIVE,
      tags: [Tag.BUILDING, Tag.POWER],
      cost: 11,
      victoryPoints: 1,
      behavior: {
        production: {energy: 1, heat: 1},
      },
      action: {
        stock: {heat: 2, plants: 1},
      },
      metadata: {
        cardNumber: 'RL-07',
        renderData: CardRenderer.builder((b) => {
          b.action('Gain 2 heat and 1 plant.', (eb) => {
            eb.empty().startAction.heat(2).plants(1);
          }).br;
          b.production((pb) => pb.energy(1).heat(1));
        }),
        description: 'Increase your energy production 1 step and heat production 1 step.',
      },
    });
  }
}

export class CryoTerraformingSpire extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.CRYO_TERRAFORMING_SPIRE,
      type: CardType.EVENT,
      tags: [Tag.SCIENCE, Tag.SPACE],
      cost: 13,
      victoryPoints: 1,
      behavior: {
        ocean: {},
        global: {temperature: 1},
        drawCard: 1,
      },
      metadata: {
        cardNumber: 'RL-08',
        renderData: CardRenderer.builder((b) => {
          b.oceans(1).temperature(1).cards(1);
        }),
        description: 'Place an ocean tile, raise temperature 1 step, and draw 1 card.',
      },
    });
  }
}

export class SyndicateReplicator extends ActionCard implements IProjectCard {
  constructor() {
    super({
      name: CardName.SYNDICATE_REPLICATOR,
      type: CardType.ACTIVE,
      tags: [Tag.BUILDING, Tag.SCIENCE],
      cost: 15,
      victoryPoints: 1,
      behavior: {
        production: {megacredits: 2},
      },
      action: {
        stock: {megacredits: 4, steel: 1},
      },
      metadata: {
        cardNumber: 'RL-09',
        renderData: CardRenderer.builder((b) => {
          b.action('Gain 4 M€ and 1 steel.', (eb) => {
            eb.empty().startAction.megacredits(4).steel(1);
          }).br;
          b.production((pb) => pb.megacredits(2));
        }),
        description: 'Increase your M€ production 2 steps.',
      },
    });
  }
}

export class HeliosDysonRelay extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.HELIOS_DYSON_RELAY,
      type: CardType.AUTOMATED,
      tags: [Tag.SPACE, Tag.POWER],
      cost: 19,
      victoryPoints: 2,
      behavior: {
        production: {energy: 3, heat: 3},
        global: {temperature: 2},
        tr: 2,
      },
      metadata: {
        cardNumber: 'RL-10',
        renderData: CardRenderer.builder((b) => {
          b.production((pb) => pb.energy(3).heat(3)).br;
          b.temperature(2).tr(2);
        }),
        description: 'Increase your energy and heat production 3 steps each. Raise temperature 2 steps and your TR 2 steps.',
      },
    });
  }
}

export class ChronoErasureMatrix extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.CHRONO_ERASURE_MATRIX,
      type: CardType.EVENT,
      tags: [Tag.SCIENCE],
      cost: 8,
      victoryPoints: 2,
      behavior: {
        tr: 2,
        drawCard: 3,
      },
      metadata: {
        cardNumber: 'RL-11',
        renderData: CardRenderer.builder((b) => {
          b.tr(2).cards(3).br;
          b.text('PERMANENTLY REMOVE 1 CARD FROM GAME');
        }),
        description: 'Raise your TR 2 steps and draw 3 cards. Then choose up to 1 card in hand to PERMANENTLY REMOVE from your roguelike deck forever.',
      },
    });
  }

  public override bespokePlay(player: IPlayer) {
    player.game.defer(new SimpleDeferredAction(player, () => {
      if (player.cardsInHand.length === 0) {
        return undefined;
      }
      return new SelectCard(
        'Chrono-Erasure Matrix: Choose a card to PERMANENTLY REMOVE from the game',
        'Erase Permanently',
        player.cardsInHand,
        {min: 0, max: 1},
      ).andThen((cards) => {
        if (cards.length === 0) {
          return undefined;
        }
        const target = cards[0];
        const idx = player.cardsInHand.indexOf(target);
        if (idx >= 0) {
          player.cardsInHand.splice(idx, 1);
        }
        const profileId = player.game.gameOptions.roguelikeProfileId;
        if (profileId) {
          ProfileManager.getInstance().permanentlyEraseCard(profileId, target.name);
        }
        player.game.log(
          '${0} permanently erased ${1} from the game via Chrono-Erasure Matrix!',
          (b) => b.player(player).card(target),
        );
        return undefined;
      });
    }), Priority.DISCARD_CARDS);
    return undefined;
  }
}

export class GenesisWorldEngine extends Card implements IProjectCard {
  constructor() {
    super({
      name: CardName.GENESIS_WORLD_ENGINE,
      type: CardType.AUTOMATED,
      tags: [Tag.SPACE, Tag.EARTH, Tag.PLANT, Tag.POWER, Tag.WILD],
      cost: 20,
      victoryPoints: 3,
      behavior: {
        global: {temperature: 2, oxygen: 2},
        ocean: {count: 2},
        production: {megacredits: 2, plants: 2, heat: 2},
      },
      metadata: {
        cardNumber: 'RL-12',
        renderData: CardRenderer.builder((b) => {
          b.temperature(2).oxygen(2).oceans(2).br;
          b.production((pb) => pb.megacredits(2).plants(2).heat(2));
        }),
        description: 'Raise temperature 2 steps, oxygen 2 steps, and place 2 oceans. Increase your M€, plant, and heat production 2 steps each.',
      },
    });
  }
}

export class OmegaRecursionCore extends ActionCard implements IProjectCard {
  constructor() {
    super({
      name: CardName.OMEGA_RECURSION_CORE,
      type: CardType.ACTIVE,
      tags: [Tag.SCIENCE, Tag.BUILDING, Tag.WILD],
      cost: 16,
      victoryPoints: 2,
      behavior: {
        production: {megacredits: 3, titanium: 1},
        drawCard: 2,
      },
      action: {
        drawCard: 1,
        stock: {megacredits: 5},
        tr: 1,
      },
      metadata: {
        cardNumber: 'RL-13',
        renderData: CardRenderer.builder((b) => {
          b.action('Draw 1 card, gain 5 M€, and raise TR 1 step.', (eb) => {
            eb.empty().startAction.cards(1).megacredits(5).tr(1);
          }).br;
          b.production((pb) => pb.megacredits(3).titanium(1)).cards(2);
        }),
        description: 'Increase your M€ production 3 steps and titanium production 1 step. Draw 2 cards.',
      },
    });
  }
}
