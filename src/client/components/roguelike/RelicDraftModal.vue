<template>
  <div class="relic-draft-backdrop" role="dialog" aria-modal="true" aria-label="Orbital Relic Draft">
    <div class="relic-draft-modal">
      <div class="relic-draft-header">
        <div>
          <div class="relic-draft-eyebrow">{{ sourceBanner }}</div>
          <h2 class="relic-draft-title">CHOOSE AN ORBITAL RELIC</h2>
          <p class="relic-draft-subtitle">
            Select 1 of 3 relics to permanently empower this run. Higher Luck increases Rare, Epic, Legendary, and Mythic odds.
          </p>
        </div>
        <LuckTooltip :luck="draft.luck" align="right">
          <div class="relic-draft-luck-badge">
            <span class="relic-draft-luck-icon">🍀</span>
            <div>
              <div class="relic-draft-luck-label">LUCK</div>
              <div class="relic-draft-luck-val">{{ draft.luck }}</div>
            </div>
          </div>
        </LuckTooltip>
      </div>

      <div class="relic-draft-odds-bar">
        <span class="relic-odds-label">Current Rarity Odds:</span>
        <span class="relic-odds-item relic-odds-item--common">Common {{ rarityOdds.common }}%</span>
        <span class="relic-odds-item relic-odds-item--uncommon">Uncommon {{ rarityOdds.uncommon }}%</span>
        <span class="relic-odds-item relic-odds-item--rare">Rare {{ rarityOdds.rare }}%</span>
        <span class="relic-odds-item relic-odds-item--epic">Epic {{ rarityOdds.epic }}%</span>
        <span class="relic-odds-item relic-odds-item--legendary">Legendary {{ rarityOdds.legendary }}%</span>
        <span class="relic-odds-item relic-odds-item--mythic">Mythic {{ rarityOdds.mythic }}%</span>
      </div>

      <div class="relic-draft-cards">
        <button
          v-for="relic in relicChoices"
          :key="relic.id"
          type="button"
          class="relic-card"
          :class="'relic-card--' + relic.rarity"
          :disabled="submitting"
          @click="claimRelic(relic.id)"
        >
          <div class="relic-card-sheen"></div>
          <div class="relic-card-top">
            <span class="relic-rarity-pill" :class="'relic-rarity-pill--' + relic.rarity">
              {{ rarityLabel(relic.rarity) }}
            </span>
            <span class="relic-category-tag">{{ categoryLabel(relic.category) }}</span>
          </div>

          <div class="relic-art-frame" :class="'relic-art-frame--' + relic.rarity">
            <svg class="relic-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <!-- Credits / Orbital Grant -->
              <g v-if="relic.icon === 'credits'">
                <circle cx="32" cy="32" r="22" stroke="currentColor" stroke-width="3" fill="rgba(255,213,128,0.12)" />
                <circle cx="32" cy="32" r="15" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 3" />
                <path d="M25 40V24L32 33L39 24V40" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
              </g>
              <!-- Drill -->
              <g v-else-if="relic.icon === 'drill'">
                <path d="M20 12H44L38 30H26L20 12Z" stroke="currentColor" stroke-width="2.5" fill="rgba(255,255,255,0.08)" />
                <path d="M26 30L32 54L38 30" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" />
                <path d="M24 20H40M28 38H36M30 45H34" stroke="currentColor" stroke-width="2" />
              </g>
              <!-- Heat -->
              <g v-else-if="relic.icon === 'heat'">
                <path d="M32 10C39 20 46 26 46 37C46 45.8 39.7 53 32 53C24.3 53 18 45.8 18 37C18 30 22 25 25 21C25 26 28 28 30 28C28 22 30 15 32 10Z" stroke="currentColor" stroke-width="2.5" fill="rgba(255,120,60,0.2)" />
                <path d="M32 32C35 36 37 39 37 42.5C37 45.5 34.8 48 32 48C29.2 48 27 45.5 27 42.5C27 39 29 36 32 32Z" fill="currentColor" />
              </g>
              <!-- Leaf / Nurseries -->
              <g v-else-if="relic.icon === 'leaf'">
                <path d="M16 48C16 26 30 14 50 14C50 34 38 48 16 48Z" stroke="currentColor" stroke-width="2.5" fill="rgba(110,231,135,0.18)" />
                <path d="M16 48L42 22M26 38H36M32 32V23" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </g>
              <!-- Cards -->
              <g v-else-if="relic.icon === 'cards'">
                <rect x="14" y="16" width="24" height="34" rx="3" stroke="currentColor" stroke-width="2.5" fill="rgba(255,255,255,0.06)" />
                <rect x="26" y="12" width="24" height="34" rx="3" stroke="currentColor" stroke-width="2.5" fill="rgba(120,200,255,0.14)" />
                <path d="M33 24H43M33 30H43M33 36H39" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </g>
              <!-- Dice / Luck -->
              <g v-else-if="relic.icon === 'dice'">
                <rect x="14" y="14" width="36" height="36" rx="7" stroke="currentColor" stroke-width="2.8" fill="rgba(125,249,255,0.14)" />
                <circle cx="24" cy="24" r="3" fill="currentColor" />
                <circle cx="40" cy="24" r="3" fill="currentColor" />
                <circle cx="32" cy="32" r="3" fill="currentColor" />
                <circle cx="24" cy="40" r="3" fill="currentColor" />
                <circle cx="40" cy="40" r="3" fill="currentColor" />
              </g>
              <!-- Asteroid -->
              <g v-else-if="relic.icon === 'asteroid'">
                <polygon points="32,10 48,18 54,34 44,50 22,52 12,38 16,20" stroke="currentColor" stroke-width="2.5" fill="rgba(180,210,255,0.14)" />
                <circle cx="28" cy="28" r="5" stroke="currentColor" stroke-width="2" />
                <circle cx="41" cy="37" r="3.5" stroke="currentColor" stroke-width="2" />
                <circle cx="24" cy="41" r="2.5" fill="currentColor" />
              </g>
              <!-- Vault -->
              <g v-else-if="relic.icon === 'vault'">
                <rect x="12" y="14" width="40" height="36" rx="5" stroke="currentColor" stroke-width="2.5" fill="rgba(255,213,128,0.12)" />
                <circle cx="32" cy="32" r="10" stroke="currentColor" stroke-width="2.5" />
                <path d="M32 22V42M22 32H42" stroke="currentColor" stroke-width="2" />
              </g>
              <!-- Bio-Dome -->
              <g v-else-if="relic.icon === 'dome'">
                <path d="M12 44C12 28 21 18 32 18C43 18 52 28 52 44H12Z" stroke="currentColor" stroke-width="2.5" fill="rgba(100,240,170,0.16)" />
                <path d="M10 44H54M32 18V44M20 26C24 30 26 36 26 44M44 26C40 30 38 36 38 44" stroke="currentColor" stroke-width="1.8" />
              </g>
              <!-- Bolt / Fusion -->
              <g v-else-if="relic.icon === 'bolt'">
                <polygon points="36,8 18,35 31,35 27,56 47,28 34,28" stroke="currentColor" stroke-width="2.5" fill="rgba(180,140,255,0.22)" stroke-linejoin="round" />
              </g>
              <!-- Flask / Zero-G Lab -->
              <g v-else-if="relic.icon === 'flask'">
                <path d="M26 12H38M28 12V26L16 48C15 50 16.5 52 19 52H45C47.5 52 49 50 48 48L36 26V12" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" fill="rgba(90,220,255,0.14)" />
                <path d="M21 41H43" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2" />
              </g>
              <!-- Planet / Terraform Charter -->
              <g v-else-if="relic.icon === 'planet'">
                <circle cx="32" cy="32" r="16" stroke="currentColor" stroke-width="2.5" fill="rgba(244,164,96,0.2)" />
                <ellipse cx="32" cy="32" rx="26" ry="8" transform="rotate(-22 32 32)" stroke="currentColor" stroke-width="2.2" />
              </g>
              <!-- Sun / Polar Melt -->
              <g v-else-if="relic.icon === 'sun'">
                <circle cx="32" cy="32" r="12" stroke="currentColor" stroke-width="2.5" fill="rgba(255,190,80,0.24)" />
                <path d="M32 8V15M32 49V56M8 32H15M49 32H56M15 15L20 20M44 44L49 49M49 15L44 20M20 44L15 49" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
              </g>
              <!-- Wind / Atmosphere -->
              <g v-else-if="relic.icon === 'wind'">
                <path d="M12 24H40C45 24 48 21 48 17C48 13.5 45 11 41.5 11C38.5 11 36 13 36 15.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
                <path d="M10 34H48C52 34 55 37 55 41C55 44.5 52 47 48.5 47C45.5 47 43 45 43 42.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
                <path d="M16 44H34" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
              </g>
              <!-- Ocean / Cryo Drone -->
              <g v-else-if="relic.icon === 'ocean'">
                <path d="M32 10C32 10 16 28 16 39C16 47.8 23.2 54 32 54C40.8 54 48 47.8 48 39C48 28 32 10 32 10Z" stroke="currentColor" stroke-width="2.5" fill="rgba(70,190,255,0.22)" />
                <path d="M23 40C26 44 31 45 36 42" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <!-- Prism / Probability Matrix -->
              <g v-else-if="relic.icon === 'prism'">
                <polygon points="32,10 54,48 10,48" stroke="currentColor" stroke-width="2.5" fill="rgba(110,235,255,0.16)" stroke-linejoin="round" />
                <polygon points="32,22 44,44 20,44" stroke="currentColor" stroke-width="1.8" />
                <circle cx="32" cy="36" r="3" fill="currentColor" />
              </g>
              <!-- Crown / MegaCorp -->
              <g v-else-if="relic.icon === 'crown'">
                <path d="M12 46L16 20L26 31L32 15L38 31L48 20L52 46H12Z" stroke="currentColor" stroke-width="2.5" fill="rgba(210,130,255,0.22)" stroke-linejoin="round" />
                <line x1="14" y1="51" x2="50" y2="51" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
              </g>
              <!-- Chip / Nanite Overclock -->
              <g v-else-if="relic.icon === 'chip'">
                <rect x="18" y="18" width="28" height="28" rx="4" stroke="currentColor" stroke-width="2.5" fill="rgba(210,130,255,0.18)" />
                <rect x="25" y="25" width="14" height="14" stroke="currentColor" stroke-width="2" />
                <path d="M24 10V18M32 10V18M40 10V18M24 46V54M32 46V54M40 46V54M10 24H18M10 32H18M10 40H18M46 24H54M46 32H54M46 40H54" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <!-- Clover / Astral Clover -->
              <g v-else-if="relic.icon === 'clover'">
                <circle cx="32" cy="20" r="8" stroke="currentColor" stroke-width="2.4" fill="rgba(120,255,180,0.2)" />
                <circle cx="32" cy="40" r="8" stroke="currentColor" stroke-width="2.4" fill="rgba(120,255,180,0.2)" />
                <circle cx="22" cy="30" r="8" stroke="currentColor" stroke-width="2.4" fill="rgba(120,255,180,0.2)" />
                <circle cx="42" cy="30" r="8" stroke="currentColor" stroke-width="2.4" fill="rgba(120,255,180,0.2)" />
                <path d="M32 44C32 50 36 54 40 56" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
              </g>
              <!-- Monolith / Legendary -->
              <g v-else-if="relic.icon === 'monolith'">
                <polygon points="32,8 44,18 42,54 22,54 20,18" stroke="currentColor" stroke-width="2.6" fill="rgba(255,215,90,0.24)" stroke-linejoin="round" />
                <path d="M32 16V46M26 26L32 20L38 26M26 36L32 30L38 36" stroke="currentColor" stroke-width="2" />
              </g>
              <!-- Reactor / Martian Jackpot -->
              <g v-else-if="relic.icon === 'reactor'">
                <circle cx="32" cy="32" r="22" stroke="currentColor" stroke-width="2.5" fill="rgba(255,215,90,0.18)" />
                <circle cx="32" cy="32" r="9" stroke="currentColor" stroke-width="2.5" fill="currentColor" />
                <path d="M32 10V19M32 45V54M10 32H19M45 32H54M17 17L23 23M41 41L47 47M47 17L41 23M23 41L17 47" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
              </g>
              <!-- Blueprint / Custom Card Unlock -->
              <g v-else-if="relic.icon === 'blueprint'">
                <rect x="14" y="10" width="36" height="44" rx="4" stroke="currentColor" stroke-width="2.6" fill="rgba(56,189,248,0.16)" />
                <rect x="20" y="16" width="24" height="16" rx="2" stroke="currentColor" stroke-width="1.8" />
                <polygon points="32,19 34,23 38,23 35,26 36,30 32,27.5 28,30 29,26 26,23 30,23" fill="currentColor" />
                <path d="M20 38H44M20 44H38" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <!-- Star / Cosmic Clover Engine -->
              <g v-else>
                <polygon points="32,8 38,24 55,24 41,34 46,52 32,41 18,52 23,34 9,24 26,24" stroke="currentColor" stroke-width="2.5" fill="rgba(255,220,100,0.26)" stroke-linejoin="round" />
              </g>
            </svg>
          </div>

          <h3 class="relic-card-name">{{ relic.name }}</h3>
          <div class="relic-card-desc">{{ relic.description }}</div>
          <p class="relic-card-flavor">{{ relic.flavor }}</p>

          <div class="relic-card-cta">
            {{ claimingId === relic.id ? 'CLAIMING...' : 'CLAIM RELIC' }}
          </div>
        </button>
      </div>

      <div class="relic-draft-footer">
        <button
          type="button"
          class="relic-reroll-btn"
          :disabled="submitting || rerolling || playerMc < rerollCost"
          :title="playerMc < rerollCost ? `Need ${rerollCost} M€ to reroll (you have ${playerMc} M€)` : `Spend ${rerollCost} M€ to roll fresh relics`"
          @click="rerollDraft"
        >
          🎲 {{ rerolling ? 'REROLLING...' : `REROLL RELICS (${rerollCost} M€)` }}
        </button>
        <span class="relic-reroll-bank">Your Treasury: <strong>{{ playerMc }} M€</strong></span>
      </div>

      <div v-if="errorMessage" class="relic-draft-error">{{ errorMessage }}</div>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import {
  PendingRelicDraft,
  RELIC_RARITY_LABELS,
  RelicCategory,
  RelicRarity,
  RunRelicDef,
  RunRelicId,
  getRelicRarityWeights,
  getRelicRerollCost,
  getRunRelic,
} from '@/common/roguelike/RunRelics';
import {paths} from '@/common/app/paths';
import LuckTooltip from '@/client/components/roguelike/LuckTooltip.vue';

