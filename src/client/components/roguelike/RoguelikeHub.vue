<template>
  <div class="rl-hub">
    <div class="rl-hub__top-bar">
      <h1 class="rl-hub__brand">🚀 Terraforming Mars Roguelike</h1>
      <a class="rl-hub__classic-link" href="/new-game">Classic TM →</a>
    </div>

    <div v-if="statusNotice" class="rl-hub__notice" role="status">
      <span>{{ statusNotice }}</span>
      <button type="button" class="rl-hub__notice-close" @click="statusNotice = ''">×</button>
    </div>

    <!-- Profile Selection -->
    <div v-if="!selectedProfile">
      <p class="rl-hub__subtitle">Solo roguelike with persistent progression</p>

      <div class="rl-hub__create-row">
        <input
          v-model="newProfileName"
          class="rl-hub__name-input"
          placeholder="New profile name"
          maxlength="40"
          @keyup.enter="createProfile"
        />
        <button
          type="button"
          class="rl-hub__primary-btn"
          :disabled="!newProfileName.trim()"
          @click="createProfile"
        >
          Create Profile
        </button>
      </div>

      <div v-if="profiles.length > 0">
        <h3 class="rl-hub__section-title">Select Profile:</h3>
        <div
          v-for="p in profiles"
          :key="p.id"
          class="rl-hub__profile-card"
          @click="selectProfile(p)"
        >
          <div>
            <div class="rl-hub__profile-name">{{ p.name }}</div>
            <div class="rl-hub__profile-meta">
              Level {{ profileLevel(p) }} | {{ p.totalXP }} XP | {{ p.ascensionNodes }} ascensions | {{ p.totalWins }}/{{ p.totalRuns }} wins
            </div>
          </div>
          <button
            type="button"
            class="rl-hub__delete-btn"
            @click.stop="deleteProfile(p)"
          >
            Delete
          </button>
        </div>
      </div>
      <p v-else class="rl-hub__empty">No profiles yet. Create one to start playing!</p>
    </div>

    <!-- Profile Dashboard -->
    <div v-else>
      <div v-if="showUpgradeQueue && upgradeQueueCards.length > 0">
        <div class="rl-hub__queue-header">
          <span class="rl-hub__profile-heading">{{ selectedProfile.name }}</span>
          <button type="button" class="rl-hub__secondary-btn" @click="clearProfile">
            ← Switch Profile
          </button>
        </div>
        <RoguelikeCardUpgradeQueue
          :cards="upgradeQueueCards"
          @buy="buyCardUpgradeFromQueue"
          @skip="skipCardUpgrade"
          @done="finishCardUpgradeQueue"
        />
      </div>

      <template v-else>
        <div class="rl-hub__dashboard-header">
          <div class="rl-hub__dashboard-identity">
            <span class="rl-hub__profile-heading">{{ selectedProfile.name }}</span>
            <button type="button" class="rl-hub__secondary-btn" @click="clearProfile">
              ← Switch Profile
            </button>
          </div>
          <div class="rl-hub__dashboard-level">
            <div class="rl-hub__level-text">Level {{ levelProgress.level }}</div>
            <div class="rl-hub__points-text">{{ availablePoints }} upgrade point(s) available</div>
            <div class="rl-hub__xp-text">
              {{ levelProgress.xpIntoCurrentLevel }} / {{ levelProgress.xpForNextLevel }} XP to next level
              ({{ selectedProfile.totalXP }} total)
            </div>
            <div class="rl-hub__xp-track">
              <div class="rl-hub__xp-fill" :style="{width: levelProgressPercent + '%'}" />
            </div>
          </div>
        </div>

        <!-- Tabs -->
        <div class="rl-hub__tabs">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="rl-hub__tab"
            :class="{'rl-hub__tab--active': activeTab === tab.id}"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="rl-hub__panel">
          <RoguelikePlayTab
            v-if="activeTab === 'play'"
            :settings="settings"
            :total-starting-t-r="totalStartingTR"
            :total-starting-cards="totalStartingCards"
            :mastered-count="masteredCount"
            :upgrades-unlocked="unlockedNodes.size"
            :ascension-nodes-unlocked="ascensionUnlockedNodes.size"
            @start="startRun"
          />

          <div v-else-if="activeTab === 'upgrades'">
            <h3 class="rl-hub__section-title">Upgrade Tree</h3>
            <p class="rl-hub__upgrade-help">
              You earn <strong>1 upgrade point</strong> per profile level. Spend points below. You have
              <strong class="rl-hub__points-inline">{{ availablePoints }}</strong> point(s) available.
            </p>
            <UpgradeTreeView
              :unlocked-node-ids="selectedProfile.upgradeTree.unlockedNodes"
              :available-points="availablePoints"
              :profile-level="levelProgress.level"
              @unlock="unlockUpgradeNode"
            />
          </div>

          <RoguelikeCardsTab
            v-else-if="activeTab === 'cards'"
            :profile="selectedProfile"
            @buy-upgrade="buyCardUpgrade"
            @ban="(name) => setBanState(name, 'ban')"
            @unban="(name) => setBanState(name, 'unban')"
            @error="(msg) => showNotice(msg)"
          />

          <RoguelikeAscensionTab
            v-else-if="activeTab === 'ascension'"
            :profile="selectedProfile"
            @ascend="ascend"
            @unlock="unlockAscensionNode"
          />

          <RoguelikeStatsTab
            v-else-if="activeTab === 'stats'"
            :profile="selectedProfile"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import AscensionTreeView from '@/client/components/roguelike/AscensionTreeView.vue';
