// 戦闘の画面（game#118）の、戦闘の値から表示を決める純粋な関数。.tsx は Node が読めず単体テストにできないため、ここに出す
import { BATTLE_VIEW_MESSAGES, EFFECT_LABELS } from "../../messages.ts";
import type {
  FrameBattle,
  FrameBattleHighlight,
  FrameBattleModifier,
  FrameBattleSide,
  FrameBattleState,
} from "./match-frame.ts";

const signed = (value: number) =>
  value > 0 ? `＋${value}` : `−${Math.abs(value)}`;

// 倍率（百分率）を「1.5 倍」の形で
const times = (percent: number) => `${percent / 100} 倍`;

// 増減の札の言葉（「地形効果 HP ＋20」「AT ＋20」）。増減の無い項目は書かない。アイテムの効果は、出したアイテムの行が
// 値の欄の札の上にあるので、アイテムの名前を添えず効果だけを書く（名前を毎回書くと冗長だった。2026-11-28 オーナー。game#152）
export function modifierTag(modifier: FrameBattleModifier): string {
  const deltas = [
    ...(modifier.attackDelta !== 0
      ? [`AT ${signed(modifier.attackDelta)}`]
      : []),
    ...(modifier.hitPointsDelta !== 0
      ? [`HP ${signed(modifier.hitPointsDelta)}`]
      : []),
  ];
  const withDeltas = (head: string) =>
    [head, ...deltas].filter(Boolean).join(" ");
  const { source } = modifier;
  // 上書きは差でなく、上書きした値で書く（差だと、同じ値に上書きしたときに何も書かれず、増減と見分けがつかなかった。
  // 2026-11-28 オーナー。game#152）
  const effect =
    source.kind === "item" || source.kind === "creature" ? source.effect : null;
  const override =
    effect === "ATTACK_OVERRIDE"
      ? `AT を ${modifier.after.attack} に上書き`
      : effect === "HIT_POINTS_OVERRIDE"
        ? `HP を ${modifier.after.hitPoints} に上書き`
        : null;
  switch (source.kind) {
    case "terrain":
      return withDeltas("地形効果");
    case "support":
      return withDeltas("支援効果");
    case "item":
      if (override) return override;
      if (source.effect === "ATTACK_MULTIPLIER") {
        return withDeltas(
          `${EFFECT_LABELS.ATTACK_MULTIPLIER}${source.percent ? ` ${times(source.percent)}` : ""}`,
        );
      }
      return withDeltas("");
    case "creature": {
      const label = `効果「${EFFECT_LABELS[source.effect]}」`;
      return override ? `${label} ${override}` : withDeltas(label);
    }
  }
}

// 得た状態の札（「先制」「相手の地形効果を無効にする」）。アイテムの効果も、アイテムの名前を添えない（増減と同じ）
export function stateTag(state: FrameBattleState): string {
  return EFFECT_LABELS[state.effect];
}

export type BattleTag = {
  key: string;
  text: string;
  kind: "modifier" | "state";
  // どちらの値の棒の下に並べるか（AT・HP。2026-11-29 オーナー。game#152）
  stat: "attack" | "hitPoints";
  // 相手の効果で無効にされた（地形効果）
  nullified: boolean;
  // 直前のイベントで当たった
  latest: boolean;
};

// 増減の札を並べる棒。HP だけを変える効果は HP、それ以外（AT を変える・両方を変える援護）は AT
function modifierStat(modifier: FrameBattleModifier): "attack" | "hitPoints" {
  const { source } = modifier;
  const effect =
    source.kind === "item" || source.kind === "creature" ? source.effect : null;
  if (effect === "HIT_POINTS_OVERRIDE" || effect === "HIT_POINTS_MODIFIER") {
    return "hitPoints";
  }
  if (effect === "ATTACK_OVERRIDE" || effect === "ATTACK_MODIFIER") {
    return "attack";
  }
  return modifier.attackDelta === 0 && modifier.hitPointsDelta !== 0
    ? "hitPoints"
    : "attack";
}

// 値の欄の札を、増減と得た状態を通して当たった順に並べる（別々に並べると、どれがどの順に当たったのかが分からなかった。
// 2026-11-28 オーナー。game#152）
export function battleTags(
  side: FrameBattleSide,
  role: "ATTACKER" | "DEFENDER",
  highlight: FrameBattleHighlight | null,
): BattleTag[] {
  const latest = (part: "modifier" | "state", index: number) =>
    highlight !== null &&
    "side" in highlight &&
    highlight.side === role &&
    highlight.part === part &&
    "index" in highlight &&
    highlight.index === index;
  return (
    [
      ...side.modifiers.map((modifier, index) => {
        const nullified =
          side.terrainNullified && modifier.source.kind === "terrain";
        return {
          order: modifier.order,
          key: `modifier-${index}`,
          text: `${modifierTag(modifier)}${nullified ? BATTLE_VIEW_MESSAGES.nullifiedSuffix : ""}`,
          kind: "modifier" as const,
          stat: modifierStat(modifier),
          nullified,
          latest: latest("modifier", index),
        };
      }),
      ...side.states.map((state, index) => ({
        order: state.order,
        key: `state-${index}`,
        text: stateTag(state),
        kind: "state" as const,
        // 受けるダメージ・相手の地形効果（HP の層）にかかわる状態は HP、攻撃の順は AT の下
        stat:
          state.effect === "NULLIFY_RECEIVED_DAMAGE" ||
          state.effect === "NULLIFY_OPPONENT_TERRAIN_EFFECT"
            ? ("hitPoints" as const)
            : ("attack" as const),
        nullified: false,
        latest: latest("state", index),
      })),
    ]
      .sort((a, b) => a.order - b.order)
      // 当たった順に並べる。番号は出さない（並びで順がわかる。2026-11-30 オーナー）
      .map(({ order: _order, ...tag }) => tag)
  );
}

