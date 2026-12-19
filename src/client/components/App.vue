<template>
  <div :class="'topmost-'+screen">
    <section>
      <dialog id="alert-dialog" class="alert-dialog">
        <form method="dialog">
          <p id="alert-title" class="title" v-i18n>Error with input</p>
          <p id="alert-dialog-message"></p>
          <menu class="dialog-menu centered-content">
            <button id="alert-dialog-button" class="btn btn-lg btn-primary">OK</button>
          </menu>
        </form>
      </dialog>
    </section>
    <div class="main-container">
      <StartScreen v-if="screen === 'start-screen'"/>
      <CreateGameForm
        v-else-if="screen === 'create-game-form'"
      />
      <LoadGameForm v-else-if="screen === 'load'"/>
      <GameHome
        v-else-if="screen === 'game-home' && game !== undefined"
        :game="game"
      />
      <PlayerHome
        v-else-if="screen === 'player-home' && playerView !== undefined"
        :player-view="playerView"
        :key="playerkey"
      />
      <SpectatorHome
        v-else-if="screen === 'spectator-home' && spectator !== undefined"
        :spectator="spectator"
        :key="'spectator-' + playerkey"
      />
      <GameEnd
        v-else-if="screen === 'the-end'"
        :player-view="playerView"
        :spectator="spectator"
      />
      <GamesOverview
        v-else-if="screen === 'games-overview'"
      />
      <CardList v-else-if="screen === 'cards'"/>
      <AdminHome v-else-if="screen === 'admin'"/>
      <LoginHome v-else-if="screen === 'login-home'"/>
      <Help v-else-if="screen === 'help'"/>
      <div v-else-if="screen === 'roguelike'" style="background: #1a1a2e; padding: 40px; min-height: 100vh; color: white;">
        <h1 style="font-size: 36px; margin-bottom: 10px;">Terraforming Mars</h1>
        
        <!-- Profile Selection -->
        <div v-if="!roguelikeSelectedProfile">
          <p style="color: #aaa; margin-bottom: 30px;">Solo roguelike with persistent progression</p>
          
          <div style="margin-bottom: 30px;">
            <input v-model="roguelikeNewName" placeholder="New profile name" style="padding: 12px; font-size: 16px; border-radius: 4px; border: 1px solid #555; background: #333; color: white; width: 300px;"/>
            <button @click="createRoguelikeProfile" style="padding: 12px 24px; margin-left: 10px; background: #f4a460; color: #000; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Create Profile</button>
          </div>
          
          <div v-if="roguelikeProfiles.length > 0">
            <h3 style="color: #f4a460; margin-bottom: 15px;">Select Profile</h3>
            <div v-for="p in roguelikeProfiles" :key="p.id" @click="selectRoguelikeProfile(p)" style="display: flex; align-items: center; justify-content: space-between; padding: 20px; border: 1px solid #444; margin: 10px 0; border-radius: 8px; background: rgba(255,255,255,0.05); cursor: pointer;" onmouseover="this.style.borderColor='#f4a460'" onmouseout="this.style.borderColor='#444'">
              <div>
                <div style="font-size: 20px; font-weight: bold;">{{ p.name }}</div>
                <div style="color: #aaa; margin-top: 5px;">Level {{ roguelikeLevel(p) }} | {{ p.totalXP }} XP | {{ p.ascensionNodes || 0 }} ascensions | {{ p.stats?.totalWins || 0 }}/{{ p.stats?.totalRuns || 0 }} wins</div>
              </div>
              <button @click.stop="deleteRoguelikeProfile(p)" style="padding: 8px 14px; background: transparent; border: 1px solid #a33; color: #e88; border-radius: 4px; cursor: pointer; font-weight: bold; flex-shrink: 0; margin-left: 15px;" onmouseover="this.style.background='#a33'; this.style.color='#fff';" onmouseout="this.style.background='transparent'; this.style.color='#e88';">Delete</button>
            </div>
          </div>
        </div>
        
        <!-- Profile Dashboard -->
        <div v-else>
          <div v-if="roguelikeShowUpgradeQueue && roguelikeUpgradeQueueCards.length > 0">
            <div style="margin-bottom: 16px;">
              <span style="font-size: 24px; font-weight: bold;">{{ roguelikeSelectedProfile.name }}</span>
            </div>
            <RoguelikeCardUpgradeQueue
              :cards="roguelikeUpgradeQueueCards"
              @buy="buyCardUpgradeFromQueue"
              @skip="skipCardUpgrade"
              @skip-all="finishCardUpgradeQueue"
            />
          </div>

          <template v-else>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <div>
              <span style="font-size: 24px; font-weight: bold;">{{ roguelikeSelectedProfile.name }}</span>
              <button @click="clearRoguelikeProfile" style="margin-left: 15px; padding: 5px 10px; background: transparent; border: 1px solid #666; color: #aaa; border-radius: 4px; cursor: pointer;">Change Profile</button>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 24px; color: #f4a460;">Level {{ roguelikeLevelProgress().level }}</div>
              <div style="color: #7d7;">{{ roguelikeAvailablePoints }} upgrade point(s) available</div>
              <div style="color: #aaa; font-size: 13px; margin-top: 2px;">
                {{ roguelikeLevelProgress().xpIntoCurrentLevel }} / {{ roguelikeLevelProgress().xpForNextLevel }} XP to next level
                ({{ roguelikeSelectedProfile.totalXP }} total)
              </div>
              <div style="width: 180px; height: 6px; background: #333; border-radius: 3px; margin-top: 4px; margin-left: auto; overflow: hidden;">
                <div :style="'height: 100%; background: #f4a460; width: ' + Math.min(100, Math.round(100 * roguelikeLevelProgress().xpIntoCurrentLevel / roguelikeLevelProgress().xpForNextLevel)) + '%;'"></div>
              </div>
            </div>
          </div>
          
          <!-- Tabs -->
          <div style="display: flex; gap: 5px; margin-bottom: 20px; border-bottom: 1px solid #444; padding-bottom: 10px;">
            <button @click="roguelikeTab = 'play'" :style="'padding: 10px 20px; border: none; border-radius: 4px 4px 0 0; cursor: pointer;' + (roguelikeTab === 'play' ? 'background: #f4a460; color: #000;' : 'background: #333; color: #aaa;')">Play</button>
            <button @click="roguelikeTab = 'upgrades'" :style="'padding: 10px 20px; border: none; border-radius: 4px 4px 0 0; cursor: pointer;' + (roguelikeTab === 'upgrades' ? 'background: #f4a460; color: #000;' : 'background: #333; color: #aaa;')">Upgrades</button>
            <button @click="roguelikeTab = 'cards'" :style="'padding: 10px 20px; border: none; border-radius: 4px 4px 0 0; cursor: pointer;' + (roguelikeTab === 'cards' ? 'background: #f4a460; color: #000;' : 'background: #333; color: #aaa;')">Cards</button>
            <button @click="roguelikeTab = 'ascension'" :style="'padding: 10px 20px; border: none; border-radius: 4px 4px 0 0; cursor: pointer;' + (roguelikeTab === 'ascension' ? 'background: #f4a460; color: #000;' : 'background: #333; color: #aaa;')">Ascension</button>
            <button @click="roguelikeTab = 'stats'" :style="'padding: 10px 20px; border: none; border-radius: 4px 4px 0 0; cursor: pointer;' + (roguelikeTab === 'stats' ? 'background: #f4a460; color: #000;' : 'background: #333; color: #aaa;')">Stats</button>
          </div>

          <!-- Play Tab -->
          <div v-if="roguelikeTab === 'play'" style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 8px;">
            <RoguelikePlayTab
              :settings="roguelikeSettings"
              :totalStartingTR="roguelikeTotalStartingTR"
              :totalStartingCards="roguelikeTotalStartingCards"
              :masteredCount="roguelikeMasteredCount"
              :upgradesUnlocked="roguelikeUnlockedNodes.size"
              :ascensionNodesUnlocked="roguelikeAscensionUnlockedNodes.size"
              @start="startRoguelikeRun"
            />
          </div>
          
          <!-- Upgrades Tab -->
          <div v-if="roguelikeTab === 'upgrades'" style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 8px;">
            <h3 style="color: #f4a460; margin-bottom: 8px;">Upgrade Tree</h3>
            <p style="color: #aaa; margin-bottom: 20px;">You earn <strong>1 upgrade point</strong> per profile level. Spend points below. You have <strong style="color: #7d7;">{{ roguelikeAvailablePoints }}</strong> point(s) available.</p>
            <UpgradeTreeView
              :unlocked-node-ids="roguelikeSelectedProfile.upgradeTree?.unlockedNodes || []"
              :available-points="roguelikeAvailablePoints"
              :profile-level="roguelikeLevel()"
              @unlock="unlockRoguelikeNode"
            />
          </div>
          
          <!-- Cards Tab -->
          <div v-if="roguelikeTab === 'cards'" style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 8px;">
            <h3 style="color: #f4a460; margin-bottom: 12px;">Card Progress &amp; Upgrades</h3>
            <p style="color: #aaa; margin-bottom: 16px;">Each card levels up by being played. Every level grants <strong>1 upgrade point on that card only</strong> (separate from profile upgrade points on the Upgrades tab).</p>

            <!-- Ban management -->
            <div v-if="banSlots > 0 || selfBannedCards.length > 0" style="margin-bottom: 20px; padding: 14px; background: rgba(255,255,255,0.05); border-radius: 6px;">
              <!-- Permanently banned via each card's own "Ban Card" upgrade -->
              <div v-if="selfBannedCards.length > 0" style="margin-bottom: 14px;">
                <div style="color: #f4a460; font-weight: bold;">Permanently Banned ({{ selfBannedCards.length }})</div>
                <p style="color: #888; font-size: 12px; margin: 4px 0 8px;">Banned via each card's own "Ban Card" upgrade. These do not use a wildcard slot and stay banned until ascension.</p>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                  <span v-for="name in selfBannedCards" :key="name" style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(200,60,60,0.25); border: 1px solid #a44; border-radius: 14px; font-size: 12px;">
                    ⛔ {{ name }}
                  </span>
                </div>
              </div>

              <!-- Wildcard ban slots: ban any card -->
              <div v-if="banSlots > 0">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                  <div style="color: #f4a460; font-weight: bold;">Wildcard Ban Slots ({{ wildcardBannedCards.length }}/{{ banSlots }})</div>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <label style="color: #aaa; font-size: 13px;">Ban any card:</label>
                    <input
                      list="rogue-ban-card-list"
                      v-model="banDropdownSelection"
                      @keyup.enter="banCardFromInput"
                      :disabled="wildcardBannedCards.length >= banSlots"
                      :placeholder="wildcardBannedCards.length >= banSlots ? 'All slots used' : 'Type to search cards…'"
                      style="padding: 6px 10px; background: #222; color: white; border: 1px solid #555; border-radius: 4px; min-width: 220px;"/>
                    <datalist id="rogue-ban-card-list">
                      <option v-for="name in bannableCardOptions" :key="name" :value="name"></option>
                    </datalist>
                    <button
                      @click="banCardFromInput"
                      :disabled="wildcardBannedCards.length >= banSlots || !banDropdownSelection"
                      :style="'padding: 6px 14px; border: none; border-radius: 4px; font-weight: bold; ' + (wildcardBannedCards.length >= banSlots || !banDropdownSelection ? 'background: #444; color: #777; cursor: not-allowed;' : 'background: #f4a460; color: #000; cursor: pointer;')">Ban</button>
                  </div>
                </div>
                <div v-if="wildcardBannedCards.length > 0" style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px;">
                  <span v-for="name in wildcardBannedCards" :key="name" style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(200,60,60,0.25); border: 1px solid #a44; border-radius: 14px; font-size: 12px;">
                    {{ name }}
                    <button @click="unbanCard(name)" :title="'Unban ' + name" style="background: none; border: none; color: #f88; cursor: pointer; font-size: 14px; line-height: 1; padding: 0;">×</button>
                  </span>
                </div>
                <p v-else style="color: #666; font-size: 12px; margin-top: 10px;">No wildcard bans. Use a slot to ban any card from your runs, or buy a card's "Ban Card" upgrade below to ban it permanently without a slot.</p>
              </div>
            </div>

            <template v-if="(roguelikeSelectedProfile.cardProgress || []).length > 0">
              <!-- Search and sort -->
              <div style="margin-bottom: 14px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                <input
                  v-model="cardSearch"
                  placeholder="Search cards…"
                  style="padding: 8px 12px; width: 100%; max-width: 280px; background: #222; color: white; border: 1px solid #555; border-radius: 4px;"/>
                <label style="display: flex; align-items: center; gap: 6px; color: #aaa; font-size: 13px;">
                  Type
                  <select v-model="cardTypeFilter" style="padding: 7px 10px; background: #222; color: white; border: 1px solid #555; border-radius: 4px;">
                    <option value="all">All</option>
                    <option value="project">Project</option>
                    <option value="corporation">Corporation</option>
                    <option value="prelude">Prelude</option>
                  </select>
                </label>
                <label style="display: flex; align-items: center; gap: 6px; color: #aaa; font-size: 13px;">
                  Sort
                  <select v-model="cardLevelSort" style="padding: 7px 10px; background: #222; color: white; border: 1px solid #555; border-radius: 4px;">
                    <option value="default">Upgrade points</option>
                    <option value="level_desc">Most levels</option>
                    <option value="level_asc">Least levels</option>
                  </select>
                </label>
              </div>

              <!-- Active cards (cards with upgrade points available float to the top) -->
              <div v-if="activeCardProgress.length > 0" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; align-items: start;">
                <div v-for="entry in activeCardProgress" :key="entry.cardName" :style="'display: flex; flex-direction: column; gap: 10px; padding: 14px; background: rgba(255,255,255,0.05); border-radius: 6px; border-left: 4px solid ' + (cardAvailablePoints(entry.progress, entry.cardName) > 0 ? '#7d7' : (entry.progress.mastered ? '#f4a460' : '#4a4')) + ';'">
                  <!-- Card art -->
                  <div style="align-self: center;">
                    <Card :card="cardArt(entry.cardName)" />
                  </div>

                  <!-- Details / upgrades (below the card) -->
                  <div style="min-width: 0;">
                    <div style="color: #aaa; font-size: 12px;">
                      Level {{ cardLevel(entry.progress) }} | Played {{ entry.progress.timesPlayed }}x
                      <span> | {{ cardPlaysToNext(entry.progress) }} play(s) to next level</span>
                      <span v-if="entry.progress.mastered" style="color: #f4a460; font-size: 11px; margin-left: 6px;">★ MASTERED</span>
                    </div>
                    <div :style="'font-size: 13px; margin: 6px 0; font-weight: bold; color: ' + (cardAvailablePoints(entry.progress, entry.cardName) > 0 ? '#7d7' : '#666') + ';'">
                      {{ cardAvailablePoints(entry.progress, entry.cardName) }} upgrade point(s) available
                    </div>

                    <!-- Upgrade pool -->
                    <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
                      <div v-for="def in cardUpgradeDefsFor(entry.cardName)" :key="def.id" style="display: flex; flex-direction: column; gap: 3px; font-size: 12px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                          <div>
                            <span :style="cardUpgradeRanks(entry.progress, def.id) > 0 ? 'color:#7d7;' : 'color:#ccc;'">{{ def.name }}</span>
                            <span style="color: #888;"> ({{ cardUpgradeRanks(entry.progress, def.id) }}/{{ cardUpgradeMaxRank(def, entry.cardName) }})</span>
                            <span style="color: #666;"> · {{ def.pointCost }}pt</span>
                            <span style="color: #666;" :title="def.description"> · {{ def.description }}</span>
                          </div>
                          <button
                            :disabled="!cardCanBuy(entry.progress, def, entry.cardName)"
                            @click="buyCardUpgrade(entry.cardName, def.id)"
                            :style="'flex-shrink: 0; padding: 3px 10px; border: none; border-radius: 3px; font-size: 11px; ' + (cardCanBuy(entry.progress, def, entry.cardName) ? 'background: #f4a460; color: #000; cursor: pointer;' : 'background: #444; color: #777; cursor: not-allowed;')">
                            {{ cardUpgradeRanks(entry.progress, def.id) >= cardUpgradeMaxRank(def, entry.cardName) ? 'Maxed' : 'Buy' }}
                          </button>
                        </div>
                        <div v-if="cardUpgradeLockReason(entry.progress, def, entry.cardName)" style="color: #c88; font-size: 11px; padding-left: 2px;">
                          {{ cardUpgradeLockReason(entry.progress, def, entry.cardName) }}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <p v-else style="color: #666; margin-top: 12px;">No matching cards.</p>

              <!-- Banned cards (collapsed at the bottom) -->
              <details v-if="bannedCardProgress.length > 0" style="margin-top: 24px;">
                <summary style="cursor: pointer; color: #f88; font-weight: bold; padding: 8px 0; user-select: none;">⛔ Banned cards ({{ bannedCardProgress.length }})</summary>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; margin-top: 12px; align-items: start;">
                  <div v-for="entry in bannedCardProgress" :key="entry.cardName" style="display: flex; flex-direction: column; gap: 10px; padding: 14px; background: rgba(255,255,255,0.05); border-radius: 6px; border-left: 4px solid #a44; opacity: 0.85;">
                    <!-- Card art -->
                    <div style="align-self: center;">
                      <Card :card="cardArt(entry.cardName)" />
                    </div>

                    <!-- Details / upgrades (below the card) -->
                    <div style="min-width: 0;">
                      <div style="color: #aaa; font-size: 12px;">
                        Level {{ cardLevel(entry.progress) }} | Played {{ entry.progress.timesPlayed }}x
                        <span> | {{ cardPlaysToNext(entry.progress) }} play(s) to next level</span>
                        <span v-if="entry.progress.mastered" style="color: #f4a460; font-size: 11px; margin-left: 6px;">★ MASTERED</span>
                      </div>
                      <div style="color: #f88; font-size: 12px; margin-top: 2px;">
                        {{ entry.progress.canBan ? '⛔ Permanently banned (Ban Card upgrade)' : '⛔ Banned (wildcard slot)' }}
                      </div>
                      <div :style="'font-size: 13px; margin: 6px 0; font-weight: bold; color: ' + (cardAvailablePoints(entry.progress, entry.cardName) > 0 ? '#7d7' : '#666') + ';'">
                        {{ cardAvailablePoints(entry.progress, entry.cardName) }} upgrade point(s) available
                      </div>

                      <!-- Upgrade pool -->
                      <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 6px;">
                        <div v-for="def in cardUpgradeDefsFor(entry.cardName)" :key="def.id" style="display: flex; flex-direction: column; gap: 3px; font-size: 12px;">
                          <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                            <div>
                              <span :style="cardUpgradeRanks(entry.progress, def.id) > 0 ? 'color:#7d7;' : 'color:#ccc;'">{{ def.name }}</span>
                              <span style="color: #888;"> ({{ cardUpgradeRanks(entry.progress, def.id) }}/{{ cardUpgradeMaxRank(def, entry.cardName) }})</span>
                              <span style="color: #666;"> · {{ def.pointCost }}pt</span>
                              <span style="color: #666;" :title="def.description"> · {{ def.description }}</span>
                            </div>
                            <button
                              :disabled="!cardCanBuy(entry.progress, def, entry.cardName)"
                              @click="buyCardUpgrade(entry.cardName, def.id)"
                              :style="'flex-shrink: 0; padding: 3px 10px; border: none; border-radius: 3px; font-size: 11px; ' + (cardCanBuy(entry.progress, def, entry.cardName) ? 'background: #f4a460; color: #000; cursor: pointer;' : 'background: #444; color: #777; cursor: not-allowed;')">
                              {{ cardUpgradeRanks(entry.progress, def.id) >= cardUpgradeMaxRank(def, entry.cardName) ? 'Maxed' : 'Buy' }}
                            </button>
                          </div>
                          <div v-if="cardUpgradeLockReason(entry.progress, def, entry.cardName)" style="color: #c88; font-size: 11px; padding-left: 2px;">
                            {{ cardUpgradeLockReason(entry.progress, def, entry.cardName) }}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </details>
            </template>
            <p v-else style="color: #666; margin-top: 20px;">No card progress yet. Play some games!</p>
          </div>
          
          <!-- Ascension Tab -->
          <div v-if="roguelikeTab === 'ascension'" style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 8px;">
            <h3 style="color: #f4a460; margin-bottom: 16px;">Ascension Tree</h3>

            <div style="margin-bottom: 20px; padding: 16px; background: rgba(140,200,255,0.08); border: 1px solid rgba(140,200,255,0.35); border-radius: 8px;">
              <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 12px; margin-bottom: 10px;">
                <div style="color: #c9f; font-weight: bold; font-size: 15px;">Ascension Point Progress</div>
                <div style="color: #aaa; font-size: 13px;">
                  {{ roguelikeAscensionProgress().earned }} point(s) earned this cycle
                  <span v-if="roguelikePendingAscensionPoints() >= 1"> · bank when you Ascend</span>
                </div>
              </div>
              <div style="display: flex; justify-content: space-between; color: #aaa; font-size: 13px; margin-bottom: 6px;">
                <span>{{ roguelikeAscensionProgress().xpIntoCurrent }} / {{ roguelikeAscensionProgress().xpForNext }} cycle XP</span>
                <span style="color: #c9f; font-weight: 600;">{{ roguelikeAscensionProgress().xpToNext }} XP to next point</span>
              </div>
              <div style="width: 100%; height: 10px; background: #333; border-radius: 5px; overflow: hidden;">
                <div :style="'height: 100%; background: linear-gradient(90deg, #6ab7ff, #c9f); width: ' + ascensionPointProgressPercent() + '%;'"></div>
              </div>
              <div style="color: #888; font-size: 12px; margin-top: 8px;">
                Point {{ roguelikeAscensionProgress().earned + 1 }} costs {{ roguelikeAscensionProgress().xpForNext }} cycle XP
                (each point costs more than the last, starting at 1000).
                Cycle XP is profile XP gained since your last ascension ({{ roguelikeAscensionProgress().totalXP }} this cycle).
              </div>
            </div>

            <!-- Locked state: never unlocked ascension -->
            <div v-if="!roguelikeAscensionTreeAvailable()" style="padding: 20px; background: rgba(0,0,0,0.3); border: 2px dashed #555; border-radius: 8px; color: #aaa;">
              🔒 Ascension is locked. Buy the <strong style="color: #f4a460;">Ascension Protocol</strong> node in the Upgrades tab to unlock this tree.
            </div>

            <!-- Available: ascension tree (spendable even when Ascension Protocol is reset) -->
            <div v-else>
              <p style="color: #aaa; margin-bottom: 8px;">
                Ascension points are earned by <strong style="color: #c9f;">ascending</strong>. Ascending converts the XP
                you've accumulated this cycle into permanent points and resets the rest of your profile (XP, upgrade tree,
                banned cards and per-card progress). Your ascension tree and lifetime stats are kept.
                Spend points on permanent buffs and difficulty modifiers (difficulty nodes increase your XP multiplier).
                When you ascend, the ascension points earned that cycle are compared to your record; your best single
                ascend haul grants a permanent XP multiplier on future runs (pending points this cycle do not count until you ascend).
              </p>
              <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 16px; flex-wrap: wrap;">
                <div style="color: #c9f; font-weight: bold;">{{ roguelikeAvailableAscensionPoints }} ascension point(s) available</div>
                <div style="color: #aaa; font-size: 13px;">Ascensions: {{ roguelikeSelectedProfile.ascensionCount || 0 }}</div>
                <div style="color: #8cf;">Current run XP multiplier: x{{ roguelikeRunXPMultiplier().toFixed(2) }}</div>
                <div v-if="roguelikeHighestAscensionPointsRecord() > 0" style="color: #aaa; font-size: 13px;">
                  Best ascension record: {{ roguelikeHighestAscensionPointsRecord() }} pt(s)
                  (x{{ roguelikeHighestAscensionRecordXPMultiplier().toFixed(2) }} XP)
                </div>
                <div v-if="roguelikePendingAscensionPoints() > roguelikeHighestAscensionPointsRecord()" style="color: #7d7; font-size: 13px;">
                  This cycle: {{ roguelikePendingAscensionPoints() }} pt(s) pending — new record if you ascend now
                </div>
              </div>
              <!-- Ascend action -->
              <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px; padding: 14px 16px; background: rgba(140,200,255,0.08); border: 1px solid #c9f; border-radius: 8px; flex-wrap: wrap;">
                <button @click="ascendRoguelike" :disabled="!roguelikeCanAscend()" :style="'padding: 10px 22px; border: none; border-radius: 4px; font-weight: bold; ' + (roguelikeCanAscend() ? 'background: #c9f; color: #000; cursor: pointer;' : 'background: #444; color: #888; cursor: not-allowed;')">Ascend</button>
                <div v-if="!roguelikeAscensionUnlocked()" style="color: #f4a460; font-size: 13px;">
                  🔒 Buy the <strong>Ascension Protocol</strong> upgrade again (Upgrades tab) to ascend.
                </div>
                <div v-else-if="roguelikePendingAscensionPoints() >= 1" style="color: #c9f;">
                  Ascending now banks <strong>{{ roguelikePendingAscensionPoints() }}</strong> ascension point(s).
                </div>
                <div v-else style="color: #aaa; font-size: 13px;">
                  Earn at least 1 ascension point this cycle before you can ascend.
                </div>
              </div>

              <AscensionTreeView
                :unlocked-node-ids="roguelikeSelectedProfile.ascensionTree?.unlockedNodes || []"
                :available-points="roguelikeAvailableAscensionPoints"
                @unlock="unlockRoguelikeAscensionNode"
              />
            </div>
          </div>
          
          <!-- Stats Tab -->
          <div v-if="roguelikeTab === 'stats'" style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 8px;">
            <div style="display: flex; gap: 24px; margin-bottom: 18px; flex-wrap: wrap;">
              <div><span style="color: #aaa;">Ascensions:</span> <strong style="color: #c9f;">{{ roguelikeSelectedProfile.ascensionCount || 0 }}</strong></div>
              <div><span style="color: #aaa;">Ascension Points:</span> <strong style="color: #c9f;">{{ roguelikeSelectedProfile.ascensionPoints || 0 }}</strong> earned ({{ roguelikeAvailableAscensionPoints }} available)</div>
            </div>

            <h3 style="color: #c9f; margin-bottom: 14px;">Current Ascension Stats</h3>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 28px;">
              <div><span style="color: #aaa;">Runs:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalRuns || 0 }}</div>
              <div><span style="color: #aaa;">Wins:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalWins || 0 }}</div>
              <div><span style="color: #aaa;">Losses:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalLosses || 0 }}</div>
              <div><span style="color: #aaa;">Win Streak:</span> {{ roguelikeSelectedProfile.ascensionStats?.currentWinStreak || 0 }} (best {{ roguelikeSelectedProfile.ascensionStats?.longestWinStreak || 0 }})</div>
              <div><span style="color: #aaa;">Current XP:</span> {{ roguelikeSelectedProfile.totalXP || 0 }}</div>
              <div><span style="color: #aaa;">Cards Played:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalCardsPlayed || 0 }}</div>
              <div><span style="color: #aaa;">Tiles Placed:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalTilesPlaced || 0 }}</div>
              <div><span style="color: #aaa;">Total VP:</span> {{ roguelikeSelectedProfile.ascensionStats?.totalVP || 0 }}</div>
              <div><span style="color: #aaa;">Highest VP:</span> {{ roguelikeSelectedProfile.ascensionStats?.highestVP || 0 }}</div>
            </div>

            <h3 style="color: #f4a460; margin-bottom: 14px;">Full Game Stats (Lifetime)</h3>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
              <div><span style="color: #aaa;">Total Runs:</span> {{ roguelikeSelectedProfile.stats?.totalRuns || 0 }}</div>
              <div><span style="color: #aaa;">Wins:</span> {{ roguelikeSelectedProfile.stats?.totalWins || 0 }}</div>
              <div><span style="color: #aaa;">Losses:</span> {{ roguelikeSelectedProfile.stats?.totalLosses || 0 }}</div>
              <div><span style="color: #aaa;">Win Streak:</span> {{ roguelikeSelectedProfile.stats?.currentWinStreak || 0 }} (best {{ roguelikeSelectedProfile.stats?.longestWinStreak || 0 }})</div>
              <div><span style="color: #aaa;">Cards Played:</span> {{ roguelikeSelectedProfile.stats?.totalCardsPlayed || 0 }}</div>
              <div><span style="color: #aaa;">Tiles Placed:</span> {{ roguelikeSelectedProfile.stats?.totalTilesPlaced || 0 }}</div>
              <div><span style="color: #aaa;">Total VP:</span> {{ roguelikeSelectedProfile.stats?.totalVP || 0 }}</div>
              <div><span style="color: #aaa;">Highest VP:</span> {{ roguelikeSelectedProfile.stats?.highestVP || 0 }}</div>
            </div>
          </div>
          </template>
        </div>
      </div>
    </div>
    <div class="notice" v-i18n>
      Not affiliated with FryxGames, Asmodee Digital or Steam in any way.
    </div>
  </div>
