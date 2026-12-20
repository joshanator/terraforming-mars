<template>
  <div class="bm-backdrop" role="dialog" aria-modal="true" aria-label="Orbital Black Market" @click.self="$emit('close')">
    <div class="bm-modal">
      <div class="bm-header">
        <div>
          <div class="bm-eyebrow">🛰️ GEN {{ market.generation }} · SMUGGLER'S ORBITAL BAZAAR</div>
          <h2 class="bm-title">🏪 ORBITAL BLACK MARKET</h2>
          <p class="bm-subtitle">
            Spend in-run M€ to imbue cards with Balatro Editions, scrap weak draws, buy contraband terraforming, or crack a Mystery Relic Crate.
          </p>
        </div>
        <div class="bm-header-right">
          <div class="bm-bank">
            <span class="bm-bank-label">BUYS LEFT</span>
            <span class="bm-bank-val">{{ purchasesRemaining }} / {{ market.maxPurchasesPerGen ?? 2 }}</span>
          </div>
          <div class="bm-bank">
            <span class="bm-bank-label">TREASURY</span>
            <span class="bm-bank-val">{{ playerMc }} M€</span>
          </div>
          <button type="button" class="bm-close-btn" @click="$emit('close')">✕ Close</button>
        </div>
      </div>

      <!-- Inline hand-card picker when buying a Card Forge or Scrapper offer -->
      <div v-if="pendingOffer" class="bm-picker">
        <div class="bm-picker-header">
          <div>
            <strong>{{ pendingOffer.icon }} {{ pendingOffer.name }} ({{ pendingOffer.cost }} M€)</strong>
            <span class="bm-picker-sub"> — Choose a card in your hand:</span>
          </div>
          <button type="button" class="bm-picker-cancel" @click="pendingOffer = null">Cancel</button>
        </div>
        <div v-if="handCards.length === 0" class="bm-picker-empty">
          You have no project cards in your hand right now.
        </div>
        <div v-else class="bm-picker-grid">
          <button
            v-for="card in handCards"
            :key="card.name"
            type="button"
            class="bm-hand-chip"
            :disabled="submitting"
            @click="confirmHandPurchase(card.name)"
          >
            <span class="bm-hand-name">{{ card.name }}</span>
            <span v-if="cardEditionFor(card.name)" class="bm-hand-ed">
              {{ editionBadge(cardEditionFor(card.name)!) }}
            </span>
          </button>
        </div>
      </div>

      <div class="bm-offers-grid">
        <div
          v-for="offer in market.offers"
          :key="offer.id"
          class="bm-card"
          :class="[
            'bm-card--' + offer.slot,
            {'bm-card--sold': offer.sold},
          ]"
        >
          <div class="bm-card-top">
            <span class="bm-slot-pill">{{ slotLabel(offer.slot) }}</span>
            <span class="bm-cost-pill">{{ offer.cost }} M€</span>
          </div>
          <div class="bm-card-icon">{{ offer.icon }}</div>
          <h3 class="bm-card-name">{{ offer.name }}</h3>
          <p class="bm-card-desc">{{ offer.description }}</p>
          <button
            type="button"
            class="bm-buy-btn"
            :disabled="offer.sold || submitting || purchasesRemaining <= 0 || playerMc < offer.cost || (offer.requiresHandCard && handCards.length === 0)"
            @click="startPurchase(offer)"
          >
            {{
              offer.sold ? 'SOLD OUT' :
              purchasesRemaining <= 0 ? 'GEN LIMIT REACHED' :
              (offer.requiresHandCard && handCards.length === 0) ? 'NO CARDS IN HAND' :
              playerMc < offer.cost ? `NEED ${offer.cost} M€` :
              offer.requiresHandCard ? `PICK CARD (${offer.cost} M€)` : `BUY (${offer.cost} M€)`
            }}
          </button>
        </div>
      </div>

      <div class="bm-footer">
        <button
          type="button"
          class="bm-reroll-btn"
          :disabled="submitting || purchasesRemaining <= 0 || playerMc < market.rerollCost"
          @click="rerollMarket"
        >
          🎲 {{ rerolling ? 'REROLLING...' : `REROLL MARKET (${market.rerollCost} M€)` }}
        </button>
        <span class="bm-footer-hint">Up to {{ market.maxPurchasesPerGen ?? 2 }} buys per Generation — fresh stock arrives next Generation!</span>
      </div>

      <div v-if="errorMsg" class="bm-error">{{ errorMsg }}</div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {BlackMarketOfferState, BlackMarketSlot, BlackMarketState} from '@/common/roguelike/BlackMarket';
