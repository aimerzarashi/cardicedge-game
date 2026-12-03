// カードの部品（card.tsx）が描く中身を、core のカードの値から作る。.tsx は Node が読めず単体テストにできないため、ここに出す
import type {
  BoardTileElement,
  CardRarity,
  CreatureElement,
  EffectDestruction,
  EffectKind,
  ItemCategory,
} from "@/graphql/graphql";
import {
  CARD_TYPE_LABELS,
  CREATURE_ELEMENT_LABELS,
  EFFECT_LABELS,
  type EffectView,
  effectLabel,
  effectView,
  ITEM_CATEGORY_LABELS,
  itemRestrictionsLabel,
  placementRestrictionsLabel,
  RARITY_LABELS,
  type SpellEffectView,
  spellEffectLabel,
} from "../messages.ts";

type Effect = {
  kind: EffectKind;
  value?: number;
  minimum?: number;
  maximum?: number;
  percent?: number;
  constraints?: readonly { elements?: CreatureElement[] }[];
  destructions?: readonly EffectDestruction[];
  amount?: number;
  elements?: readonly CreatureElement[];
};

// core の CardInfo のうち、カードの部品が使う値（一覧・詳細・対戦の手札の query がそろって読んでいるもの）
export type CardInput = {
  name: string;
  rarity: CardRarity;
  cost: number;
} & (
  | {
      __typename: "CreatureCardInfo";
      elements: readonly CreatureElement[];
      attack: number;
      hitPoints: number;
      itemRestrictions: readonly ItemCategory[];
      placementRestrictions: readonly BoardTileElement[];
      effects: readonly Effect[];
    }
  | {
      __typename: "ItemCardInfo";
      category: ItemCategory;
      effects: readonly Effect[];
    }
  | { __typename: "SpellCardInfo"; effect: SpellEffectView }
);

export type CardKind = "creature" | "item" | "spell";

// 表の仮の影絵の形。アイテムは分類ごとに分ける（武器・防具・巻物を絵で見分けられるように。2026-11-20 オーナー）
export type CardArt = "creature" | "weapon" | "armor" | "scroll" | "spell";

const ITEM_ARTS: Record<ItemCategory, CardArt> = {
  WEAPON: "weapon",
  ARMOR: "armor",
  SCROLL: "scroll",
};

export type CardFace = {
  name: string;
  rarity: string;
  kind: CardKind;
  // 表の仮の影絵（絵の値が core に入るまで）
  art: CardArt;
  // 種類の行の文字（「クリーチャー」「アイテム・武器」「スペル」）
  kindLabel: string;
  // クリーチャーの属性（表の地の色と、種類の行のひし形）。ほかは空
  elements: CreatureElement[];
  // コストの帯。いまの core は魔力だけ（手札の枚数と領地の条件はデータが入ってから足す）
  cost: { magic: number };
  stats: { attack: number; hitPoints: number } | null;
  // 能力。name は太字にする効果の名前、text はその値（名前と同じなら出さない）
  abilities: { name: string; text: string }[];
  // 制限（持てないアイテム・置ける土地）。ink-muted の小さな字
  limits: string[];
  // 読み上げ用（記号には文字が無いため）
  ariaLabel: string;
};

const KINDS = {
  CreatureCardInfo: "creature",
  ItemCardInfo: "item",
  SpellCardInfo: "spell",
} as const;

function ability(effect: EffectView): { name: string; text: string } {
  const name = EFFECT_LABELS[effect.kind];
  const text = effectLabel(effect);
  return { name, text: text === name ? "" : text };
}

export function cardFace(card: CardInput): CardFace {
  const base = {
    name: card.name,
    rarity: RARITY_LABELS[card.rarity],
    kind: KINDS[card.__typename],
    cost: { magic: card.cost },
  };
  let face: Omit<CardFace, "ariaLabel">;
  switch (card.__typename) {
    case "CreatureCardInfo":
      face = {
        ...base,
        art: "creature",
        kindLabel: CARD_TYPE_LABELS.CreatureCardInfo,
        elements: [...card.elements],
        stats: { attack: card.attack, hitPoints: card.hitPoints },
        abilities: card.effects.map((e) => ability(effectView(e))),
        limits: [
          ...(card.itemRestrictions.length > 0
            ? [`アイテム制限 ${itemRestrictionsLabel(card.itemRestrictions)}`]
            : []),
          ...(card.placementRestrictions.length > 0
            ? [
                `配置制限 ${placementRestrictionsLabel(card.placementRestrictions)}`,
              ]
            : []),
        ],
      };
      break;
    case "ItemCardInfo":
      face = {
        ...base,
        art: ITEM_ARTS[card.category],
        kindLabel: `${CARD_TYPE_LABELS.ItemCardInfo}・${ITEM_CATEGORY_LABELS[card.category]}`,
        elements: [],
        stats: null,
        abilities: card.effects.map((e) => ability(effectView(e))),
        limits: [],
      };
      break;
    case "SpellCardInfo":
      face = {
        ...base,
        art: "spell",
        kindLabel: CARD_TYPE_LABELS.SpellCardInfo,
        elements: [],
        stats: null,
        // スペルの効果には名前の型が無いので、説明だけを出す
        abilities: [{ name: "", text: spellEffectLabel(card.effect) }],
        limits: [],
      };
      break;
  }
  return { ...face, ariaLabel: cardAriaLabel(face) };
}

// 記号（属性のひし形・コストの帯）には文字が無いので、読み上げ用にすべてを文字で書く
function cardAriaLabel(face: Omit<CardFace, "ariaLabel">): string {
  return [
    `${face.name} 希少度 ${face.rarity}`,
    face.elements.length > 0
      ? `${face.kindLabel} 属性 ${face.elements.map((e) => CREATURE_ELEMENT_LABELS[e]).join("・")}`
      : face.kindLabel,
    `コスト 魔力 ${face.cost.magic}`,
    ...(face.stats
      ? [`AT ${face.stats.attack} HP ${face.stats.hitPoints}`]
      : []),
    ...face.abilities.map((a) => [a.name, a.text].filter(Boolean).join(" ")),
    ...face.limits,
  ].join("。");
}

// 手札を卓に手で置いたように見せる傾き（度）と上下（px）。描き直すたびに動かないよう、決まった並びを順に使う
const TILTS = [-2, 1.5, -0.5, 2.5, -1.5, 0.5, 2, -2.5];
const LIFTS = [1, -2, 2, -1, 3, -3, 0, 2];

export function handJitter(index: number): { tilt: number; lift: number } {
  return {
    tilt: TILTS[index % TILTS.length],
    lift: LIFTS[index % LIFTS.length],
  };
}