</template>

<script lang="ts">
import {defineAsyncComponent, defineComponent} from 'vue';
import * as constants from '@/common/constants';

const AdminHome = defineAsyncComponent(() => import(/* webpackChunkName: "admin" */ '@/client/components/admin/AdminHome.vue'));
const CardList = defineAsyncComponent(() => import(/* webpackChunkName: "card-list" */ '@/client/components/cardlist/CardList.vue'));
const CreateGameForm = defineAsyncComponent(() => import(/* webpackChunkName: "create-game" */ '@/client/components/create/CreateGameForm.vue'));
const GameEnd = defineAsyncComponent(() => import(/* webpackChunkName: "game-end" */ '@/client/components/GameEnd.vue'));
const GameHome = defineAsyncComponent(() => import(/* webpackChunkName: "game-home" */ '@/client/components/GameHome.vue'));
const GamesOverview = defineAsyncComponent(() => import(/* webpackChunkName: "games-overview" */ '@/client/components/GamesOverview.vue'));
const Help = defineAsyncComponent(() => import(/* webpackChunkName: "help" */ '@/client/components/help/Help.vue'));
const LoginHome = defineAsyncComponent(() => import(/* webpackChunkName: "login" */ '@/client/components/auth/LoginHome.vue'));
const LoadGameForm = defineAsyncComponent(() => import(/* webpackChunkName: "load-game" */ '@/client/components/LoadGameForm.vue'));
const PlayerHome = defineAsyncComponent(() => import(/* webpackChunkName: "player-home" */ '@/client/components/PlayerHome.vue'));
import Card from '@/client/components/card/Card.vue';
const SpectatorHome = defineAsyncComponent(() => import(/* webpackChunkName: "spectator-home" */ '@/client/components/SpectatorHome.vue'));
const StartScreen = defineAsyncComponent(() => import(/* webpackChunkName: "start-screen" */ '@/client/components/StartScreen.vue'));
import {$t, setTranslationContext} from '@/client/directives/i18n';
import {paths} from '@/common/app/paths';
import {ROGUELIKE_BASE_TR, ROGUELIKE_BASE_STARTING_CARDS} from '@/common/roguelike/constants';
import {getUpgradeNode} from '@/common/roguelike/UpgradeNode';
import {getLevel, getLevelProgress} from '@/common/roguelike/Leveling';
import {
  computeAscensionEffects,
  getAscensionXPMultiplier,
} from '@/common/roguelike/AscensionTree';
import AscensionTreeView from '@/client/components/roguelike/AscensionTreeView.vue';
import UpgradeTreeView from '@/client/components/roguelike/UpgradeTreeView.vue';
import RoguelikePlayTab from '@/client/components/roguelike/RoguelikePlayTab.vue';
import RoguelikeCardUpgradeQueue from '@/client/components/roguelike/RoguelikeCardUpgradeQueue.vue';
import {getUpgradeableCards} from '@/common/roguelike/CardUpgradeQueue';
import {getAscensionPointProgress} from '@/common/roguelike/AscensionPoints';
import {
  getPendingAscensionPoints,
  getProfileAscensionCycleXP,
  getAvailableAscensionPoints,
  getAvailableUpgradePoints,
  getProfileHighestAscensionRecordXPMultiplier,
  getHighestAscensionPointsRecord,
} from '@/common/roguelike/Profile';
import {getCardUpgradesForType, getAvailablePoints, canPurchaseCardUpgrade, getCardUpgradeMaxRank, isProjectCardType} from '@/common/roguelike/CardUpgrade';
import {calculateCardLevel, playsToNextLevel} from '@/common/roguelike/CardProgress';
import {CardName} from '@/common/cards/CardName';
import {getCard, getCards, byType} from '@/client/cards/ClientCardManifest';
import {CardType} from '@/common/cards/CardType';
import {GameModule} from '@/common/cards/GameModule';
import {toName} from '@/common/utils/utils';
import {PlayerViewModel, ViewModel} from '@/common/models/PlayerModel';
import {SimpleGameModel} from '@/common/models/SimpleGameModel';
import {SpectatorModel} from '@/common/models/SpectatorModel';
import {isPlayerId, isSpectatorId} from '@/common/Types';
import {hasShowModal, showModal, windowHasHTMLDialogElement} from './HTMLDialogElementCompatibility';