// HP の最大。戦闘の前の HP に効果で増えた分を足したものと、カードの HP（cardMax）の大きい方（前の戦闘で減っていれば、減った分は
// 最大に数えたまま空ける。2026-11-28 オーナー）。減った分は最大を下げない。相手の効果で地形効果が無効に
// されたら、地形効果で増えた分は数えない（core も地形効果の層を除く。戦闘の間だけの最大なので、無効になった時点で下げる。
// 2026-11-28 オーナー。game#152）
export function maxHitPoints(side: FrameBattleSide, cardMax = 0): number {
  return Math.max(
    cardMax,
    side.initial.hitPoints +
      side.modifiers.reduce(
        (sum, modifier) =>
          side.terrainNullified && modifier.source.kind === "terrain"
            ? sum
            : sum + Math.max(modifier.hitPointsDelta, 0),
        0,
      ),
  );
}

// HP の棒の割合と、30% 以下で danger に替えるか
export function hitPointsBar(
  side: FrameBattleSide,
  cardMax = 0,
): {
  ratio: number;
  low: boolean;
} {
  const max = maxHitPoints(side, cardMax);
  const ratio =
    max <= 0 ? 0 : Math.min(Math.max(side.current.hitPoints / max, 0), 1);
  return { ratio, low: ratio <= 0.3 };
}

// 棒の 1 区切り（戦闘の前の値か、効果で足された分）。出どころで色を分ける。from・length は値（点）
export type GaugeSegment = {
  key: string;
  kind: "base" | FrameBattleModifier["source"]["kind"];
  from: number;
  length: number;
};

// AT・HP の棒の区切り。戦闘の前の値から始め、効果を当たった順にたどって、足された分を出どころごとに継ぎ足す。減った分は後ろから
// 削り、上書きはそれまでの区切りを 0 にして上書きの値の区切りに置き換える。相手に無効にされた地形効果は長さを 0 にする。
// 区切りを消さずに長さを 0 にするのは、同じ区切りの幅の変化として縮む動きを見せるため（2026-11-28 オーナー。game#152）
export function gaugeSegments(
  side: FrameBattleSide,
  stat: "attack" | "hitPoints",
): GaugeSegment[] {
  const segments: Omit<GaugeSegment, "from">[] = [
    { key: "base", kind: "base", length: side.initial[stat] },
  ];
  const trim = (amount: number) => {
    let rest = amount;
    for (let i = segments.length - 1; i >= 0 && rest > 0; i--) {
      const segment = segments[i];
      if (!segment) continue;
      const cut = Math.min(segment.length, rest);
      segment.length -= cut;
      rest -= cut;
    }
  };
  side.modifiers.forEach((modifier, index) => {
    const delta =
      stat === "attack" ? modifier.attackDelta : modifier.hitPointsDelta;
    const key = `m${index}`;
    const effect =
      modifier.source.kind === "item" || modifier.source.kind === "creature"
        ? modifier.source.effect
        : null;
    const overrides =
      (stat === "attack" && effect === "ATTACK_OVERRIDE") ||
      (stat === "hitPoints" && effect === "HIT_POINTS_OVERRIDE");
    if (overrides) {
      for (const segment of segments) segment.length = 0;
      segments.push({
        key,
        kind: modifier.source.kind,
        length: modifier.after[stat],
      });
      return;
    }
    const nullified =
      stat === "hitPoints" &&
      side.terrainNullified &&
      modifier.source.kind === "terrain";
    if (delta > 0) {
      segments.push({
        key,
        kind: modifier.source.kind,
        length: nullified ? 0 : delta,
      });
    } else if (delta < 0) {
      trim(-delta);
    }
  });
  let from = 0;
  return segments.map((segment) => {
    const placed = { ...segment, from };
    from += segment.length;
    return placed;
  });
}

// 棒の枠の長さ（値）。AT は今の値の長さだけで空けない（空けると、もとの AT から減ったように見えた）。HP はカードの HP と、効果で
// 増えた後の長さの大きい方（前の戦闘で減った分は空けて見せ、効果で最大を超える分は枠を伸ばす。2026-11-28 オーナー）
export function gaugeTrack(
  side: FrameBattleSide,
  stat: "attack" | "hitPoints",
  cardMax = 0,
): number {
  const length = gaugeSegments(side, stat).reduce(
    (sum, segment) => sum + segment.length,
    0,
  );
  return stat === "attack"
    ? Math.max(length, side.current.attack)
    : Math.max(cardMax, length, side.current.hitPoints);
}

// 棒の長さの尺度（両方の側の AT・HP の棒の枠の一番長いものを、10 の倍数に切り上げた値）。4 本の棒を同じ尺度で描き、目盛りを
// そろえて AT と HP を見比べられるようにする（2026-11-28 オーナー。game#152）
// 棒の尺度の既定（2026-11-30 オーナー）。効果を当てるたびに尺度が変わると、目盛りの幅が場面ごとに変わって見えたので、決まった
// 上限にして目盛りの幅を固定する。上限を超える値だけ、10 の倍数に切り上げて広げる
export const GAUGE_SCALE = 200;

export function gaugeScale(
  battle: FrameBattle,
  cardMax: { attacker?: number; defender?: number } = {},
  minimum = GAUGE_SCALE,
): number {
  const tracks = [
    gaugeTrack(battle.attacker, "attack"),
    gaugeTrack(battle.attacker, "hitPoints", cardMax.attacker),
    gaugeTrack(battle.defender, "attack"),
    gaugeTrack(battle.defender, "hitPoints", cardMax.defender),
  ];
  return Math.max(minimum, Math.ceil(Math.max(...tracks) / 10) * 10);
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