import {CARD_EDITION_META, CardEdition} from '@/common/roguelike/CardEditions';
import {CardModel} from '@/common/models/CardModel';
import {paths} from '@/common/app/paths';

export default defineComponent({
  name: 'BlackMarketModal',
  props: {
    market: {
      type: Object as PropType<BlackMarketState>,
      required: true,
    },
    playerId: {
      type: String,
      required: true,
    },
    playerMc: {
      type: Number,
      default: 0,
    },
    handCards: {
      type: Array as PropType<ReadonlyArray<CardModel>>,
      default: () => [],
    },
    cardEditions: {
      type: Object as PropType<Record<string, CardEdition> | undefined>,
      default: undefined,
    },
  },
  emits: ['close', 'updated'],
  data() {
    return {
      submitting: false,
      rerolling: false,
      pendingOffer: null as BlackMarketOfferState | null,
      errorMsg: '',
    };
  },
  computed: {
    purchasesRemaining(): number {
      const max = this.market.maxPurchasesPerGen ?? 2;
      const used = this.market.purchasesThisGen ?? 0;
      return Math.max(0, max - used);
    },
  },
  methods: {
    slotLabel(slot: BlackMarketSlot): string {
      switch (slot) {
      case 'forge':
        return '✨ CARD FORGE';
      case 'utility':
        return '⚙️ DECK UTILITY';
      case 'contraband':
        return '🔥 CONTRABAND';
      case 'crate':
        return '🎁 RELIC CRATE';
      }
    },
    cardEditionFor(cardName: string): CardEdition | undefined {
      return this.cardEditions?.[cardName];
    },
    editionBadge(ed: CardEdition): string {
      return CARD_EDITION_META[ed]?.shortBadge ?? ed;
    },
    startPurchase(offer: BlackMarketOfferState): void {
      if (offer.sold || this.submitting || this.purchasesRemaining <= 0 || this.playerMc < offer.cost) {
        return;
      }
      this.errorMsg = '';
      if (offer.requiresHandCard) {
        this.pendingOffer = offer;
        return;
      }
      void this.executeBuy(offer.id);
    },
    confirmHandPurchase(cardName: string): void {
      if (!this.pendingOffer || this.submitting) {
        return;
      }
      const offerId = this.pendingOffer.id;
      this.pendingOffer = null;
      void this.executeBuy(offerId, cardName);
    },
    async executeBuy(offerId: string, targetCardName?: string): Promise<void> {
      this.submitting = true;
      this.errorMsg = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_MARKET_BUY}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerId,
            offerId,
            ...(targetCardName ? {targetCardName} : {}),
          }),
        });
        const data = await res.json() as {ok?: boolean; error?: string; offer?: BlackMarketOfferState};
        if (!res.ok || !data.ok) {
          this.errorMsg = data.error ?? 'Purchase failed. Please try again.';
          return;
        }
        this.$emit('updated');
        // Auto-close if the purchase opens a Relic Draft or Ocean tile placement
        if (data.offer?.kind === 'mystery_relic_crate' || data.offer?.kind === 'black_market_aquifer') {
          this.$emit('close');
        }
      } catch {
        this.errorMsg = 'Network error completing purchase.';
      } finally {
        this.submitting = false;
      }
    },
    async rerollMarket(): Promise<void> {
      if (this.submitting || this.playerMc < this.market.rerollCost) {
        return;
      }
      this.submitting = true;
      this.rerolling = true;
      this.pendingOffer = null;
      this.errorMsg = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_MARKET_REROLL}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerId}),
        });
        const data = await res.json() as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          this.errorMsg = data.error ?? 'Failed to reroll market.';
          return;
        }
        this.$emit('updated');
      } catch {
        this.errorMsg = 'Network error rerolling market.';
      } finally {
        this.submitting = false;
        this.rerolling = false;
      }
    },
  },
});
</script>

<style scoped>
.bm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9350;
  background: radial-gradient(circle at center, rgba(20, 14, 42, 0.9) 0%, rgba(6, 7, 16, 0.95) 100%);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  overflow-y: auto;
}

