<template>
  <div class="card-container filter-div hover-hide-res" :class="cardClasses" :style="cardContainerStyle">
    <div class="card-content-wrapper" v-i18n @mouseover="hovering = true" @mouseleave="hovering = false">
      <div v-if="!isStandardProject" class="card-cost-and-tags">
        <CardCost :amount="cost" :newCost="reducedCost" />
        <div v-if="showPlayerCube" :class="playerCubeClass"></div>
        <CardHelp v-if="helpText !== undefined" :name="card.name" :helpText="helpText" :hovering="hovering" />
        <CardTags :tags="tags" />
      </div>
      <CardTitle :title="card.name" :type="cardType" />
      <CardContent
        :metadata="cardMetadata"
        :requirements="cardRequirements"
        :isCorporation="isCorporationCard"
        :bottomPadding="bottomPadding" />
    </div>
    <CardExpansion :expansion="cardExpansion" :isCorporation="isCorporationCard" :isResourceCard="isResourceCard" :compatibility="cardCompatibility" />
    <CardResourceCounter v-if="hasResourceType" :amount="resourceAmount" :type="resourceType" />
    <CardVictoryPoints v-if="cardMetadata.victoryPoints" :victoryPoints="cardMetadata.victoryPoints" />
    <CardExtraContent :card="card" />
    <div v-if="customCardRarity"
      :style="relicRarityBadgeStyle"
      :title="relicRarityTitle">
      {{ relicRarityLabel }}
    </div>
    <div v-if="cardEdition"
      :style="cardEditionBadgeStyle"
      :title="cardEditionTitle">
      {{ cardEditionLabel }}
    </div>
    <div v-if="showRoguelikeProgressBadge"
      :style="roguelikeBadgeStyle"
      :title="roguelikeBadgeTitle">
      <span v-if="upgradeRankCount > 0" style="color: #fde047; margin-right: 2px;">✦</span>L{{ roguelikeBadge!.level }} <span style="opacity: 0.85;">×{{ roguelikeBadge!.timesPlayed }}</span>
    </div>
    <div v-if="roguelikeBonusChips.length > 0"
      style="position: absolute; bottom: 4px; left: 4px; right: 4px; z-index: 12; display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; pointer-events: none;">
      <span v-for="chip in roguelikeBonusChips" :key="chip.label"
        :style="chip.style"
        :title="chip.title">
        {{ chip.label }}
      </span>
    </div>
    <slot></slot>
  </div>
</template>

<script lang="ts">

import {defineComponent} from 'vue';

import {CardModel} from '@/common/models/CardModel';
import CardTitle from './CardTitle.vue';
import CardResourceCounter from './CardResourceCounter.vue';
import CardCost from './CardCost.vue';
import CardExtraContent from './CardExtraContent.vue';
import CardExpansion from './CardExpansion.vue';
import CardTags from './CardTags.vue';
import CardVictoryPoints from './CardVictoryPoints.vue';
import CardContent from './CardContent.vue';
import CardHelp from './CardHelp.vue';
import {CardType} from '@/common/cards/CardType';
import {CardMetadata} from '@/common/cards/CardMetadata';
import {Tag} from '@/common/cards/Tag';
import {getPreferences} from '@/client/utils/PreferencesManager';
import {CardResource} from '@/common/CardResource';
import {getCardOrThrow} from '@/client/cards/ClientCardManifest';
import {ClientCard} from '@/common/cards/ClientCard';
import {Color} from '@/common/Color';
import {CardRequirementDescriptor} from '@/common/cards/CardRequirementDescriptor';
import {GameModule} from '@/common/cards/GameModule';
import {getRoguelikeCardEdition, getRoguelikeCardInfo, getRoguelikeCardSellValueBonus} from '@/client/utils/RoguelikeCardInfo';
import {RoguelikeCardInfoModel} from '@/common/models/GameModel';
import {RELIC_RARITY_LABELS, RelicRarity, getCustomCardRarity} from '@/common/roguelike/RunRelics';
import {CARD_EDITION_META, CardEdition} from '@/common/roguelike/CardEditions';