import UpgradeTreeView from '@/client/components/roguelike/UpgradeTreeView.vue';
import RoguelikePlayTab from '@/client/components/roguelike/RoguelikePlayTab.vue';
import RoguelikeCardUpgradeQueue from '@/client/components/roguelike/RoguelikeCardUpgradeQueue.vue';
import RoguelikeCardsTab from '@/client/components/roguelike/RoguelikeCardsTab.vue';
import RoguelikeAscensionTab from '@/client/components/roguelike/RoguelikeAscensionTab.vue';
import RoguelikeStatsTab from '@/client/components/roguelike/RoguelikeStatsTab.vue';
import {paths} from '@/common/app/paths';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {ROGUELIKE_BASE_STARTING_CARDS, ROGUELIKE_BASE_TR} from '@/common/roguelike/constants';
import {getLevel, getLevelProgress} from '@/common/roguelike/Leveling';
import {computeAscensionEffects} from '@/common/roguelike/AscensionTree';
import {getUpgradeableCards} from '@/common/roguelike/CardUpgradeQueue';
import {
  RoguelikeProfile,
  getAvailableUpgradePoints,
  getPendingAscensionPoints,
} from '@/common/roguelike/Profile';
import {ComputedUpgradeBonuses} from '@/common/roguelike/UpgradeTreeState';

interface ProfileSummary {
  id: string;
  name: string;
  totalXP: number;
  level: number;
  ascensionPoints: number;
  ascensionCount: number;
  ascensionNodes: number;
  totalRuns: number;
  totalWins: number;
}

interface PlaySettingsModel {
  baseTR?: number;
  baseStartingCards?: number;
  totalGenerations: number;
  netTRBonus: number;
  netMCBonus: number;
  netCardDrawBonus: number;
  corporationChoices: number;
  preludeSlots: number;
  cardCostIncrease: number;
  cardProgressMultiplier: number;
  startingUpgradePoints: number;
  cardStartingLevel: number;
  upgradeBonuses: ComputedUpgradeBonuses;
  ascension?: {
    xpMultiplier: number;
    highestAscensionRecordXPMultiplier: number;
    effects: {
      generationBonus: number;
      moonExpansionUnlocked: boolean;
      venusExpansionUnlocked: boolean;
      coloniesExpansionUnlocked: boolean;
    };
  };
}

