<template>
  <div class="rl-hub">
    <div class="rl-hub__top-bar">
      <h1 class="rl-hub__brand">🚀 Terraforming Mars Roguelike</h1>
      <div class="rl-hub__top-actions">
        <div v-if="isFirebaseEnabled" class="rl-hub__auth-bar">
          <template v-if="authUser">
            <span class="rl-hub__auth-badge" :title="authUser.email ?? ''">
              ☁️ {{ authUser.displayName || authUser.email || 'Signed in' }}
            </span>
            <button type="button" class="rl-hub__secondary-btn" @click="handleSignOut">
              Sign out
            </button>
          </template>
          <template v-else>
            <button
              type="button"
              class="rl-hub__google-btn"
              :disabled="authBusy"
              @click="handleGoogleSignIn"
            >
              {{ authBusy ? 'Signing in...' : 'Sign in with Google' }}
            </button>
            <a
              v-if="showExternalBrowserSignIn"
              class="rl-hub__open-browser-link"
              :href="standaloneSignInUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in Browser to Sign In
            </a>
          </template>
        </div>
        <a class="rl-hub__classic-link" href="/new-game">Classic TM →</a>
      </div>
    </div>

    <div v-if="statusNotice" class="rl-hub__notice" role="status">
      <span>{{ statusNotice }}</span>
      <button type="button" class="rl-hub__notice-close" @click="statusNotice = ''">×</button>
    </div>

    <!-- Profile Selection -->
    <div v-if="!selectedProfile">
      <p class="rl-hub__subtitle">
        <template v-if="authUser">
          Cloud-synced roguelike profiles for {{ authUser.displayName || authUser.email }}
        </template>
        <template v-else>
          Solo roguelike with persistent progression — sign in with Google to sync across devices
        </template>
      </p>

      <div class="rl-hub__create-row">
        <input
          v-model="newProfileName"
          class="rl-hub__name-input"
          placeholder="New profile name"
          maxlength="40"
          @keyup.enter="createProfile"
        >
        <button
          type="button"
          class="rl-hub__primary-btn"
          :disabled="!newProfileName.trim()"
          @click="createProfile"
        >
          Create Profile
        </button>
      </div>

      <div class="rl-hub__create-options">
        <div class="rl-hub__option-group">
          <span class="rl-hub__option-label">Progression Speed</span>
          <div class="rl-hub__speed-group" role="radiogroup" aria-label="Progression speed">
            <button
              v-for="speed in progressionSpeedOptions"
              :key="speed"
              type="button"
              class="rl-hub__speed-btn"
              :class="{'rl-hub__speed-btn--active': newProfileSpeed === speed}"
              @click="newProfileSpeed = speed"
            >
              {{ speed }}×
            </button>
          </div>
          <span class="rl-hub__option-hint">Scales Run XP &amp; Card progression (1× is standard balanced speed)</span>
        </div>

        <label class="rl-hub__checkbox-option">
          <input
            v-model="newProfileSkipTutorials"
            type="checkbox"
          >
          <span>No tutorials (skip first-time mechanic popups)</span>
        </label>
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
            <div class="rl-hub__profile-name">
              {{ p.name }}
              <span v-if="p.progressionSpeed && p.progressionSpeed !== 1" class="rl-hub__speed-pill">
                {{ p.progressionSpeed }}× Speed
              </span>
              <span v-if="p.activeRun" class="rl-hub__active-pill">In-Progress Run</span>
            </div>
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
          @auto-upgrade="(payload) => autoUpgradeCards(payload.strategy, payload.cardNames, true)"
          @skip="skipCardUpgrade"
          @skip-all="finishCardUpgradeQueue"
        />
      </div>

      <template v-else>
        <div v-if="selectedProfile.activeRun" class="rl-hub__resume-banner">
          <span>You have an active run in progress on this profile.</span>
          <a
            class="rl-hub__primary-btn rl-hub__resume-link"
            :href="'/player?id=' + encodeURIComponent(selectedProfile.activeRun.playerId)"
          >
            Resume Active Run →
          </a>
        </div>

        <div class="rl-hub__dashboard-header">
          <div class="rl-hub__dashboard-identity">
            <span class="rl-hub__profile-heading">{{ selectedProfile.name }}</span>
            <span
              v-if="selectedProfile.progressionSpeed && selectedProfile.progressionSpeed !== 1"
              class="rl-hub__speed-pill"
              title="Profile XP and Card progression speed"
            >
              {{ selectedProfile.progressionSpeed }}× Speed
            </span>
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
              <div class="rl-hub__xp-fill" :style="{width: levelProgressPercent + '%'}"></div>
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
            <span>{{ tab.label }}</span>
            <span
              v-if="tabBadge(tab.id)"
              class="rl-hub__tab-badge"
              :class="'rl-hub__tab-badge--' + tab.id"
            >
              {{ tabBadge(tab.id) }}
            </span>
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
            :unlocked-protocols="selectedProfile.discoveredProtocols ?? []"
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
            @auto-upgrade="(payload) => autoUpgradeCards(payload.strategy, payload.cardNames, false)"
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

          <RoguelikeUnlocksTab
            v-else-if="activeTab === 'unlocks'"
            :profile="selectedProfile"
          />

          <RoguelikeStatsTab
            v-else-if="activeTab === 'stats'"
            :profile="selectedProfile"
          />
        </div>
      </template>
    </div>

    <MechanicTutorialModal
      v-if="activeHubTutorialId && selectedProfile"
      :tutorial-id="activeHubTutorialId"
      :profile-id="selectedProfile.id"
      @dismissed="onHubTutorialDismissed"
      @dismissed-all="onHubTutorialDismissedAll"
    />
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';
import UpgradeTreeView from '@/client/components/roguelike/UpgradeTreeView.vue';
import RoguelikePlayTab from '@/client/components/roguelike/RoguelikePlayTab.vue';
import RoguelikeCardUpgradeQueue from '@/client/components/roguelike/RoguelikeCardUpgradeQueue.vue';
import RoguelikeCardsTab from '@/client/components/roguelike/RoguelikeCardsTab.vue';
import RoguelikeAscensionTab from '@/client/components/roguelike/RoguelikeAscensionTab.vue';
import RoguelikeUnlocksTab from '@/client/components/roguelike/RoguelikeUnlocksTab.vue';
import RoguelikeStatsTab from '@/client/components/roguelike/RoguelikeStatsTab.vue';
import MechanicTutorialModal from '@/client/components/roguelike/MechanicTutorialModal.vue';
import {ALL_MECHANIC_TUTORIAL_IDS, MechanicTutorialId} from '@/common/roguelike/MechanicTutorials';
import {paths} from '@/common/app/paths';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {getCard} from '@/client/cards/ClientCardManifest';
import {ROGUELIKE_BASE_STARTING_CARDS, ROGUELIKE_BASE_TR} from '@/common/roguelike/constants';
import {getLevel, getLevelProgress} from '@/common/roguelike/Leveling';
import {computeAscensionEffects} from '@/common/roguelike/AscensionTree';
import {getUpgradeableCards} from '@/common/roguelike/CardUpgradeQueue';
import {
  PROGRESSION_SPEED_OPTIONS,
  ProgressionSpeed,
  RoguelikeProfile,
  RoguelikeActiveRun,
  canAscend,
  getAvailableAscensionPoints,
  getAvailableUpgradePoints,
  getPendingAscensionPoints,
  getProfileProgressionSpeed,
} from '@/common/roguelike/Profile';
import {ComputedUpgradeBonuses} from '@/common/roguelike/UpgradeTreeState';
import {
  FirebaseAuthUser,
  getStandaloneSignInUrl,
  isEmbeddedWebview,
  isFirebaseConfigured,
  roguelikeFetch,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
  waitForAuthReady,
} from '@/client/utils/firebaseAuth';

