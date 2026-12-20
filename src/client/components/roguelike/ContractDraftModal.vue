<template>
  <div class="contract-draft-backdrop" role="dialog" aria-modal="true" aria-label="Mission Contract Draft">
    <div class="contract-draft-modal">
      <div class="contract-draft-header">
        <div>
          <div class="contract-draft-eyebrow">{{ pickBanner }}</div>
          <h2 class="contract-draft-title">CHOOSE A MISSION CONTRACT</h2>
          <p class="contract-draft-subtitle">
            Select 1 of {{ contractChoices.length }} contracts for this run. Higher rarity contracts grant larger XP bounties — Luck improves your odds!
          </p>
        </div>
        <LuckTooltip :luck="draft.luck" align="right">
          <div class="contract-draft-luck-badge">
            <span class="contract-draft-luck-icon">🍀</span>
            <div>
              <div class="contract-draft-luck-label">LUCK</div>
              <div class="contract-draft-luck-val">{{ draft.luck }}</div>
            </div>
          </div>
        </LuckTooltip>
      </div>

      <div class="contract-draft-odds-bar">
        <span class="contract-odds-label">Contract Rarity Odds:</span>
        <span class="contract-odds-item contract-odds-item--common">Common {{ rarityOdds.common }}%</span>
        <span class="contract-odds-item contract-odds-item--uncommon">Uncommon {{ rarityOdds.uncommon }}%</span>
        <span class="contract-odds-item contract-odds-item--rare">Rare {{ rarityOdds.rare }}%</span>
        <span class="contract-odds-item contract-odds-item--epic">Epic {{ rarityOdds.epic }}%</span>
        <span class="contract-odds-item contract-odds-item--legendary">Legendary {{ rarityOdds.legendary }}%</span>
        <span class="contract-odds-item contract-odds-item--mythic">Mythic {{ rarityOdds.mythic }}%</span>
      </div>

      <div class="contract-draft-cards">
        <button
          v-for="contract in contractChoices"
          :key="contract.id"
          type="button"
          class="contract-draft-card"
          :class="'contract-draft-card--' + contract.rarity"
          :disabled="submitting"
          @click="acceptContract(contract.id)"
        >
          <div class="contract-card-sheen"></div>
          <div class="contract-card-top">
            <span class="contract-rarity-pill" :class="'contract-rarity-pill--' + contract.rarity">
              {{ rarityLabel(contract.rarity) }}
            </span>
            <span class="contract-xp-pill">+{{ contract.xpBonus }} XP</span>
          </div>

          <div class="contract-art-frame" :class="'contract-art-frame--' + contract.rarity">
            <svg class="contract-art-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <g v-if="contract.icon === 'cards'">
                <rect x="12" y="16" width="24" height="34" rx="4" stroke="currentColor" stroke-width="2.6" fill="rgba(255,255,255,0.08)" />
                <rect x="26" y="10" width="24" height="34" rx="4" stroke="currentColor" stroke-width="2.6" fill="rgba(120,200,255,0.16)" />
                <path d="M33 22H43M33 28H43M33 34H39" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'tile'">
                <polygon points="32,8 52,20 52,44 32,56 12,44 12,20" stroke="currentColor" stroke-width="2.6" fill="rgba(255,255,255,0.1)" />
                <polygon points="32,18 44,25 44,39 32,46 20,39 20,25" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3" />
                <circle cx="32" cy="32" r="5" fill="currentColor" />
              </g>
              <g v-else-if="contract.icon === 'tr'">
                <path d="M32 10L48 28H38V52H26V28H16L32 10Z" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" fill="rgba(255,213,128,0.16)" />
              </g>
              <g v-else-if="contract.icon === 'factory'">
                <path d="M10 52V28L24 36V28L38 36V20H54V52H10Z" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" fill="rgba(255,255,255,0.1)" />
                <path d="M46 10V20M18 43H24M30 43H36M42 43H48" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'space'">
                <path d="M32 8L38 24L54 30L38 36L32 52L26 36L10 30L26 24L32 8Z" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" fill="rgba(147,197,253,0.18)" />
                <circle cx="48" cy="14" r="2.5" fill="currentColor" />
                <circle cx="15" cy="48" r="2" fill="currentColor" />
              </g>
              <g v-else-if="contract.icon === 'science'">
                <circle cx="32" cy="32" r="5.5" fill="currentColor" />
                <ellipse cx="32" cy="32" rx="22" ry="9" stroke="currentColor" stroke-width="2.4" />
                <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(60 32 32)" stroke="currentColor" stroke-width="2.4" />
                <ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(-60 32 32)" stroke="currentColor" stroke-width="2.4" />
              </g>
              <g v-else-if="contract.icon === 'greenery'">
                <path d="M15 48C15 26 29 14 50 14C50 34 38 48 15 48Z" stroke="currentColor" stroke-width="2.6" fill="rgba(110,231,135,0.2)" />
                <path d="M15 48L42 22M26 38H36M32 32V23" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'building'">
                <rect x="14" y="12" width="36" height="40" rx="4" stroke="currentColor" stroke-width="2.6" fill="rgba(255,255,255,0.1)" />
                <path d="M22 22H28M36 22H42M22 32H28M36 32H42M29 52V42H35V52" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'temp'">
                <path d="M28 12A4 4 0 0 1 36 12V36.4A10 10 0 1 1 28 36.4V12Z" stroke="currentColor" stroke-width="2.6" fill="rgba(255,120,70,0.2)" />
                <circle cx="32" cy="44" r="4.5" fill="currentColor" />
                <path d="M32 20V40" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'oxygen'">
                <circle cx="26" cy="32" r="14" stroke="currentColor" stroke-width="2.6" fill="rgba(110,231,255,0.16)" />
                <path d="M44 37H52L44 47H52" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
              </g>
              <g v-else-if="contract.icon === 'ocean'">
                <path d="M10 26C16 20 22 20 28 26C34 32 40 32 46 26C50 22 52 22 54 24" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
                <path d="M10 39C16 33 22 33 28 39C34 45 40 45 46 39C50 35 52 35 54 37" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
              </g>
              <g v-else-if="contract.icon === 'trophy'">
                <path d="M20 12H44V26C44 33 38.6 38 32 38C25.4 38 20 33 20 26V12Z" stroke="currentColor" stroke-width="2.6" fill="rgba(255,213,128,0.2)" />
                <path d="M32 38V50M22 50H42M20 18H12C12 24 15 28 20 28M44 18H52C52 24 49 28 44 28" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
              </g>
              <g v-else>
                <circle cx="32" cy="32" r="16" stroke="currentColor" stroke-width="2.6" fill="rgba(255,204,102,0.22)" />
                <ellipse cx="32" cy="32" rx="26" ry="8" transform="rotate(-22 32 32)" stroke="currentColor" stroke-width="2.2" />
              </g>
            </svg>
          </div>

          <div class="contract-card-name">{{ contract.name }}</div>
          <div class="contract-card-req-box">
            <div class="contract-card-req-label">OBJECTIVE</div>
            <div class="contract-card-req-text">{{ contract.description }}</div>
          </div>

          <div class="contract-card-cta">
            {{ submitting ? 'ACCEPTING...' : 'ACCEPT CONTRACT' }}
          </div>
        </button>
      </div>

      <div v-if="errorMsg" class="contract-draft-error">{{ errorMsg }}</div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {paths} from '@/common/app/paths';