import dialogPolyfill from 'dialog-polyfill';
import {setDocumentTitle} from '../utils/documentTitle';

// Modules used by roguelike runs (base + Corporate Era). Wildcard bans can
// target any project card from these expansions.
const ROGUELIKE_BANNABLE_MODULES = new Set<GameModule>(['base', 'corpera']);
const ROGUELIKE_BANNABLE_CARDS: ReadonlyArray<string> = [
  ...getCards(byType(CardType.AUTOMATED)),
  ...getCards(byType(CardType.ACTIVE)),
  ...getCards(byType(CardType.EVENT)),
]
  .filter((card) => ROGUELIKE_BANNABLE_MODULES.has(card.module))
  .map(toName)
  .sort((a, b) => a.localeCompare(b));

type Screen = 'admin' |
            'create-game-form' |
            'cards' |
            'empty' |
            'game-home' |
            'games-overview' |
            'help' |
            'load' |
            'login-home' |
            'player-home' |
            'roguelike' |
            'spectator-home' |
            'start-screen' |
            'the-end';

type MainAppData = {
    screen: Screen;
    /**
     * player or spectator are set once the app component has loaded.
     * Vue only watches properties that exist initially. When we
     * use this property we can't trigger vue state without
     * a refactor.
     */
    spectator?: SpectatorModel;
    playerView?: PlayerViewModel;
    // playerKey might seem to serve no function, but it's basically an arbitrary value used
    // to force a rerender / refresh.
    // See https://michaelnthiessen.com/force-re-render/
    playerkey: number;
    isServerSideRequestInProgress: boolean;
    componentsVisibility: {[x: string]: boolean};
    game: SimpleGameModel | undefined;
    login: string | undefined;
    roguelikeProfiles: Array<any>;
    roguelikeNewName: string;
    roguelikeSelectedProfile: any;
    roguelikeTab: string;
    roguelikeShowUpgradeQueue: boolean;
    roguelikeSkippedUpgradeCards: Set<string>;
    roguelikeUnlockedNodes: Set<string>;
    roguelikeAvailablePoints: number;
    roguelikeAscensionUnlockedNodes: Set<string>;
    roguelikeAvailableAscensionPoints: number;
    roguelikeSettings: any;
    banDropdownSelection: string;
    cardSearch: string;
}

