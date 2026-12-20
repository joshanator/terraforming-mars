/**
 * Mid-Run Orbital Black Market (Slay the Spire Shop / Balatro Shop).
 *
 * Refreshes every generation starting Gen 2 with 4 curated mid-run offers:
 *  - Card Forge (imbue a card in hand with Overclocked, Gilded, Terra-Charged, or Echo)
 *  - Deck Utility (Scrap & Draw, Smuggled Blueprints, Loaded Holo-Dice)
 *  - Contraband Terraforming / Economy (discounted Temp, Ocean, Steel/Ti packages)
 *  - Mystery Relic Crate (buy a 1-of-3 Orbital Relic Draft on demand)
 * Plus Balatro-style escalating M€ rerolls!
 */

import {CardEdition} from './CardEditions';

export type BlackMarketOfferKind =
  | 'forge_overclocked'
  | 'forge_gilded'
  | 'forge_vintage'
  | 'forge_terra_charged'
  | 'forge_echo'
  | 'scrap_and_draw'
  | 'smuggled_blueprints'
  | 'loaded_dice'
  | 'illegal_thermal_vent'
  | 'black_market_aquifer'
  | 'syndicate_foundry'
  | 'smuggler_titanium'
  | 'mystery_relic_crate';

export type BlackMarketSlot = 'forge' | 'utility' | 'contraband' | 'crate';

export interface BlackMarketOfferDef {
  kind: BlackMarketOfferKind;
  slot: BlackMarketSlot;
  name: string;
  icon: string;
  cost: number;
  description: string;
  /** True when the player must pick a card in hand to apply this offer to */
  requiresHandCard?: boolean;
  /** Edition applied if this is a Card Forge offer */
  forgeEdition?: CardEdition;
  /** Minimum Luck to appear in the roll pool (0 = always eligible) */
  minLuck?: number;
}

export interface BlackMarketOfferState {
  id: string;
  kind: BlackMarketOfferKind;
  name: string;
  icon: string;
  cost: number;
  description: string;
  slot: BlackMarketSlot;
  requiresHandCard?: boolean;
  forgeEdition?: CardEdition;
  sold: boolean;
}

export interface BlackMarketState {
  generation: number;
  rerollCount: number;
  rerollCost: number;
  purchasesThisGen?: number;
  maxPurchasesPerGen?: number;
  offers: BlackMarketOfferState[];
}

/** Maximum number of Black Market items a player may purchase per generation. */
export const MAX_BLACK_MARKET_PURCHASES_PER_GEN = 2;

export const BLACK_MARKET_OFFERS: ReadonlyArray<BlackMarketOfferDef> = [
  // Slot 1: Card Forge (Balatro Edition Imbuers)
  {
    kind: 'forge_overclocked',
    slot: 'forge',
    name: 'Overclock Module',
    icon: '⚡',
    cost: 7,
    description: 'Imbue 1 card in hand with ⚡ Overclocked (-3 M€ cost).',
    requiresHandCard: true,
    forgeEdition: CardEdition.OVERCLOCKED,
  },
  {
    kind: 'forge_gilded',
    slot: 'forge',
    name: 'Gilded Plating',
    icon: '✨',
    cost: 8,
    description: 'Imbue 1 card in hand with ✨ Gilded (+6 M€ rebate on play).',
    requiresHandCard: true,
    forgeEdition: CardEdition.GILDED,
  },
  {
    kind: 'forge_vintage',
    slot: 'forge',
    name: 'Vintage Appraisal Seal',
    icon: '💎',
    cost: 6,
    description: 'Imbue 1 card in hand with 💎 Vintage (variable high sell value + grows +2 M€ each gen held!).',
    requiresHandCard: true,
    forgeEdition: CardEdition.VINTAGE,
  },
  {
    kind: 'forge_terra_charged',
    slot: 'forge',
    name: 'Terra-Core Injector',
    icon: '🌍',
    cost: 14,
    description: 'Imbue 1 card in hand with 🌍 Terra-Charged (+1 TR on play).',
    requiresHandCard: true,
    forgeEdition: CardEdition.TERRA_CHARGED,
  },
  {
    kind: 'forge_echo',
    slot: 'forge',
    name: 'Quantum Echo Matrix',
    icon: '🔁',
    cost: 18,
    description: 'Imbue 1 card in hand with 🔁 Echo (plays its effect TWICE!).',
    requiresHandCard: true,
    forgeEdition: CardEdition.ECHO,
  },

  // Slot 2: Deck Utility
  {
    kind: 'scrap_and_draw',
    slot: 'utility',
    name: 'Orbital Scrapper',
    icon: '♻️',
    cost: 5,
    description: 'Discard 1 card from hand → Draw 2 fresh cards & gain +3 M€.',
    requiresHandCard: true,
  },
  {
    kind: 'smuggled_blueprints',
    slot: 'utility',
    name: 'Smuggled Blueprints',
    icon: '📦',
    cost: 7,
    description: 'Draw 2 project cards with 3× Edition roll chance!',
  },
  {
    kind: 'loaded_dice',
    slot: 'utility',
    name: 'Loaded Holo-Dice',
    icon: '🍀',
    cost: 9,
    description: 'Gain +12 Luck for the remainder of this run.',
  },

  // Slot 3: Contraband Terraforming & Economy
  {
    kind: 'illegal_thermal_vent',
    slot: 'contraband',
    name: 'Illegal Thermal Vent',
    icon: '🔥',
    cost: 12,
    description: 'Immediately raise Temperature +1 step (cheaper than Asteroid!).',
  },
  {
    kind: 'black_market_aquifer',
    slot: 'contraband',
    name: 'Black-Market Aquifer',
    icon: '🌊',
    cost: 15,
    description: 'Immediately place 1 Ocean tile (cheaper than Aquifer!).',
  },
  {
    kind: 'syndicate_foundry',
    slot: 'contraband',
    name: 'Syndicate Foundry',
    icon: '⚙️',
    cost: 11,
    description: 'Gain +2 Steel production & +2 Steel.',
  },
  {
    kind: 'smuggler_titanium',
    slot: 'contraband',
    name: 'Smuggler\'s Titanium',
    icon: '🚀',
    cost: 11,
    description: 'Gain +1 Titanium production & +3 Titanium.',
  },

  // Slot 4: Mystery Relic Crate
  {
    kind: 'mystery_relic_crate',
    slot: 'crate',
    name: 'Mystery Relic Crate',
    icon: '🎁',
    cost: 18,
    description: 'Open a 1-of-3 Orbital Relic Draft right now (scales with Luck!).',
  },
];