type RoguelikeTabId = 'play' | 'upgrades' | 'cards' | 'ascension' | 'stats';

function toProfileSummary(profile: RoguelikeProfile | ProfileSummary): ProfileSummary {
  if ('totalRuns' in profile && typeof profile.totalRuns === 'number') {
    return profile;
  }
  const full = profile as RoguelikeProfile;
  return {
    id: full.id,
    name: full.name,
    totalXP: full.totalXP,
    level: getLevel(full.totalXP),
    ascensionPoints: full.ascensionPoints ?? 0,
    ascensionCount: full.ascensionCount ?? 0,
    ascensionNodes: full.ascensionTree?.unlockedNodes.length ?? 0,
    totalRuns: full.stats?.totalRuns ?? 0,
    totalWins: full.stats?.totalWins ?? 0,
  };
}

export default defineComponent({
  name: 'RoguelikeHub',
  components: {
    AscensionTreeView,
    UpgradeTreeView,
    RoguelikePlayTab,
    RoguelikeCardUpgradeQueue,
    RoguelikeCardsTab,
    RoguelikeAscensionTab,
    RoguelikeStatsTab,
  },
  data() {
    return {
      profiles: [] as ProfileSummary[],
      newProfileName: '',
      selectedProfile: null as RoguelikeProfile | null,
      activeTab: 'play' as RoguelikeTabId,
      showUpgradeQueue: false,
      skippedUpgradeCards: new Set<string>(),
      settings: null as PlaySettingsModel | null,
      settingsRequestSeq: 0,
      statusNotice: '',
      tabs: [
        {id: 'play' as RoguelikeTabId, label: 'Play'},
        {id: 'upgrades' as RoguelikeTabId, label: 'Upgrades'},
        {id: 'cards' as RoguelikeTabId, label: 'Cards'},
        {id: 'ascension' as RoguelikeTabId, label: 'Ascension'},
        {id: 'stats' as RoguelikeTabId, label: 'Stats'},
      ],
    };
  },
  computed: {
    unlockedNodes(): Set<string> {
      return new Set(this.selectedProfile?.upgradeTree?.unlockedNodes ?? []);
    },
    ascensionUnlockedNodes(): Set<string> {
      return new Set(this.selectedProfile?.ascensionTree?.unlockedNodes ?? []);
    },
    availablePoints(): number {
      return this.selectedProfile ? getAvailableUpgradePoints(this.selectedProfile) : 0;
    },
    levelProgress() {
      return getLevelProgress(this.selectedProfile?.totalXP ?? 0);
    },
    levelProgressPercent(): number {
      if (this.levelProgress.xpForNextLevel <= 0) {
        return 0;
      }
      return Math.min(
        100,
        Math.round(100 * this.levelProgress.xpIntoCurrentLevel / this.levelProgress.xpForNextLevel),
      );
    },
    upgradeQueueCards() {
      return getUpgradeableCards(
        this.selectedProfile?.cardProgress,
        (cardName: string) => this.cardTypeFor(cardName),
        this.skippedUpgradeCards,
      );
    },
    masteredCount(): number {
      return (this.selectedProfile?.cardProgress ?? []).filter((cp) => cp.progress?.mastered).length;
    },
    totalStartingTR(): number {
      if (!this.settings) {
        return ROGUELIKE_BASE_TR;
      }
      return (this.settings.baseTR ?? ROGUELIKE_BASE_TR) + (this.settings.netTRBonus ?? 0);
    },
    totalStartingCards(): number {
      if (!this.settings) {
        return ROGUELIKE_BASE_STARTING_CARDS;
      }
      return (this.settings.baseStartingCards ?? ROGUELIKE_BASE_STARTING_CARDS) + (this.settings.netCardDrawBonus ?? 0);
    },
  },
  async mounted() {
    await this.loadProfiles();
    const profileId = new URLSearchParams(window.location.search).get('id');
    if (!profileId) {
      return;
    }
    const found = this.profiles.find((p) => p.id === profileId);
    if (found) {
      await this.selectProfile(found);
    }
  },
  methods: {
    showNotice(message: string): void {
      this.statusNotice = message;
    },
    profileLevel(profile: ProfileSummary): number {
      return getLevel(profile.totalXP || 0);
    },
    cardTypeFor(cardName: string): CardType {
      return getCard(cardName as CardName)?.type ?? CardType.ACTIVE;
    },
    async loadProfiles(): Promise<void> {
      try {
        const res = await fetch('/api/roguelike/profiles');
        if (res.ok) {
          const data = await res.json();
          this.profiles = Array.isArray(data) ? data.map(toProfileSummary) : [];
        }
      } catch (e) {
        console.error('Failed to load profiles:', e);
        this.showNotice('Failed to load profiles.');
      }
    },
    clearProfile(): void {
      this.selectedProfile = null;
      this.settings = null;
      this.showUpgradeQueue = false;
      this.skippedUpgradeCards = new Set();
      this.statusNotice = '';
      window.history.replaceState(null, '', paths.ROGUELIKE);
      void this.loadProfiles();
    },
    async createProfile(): Promise<void> {
      const name = this.newProfileName.trim();
      if (!name) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/profiles', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({name}),
        });
        if (res.ok) {
          const created: RoguelikeProfile = await res.json();
          this.profiles.push(toProfileSummary(created));
          this.newProfileName = '';
          this.statusNotice = '';
        } else {
          this.showNotice('Failed to create profile: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to create profile:', e);
        this.showNotice('Failed to create profile.');
      }
    },
    async deleteProfile(profile: ProfileSummary): Promise<void> {
      if (!window.confirm(`Delete profile "${profile.name}"? This permanently erases all of its progression and cannot be undone.`)) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id) + '&action=delete', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
        });
        if (res.ok) {
          this.profiles = this.profiles.filter((p) => p.id !== profile.id);
          if (this.selectedProfile?.id === profile.id) {
            this.selectedProfile = null;
          }
        } else {
          this.showNotice('Failed to delete profile: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to delete profile:', e);
        this.showNotice('Failed to delete profile.');
      }
    },
    async selectProfile(profile: ProfileSummary): Promise<void> {
      this.statusNotice = '';
      try {
        const res = await fetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id));
        if (!res.ok) {
          this.showNotice('Failed to load profile.');
          return;
        }
        this.selectedProfile = await res.json();
      } catch (e) {
        console.error('Failed to load profile:', e);
        this.showNotice('Failed to load profile.');
        return;
      }
      this.maybeShowUpgradeQueue();
      window.history.replaceState(
        null,
        '',
        `${paths.ROGUELIKE}?id=${encodeURIComponent(this.selectedProfile!.id)}`,
      );
      await this.fetchSettings();
    },
    async fetchSettings(): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      const seq = ++this.settingsRequestSeq;
      const profileId = this.selectedProfile.id;
      try {
        const res = await fetch('/api/roguelike/settings?id=' + encodeURIComponent(profileId));
        if (res.ok && seq === this.settingsRequestSeq && this.selectedProfile?.id === profileId) {
          this.settings = await res.json();
        }
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    },
    async unlockUpgradeNode(nodeId: string): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/upgrade', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id, nodeId}),
        });
        if (res.ok) {
          this.selectedProfile = await res.json();
          this.statusNotice = '';
          await this.fetchSettings();
        } else {
          this.showNotice('Cannot unlock: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to unlock node:', e);
        this.showNotice('Failed to unlock upgrade.');
      }
    },
    async unlockAscensionNode(nodeId: string): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/ascension', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id, nodeId}),
        });
        if (res.ok) {
          this.selectedProfile = await res.json();
          this.statusNotice = '';
          await this.fetchSettings();
        } else {
          this.showNotice('Cannot unlock: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to unlock ascension node:', e);
        this.showNotice('Failed to unlock ascension node.');
      }
    },
    async ascend(): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      const pending = getPendingAscensionPoints(this.selectedProfile);
      const startingPoints = computeAscensionEffects([...this.ascensionUnlockedNodes]).upgradePointsBonus;
      let message =
        `Ascend now?\n\nYou will gain ${pending} ascension point(s).\n\n` +
        'This resets your XP, the entire upgrade tree (including Ascension Protocol), ' +
        'banned cards, and all per-card progress. Your ascension tree and lifetime stats are kept.';
      if (startingPoints > 0) {
        message += `\n\nYou will start the next cycle with ${startingPoints} bonus upgrade point(s).`;
      }
      if (!window.confirm(message)) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/ascend', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id}),
        });
        if (res.ok) {
          const {profile, pointsEarned} = await res.json();
          this.selectedProfile = profile;
          this.showNotice(`Ascended! Gained ${pointsEarned} ascension point(s).`);
          await this.fetchSettings();
        } else {
          this.showNotice('Cannot ascend: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to ascend:', e);
        this.showNotice('Failed to ascend.');
      }
    },
    maybeShowUpgradeQueue(): void {
      this.skippedUpgradeCards = new Set();
      this.showUpgradeQueue = getUpgradeableCards(
        this.selectedProfile?.cardProgress,
        (cardName: string) => this.cardTypeFor(cardName),
      ).length > 0;
    },
    finishCardUpgradeQueue(): void {
      this.showUpgradeQueue = false;
      this.skippedUpgradeCards = new Set();
      this.activeTab = 'play';
    },
    skipCardUpgrade(cardName: string): void {
      const next = new Set(this.skippedUpgradeCards);
      next.add(cardName);
      this.skippedUpgradeCards = next;
      if (this.upgradeQueueCards.length === 0) {
        this.finishCardUpgradeQueue();
      }
    },
    async buyCardUpgradeFromQueue(cardName: string, upgradeId: string): Promise<void> {
      await this.buyCardUpgrade(cardName, upgradeId);
      if (this.upgradeQueueCards.length === 0) {
        this.finishCardUpgradeQueue();
      }
    },
    async buyCardUpgrade(cardName: string, upgradeId: string): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/card-upgrade', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id, cardName, upgradeId}),
        });
        if (res.ok) {
          this.selectedProfile = await res.json();
          this.statusNotice = '';
        } else {
          this.showNotice('Cannot buy upgrade: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to buy card upgrade:', e);
        this.showNotice('Failed to buy card upgrade.');
      }
    },
    async setBanState(cardName: string, action: 'ban' | 'unban'): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/ban', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id, cardName, action}),
        });
        if (res.ok) {
          this.selectedProfile = await res.json();
          this.statusNotice = '';
        } else {
          this.showNotice(`Failed to ${action} card: ` + await res.text());
        }
      } catch (e) {
        console.error('Failed to toggle ban:', e);
        this.showNotice(`Failed to ${action} card.`);
      }
    },
    async startRun(): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/start', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id}),
        });
        if (res.ok) {
          const {url} = await res.json();
          window.location.href = url;
        } else {
          this.showNotice('Failed to start game: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to start roguelike run:', e);
        this.showNotice('Failed to start game.');
      }
    },
  },
});
</script>