// NOTE: this simplistic truncation to the last segment might cause issues if
// this page starts supporting paths more than one level deep.
function getLastPathSegment() {
  // Leave only the last part of /path
  return window.location.pathname.replace(/.*\//g, '');
}

export default defineComponent({
  name: 'App',
  data(): MainAppData {
    return {
      screen: 'empty',
      playerkey: 0,
      isServerSideRequestInProgress: false,
      componentsVisibility: {
        'milestones': true,
        'awards_list': true,
        'tags_concise': false,
        'pinned_player_0': false,
        'pinned_player_1': false,
        'pinned_player_2': false,
        'pinned_player_3': false,
        'pinned_player_4': false,
        'turmoil_parties': false,
      } as {[x: string]: boolean},
      game: undefined as SimpleGameModel | undefined,
      playerView: undefined,
      spectator: undefined,
      login: undefined,
      roguelikeProfiles: [],
      roguelikeNewName: '',
      roguelikeSelectedProfile: null,
      roguelikeTab: 'play',
      roguelikeShowUpgradeQueue: false,
      roguelikeSkippedUpgradeCards: new Set<string>(),
      roguelikeUnlockedNodes: new Set<string>(),
      roguelikeAvailablePoints: 0,
      roguelikeAscensionUnlockedNodes: new Set<string>(),
      roguelikeAvailableAscensionPoints: 0,
      roguelikeSettings: null,
      banDropdownSelection: '',
      cardSearch: '',
      cardTypeFilter: 'all' as 'all' | 'project' | 'corporation' | 'prelude',
      cardLevelSort: 'default' as 'default' | 'level_desc' | 'level_asc',
    };
  },
  components: {
    StartScreen,
    CreateGameForm,
    LoadGameForm,
    GameHome,
    PlayerHome,
    SpectatorHome,
    GameEnd,
    GamesOverview,
    CardList,
    Help,
    AdminHome,
    LoginHome,
    Card,
    AscensionTreeView,
    UpgradeTreeView,
    RoguelikePlayTab,
    RoguelikeCardUpgradeQueue,
  },
  computed: {
    roguelikeUpgradeQueueCards() {
      const app = this as unknown as MainAppData;
      return getUpgradeableCards(
        app.roguelikeSelectedProfile?.cardProgress,
        (cardName: string) => this.cardTypeFor(cardName),
        app.roguelikeSkippedUpgradeCards,
      );
    },
    activeCardProgress(): Array<{cardName: string; progress: any}> {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile || !Array.isArray(profile.cardProgress)) {
        return [];
      }
      const wildcard = new Set<string>(profile.upgradeTree?.bannedCards || []);
      return this.sortCardProgressEntries(
        profile.cardProgress.filter((cp: any) => !(wildcard.has(cp.cardName) || cp.progress?.canBan === true)),
      );
    },
    bannedCardProgress(): Array<{cardName: string; progress: any}> {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile || !Array.isArray(profile.cardProgress)) {
        return [];
      }
      const wildcard = new Set<string>(profile.upgradeTree?.bannedCards || []);
      return this.sortCardProgressEntries(
        profile.cardProgress.filter((cp: any) => wildcard.has(cp.cardName) || cp.progress?.canBan === true),
      );
    },
    roguelikeMasteredCount(): number {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile || !Array.isArray(profile.cardProgress)) {
        return 0;
      }
      return profile.cardProgress.filter((cp: any) => cp.progress?.mastered).length;
    },
    roguelikeTotalStartingTR(): number {
      const app = this as unknown as MainAppData;
      const settings = app.roguelikeSettings;
      if (!settings) {
        return ROGUELIKE_BASE_TR;
      }
      const baseTR = settings.baseTR ?? ROGUELIKE_BASE_TR;
      return baseTR + (settings.netTRBonus ?? 0);
    },
    roguelikeTotalStartingCards(): number {
      const app = this as unknown as MainAppData;
      const settings = app.roguelikeSettings;
      if (!settings) {
        return ROGUELIKE_BASE_STARTING_CARDS;
      }
      const baseStartingCards = settings.baseStartingCards ?? ROGUELIKE_BASE_STARTING_CARDS;
      return baseStartingCards + (settings.netCardDrawBonus ?? 0);
    },
    banSlots(): number {
      const app = this as unknown as MainAppData;
      let slots = 0;
      for (const id of ['ban_slots_1', 'ban_slots_2', 'ban_slots_3']) {
        if (app.roguelikeUnlockedNodes.has(id)) {
          slots++;
        }
      }
      return slots;
    },
    wildcardBannedCards(): Array<string> {
      const app = this as unknown as MainAppData;
      return app.roguelikeSelectedProfile?.upgradeTree?.bannedCards || [];
    },
    selfBannedCards(): Array<string> {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile || !Array.isArray(profile.cardProgress)) {
        return [];
      }
      return profile.cardProgress
        .filter((cp: any) => cp.progress?.canBan)
        .map((cp: any) => cp.cardName)
        .sort((a: string, b: string) => a.localeCompare(b));
    },
    bannableCardOptions(): Array<string> {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      const banned = new Set<string>(profile?.upgradeTree?.bannedCards || []);
      for (const cp of profile?.cardProgress || []) {
        if (cp.progress?.canBan) {
          banned.add(cp.cardName);
        }
      }
      return ROGUELIKE_BANNABLE_CARDS.filter((name) => !banned.has(name));
    },
  },
  methods: {
    showAlert(title: string, message: string, cb: () => void = () => {}): void {
      const dialogElement: HTMLElement | null = document.getElementById('alert-dialog');
      const buttonElement: HTMLElement | null = document.getElementById('alert-dialog-button');
      const messageElement: HTMLElement | null = document.getElementById('alert-dialog-message');
      const titleElement: HTMLElement | null = document.getElementById('alert-dialog-title');
      if (buttonElement !== null && titleElement !== null && messageElement !== null && dialogElement !== null && hasShowModal(dialogElement)) {
        messageElement.innerHTML = $t(message);
        titleElement.textContent = $t(title);
        const handler = () => {
          buttonElement.removeEventListener('click', handler);
          cb();
        };
        buttonElement.addEventListener('click', handler);
        showModal(dialogElement);
      } else {
        alert(message);
        cb();
      }
    },
    setVisibilityState(targetVar: string, isVisible: boolean) {
      if (isVisible === this.getVisibilityState(targetVar)) {
        return;
      }
      (this as unknown as MainAppData).componentsVisibility[targetVar] = isVisible;
    },
    getVisibilityState(targetVar: string): boolean {
      return (this as unknown as MainAppData).componentsVisibility[targetVar] ? true : false;
    },
    showGameEnd(viewId: string): void {
      if (window.location.search.includes('noredirect')) {
        return;
      }
      const app = this as unknown as MainAppData;
      const currentPathname = getLastPathSegment();
      app.screen = 'the-end';
      if (currentPathname !== paths.THE_END) {
        window.history.replaceState(
          app.playerView ?? app.spectator,
          `${constants.APP_NAME} - Game finished`,
          `${paths.THE_END}?id=${viewId}`,
        );
      }
    },
    update(path: typeof paths.PLAYER | typeof paths.SPECTATOR): void {
      const currentPathname = getLastPathSegment();
      const app = this as unknown as MainAppData;

      const url = 'api/' + path + window.location.search.replace('&noredirect', '');

      fetch(url)
        .then((resp) => {
          if (!resp.ok) {
            throw new Error(`Error getting game data: ${resp.statusText}`);
          }
          return resp.json();
        })
        .then((model: ViewModel) => {
          if (path === paths.PLAYER) {
            app.playerView = model as PlayerViewModel;
            setTranslationContext(app.playerView);
          } else if (path === paths.SPECTATOR) {
            app.spectator = model as SpectatorModel;
          }
          app.playerkey++;
          if (
            model.game.phase === 'end' &&
              window.location.search.includes('&noredirect') === false
          ) {
            this.showGameEnd(model.id);
          } else {
            if (path === paths.PLAYER) {
              app.screen = 'player-home';
            } else if (path === paths.SPECTATOR) {
              app.screen = 'spectator-home';
            }
            if (currentPathname !== path) {
              window.history.replaceState(
                model,
                `${constants.APP_NAME} - Game`,
                `${path}?id=${model.id}`,
              );
            }
          }
        })
        .catch((err) => {
          alert('Error getting game data');
          console.error(err);
        });
    },
    updatePlayer() {
      this.update(paths.PLAYER);
    },
    updateSpectator() {
      this.update(paths.SPECTATOR);
    },
    async loadRoguelikeProfiles() {
      try {
        const res = await fetch('/api/roguelike/profiles');
        (this as unknown as MainAppData).roguelikeProfiles = await res.json();
      } catch (e) {
        console.error('Failed to load profiles:', e);
      }
    },
    async initRoguelikeScreen() {
      const app = this as unknown as MainAppData;
      app.screen = 'roguelike';
      await this.loadRoguelikeProfiles();
      const profileId = new URLSearchParams(window.location.search).get('id');
      if (!profileId) {
        return;
      }
      const profile = app.roguelikeProfiles.find((p: {id: string}) => p.id === profileId);
      if (profile) {
        await this.selectRoguelikeProfile(profile);
      }
    },
    clearRoguelikeProfile() {
      const app = this as unknown as MainAppData;
      app.roguelikeSelectedProfile = null;
      app.roguelikeShowUpgradeQueue = false;
      app.roguelikeSkippedUpgradeCards = new Set();
      window.history.replaceState(null, '', paths.ROGUELIKE);
    },
    async createRoguelikeProfile() {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeNewName.trim()) return;
      try {
        const res = await fetch('/api/roguelike/profiles', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({name: app.roguelikeNewName}),
        });
        if (res.ok) {
          const profile = await res.json();
          app.roguelikeProfiles.push(profile);
          app.roguelikeNewName = '';
        }
      } catch (e) {
        console.error('Failed to create profile:', e);
      }
    },
    async deleteRoguelikeProfile(profile: any) {
      const app = this as unknown as MainAppData;
      if (!confirm(`Delete profile "${profile.name}"? This permanently erases all of its progression and cannot be undone.`)) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id) + '&action=delete', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
        });
        if (res.ok) {
          app.roguelikeProfiles = app.roguelikeProfiles.filter((p: any) => p.id !== profile.id);
          if (app.roguelikeSelectedProfile && app.roguelikeSelectedProfile.id === profile.id) {
            app.roguelikeSelectedProfile = null;
          }
        } else {
          console.error('Failed to delete profile:', await res.text());
        }
      } catch (e) {
        console.error('Failed to delete profile:', e);
      }
    },
    async selectRoguelikeProfile(profile: any) {
      const app = this as unknown as MainAppData;
      // The profile list only contains summaries; fetch the full profile.
      try {
        const res = await fetch('/api/roguelike/profile?id=' + encodeURIComponent(profile.id));
        if (res.ok) {
          app.roguelikeSelectedProfile = await res.json();
        } else {
          app.roguelikeSelectedProfile = profile;
        }
      } catch (e) {
        console.error('Failed to load profile:', e);
        app.roguelikeSelectedProfile = profile;
      }
      app.roguelikeUnlockedNodes = new Set(app.roguelikeSelectedProfile.upgradeTree?.unlockedNodes || []);
      app.roguelikeAscensionUnlockedNodes = new Set(app.roguelikeSelectedProfile.ascensionTree?.unlockedNodes || []);
      this.calculateRoguelikeAvailablePoints();
      this.fetchRoguelikeSettings();
      this.maybeShowUpgradeQueue();
      window.history.replaceState(
        null,
        '',
        `${paths.ROGUELIKE}?id=${encodeURIComponent(app.roguelikeSelectedProfile.id)}`,
      );
    },
    async fetchRoguelikeSettings() {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      try {
        const res = await fetch('/api/roguelike/settings?id=' + encodeURIComponent(app.roguelikeSelectedProfile.id));
        if (res.ok) {
          app.roguelikeSettings = await res.json();
        }
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    },
    calculateRoguelikeAvailablePoints() {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      app.roguelikeAvailablePoints = getAvailableUpgradePoints(app.roguelikeSelectedProfile);
      app.roguelikeAvailableAscensionPoints = getAvailableAscensionPoints(app.roguelikeSelectedProfile);
    },
    roguelikePendingAscensionPoints(): number {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile) {
        return 0;
      }
      return getPendingAscensionPoints(profile);
    },
    roguelikeCanAscend(): boolean {
      return this.roguelikeAscensionUnlocked() && this.roguelikePendingAscensionPoints() >= 1;
    },
    async ascendRoguelike() {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      const pending = this.roguelikePendingAscensionPoints();
      const startingPoints = computeAscensionEffects([...app.roguelikeAscensionUnlockedNodes]).upgradePointsBonus;
      let message =
        `Ascend now?\n\nYou will gain ${pending} ascension point(s).\n\n` +
        'This resets your XP, the entire upgrade tree (including Ascension Protocol), ' +
        'banned cards, and all per-card progress. Your ascension tree and lifetime stats are kept.';
      if (startingPoints > 0) {
        message += `\n\nYou will start the next cycle with ${startingPoints} bonus upgrade point(s).`;
      }
      if (!confirm(message)) {
        return;
      }
      try {
        const res = await fetch('/api/roguelike/ascend', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            profileId: app.roguelikeSelectedProfile.id,
          }),
        });
        if (res.ok) {
          const {profile, pointsEarned} = await res.json();
          app.roguelikeSelectedProfile = profile;
          app.roguelikeUnlockedNodes = new Set(profile.upgradeTree?.unlockedNodes || []);
          app.roguelikeAscensionUnlockedNodes = new Set(profile.ascensionTree?.unlockedNodes || []);
          this.calculateRoguelikeAvailablePoints();
          this.fetchRoguelikeSettings();
          alert(`Ascended! Gained ${pointsEarned} ascension point(s).`);
        } else {
          const err = await res.text();
          alert('Cannot ascend: ' + err);
        }
      } catch (e) {
        console.error('Failed to ascend:', e);
      }
    },
    roguelikeLevel(profile?: any): number {
      const app = this as unknown as MainAppData;
      const p = profile ?? app.roguelikeSelectedProfile;
      return getLevel(p?.totalXP || 0);
    },
    roguelikeLevelProgress() {
      const app = this as unknown as MainAppData;
      return getLevelProgress(app.roguelikeSelectedProfile?.totalXP || 0);
    },
    roguelikeAscensionUnlocked(): boolean {
      const app = this as unknown as MainAppData;
      return app.roguelikeUnlockedNodes.has('ascension_unlock');
    },
    roguelikeAscensionTreeAvailable(): boolean {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      return this.roguelikeAscensionUnlocked() ||
        (profile?.ascensionCount || 0) > 0 ||
        (profile?.ascensionPoints || 0) > 0;
    },
    roguelikeAscensionProgress() {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      return getAscensionPointProgress(profile ? getProfileAscensionCycleXP(profile) : 0);
    },
    ascensionPointProgressPercent(): number {
      const progress = this.roguelikeAscensionProgress();
      if (progress.xpForNext <= 0) {
        return 0;
      }
      return Math.min(100, Math.round(100 * progress.xpIntoCurrent / progress.xpForNext));
    },
    roguelikeAscensionXPMultiplier(): number {
      const app = this as unknown as MainAppData;
      return getAscensionXPMultiplier([...app.roguelikeAscensionUnlockedNodes]);
    },
    roguelikeHighestAscensionPointsRecord(): number {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return 0;
      return getHighestAscensionPointsRecord(app.roguelikeSelectedProfile);
    },
    roguelikeHighestAscensionRecordXPMultiplier(): number {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return 1;
      return getProfileHighestAscensionRecordXPMultiplier(app.roguelikeSelectedProfile);
    },
    roguelikeRunXPMultiplier(): number {
      return this.roguelikeAscensionXPMultiplier() * this.roguelikeHighestAscensionRecordXPMultiplier();
    },
    async unlockRoguelikeAscensionNode(nodeId: string) {
      const app = this as unknown as MainAppData;
      try {
        const res = await fetch('/api/roguelike/ascension', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: app.roguelikeSelectedProfile.id, nodeId}),
        });
        if (res.ok) {
          const updated = await res.json();
          app.roguelikeSelectedProfile = updated;
          app.roguelikeAscensionUnlockedNodes = new Set(updated.ascensionTree?.unlockedNodes || []);
          this.calculateRoguelikeAvailablePoints();
          this.fetchRoguelikeSettings();
        } else {
          const err = await res.text();
          alert('Cannot unlock: ' + err);
        }
      } catch (e) {
        console.error('Failed to unlock ascension node:', e);
      }
    },
    roguelikeCanUnlock(node: any): boolean {
      const app = this as unknown as MainAppData;
      if (app.roguelikeUnlockedNodes.has(node.id)) return false;
      if (node.cost > app.roguelikeAvailablePoints) return false;
      for (const prereq of node.prerequisites) {
        if (!app.roguelikeUnlockedNodes.has(prereq)) return false;
      }
      return true;
    },
    async unlockRoguelikeNode(nodeId: string) {
      const app = this as unknown as MainAppData;
      try {
        const res = await fetch('/api/roguelike/upgrade', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: app.roguelikeSelectedProfile.id, nodeId}),
        });
        if (res.ok) {
          const updated = await res.json();
          app.roguelikeSelectedProfile = updated;
          app.roguelikeUnlockedNodes = new Set(updated.upgradeTree?.unlockedNodes || []);
          app.roguelikeAscensionUnlockedNodes = new Set(updated.ascensionTree?.unlockedNodes || []);
          this.calculateRoguelikeAvailablePoints();
          this.fetchRoguelikeSettings();
        } else {
          const err = await res.text();
          alert('Cannot unlock: ' + err);
        }
      } catch (e) {
        console.error('Failed to unlock node:', e);
      }
    },
    maybeShowUpgradeQueue() {
      const app = this as unknown as MainAppData;
      app.roguelikeSkippedUpgradeCards = new Set();
      app.roguelikeShowUpgradeQueue = getUpgradeableCards(
        app.roguelikeSelectedProfile?.cardProgress,
        (cardName: string) => this.cardTypeFor(cardName),
      ).length > 0;
    },
    finishCardUpgradeQueue() {
      const app = this as unknown as MainAppData;
      app.roguelikeShowUpgradeQueue = false;
      app.roguelikeSkippedUpgradeCards = new Set();
      app.roguelikeTab = 'play';
    },
    skipCardUpgrade(cardName: string) {
      const app = this as unknown as MainAppData;
      app.roguelikeSkippedUpgradeCards.add(cardName);
      if (this.roguelikeUpgradeQueueCards.length === 0) {
        this.finishCardUpgradeQueue();
      }
    },
    async buyCardUpgradeFromQueue(cardName: string, upgradeId: string) {
      await this.buyCardUpgrade(cardName, upgradeId);
      if (this.roguelikeUpgradeQueueCards.length === 0) {
        this.finishCardUpgradeQueue();
      }
    },
    async startRoguelikeRun() {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      try {
        const res = await fetch('/api/roguelike/start', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: app.roguelikeSelectedProfile.id}),
        });
        if (res.ok) {
          const {url} = await res.json();
          window.location.href = url;
        } else {
          alert('Failed to start game');
        }
      } catch (e) {
        console.error('Failed to start roguelike run:', e);
        alert('Failed to start game');
      }
    },
    cardTypeFor(cardName: string): CardType {
      return getCard(cardName as CardName)?.type ?? CardType.ACTIVE;
    },
    matchesCardTypeFilter(cardName: string): boolean {
      const app = this as unknown as MainAppData;
      switch (app.cardTypeFilter) {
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
    sortCardProgressEntries(entries: ReadonlyArray<{cardName: string; progress: any}>): Array<{cardName: string; progress: any}> {
      const app = this as unknown as MainAppData;
      const search = (app.cardSearch || '').trim().toLowerCase();
      const filtered = entries
        .filter((cp) => this.matchesCardTypeFilter(cp.cardName))
        .filter((cp) => search === '' || cp.cardName.toLowerCase().includes(search));

      if (app.cardLevelSort === 'level_desc') {
        return [...filtered].sort((a, b) => {
          const levelDiff = this.cardLevel(b.progress) - this.cardLevel(a.progress);
          if (levelDiff !== 0) {
            return levelDiff;
          }
          return (b.progress.timesPlayed || 0) - (a.progress.timesPlayed || 0);
        });
      }
      if (app.cardLevelSort === 'level_asc') {
        return [...filtered].sort((a, b) => {
          const levelDiff = this.cardLevel(a.progress) - this.cardLevel(b.progress);
          if (levelDiff !== 0) {
            return levelDiff;
          }
          return (a.progress.timesPlayed || 0) - (b.progress.timesPlayed || 0);
        });
      }

      return [...filtered].sort((a, b) => {
        const ap = getAvailablePoints(a.progress, this.cardTypeFor(a.cardName));
        const bp = getAvailablePoints(b.progress, this.cardTypeFor(b.cardName));
        if (bp !== ap) {
          return bp - ap;
        }
        return (b.progress.timesPlayed || 0) - (a.progress.timesPlayed || 0);
      });
    },
    cardCostFor(cardName: string): number | undefined {
      return getCard(cardName as CardName)?.cost;
    },
    cardUpgradeMaxRank(def: any, cardName: string): number {
      return getCardUpgradeMaxRank(def, this.cardCostFor(cardName));
    },
    cardUpgradeDefsFor(cardName: string): ReadonlyArray<any> {
      return getCardUpgradesForType(this.cardTypeFor(cardName));
    },
    cardArt(cardName: string): {name: CardName} {
      return {name: cardName as CardName};
    },
    cardLevel(progress: any): number {
      return calculateCardLevel(progress.timesPlayed || 0);
    },
    cardPlaysToNext(progress: any): number {
      return playsToNextLevel(progress.timesPlayed || 0);
    },
    cardAvailablePoints(progress: any, cardName: string): number {
      return getAvailablePoints(progress, this.cardTypeFor(cardName));
    },
    cardUpgradeRanks(progress: any, upgradeId: string): number {
      return (progress.upgrades || {})[upgradeId] || 0;
    },
    cardCanBuy(progress: any, def: any, cardName: string): boolean {
      return canPurchaseCardUpgrade(progress, def.id, this.cardTypeFor(cardName), this.cardCostFor(cardName)).ok;
    },
    cardUpgradeLockReason(progress: any, def: any, cardName: string): string {
      if (this.cardUpgradeRanks(progress, def.id) >= this.cardUpgradeMaxRank(def, cardName)) {
        return '';
      }
      const result = canPurchaseCardUpgrade(progress, def.id, this.cardTypeFor(cardName), this.cardCostFor(cardName));
      return result.ok ? '' : (result.reason ?? 'Locked');
    },
    async buyCardUpgrade(cardName: string, upgradeId: string) {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      try {
        const res = await fetch('/api/roguelike/card-upgrade', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: app.roguelikeSelectedProfile.id, cardName, upgradeId}),
        });
        if (res.ok) {
          app.roguelikeSelectedProfile = await res.json();
        } else {
          const err = await res.text();
          alert('Cannot buy upgrade: ' + err);
        }
      } catch (e) {
        console.error('Failed to buy card upgrade:', e);
      }
    },
    isBanned(cardName: string): boolean {
      const app = this as unknown as MainAppData;
      const profile = app.roguelikeSelectedProfile;
      if (!profile) return false;
      const wildcard = profile.upgradeTree?.bannedCards || [];
      if (wildcard.includes(cardName)) return true;
      // A card with its "Ban Card" upgrade purchased is permanently banned.
      const progress = (profile.cardProgress || []).find((cp: any) => cp.cardName === cardName);
      return progress?.progress?.canBan === true;
    },
    async setBanState(cardName: string, action: 'ban' | 'unban') {
      const app = this as unknown as MainAppData;
      if (!app.roguelikeSelectedProfile) return;
      try {
        const res = await fetch('/api/roguelike/ban', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({profileId: app.roguelikeSelectedProfile.id, cardName, action}),
        });
        if (res.ok) {
          app.roguelikeSelectedProfile = await res.json();
        } else {
          const err = await res.text();
          alert('Failed to ' + action + ' card: ' + err);
        }
      } catch (e) {
        console.error('Failed to toggle ban:', e);
      }
    },
    async banCardFromInput() {
      const app = this as unknown as MainAppData;
      const cardName = (app.banDropdownSelection || '').trim();
      if (!cardName) return;
      if (!ROGUELIKE_BANNABLE_CARDS.includes(cardName)) {
        alert(`"${cardName}" is not a bannable card. Pick a card from the list.`);
        return;
      }
      app.banDropdownSelection = '';
      await this.setBanState(cardName, 'ban');
    },
    async unbanCard(cardName: string) {
      await this.setBanState(cardName, 'unban');
    },
  },
  mounted() {
    setDocumentTitle();
    if (!windowHasHTMLDialogElement()) {
      dialogPolyfill.registerDialog(document.getElementById('alert-dialog') as HTMLDialogElement);
    }
    const currentPathname = getLastPathSegment();
    console.log('App mounted, currentPathname:', currentPathname, 'paths.ROGUELIKE:', paths.ROGUELIKE);
    const app = this as unknown as MainAppData & {updatePlayer(): void; updateSpectator(): void};
    if (currentPathname === paths.PLAYER) {
      app.updatePlayer();
    } else if (currentPathname === paths.THE_END) {
      const urlParams = new URLSearchParams(window.location.search);
      const id = urlParams.get('id') || '';
      if (isPlayerId(id)) {
        app.updatePlayer();
      } else if (isSpectatorId(id)) {
        app.updateSpectator();
      } else {
        alert('Bad id URL parameter.');
      }
    } else if (currentPathname === paths.GAME) {
      const url = paths.API_GAME + window.location.search;
      fetch(url)
        .then((resp) => {
          if (!resp.ok) {
            throw new Error(`Error getting game data: ${resp.statusText}`);
          }
          return resp.json();
        })
        .then((appGame: SimpleGameModel) => {
          app.screen = 'game-home';
          app.game = appGame;
          window.history.replaceState(
            appGame,
            `${constants.APP_NAME} - Game`,
            `${paths.GAME}?id=${appGame.id}`,
          );
        })
        .catch((err) => {
          alert('Error getting game data');
          console.error(err);
        });
    } else if (currentPathname === paths.GAMES_OVERVIEW) {
      app.screen = 'games-overview';
    } else if (currentPathname === paths.NEW_GAME) {
      app.screen = 'create-game-form';
    } else if (currentPathname === paths.LOAD) {
      app.screen = 'load';
    } else if (currentPathname === paths.CARDS) {
      app.screen = 'cards';
    } else if (currentPathname === paths.HELP) {
      app.screen = 'help';
    } else if (currentPathname === paths.ROGUELIKE) {
      console.log('Setting screen to roguelike');
      (this as unknown as {initRoguelikeScreen(): Promise<void>}).initRoguelikeScreen();
    } else if (currentPathname === paths.SPECTATOR) {
      app.updateSpectator();
    } else if (currentPathname === paths.ADMIN) {
      app.screen = 'admin';
    } else if (currentPathname === paths.LOGIN) {
      app.screen = 'login-home';
    } else {
      // Default to roguelike mode - this is now the main experience
      (this as unknown as {initRoguelikeScreen(): Promise<void>}).initRoguelikeScreen();
    }
  },
});
</script>
