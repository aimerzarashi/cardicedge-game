// 対戦の画面（game#117）の、フレームと選べる操作から表示を決める純粋な関数。.tsx は Node が読めず単体テストにできないため、ここに出す
import type { MatchAction, MatchPhase } from "@/graphql/graphql";
import type { CardInput } from "../../cards/card-face.ts";
import { MATCH_PHASE_LABELS } from "../../messages.ts";
import {
  eventDurationMs,
  type FrameCard,
  type MatchFrame,
  type PlayEvent,
} from "./debug/match-frame.ts";

// 再生のフレームのカード（core の CardInfo を写したもの）を、カードの部品の値にする
export function frameCardInput(card: FrameCard): CardInput {
  const base = { name: card.name, rarity: card.rarity, cost: card.cost };
  switch (card.__typename) {
    case "CreatureCardInfo":
      return {
        ...base,
        __typename: "CreatureCardInfo",
        elements: card.elements ?? [],
        attack: card.attack ?? 0,
        hitPoints: card.hitPoints ?? 0,
        itemRestrictions: card.itemRestrictions ?? [],
        placementRestrictions: card.placementRestrictions ?? [],
        effects: card.effects ?? [],
      };
    case "ItemCardInfo":
      return {
        ...base,
        __typename: "ItemCardInfo",
        category: card.category ?? "WEAPON",
        effects: card.effects ?? [],
      };
    default:
      return { ...base, __typename: "SpellCardInfo", effect: card.effect };
  }
}

// 手札から選ぶ場面かと、選べる手札の番号。部品を出すかどうかは段階でなく、core が返す選べる操作で決める（デザインシステムの MatchScreen）
export function handChoices(choices: {
  actionChoices: MatchAction[];
  placeChoices: number[];
  invadeChoices: number[];
  itemChoices: number[];
  creatureAsItemChoices: number[];
  spellChoices: { handIndex: number }[];
  exchangeChoices: { handIndex: number }[];
  handCount: number;
}): { spread: boolean; selectable: Set<number> } {
  const selectable = new Set<number>([
    ...choices.placeChoices,
    ...choices.invadeChoices,
    ...choices.itemChoices,
    ...choices.creatureAsItemChoices,
    ...choices.spellChoices.map((choice) => choice.handIndex),
    ...choices.exchangeChoices.map((choice) => choice.handIndex),
  ]);
  // 手札を捨てる場面は、手札のどれでも選べる
  if (choices.actionChoices.includes("DISCARD_CARD")) {
    for (let index = 0; index < choices.handCount; index++) {
      selectable.add(index);
    }
  }
  return { spread: selectable.size > 0, selectable };
}

// 今の番の人のアイコンから出す吹き出しの言葉（「あなたの番　サイコロを振る」「ゴリガンの番　行き先を選ぶ」）
export function turnBubble(
  phase: MatchPhase | null,
  current: { index: number; name: string } | null,
  myIndex: number,
): { who: string; what: string } | null {
  if (!current || !phase) return null;
  return {
    who: current.index === myIndex ? "あなたの番" : `${current.name}の番`,
    what: MATCH_PHASE_LABELS[phase],
  };
}

const NUMBER = new Intl.NumberFormat("ja-JP");

// 総魔力には位取りのカンマを付ける
export function magicText(value: number): string {
  return NUMBER.format(value);
}

// 対戦の画面の 1 歩の待ち。戦闘のアイテムを選ぶ過程（「アイテムを選んでいます」→ 伏せたアイテムが重なる）を、NPC どうしでも
// 目で追えるよう、侵略の開始とアイテムを選ぶ・選ばないの出来事を長く見せる（2026-11-20 オーナー）。ほかはデバッグの画面と同じ
const BATTLE_ENTER_MS = 1200;
const ITEM_CHOICE_MS = 1500;
const BATTLE_ENTER_EVENTS = new Set([
  "MatchTerritoryInvadedEvent",
  "MatchTerritoryInvadedByMoveEvent",
]);
const ITEM_CHOICE_EVENTS = new Set([
  "MatchItemUsedEvent",
  "MatchCreatureUsedAsItemEvent",
  "MatchItemSkippedEvent",
]);

// 戦闘の結果の札を見せる間（次の出来事を待たせて、裏でコマが進まないようにする。2026-11-20 オーナー）
const RESULT_HOLD_MS = 1800;

export function screenEventDurationMs(
  event: PlayEvent,
  frame?: MatchFrame,
): number {
  if (showsBattleResult(frame)) return RESULT_HOLD_MS;
  if (ITEM_CHOICE_EVENTS.has(event.__typename)) return ITEM_CHOICE_MS;
  if (BATTLE_ENTER_EVENTS.has(event.__typename)) return BATTLE_ENTER_MS;
  return eventDurationMs(event);
}

// 戦闘の結果が、直前の出来事で出たところか（結果の札を見せている間）。次の出来事を当てると highlight が消える
export function showsBattleResult(frame: MatchFrame | undefined): boolean {
  return frame?.battle?.highlight?.part === "result";
}