export default defineComponent({
  name: 'RelicDraftModal',
  components: {
    LuckTooltip,
  },
  props: {
    draft: {
      type: Object as PropType<PendingRelicDraft>,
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
  },
  emits: ['claimed', 'rerolled'],
  data() {
    return {
      submitting: false,
      rerolling: false,
      claimingId: '' as string,
      errorMessage: '',
    };
  },
  computed: {
    relicChoices(): RunRelicDef[] {
      return this.draft.choices
        .map((id) => getRunRelic(id))
        .filter((r): r is RunRelicDef => r !== undefined);
    },
    rarityOdds(): Record<RelicRarity, number> {
      return getRelicRarityWeights(this.draft.luck);
    },
    rerollCost(): number {
      return this.draft.rerollCost ?? getRelicRerollCost(this.draft.rerollCount ?? 0);
    },
    sourceBanner(): string {
      if (this.draft.source === 'mars_defense') {
        return `👾 MARS DEFENSE BONUS CACHE · GEN ${this.draft.generation}`;
      }
      if (this.draft.source === 'debug') {
        return `🐛 DEBUG RELIC CACHE · GEN ${this.draft.generation}`;
      }
      return `🚀 ORBITAL SUPPLY DROP · GEN ${this.draft.generation}`;
    },
  },
  methods: {
    rarityLabel(rarity: RelicRarity): string {
      return RELIC_RARITY_LABELS[rarity].toUpperCase();
    },
    categoryLabel(cat: RelicCategory): string {
      switch (cat) {
      case 'terraforming':
        return 'Terraforming';
      case 'economy':
        return 'Economy';
      case 'bio_energy':
        return 'Bio / Energy';
      case 'science':
        return 'Science';
      case 'luck':
        return 'Luck';
      case 'blueprint':
        return 'Ascension Card';
      case 'synergy':
        return '⚡ Passive Synergy';
      case 'pact':
        return '🔥 Pact Deal';
      }
    },
    async rerollDraft() {
      if (this.submitting || this.rerolling || this.playerMc < this.rerollCost) {
        return;
      }
      this.rerolling = true;
      this.errorMessage = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_RELIC_REROLL}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerId,
            draftId: this.draft.id,
          }),
        });
        const data = await res.json() as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          this.errorMessage = data.error ?? 'Failed to reroll relics.';
          return;
        }
        this.$emit('rerolled');
      } catch {
        this.errorMessage = 'Network error rerolling relics. Please retry.';
      } finally {
        this.rerolling = false;
      }
    },
    async claimRelic(relicId: RunRelicId) {
      if (this.submitting || this.rerolling) {
        return;
      }
      this.submitting = true;
      this.claimingId = relicId;
      this.errorMessage = '';
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_RELIC_CHOICE}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerId,
            draftId: this.draft.id,
            relicId,
          }),
        });
        const data = await res.json() as {ok?: boolean; error?: string};
        if (!res.ok || !data.ok) {
          this.errorMessage = data.error ?? 'Failed to claim relic. Please try again.';
          this.submitting = false;
          this.claimingId = '';
          return;
        }
        this.$emit('claimed');
      } catch {
        this.errorMessage = 'Network error claiming relic. Please retry.';
        this.submitting = false;
        this.claimingId = '';
      }
    },
  },
});
</script>