import {
  ContractRarity,
  PendingContractDraft,
  RunContractDef,
  RunContractId,
  getRunContract,
} from '@/common/roguelike/RunContracts';
import {RELIC_RARITY_LABELS, getRelicRarityWeights} from '@/common/roguelike/RunRelics';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import LuckTooltip from '@/client/components/roguelike/LuckTooltip.vue';

export default defineComponent({
  name: 'ContractDraftModal',
  components: {
    LuckTooltip,
  },
  props: {
    draft: {
      type: Object as PropType<PendingContractDraft>,
      required: true,
    },
    playerId: {
      type: String,
      required: true,
    },
  },
  emits: ['accepted'],
  data() {
    return {
      submitting: false,
      errorMsg: '',
    };
  },
  computed: {
    contractChoices(): RunContractDef[] {
      return this.draft.choices
        .map((id) => getRunContract(id))
        .filter((c): c is RunContractDef => c !== undefined);
    },
    pickBanner(): string {
      const currentPick = Math.max(1, this.draft.totalPicks - this.draft.picksRemaining + 1);
      if (this.draft.totalPicks > 1) {
        return `📜 MISSION BRIEFING · CONTRACT ${currentPick} OF ${this.draft.totalPicks}`;
      }
      return '📜 MISSION BRIEFING · RUN START CONTRACT';
    },
    rarityOdds(): Record<ContractRarity, string> {
      const w = getRelicRarityWeights(this.draft.luck);
      const total = w.common + w.uncommon + w.rare + w.epic + w.legendary + w.mythic;
      const pct = (v: number) => ((v / total) * 100).toFixed(1);
      return {
        common: pct(w.common),
        uncommon: pct(w.uncommon),
        rare: pct(w.rare),
        epic: pct(w.epic),
        legendary: pct(w.legendary),
        mythic: pct(w.mythic),
      };
    },
  },
  methods: {
    rarityLabel(rarity: ContractRarity): string {
      return RELIC_RARITY_LABELS[rarity] ?? rarity;
    },
    async acceptContract(contractId: RunContractId): Promise<void> {
      if (this.submitting) {
        return;
      }
      this.submitting = true;
      this.errorMsg = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_CONTRACT_CHOICE}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerId,
            draftId: this.draft.id,
            contractId,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          this.errorMsg = data.error || 'Failed to accept contract';
          this.submitting = false;
          return;
        }
        this.submitting = false;
        this.$emit('accepted', data.playerModel as PlayerViewModel);
      } catch (err) {
        this.errorMsg = 'Network error while accepting contract';
        this.submitting = false;
      }
    },
  },
});
</script>

