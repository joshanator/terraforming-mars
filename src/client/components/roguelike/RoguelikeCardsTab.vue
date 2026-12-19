<template>
  <div class="rl-cards-tab">
    <h3 class="rl-cards-tab__title">Card Progress &amp; Upgrades</h3>
    <p class="rl-cards-tab__subtitle">
      Each card levels up by being played. Every level grants
      <strong>1 upgrade point on that card only</strong>
      (separate from profile upgrade points on the Upgrades tab).
    </p>

    <!-- Ban management -->
    <div v-if="banSlots > 0 || selfBannedCards.length > 0" class="rl-cards-tab__bans">
      <div v-if="selfBannedCards.length > 0" class="rl-cards-tab__ban-section">
        <div class="rl-cards-tab__ban-heading">Permanently Banned ({{ selfBannedCards.length }})</div>
        <p class="rl-cards-tab__ban-help">
          Banned via each card's own "Ban Card" upgrade. These do not use a wildcard slot and stay banned until ascension.
        </p>
        <div class="rl-cards-tab__ban-chips">
          <span v-for="name in selfBannedCards" :key="name" class="rl-cards-tab__ban-chip">
            ⛔ {{ name }}
          </span>
        </div>
      </div>

      <div v-if="banSlots > 0">
        <div class="rl-cards-tab__wildcard-header">
          <div class="rl-cards-tab__ban-heading">
            Wildcard Ban Slots ({{ wildcardBannedCards.length }}/{{ banSlots }})
          </div>
          <div class="rl-cards-tab__wildcard-controls">
            <label class="rl-cards-tab__label">Ban any card:</label>
            <input
              v-model="banDropdownSelection"
              list="rogue-ban-card-list"
              class="rl-cards-tab__input"
              :disabled="wildcardBannedCards.length >= banSlots"
              :placeholder="wildcardBannedCards.length >= banSlots ? 'All slots used' : 'Type to search cards…'"
              @keyup.enter="banCardFromInput"
            >
            <datalist id="rogue-ban-card-list">
              <option v-for="name in bannableCardOptions" :key="name" :value="name"></option>
            </datalist>
            <button
              type="button"
              class="rl-cards-tab__ban-btn"
              :disabled="wildcardBannedCards.length >= banSlots || !banDropdownSelection.trim()"
              @click="banCardFromInput"
            >
              Ban
            </button>
          </div>
        </div>
        <div v-if="wildcardBannedCards.length > 0" class="rl-cards-tab__ban-chips rl-cards-tab__ban-chips--spaced">
          <span v-for="name in wildcardBannedCards" :key="name" class="rl-cards-tab__ban-chip">
            {{ name }}
            <button
              type="button"
              class="rl-cards-tab__unban-btn"
              :title="'Unban ' + name"
              @click="$emit('unban', name)"
            >
              ×
            </button>
          </span>
        </div>
        <p v-else class="rl-cards-tab__empty-note">
          No wildcard bans. Use a slot to ban any card from your runs, or buy a card's "Ban Card" upgrade below to ban it permanently without a slot.
        </p>
      </div>
    </div>

    <template v-if="profile.cardProgress.length > 0">
      <div class="rl-cards-tab__filters">
        <input
          v-model="cardSearch"
          class="rl-cards-tab__search"
          placeholder="Search cards…"
        >
        <label class="rl-cards-tab__filter-label">
          Type
          <select v-model="cardTypeFilter" class="rl-cards-tab__select">
            <option value="all">All</option>
            <option value="project">Project</option>
            <option value="corporation">Corporation</option>
            <option value="prelude">Prelude</option>
          </select>
        </label>
        <label class="rl-cards-tab__filter-label">
          Min upgrade pts
          <input
            v-model.number="minUpgradePoints"
            type="number"
            min="0"
            step="1"
            class="rl-cards-tab__number-input"
            title="Show only cards with at least this many available upgrade points (0 = all)"
          >
        </label>
        <label class="rl-cards-tab__filter-label">
          Sort
          <select v-model="cardLevelSort" class="rl-cards-tab__select">
            <option value="default">Upgrade points (high → low)</option>
            <option value="points_asc">Upgrade points (low → high)</option>
            <option value="level_desc">Most levels</option>
            <option value="level_asc">Least levels</option>
          </select>
        </label>
        <span class="rl-cards-tab__count">
          Showing {{ visibleActiveCards.length }} of {{ activeCardProgress.length }} cards
        </span>
      </div>

      <div v-if="upgradableFilteredCards.length > 0" class="rl-cards-tab__auto-bar">
        <label class="rl-cards-tab__filter-label">
          ⚡ Auto-Upgrade Target
          <select v-model="autoStrategy" class="rl-cards-tab__select">
            <option value="auto">✨ Auto (Smart Priority)</option>
            <option value="cost_reduction">💰 Cost Reduction only (keep leftovers)</option>
            <option value="starting_cash">💵 Starting Cash only (keep leftovers)</option>
            <option value="deck_priority">🃏 Deck Priority only (keep leftovers)</option>
            <option value="free_deck_purchase">🆓 Free Deck Purchase only (keep leftovers)</option>
            <option value="mastery">★ Mastery only (keep leftovers)</option>
          </select>
        </label>
        <button
          type="button"
          class="rl-cards-tab__auto-btn"
          @click="triggerAutoUpgradeAll"
        >
          ⚡ Auto-Upgrade All ({{ upgradableFilteredCards.length }})
        </button>
        <span class="rl-cards-tab__auto-hint">
          {{ autoStrategy === 'auto' ? 'Smart priority (never bans cards).' : 'Only buys selected upgrade — leftovers stay unspent.' }}
        </span>
      </div>

      <div v-if="activeCardProgress.length > 0">
        <div class="rl-cards-tab__grid">
          <RoguelikeCardUpgradeCard
            v-for="entry in visibleActiveCards"
            :key="entry.cardName"
            :card-name="entry.cardName"
            :progress="entry.progress"
            :show-skip="false"
            :show-title="false"
            @buy="(upgradeId) => $emit('buy-upgrade', entry.cardName, upgradeId)"
            @buy-max="(upgradeId) => $emit('auto-upgrade', {strategy: upgradeId, cardNames: [entry.cardName]})"
          />
        </div>
        <div v-if="hasMoreActiveCards" class="rl-cards-tab__pagination">
          <button type="button" class="rl-cards-tab__more-btn" @click="showMore">
            Show {{ nextBatchSize }} more ({{ remainingActiveCards }} remaining)
          </button>
          <button
            v-if="remainingActiveCards > pageSize"
            type="button"
            class="rl-cards-tab__more-btn rl-cards-tab__more-btn--secondary"
            @click="showAll"
          >
            Show all {{ activeCardProgress.length }}
          </button>
        </div>
      </div>
      <p v-else class="rl-cards-tab__empty-note">No matching cards.</p>

      <details v-if="bannedCardProgress.length > 0" class="rl-cards-tab__banned-details" @toggle="onBannedToggle">
        <summary class="rl-cards-tab__banned-summary">
          ⛔ Banned cards ({{ bannedCardProgress.length }})
        </summary>
        <div v-if="bannedOpen" class="rl-cards-tab__grid rl-cards-tab__grid--spaced">
          <RoguelikeCardUpgradeCard
            v-for="entry in bannedCardProgress"
            :key="entry.cardName"
            :card-name="entry.cardName"
            :progress="entry.progress"
            :show-skip="false"
            :show-title="false"
            :is-banned="true"
            :ban-label="entry.progress.canBan ? '⛔ Permanently banned (Ban Card upgrade)' : '⛔ Banned (wildcard slot)'"
            @buy="(upgradeId) => $emit('buy-upgrade', entry.cardName, upgradeId)"
          />
        </div>
      </details>
    </template>
    <p v-else class="rl-cards-tab__empty-note">No card progress yet. Play some games!</p>
  </div>
