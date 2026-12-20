<template>
  <div
    class="contract-mini-card"
    :class="[
      'contract-mini-card--' + contract.rarity,
      {'contract-mini-card--completed': contract.completed},
    ]"
  >
    <div class="contract-mini-header">
      <span class="contract-mini-rarity" :class="'contract-mini-rarity--' + contract.rarity">
        {{ rarityLabel }}
      </span>
      <span
        class="contract-mini-xp"
        :class="{'contract-mini-xp--completed': contract.completed}"
      >
        {{ contract.completed ? '✓' : '+' }}{{ contract.xpBonus }} XP
      </span>
    </div>

    <div class="contract-mini-body">
      <div class="contract-mini-icon" :class="'contract-mini-icon--' + contract.rarity">
        <svg class="contract-mini-svg" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g v-if="contract.icon === 'cards'">
            <rect x="6" y="8" width="13" height="17" rx="2" stroke="currentColor" stroke-width="2" fill="rgba(255,255,255,0.08)" />
            <rect x="13" y="5" width="13" height="17" rx="2" stroke="currentColor" stroke-width="2" fill="rgba(255,255,255,0.16)" />
          </g>
          <g v-else-if="contract.icon === 'tile'">
            <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" stroke="currentColor" stroke-width="2" fill="rgba(255,255,255,0.12)" />
            <circle cx="16" cy="16" r="3" fill="currentColor" />
          </g>
          <g v-else-if="contract.icon === 'tr'">
            <path d="M16 5L24 14H19V26H13V14H8L16 5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="rgba(255,255,255,0.14)" />
          </g>
          <g v-else-if="contract.icon === 'factory'">
            <path d="M5 26V14L12 18V14L19 18V10H27V26H5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="rgba(255,255,255,0.12)" />
            <path d="M23 6V10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </g>
          <g v-else-if="contract.icon === 'space'">
            <path d="M16 4L19 12L27 15L19 18L16 26L13 18L5 15L13 12L16 4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="rgba(255,255,255,0.16)" />
          </g>
          <g v-else-if="contract.icon === 'science'">
            <circle cx="16" cy="16" r="3" fill="currentColor" />
            <ellipse cx="16" cy="16" rx="11" ry="4.5" stroke="currentColor" stroke-width="1.8" />
            <ellipse cx="16" cy="16" rx="11" ry="4.5" transform="rotate(60 16 16)" stroke="currentColor" stroke-width="1.8" />
            <ellipse cx="16" cy="16" rx="11" ry="4.5" transform="rotate(-60 16 16)" stroke="currentColor" stroke-width="1.8" />
          </g>
          <g v-else-if="contract.icon === 'greenery'">
            <path d="M8 24C8 13 15 7 25 7C25 17 19 24 8 24Z" stroke="currentColor" stroke-width="2" fill="rgba(110,231,135,0.22)" />
            <path d="M8 24L21 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </g>
          <g v-else-if="contract.icon === 'building'">
            <rect x="7" y="7" width="18" height="19" rx="2" stroke="currentColor" stroke-width="2" fill="rgba(255,255,255,0.1)" />
            <path d="M12 12H14M18 12H20M12 17H14M18 17H20M15 26V21H17V26" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </g>
          <g v-else-if="contract.icon === 'temp'">
            <path d="M14 6A2 2 0 0 1 18 6V18.2A5 5 0 1 1 14 18.2V6Z" stroke="currentColor" stroke-width="2" fill="rgba(255,120,70,0.2)" />
            <circle cx="16" cy="22" r="2.2" fill="currentColor" />
          </g>
          <g v-else-if="contract.icon === 'oxygen'">
            <circle cx="13" cy="16" r="7" stroke="currentColor" stroke-width="2" fill="rgba(110,231,255,0.16)" />
            <path d="M22 19H26L22 24H26" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </g>
          <g v-else-if="contract.icon === 'ocean'">
            <path d="M5 14C8 11 11 11 14 14C17 17 20 17 23 14C25 12 26 12 27 13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
            <path d="M5 20C8 17 11 17 14 20C17 23 20 23 23 20C25 18 26 18 27 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          </g>
          <g v-else-if="contract.icon === 'trophy'">
            <path d="M10 6H22V13C22 16.5 19.3 19 16 19C12.7 19 10 16.5 10 13V6Z" stroke="currentColor" stroke-width="2" fill="rgba(255,213,128,0.2)" />
            <path d="M16 19V25M11 25H21M10 9H6C6 12 7.5 14 10 14M22 9H26C26 12 24.5 14 22 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </g>
          <g v-else>
            <circle cx="16" cy="16" r="8" stroke="currentColor" stroke-width="2" fill="rgba(255,204,102,0.2)" />
            <ellipse cx="16" cy="16" rx="13" ry="4" transform="rotate(-22 16 16)" stroke="currentColor" stroke-width="1.8" />
          </g>
        </svg>
      </div>

      <div class="contract-mini-info">
        <div class="contract-mini-name">{{ contract.name }}</div>
        <div class="contract-mini-req">{{ contract.description }}</div>
      </div>
    </div>

    <div class="contract-mini-progress-row">
      <div class="contract-mini-bar">
        <div
          class="contract-mini-bar-fill"
          :class="contract.completed ? 'contract-mini-bar-fill--completed' : 'contract-mini-bar-fill--' + contract.rarity"
          :style="{width: progressPercent + '%'}"
        ></div>
      </div>
      <span class="contract-mini-count" :class="{'contract-mini-count--completed': contract.completed}">
        {{ contract.completed ? 'DONE' : contract.current + '/' + contract.target }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {RunContractProgress} from '@/common/roguelike/RunContracts';
import {RELIC_RARITY_LABELS} from '@/common/roguelike/RunRelics';

export default defineComponent({
  name: 'ContractCard',
  props: {
    contract: {
      type: Object as PropType<RunContractProgress>,
      required: true,
    },
  },
  computed: {
    rarityLabel(): string {
      return RELIC_RARITY_LABELS[this.contract.rarity] ?? 'Common';
    },
    progressPercent(): number {
      if (this.contract.completed) {
        return 100;
      }
      if (this.contract.target <= 0) {
        return 0;
      }
      return Math.min(100, Math.round((this.contract.current / this.contract.target) * 100));
    },
  },
});
</script>

<style scoped>
.contract-mini-card {
  width: 210px;
  padding: 7px 9px 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(155deg, rgba(24, 30, 48, 0.94), rgba(14, 18, 30, 0.96));
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
  transition: transform 0.14s ease, border-color 0.14s ease;
}

.contract-mini-card:hover {
  transform: translateY(-1px);
}

.contract-mini-card--common {
  border-color: rgba(176, 190, 208, 0.42);
}

.contract-mini-card--uncommon {
  border-color: rgba(110, 231, 135, 0.52);
  box-shadow: 0 3px 12px rgba(74, 222, 128, 0.14);
}

.contract-mini-card--rare {
  border-color: rgba(96, 165, 250, 0.62);
  box-shadow: 0 3px 12px rgba(59, 130, 246, 0.18);
}

.contract-mini-card--epic {
  border-color: rgba(192, 132, 252, 0.7);
  box-shadow: 0 3px 14px rgba(168, 85, 247, 0.22);
}

.contract-mini-card--legendary {
  border-color: rgba(251, 191, 36, 0.85);
  box-shadow: 0 3px 16px rgba(245, 158, 11, 0.28);
}

.contract-mini-card--mythic {
  border-color: rgba(255, 46, 99, 0.92);
  box-shadow: 0 3px 20px rgba(255, 46, 99, 0.38);
}

.contract-mini-card--completed {
  border-color: rgba(74, 222, 128, 0.88);
  background: linear-gradient(155deg, rgba(16, 48, 34, 0.94), rgba(10, 28, 22, 0.96));
}

.contract-mini-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.contract-mini-rarity {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.7px;
  text-transform: uppercase;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.contract-mini-rarity--common {
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.18);
  border-color: rgba(148, 163, 184, 0.4);
}

.contract-mini-rarity--uncommon {
  color: #86efac;
  background: rgba(34, 197, 94, 0.18);
  border-color: rgba(74, 222, 128, 0.45);
}

.contract-mini-rarity--rare {
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.2);
  border-color: rgba(96, 165, 250, 0.5);
}