<style scoped>
.relic-draft-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9400;
  background: radial-gradient(circle at center, rgba(16, 22, 42, 0.9) 0%, rgba(5, 7, 16, 0.94) 100%);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.relic-draft-modal {
  width: 100%;
  max-width: 980px;
  background: linear-gradient(180deg, #161b2e 0%, #0d111f 100%);
  border: 2px solid rgba(244, 164, 96, 0.7);
  border-radius: 16px;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.82);
  padding: 24px 28px 28px;
  color: #f3f6ff;
}

.relic-draft-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}

.relic-draft-eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #f4a460;
  margin-bottom: 4px;
}

.relic-draft-title {
  margin: 0 0 6px;
  font-size: 26px;
  letter-spacing: 0.04em;
  color: #fff4df;
}

.relic-draft-subtitle {
  margin: 0;
  font-size: 13px;
  color: #b4c0df;
}

.relic-draft-luck-badge {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: 12px;
  background: rgba(80, 220, 140, 0.14);
  border: 1px solid rgba(110, 240, 165, 0.5);
}

.relic-draft-luck-icon {
  font-size: 22px;
}

.relic-draft-luck-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #9bf3be;
  font-weight: 700;
}

.relic-draft-luck-val {
  font-size: 20px;
  font-weight: 800;
  color: #e4ffef;
  line-height: 1.1;
}