</template>

<script lang="ts">
import {defineComponent, PropType} from 'vue';
import RoguelikeCardUpgradeCard from '@/client/components/roguelike/RoguelikeCardUpgradeCard.vue';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {GameModule} from '@/common/cards/GameModule';
import {getCard, getCards, byType} from '@/client/cards/ClientCardManifest';
import {toName} from '@/common/utils/utils';
import {RoguelikeProfile} from '@/common/roguelike/Profile';
import {CardProgress, calculateCardLevel} from '@/common/roguelike/CardProgress';
import {AutoUpgradeStrategy, getAvailablePoints, isProjectCardType} from '@/common/roguelike/CardUpgrade';
import {calculateUpgradeBonuses} from '@/common/roguelike/UpgradeTreeState';
import {computeAscensionEffects} from '@/common/roguelike/AscensionTree';

const PAGE_SIZE = 24;

type CardProgressItem = {cardName: CardName; progress: CardProgress};

const ALL_BANNABLE_CARD_RECORDS = [
  ...getCards(byType(CardType.AUTOMATED)),
  ...getCards(byType(CardType.ACTIVE)),
  ...getCards(byType(CardType.EVENT)),
];

export default defineComponent({
  name: 'RoguelikeCardsTab',
  components: {RoguelikeCardUpgradeCard},
  props: {
    profile: {
      type: Object as PropType<RoguelikeProfile>,
      required: true,
    },
  },
  emits: ['buy-upgrade', 'auto-upgrade', 'ban', 'unban', 'error'],
  data() {
    return {
      banDropdownSelection: '',
      cardSearch: '',
      cardTypeFilter: 'all' as 'all' | 'project' | 'corporation' | 'prelude',
      minUpgradePoints: 0,
      cardLevelSort: 'default' as 'default' | 'points_asc' | 'level_desc' | 'level_asc',
      autoStrategy: 'auto' as AutoUpgradeStrategy,
      visibleLimit: PAGE_SIZE,
      bannedOpen: false,
      pageSize: PAGE_SIZE,
    };
  },
  watch: {
    cardSearch() {
      this.visibleLimit = PAGE_SIZE;
    },
    cardTypeFilter() {
      this.visibleLimit = PAGE_SIZE;
    },
    minUpgradePoints() {
      this.visibleLimit = PAGE_SIZE;
    },
    cardLevelSort() {
      this.visibleLimit = PAGE_SIZE;
    },
  },
  computed: {
    banSlots(): number {
      return calculateUpgradeBonuses(this.profile.upgradeTree).maxBanSlots;
    },
    wildcardBannedCards(): ReadonlyArray<CardName> {
      return this.profile.upgradeTree?.bannedCards ?? [];
    },
    selfBannedCards(): ReadonlyArray<CardName> {
      return this.profile.cardProgress
        .filter((cp) => cp.progress?.canBan)
        .map((cp) => cp.cardName)
        .sort((a, b) => a.localeCompare(b));
    },
    activeBannableModules(): Set<GameModule> {
      const modules = new Set<GameModule>(['base', 'corpera']);
      const effects = computeAscensionEffects(this.profile.ascensionTree?.unlockedNodes ?? []);
      if (effects.venusExpansionUnlocked) {
        modules.add('venus');
      }
      if (effects.coloniesExpansionUnlocked) {
        modules.add('colonies');
      }
      if (effects.moonExpansionUnlocked) {
        modules.add('moon');
      }
      return modules;
    },
    allBannableCards(): ReadonlyArray<string> {
      const modules = this.activeBannableModules;
      return ALL_BANNABLE_CARD_RECORDS
        .filter((card) => modules.has(card.module))
        .map(toName)
        .sort((a, b) => a.localeCompare(b));
    },
    bannableCardOptions(): ReadonlyArray<string> {
      const banned = new Set<string>(this.wildcardBannedCards);
      for (const name of this.selfBannedCards) {
        banned.add(name);
      }
      return this.allBannableCards.filter((name) => !banned.has(name));
    },
    activeCardProgress(): ReadonlyArray<CardProgressItem> {
      const wildcard = new Set<string>(this.wildcardBannedCards);
      return this.sortCardProgressEntries(
        this.profile.cardProgress.filter((cp) => !(wildcard.has(cp.cardName) || cp.progress?.canBan === true)),
      );
    },
    bannedCardProgress(): ReadonlyArray<CardProgressItem> {
      const wildcard = new Set<string>(this.wildcardBannedCards);
      return this.sortCardProgressEntries(
        this.profile.cardProgress.filter((cp) => wildcard.has(cp.cardName) || cp.progress?.canBan === true),
      );
    },
    visibleActiveCards(): ReadonlyArray<CardProgressItem> {
      return this.activeCardProgress.slice(0, this.visibleLimit);
    },
    remainingActiveCards(): number {
      return Math.max(0, this.activeCardProgress.length - this.visibleLimit);
    },
    hasMoreActiveCards(): boolean {
      return this.remainingActiveCards > 0;
    },
    nextBatchSize(): number {
      return Math.min(PAGE_SIZE, this.remainingActiveCards);
    },
    upgradableFilteredCards(): ReadonlyArray<CardProgressItem> {
      return this.activeCardProgress.filter(
        (cp) => getAvailablePoints(cp.progress, this.cardTypeFor(cp.cardName)) > 0,
      );
    },
  },
  methods: {
    triggerAutoUpgradeAll(): void {
      this.$emit('auto-upgrade', {
        strategy: this.autoStrategy,
        cardNames: this.upgradableFilteredCards.map((c) => c.cardName),
      });
    },
    cardTypeFor(cardName: string): CardType {
      return getCard(cardName as CardName)?.type ?? CardType.ACTIVE;
    },
    matchesCardTypeFilter(cardName: string): boolean {
      switch (this.cardTypeFilter) {
      case 'project':
        return isProjectCardType(this.cardTypeFor(cardName));
      case 'corporation':
        return this.cardTypeFor(cardName) === CardType.CORPORATION;
      case 'prelude':
        return this.cardTypeFor(cardName) === CardType.PRELUDE;
      default:
        return true;
      }
    },
    sortCardProgressEntries(entries: ReadonlyArray<CardProgressItem>): Array<CardProgressItem> {
      const search = this.cardSearch.trim().toLowerCase();
      const rawMin = Number(this.minUpgradePoints);
      const minPts = Number.isFinite(rawMin) && rawMin > 0 ? Math.floor(rawMin) : 0;
      const filtered = entries
        .filter((cp) => this.matchesCardTypeFilter(cp.cardName))
        .filter((cp) => search === '' || cp.cardName.toLowerCase().includes(search))
        .filter((cp) => minPts === 0 || getAvailablePoints(cp.progress, this.cardTypeFor(cp.cardName)) >= minPts);

      if (this.cardLevelSort === 'level_desc') {
        return [...filtered].sort((a, b) => {
          const levelDiff = calculateCardLevel(b.progress.timesPlayed || 0) - calculateCardLevel(a.progress.timesPlayed || 0);
          return levelDiff !== 0 ? levelDiff : (b.progress.timesPlayed || 0) - (a.progress.timesPlayed || 0);
        });
      }
      if (this.cardLevelSort === 'level_asc') {
        return [...filtered].sort((a, b) => {
          const levelDiff = calculateCardLevel(a.progress.timesPlayed || 0) - calculateCardLevel(b.progress.timesPlayed || 0);
          return levelDiff !== 0 ? levelDiff : (a.progress.timesPlayed || 0) - (b.progress.timesPlayed || 0);
        });
      }
      if (this.cardLevelSort === 'points_asc') {
        return [...filtered].sort((a, b) => {
          const ap = getAvailablePoints(a.progress, this.cardTypeFor(a.cardName));
          const bp = getAvailablePoints(b.progress, this.cardTypeFor(b.cardName));
          return ap !== bp ? ap - bp : a.cardName.localeCompare(b.cardName);
        });
      }

      return [...filtered].sort((a, b) => {
        const ap = getAvailablePoints(a.progress, this.cardTypeFor(a.cardName));
        const bp = getAvailablePoints(b.progress, this.cardTypeFor(b.cardName));
        return bp !== ap ? bp - ap : (b.progress.timesPlayed || 0) - (a.progress.timesPlayed || 0);
      });
    },
    banCardFromInput(): void {
      const cardName = this.banDropdownSelection.trim();
      if (!cardName) {
        return;
      }
      if (!this.allBannableCards.includes(cardName)) {
        this.$emit('error', `"${cardName}" is not a bannable card. Pick a card from the list.`);
        return;
      }
      this.banDropdownSelection = '';
      this.$emit('ban', cardName);
    },
    showMore(): void {
      this.visibleLimit += PAGE_SIZE;
    },
    showAll(): void {
      this.visibleLimit = this.activeCardProgress.length;
    },
    onBannedToggle(event: Event): void {
      const target = event.target as HTMLDetailsElement | null;
      this.bannedOpen = Boolean(target?.open);
    },
  },
});
</script>