.contract-mini-rarity--epic {
  color: #e9d5ff;
  background: rgba(168, 85, 247, 0.22);
  border-color: rgba(192, 132, 252, 0.55);
}

.contract-mini-rarity--legendary {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.24);
  border-color: rgba(251, 191, 36, 0.65);
}

.contract-mini-rarity--mythic {
  color: #ffd1e0;
  background: rgba(255, 46, 99, 0.26);
  border-color: rgba(255, 107, 157, 0.75);
}

.contract-mini-xp {
  font-size: 10px;
  font-weight: 800;
  color: #ffd580;
  background: rgba(255, 213, 128, 0.14);
  border: 1px solid rgba(255, 213, 128, 0.35);
  border-radius: 999px;
  padding: 1px 6px;
}

.contract-mini-xp--completed {
  color: #bbf7d0;
  background: rgba(34, 197, 94, 0.25);
  border-color: rgba(74, 222, 128, 0.6);
}

.contract-mini-body {
  display: flex;
  align-items: center;
  gap: 8px;
}

.contract-mini-icon {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.contract-mini-icon--common {
  color: #cbd5e1;
}

.contract-mini-icon--uncommon {
  color: #6ee7b7;
}

.contract-mini-icon--rare {
  color: #7dd3fc;
}

.contract-mini-icon--epic {
  color: #d8b4fe;
}

.contract-mini-icon--legendary {
  color: #fcd34d;
}

.contract-mini-icon--mythic {
  color: #ff6b9d;
}

.contract-mini-svg {
  width: 22px;
  height: 22px;
}

.contract-mini-info {
  min-width: 0;
  flex: 1;
}

.contract-mini-name {
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.contract-mini-req {
  font-size: 11px;
  color: #cbd5e1;
  line-height: 1.25;
  margin-top: 2px;
}

.contract-mini-progress-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.contract-mini-bar {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.contract-mini-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.contract-mini-bar-fill--common {
  background: linear-gradient(90deg, #94a3b8, #cbd5e1);
}

.contract-mini-bar-fill--uncommon {
  background: linear-gradient(90deg, #22c55e, #6ee7b7);
}

.contract-mini-bar-fill--rare {
  background: linear-gradient(90deg, #3b82f6, #7dd3fc);
}

.contract-mini-bar-fill--epic {
  background: linear-gradient(90deg, #a855f7, #e879f9);
}

.contract-mini-bar-fill--legendary {
  background: linear-gradient(90deg, #f59e0b, #fde047);
}

.contract-mini-bar-fill--mythic {
  background: linear-gradient(90deg, #ff2e63, #ff6b9d);
}

.contract-mini-bar-fill--completed {
  background: linear-gradient(90deg, #22c55e, #86efac);
}

.contract-mini-count {
  font-size: 10px;
  font-weight: 700;
  color: #cbd5e1;
  min-width: 30px;
  text-align: right;
}

.contract-mini-count--completed {
  color: #86efac;
}
</style>