<style scoped>
.rl-hub {
  background: #1a1a2e;
  padding: clamp(16px, 4vw, 40px);
  min-height: 100vh;
  color: white;
  box-sizing: border-box;
}

.rl-hub__top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
}

.rl-hub__brand {
  color: #f4a460;
  margin: 0;
  font-size: clamp(22px, 4vw, 32px);
}

.rl-hub__classic-link {
  color: #aaa;
  text-decoration: none;
  font-size: 13px;
  padding: 6px 12px;
  border: 1px solid #444;
  border-radius: 4px;
}

.rl-hub__classic-link:hover {
  border-color: #f4a460;
  color: #f4a460;
}

.rl-hub__notice {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 10px 14px;
  background: rgba(244, 164, 96, 0.14);
  border: 1px solid #f4a460;
  border-radius: 6px;
  color: #fde1c4;
  font-size: 13px;
}

.rl-hub__notice-close {
  background: none;
  border: none;
  color: #fde1c4;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.rl-hub__subtitle {
  color: #aaa;
  margin: 0 0 24px;
}

.rl-hub__create-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 28px;
}

.rl-hub__name-input {
  padding: 12px;
  font-size: 16px;
  border-radius: 4px;
  border: 1px solid #555;
  background: #333;
  color: white;
  flex: 1 1 220px;
  max-width: 320px;
}