<style scoped>
.rl-cards-tab__auto-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
  padding: 10px 12px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 6px;
}

.rl-cards-tab__auto-btn {
  padding: 6px 14px;
  background: linear-gradient(90deg, #0284c7, #2563eb);
  color: #fff;
  border: 1px solid #60a5fa;
  border-radius: 5px;
  font-size: 13px;
  font-weight: bold;
  cursor: pointer;
}

.rl-cards-tab__auto-btn:hover {
  filter: brightness(1.12);
}

.rl-cards-tab__auto-hint {
  color: #93c5fd;
  font-size: 12px;
}

.rl-cards-tab__title {
  color: #f4a460;
  margin: 0 0 12px;
}

.rl-cards-tab__subtitle {
  color: #aaa;
  margin: 0 0 16px;
}

.rl-cards-tab__bans {
  margin-bottom: 20px;
  padding: 14px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
}

.rl-cards-tab__ban-section {
  margin-bottom: 14px;
}

.rl-cards-tab__ban-heading {
  color: #f4a460;
  font-weight: bold;
}

.rl-cards-tab__ban-help {
  color: #888;
  font-size: 12px;
  margin: 4px 0 8px;
}

.rl-cards-tab__ban-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rl-cards-tab__ban-chips--spaced {
  margin-top: 12px;
}

.rl-cards-tab__ban-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(200, 60, 60, 0.25);
  border: 1px solid #a44;
  border-radius: 14px;
  font-size: 12px;
}

