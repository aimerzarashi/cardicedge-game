// 戦闘の画面（game#118）の、戦闘の値から表示を決める純粋な関数。.tsx は Node が読めず単体テストにできないため、ここに出す
import type { EffectKind } from "@/graphql/graphql";
import { BATTLE_VIEW_MESSAGES, EFFECT_LABELS } from "../../messages.ts";
import type {
  FrameBattleModifier,
  FrameBattleSide,
} from "./debug/match-frame.ts";

const signed = (value: number) =>
  value > 0 ? `＋${value}` : `−${Math.abs(value)}`;

// 増減の札の言葉（「地形効果 HP ＋20」「アイテム「鉄の剣」 AT ＋20」）。増減の無い項目は書かない
export function modifierTag(modifier: FrameBattleModifier): string {
  const source = (() => {
    switch (modifier.source.kind) {
      case "terrain":
        return "地形効果";
      case "support":
        return "支援効果";
      case "item":
        // 1 つのアイテムが増減と強打のように 2 つ効くと、名前だけでは同じ札が並ぶので、デバッグの画面と同じく効果を添える（game#125）
        return BATTLE_VIEW_MESSAGES.itemSource(
          modifier.source.name,
          modifier.source.effect,
        );
      case "creature":
        return `効果「${EFFECT_LABELS[modifier.source.effect]}」`;
    }
  })();
  const parts = [
    ...(modifier.attackDelta !== 0
      ? [`AT ${signed(modifier.attackDelta)}`]
      : []),
    ...(modifier.hitPointsDelta !== 0
      ? [`HP ${signed(modifier.hitPointsDelta)}`]
      : []),
  ];
  return parts.length === 0 ? source : `${source} ${parts.join(" ")}`;
}

// 得た状態の札（「先制」）
export function stateTag(state: EffectKind): string {
  return EFFECT_LABELS[state];
}

// HP の棒の最大。戦闘の前の HP に、効果で増えた分を足す（減った分は最大を下げない）
export function maxHitPoints(side: FrameBattleSide): number {
  return (
    side.initial.hitPoints +
    side.modifiers.reduce(
      (sum, modifier) => sum + Math.max(modifier.hitPointsDelta, 0),
      0,
    )
  );
}

// HP の棒の割合と、30% 以下で danger に替えるか
export function hitPointsBar(side: FrameBattleSide): {
  ratio: number;
  low: boolean;
} {
  const max = maxHitPoints(side);
  const ratio =
    max <= 0 ? 0 : Math.min(Math.max(side.current.hitPoints / max, 0), 1);
  return { ratio, low: ratio <= 0.3 };
}

// 結果の札（「奪った！」「守った！」）
export function resultTag(
  result: "conquered" | "repelled" | null,
): string | null {
  switch (result) {
    case "conquered":
      return "奪った！";
    case "repelled":
      return "守った！";
    default:
      return null;
  }
}

// 戦闘のアイテム選びで番号を付ける手札。アイテムを先に、援護に出せるクリーチャーを後に、1 から順に番号を振る
export function itemPickNumbers(
  itemChoices: number[],
  creatureAsItemChoices: number[],
): { number: number; handIndex: number; asCreature: boolean }[] {
  return [
    ...itemChoices.map((handIndex) => ({ handIndex, asCreature: false })),
    ...creatureAsItemChoices.map((handIndex) => ({
      handIndex,
      asCreature: true,
    })),
  ].map((choice, index) => ({ ...choice, number: index + 1 }));
}
