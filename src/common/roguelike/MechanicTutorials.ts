/**
 * First-time mechanic tutorial popups shown once per Roguelike profile
 * the very first time a player encounters each mechanic.
 */

export const MechanicTutorialId = {
  FIRST_RUN: 'first_run',
  CONTRACTS: 'contracts',
  RELICS: 'relics',
  RANDOM_EVENT: 'random_event',
  BLACK_MARKET: 'black_market',
  CARD_EDITIONS: 'card_editions',
  AUTO_ACTIONS: 'auto_actions',
  MISSION_PROTOCOLS: 'mission_protocols',
  CARD_UPGRADES: 'card_upgrades',
  ASCENSION: 'ascension',
} as const;
export type MechanicTutorialId = typeof MechanicTutorialId[keyof typeof MechanicTutorialId];

export const ALL_MECHANIC_TUTORIAL_IDS: ReadonlyArray<MechanicTutorialId> = [
  MechanicTutorialId.FIRST_RUN,
  MechanicTutorialId.CONTRACTS,
  MechanicTutorialId.RELICS,
  MechanicTutorialId.RANDOM_EVENT,
  MechanicTutorialId.BLACK_MARKET,
  MechanicTutorialId.CARD_EDITIONS,
  MechanicTutorialId.AUTO_ACTIONS,
  MechanicTutorialId.MISSION_PROTOCOLS,
  MechanicTutorialId.CARD_UPGRADES,
  MechanicTutorialId.ASCENSION,
];

export interface MechanicTutorialDef {
  id: MechanicTutorialId;
  icon: string;
  badge: string;
  title: string;
  subtitle: string;
  bullets: ReadonlyArray<string>;
  tip: string;
}