<style scoped>
.contract-draft-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: radial-gradient(circle at 50% 25%, rgba(20, 32, 60, 0.92), rgba(6, 10, 20, 0.96));
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.contract-draft-modal {
  width: 100%;
  max-width: 920px;
  max-height: 92vh;
  overflow-y: auto;
  background: linear-gradient(165deg, rgba(18, 25, 44, 0.98), rgba(10, 14, 26, 0.98));
  border: 1px solid rgba(125, 211, 252, 0.35);
  border-radius: 18px;
  padding: 24px 26px 26px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.72), 0 0 40px rgba(56, 189, 248, 0.12);
  color: #f8fafc;
}

.contract-draft-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.contract-draft-eyebrow {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.4px;
  color: #7dd3fc;
  margin-bottom: 4px;
}

.contract-draft-title {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.6px;
  color: #fff;
}

.contract-draft-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.4;
}

.contract-draft-luck-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.45);
  flex-shrink: 0;
}

.contract-draft-luck-icon {
  font-size: 22px;
}

.contract-draft-luck-label {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #6ee7b7;
}

.contract-draft-luck-val {
  font-size: 18px;
  font-weight: 800;
  color: #ecfdf5;
  line-height: 1.1;
}

.contract-draft-odds-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 18px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12px;
}

.contract-odds-label {
  font-weight: 700;
  color: #94a3b8;
  margin-right: 4px;
}

.contract-odds-item {
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
}

.contract-odds-item--common {
  color: #cbd5e1;
}

.contract-odds-item--uncommon {
  color: #86efac;
}

.contract-odds-item--rare {
  color: #93c5fd;
}

.contract-odds-item--epic {
  color: #e9d5ff;
}

.contract-odds-item--legendary {
  color: #fde68a;
}

.contract-odds-item--mythic {
  color: #ff6b9d;
}

.contract-draft-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.contract-draft-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  border: 2px solid rgba(255, 255, 255, 0.16);
  background: linear-gradient(160deg, rgba(28, 36, 58, 0.94), rgba(14, 19, 34, 0.98));
  color: #f8fafc;
  text-align: center;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.contract-draft-card:hover:not(:disabled) {
  transform: translateY(-4px);
}

.contract-draft-card:disabled {
  opacity: 0.65;
  cursor: wait;
}

.contract-draft-card--common {
  border-color: rgba(148, 163, 184, 0.5);
}