.rl-cards-tab__wildcard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.rl-cards-tab__wildcard-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.rl-cards-tab__label,
.rl-cards-tab__filter-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #aaa;
  font-size: 13px;
}

.rl-cards-tab__input {
  padding: 6px 10px;
  background: #222;
  color: white;
  border: 1px solid #555;
  border-radius: 4px;
  min-width: 180px;
  flex: 1 1 180px;
}

.rl-cards-tab__ban-btn {
  padding: 6px 14px;
  border: none;
  border-radius: 4px;
  font-weight: bold;
  background: #f4a460;
  color: #000;
  cursor: pointer;
}

.rl-cards-tab__ban-btn:disabled {
  background: #444;
  color: #777;
  cursor: not-allowed;
}

.rl-cards-tab__unban-btn {
  background: none;
  border: none;
  color: #f88;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0;
}

.rl-cards-tab__filters {
  margin-bottom: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.rl-cards-tab__search {
  padding: 8px 12px;
  width: 100%;
  max-width: 280px;
  background: #222;
  color: white;
  border: 1px solid #555;
  border-radius: 4px;
}

.rl-cards-tab__select {
  padding: 7px 10px;
  background: #222;
  color: white;
  border: 1px solid #555;
  border-radius: 4px;
}

.rl-cards-tab__number-input {
  width: 64px;
  padding: 7px 8px;
  background: #222;
  color: white;
  border: 1px solid #555;
  border-radius: 4px;
}

.rl-cards-tab__count {
  color: #888;
  font-size: 12px;
  margin-left: auto;
}

.rl-cards-tab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  align-items: start;
}

.rl-cards-tab__grid--spaced {
  margin-top: 12px;
}

.rl-cards-tab__pagination {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.rl-cards-tab__more-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  background: #f4a460;
  color: #000;
  font-weight: bold;
  cursor: pointer;
}

.rl-cards-tab__more-btn--secondary {
  background: #333;
  color: #ddd;
  border: 1px solid #555;
}

.rl-cards-tab__banned-details {
  margin-top: 24px;
}

.rl-cards-tab__banned-summary {
  cursor: pointer;
  color: #f88;
  font-weight: bold;
  padding: 8px 0;
  user-select: none;
}

.rl-cards-tab__empty-note {
  color: #666;
  font-size: 13px;
  margin-top: 12px;
}
</style>