export const MECHANIC_TUTORIALS: Record<MechanicTutorialId, MechanicTutorialDef> = {
  first_run: {
    id: 'first_run',
    icon: '🚀',
    badge: 'NEW MECHANIC · ROGUELIKE RUN',
    title: 'Welcome to Roguelike Mars',
    subtitle: 'Your first expedition is underway — every run makes your profile permanently stronger.',
    bullets: [
      'Win by reaching the TR target shown in the top bar before the final generation — or fully terraform Mars for a Bonus XP Victory!',
      'Every card played, tile placed, and global step earns XP for your profile and levels up the cards you play.',
      'Between runs, spend Upgrade Points on your Upgrade Tree and Card Upgrades to push further each attempt.',
    ],
    tip: 'Early runs are meant to be tough! Focus on playing lots of cards and raising TR to bank XP quickly.',
  },
  contracts: {
    id: 'contracts',
    icon: '📜',
    badge: 'NEW MECHANIC · CONTRACTS',
    title: 'Mission Contracts',
    subtitle: 'Optional run objectives that pay out huge bonus XP when completed.',
    bullets: [
      'Pick a contract that fits your opening hand or corporation strategy.',
      'Higher Luck rolls rarer contracts (Rare, Epic, Legendary, Mythic) with much bigger XP payouts.',
      'Track live progress on the contract cards pinned right below the top roguelike bar.',
    ],
    tip: 'You can unlock extra Contract slots and more choices per pick in the Upgrade Tree.',
  },
  relics: {
    id: 'relics',
    icon: '🎁',
    badge: 'NEW MECHANIC · RELICS',
    title: 'Orbital Supply Drops & Relics',
    subtitle: 'Run-defining artifacts that supercharge your economy, synergies, or deck.',
    bullets: [
      'Choose 1 of 3 relics — ranging from Common boosts to Triggered Synergies, High-Stakes Pacts, and Blueprint Relics that unlock custom cards for the entire Ascension.',
      'Rarity odds scale with your Luck (hover 🍀 Luck in the top bar to inspect exact Epic / Legendary / Mythic odds).',
      'Not loving your choices? Spend in-run M€ to reroll the draft with escalating cost.',
    ],
    tip: 'Blueprint Relics add powerful custom cards straight to your hand AND keep them in your deck until you Ascend!',
  },
  random_event: {
    id: 'random_event',
    icon: '👾',
    badge: 'NEW MECHANIC · RANDOM EVENT',
    title: 'Orbital Random Events',
    subtitle: 'Interactive arcade minigames that can trigger between generations.',
    bullets: [
      'Defend Mars, sweep asteroid fields, or dodge solar flares to earn tiered in-run M€, resources, cards, or TR.',
      'High scores and hidden pods/cells have a Luck-scaled chance to drop a bonus Relic Draft!',
      'Event frequency and reward multipliers can be boosted in your Upgrade & Ascension trees.',
    ],
    tip: 'Higher Luck increases both how often events appear and your chance of uncovering hidden Relics inside them.',
  },
  black_market: {
    id: 'black_market',
    icon: '🏪',
    badge: 'NEW MECHANIC · BLACK MARKET',
    title: 'Orbital Black Market',
    subtitle: 'A mid-run shop that docks automatically every generation starting at Generation 2.',
    bullets: [
      'Click 🏪 Market in the top roguelike bar to spend spare M€ on 4 rotating contraband slots.',
      'Imbue cards in your hand at the Card Forge, scrap weak cards for fresh draws, buy cheaper terraforming, or crack open a Mystery Relic Crate.',
      'Stock refreshes every generation — or pay escalating M€ (4, 7, 10…) to reroll the shop immediately.',
    ],
    tip: 'Pairing the Orbital Scrapper with Card Forge editions lets you sculpt a razor-sharp late-game hand.',
  },
  card_editions: {
    id: 'card_editions',
    icon: '✨',
    badge: 'NEW MECHANIC · CARD EDITIONS',
    title: 'Glowing Card Editions',
    subtitle: 'Cards drawn during a run (or forged in the Black Market) can gain a special Edition!',
    bullets: [
      '⚡ Overclocked: Costs 3 M€ less to play.',
      '✨ Gilded: Pays back +6 M€ immediately when played.',
      '💎 Vintage: Sells for variable high M€ via Sell Patents or Orbital Scrapper — and appreciates +2 M€ each generation held in hand!',
      '🌍 Terra-Charged: Grants +1 TR immediately when played.',
      '🔁 Echo: Triggers the card\'s play effect TWICE!',
    ],
    tip: 'Higher Luck increases both your chance to draw Edition cards and the odds of rolling Terra-Charged or Echo.',
  },
  auto_actions: {
    id: 'auto_actions',
    icon: '⚡',
    badge: 'NEW MECHANIC · AUTO-ACTIONS',
    title: 'Auto-Action Toggle',
    subtitle: 'Automate your free, no-choice blue action cards so turns fly by.',
    bullets: [
      'Eligible active cards in your tableau display an ⚡ Auto pill at their top-left corner.',
      'Toggle it to ⚡ AUTO ON and that card\'s free action will fire automatically at the start of every generation.',
      'You can toggle any card back off at any time with a single click.',
    ],
    tip: 'Great for free draw, resource-gain, or cube-accumulating blue cards you always want to use every round.',
  },
  mission_protocols: {
    id: 'mission_protocols',
    icon: '🔥',
    badge: 'NEW MECHANIC · MISSION PROTOCOLS',
    title: 'Mission Protocols',
    subtitle: 'Opt-in difficulty modifiers that raise your Heat, Luck, and XP multiplier.',
    bullets: [
      'Discover new Protocols by winning runs, maxing global parameters, and ascending.',
      'Toggle any discovered Protocols before launching a run — your selection stays saved between games.',
      'Stacking Heat dramatically boosts your Luck (unlocking higher rarity tiers earlier) and multiplies your run XP.',
    ],
    tip: 'Even a single low-Heat Protocol can jumpstart your Luck and XP curve once you have a few upgrades.',
  },
  card_upgrades: {
    id: 'card_upgrades',
    icon: '🃏',
    badge: 'NEW MECHANIC · CARD UPGRADES',
    title: 'Card Mastery & Upgrades',
    subtitle: 'Playing a card across runs levels it up and grants permanent Card Upgrade Points.',
    bullets: [
      'Spend points on Cost Reduction, Free Deck Purchase, Deck Priority (draw earlier), or Starting M€ (for Corps & Preludes).',
      'Unlock Mastery to guarantee a favorite card appears in your opening hand every run.',
      'Use Auto-Upgrade or choose a single category to spend leftover points fast.',
    ],
    tip: 'Upgraded cards glow in-game so you can spot your leveled-up favorites at a glance.',
  },
  ascension: {
    id: 'ascension',
    icon: '🌌',
    badge: 'NEW MECHANIC · ASCENSION',
    title: 'Ascension Protocol',
    subtitle: 'Prestige your current cycle into permanent Ascension Points and game-changing unlocks.',
    bullets: [
      'Ascending resets your standard Upgrade Tree, while keeping all Card Levels, Card Upgrades, Mastery, and Discovered Unlocks.',
      'Spend permanent Ascension Points on the connected Ascension Tree to unlock expansions, extra generations, custom Mythic cards, and massive multipliers.',
      'Your highest single-Ascension haul is banked forever as a permanent XP multiplier.',
    ],
    tip: 'Pushing a little further before ascending earns extra Ascension Points and permanently raises your record multiplier.',
  },
};

export function isMechanicTutorialId(value: unknown): value is MechanicTutorialId {
  return typeof value === 'string' &&
    (ALL_MECHANIC_TUTORIAL_IDS as ReadonlyArray<string>).includes(value);
}

export function getMechanicTutorial(id: MechanicTutorialId): MechanicTutorialDef {
  return MECHANIC_TUTORIALS[id];
}