.relic-draft-odds-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 18px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12px;
}

.relic-odds-label {
  color: #9aa7c4;
  font-weight: 700;
  margin-right: 4px;
}

.relic-odds-item {
  font-weight: 700;
}

.relic-odds-item--common {
  color: #cbd5e1;
}

.relic-odds-item--uncommon {
  color: #86efac;
}

.relic-odds-item--rare {
  color: #7dd3fc;
}

.relic-odds-item--epic {
  color: #e9d5ff;
}

.relic-odds-item--legendary {
  color: #fde68a;
}

.relic-odds-item--mythic {
  color: #ff6b9d;
}

.relic-draft-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 780px) {
  .relic-draft-cards {
    grid-template-columns: 1fr;
  }
}

.relic-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 18px 18px 20px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(28, 34, 58, 0.95) 0%, rgba(15, 19, 34, 0.98) 100%);
  border: 2px solid #5c6c8a;
  color: #f3f6ff;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.relic-card:hover:not(:disabled) {
  transform: translateY(-6px) scale(1.02);
}

.relic-card:disabled {
  opacity: 0.65;
  cursor: wait;
}

.relic-card-sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(125deg, transparent 20%, rgba(255, 255, 255, 0.06) 50%, transparent 80%);
}

.relic-card--common {
  border-color: #7c8ea8;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.relic-card--uncommon {
  border-color: #4ade80;
  box-shadow: 0 10px 28px rgba(74, 222, 128, 0.18);
}