.contract-draft-card--uncommon {
  border-color: rgba(74, 222, 128, 0.6);
  box-shadow: 0 8px 24px rgba(34, 197, 94, 0.14);
}

.contract-draft-card--rare {
  border-color: rgba(96, 165, 250, 0.72);
  box-shadow: 0 8px 26px rgba(59, 130, 246, 0.2);
}

.contract-draft-card--epic {
  border-color: rgba(192, 132, 252, 0.8);
  box-shadow: 0 10px 30px rgba(168, 85, 247, 0.24);
}

.contract-draft-card--legendary {
  border-color: rgba(251, 191, 36, 0.9);
  box-shadow: 0 12px 34px rgba(245, 158, 11, 0.3);
}

.contract-draft-card--mythic {
  border-color: rgba(255, 46, 99, 0.95);
  background: linear-gradient(160deg, rgba(72, 16, 40, 0.96), rgba(24, 10, 22, 0.99));
  box-shadow: 0 14px 42px rgba(255, 46, 99, 0.44);
}

.contract-card-sheen {
  position: absolute;
  inset: 0;
  background: linear-gradient(125deg, rgba(255, 255, 255, 0.08) 0%, transparent 45%, rgba(255, 255, 255, 0.03) 100%);
  pointer-events: none;
}

.contract-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.contract-rarity-pill {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.contract-rarity-pill--common {
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.2);
  border-color: rgba(148, 163, 184, 0.45);
}

.contract-rarity-pill--uncommon {
  color: #86efac;
  background: rgba(34, 197, 94, 0.2);
  border-color: rgba(74, 222, 128, 0.5);
}

.contract-rarity-pill--rare {
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.22);
  border-color: rgba(96, 165, 250, 0.55);
}

.contract-rarity-pill--epic {
  color: #e9d5ff;
  background: rgba(168, 85, 247, 0.24);
  border-color: rgba(192, 132, 252, 0.6);
}

.contract-rarity-pill--legendary {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.26);
  border-color: rgba(251, 191, 36, 0.7);
}

.contract-rarity-pill--mythic {
  color: #ffd1e0;
  background: rgba(255, 46, 99, 0.28);
  border-color: rgba(255, 107, 157, 0.8);
}

.contract-xp-pill {
  font-size: 12px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(251, 191, 36, 0.5);
  border-radius: 999px;
  padding: 3px 10px;
}

.contract-art-frame {
  width: 78px;
  height: 78px;
  margin: 4px auto 0;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.contract-art-frame--common {
  color: #cbd5e1;
}

.contract-art-frame--uncommon {
  color: #6ee7b7;
  background: rgba(34, 197, 94, 0.1);
}

.contract-art-frame--rare {
  color: #7dd3fc;
  background: rgba(59, 130, 246, 0.12);
}

.contract-art-frame--epic {
  color: #d8b4fe;
  background: rgba(168, 85, 247, 0.14);
}

.contract-art-frame--legendary {
  color: #fcd34d;
  background: rgba(245, 158, 11, 0.16);
}

.contract-art-frame--mythic {
  color: #ff6b9d;
  background: rgba(255, 46, 99, 0.18);
}

.contract-art-svg {
  width: 50px;
  height: 50px;
}

.contract-card-name {
  font-size: 17px;
  font-weight: 800;
  color: #fff;
  line-height: 1.2;
}

.contract-card-req-box {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.contract-card-req-label {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #94a3b8;
  margin-bottom: 3px;
}

.contract-card-req-text {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
  line-height: 1.35;
}

.contract-card-cta {
  margin-top: auto;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.7px;
  background: linear-gradient(90deg, rgba(56, 189, 248, 0.25), rgba(129, 140, 248, 0.25));
  border: 1px solid rgba(125, 211, 252, 0.45);
  color: #e0f2fe;
}

.contract-draft-card:hover:not(:disabled) .contract-card-cta {
  background: linear-gradient(90deg, rgba(56, 189, 248, 0.45), rgba(129, 140, 248, 0.45));
  color: #fff;
}

.contract-draft-error {
  margin-top: 14px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.18);
  border: 1px solid rgba(248, 113, 113, 0.5);
  color: #fecaca;
  font-size: 12px;
  text-align: center;
}
</style>