.rl-hub__primary-btn {
  padding: 12px 24px;
  font-size: 16px;
  background: #f4a460;
  color: #000;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: bold;
}

.rl-hub__primary-btn:disabled {
  background: #444;
  color: #888;
  cursor: not-allowed;
}

.rl-hub__section-title {
  color: #f4a460;
  margin: 0 0 14px;
}

.rl-hub__profile-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 18px 20px;
  border: 1px solid #444;
  margin: 10px 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.rl-hub__profile-card:hover {
  border-color: #f4a460;
}

.rl-hub__profile-name {
  font-size: 20px;
  font-weight: bold;
}

.rl-hub__profile-meta {
  color: #aaa;
  margin-top: 4px;
  font-size: 13px;
}

.rl-hub__delete-btn {
  padding: 6px 12px;
  background: transparent;
  border: 1px solid #663333;
  color: #cc6666;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.rl-hub__delete-btn:hover {
  background: #662222;
  color: #ffffff;
}

.rl-hub__empty {
  color: #888;
}

.rl-hub__queue-header,
.rl-hub__dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #444;
}

.rl-hub__dashboard-identity {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}

.rl-hub__profile-heading {
  font-size: 24px;
  font-weight: bold;
}

.rl-hub__secondary-btn {
  padding: 8px 16px;
  background: #333;
  color: #aaa;
  border: 1px solid #555;
  border-radius: 4px;
  cursor: pointer;
}

