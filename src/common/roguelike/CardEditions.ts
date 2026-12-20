/**
 * Balatro-style Card Editions for Terraforming Mars Roguelike.
 *
 * Cards drawn during a run (or forged in the Orbital Black Market) can receive
 * a glowing Edition that supercharges them for the current run:
 *  - Overclocked:   Costs -3 M€
 *  - Gilded:        Grants +6 M€ rebate when played
 *  - Terra-Charged: Grants +1 TR when played
 *  - Echo:          Triggers the card's play effect TWICE!
 */

export const CardEdition = {
  OVERCLOCKED: 'overclocked',
  GILDED: 'gilded',
  TERRA_CHARGED: 'terra_charged',
  ECHO: 'echo',
  VINTAGE: 'vintage',
} as const;
export type CardEdition = typeof CardEdition[keyof typeof CardEdition];

export interface CardEditionMeta {
  id: CardEdition;
  label: string;
  shortBadge: string;
  icon: string;
  description: string;
  accentColor: string;
}

export const CARD_EDITION_META: Record<CardEdition, CardEditionMeta> = {
  overclocked: {
    id: 'overclocked',
    label: 'Overclocked',
    shortBadge: '⚡ -3 M€',
    icon: '⚡',
    description: 'Costs 3 M€ less to play this run.',
    accentColor: '#38bdf8',
  },
  gilded: {
    id: 'gilded',
    label: 'Gilded',
    shortBadge: '✨ +6 M€',
    icon: '✨',
    description: 'Grants +6 M€ rebate immediately when played.',
    accentColor: '#fbbf24',
  },
  terra_charged: {
    id: 'terra_charged',
    label: 'Terra-Charged',
    shortBadge: '🌍 +1 TR',
    icon: '🌍',
    description: 'Raises your Terraform Rating +1 when played.',
    accentColor: '#4ade80',
  },
  echo: {
    id: 'echo',
    label: 'Echo',
    shortBadge: '🔁 ECHO ×2',
    icon: '🔁',
    description: 'Triggers this card\'s play effect TWICE!',
    accentColor: '#e879f9',
  },
  vintage: {
    id: 'vintage',
    label: 'Vintage',
    shortBadge: '💎 SELL+',
    icon: '💎',
    description: 'Sells for extra M€ via Sell Patents or Orbital Scrapper, and appreciates +2 M€ each generation held in hand!',
    accentColor: '#2dd4bf',
  },
};

export const ALL_CARD_EDITIONS: ReadonlyArray<CardEdition> = [
  CardEdition.OVERCLOCKED,
  CardEdition.GILDED,
  CardEdition.TERRA_CHARGED,
  CardEdition.ECHO,
  CardEdition.VINTAGE,
];

/** Base chance (3%) for a newly drawn project card to roll a Card Edition. */
export const BASE_CARD_EDITION_CHANCE = 0.03;

/** Additional edition chance per point of Luck (+0.15% per Luck). */
export const LUCK_CARD_EDITION_CHANCE_PER_POINT = 0.0015;

/** Maximum natural card edition roll chance (22%). */
export const MAX_CARD_EDITION_CHANCE = 0.22;

/** Per-generation appreciation for Vintage cards held in hand (Balatro Egg-style). */
export const VINTAGE_SELL_GROWTH_PER_GEN = 2;

export function computeCardEditionChance(luck: number = 0, multiplier: number = 1): number {
  const base = BASE_CARD_EDITION_CHANCE + Math.max(0, luck) * LUCK_CARD_EDITION_CHANCE_PER_POINT;
  return Math.min(MAX_CARD_EDITION_CHANCE * Math.max(1, multiplier), base * Math.max(1, multiplier));
}

/**
 * Roll the variable initial bonus sell value (+M€ above base 1 M€) for a Vintage card.
 * Scales with Luck:
 *  - 0 Luck:   +3 to +7 M€ (total sell 4–8 M€)
 *  - 100+ Luck: +6 to +12 M€ (total sell 7–13 M€)
 */
export function rollVintageSellValueBonus(
  nextInt: (max: number) => number,
  luck: number = 0,
): number {
  const t = Math.min(1, Math.max(0, luck) / 100);
  const minBonus = Math.round(3 + 3 * t); // 3 -> 6
  const maxBonus = Math.round(7 + 5 * t); // 7 -> 12
  return minBonus + nextInt(Math.max(1, maxBonus - minBonus + 1));
}

/**
 * Compute Card Edition roll weights (summing to 100%) given total Luck.
 * Low Luck favors Overclocked/Gilded/Vintage; higher Luck boosts Terra-Charged and Echo.
 */
export function getCardEditionWeights(luck: number = 0): Record<CardEdition, number> {
  const safeLuck = Math.max(0, luck);
  const t = Math.min(1, safeLuck / 100);
  const overclocked = Math.round(36 - 10 * t); // 36 -> 26
  const gilded = Math.round(26 - 4 * t);       // 26 -> 22
  const vintage = Math.round(18 - 4 * t);      // 18 -> 14
  const terra_charged = Math.round(14 + 9 * t); // 14 -> 23
  const echo = Math.max(1, 100 - overclocked - gilded - vintage - terra_charged); // 6 -> 15
  return {overclocked, gilded, vintage, terra_charged, echo};
}

/**
 * Roll a Card Edition weighted by Luck.
 * Low Luck favors Overclocked/Gilded/Vintage; higher Luck boosts Terra-Charged and Echo.
 */
export function rollCardEdition(
  nextInt: (max: number) => number,
  luck: number = 0,
): CardEdition {
  const weights = getCardEditionWeights(luck);
  const total = weights.overclocked + weights.gilded + weights.vintage + weights.terra_charged + weights.echo;
  let roll = nextInt(total);
  if ((roll -= weights.overclocked) < 0) return CardEdition.OVERCLOCKED;
  if ((roll -= weights.gilded) < 0) return CardEdition.GILDED;
  if ((roll -= weights.vintage) < 0) return CardEdition.VINTAGE;
  if ((roll -= weights.terra_charged) < 0) return CardEdition.TERRA_CHARGED;
  return CardEdition.ECHO;
}