interface ProfileSummary {
  id: string;
  name: string;
  ownerUid?: string;
  totalXP: number;
  level: number;
  ascensionPoints: number;
  ascensionCount: number;
  ascensionNodes: number;
  totalRuns: number;
  totalWins: number;
  activeRun?: RoguelikeActiveRun;
  progressionSpeed?: ProgressionSpeed;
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
      turmoilExpansionUnlocked?: boolean;
      aresExpansionUnlocked?: boolean;
      pathfindersExpansionUnlocked?: boolean;
    };
  };
}

type RoguelikeTabId = 'play' | 'upgrades' | 'cards' | 'ascension' | 'unlocks' | 'stats';

function toProfileSummary(profile: RoguelikeProfile | ProfileSummary): ProfileSummary {
  if ('totalRuns' in profile && typeof profile.totalRuns === 'number') {
    return profile;
  }
  const full = profile as RoguelikeProfile;
  return {
    id: full.id,
    name: full.name,
    ownerUid: full.ownerUid,
    totalXP: full.totalXP,
    level: getLevel(full.totalXP),
    ascensionPoints: full.ascensionPoints ?? 0,
    ascensionCount: full.ascensionCount ?? 0,
    ascensionNodes: full.ascensionTree?.unlockedNodes.length ?? 0,
    totalRuns: full.stats?.totalRuns ?? 0,
    totalWins: full.stats?.totalWins ?? 0,
    activeRun: full.activeRun,
    progressionSpeed: getProfileProgressionSpeed(full),
  };
}

