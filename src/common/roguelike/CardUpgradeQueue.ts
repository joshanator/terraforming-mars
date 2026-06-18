import {CardType} from '../cards/CardType';
import {CardProgress} from './CardProgress';
import {getAvailablePoints} from './CardUpgrade';

export type CardProgressEntry = {
  cardName: string;
  progress: CardProgress;
};

/** Cards with unspent upgrade points, optionally excluding skipped cards. */
export function getUpgradeableCards(
  cardProgress: ReadonlyArray<CardProgressEntry> | undefined,
  cardTypeFor: (cardName: string) => CardType,
  skippedCards: ReadonlySet<string> = new Set(),
): CardProgressEntry[] {
  if (!cardProgress) {
    return [];
  }
  return cardProgress
    .filter((cp) => !skippedCards.has(cp.cardName))
    .filter((cp) => getAvailablePoints(cp.progress, cardTypeFor(cp.cardName)) > 0)
    .sort((a, b) => {
      const ap = getAvailablePoints(a.progress, cardTypeFor(a.cardName));
      const bp = getAvailablePoints(b.progress, cardTypeFor(b.cardName));
      if (bp !== ap) {
        return bp - ap;
      }
      return (b.progress.timesPlayed || 0) - (a.progress.timesPlayed || 0);
    });
}