.relic-card--rare {
  border-color: #38bdf8;
  box-shadow: 0 10px 32px rgba(56, 189, 248, 0.25);
}

.relic-card--epic {
  border-color: #c084fc;
  box-shadow: 0 12px 36px rgba(192, 132, 252, 0.32);
}

.relic-card--legendary {
  border-color: #fbbf24;
  background: linear-gradient(180deg, rgba(58, 42, 18, 0.96) 0%, rgba(22, 17, 10, 0.98) 100%);
  box-shadow: 0 14px 44px rgba(251, 191, 36, 0.38);
}

.relic-card--mythic {
  border-color: #ff2e63;
  background: linear-gradient(180deg, rgba(72, 16, 40, 0.97) 0%, rgba(26, 10, 22, 0.99) 100%);
  box-shadow: 0 16px 52px rgba(255, 46, 99, 0.48);
}

.relic-card-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.relic-rarity-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
}

.relic-rarity-pill--common {
  background: rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
  border: 1px solid #94a3b8;
}

.relic-rarity-pill--uncommon {
  background: rgba(74, 222, 128, 0.2);
  color: #86efac;
  border: 1px solid #4ade80;
}

.relic-rarity-pill--rare {
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
  border: 1px solid #38bdf8;
}

.relic-rarity-pill--epic {
  background: rgba(192, 132, 252, 0.22);
  color: #e9d5ff;
  border: 1px solid #c084fc;
}