export default defineComponent({
  name: 'Card',
  components: {
    CardTitle,
    CardHelp,
    CardResourceCounter,
    CardCost,
    CardExtraContent,
    CardExpansion,
    CardTags,
    CardContent,
    CardVictoryPoints,
  },
  props: {
    card: {
      type: Object as () => CardModel,
      required: true,
    },
    actionUsed: {
      type: Boolean,
      required: false,
      default: false,
    },
    robotCard: {
      type: Object as () => CardModel | undefined,
      required: false,
    },
    // Cube is only shown when actionUsed is true.
    cubeColor: {
      type: String as () => Color,
      required: false,
      default: 'neutral',
    },
    // When true, the card is automatically sized regardless of hover.
    autoTall: {
      type: Boolean,
      required: false,
      default: false,
    },
    // Optional direct roguelike progression info (used outside live games, e.g. Cards tab).
    roguelikeInfo: {
      type: Object as () => RoguelikeCardInfoModel | undefined,
      required: false,
      default: undefined,
    },
  },
  data() {
    return {
      hovering: false,
    };
  },
  computed: {
    cardInstance(): ClientCard {
      return getCardOrThrow(this.card.name);
    },
    cardExpansion(): GameModule {
      return this.cardInstance.module;
    },
    cardCompatibility(): Array<GameModule> {
      return this.cardInstance.compatibility;
    },
    isResourceCard(): boolean {
      if (this.cardInstance.resourceType !== undefined) {
        return true;
      } else {
        return false;
      }
    },
    tags(): Array<Tag> {
      const type = this.cardType;
      const tags = [...this.cardInstance.tags || []];
      tags.forEach((tag, idx) => {
        // Clone are changed on card implementations but that's not passed down directly through the
        // model, however, it sends down the `cloneTag` field. So this function does the substitution.
        if (tag === Tag.CLONE && this.card.cloneTag !== undefined) {
          tags[idx] = this.card.cloneTag;
        }
      });
      if (type === CardType.EVENT) {
        tags.push(Tag.EVENT);
      }
      return tags;
    },
    cost(): number | undefined {
      return this.isProjectCard ? this.cardInstance.cost : undefined;
    },
    reducedCost(): number | undefined {
      return this.isProjectCard ? this.card.calculatedCost : undefined;
    },
    cardType(): CardType {
      return this.cardInstance.type;
    },
    cardClasses(): string {
      const classes = [];
      classes.push('card-' + this.card.name.toLowerCase().replaceAll(' ', '-'));

      if (this.card.isDisabled) {
        classes.push('card-unavailable');
      } else if (!getPreferences().experimental_ui && this.actionUsed) {
        classes.push('card-unavailable');
      }

      if (this.isStandardProject) {
        classes.push('card-standard-project');
      }
      if (this.autoTall) {
        classes.push('card-auto-tall');
      } else if (getPreferences().experimental_ui) {
        classes.push('card-hover-tall');
      }
      const learnerModeOff = !getPreferences().learner_mode;
      if (learnerModeOff && this.isStandardProject && this.card.isDisabled) {
        classes.push('card-hide');
      }
      return classes.join(' ');
    },
    cardMetadata(): CardMetadata {
      return this.cardInstance.metadata;
    },
    cardRequirements(): ReadonlyArray<CardRequirementDescriptor> | undefined {
      return this.cardInstance.requirements;
    },
    resourceAmount(): number {
      return this.card.resources || this.robotCard?.resources || 0;
    },
    isCorporationCard() : boolean {
      return this.cardType === CardType.CORPORATION;
    },
    isPreludeCard(): boolean {
      return this.cardType === CardType.PRELUDE;
    },
    isProjectCard(): boolean {
      const type = this.cardType;
      return type === CardType.AUTOMATED || type === CardType.ACTIVE || type === CardType.EVENT;
    },
    isStandardProject() : boolean {
      return this.cardType === CardType.STANDARD_PROJECT || this.cardType === CardType.STANDARD_ACTION;
    },
    hasResourceType(): boolean {
      return this.card.isSelfReplicatingRobotsCard === true || this.cardInstance.resourceType !== undefined || this.robotCard !== undefined;
    },
    resourceType(): CardResource {
      if (this.robotCard !== undefined || this.card.isSelfReplicatingRobotsCard === true) {
        return CardResource.RESOURCE_CUBE;
      }
      // This last RESOURCE_CUBE is functionally unnecessary and serves to satisfy the type contract.
      return this.cardInstance.resourceType ?? CardResource.RESOURCE_CUBE;
    },
    bottomPadding(): string {
      if (this.cardMetadata.victoryPoints !== undefined) {
        return 'long';
      }
      if (this.hasResourceType) {
        return 'short';
      }
      return '';
    },
    helpText(): string | undefined {
      return this.cardInstance.metadata.helpText;
    },
    showPlayerCube(): boolean {
      return getPreferences().experimental_ui && this.actionUsed;
    },
    playerCubeClass(): string {
      return `board-cube board-cube--${this.cubeColor}`;
    },
    roguelikeBadge(): RoguelikeCardInfoModel | undefined {
      return this.roguelikeInfo ?? getRoguelikeCardInfo(this.card.name);
    },
    customCardRarity(): RelicRarity | undefined {
      return getCustomCardRarity(this.card.name);
    },
    relicRarityLabel(): string {
      const rarity = this.customCardRarity;
      if (!rarity) {
        return '';
      }
      const prefix = rarity === 'mythic' ? '✦ ' : (rarity === 'legendary' ? '★ ' : '◆ ');
      return `${prefix}${RELIC_RARITY_LABELS[rarity].toUpperCase()} RELIC`;
    },
    relicRarityTitle(): string {
      const rarity = this.customCardRarity;
      if (!rarity) {
        return '';
      }
      return `${RELIC_RARITY_LABELS[rarity]} Relic Blueprint Card`;
    },
    relicRarityBadgeStyle(): string {
      const rarity = this.customCardRarity;
      const base = 'position: absolute; top: -9px; left: 50%; transform: translateX(-50%); z-index: 14; ' +
        'padding: 1px 7px; border-radius: 999px; font-size: 9px; font-weight: 800; letter-spacing: 0.6px; ' +
        'white-space: nowrap; pointer-events: none; box-shadow: 0 2px 6px rgba(0,0,0,0.65); ';
      switch (rarity) {
      case 'common':
        return base + 'background: #4b5563; color: #f3f4f6; border: 1px solid #9ca3af;';
      case 'uncommon':
        return base + 'background: #15803d; color: #dcfce7; border: 1px solid #4ade80;';
      case 'rare':
        return base + 'background: #1d4ed8; color: #dbeafe; border: 1px solid #60a5fa;';
      case 'epic':
        return base + 'background: #7e22ce; color: #f3e8ff; border: 1px solid #c084fc;';
      case 'legendary':
        return base + 'background: linear-gradient(90deg, #b45309, #f59e0b); color: #fffbeb; border: 1px solid #fde047;';
      case 'mythic':
        return base + 'background: linear-gradient(90deg, #be123c, #ff2e63, #f472b6); color: #fff1f5; border: 1px solid #fda4af;';
      default:
        return base;
      }
    },
    cardEdition(): CardEdition | undefined {
      return getRoguelikeCardEdition(this.card.name);
    },
    cardSellValueBonus(): number {
      return getRoguelikeCardSellValueBonus(this.card.name);
    },
    cardEditionLabel(): string {
      const ed = this.cardEdition;
      if (!ed) {
        return '';
      }
      if (ed === 'vintage') {
        const totalSell = 1 + this.cardSellValueBonus;
        return `💎 SELL ${totalSell} M€`;
      }
      return CARD_EDITION_META[ed].shortBadge;
    },
    cardEditionTitle(): string {
      const ed = this.cardEdition;
      if (!ed) {
        return '';
      }
      if (ed === 'vintage') {
        const bonus = this.cardSellValueBonus;
        return `Vintage Edition: Sells for ${1 + bonus} M€ via Sell Patents or Orbital Scrapper (+${bonus} M€ bonus, grows +2 M€ each generation held in hand!)`;
      }
      const meta = CARD_EDITION_META[ed];
      return `${meta.label} Edition: ${meta.description}`;
    },
    cardEditionBadgeStyle(): string {
      const ed = this.cardEdition;
      const topOffset = this.customCardRarity ? '10px' : '-9px';
      const base = `position: absolute; top: ${topOffset}; left: 50%; transform: translateX(-50%); z-index: 15; ` +
        'padding: 1px 8px; border-radius: 999px; font-size: 9.5px; font-weight: 800; letter-spacing: 0.4px; ' +
        'white-space: nowrap; pointer-events: none; box-shadow: 0 2px 8px rgba(0,0,0,0.75); ';
      switch (ed) {
      case 'overclocked':
        return base + 'background: linear-gradient(90deg, #0369a1, #0ea5e9); color: #e0f2fe; border: 1px solid #7dd3fc;';
      case 'gilded':
        return base + 'background: linear-gradient(90deg, #b45309, #f59e0b); color: #fffbeb; border: 1px solid #fde047;';
      case 'vintage':
        return base + 'background: linear-gradient(90deg, #0f766e, #14b8a6); color: #ccfbf1; border: 1px solid #5eead4;';
      case 'terra_charged':
        return base + 'background: linear-gradient(90deg, #15803d, #22c55e); color: #dcfce7; border: 1px solid #86efac;';
      case 'echo':
        return base + 'background: linear-gradient(90deg, #a21caf, #e879f9, #38bdf8); color: #fdf4ff; border: 1px solid #f5d0fe;';
      default:
        return base;
      }
    },
    upgradeRankCount(): number {
      const badge = this.roguelikeBadge;
      if (!badge) {
        return 0;
      }
      return (badge.costReduction || 0) +
        (badge.startingMegaCreditsBonus || 0) +
        (badge.deckPositionBonus || 0) +
        (badge.freeDeckPurchase ? 1 : 0) +
        (badge.mastered ? 1 : 0);
    },
    cardContainerStyle(): string {
      // Balatro-style holographic glow for cards imbued with a Card Edition
      const ed = this.cardEdition;
      if (ed && !this.customCardRarity) {
        switch (ed) {
        case 'overclocked':
          return 'box-shadow: 0 0 0 2.5px #38bdf8, 0 0 16px rgba(56,189,248,0.75); border-radius: 10px;';
        case 'gilded':
          return 'box-shadow: 0 0 0 2.5px #fbbf24, 0 0 16px rgba(251,191,36,0.8); border-radius: 10px;';
        case 'vintage':
          return 'box-shadow: 0 0 0 2.5px #2dd4bf, 0 0 16px rgba(45,212,191,0.8); border-radius: 10px;';
        case 'terra_charged':
          return 'box-shadow: 0 0 0 2.5px #4ade80, 0 0 16px rgba(74,222,128,0.75); border-radius: 10px;';
        case 'echo':
          return 'box-shadow: 0 0 0 3px #e879f9, 0 0 20px rgba(232,121,249,0.9), 0 0 8px rgba(56,189,248,0.7); border-radius: 10px;';
        }
      }
      // Fortnite-style rarity colors for cards added to the deck by Blueprint Relics
      const rarity = this.customCardRarity;
      if (rarity) {
        switch (rarity) {
        case 'common':
          return 'box-shadow: 0 0 0 2px #9ca3af, 0 0 10px rgba(156,163,175,0.45); border-radius: 10px;';
        case 'uncommon':
          return 'box-shadow: 0 0 0 2px #22c55e, 0 0 12px rgba(34,197,94,0.55); border-radius: 10px;';
        case 'rare':
          return 'box-shadow: 0 0 0 2.5px #3b82f6, 0 0 15px rgba(59,130,246,0.68); border-radius: 10px;';
        case 'epic':
          return 'box-shadow: 0 0 0 2.5px #a855f7, 0 0 16px rgba(168,85,247,0.72); border-radius: 10px;';
        case 'legendary':
          return 'box-shadow: 0 0 0 3px #f59e0b, 0 0 18px rgba(245,158,11,0.82); border-radius: 10px;';
        case 'mythic':
          return 'box-shadow: 0 0 0 3px #ff2e63, 0 0 22px rgba(255,46,99,0.92); border-radius: 10px;';
        }
      }
      // Visual upgrade hue/glow around upgraded standard cards
      const badge = this.roguelikeBadge;
      if (!badge) {
        return '';
      }
      if (badge.mastered) {
        return 'box-shadow: 0 0 0 2.5px #f59e0b, 0 0 14px rgba(245,158,11,0.58); border-radius: 10px;';
      }
      const ranks = this.upgradeRankCount;
      if (ranks >= 4) {
        return 'box-shadow: 0 0 0 2px #2dd4bf, 0 0 13px rgba(45,212,191,0.52); border-radius: 10px;';
      }
      if (ranks >= 1) {
        return 'box-shadow: 0 0 0 2px #4ade80, 0 0 9px rgba(74,222,128,0.42); border-radius: 10px;';
      }
      return '';
    },
    showRoguelikeProgressBadge(): boolean {
      const badge = this.roguelikeBadge;
      return badge !== undefined && (badge.level > 0 || badge.timesPlayed > 0);
    },
    roguelikeBonusChips(): Array<{label: string; title: string; style: string}> {
      const badge = this.roguelikeBadge;
      if (!badge) {
        return [];
      }
      const chipStyle = 'padding: 2px 6px; border-radius: 3px; font-size: 10px; font-weight: bold; line-height: 1.2; box-shadow: 0 0 2px rgba(0,0,0,0.6);';
      const chips: Array<{label: string; title: string; style: string}> = [];

      if (badge.mastered) {
        chips.push({
          label: '★ MASTERED',
          title: 'Guaranteed in your starting hand',
          style: chipStyle + 'background: #f4a460; color: #000;',
        });
      }
      if (badge.freeDeckPurchase && this.isProjectCard) {
        chips.push({
          label: 'FREE',
          title: 'Free when purchasing this project card into your hand',
          style: chipStyle + 'background: #2a6; color: #fff;',
        });
      }
      if (badge.costReduction > 0 && this.isProjectCard) {
        chips.push({
          label: `-${badge.costReduction} M€`,
          title: `Roguelike upgrade: -${badge.costReduction} M€ to this card's cost`,
          style: chipStyle + 'background: rgba(20,20,30,0.9); color: #7d7;',
        });
      }
      if (badge.startingMegaCreditsBonus > 0 && (this.isCorporationCard || this.isPreludeCard)) {
        chips.push({
          label: `+${badge.startingMegaCreditsBonus} M€`,
          title: `Roguelike upgrade: +${badge.startingMegaCreditsBonus} M€ starting cash`,
          style: chipStyle + 'background: rgba(20,20,30,0.9); color: #7d7;',
        });
      }
      if (badge.deckPositionBonus > 0) {
        chips.push({
          label: `+${badge.deckPositionBonus} deck`,
          title: `Roguelike upgrade: +${badge.deckPositionBonus} deck priority (more likely in opening hand)`,
          style: chipStyle + 'background: rgba(20,20,30,0.9); color: #8cf;',
        });
      }
      return chips;
    },
    roguelikeBadgeTitle(): string {
      const badge = this.roguelikeBadge;
      if (!badge) {
        return '';
      }
      let title = `Roguelike: Level ${badge.level}, played ${badge.timesPlayed} time(s)`;
      if (badge.mastered) {
        title += ' (Mastered)';
      }
      if (badge.freeDeckPurchase) {
        title += ' (Free purchase)';
      }
      if (badge.costReduction > 0) {
        title += ` (-${badge.costReduction} M€ cost)`;
      }
      if (badge.startingMegaCreditsBonus > 0) {
        title += ` (+${badge.startingMegaCreditsBonus} M€ starting)`;
      }
      if (badge.deckPositionBonus > 0) {
        title += ` (+${badge.deckPositionBonus} deck priority)`;
      }
      return title;
    },
    roguelikeBadgeStyle(): string {
      const base = 'position: absolute; top: 2px; right: 2px; z-index: 12; padding: 1px 5px; ' +
        'border-radius: 4px; font-size: 9px; font-weight: bold; line-height: 1.2; pointer-events: none; ' +
        'box-shadow: 0 0 3px rgba(0,0,0,0.7);';
      if (this.roguelikeBadge?.mastered) {
        return base + 'background: rgba(180,83,9,0.94); color: #fef3c7; border: 1px solid #fbbf24;';
      }
      if (this.upgradeRankCount > 0) {
        return base + 'background: rgba(16,60,46,0.94); color: #6ee7b7; border: 1px solid #34d399;';
      }
      return base + 'background: rgba(20,20,30,0.9); color: #7d7;';
    },
  },
});

</script>