.bm-modal {
  width: 100%;
  max-width: 960px;
  background: linear-gradient(165deg, #161830 0%, #0b0e1e 100%);
  border: 2px solid rgba(232, 121, 249, 0.55);
  border-radius: 18px;
  padding: 24px 26px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.78), 0 0 40px rgba(232, 121, 249, 0.16);
  color: #f8fafc;
}

.bm-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.bm-eyebrow {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: #f0abfc;
  margin-bottom: 4px;
}

.bm-title {
  margin: 0 0 6px;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: #fff;
}

.bm-subtitle {
  margin: 0;
  font-size: 13px;
  color: #cbd5e1;
  max-width: 600px;
}

.bm-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bm-bank {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 6px 14px;
  border-radius: 10px;
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.5);
}

.bm-bank-label {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: #fde68a;
}

.bm-bank-val {
  font-size: 18px;
  font-weight: 900;
  color: #fef08a;
}

.bm-close-btn {
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.bm-close-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.bm-picker {
  margin-bottom: 18px;
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(232, 121, 249, 0.12);
  border: 1.5px solid rgba(232, 121, 249, 0.6);
}

.bm-picker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  gap: 10px;
}

.bm-picker-sub {
  font-size: 12px;
  color: #e9d5ff;
}

.bm-picker-cancel {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(0, 0, 0, 0.35);
  color: #e2e8f0;
  font-size: 12px;
  cursor: pointer;
}

.bm-picker-empty {
  font-size: 13px;
  color: #fca5a5;
}

.bm-picker-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.bm-hand-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid rgba(240, 171, 252, 0.55);
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.12s ease, background 0.12s ease;
}

.bm-hand-chip:hover:not(:disabled) {
  transform: translateY(-2px);
  background: rgba(168, 85, 247, 0.35);
}

.bm-hand-ed {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.22);
  color: #fde68a;
}

.bm-offers-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 820px) {
  .bm-offers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .bm-offers-grid {
    grid-template-columns: 1fr;
  }
}

.bm-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 14px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(30, 36, 62, 0.92), rgba(14, 18, 34, 0.98));
  border: 1.5px solid rgba(148, 163, 184, 0.35);
  gap: 8px;
}

.bm-card--forge {
  border-color: rgba(232, 121, 249, 0.7);
  box-shadow: 0 8px 24px rgba(232, 121, 249, 0.16);
}

.bm-card--utility {
  border-color: rgba(56, 189, 248, 0.65);
}

.bm-card--contraband {
  border-color: rgba(251, 146, 60, 0.65);
}

.bm-card--crate {
  border-color: rgba(251, 191, 36, 0.75);
  box-shadow: 0 8px 24px rgba(251, 191, 36, 0.18);
}

.bm-card--sold {
  opacity: 0.45;
  filter: grayscale(0.6);
}

.bm-card-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}

.bm-slot-pill {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.08);
  padding: 2px 7px;
  border-radius: 999px;
}

.bm-cost-pill {
  font-size: 11px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(251, 191, 36, 0.2);
  border: 1px solid rgba(251, 191, 36, 0.5);
  padding: 2px 8px;
  border-radius: 999px;
}

.bm-card-icon {
  font-size: 36px;
  line-height: 1;
  margin: 6px 0 2px;
}

.bm-card-name {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #fff;
}

.bm-card-desc {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.4;
  flex-grow: 1;
}

.bm-buy-btn {
  width: 100%;
  margin-top: 6px;
  padding: 9px 10px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(180deg, #f59e0b 0%, #d97706 100%);
  color: #160c05;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  cursor: pointer;
}

.bm-buy-btn:disabled {
  background: rgba(100, 116, 139, 0.35);
  color: #94a3b8;
  cursor: not-allowed;
}

.bm-footer {
  margin-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.bm-reroll-btn {
  padding: 9px 18px;
  border-radius: 10px;
  border: 1.5px solid #38bdf8;
  background: linear-gradient(180deg, rgba(14, 116, 144, 0.45) 0%, rgba(15, 23, 42, 0.9) 100%);
  color: #e0f2fe;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;
}

.bm-reroll-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.bm-footer-hint {
  font-size: 12px;
  color: #94a3b8;
}

.bm-error {
  margin-top: 12px;
  text-align: center;
  color: #fca5a5;
  font-size: 13px;
}
</style>