export default defineComponent({
  name: 'RoguelikeHub',
  components: {
    UpgradeTreeView,
    RoguelikePlayTab,
    RoguelikeCardUpgradeQueue,
    RoguelikeCardsTab,
    RoguelikeAscensionTab,
    RoguelikeUnlocksTab,
    RoguelikeStatsTab,
    MechanicTutorialModal,
  },
  data() {
    return {
      profiles: [] as ProfileSummary[],
      newProfileName: '',
      newProfileSkipTutorials: false,
      newProfileSpeed: 1 as ProgressionSpeed,
      progressionSpeedOptions: PROGRESSION_SPEED_OPTIONS,
      selectedProfile: null as RoguelikeProfile | null,
      activeTab: 'play' as RoguelikeTabId,
      showUpgradeQueue: false,
      skippedUpgradeCards: new Set<string>(),
      settings: null as PlaySettingsModel | null,
      settingsRequestSeq: 0,
      statusNotice: '',
      authUser: null as FirebaseAuthUser | null,
      authBusy: false,
      isFirebaseEnabled: isFirebaseConfigured(),
      showExternalBrowserSignIn: isEmbeddedWebview(),
      standaloneSignInUrl: getStandaloneSignInUrl(),
      unsubscribeAuth: null as (() => void) | null,
      previousViewport: null as string | null,
      tabs: [
        {id: 'play' as RoguelikeTabId, label: '▶ Play'},
        {id: 'upgrades' as RoguelikeTabId, label: '⚡ Upgrades'},
        {id: 'cards' as RoguelikeTabId, label: '🃏 Cards'},
        {id: 'ascension' as RoguelikeTabId, label: '✨ Ascension'},
        {id: 'unlocks' as RoguelikeTabId, label: '🔓 Unlocks'},
        {id: 'stats' as RoguelikeTabId, label: '📊 Stats'},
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
    activeHubTutorialId(): MechanicTutorialId | undefined {
      const p = this.selectedProfile;
      if (!p) {
        return undefined;
      }
      const seen = new Set<MechanicTutorialId>(p.seenTutorials ?? []);
      const protocolsUnlocked = computeAscensionEffects(p.ascensionTree?.unlockedNodes ?? []).missionProtocolsUnlocked;
      if (this.activeTab === 'play' && protocolsUnlocked && (p.discoveredProtocols?.length ?? 0) > 0 && !seen.has('mission_protocols')) {
        return 'mission_protocols';
      }
      if ((this.activeTab === 'cards' || this.showUpgradeQueue) && p.cardProgress.length > 0 && !seen.has('card_upgrades')) {
        return 'card_upgrades';
      }
      if (this.activeTab === 'ascension' && !seen.has('ascension')) {
        return 'ascension';
      }
      return undefined;
    },
  },
  async mounted() {
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport !== null) {
      this.previousViewport = viewport.getAttribute('content') ?? '';
      viewport.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
    }

    this.authUser = await waitForAuthReady();
    let lastUid = this.authUser?.uid ?? null;
    this.unsubscribeAuth = subscribeAuthState((user) => {
      const nextUid = user?.uid ?? null;
      this.authUser = user;
      if (nextUid !== lastUid) {
        lastUid = nextUid;
        this.selectedProfile = null;
        this.settings = null;
        this.showUpgradeQueue = false;
        void this.loadProfiles();
      }
    });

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
  beforeUnmount() {
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
    if (this.previousViewport !== null) {
      document.querySelector('meta[name="viewport"]')?.setAttribute('content', this.previousViewport);
      this.previousViewport = null;
    }
  },
  methods: {
    onHubTutorialDismissed(id: MechanicTutorialId): void {
      if (!this.selectedProfile) {
        return;
      }
      const seen = new Set<MechanicTutorialId>(this.selectedProfile.seenTutorials ?? []);
      seen.add(id);
      this.selectedProfile.seenTutorials = Array.from(seen);
    },
    onHubTutorialDismissedAll(): void {
      if (!this.selectedProfile) {
        return;
      }
      this.selectedProfile.seenTutorials = [...ALL_MECHANIC_TUTORIAL_IDS];
    },
    showNotice(message: string): void {
      this.statusNotice = message;
    },
    async handleGoogleSignIn(): Promise<void> {
      this.authBusy = true;
      this.statusNotice = '';
      try {
        const result = await signInWithGoogle();
        if (result.user) {
          this.authUser = result.user;
          this.showExternalBrowserSignIn = false;
          await this.loadProfiles();
        } else if (result.errorMessage) {
          if (result.needsExternalBrowser) {
            this.showExternalBrowserSignIn = true;
            this.showNotice('Pop-up sign-in was blocked. Use "Open in Browser to Sign In" to continue.');
          } else {
            this.showNotice('Sign-in failed: ' + result.errorMessage);
          }
        }
      } finally {
        this.authBusy = false;
      }
    },
    async handleSignOut(): Promise<void> {
      await signOutGoogle();
      this.authUser = null;
      this.clearProfile();
    },
    profileLevel(profile: ProfileSummary): number {
      return getLevel(profile.totalXP || 0);
    },
    cardTypeFor(cardName: string): CardType {
      return getCard(cardName as CardName)?.type ?? CardType.ACTIVE;
    },
    tabBadge(tabId: RoguelikeTabId): string {
      if (!this.selectedProfile) {
        return '';
      }
      if (tabId === 'upgrades' && this.availablePoints > 0) {
        return String(this.availablePoints);
      }
      if (tabId === 'cards' && this.upgradeQueueCards.length > 0) {
        return String(this.upgradeQueueCards.length);
      }
      if (tabId === 'ascension') {
        const ap = getAvailableAscensionPoints(this.selectedProfile);
        if (ap > 0) {
          return `${ap} AP`;
        }
        if (canAscend(this.selectedProfile)) {
          return 'READY';
        }
      }
      return '';
    },
    async loadProfiles(): Promise<void> {
      try {
        const res = await roguelikeFetch('/api/roguelike/profiles');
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
        const res = await roguelikeFetch('/api/roguelike/profiles', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            name,
            skipTutorials: this.newProfileSkipTutorials,
            progressionSpeed: this.newProfileSpeed,
          }),
        });
        if (res.ok) {
          const created: RoguelikeProfile = await res.json();
          this.profiles.push(toProfileSummary(created));
          this.newProfileName = '';
          this.newProfileSkipTutorials = false;
          this.newProfileSpeed = 1;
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
        const res = await roguelikeFetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id) + '&action=delete', {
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
      let loaded: RoguelikeProfile;
      try {
        const res = await roguelikeFetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id));
        if (!res.ok) {
          this.showNotice('Failed to load profile.');
          return;
        }
        loaded = await res.json();
        this.selectedProfile = loaded;
      } catch (e) {
        console.error('Failed to load profile:', e);
        this.showNotice('Failed to load profile.');
        return;
      }
      this.maybeShowUpgradeQueue();
      window.history.replaceState(
        null,
        '',
        `${paths.ROGUELIKE}?id=${encodeURIComponent(loaded.id)}`,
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
        const res = await roguelikeFetch('/api/roguelike/settings?id=' + encodeURIComponent(profileId));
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
        const res = await roguelikeFetch('/api/roguelike/upgrade', {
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
        const res = await roguelikeFetch('/api/roguelike/ascension', {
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
        const res = await roguelikeFetch('/api/roguelike/ascend', {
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
        const res = await roguelikeFetch('/api/roguelike/card-upgrade', {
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
    async autoUpgradeCards(strategy: string, cardNames: string[], fromQueue: boolean): Promise<void> {
      if (!this.selectedProfile || cardNames.length === 0) {
        return;
      }
      try {
        const res = await roguelikeFetch('/api/roguelike/card-upgrade', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            profileId: this.selectedProfile.id,
            mode: 'auto_all',
            strategy,
            cardNames,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.profile) {
            this.selectedProfile = data.profile;
          }
          const ranks = Number(data.ranksPurchased ?? 0);
          const cardsCount = Number(data.cardsUpgraded ?? 0);
          if (ranks > 0) {
            this.showNotice(`Auto-upgraded ${ranks} rank${ranks === 1 ? '' : 's'} across ${cardsCount} card${cardsCount === 1 ? '' : 's'}.`);
          } else {
            this.showNotice('No eligible upgrades could be purchased with the selected target.');
          }
          if (fromQueue && this.upgradeQueueCards.length === 0) {
            this.finishCardUpgradeQueue();
          }
        } else {
          this.showNotice('Auto-upgrade failed: ' + await res.text());
        }
      } catch (e) {
        console.error('Failed to auto-upgrade cards:', e);
        this.showNotice('Failed to auto-upgrade cards.');
      }
    },
    async setBanState(cardName: string, action: 'ban' | 'unban'): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      try {
        const res = await roguelikeFetch('/api/roguelike/ban', {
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
    async startRun(payload?: string | {seed?: string; debugEvents?: boolean; protocols?: string[]}): Promise<void> {
      if (!this.selectedProfile) {
        return;
      }
      const seed = typeof payload === 'string' ? payload : payload?.seed;
      const debugEvents = typeof payload === 'object' && payload !== null ? Boolean(payload.debugEvents) : false;
      const protocols = typeof payload === 'object' && payload !== null && Array.isArray(payload.protocols) ? payload.protocols : [];
      try {
        const res = await roguelikeFetch('/api/roguelike/start', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: this.selectedProfile.id, seed, debugEvents, protocols}),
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
  width: 100%;
  overflow-x: hidden;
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
  margin-bottom: 12px;
}

.rl-hub__create-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 24px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(244, 164, 96, 0.25);
}

.rl-hub__option-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.rl-hub__option-label {
  font-size: 13px;
  font-weight: 700;
  color: #f4a460;
}

.rl-hub__speed-group {
  display: inline-flex;
  gap: 6px;
}

.rl-hub__speed-btn {
  padding: 5px 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.06);
  color: #ddd;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.rl-hub__speed-btn--active {
  background: rgba(244, 164, 96, 0.28);
  border-color: #f4a460;
  color: #fff3e0;
  box-shadow: 0 0 10px rgba(244, 164, 96, 0.35);
}

.rl-hub__option-hint {
  font-size: 12px;
  color: #94a3b8;
}

.rl-hub__checkbox-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #e2e8f0;
  cursor: pointer;
  user-select: none;
}

.rl-hub__speed-pill {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.5);
  color: #bae6fd;
  vertical-align: middle;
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 18px;
  border: none;
  border-radius: 6px 6px 0 0;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  transition: background 0.14s ease, color 0.14s ease;
}

.rl-hub__tab:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}

.rl-hub__tab--active {
  background: #f4a460;
  color: #0b1120;
  font-weight: 800;
}

.rl-hub__tab-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(34, 197, 94, 0.25);
  color: #86efac;
  border: 1px solid rgba(74, 222, 128, 0.55);
}

.rl-hub__tab--active .rl-hub__tab-badge {
  background: rgba(0, 0, 0, 0.22);
  color: #0b1120;
  border-color: rgba(0, 0, 0, 0.35);
}

.rl-hub__tab-badge--ascension {
  background: rgba(168, 85, 247, 0.28);
  color: #e9d5ff;
  border-color: rgba(192, 132, 252, 0.6);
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

.rl-hub__top-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.rl-hub__auth-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.rl-hub__auth-badge {
  font-size: 13px;
  color: #cfe8ff;
  background: rgba(66, 133, 244, 0.2);
  border: 1px solid rgba(66, 133, 244, 0.45);
  border-radius: 999px;
  padding: 5px 12px;
}

.rl-hub__google-btn {
  padding: 7px 14px;
  background: #fff;
  color: #1f1f1f;
  border: 1px solid #dadce0;
  border-radius: 4px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
}

.rl-hub__google-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.rl-hub__open-browser-link {
  color: #8ab4f8;
  font-size: 13px;
  text-decoration: underline;
}

.rl-hub__active-pill {
  display: inline-block;
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(125, 221, 125, 0.2);
  border: 1px solid #7d7;
  color: #7d7;
  font-size: 11px;
  font-weight: 600;
  vertical-align: middle;
}

.rl-hub__resume-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: rgba(125, 221, 125, 0.14);
  border: 1px solid rgba(125, 221, 125, 0.5);
  border-radius: 8px;
  color: #e6ffe6;
}

.rl-hub__resume-link {
  text-decoration: none;
  display: inline-block;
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
