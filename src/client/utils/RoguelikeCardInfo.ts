import {shallowRef} from 'vue';
import {RoguelikeCardInfoModel} from '@/common/models/GameModel';

/**
 * Reactive client-side store for per-card roguelike progression info.
 *
 * Uses shallowRef so Card components react immediately when the map is set or
 * cleared, without paying deep Vue proxy overhead for hundreds of card entries.
 */
const cardInfo = shallowRef<Record<string, RoguelikeCardInfoModel> | undefined>(undefined);

export function setRoguelikeCardInfo(info: Record<string, RoguelikeCardInfoModel> | undefined): void {
  cardInfo.value = info;
}

export function getRoguelikeCardInfo(cardName: string): RoguelikeCardInfoModel | undefined {
  return cardInfo.value?.[cardName];
}

export function hasRoguelikeCardInfo(): boolean {
  return cardInfo.value !== undefined;
}
