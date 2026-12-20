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
};

export const ALL_CARD_EDITIONS: ReadonlyArray<CardEdition> = [
  CardEdition.OVERCLOCKED,
  CardEdition.GILDED,
  CardEdition.TERRA_CHARGED,
  CardEdition.ECHO,
];

/** Base chance (3%) for a newly drawn project card to roll a Card Edition. */
export const BASE_CARD_EDITION_CHANCE = 0.03;

/** Additional edition chance per point of Luck (+0.15% per Luck). */
export const LUCK_CARD_EDITION_CHANCE_PER_POINT = 0.0015;

/** Maximum natural card edition roll chance (22%). */
export const MAX_CARD_EDITION_CHANCE = 0.22;

export function computeCardEditionChance(luck: number = 0, multiplier: number = 1): number {
  const base = BASE_CARD_EDITION_CHANCE + Math.max(0, luck) * LUCK_CARD_EDITION_CHANCE_PER_POINT;
  return Math.min(MAX_CARD_EDITION_CHANCE * Math.max(1, multiplier), base * Math.max(1, multiplier));
}

/**
 * Roll a Card Edition weighted by Luck.
 * Low Luck favors Overclocked/Gilded; higher Luck boosts Terra-Charged and Echo.
 */
export function rollCardEdition(
  nextInt: (max: number) => number,
  luck: number = 0,
): CardEdition {
  const safeLuck = Math.max(0, luck);
  const t = Math.min(1, safeLuck / 100);
  const wOverclocked = Math.round(46 - 14 * t); // 46 -> 32
  const wGilded = Math.round(34 - 6 * t);       // 34 -> 28
  const wTerra = Math.round(14 + 10 * t);       // 14 -> 24
  const wEcho = Math.round(6 + 10 * t);         //  6 -> 16
  const total = wOverclocked + wGilded + wTerra + wEcho;
  let roll = nextInt(total);
  if ((roll -= wOverclocked) < 0) return CardEdition.OVERCLOCKED;
  if ((roll -= wGilded) < 0) return CardEdition.GILDED;
  if ((roll -= wTerra) < 0) return CardEdition.TERRA_CHARGED;
  return CardEdition.ECHO;
}
