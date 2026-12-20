import {shallowRef} from 'vue';
import {RoguelikeCardInfoModel} from '@/common/models/GameModel';
import {CardEdition} from '@/common/roguelike/CardEditions';

/**
 * Reactive client-side store for per-card roguelike progression info and
 * per-run Balatro-style Card Editions.
 *
 * Uses shallowRef so Card components react immediately when the map is set or
 * cleared, without paying deep Vue proxy overhead for hundreds of card entries.
 */
const cardInfo = shallowRef<Record<string, RoguelikeCardInfoModel> | undefined>(undefined);
const cardEditions = shallowRef<Record<string, CardEdition> | undefined>(undefined);
const cardSellValueBonus = shallowRef<Record<string, number> | undefined>(undefined);

export function setRoguelikeCardInfo(info: Record<string, RoguelikeCardInfoModel> | undefined): void {
  cardInfo.value = info;
}

export function getRoguelikeCardInfo(cardName: string): RoguelikeCardInfoModel | undefined {
  return cardInfo.value?.[cardName];
}

export function hasRoguelikeCardInfo(): boolean {
  return cardInfo.value !== undefined;
}

export function setRoguelikeCardEditions(editions: Record<string, CardEdition> | undefined): void {
  cardEditions.value = editions;
}

export function getRoguelikeCardEdition(cardName: string): CardEdition | undefined {
  return cardEditions.value?.[cardName];
}

export function setRoguelikeCardSellValueBonus(bonuses: Record<string, number> | undefined): void {
  cardSellValueBonus.value = bonuses;
}

export function getRoguelikeCardSellValueBonus(cardName: string): number {
  return cardSellValueBonus.value?.[cardName] ?? 0;
}