export function getBlackMarketRerollCost(rerollCount: number = 0): number {
  return 6 + Math.max(0, Math.floor(rerollCount)) * 4;
}

const SLOTS_ORDER: ReadonlyArray<BlackMarketSlot> = ['forge', 'utility', 'contraband', 'crate'];

/** Roll 4 curated Black Market offers (1 per slot) for a generation or reroll. */
export function rollBlackMarketOffers(
  nextInt: (max: number) => number,
  generation: number,
  luck: number = 0,
  rerollIndex: number = 0,
  allowCardEditions: boolean = true,
): BlackMarketOfferState[] {
  const offers: BlackMarketOfferState[] = [];
  const usedKinds = new Set<BlackMarketOfferKind>();
  for (const slot of SLOTS_ORDER) {
    let candidates: ReadonlyArray<BlackMarketOfferDef>;
    if (slot === 'forge' && !allowCardEditions) {
      // Before Card Editions are unlocked via Ascension, swap Slot 1 to an extra non-edition utility/contraband offer
      candidates = BLACK_MARKET_OFFERS.filter(
        (o) => (o.slot === 'utility' || o.slot === 'contraband') &&
          o.kind !== 'smuggled_blueprints' &&
          (o.minLuck ?? 0) <= luck &&
          !usedKinds.has(o.kind),
      );
    } else {
      candidates = BLACK_MARKET_OFFERS.filter(
        (o) => o.slot === slot &&
          (allowCardEditions || o.kind !== 'smuggled_blueprints') &&
          (o.minLuck ?? 0) <= luck &&
          !usedKinds.has(o.kind),
      );
    }
    if (candidates.length === 0) {
      continue;
    }
    const chosen = candidates[nextInt(candidates.length)];
    usedKinds.add(chosen.kind);
    offers.push({
      id: `bm_g${generation}_r${rerollIndex}_${chosen.kind}_${nextInt(10000)}`,
      kind: chosen.kind,
      name: chosen.name,
      icon: chosen.icon,
      cost: chosen.cost,
      description: chosen.description,
      slot: chosen.slot,
      ...(chosen.requiresHandCard ? {requiresHandCard: true} : {}),
      ...(chosen.forgeEdition ? {forgeEdition: chosen.forgeEdition} : {}),
      sold: false,
    });
  }
  return offers;
}

export function createBlackMarketState(
  nextInt: (max: number) => number,
  generation: number,
  luck: number = 0,
  allowCardEditions: boolean = true,
): BlackMarketState {
  return {
    generation,
    rerollCount: 0,
    rerollCost: getBlackMarketRerollCost(0),
    purchasesThisGen: 0,
    maxPurchasesPerGen: MAX_BLACK_MARKET_PURCHASES_PER_GEN,
    offers: rollBlackMarketOffers(nextInt, generation, luck, 0, allowCardEditions),
  };
}
