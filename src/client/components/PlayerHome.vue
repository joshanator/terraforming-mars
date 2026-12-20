<template>
  <div id="player-home" :class="(game.turmoil ? 'with-turmoil': '')">
    <TopBar :playerView="playerView" />

    <div v-if="game.roguelikeBonuses" style="margin: 6px auto; max-width: 1200px; padding: 8px 14px; background: rgba(244,164,96,0.1); border: 1px solid #f4a460; border-radius: 6px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; font-size: 13px; color: #eee;">
      <span style="color: #f4a460; font-weight: bold;">Roguelike Run</span>
      <span title="Total generations this run">{{ game.roguelikeBonuses.totalGenerations }} gens</span>
      <span v-if="game.roguelikeBonuses.winTRTarget" style="color: #ffd580; font-weight: 600;" title="Reach this TR by the end of the final generation to win, OR fully terraform Mars for a Bonus XP Victory!">Goal: {{ game.roguelikeBonuses.winTRTarget }} TR / 🌍 Full TF</span>
      <span :style="rogueColor(game.roguelikeBonuses.netTRBonus)" title="Starting TR">TR {{ game.roguelikeBonuses.startingTR }}</span>
      <span :style="rogueColor(game.roguelikeBonuses.netMCBonus)" title="Starting M€ adjustment">M€ {{ delta(game.roguelikeBonuses.netMCBonus) }}</span>
      <span v-if="game.roguelikeBonuses.startingSteelBonus > 0" :style="rogueColor(game.roguelikeBonuses.startingSteelBonus)">Steel +{{ game.roguelikeBonuses.startingSteelBonus }}</span>
      <span v-if="game.roguelikeBonuses.startingTitaniumBonus > 0" :style="rogueColor(game.roguelikeBonuses.startingTitaniumBonus)">Ti +{{ game.roguelikeBonuses.startingTitaniumBonus }}</span>
      <span v-if="game.roguelikeBonuses.startingPlantsBonus > 0" :style="rogueColor(game.roguelikeBonuses.startingPlantsBonus)">Plants +{{ game.roguelikeBonuses.startingPlantsBonus }}</span>
      <span v-if="game.roguelikeBonuses.startingEnergyBonus > 0" :style="rogueColor(game.roguelikeBonuses.startingEnergyBonus)">Energy +{{ game.roguelikeBonuses.startingEnergyBonus }}</span>
      <span v-if="game.roguelikeBonuses.startingHeatBonus > 0" :style="rogueColor(game.roguelikeBonuses.startingHeatBonus)">Heat +{{ game.roguelikeBonuses.startingHeatBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionMegacreditsBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionMegacreditsBonus)">M€ prod +{{ game.roguelikeBonuses.productionMegacreditsBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionSteelBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionSteelBonus)">Steel prod +{{ game.roguelikeBonuses.productionSteelBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionTitaniumBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionTitaniumBonus)">Ti prod +{{ game.roguelikeBonuses.productionTitaniumBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionPlantsBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionPlantsBonus)">Plants prod +{{ game.roguelikeBonuses.productionPlantsBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionEnergyBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionEnergyBonus)">Energy prod +{{ game.roguelikeBonuses.productionEnergyBonus }}</span>
      <span v-if="game.roguelikeBonuses.productionHeatBonus > 0" :style="rogueColor(game.roguelikeBonuses.productionHeatBonus)">Heat prod +{{ game.roguelikeBonuses.productionHeatBonus }}</span>
      <span :style="rogueColor(game.roguelikeBonuses.netCardDrawBonus)" title="Starting project cards">{{ game.roguelikeBonuses.startingCards }} cards</span>
      <span v-if="game.roguelikeBonuses.corporationChoices > 2" :style="rogueColor(game.roguelikeBonuses.corporationChoices - 2)" title="Starting corporations to choose from">{{ game.roguelikeBonuses.corporationChoices }} corps</span>
      <span v-if="game.roguelikeBonuses.preludeSlots > 0" :style="rogueColor(game.roguelikeBonuses.preludeSlots)">{{ game.roguelikeBonuses.preludeSlots }} prelude(s)</span>
      <span v-if="game.roguelikeBonuses.cardCostIncrease > 0" :style="rogueColor(-game.roguelikeBonuses.cardCostIncrease)" title="Ascension card cost increase">Card cost +{{ game.roguelikeBonuses.cardCostIncrease }}M€</span>
      <span v-if="game.roguelikeBonuses.masteredCount > 0" :style="rogueColor(1)" title="Mastered cards guaranteed in starting hand">{{ game.roguelikeBonuses.masteredCount }} mastered</span>
      <span v-if="game.roguelikeBonuses.xpMultiplier > 1" style="color: #8cf;" title="XP multiplier from ascension">x{{ game.roguelikeBonuses.xpMultiplier.toFixed(1) }} XP</span>
      <span v-if="game.roguelikeBonuses.startingUpgradePoints > 0" style="color: #8cf;" title="Bonus upgrade points at the start of each ascension cycle">+{{ game.roguelikeBonuses.startingUpgradePoints }} cycle pt{{ game.roguelikeBonuses.startingUpgradePoints === 1 ? '' : 's' }}</span>
      <span v-if="game.roguelikeBonuses.seed" style="color: #ffd580; font-size: 12px;" title="Deterministic run seed">Seed: {{ game.roguelikeBonuses.seed }}</span>
      <LuckTooltip
        v-if="game.roguelikeBonuses.totalLuck !== undefined"
        :luck="game.roguelikeBonuses.totalLuck"
        align="center">
        <span
          style="color: #86efac; font-size: 12px; font-weight: 600; border-bottom: 1px dotted rgba(134, 239, 172, 0.55);">
          🍀 Luck: {{ game.roguelikeBonuses.totalLuck }}{{ game.roguelikeBonuses.debugMaxLuck ? ' (MAX)' : '' }}
        </span>
      </LuckTooltip>
      <span
        v-if="game.roguelikeBonuses.eventChance !== undefined"
        :style="game.roguelikeBonuses.debugEvents ? 'color: #d6a4ff; font-size: 12px; font-weight: 600;' : 'color: #9be7ff; font-size: 12px;'"
        title="Per-generation chance to trigger a Random Event (Mars Defense)">
        👾 Events: {{ Math.round(game.roguelikeBonuses.eventChance * 100) }}%{{ game.roguelikeBonuses.debugEvents ? ' (DEBUG)' : '' }}
      </span>
      <div v-if="game.phase !== 'end'" style="margin-left: auto; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
        <button
          v-if="game.roguelikeBonuses.blackMarket"
          type="button"
          @click="showBlackMarket = true"
          title="Open the Orbital Black Market: spend M€ on Card Editions, Orbital Scrapper, Contraband, and Relic Crates (refreshes every generation)"
          style="padding: 4px 10px; font-size: 12px; font-weight: 700; background: linear-gradient(90deg, rgba(168,85,247,0.35), rgba(56,189,248,0.32)); color: #f5d0fe; border: 1px solid #c084fc; border-radius: 5px; cursor: pointer; box-shadow: 0 0 10px rgba(192,132,252,0.35);">
          🏪 Market ({{ blackMarketRemainingCount }})
        </button>
        <span
          v-else-if="game.roguelikeBonuses.blackMarketUnlocked"
          title="The Orbital Black Market docks automatically starting at Generation 2"
          style="padding: 4px 8px; font-size: 11px; color: #94a3b8; background: rgba(15,23,42,0.45); border: 1px dashed rgba(148,163,184,0.35); border-radius: 5px;">
          🏪 Market (Gen 2)
        </span>
        <button
          type="button"
          @click="toggleDebugEvents"
          title="Debug mode: automatically trigger Mars Defense every generation and allow instant manual triggers"
          :style="game.roguelikeBonuses.debugEvents ? 'padding: 4px 8px; font-size: 11px; background: rgba(160,80,255,0.45); color: #f0dcff; border: 1px solid #b57bff; border-radius: 4px; cursor: pointer;' : 'padding: 4px 8px; font-size: 11px; background: rgba(255,255,255,0.08); color: #bbb; border: 1px solid rgba(255,255,255,0.25); border-radius: 4px; cursor: pointer;'">
          🐛 Debug: {{ game.roguelikeBonuses.debugEvents ? 'ON' : 'OFF' }}
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="toggleDebugMaxLuck"
          title="Debug Max Luck: override Luck to 200 to max out Mythic relic, Card Edition, and event drop odds"
          :style="game.roguelikeBonuses.debugMaxLuck ? 'padding: 4px 8px; font-size: 11px; background: rgba(34,197,94,0.38); color: #dcfce7; border: 1px solid #4ade80; border-radius: 4px; cursor: pointer; font-weight: 700;' : 'padding: 4px 8px; font-size: 11px; background: rgba(34,197,94,0.14); color: #86efac; border: 1px solid rgba(74,222,128,0.45); border-radius: 4px; cursor: pointer; font-weight: 600;'">
          🍀 Max Luck: {{ game.roguelikeBonuses.debugMaxLuck ? 'ON' : 'OFF' }}
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="triggerDebugMarket"
          title="Immediately stock/refresh and open the Orbital Black Market (works even on Gen 1)"
          style="padding: 4px 8px; font-size: 11px; background: rgba(168,85,247,0.32); color: #f5d0fe; border: 1px solid #c084fc; border-radius: 4px; cursor: pointer; font-weight: 600;">
          🏪 Open Market
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="triggerDebugEvent('mars_defense')"
          title="Launch Mars Defense (Space Invaders)"
          style="padding: 4px 8px; font-size: 11px; background: rgba(244,164,96,0.28); color: #ffe2b8; border: 1px solid #f4a460; border-radius: 4px; cursor: pointer; font-weight: 600;">
          👾 Defense
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="triggerDebugEvent('asteroid_sweeper')"
          title="Launch Asteroid Sweeper (Space Minesweeper + hidden Relic)"
          style="padding: 4px 8px; font-size: 11px; background: rgba(56,189,248,0.24); color: #e0f2fe; border: 1px solid #38bdf8; border-radius: 4px; cursor: pointer; font-weight: 600;">
          ☄️ Sweeper
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="triggerDebugEvent('solar_flare')"
          title="Launch Solar Flare Runner (Pod Dodger + Relic Pod)"
          style="padding: 4px 8px; font-size: 11px; background: rgba(251,146,60,0.28); color: #ffedd5; border: 1px solid #fb923c; border-radius: 4px; cursor: pointer; font-weight: 600;">
          ☀️ Solar Flare
        </button>
        <button
          v-if="game.roguelikeBonuses.debugEvents"
          type="button"
          @click="triggerDebugRelic"
          title="Immediately open a 1-of-3 Relic Draft"
          style="padding: 4px 8px; font-size: 11px; background: rgba(192,132,252,0.28); color: #f3e8ff; border: 1px solid #c084fc; border-radius: 4px; cursor: pointer; font-weight: 600;">
          🎁 Relic
        </button>
        <button
          @click="abortRoguelikeRun"
          title="End run early and receive 50% of XP earned so far"
          style="padding: 4px 10px; font-size: 12px; background: rgba(170,68,68,0.85); color: #fff; border: 1px solid #c66; border-radius: 4px; cursor: pointer;">
          Abort Run
        </button>
      </div>
      <div
        v-if="game.roguelikeBonuses.chosenRelics && game.roguelikeBonuses.chosenRelics.length > 0"
        style="flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding-top: 6px; border-top: 1px solid rgba(244,164,96,0.25);">
        <span style="color: #f4a460; font-weight: bold; font-size: 12px;">Relics:</span>
        <span
          v-for="relic in game.roguelikeBonuses.chosenRelics"
          :key="relic.id"
          :title="'[' + relic.rarity.toUpperCase() + '] ' + relic.description"
          :style="relicChipStyle(relic.rarity)">
          ✦ {{ relic.name }}
        </span>
      </div>
      <div
        v-if="game.roguelikeBonuses.contracts && game.roguelikeBonuses.contracts.length > 0"
        style="flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 10px; align-items: stretch; padding-top: 8px; border-top: 1px solid rgba(244,164,96,0.25);">
        <span style="color: #8cf; font-weight: bold; font-size: 12px; align-self: center;">Contracts:</span>
        <ContractCard
          v-for="contract in game.roguelikeBonuses.contracts"
          :key="contract.id"
          :contract="contract"
        />
      </div>
    </div>

    <MarsDefenseGame
      v-if="game.roguelikeBonuses && game.roguelikeBonuses.pendingEvent && game.roguelikeBonuses.pendingEvent.type === 'mars_defense' && game.phase !== 'end'"
      :event="game.roguelikeBonuses.pendingEvent"
      :player-id="playerView.id"
      :luck="game.roguelikeBonuses.totalLuck || 0"
      @resolved="onRandomEventResolved"
    />

    <AsteroidSweeperGame
      v-if="game.roguelikeBonuses && game.roguelikeBonuses.pendingEvent && game.roguelikeBonuses.pendingEvent.type === 'asteroid_sweeper' && game.phase !== 'end'"
      :event="game.roguelikeBonuses.pendingEvent"
      :player-id="playerView.id"
      @resolved="onRandomEventResolved"
    />

    <SolarFlareGame
      v-if="game.roguelikeBonuses && game.roguelikeBonuses.pendingEvent && game.roguelikeBonuses.pendingEvent.type === 'solar_flare' && game.phase !== 'end'"
      :event="game.roguelikeBonuses.pendingEvent"
      :player-id="playerView.id"
      @resolved="onRandomEventResolved"
    />

    <RelicDraftModal
      v-if="game.roguelikeBonuses && game.roguelikeBonuses.pendingRelicDraft && !game.roguelikeBonuses.pendingEvent && game.phase !== 'end'"
      :draft="game.roguelikeBonuses.pendingRelicDraft"
      :player-id="playerView.id"
      :player-mc="playerView.thisPlayer.megacredits"
      @claimed="onRandomEventResolved"
      @rerolled="onRandomEventResolved"
    />

    <ContractDraftModal
      v-if="game.roguelikeBonuses && game.roguelikeBonuses.pendingContractDraft && !game.roguelikeBonuses.pendingEvent && !game.roguelikeBonuses.pendingRelicDraft && game.phase !== 'end'"
      :draft="game.roguelikeBonuses.pendingContractDraft"
      :player-id="playerView.id"
      @accepted="onRandomEventResolved"
    />

    <BlackMarketModal
      v-if="showBlackMarket && game.roguelikeBonuses && game.roguelikeBonuses.blackMarket && !game.roguelikeBonuses.pendingEvent && !game.roguelikeBonuses.pendingRelicDraft && !game.roguelikeBonuses.pendingContractDraft && game.phase !== 'end'"
      :market="game.roguelikeBonuses.blackMarket"
      :player-id="playerView.id"
      :player-mc="playerView.thisPlayer.megacredits"
      :hand-cards="playerView.cardsInHand"
      :card-editions="game.roguelikeBonuses.cardEditions"
      @close="showBlackMarket = false"
      @updated="onRandomEventResolved"
    />

    <MechanicTutorialModal
      v-if="activeMechanicTutorialId && game.roguelikeProfileId"
      :tutorial-id="activeMechanicTutorialId"
      :profile-id="game.roguelikeProfileId"
      @dismissed="onTutorialDismissed"
      @dismissed-all="onTutorialDismissedAll"
    />

    <div v-if="game.phase === 'end'">
      <div class="player-home-block">
        <DynamicTitle title="This game is over!" :color="thisPlayer.color" />
        <a :href="'the-end?id='+ playerView.id" v-i18n>Go to game results</a>
      </div>
    </div>

    <Sidebar
      :actingPlayer="isPlayerActing(playerView)"
      :playerColor="thisPlayer.color"
      :generation="game.generation"
      :coloniesCount="game.colonies.length"
      :temperature="game.temperature"
      :oxygen="game.oxygenLevel"
      :oceans="game.oceans"
      :venus="game.venusScaleLevel"
      :turmoil="game.turmoil"
      :moonData="game.moon"
      :gameOptions="game.gameOptions"
      :playerNumber="playerView.players.length"
      :lastSoloGeneration="game.lastSoloGeneration"
      :deckSize="game.deckSize"
      :discardPileSize="game.discardPileSize"
      :otherDeckSizes="game.otherDeckSizes" />

    <div v-if="thisPlayer.tableau.length > 0">
      <div class="player-home-block">
        <GameBoardView
          ref="gameBoardView"
          :game="game"
          :tileView="tileView"
          :players="playerView.players"
          @toggleTileView="cycleTileView()"
        />
      </div>

      <a class="hotkey-target"></a>
      <PlayersOverview class="player-home-block player-home-block--players nofloat" :playerView="playerView" id="shortkey-playersoverview" />

      <a class="hotkey-target"></a>
      <div class="player-home-block nofloat">
        <LogPanel :viewModel="playerView" :step="game.step" @spaceClicked="onSpaceClicked" />
      </div>

      <a class="hotkey-target"></a>
      <div class="player-home-block player-home-block--actions nofloat">
        <a name="actions" class="player-home-anchor"></a>
        <DynamicTitle title="Actions" :color="thisPlayer.color" />
        <WaitingFor v-if="game.phase !== 'end'" :playerView="playerView" :waitingfor="playerView.waitingFor" :requestId="playerView.requestId" />
      </div>

      <div class="player-home-block player-home-block--hand" v-if="playerView.draftedCards.length > 0">
        <DynamicTitle title="Drafted cards" :color="thisPlayer.color" />
        <div v-for="card in playerView.draftedCards" :key="card.name" class="cardbox">
          <Card :card="card" />
        </div>
      </div>

      <a name="cards" class="player-home-anchor"></a>
      <div class="player-home-block player-home-block--hand" v-if="cardsInHandCount > 0" id="shortkey-hand">
        <div class="hiding-card-button-row">
          <DynamicTitle title="Cards In Hand" :color="thisPlayer.color" />
          <div :class="getHideButtonClass('HAND')" @click.prevent="toggle('HAND')">
            <div class="played-cards-count">{{ cardsInHandCount.toString() }}</div>
            <div class="played-cards-selection" v-i18n>{{ getToggleLabel('HAND') }}</div>
          </div>
          <div class="text-overview" v-i18n>[ toggle cards in hand ]</div>
          <CardSortButtons v-model:sortOrder="handSortOrder" />
        </div>
        <SortableCards v-show="isVisible('HAND')" :playerId="playerView.id" :cards="allCardsInHand" v-model:sortOrder="handSortOrder" />
      </div>

      <div class="player-home-block player-home-block--cards">
        <div class="hiding-card-button-row">
          <DynamicTitle title="Played Cards" :color="thisPlayer.color" />
          <div class="played-cards-filters">
            <div :class="getHideButtonClass('ACTIVE')" @click.prevent="toggle('ACTIVE')">
              <div class="played-cards-count">{{ activeTableauCount }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('ACTIVE') }}</div>
            </div>
            <div :class="getHideButtonClass('AUTOMATED')" @click.prevent="toggle('AUTOMATED')">
              <div class="played-cards-count">{{ automatedTableauCount }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('AUTOMATED') }}</div>
            </div>
            <div :class="getHideButtonClass('EVENT')" @click.prevent="toggle('EVENT')">
              <div class="played-cards-count">{{ eventTableauCount }}</div>
              <div class="played-cards-selection" v-i18n>{{ getToggleLabel('EVENT') }}</div>
            </div>
          </div>
          <div class="text-overview" v-i18n>[ toggle cards filters ]</div>
        </div>
        <div v-for="card in getCardsByType(thisPlayer.tableau, [CardType.CORPORATION])" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" :cubeColor="thisPlayer.color" />
        </div>
        <div v-for="card in getCardsByType(thisPlayer.tableau, [CardType.CEO])" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" :cubeColor="thisPlayer.color" />
        </div>
        <div v-show="isVisible('ACTIVE')" v-for="card in activeTableauCards" :key="card.name" class="cardbox">
          <Card :card="card" :actionUsed="isCardActivated(card, thisPlayer)" :cubeColor="thisPlayer.color">
            <button
              v-if="isAutoActionEligible(card.name)"
              type="button"
              :title="isAutoActionEnabled(card.name) ? 'Auto-Action ON: runs automatically at start of each generation (click to turn off)' : 'Enable Auto-Action: automatically run this free action at the start of each generation'"
              :style="isAutoActionEnabled(card.name)
                ? 'position: absolute; top: -11px; left: 6px; z-index: 15; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: 0.4px; cursor: pointer; background: linear-gradient(90deg, #16a34a, #22c55e); color: #fff; border: 1px solid #86efac; box-shadow: 0 2px 8px rgba(34,197,94,0.55);'
                : 'position: absolute; top: -11px; left: 6px; z-index: 15; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: 0.4px; cursor: pointer; background: rgba(15,23,42,0.92); color: #94a3b8; border: 1px solid rgba(148,163,184,0.55); box-shadow: 0 2px 6px rgba(0,0,0,0.5);'"
              @click.stop="toggleAutoActionCard(card.name)"
            >
              {{ isAutoActionEnabled(card.name) ? '⚡ AUTO ON' : '⚡ Auto' }}
            </button>
          </Card>
        </div>

        <StackedCards v-show="isVisible('AUTOMATED')" :cards="automatedTableauCards" />

        <StackedCards v-show="isVisible('EVENT')" :cards="eventTableauCards" />

      </div>

      <div v-if="thisPlayer.selfReplicatingRobotsCards.length > 0" class="player-home-block">
        <DynamicTitle title="Self-replicating Robots cards" :color="thisPlayer.color" />
        <div>
          <div v-for="card in thisPlayer.selfReplicatingRobotsCards" :key="card.name" class="cardbox">
            <Card :card="card" />
          </div>
        </div>
      </div>
    </div>

    <div v-if="thisPlayer.underworldData.tokens.length > 0">
      <DynamicTitle title="Claimed Underground Resource Tokens" :color="thisPlayer.color" />
      <UndergroundTokens :underworldData="thisPlayer.underworldData" />
    </div>

    <template v-if="thisPlayer.tableau.length === 0">
      <PlayerSetupView :playerView="playerView" :tileView="tileView" @toggleTileView="cycleTileView()" />
    </template>

    <div v-if="game.colonies.length > 0" class="player-home-block" ref="colonies" id="shortkey-colonies">
      <a name="colonies" class="player-home-anchor hotkey-target"></a>
      <DynamicTitle title="Colonies" :color="thisPlayer.color" />
      <div class="colonies-fleets-cont">
        <div class="colonies-player-fleets" v-for="colonyPlayer in playerView.players" :key="colonyPlayer.color">
          <div :class="'colonies-fleet colonies-fleet-'+ colonyPlayer.color" v-for="idx in getFleetsCountRange(colonyPlayer)" :key="idx"></div>
        </div>
      </div>
      <div class="player-home-colony-cont">
        <div class="player-home-colony" v-for="colony in game.colonies" :key="colony.name">
          <Colony :colony="colony" :active="colony.isActive" />
        </div>
      </div>
    </div>

    <div v-if="playerView.players.length > 1">
      <a :href="'/spectator?id=' +game.spectatorId" target="_blank" rel="noopener noreferrer" v-i18n>Spectator link</a>
    </div>
    <PurgeWarning :expectedPurgeTimeMs="game.expectedPurgeTimeMs" />
    <KeyboardShortcuts v-show="keyboardShortcutOpened" @close="keyboardShortcutOpened = false" />
  </div>
</template>

<script lang="ts">
import {defineComponent} from 'vue';

import Card from '@/client/components/card/Card.vue';
import PlayersOverview from '@/client/components/overview/PlayersOverview.vue';
import WaitingFor from '@/client/components/WaitingFor.vue';
import Sidebar from '@/client/components/Sidebar.vue';
import Colony from '@/client/components/colonies/Colony.vue';
import LogPanel from '@/client/components/logpanel/LogPanel.vue';
import GameBoardView from '@/client/components/GameBoardView.vue';
import PlayerSetupView from '@/client/components/PlayerSetupView.vue';
import DynamicTitle from '@/client/components/common/DynamicTitle.vue';
import SortableCards from '@/client/components/SortableCards.vue';
import CardSortButtons from '@/client/components/CardSortButtons.vue';
import {SortOrder} from '@/client/utils/SortOrder';
import TopBar from '@/client/components/TopBar.vue';
import StackedCards from '@/client/components/StackedCards.vue';
import PurgeWarning from '@/client/components/common/PurgeWarning.vue';
import UndergroundTokens from '@/client/components/underworld/UndergroundTokens.vue';
import KeyboardShortcuts from '@/client/components/KeyboardShortcuts.vue';
import {getPreferences, Preferences, PreferencesManager} from '@/client/utils/PreferencesManager';
import {GameModel} from '@/common/models/GameModel';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {CardType} from '@/common/cards/CardType';
import {getCardsByType, isCardActivated} from '@/client/utils/CardUtils';
import {sortActiveCards} from '@/client/utils/ActiveCardsSortingOrder';
import {CardModel} from '@/common/models/CardModel';
import {getCardOrThrow} from '../cards/ClientCardManifest';
import {HomeMixin} from '@/client/mixins/HomeMixin';
import {setRoguelikeCardEditions, setRoguelikeCardInfo, setRoguelikeCardSellValueBonus} from '@/client/utils/RoguelikeCardInfo';
import {roguelikeFetch} from '@/client/utils/firebaseAuth';
import {setDocumentTitle} from '@/client/utils/documentTitle';
import {vueRoot} from '@/client/components/vueRoot';
import {paths} from '@/common/app/paths';
import MarsDefenseGame from '@/client/components/roguelike/MarsDefenseGame.vue';
import AsteroidSweeperGame from '@/client/components/roguelike/AsteroidSweeperGame.vue';
import SolarFlareGame from '@/client/components/roguelike/SolarFlareGame.vue';
import RelicDraftModal from '@/client/components/roguelike/RelicDraftModal.vue';
import LuckTooltip from '@/client/components/roguelike/LuckTooltip.vue';
import ContractCard from '@/client/components/roguelike/ContractCard.vue';
import ContractDraftModal from '@/client/components/roguelike/ContractDraftModal.vue';
import BlackMarketModal from '@/client/components/roguelike/BlackMarketModal.vue';
import MechanicTutorialModal from '@/client/components/roguelike/MechanicTutorialModal.vue';
import {ALL_MECHANIC_TUTORIAL_IDS, MechanicTutorialId} from '@/common/roguelike/MechanicTutorials';

type PlayerHomeModel = {
  showHand: boolean;
  showActiveCards: boolean;
  showAutomatedCards: boolean;
  showEventCards: boolean;
  /** Current sort order of the hand, or undefined before the player picks one and after they reorder by hand. */
  handSortOrder: SortOrder | undefined;
  showBlackMarket: boolean;
  localDismissedTutorials: MechanicTutorialId[];
}

type ToggleableCardType = 'HAND' | 'ACTIVE' | 'AUTOMATED' | 'EVENT';

const typeToDataModel: Record<ToggleableCardType, {key: Exclude<keyof PlayerHomeModel, 'handSortOrder' | 'showBlackMarket' | 'localDismissedTutorials'>, preference: keyof Preferences}> = {
  HAND: {key: 'showHand', preference: 'hide_hand'},
  ACTIVE: {key: 'showActiveCards', preference: 'hide_active_cards'},
  AUTOMATED: {key: 'showAutomatedCards', preference: 'hide_automated_cards'},
  EVENT: {key: 'showEventCards', preference: 'hide_event_cards'},
} as const;

export default defineComponent({
  name: 'PlayerHome',
  mixins: [HomeMixin],
  data(): PlayerHomeModel {
    const preferences = getPreferences();
    return {
      showHand: !preferences.hide_hand,
      showActiveCards: !preferences.hide_active_cards,
      showAutomatedCards: !preferences.hide_automated_cards,
      showEventCards: !preferences.hide_event_cards,
      handSortOrder: undefined,
      showBlackMarket: false,
      localDismissedTutorials: [],
    };
  },
  watch: {
    showHand: function hide_hand() {
      PreferencesManager.INSTANCE.set('hide_hand', !this.showHand);
    },
    showActiveCards: function toggle_active_cards() {
      PreferencesManager.INSTANCE.set('hide_active_cards', !this.showActiveCards);
    },
    showAutomatedCards: function toggle_automated_cards() {
      PreferencesManager.INSTANCE.set('hide_automated_cards', !this.showAutomatedCards);
    },
    showEventCards: function toggle_event_cards() {
      PreferencesManager.INSTANCE.set('hide_event_cards', !this.showEventCards);
    },
    'game.roguelikeCardInfo'(info) {
      setRoguelikeCardInfo(info);
    },
    'game.roguelikeBonuses'(bonuses) {
      setRoguelikeCardEditions(bonuses?.cardEditions);
      setRoguelikeCardSellValueBonus(bonuses?.cardSellValueBonus);
    },
  },
  props: {
    playerView: {
      type: Object as () => PlayerViewModel,
      required: true,
    },
  },
  computed: {
    thisPlayer(): PublicPlayerModel {
      return this.playerView.thisPlayer;
    },
    game(): GameModel {
      return this.playerView.game;
    },
    blackMarketRemainingCount(): number {
      const offers = this.game.roguelikeBonuses?.blackMarket?.offers;
      if (!offers) {
        return 0;
      }
      return offers.filter((o) => !o.sold).length;
    },
    activeMechanicTutorialId(): MechanicTutorialId | undefined {
      const b = this.game.roguelikeBonuses;
      if (!b || !this.game.roguelikeProfileId || this.game.phase === 'end') {
        return undefined;
      }
      const seen = new Set<MechanicTutorialId>([
        ...(b.seenTutorials ?? []),
        ...this.localDismissedTutorials,
      ]);
      if (!seen.has('first_run')) {
        return 'first_run';
      }
      if ((b.pendingContractDraft || (b.contracts && b.contracts.length > 0)) && !seen.has('contracts')) {
        return 'contracts';
      }
      if ((b.pendingRelicDraft || (b.chosenRelics && b.chosenRelics.length > 0)) && !seen.has('relics')) {
        return 'relics';
      }
      if (b.pendingEvent && !seen.has('random_event')) {
        return 'random_event';
      }
      if (b.blackMarket && !seen.has('black_market')) {
        return 'black_market';
      }
      if (b.cardEditions && Object.keys(b.cardEditions).length > 0 && !seen.has('card_editions')) {
        return 'card_editions';
      }
      if (b.autoActionEligibleCards && b.autoActionEligibleCards.length > 0 && !seen.has('auto_actions')) {
        return 'auto_actions';
      }
      return undefined;
    },
    CardType(): typeof CardType {
      return CardType;
    },
    cardsInHandCount(): number {
      const playerView = this.playerView;
      return playerView.cardsInHand.length + playerView.preludeCardsInHand.length + playerView.ceoCardsInHand.length;
    },
    allCardsInHand(): Array<CardModel> {
      const playerView = this.playerView;
      return playerView.preludeCardsInHand
        .concat(playerView.ceoCardsInHand)
        .concat(playerView.cardsInHand);
    },
    activeTableauCount(): number {
      return getCardsByType(this.thisPlayer.tableau, [CardType.ACTIVE]).length;
    },
    automatedTableauCount(): number {
      return getCardsByType(this.thisPlayer.tableau, [CardType.AUTOMATED, CardType.PRELUDE]).length;
    },
    eventTableauCount(): number {
      return getCardsByType(this.thisPlayer.tableau, [CardType.EVENT]).length;
    },
    activeTableauCards(): Array<CardModel> {
      const cards = getCardsByType(this.thisPlayer.tableau, [CardType.ACTIVE, CardType.PRELUDE]);
      return [...sortActiveCards(cards.filter((c) => this.isActive(c)))];
    },
    automatedTableauCards(): Array<CardModel> {
      const cards = getCardsByType(this.thisPlayer.tableau, [CardType.AUTOMATED, CardType.PRELUDE]);
      return cards.filter((c) => this.isNotActive(c));
    },
    eventTableauCards(): Array<CardModel> {
      return [...getCardsByType(this.thisPlayer.tableau, [CardType.EVENT])];
    },
    getCardsByType(): typeof getCardsByType {
      return getCardsByType;
    },
    isCardActivated(): typeof isCardActivated {
      return isCardActivated;
    },
    sortActiveCards(): typeof sortActiveCards {
      return sortActiveCards;
    },
  },

  created() {
    setRoguelikeCardInfo(this.game.roguelikeCardInfo);
    setRoguelikeCardEditions(this.game.roguelikeBonuses?.cardEditions);
    setRoguelikeCardSellValueBonus(this.game.roguelikeBonuses?.cardSellValueBonus);
  },

  beforeUnmount() {
    setRoguelikeCardInfo(undefined);
    setRoguelikeCardEditions(undefined);
    setRoguelikeCardSellValueBonus(undefined);
  },

  components: {
    DynamicTitle,
    Card,
    PlayersOverview,
    WaitingFor,
    Sidebar,
    Colony,
    LogPanel,
    SortableCards,
    CardSortButtons,
    TopBar,
    GameBoardView,
    PlayerSetupView,
    StackedCards,
    PurgeWarning,
    UndergroundTokens,
    KeyboardShortcuts,
    MarsDefenseGame,
    AsteroidSweeperGame,
    SolarFlareGame,
    RelicDraftModal,
    LuckTooltip,
    ContractCard,
    ContractDraftModal,
    BlackMarketModal,
    MechanicTutorialModal,
  },
  methods: {
    isPlayerActing(playerView: PlayerViewModel) : boolean {
      return playerView.players.length > 1 && playerView.waitingFor !== undefined && !playerView.waitingFor.optional;
    },
    getFleetsCountRange(player: PublicPlayerModel): Array<number> {
      const fleetsRange = [];
      for (let i = 0; i < player.fleetSize - player.tradesThisGeneration; i++) {
        fleetsRange.push(i);
      }
      return fleetsRange;
    },
    toggle(type: ToggleableCardType): void {
      this[typeToDataModel[type].key] = !this[typeToDataModel[type].key];
    },
    isVisible(type: ToggleableCardType): boolean {
      return this[typeToDataModel[type].key];
    },
    getToggleLabel(hideType: ToggleableCardType): string {
      const val = this[typeToDataModel[hideType].key];
      return val ? '✔' : '';
    },
    getHideButtonClass(hideType: ToggleableCardType): string {
      const prefix = 'hiding-card-button ';
      switch (hideType) {
      case 'HAND':
        return prefix + (this.showHand ? 'hand-toggle' : 'hand-toggle-transparent');
      case 'ACTIVE':
        return prefix + (this.showActiveCards ? 'active' : 'active-transparent');
      case 'AUTOMATED':
        return prefix + (this.showAutomatedCards ? 'automated' : 'automated-transparent');
      case 'EVENT':
        return prefix + (this.showEventCards ? 'event' : 'event-transparent');
      }
    },
    delta(value: number): string {
      if (value > 0) {
        return '+' + value;
      }
      if (value < 0) {
        return String(value);
      }
      return '+0';
    },
    rogueColor(value: number): string {
      const color = value > 0 ? '#7d7' : value < 0 ? '#e88' : '#ccc';
      return 'color: ' + color + ';';
    },
    async toggleDebugEvents() {
      const next = !this.game.roguelikeBonuses?.debugEvents;
      try {
        localStorage.setItem('tm_roguelike_debug_events', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      try {
        const res = await roguelikeFetch(`/${paths.API_ROGUELIKE_DEBUG_EVENT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id, action: 'toggle', enabled: next}),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
        }
      } catch (e) {
        console.error('Error toggling debug events:', e);
      }
    },
    async toggleDebugMaxLuck() {
      const next = !this.game.roguelikeBonuses?.debugMaxLuck;
      try {
        const res = await roguelikeFetch(`/${paths.API_ROGUELIKE_DEBUG_EVENT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id, action: 'toggle_max_luck', enabled: next}),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
        }
      } catch (e) {
        console.error('Error toggling debug max luck:', e);
      }
    },
    async triggerDebugEvent(eventType?: string) {
      try {
        const res = await roguelikeFetch(`/${paths.API_ROGUELIKE_DEBUG_EVENT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id, action: 'trigger', eventType}),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
        }
      } catch (e) {
        console.error('Error triggering debug event:', e);
      }
    },
    async triggerDebugRelic() {
      try {
        const res = await roguelikeFetch(`/${paths.API_ROGUELIKE_DEBUG_EVENT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id, action: 'trigger_relic'}),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
        }
      } catch (e) {
        console.error('Error triggering debug relic:', e);
      }
    },
    async triggerDebugMarket() {
      try {
        const res = await roguelikeFetch(`/${paths.API_ROGUELIKE_DEBUG_EVENT}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id, action: 'trigger_market'}),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
          this.showBlackMarket = true;
        }
      } catch (e) {
        console.error('Error triggering debug market:', e);
      }
    },
    relicChipStyle(rarity: string): string {
      const palette: Record<string, {bg: string; border: string; color: string}> = {
        common: {bg: 'rgba(148,163,184,0.18)', border: '#94a3b8', color: '#e2e8f0'},
        uncommon: {bg: 'rgba(74,222,128,0.18)', border: '#4ade80', color: '#bbf7d0'},
        rare: {bg: 'rgba(56,189,248,0.2)', border: '#38bdf8', color: '#bae6fd'},
        epic: {bg: 'rgba(192,132,252,0.22)', border: '#c084fc', color: '#f3e8ff'},
        legendary: {bg: 'rgba(251,191,36,0.24)', border: '#fbbf24', color: '#fef08a'},
        mythic: {bg: 'rgba(255,46,99,0.26)', border: '#ff2e63', color: '#ffd1e0'},
      };
      const c = palette[rarity] ?? palette.common;
      return `padding: 2px 8px; background: ${c.bg}; border: 1px solid ${c.border}; border-radius: 999px; font-size: 12px; color: ${c.color};`;
    },
    onRandomEventResolved() {
      vueRoot(this).updatePlayer();
    },
    onTutorialDismissed(id: MechanicTutorialId) {
      if (!this.localDismissedTutorials.includes(id)) {
        this.localDismissedTutorials.push(id);
      }
    },
    onTutorialDismissedAll() {
      this.localDismissedTutorials = [...ALL_MECHANIC_TUTORIAL_IDS];
    },
    isAutoActionEligible(cardName: string): boolean {
      const list = this.game.roguelikeBonuses?.autoActionEligibleCards as ReadonlyArray<string> | undefined;
      return Boolean(list && list.includes(cardName));
    },
    isAutoActionEnabled(cardName: string): boolean {
      const list = this.game.roguelikeBonuses?.autoActionCards as ReadonlyArray<string> | undefined;
      return Boolean(list && list.includes(cardName));
    },
    async toggleAutoActionCard(cardName: string): Promise<void> {
      const nextEnabled = !this.isAutoActionEnabled(cardName);
      try {
        const res = await fetch(`/${paths.API_ROGUELIKE_AUTO_ACTION}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            playerId: this.playerView.id,
            cardName,
            enabled: nextEnabled,
          }),
        });
        if (res.ok) {
          vueRoot(this).updatePlayer();
        }
      } catch (e) {
        console.error('Error toggling auto-action card:', e);
      }
    },
    async abortRoguelikeRun() {
      if (!confirm('Are you sure you want to abort this run? You will receive 50% of the XP earned so far.')) {
        return;
      }
      try {
        const response = await roguelikeFetch('/api/roguelike/abort', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({playerId: this.playerView.id}),
        });
        if (response.ok) {
          vueRoot(this).updatePlayer();
        } else {
          alert('Failed to abort run');
        }
      } catch (e) {
        console.error('Error aborting run:', e);
        alert('Failed to abort run');
      }
    },
    isActive(cardModel: CardModel): boolean {
      const card = getCardOrThrow(cardModel.name);
      return card.type === CardType.ACTIVE || card.hasAction;
    },
    isNotActive(cardModel: CardModel): boolean {
      return !getCardOrThrow(cardModel.name).hasAction;
    },
  },
  mounted() {
    setDocumentTitle(this.game.name);
  },
});

</script>