.rl-hub__dashboard-level {
  text-align: right;
  min-width: 200px;
}

.rl-hub__level-text {
  font-size: 24px;
  color: #f4a460;
}

.rl-hub__points-text {
  color: #7d7;
}

.rl-hub__xp-text {
  color: #aaa;
  font-size: 13px;
  margin-top: 2px;
}

.rl-hub__xp-track {
  width: 200px;
  max-width: 100%;
  height: 8px;
  background: #333;
  border-radius: 4px;
  margin-top: 6px;
  margin-left: auto;
  overflow: hidden;
}

.rl-hub__xp-fill {
  height: 100%;
  background: #f4a460;
}

.rl-hub__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.rl-hub__tab {
  padding: 10px 20px;
  border: none;
  border-radius: 4px 4px 0 0;
  cursor: pointer;
  background: #333;
  color: #aaa;
}

.rl-hub__tab--active {
  background: #f4a460;
  color: #000;
  font-weight: bold;
}

.rl-hub__panel {
  background: rgba(0, 0, 0, 0.3);
  padding: clamp(12px, 2.5vw, 20px);
  border-radius: 8px;
}

.rl-hub__upgrade-help {
  color: #aaa;
  margin: 0 0 20px;
}

.rl-hub__points-inline {
  color: #7d7;
}

@media (max-width: 640px) {
  .rl-hub__dashboard-level {
    text-align: left;
    width: 100%;
  }

  .rl-hub__xp-track {
    margin-left: 0;
    width: 100%;
  }
}
</style>