.relic-rarity-pill--legendary {
  background: rgba(251, 191, 36, 0.24);
  color: #fde68a;
  border: 1px solid #fbbf24;
}

.relic-rarity-pill--mythic {
  background: rgba(255, 46, 99, 0.28);
  color: #ffd1e0;
  border: 1px solid #ff2e63;
}

.relic-category-tag {
  font-size: 11px;
  color: #9aa7c4;
}

.relic-art-frame {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  border: 2px solid currentColor;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.1) 0%, rgba(0, 0, 0, 0.35) 100%);
}

.relic-art-frame--common {
  color: #cbd5e1;
}

.relic-art-frame--uncommon {
  color: #4ade80;
}

.relic-art-frame--rare {
  color: #38bdf8;
}

.relic-art-frame--epic {
  color: #d8b4fe;
}

.relic-art-frame--legendary {
  color: #fbbf24;
}

.relic-art-frame--mythic {
  color: #ff6b9d;
}

.relic-svg {
  width: 60px;
  height: 60px;
}

.relic-card-name {
  margin: 0 0 8px;
  font-size: 19px;
  font-weight: 800;
  color: #fff;
}

.relic-card-desc {
  font-size: 14px;
  font-weight: 700;
  color: #b8ffbe;
  line-height: 1.4;
  margin-bottom: 10px;
  padding: 8px 10px;
  width: 100%;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.32);
}

.relic-card-flavor {
  margin: 0 0 18px;
  font-size: 12px;
  font-style: italic;
  color: #a3b1d1;
  line-height: 1.4;
  flex-grow: 1;
}

.relic-card-cta {
  width: 100%;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.08em;
  background: linear-gradient(180deg, #f4a460 0%, #d46a2c 100%);
  color: #160c05;
}

.relic-draft-footer {
  margin-top: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
}

.relic-reroll-btn {
  padding: 10px 20px;
  border-radius: 10px;
  border: 1.5px solid #38bdf8;
  background: linear-gradient(180deg, rgba(14, 116, 144, 0.45) 0%, rgba(15, 23, 42, 0.9) 100%);
  color: #e0f2fe;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: transform 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease;
}

.relic-reroll-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(56, 189, 248, 0.35);
}

.relic-reroll-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.relic-reroll-bank {
  font-size: 13px;
  color: #cbd5e1;
}

.relic-reroll-bank strong {
  color: #fde68a;
}

.relic-draft-error {
  margin-top: 14px;
  text-align: center;
  color: #ff8a8a;
  font-size: 13px;
}
</style>
