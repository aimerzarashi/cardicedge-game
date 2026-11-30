// 対戦の画面（game#117）の、フレームと選べる操作から表示を決める純粋な関数。.tsx は Node が読めず単体テストにできないため、ここに出す
import type { MatchPhase, MatchUnselectableReason } from "@/graphql/graphql";
import type { Tile } from "../../boards/board-layout.ts";
import type { CardInput } from "../../cards/card-face.ts";
import {
  MATCH_PHASE_LABELS,
  UNSELECTABLE_REASON_LABELS,
} from "../../messages.ts";
import { initialLands } from "../match-view.ts";
import {
  applyEvent,
  type EventUnselectableHand,
  eventDurationMs,
  type FrameCard,
  landLevelAt,
  type MatchFrame,
  type PlayEvent,
  revealsDefenderItem,
} from "./match-frame.ts";
import type { UnselectableHand } from "./match-screen-data.ts";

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

// 今の番の人のアイコンから出す吹き出しの言葉（「あなたの番　サイコロを振る」「ゴリガンの番　行き先を選ぶ」）
export function turnBubble(
  phase: MatchPhase | null,
  current: { index: number; name: string } | null,
  myIndex: number,
): { who: string; what: string } | null {
  // 終わった後は誰の番でもないので出さない（最後に振った目と残りの歩数も一緒に残って見えていた。2026-11-22 オーナー）
  if (!current || !phase || phase === "ENDED") return null;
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

// カメラの寄る・引くにかける時間（BoardGrid の camera の transition）
export const CAMERA_MOVE_MS = 600;

// 配置・交換で、手札から選んだカードがクリーチャーに変わる演出の段取り（2026-11-22 オーナー。game#133）。当てる前の間に、
// 決めた順に進める。手札を広げて光らせる間（ほかの人の番だけ。othersHandPick）は、この前に足す
//   zoom: カメラが的のマスへ寄る（交換。配置は飛ぶ間に寄る）
//   return: 交換で戻るクリーチャーの立ち絵が縮んでカードになり、手札へ飛んで戻る
//   fly: 光ったカードが手札から浮いて、マスへ飛びながら縮む（配置はカメラが寄るのと同時）
//   burst: マスの上でカードが光になって消える。当てると立ち絵が台座から起き上がる
// スペル（2026-11-22 オーナー。game#131）も同じ段取りの形で進める
//   fly: 光ったカードが手札から中央へ飛んで大きくなる
//   show: 中央で光の輪が広がり、「〇〇がスペル「〜」を使った」と効果の名前を見せる
//   burst: 中央のカードが光になって消える
//   spark: 光の粒が中央から、効果が当たる名札（魔力を得る・サイコロのスペル）やマス（ダメージ）へ飛ぶ
// 移動で侵略する（2026-11-22 オーナー。game#140）
//   zoom: カメラが元の領地と攻める領地の 2 マスを収めて寄る
//   leap: クリーチャーの立ち絵が元の領地から跳び、攻める領地の守る立ち絵の横に着地する
//   perch: 着地したのを少し見せてから、戦闘の画面を開く
// サイコロ（最初の 1 歩の前。diceWalkStages）も同じ段取りの形で進める
// 魔力の枯渇（2026-11-28 オーナー。game#152。前は当てた瞬間にコマが拠点へ移っていた）
//   depleted: 枯渇した人の名札が赤く点滅し、中央に「魔力が枯渇した」の札を出す
//   recall: コマがいたマスから拠点へ弧を描いて飛ぶ。当てると魔力が開始時の値に戻る
//   merge・merged: 複数振ったとき、2 つ目からを 1 つ目に重ねて合計にまとめ、まとめた目を見せる
//   rise・risen: 「あと n マス」を出しながら上へ寄せ、寄せた形を見せる
export type CardMotionPhase =
  | "hand"
  | "zoom"
  | "return"
  | "fly"
  | "show"
  | "burst"
  | "spark"
  | "leap"
  | "perch"
  | "depleted"
  | "recall"
  | "fade"
  | "discard"
  | "refill"
  | "stow"
  | "aftermath"
  | "aftermathFly"
  | DiceWalkStage;
export const CARD_RETURN_MS = 600;
export const CARD_FLIGHT_MS = 500;
export const CARD_BURST_MS = 250;
export const SPELL_FLIGHT_MS = 400;
export const SPELL_SHOWN_MS = 1000;
export const SPARK_MS = 700;
// ダメージの光の矢（使った人の駒から、カメラが対象のマスへ寄るのと同時に飛ばす。寄る CAMERA_MOVE_MS より少し長く、寄り終えて
// から当たる）
export const DAMAGE_SPARK_MS = 800;
// 移動で侵略するクリーチャーが隣のマスへ跳ぶ間と、着地したのを見せる間（game#140）。侵略に失敗して元の領地へ跳んで戻るのも同じ跳び方
export const CREATURE_LEAP_MS = 500;
export const CREATURE_PERCH_MS = 600;
export const DEPLETED_SHOWN_MS = 1400;
// スペルの効果が切れるとき、名札の効果の印が薄れて消える間（game#152）
export const SPELL_MARK_FADE_MS = 700;
// 手札を捨てるとき、選んだカードが落ちて消える間（ほかの人の番は手札を広げて光らせた後。game#152）
export const CARD_DISCARD_MS = 500;
// 捨て札を混ぜて山札を作り直すとき（2026-11-29 オーナー。game#152）: 中央の空の山札に伏せたカードが 1 枚ずつ収まる間（refill）と、
// 収まった山札がその人の名札の山札へ飛ぶ間（stow）。当てると名札の山札の数が増える
export const DECK_REFILL_MS = 1300;
export const DECK_STOW_MS = 500;
export const PIECE_RECALL_MS = 900;

const CARD_MOTION_PHASES: Record<
  string,
  { phase: CardMotionPhase; ms: number }[]
> = {
  // 飛ぶのはカメラが寄る間（CAMERA_MOVE_MS）に収め、寄り終えてから光にする
  MatchCreaturePlacedEvent: [
    { phase: "fly", ms: CAMERA_MOVE_MS },
    { phase: "burst", ms: CARD_BURST_MS },
  ],
  MatchCreatureExchangedEvent: [
    { phase: "zoom", ms: CAMERA_MOVE_MS },
    { phase: "return", ms: CARD_RETURN_MS },
    { phase: "fly", ms: CARD_FLIGHT_MS },
    { phase: "burst", ms: CARD_BURST_MS },
  ],
  MatchSpellUsedEvent: [
    { phase: "fly", ms: SPELL_FLIGHT_MS },
    { phase: "show", ms: SPELL_SHOWN_MS },
    { phase: "burst", ms: CARD_BURST_MS },
  ],
  MatchMagicGainedEvent: [{ phase: "spark", ms: SPARK_MS }],
  MatchSpellEffectStartedEvent: [{ phase: "spark", ms: SPARK_MS }],
  // ダメージ: 光の矢が使った人の駒から飛び、カメラも同時に対象のマスへ寄る（2026-11-22 オーナー）
  MatchSpellCreatureDamagedEvent: [{ phase: "spark", ms: DAMAGE_SPARK_MS }],
  // 手札から侵略する: 配置と同じく、カメラが寄る間に選んだカードがマスへ飛び、光になってから、立ち絵が守る立ち絵の横に
  // 着地する（2026-11-26 オーナー。game#140）
  MatchTerritoryInvadedEvent: [
    { phase: "fly", ms: CAMERA_MOVE_MS },
    { phase: "burst", ms: CARD_BURST_MS },
    { phase: "perch", ms: CREATURE_PERCH_MS },
  ],
  MatchSpellEffectEndedEvent: [{ phase: "fade", ms: SPELL_MARK_FADE_MS }],
  MatchCardDiscardedEvent: [{ phase: "discard", ms: CARD_DISCARD_MS }],
  MatchDiscardPileShuffledEvent: [
    { phase: "refill", ms: DECK_REFILL_MS },
    { phase: "stow", ms: DECK_STOW_MS },
  ],
  MatchMagicDepletedEvent: [
    { phase: "depleted", ms: DEPLETED_SHOWN_MS },
    { phase: "recall", ms: PIECE_RECALL_MS },
  ],
  MatchTerritoryInvadedByMoveEvent: [
    { phase: "zoom", ms: CAMERA_MOVE_MS },
    { phase: "leap", ms: CREATURE_LEAP_MS },
    { phase: "perch", ms: CREATURE_PERCH_MS },
  ],
};

// 引いたカード: 名札の横の山札から中央へ飛ぶ・表に返る・大きく見せる・手札（ほかの人は名札）へ入る（game#133）
export const DRAW_FROM_DECK_MS = 300;
export const DRAW_FLIP_MS = 250;
export const DRAW_SHOWN_MS = 800;
export const DRAW_TO_HAND_MS = 400;

// 侵略で守るクリーチャーが倒されたとき、戦闘の結果の札の後に、盤面で見せる段取り（2026-11-26 オーナー。game#140。game#137 の
// 真上から飛び込む形から変えた。戦闘の前に横に着地しているのに、勝つともう一度真上から降ってきて、入り方がつながらなかったため）。
// 的のマスへ寄る（守った側の色のまま、攻めた立ち絵は守る立ち絵の横）→ 攻めた立ち絵が後ろへ溜める → 突進する → ぶつかった瞬間に
// 一瞬止めて閃光とマスの揺れ → 守る立ち絵が回りながら吹き飛んで消える → 攻めた側の色が足元から広がってマスの色が移り変わる →
// 攻めた立ち絵が弾む → 引く
export const CONQUEROR_WINDUP_MS = 250;
export const CONQUEROR_DASH_MS = 150;
export const CHARGE_IMPACT_MS = 120;
export const DEFENDER_KNOCK_MS = 450;
export const DEFENDER_FALL_MS = 600;
export const TERRITORY_CLAIM_MS = 500;
export const CONQUEROR_CHEER_MS = 400;
// 盤面で見せる段（結果の札の後）。段の長さは CONQUEST_STAGE_MS の順
export const CONQUEST_STAGES = [
  "zoom",
  "windup",
  "dash",
  "impact",
  "knock",
  "claim",
  "cheer",
  "back",
] as const;
export const CONQUEST_STAGE_MS = [
  CAMERA_MOVE_MS,
  CONQUEROR_WINDUP_MS,
  CONQUEROR_DASH_MS,
  CHARGE_IMPACT_MS,
  DEFENDER_KNOCK_MS,
  TERRITORY_CLAIM_MS,
  CONQUEROR_CHEER_MS,
  CAMERA_MOVE_MS,
];

// 領地を手放したとき、寄ったマスで見せる段取り（2026-11-26 オーナー。game#140）。
// クリーチャーの立ち絵が沈んで消える → 土地のレベルの板が 1 枚ずつ外れる → マスの色が持ち主の色から抜ける → 光の粒がマスから
// 持ち主の名札へ飛ぶ（gain。スペルで魔力を得るのと同じ見せ方。2026-11-29 オーナー。前はマスから「+N」が浮かんでいた）→ 引きながら
// 名札の数が動く。手放した後のフレームには領地もレベルも無いので、マスは当てる前のフレームの値で描く
export const CREATURE_SINK_MS = 600;
export const SLABS_REMOVE_MS = 500;
export const SIDE_DRAIN_MS = 400;
export const RELINQUISH_STAGES = ["sink", "unstack", "drain", "gain"] as const;
export const RELINQUISH_STAGE_MS = [
  CREATURE_SINK_MS,
  SLABS_REMOVE_MS,
  SIDE_DRAIN_MS,
  SPARK_MS,
];

// 侵略に失敗したとき（守った側が勝ったとき）、結果の札の後に、盤面で見せる段（2026-11-26 オーナー。game#140）。的のマスへ寄る（攻めた
// 立ち絵は守る立ち絵の横）→ 守る立ち絵が攻めた側へ踏み込む → ぶつかった瞬間に一瞬止めて閃光とマスの揺れ → 倒されたなら回りながら
// 吹き飛んで消える（knock）。生き残ったなら押し返されてよろめき（recoil）、移動で侵略したなら元の領地へ跳んで戻り（retreat）、手札から
// 侵略したならカードに戻って手札へ飛ぶ（return）→ 引く。はじめは押し返す・その場で倒れるだけだったが、奪ったときに比べて決め手の
// 瞬間が無かったので、守った側にも閃光と吹き飛ばしを足した（2026-11-26 オーナー）
export const DEFENDER_COUNTER_MS = 150;
export const CONQUEROR_RECOIL_MS = 400;
export type RepelEnding = "retreat" | "return" | "knock";
const REPEL_ENDING_MS: Record<RepelEnding, number> = {
  retreat: CREATURE_LEAP_MS,
  return: CARD_RETURN_MS,
  knock: DEFENDER_KNOCK_MS,
};

export type RepelShown = {
  position: { x: number; y: number };
  ending: RepelEnding;
  // 移動で侵略して生き残ったときの、戻る元の領地
  to?: { x: number; y: number };
};

// 侵略に失敗して結果の札を出したところなら、攻めた領地と、攻めたクリーチャーの行き先
export function repelShown(
  last: PlayEvent | null,
  frame: MatchFrame | undefined,
): RepelShown | null {
  if (
    last?.__typename !== "MatchInvasionFailedEvent" ||
    !last.position ||
    !showsBattleResult(frame)
  ) {
    return null;
  }
  if (last.returnedTo) {
    return { position: last.position, ending: "retreat", to: last.returnedTo };
  }
  return {
    position: last.position,
    ending: last.returnedToHand ? "return" : "knock",
  };
}

export function repelStages(repel: RepelShown): string[] {
  return [
    "zoom",
    "counter",
    "impact",
    ...(repel.ending === "knock" ? [] : ["recoil"]),
    repel.ending,
    "back",
  ];
}

export function repelStageMs(repel: RepelShown): number[] {
  return [
    CAMERA_MOVE_MS,
    DEFENDER_COUNTER_MS,
    CHARGE_IMPACT_MS,
    ...(repel.ending === "knock" ? [] : [CONQUEROR_RECOIL_MS]),
    REPEL_ENDING_MS[repel.ending],
    CAMERA_MOVE_MS,
  ];
}

// 侵略に成功して結果の札を出したところなら、倒された守る側の場所（結果の札の後に、盤面で倒れるのを見せる）
export function conquestShown(
  last: PlayEvent | null,
  frame: MatchFrame | undefined,
): { x: number; y: number } | null {
  if (
    last?.__typename !== "MatchInvasionSucceededEvent" ||
    !last.position ||
    !showsBattleResult(frame) ||
    frame?.battle?.result !== "conquered"
  ) {
    return null;
  }
  return last.position;
}

function phasesMs(name: string): number {
  return (CARD_MOTION_PHASES[name] ?? []).reduce(
    (sum, part) => sum + part.ms,
    0,
  );
}

// 当てる前の間の段取り（手札を広げる間を含む。再生の待ちの lead と同じ長さ。速さの倍率は呼び出し側が掛ける）。
// 配置・交換・スペル・振った後の最初の 1 歩でなければ空
export function cardMotionPhases(
  event: PlayEvent | null,
  frame: MatchFrame | undefined,
  viewer: number,
): { phase: CardMotionPhase; ms: number }[] {
  if (event && firstStepAfterRoll(event, frame)) {
    return diceWalkStages(frame?.diceFaces.length ?? 0).map(
      ({ stage, ms }) => ({ phase: stage, ms }),
    );
  }
  // 盤面で破壊されたとき（ダメージのスペル）の効果は、破壊されたマスで当てる前に見せる。戦闘の中の破壊は、侵略の結果の後の
  // 盤面の段で見せるので、ここでは足さない（withAftermathStages。game#152）
  if (event && !frame?.battle && frame?.boardDestroyedAt) {
    if (event.__typename === "MatchDestructionCreatureEffectActivatedEvent") {
      return [{ phase: "aftermath", ms: AFTERMATH_SHOWN_MS }];
    }
    if (
      event.__typename === "MatchCardReturnedToHandEvent" ||
      event.__typename === "MatchMagicReceivedEvent"
    ) {
      return [{ phase: "aftermathFly", ms: AFTERMATH_FLY_MS }];
    }
  }
  const parts = event ? CARD_MOTION_PHASES[event.__typename] : undefined;
  if (!event || !parts) return [];
  const hand =
    othersHandPick(event, frame, viewer) === null
      ? []
      : [{ phase: "hand" as const, ms: OTHERS_HAND_SHOWN_MS }];
  return [...hand, ...parts];
}

// 対戦の画面の 1 歩の待ちは「当てる前の間」と「直前に当てた出来事を見せる間」の和。当てる前の間は、その出来事が来る前に見せておく
// もの（戦闘のアイテムを選ぶ過程「アイテムを選んでいます」・手放す領地へカメラが寄る）。見せる間は、当てたときに始まる動き（立ち絵が
// 起き上がる・名札の数が動く）が終わって目で追えるまで。以前は当てる前の間だけで、配置や通行料の動きが次の出来事の短い待ち（300ms）の間に
// 打ち切られ、寄ったカメラも引かずに次へ進んでいた（2026-11-20 オーナーのレビュー）。ここに無い出来事は eventDurationMs（match-frame.ts）
const LEAD_IN_MS: Record<string, number> = {
  // サイコロ: ほかの人が振るときの、出るまでの間（自分が振るときは押した瞬間から回すので置かない。beforeStages）
  MatchDiceRolledEvent: 400,
  // 歩く: 1 マス跳ぶ 260ms ＋ 着地 120ms
  MatchPieceMovedEvent: 380,
  // 配置・交換: 選んだカードがマスへ飛んで光になる間（cardMotionPhases。game#133）
  MatchCreaturePlacedEvent: phasesMs("MatchCreaturePlacedEvent"),
  MatchCreatureExchangedEvent: phasesMs("MatchCreatureExchangedEvent"),
  // スペル: 中央で使ったカードと効果の名前を見せる間・光の粒が飛ぶ間（cardMotionPhases。game#131）
  MatchSpellUsedEvent: phasesMs("MatchSpellUsedEvent"),
  MatchMagicGainedEvent: phasesMs("MatchMagicGainedEvent"),
  MatchSpellEffectStartedEvent: phasesMs("MatchSpellEffectStartedEvent"),
  MatchSpellCreatureDamagedEvent: phasesMs("MatchSpellCreatureDamagedEvent"),
  // 枯渇: 名札の点滅と中央の札を見せてから、コマが拠点へ飛ぶ間（cardMotionPhases）
  MatchMagicDepletedEvent: phasesMs("MatchMagicDepletedEvent"),
  // スペルの効果が切れる: 名札の効果の印が薄れて消える間（cardMotionPhases）
  MatchSpellEffectEndedEvent: phasesMs("MatchSpellEffectEndedEvent"),
  // 手札を捨てる・山札を作り直す: カードが落ちる・山札の印が揺れる間（cardMotionPhases）
  MatchCardDiscardedEvent: phasesMs("MatchCardDiscardedEvent"),
  MatchDiscardPileShuffledEvent: phasesMs("MatchDiscardPileShuffledEvent"),
  // 止まってから、通行料が起きるまでの一呼吸
  MatchTollPaidEvent: 400,
  // 手放す・領地コマンド: 当てる前にカメラが的のマスへ寄る間（CAMERA_MOVE_MS ＋ 少し見せる）
  MatchTerritoryRelinquishedEvent: 1000,
  MatchLandLeveledUpEvent: 1000,
  MatchLandElementChangedEvent: 1000,
  MatchCreatureMovedEvent: 1000,
  MatchTerritoryInvadedEvent: phasesMs("MatchTerritoryInvadedEvent"),
  MatchTerritoryInvadedByMoveEvent: phasesMs(
    "MatchTerritoryInvadedByMoveEvent",
  ),
  // 戦闘の選び（「アイテムを選んでいます」を見せる間）。出した出来事は戦闘が始まった直後に続けて届き、伏せ札を表に返す演出
  // （戦闘の開始の BATTLE_ITEM_REVEAL_MS）の後に名札の魔力を減らすだけなので間を置かない（core#185）
  MatchItemChosenEvent: 1500,
  MatchCreatureAsItemChosenEvent: 1500,
  MatchItemChoiceConcealedEvent: 1500,
  MatchItemSkippedEvent: 1500,
  MatchItemUsedEvent: 0,
  MatchCreatureUsedAsItemEvent: 0,
  // 番が替わる前の一呼吸
  MatchTurnEndedEvent: 600,
  // 始まりの順番・配った手札は、描くものが無い（始まりの発表で順番を見せている）
  MatchTurnOrderDecidedEvent: 0,
  MatchHandsDealtEvent: 0,
};

// チェックポイントを通ったときに、中央の札を見せる間（歩きをこの間止める。名札が光って旗が弾むのもこの間に収まる。
// 2026-11-22 オーナー。game#142）
export const CHECKPOINT_SHOWN_MS = 1100;

// 戦闘が始まったときに、伏せていたアイテムを前へ出して表に返し、光らせて戻す（使わなかったら「アイテムなし」を見せて落とす）
// 1 枚分の動きの長さ（battle-stage.module.css の usedCard。画面が --item-reveal-ms で渡す）。攻める側は戦闘が始まったとき、
// 守る側は守る側の最初の出来事の前に返す（側ごとに「返す → 発動 → 反映」の順に見せる。2026-11-28 オーナー。game#152）
export const BATTLE_ITEM_REVEAL_MS = 1400;
// 最初の攻撃の前に、アイテムのカードをクリーチャーの裏へ重ねて片付ける間と、攻撃の場面へ寄る間（game#152）
export const BATTLE_ITEM_MERGE_MS = 600;
export const BATTLE_CLOSE_UP_MS = 500;

// 当てた後に見せる間（当てたときに始まる動きの長さ ＋ 少し見せる）
const HOLD_AFTER_MS: Record<string, number> = {
  // 戦闘が始まった: 攻める側のアイテムを表に返し終えてから、次の戦闘の段へ進む（戦闘の段の 1.2 秒より長く、次の段に 0.4 秒〜
  // 1.6 秒重なっていた。game#149）。守る側は、守る側の最初の出来事を当てる前の段（beforeStages の reveal）で返す
  MatchBattleStartedEvent: BATTLE_ITEM_REVEAL_MS,
  // チェックポイント: 中央の札を見せ、名札の印が塗られて弾むのを見せる（game#132・game#142）
  MatchCheckpointPassedEvent: CHECKPOINT_SHOWN_MS,
  // 周回: 周回のボーナスの札を見せる（game#132）
  MatchLapCompletedEvent: 1800,
  // 引いた: 山札から飛んで表に返り、大きく見せてから手札・名札へ入る間（自分も NPC も同じに見せる。NPC はすぐ次の出来事が
  // 来るので待たせる。game#124・game#133）
  MatchCardDrawnEvent:
    DRAW_FROM_DECK_MS + DRAW_FLIP_MS + DRAW_SHOWN_MS + DRAW_TO_HAND_MS,
  // 配置: 立ち絵が台座から起き上がる 600ms ＋ 見せる
  MatchCreaturePlacedEvent: 1200,
  // 通行料: 名札が弾んで数が動く ＋ 見せる
  MatchTollPaidEvent: 1200,
  // 領地コマンド: 板が落ちる・光の輪が広がる・クリーチャーが起き上がり直すのを見せる
  MatchLandLeveledUpEvent: 1100,
  MatchLandElementChangedEvent: 1100,
  MatchCreatureExchangedEvent: 1100,
  MatchCreatureMovedEvent: 1100,
  // 魔力を得る・サイコロのスペル: 名札が弾む・印が付くのを見せる（game#131）
  MatchMagicGainedEvent: 700,
  MatchSpellEffectStartedEvent: 700,
  // ダメージ: クリーチャーが揺れて減った HP の数が浮かぶのを見せる。倒されたら倒れて消えるのを見せる（game#131）
  MatchSpellCreatureDamagedEvent: 900,
  // 通行料の倍率: 止まった領地の通行料の札に倍率の印を押して見せる間（game#152）
  MatchTollCreatureEffectActivatedEvent: 900,
  // 枯渇: 拠点に寄ったまま、名札の魔力が開始時の値に戻る（数え上げと増減の数）のを見せる間
  MatchMagicDepletedEvent: 1200,
  // 周回回復: 回復したマスで立ち絵が緑に光り、数が浮かぶ間（カメラは寄せない。領地ごとに続くため。game#152）
  MatchLapCreatureHitPointsRecoveredEvent: 900,
  MatchBoardCreatureDestroyedEvent: DEFENDER_FALL_MS + 300,
};

const PRE_CLOSE_UP_EVENTS = new Set([
  "MatchTerritoryRelinquishedEvent",
  "MatchLandLeveledUpEvent",
  "MatchLandElementChangedEvent",
  "MatchCreatureExchangedEvent",
  "MatchCreatureMovedEvent",
  // ダメージのスペル: 対象のマスへ寄ってから当てる。続けて倒されたら、同じマスで倒れるのを見せる（game#131）
  "MatchSpellCreatureDamagedEvent",
  "MatchBoardCreatureDestroyedEvent",
  // 周回回復・通行料の倍率: 対象のクリーチャーへ寄ってから見せる（2026-11-29 オーナー。game#152）
  "MatchLapCreatureHitPointsRecoveredEvent",
  "MatchTollCreatureEffectActivatedEvent",
]);

// カメラが寄る出来事（配置・通行料・侵略・手放す・領地コマンド）。侵略は戦闘の画面がそのまま開くので、ここでは引かない（戦闘の最初の
// 出来事で引く）。領地コマンドも的のマスに寄る（2026-11-20 オーナーのレビュー）
export const CAMERA_CLOSE_UP_EVENTS = new Set([
  "MatchCreaturePlacedEvent",
  // 枯渇: 拠点へ戻ったコマに寄ったまま、名札の魔力が開始時の値に戻るのを見せてから引く（当てる前は match-screen-view.tsx で
  // コマ → 拠点へ追う。2026-11-29 オーナー）
  "MatchMagicDepletedEvent",
  "MatchTollPaidEvent",
  "MatchTerritoryInvadedEvent",
  ...PRE_CLOSE_UP_EVENTS,
]);

// 当てる前から的のマスへ寄る出来事（手放すは当てた後にクリーチャーが消えているため、領地コマンドは変わるところを寄って見せるため）
export function closesUpBefore(event: PlayEvent | null): boolean {
  return event !== null && PRE_CLOSE_UP_EVENTS.has(event.__typename);
}

// カメラが寄るマス。止まったマスで起きる出来事（配置・通行料・侵略）は無いので、呼び出し側が駒の位置を使う
export function closeUpPosition(
  event: PlayEvent,
): { x: number; y: number } | null {
  if (event.__typename === "MatchCreatureMovedEvent") return event.to ?? null;
  if (PRE_CLOSE_UP_EVENTS.has(event.__typename) && "position" in event) {
    return event.position ?? null;
  }
  return null;
}

// 寄ったマスの動き（BoardGrid の tileEffect の種類）
export function tileEffectKind(
  event: PlayEvent,
):
  | "toll"
  | "land"
  | "creature"
  | "hit"
  | "heal"
  | "multiplier"
  | "fall"
  | "relinquish"
  | null {
  switch (event.__typename) {
    case "MatchTollCreatureEffectActivatedEvent":
      return "multiplier";
    case "MatchLapCreatureHitPointsRecoveredEvent":
      return "heal";
    case "MatchTerritoryRelinquishedEvent":
      return "relinquish";
    case "MatchTollPaidEvent":
      return "toll";
    case "MatchSpellCreatureDamagedEvent":
      return "hit";
    case "MatchBoardCreatureDestroyedEvent":
      return "fall";
    case "MatchLandLeveledUpEvent":
    case "MatchLandElementChangedEvent":
      return "land";
    case "MatchCreatureExchangedEvent":
    case "MatchCreatureMovedEvent":
      return "creature";
    default:
      return null;
  }
}

// 寄ったカメラを、見せる間がたったら引き、引き終わるまで次の出来事を待たせる出来事
export function cameraReturnsAfter(event: PlayEvent | null): boolean {
  return (
    event !== null &&
    CAMERA_CLOSE_UP_EVENTS.has(event.__typename) &&
    event.__typename !== "MatchTerritoryInvadedEvent"
  );
}

const BOARD_AFTERMATH_CHAIN = new Set([
  "MatchBoardCreatureDestroyedEvent",
  "MatchDestructionCreatureEffectActivatedEvent",
  "MatchCardReturnedToHandEvent",
  "MatchMagicReceivedEvent",
]);

// 寄ったまま次の出来事へ進むか。次も当てる前から同じマスへ寄る出来事なら、引いて寄り直さない（ダメージ → 倒される。game#131）
export function cameraStaysFor(
  last: PlayEvent | null,
  next: PlayEvent | null,
): boolean {
  // 周回回復が続くときは、引かずに次の回復のマスへそのまま移る（1 体ずつ引いて寄り直すと長かった）。通行料の倍率の後は、同じ
  // 領地で続く通行料の支払いまで寄ったままにする（game#152）
  if (
    last?.__typename === "MatchLapCreatureHitPointsRecoveredEvent" &&
    next?.__typename === "MatchLapCreatureHitPointsRecoveredEvent"
  ) {
    return true;
  }
  if (
    last?.__typename === "MatchTollCreatureEffectActivatedEvent" &&
    next?.__typename === "MatchTollPaidEvent"
  ) {
    return true;
  }
  // 盤面で破壊された後、続く「破壊されたとき」の効果までは、倒れたマスに寄ったままにする
  if (
    last &&
    next &&
    BOARD_AFTERMATH_CHAIN.has(last.__typename) &&
    BOARD_AFTERMATH_CHAIN.has(next.__typename) &&
    next.__typename !== "MatchBoardCreatureDestroyedEvent"
  ) {
    return true;
  }
  if (!last || !next || !closesUpBefore(last) || !closesUpBefore(next)) {
    return false;
  }
  const from = closeUpPosition(last);
  const to = closeUpPosition(next);
  return from !== null && to !== null && from.x === to.x && from.y === to.y;
}

// 戦闘の結果の札を見せる間（次の出来事を待たせて、裏でコマが進まないようにする。2026-11-20 オーナー）
export const RESULT_HOLD_MS = 1800;

// 戦う 2 枚のカードと持ち主を控える鍵（侵略ごとに別の値）。侵略の間だけフレームにあるので、画面は結果を見せる間も描けるよう、
// 侵略が始まった時点の左右を控える。ラウンドと今の番の人を入れる（1 人が 1 ターンに侵略するのは 1 回だけ）。以前はカードの ID
// （カードの種類ごと）とマスだけで、NPC があなたの領地を奪ったマスを、同じ種類のカードで侵略し返すと前の戦闘の左右を使い回し、
// 侵略した側が守る側に出た（2026-11-26 オーナー。game#149）
export function battleKey(frame: MatchFrame): string | null {
  const { invasion } = frame;
  if (!invasion) return null;
  return [
    frame.round,
    frame.currentParticipant,
    invasion.card.id,
    invasion.position.x,
    invasion.position.y,
  ].join("-");
}

// サイコロの一連の流れ（2026-11-25・26 オーナー。game#149）。どの段も飛ばさず、終わってから次の段へ進む。自分の番でもほかの人
// の番でも同じ段で見せる。振った出来事を当てた後に見せる間（hold）が「回す → 止まる → 出目を見せる」、最初の 1 歩を当てる前の間
// （lead）が「（複数なら）まとめる → 上へ寄せる」。分けるのは、分かれ道でルートを選ぶ間は出目を見せたところで止め、選んで進んで
// からまとめて寄せるため（分かれ道では、振ったのと最初の 1 歩の間にルートを選ぶ）。以前は目が止まって 1.2 秒で 1 歩目を当て、
// まとめる・寄せる・「あと n マス」が 1 歩目と同時に動いて、まとめる途中の目と「あと n マス」が合わずに見えた
export type DiceRollStage = "spin" | "land" | "result";
export type DiceWalkStage = "merge" | "merged" | "rise" | "risen";
// 回す（めまぐるしく目を変える。dice-view.tsx）
export const DICE_SPIN_MS = 600;
// 止まる（目が弾んで止まる。dice-view.module.css の land）
export const DICE_LAND_MS = 320;
// 出目を見せる（1 個でも複数でも）
export const DICE_RESULT_MS = 600;
// まとめる（2 つ目からが 1 つ目へすべり込んで薄れ、1 つ目が合計で弾む。dice-view.module.css の data-merged）と、まとめた目を見せる
export const DICE_MERGE_MS = 600;
export const DICE_MERGED_MS = 300;
// 上へ寄せる（match-screen.module.css の bigDice の top）と、寄せた形を見せる
export const DICE_RISE_MS = 320;
export const DICE_RISEN_MS = 300;

// 振った出来事を当てた後の段。自分が押して先に回し始めていたら、回した分（preSpunMs）を回す段から引く（押した瞬間から回し、
// 振った出来事が早く届いても回す段は最後まで回し、遅く届けば届くまで回す。2026-11-26 オーナー）
export function diceRollStages(
  preSpunMs = 0,
): { stage: DiceRollStage; ms: number }[] {
  return [
    { stage: "spin", ms: Math.max(0, DICE_SPIN_MS - preSpunMs) },
    { stage: "land", ms: DICE_LAND_MS },
    { stage: "result", ms: DICE_RESULT_MS },
  ];
}

// 最初の 1 歩を当てる前の段（1 個ならまとめない）
export function diceWalkStages(
  count: number,
): { stage: DiceWalkStage; ms: number }[] {
  return [
    ...(count > 1
      ? [
          { stage: "merge" as const, ms: DICE_MERGE_MS },
          { stage: "merged" as const, ms: DICE_MERGED_MS },
        ]
      : []),
    { stage: "rise", ms: DICE_RISE_MS },
    { stage: "risen", ms: DICE_RISEN_MS },
  ];
}

export function isDiceWalkStage(phase: string): phase is DiceWalkStage {
  return (
    phase === "merge" ||
    phase === "merged" ||
    phase === "rise" ||
    phase === "risen"
  );
}

// 振った後の最初の 1 歩（frame は当てる前のフレーム）
function firstStepAfterRoll(
  event: PlayEvent,
  frame: MatchFrame | undefined,
): boolean {
  return event.__typename === "MatchPieceMovedEvent" && justRolled(frame);
}

// 手札を広げて、選んだカードを光らせて見せる間（ms）
export const OTHERS_HAND_SHOWN_MS = 1200;

// ほかの人（見ている人でない参加者）が手札から選ぶ出来事を当てる前に、自分の番と同じく、その人の手札を広げて見せるための値
// （2026-11-22 オーナー。game#124）。NPC か人かでは分けない（NPC がプレイヤーと違うのは意思決定だけ。core の CLAUDE.md の
// 「NPC とプレイヤーの扱い」）。選べた手札は、出来事に core が添えた選択肢（その時点の Match の選択肢と同じ。core#200）で、
// 自分の番と同じ印（選べる・選べない、アイテムの番号・使えない）にする。戦闘のアイテムは、選んだものを伏せ札にするので光らせない
export type OthersHandPick = {
  participant: number;
  // 選んだ手札（光らせる）
  handIndex: number | null;
  // 選べた手札
  selectable: Set<number>;
  // 選べなかった手札の理由の札（core が出来事に添えた理由。添えていない出来事は空で、札は「選べない」のまま）
  reasons: Map<number, string>;
};

export function othersHandPick(
  event: PlayEvent | null,
  frame: MatchFrame | undefined,
  viewer: number,
): OthersHandPick | null {
  if (!event || !frame) return null;
  const participant = event.participant;
  if (participant == null || participant === viewer) return null;
  const pick = (
    handIndex: number | null | undefined,
    choices: number[],
    unselectables: EventUnselectableHand[] = [],
  ) => ({
    participant,
    handIndex: handIndex ?? null,
    selectable: new Set(choices),
    reasons: new Map(
      unselectables
        .filter((entry) => entry.reasons.length > 0)
        .map((entry) => [entry.handIndex, reasonLabel(entry.reasons)]),
    ),
  });
  switch (event.__typename) {
    case "MatchCreaturePlacedEvent":
      return pick(
        event.handIndex,
        event.placeChoices ?? [],
        event.placeUnselectables,
      );
    case "MatchTerritoryInvadedEvent":
      return pick(
        event.handIndex,
        event.invadeChoices ?? [],
        event.invadeUnselectables,
      );
    case "MatchSpellUsedEvent":
      return pick(
        event.handIndex,
        (event.spellChoices ?? []).map((choice) => choice.handIndex),
        event.spellUnselectables,
      );
    case "MatchCreatureExchangedEvent":
      return pick(
        event.handIndex,
        (event.exchangeChoices ?? []).map((choice) => choice.handIndex),
        // 交換は領地ごとに理由が違うので、交換した領地のものだけ
        (event.exchangeUnselectables ?? []).filter(
          (entry) =>
            entry.position.x === event.position?.x &&
            entry.position.y === event.position?.y,
        ),
      );
    case "MatchCardDiscardedEvent":
      // 捨てる場面は、手札のどれでも選べる（自分の番の targeting.ts の targetableHand と同じ）
      return pick(
        event.handIndex,
        (frame.participants[participant]?.hand ?? []).map((_, index) => index),
      );
    default:
      return null;
  }
}

// 演出の段（game#149）。出来事ごとに、当てた後の段（afterStages。直前の出来事を当てた時刻から）と当てる前の段（beforeStages。
// 当てた後の段を終えてから。次の出来事が届くのが遅ければ届いた時刻から）を 1 つの表で決め、再生の待ち（use-match-playback.ts）は
// その和、画面（match-screen-view.tsx の useStageClock）は同じ並びを時計で区切って今の段を読む。どの段も、終えてから次の段へ進む。
// scale はどちらの速さの倍率で縮めるか（lead は当てる前の間の倍率、hold は見せる間とカメラの倍率。SPEED_FACTORS・HOLD_FACTORS）
// 名前の意味:
//   show: 当てたときに始まる動きを見せる（HOLD_AFTER_MS）。back: 寄ったカメラが引く
//   result: 戦闘の結果の札。zoom 〜 back（CONQUEST_STAGES）: 守るクリーチャーを倒したのを盤面で見せる
//   spin・land・result（サイコロ。diceRollStages）
//   hand・zoom・return・fly・show・burst・spark・merge・merged・rise・risen（当てる前の段取り。cardMotionPhases）
//   wait: 当てる前の残りの間（LEAD_IN_MS のうち段取りでない分）
export type StageScale = "lead" | "hold";
export type MotionStage = { name: string; ms: number; scale: StageScale };

// 当てた後の段。last は当てた出来事、frame はそれを当てた後のフレーム、next は次の出来事（続けて同じマスへ寄るなら引かない）。
// preSpunMs は、自分が押して先に回していたサイコロの分（diceRollStages）
export function afterStages(
  last: PlayEvent | null,
  frame: MatchFrame | undefined,
  next: PlayEvent | null,
  preSpunMs = 0,
): MotionStage[] {
  // 戦闘の結果の札を見せる。守るクリーチャーを倒したら、続けて盤面で倒れるのを見せる（寄る・引くを含むので見せる間の倍率）
  if (showsBattleResult(frame)) {
    const board = conquestShown(last, frame)
      ? CONQUEST_STAGES.map((name, index) => ({
          name,
          ms: CONQUEST_STAGE_MS[index] ?? 0,
          scale: "hold" as const,
        }))
      : repelShownStages(last, frame);
    return [
      { name: "result", ms: RESULT_HOLD_MS, scale: "lead" },
      ...withAftermathStages(board, frame),
    ];
  }
  if (last === null) return [];
  if (last.__typename === "MatchDiceRolledEvent") {
    return diceRollStages(preSpunMs).map(({ stage, ms }) => ({
      name: stage,
      ms,
      scale: "hold" as const,
    }));
  }
  const show = HOLD_AFTER_MS[last.__typename] ?? 0;
  // 続けて同じマスで起きるとき（通行料 → 手放す など）も、いったん引いてから次へ
  const back = cameraReturnsAfter(last) && !cameraStaysFor(last, next);
  // 手放した: 見せる間を、沈む・板が外れる・色が抜ける・魔力が浮かぶの段に分ける（game#140）
  const shown =
    last.__typename === "MatchTerritoryRelinquishedEvent"
      ? RELINQUISH_STAGES.map((name, index) => ({
          name,
          ms: RELINQUISH_STAGE_MS[index] ?? 0,
          scale: "hold" as const,
        }))
      : show > 0
        ? [{ name: "show", ms: show, scale: "hold" as const }]
        : [];
  return [
    ...shown,
    ...(back
      ? [{ name: "back", ms: CAMERA_MOVE_MS, scale: "hold" as const }]
      : []),
  ];
}

// 戦闘の間に届いた「破壊されたとき」の効果を、侵略の結果の後の盤面の段（奪う・押し返す）の引く前に見せる段（2026-11-29 オーナー。
// 侵略した側が破壊されても、守る側が破壊されても同じ形）。aftermath: 倒れたマスが光り、効果の名前を出す。aftermathFly: 手札に戻る
// カードが持ち主の手札（ほかの人は山札の所）へ、受け取った魔力の光の粒が名札へ飛ぶ
export const AFTERMATH_SHOWN_MS = 900;
export const AFTERMATH_FLY_MS = 700;
function withAftermathStages(
  board: MotionStage[],
  frame: MatchFrame | undefined,
): MotionStage[] {
  const aftermath = frame?.battle?.aftermath ?? [];
  if (aftermath.length === 0 || board.length === 0) return board;
  const extra: MotionStage[] = [
    { name: "aftermath", ms: AFTERMATH_SHOWN_MS, scale: "hold" },
    ...(aftermath.some((entry) => entry.kind !== "effect")
      ? [{ name: "aftermathFly", ms: AFTERMATH_FLY_MS, scale: "hold" as const }]
      : []),
  ];
  const back = board.findIndex((stage) => stage.name === "back");
  return back < 0
    ? [...board, ...extra]
    : [...board.slice(0, back), ...extra, ...board.slice(back)];
}

function repelShownStages(
  last: PlayEvent | null,
  frame: MatchFrame | undefined,
): MotionStage[] {
  const repel = repelShown(last, frame);
  if (!repel) return [];
  const ms = repelStageMs(repel);
  return repelStages(repel).map((name, index) => ({
    name,
    ms: ms[index] ?? 0,
    scale: "hold" as const,
  }));
}

// 当てる前の段。frame は当てる前のフレーム、viewer は見ている人（参加していなければ -1）
export function beforeStages(
  event: PlayEvent | null,
  frame: MatchFrame | undefined,
  viewer: number,
): MotionStage[] {
  if (event === null) return [];
  // 戦闘の結果の札を見せている間（afterStages の result）が、次の出来事の前の間を兼ねる
  if (showsBattleResult(frame)) return [];
  // 自分が振ったときは、押した瞬間からサイコロを回しているので、出るまでの間を置かない
  if (
    event.__typename === "MatchDiceRolledEvent" &&
    frame?.currentParticipant === viewer
  ) {
    return [];
  }
  const phases = cardMotionPhases(event, frame, viewer).map(
    ({ phase, ms }) => ({ name: phase, ms, scale: "lead" as const }),
  );
  // 守る側のアイテムを表に返してから、守る側の最初の出来事を当てる（match-frame.ts の revealsDefenderItem）
  const reveal = revealsDefenderItem(event, frame)
    ? [{ name: "reveal", ms: BATTLE_ITEM_REVEAL_MS, scale: "lead" as const }]
    : [];
  // 最初の攻撃の前に、アイテムのカードをクリーチャーの裏へ重ねて片付け（merge）、攻撃の場面へ寄る（close）（2026-11-29 オーナー。
  // game#152）。片付ける間はカードの大きさを保ち、寄るときに攻撃する側を手前・相手を奥へ動かす。反撃など、攻撃する側が替わる
  // 攻撃の前にも寄り直す（2026-11-30 オーナー）。寄る段が無いと、当てた瞬間（ぶつかっている最中）にカメラが次の側へ切り替わった
  const battle = frame?.battle;
  const strikePrelude =
    event.__typename !== "MatchCreatureStruckEvent" || !battle
      ? []
      : battle.strikes === 0
        ? [
            { name: "merge", ms: BATTLE_ITEM_MERGE_MS, scale: "lead" as const },
            { name: "close", ms: BATTLE_CLOSE_UP_MS, scale: "lead" as const },
          ]
        : (event.striker ?? "ATTACKER") !== battle.lastStriker
          ? [{ name: "close", ms: BATTLE_CLOSE_UP_MS, scale: "lead" as const }]
          : [];
  const others = othersHandPick(event, frame, viewer);
  // 戦闘のアイテムの選びは、ほかの人には伏せて届く（選べた手札も届かない）ので、手札を広げない（core#185）
  const othersHand = others === null ? 0 : OTHERS_HAND_SHOWN_MS;
  // 振った後の最初の 1 歩は、まとめる・寄せる段を見せてから当てる（段取りの分は LEAD_IN_MS の外に足す）
  const dice = firstStepAfterRoll(event, frame)
    ? diceWalkStages(frame?.diceFaces.length ?? 0).reduce(
        (sum, part) => sum + part.ms,
        0,
      )
    : 0;
  const lead =
    (LEAD_IN_MS[event.__typename] ?? eventDurationMs(event)) +
    othersHand +
    dice;
  const wait = lead - phases.reduce((sum, part) => sum + part.ms, 0);
  return [
    ...reveal,
    ...strikePrelude,
    ...phases,
    ...(wait > 0 ? [{ name: "wait", ms: wait, scale: "lead" as const }] : []),
  ];
}

// 速さの倍率を掛けた段（長さ 0 の段は除く）。再生の待ちと画面の時計は、どちらもこれを使う
export function scaledStages(
  stages: MotionStage[],
  speed: MotionSpeed,
): MotionStage[] {
  return stages
    .map((part) => ({
      ...part,
      ms: Math.round(
        part.ms *
          (part.scale === "lead" ? SPEED_FACTORS[speed] : HOLD_FACTORS[speed]),
      ),
    }))
    .filter((part) => part.ms > 0);
}

// 段の並びの中で、始まりから elapsed ms たった時点の段。終えたら null
export function stageAt(
  stages: { name: string; ms: number }[],
  elapsed: number,
): string | null {
  let end = 0;
  for (const part of stages) {
    end += part.ms;
    if (elapsed < end) return part.name;
  }
  return null;
}

function totalMs(stages: { ms: number }[]): number {
  return stages.reduce((sum, part) => sum + part.ms, 0);
}

// 最後の 1 歩の向き（進行方向の矢印）。隣のマスへの 1 歩だけを向きにし、転送円・橋などで離れたマスへ移ったときは向きにしない
// （向きを決めるのは事実の前後の位置だけで、次にどこへ進むかの決まりは画面に持たない。止まりうるマスは core が返すようになってから）
export function stepHeading(
  from: { x: number; y: number } | undefined,
  to: { x: number; y: number },
): { dx: number; dy: number } | null {
  if (!from) return null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) + Math.abs(dy) === 1 ? { dx, dy } : null;
}

// 対戦が始まった時点（版 1 の前）のフレーム。部屋の準備完了から移ってきたときは、ここから始まりのイベントを順に再生する
// （core が NPC の番を先に進めるので、開いた時点から再生すると NPC の最初の動きが見えなかった。2026-11-20 オーナー）。
// 全員が拠点に立ち、魔力と総魔力は開始時の魔力、領地もレベルも無く、ラウンド 1 で順番の最初の人の番。参加者・ボード・順番は
// 開いた時点の値と同じ。手札だけは始まりの中身がイベントに無い（配った枚数だけ）ので、開いた時点の手札のままにする
// 手札は空から始め、配った出来事（MatchHandsDealtEvent.hands。core#202）で中身を入れる（game#134。前は配った手札がイベントに無く、開いた時点の手札で
// 代用し、中身が正しくない間はほかの人の手札を出さなかった。game#124）。
// 開いた時点の版まで再生したら、開いた時点のフレームにそろえ直す（use-match-playback.ts）ので、途中の違いは残らない
export function startFrame(
  latest: MatchFrame,
  base: { x: number; y: number },
  startingMagic: number,
  tiles: Tile[],
): MatchFrame {
  const first = latest.participants
    .map((participant, seat) => ({ seat, turn: participant.turnOrder }))
    .sort((a, b) => a.turn - b.turn)[0]?.seat;
  return {
    ...latest,
    revision: 0,
    round: 1,
    phase: null,
    dice: null,
    diceFaces: [],
    remainingSteps: 0,
    currentParticipant: first ?? null,
    participants: latest.participants.map((participant) => ({
      ...participant,
      position: base,
      hand: [],
      magic: startingMagic,
      totalMagic: startingMagic,
      discardPile: [],
      lastingSpellEffect: null,
      passedCheckpoints: [],
      laps: 0,
      rewardReceived: false,
      rewardCards: [],
    })),
    territories: [],
    invasion: null,
    battle: null,
    // 盤面のマスは始めた時点の属性のまま返るので、そこから始めて属性を変えた出来事を当てる（core#206）
    lands: initialLands(tiles),
    outcome: null,
  };
}

// デバッグで飛ぶ先の、指定した版まで当てたフレーム（game#135）。開いた時点の版より前は、対戦が始まった時点のフレーム（startFrame）
// から当て直す（開いた時点のフレームから戻す決まりは持たない）。開いた時点の版から後は、開いた時点のフレームから当てる（始まりの
// フレームが持てない値（手札の中身など）が、開いた時点のフレームでは正しいため。再生が開いた時点の版でそろえ直すのと同じ）
export function frameAtRevision(
  revision: number,
  events: PlayEvent[],
  latest: MatchFrame,
  origin: MatchFrame,
  base: { x: number; y: number },
): MatchFrame {
  const from = revision >= latest.revision ? latest : origin;
  return events
    .filter(
      (event) => event.revision > from.revision && event.revision <= revision,
    )
    .sort((a, b) => a.revision - b.revision)
    .reduce((frame, event) => applyEvent(frame, event, base), from);
}

// 今の戦闘が始まったイベント（revision までに当てたものの中で、最後の侵略より後のもの）。戦闘の途中から描き始めたとき
// （戦闘の途中で開き直した・演出の見本）に、戦闘が始まったイベントが持つ出したアイテムのカードを、受け取ったイベントの履歴から
// 取るため（取らないと、使ったアイテムのカードが中身の無いカードになった。game#152）
export function battleStartedIn(
  events: PlayEvent[],
  revision: number,
): PlayEvent | null {
  let invaded = -1;
  let started: PlayEvent | null = null;
  for (const event of events) {
    if (event.revision > revision) continue;
    if (
      (event.__typename === "MatchTerritoryInvadedEvent" ||
        event.__typename === "MatchTerritoryInvadedByMoveEvent") &&
      event.revision > invaded
    ) {
      invaded = event.revision;
    }
    if (
      event.__typename === "MatchBattleStartedEvent" &&
      (started === null || event.revision > started.revision)
    ) {
      started = event;
    }
  }
  return started && started.revision > invaded ? started : null;
}

// デバッグのダイアログのイベントのログを一度に読み込む件数（game#135）。全部を一度に描くと、3,000 件を超える対戦で開くのに 12 秒
// かかったため、最新から 50 件ずつ読み込む（2026-11-27 オーナー）
export const DEBUG_LOG_CHUNK = 50;

// ログに出す出来事（新しい順）。oldest から newest までの版だけを出す（版をカーソルにする。開いている間に新しい出来事が届いても
// 見ている行は動かさず、「新しい出来事を読み込む」で newest を進めたときだけ上に足す。2026-11-27 オーナー）
export function debugLogRows<T extends { revision: number }>(
  events: T[],
  oldest: number,
  newest: number,
): T[] {
  return events
    .filter((event) => event.revision >= oldest && event.revision <= newest)
    .reverse();
}

// 次の 50 件を読み込んだ後のカーソル（今出しているいちばん古い版より古い方へ 50 件）。もう無ければ、いちばん古い版
export function olderDebugLogCursor(
  events: { revision: number }[],
  oldest: number,
): number {
  const older = events.filter((event) => event.revision < oldest);
  return older.at(-DEBUG_LOG_CHUNK)?.revision ?? older[0]?.revision ?? oldest;
}

// 開いたときのカーソル。最新から 50 件で、止めた版がそれより古ければ、止めた版が入るところまで 50 件ずつ読み込んだ位置
export function openingDebugLogCursor(
  events: { revision: number }[],
  stopped: number,
): number {
  let oldest =
    events.at(-DEBUG_LOG_CHUNK)?.revision ?? events[0]?.revision ?? 0;
  while (oldest > Math.max(stopped, events[0]?.revision ?? 0)) {
    oldest = olderDebugLogCursor(events, oldest);
  }
  return oldest;
}

// 参加者ごとの最後の 1 歩の向きを、当てたイベントの並びから出す（全員が拠点から始まり、位置を変えるのは駒が進むイベントだけ）。
// 画面を開く前の歩みも、開いたときに読むイベントに入っているので、読み直しても自分の番の前から向きがわかる
export function headingsFromEvents(
  events: PlayEvent[],
  base: { x: number; y: number },
): Record<number, { dx: number; dy: number } | null> {
  const positions = new Map<number, { x: number; y: number }>();
  const headings: Record<number, { dx: number; dy: number } | null> = {};
  for (const event of [...events].sort((a, b) => a.revision - b.revision)) {
    if (event.__typename !== "MatchPieceMovedEvent" || !event.to) continue;
    const seat = event.participant ?? 0;
    headings[seat] = stepHeading(positions.get(seat) ?? base, event.to);
    positions.set(seat, event.to);
  }
  return headings;
}

// 演出の速さ（デザインシステムの Motion）。速いは時間を半分、演出を省くは動かさずに終わりの形へすぐ移す
export type MotionSpeed = "normal" | "fast" | "none";
export type MotionSpeeds = { mine: MotionSpeed; others: MotionSpeed };

const SPEED_FACTORS: Record<MotionSpeed, number> = {
  normal: 1,
  fast: 0.5,
  none: 0,
};

export const MOTION_SPEED_LABELS: Record<MotionSpeed, string> = {
  normal: "通常",
  fast: "速い",
  none: "演出を省く",
};

// 既定は、自分の番は通常、ほかの人（NPC を含む）の番は速い（デザインシステムの提案）
export const DEFAULT_MOTION_SPEEDS: MotionSpeeds = {
  mine: "normal",
  others: "fast",
};

// 出来事を当てる前の今の番で、自分の番かほかの人の番の速さを選ぶ。prefers-reduced-motion のときは演出を省く
export function motionSpeedFor(
  frame: MatchFrame,
  myIndex: number,
  speeds: MotionSpeeds,
  reducedMotion: boolean,
): MotionSpeed {
  if (reducedMotion) return "none";
  return frame.currentParticipant === myIndex ? speeds.mine : speeds.others;
}

// 再生の待ちの 2 つの部分に速さの倍率を掛けたもの。hold は直前の出来事を当てた時刻から、lead はその後（次の出来事が届くのが
// 遅ければ届いた時刻）から数える（use-match-playback.ts）
export function motionParts(
  event: PlayEvent,
  frame: MatchFrame,
  speed: MotionSpeed,
  last: PlayEvent | null = null,
  viewer = -1,
  preSpunMs = 0,
): { lead: number; hold: number } {
  return {
    lead: totalMs(scaledStages(beforeStages(event, frame, viewer), speed)),
    hold: totalMs(
      scaledStages(afterStages(last, frame, event, preSpunMs), speed),
    ),
  };
}

export function motionFactor(speed: MotionSpeed): number {
  return SPEED_FACTORS[speed];
}

// 寄って見せる間とカメラの寄る・引くは、速いでも 3/4 までにとどめる（半分では寄ってすぐ引き、何が起きたか目で追えなかった。
// 2026-11-20 オーナーのレビュー）
const HOLD_FACTORS: Record<MotionSpeed, number> = {
  normal: 1,
  fast: 0.75,
  none: 0,
};

export function holdFactor(speed: MotionSpeed): number {
  return HOLD_FACTORS[speed];
}

// 戦闘の結果が、直前の出来事で出たところか（結果の札を見せている間）。次の出来事を当てると highlight が消える
export function showsBattleResult(frame: MatchFrame | undefined): boolean {
  return frame?.battle?.highlight?.part === "result";
}

// サイコロを振った直後か（まだ 1 歩も歩いていない）。サイコロを大きく見せている間
// 名札に並べるチェックポイントの印（盤面のチェックポイントのマスの並び順）。通ったものを塗る。just は直前の出来事で通ったもの（弾ませる）
export function checkpointMarks(
  tiles: { __typename?: string; x: number; y: number }[],
  passed: { x: number; y: number }[],
  just: { x: number; y: number } | null,
): { x: number; y: number; passed: boolean; just: boolean }[] {
  return tiles
    .filter((tile) => tile.__typename === "CheckpointTile")
    .map((tile) => ({
      x: tile.x,
      y: tile.y,
      passed: passed.some((at) => at.x === tile.x && at.y === tile.y),
      just: just !== null && just.x === tile.x && just.y === tile.y,
    }));
}

// チェックポイントを通った出来事なら、中央の札に出す値（ボーナスの魔力と、名札と同じ旗の並び）。旗は当てた後のフレームの通った
// チェックポイントで塗る
export function checkpointPassedShown(
  event: PlayEvent | null,
  frame: MatchFrame,
  tiles: { __typename?: string; x: number; y: number }[],
): {
  participant: number;
  magic: number;
  marks: ReturnType<typeof checkpointMarks>;
} | null {
  if (event?.__typename !== "MatchCheckpointPassedEvent") return null;
  const participant = event.participant ?? 0;
  return {
    participant,
    magic: event.magic ?? 0,
    marks: checkpointMarks(
      tiles,
      frame.participants[participant]?.passedCheckpoints ?? [],
      event.checkpoint ?? null,
    ),
  };
}

// 周回を終えた出来事なら、周回のボーナスの札に出す値（合計と内訳。core が返した値をそのまま並べ、画面で計算しない）
export function lapBonusShown(event: PlayEvent | null): {
  participant: number;
  magic: number;
  lapBonus: number;
  territoryBonus: number;
  territoryCount: number;
  perTerritory: number;
} | null {
  if (event?.__typename !== "MatchLapCompletedEvent") return null;
  return {
    participant: event.participant ?? 0,
    magic: event.magic ?? 0,
    lapBonus: event.lapBonus ?? 0,
    territoryBonus: event.territoryBonus ?? 0,
    territoryCount: event.territoryCount ?? 0,
    perTerritory: event.lapBonusPerTerritory ?? 0,
  };
}

// 中央にサイコロを出すか。振ってから歩き終えるまで（進む歩数が残っている間）出したままにする。振った目はターンが終わるまで残るので、
// 歩数で区切る（前は吹き出しに段階によらず添えていて、配置・侵略などサイコロと関係の無い場面にも数字が付き、何の数かわからなかった。
// 2026-11-22 オーナー）
// 歩いている間（core は歩く途中の段階を返さないので段階が無い）と分かれ道で選ぶ間だけ出す。歩数だけで決めると、歩き切らずに
// 止まったとき（目標の魔力に届いて拠点に戻って勝つ等）に歩数が残り、勝ち負けの発表の上に「あと N マス」が出た（2026-11-23 オーナー。
// game#144）
export function showsCenterDice(frame: MatchFrame): boolean {
  return (
    frame.dice !== null &&
    frame.remainingSteps > 0 &&
    (frame.phase === null || frame.phase === "CHOOSING_PATH")
  );
}

export function justRolled(frame: MatchFrame | undefined): boolean {
  return (
    frame !== undefined &&
    frame.dice !== null &&
    frame.dice > 0 &&
    frame.remainingSteps === frame.dice
  );
}

// カーソルを合わせて（フォーカスを当てて）から、右の欄にカードの裏を出すまでの待ち（盤面の上でカーソルを動かすだけで欄が
// ちらつかないように。2026-11-22 オーナー。game#129）
export const INSPECT_DELAY_MS = 200;

// カーソルを合わせたもの。手札は自分の手札の何枚目か、領地はマスの位置
export type InspectTarget =
  | { kind: "hand"; index: number }
  // 番でない人の手札（game#145）
  | { kind: "othersHand"; participant: number; index: number }
  | { kind: "territory"; x: number; y: number };

// 右の欄に出す中身（見出し・添える一言・カード）。合わせたものが無くなっていたら（使った・倒された）null
export function inspectedPanel(
  target: InspectTarget | null,
  frame: MatchFrame,
  hand: FrameCard[],
): {
  kind: "hand" | "territory";
  key: string;
  title: string;
  note: string;
  card: FrameCard;
} | null {
  if (!target) return null;
  if (target.kind === "hand") {
    const card = hand[target.index];
    return card
      ? {
          kind: "hand",
          key: `hand-${target.index}-${card.id}`,
          title: "手札",
          note: `${target.index + 1} 枚目`,
          card,
        }
      : null;
  }
  if (target.kind === "othersHand") {
    const participant = frame.participants[target.participant];
    const card = participant?.hand[target.index];
    return card
      ? {
          kind: "hand",
          key: `others-hand-${target.participant}-${target.index}-${card.id}`,
          title: `${participant.avatar.name}の手札`,
          note: `${target.index + 1} 枚目`,
          card,
        }
      : null;
  }
  const territory = frame.territories.find(
    (candidate) =>
      candidate.position.x === target.x && candidate.position.y === target.y,
  );
  if (!territory) return null;
  const owner = frame.participants[territory.owner]?.avatar.name ?? "";
  const maximum = territory.creature.card.hitPoints;
  return {
    kind: "territory",
    key: `territory-${target.x}-${target.y}-${territory.creature.id}`,
    title: "領地のクリーチャー",
    note: `${owner}の領地・レベル ${landLevelAt(frame, territory.position)}・HP ${territory.creature.hitPoints}${maximum === undefined ? "" : ` / ${maximum}`}・通行料 ${territory.toll}`,
    card: territory.creature.card,
  };
}

// 手札を選んでいる場面（選べない理由の並びを選ぶため）。交換は使える領地ごとに理由が違うので、選んだ領地を持つ
export type HandScene =
  | { kind: "place" | "invade" | "spell" | "item" }
  | { kind: "exchange"; x: number; y: number };

// その場面で選べない手札の札の言葉（core が返した理由をすべて「・」でつなぐ。理由が届いていなければ null。core#213・game#152）
export function unselectableReason(
  unselectables: {
    placeUnselectables: UnselectableHand[];
    invadeUnselectables: UnselectableHand[];
    spellUnselectables: UnselectableHand[];
    itemUnselectables: UnselectableHand[];
    exchangeUnselectables: (UnselectableHand & { x: number; y: number })[];
  },
  scene: HandScene,
  handIndex: number,
): string | null {
  const found =
    scene.kind === "exchange"
      ? unselectables.exchangeUnselectables.find(
          (entry) =>
            entry.x === scene.x &&
            entry.y === scene.y &&
            entry.handIndex === handIndex,
        )
      : unselectables[`${scene.kind}Unselectables`].find(
          (entry) => entry.handIndex === handIndex,
        );
  if (!found || found.reasons.length === 0) return null;
  return reasonLabel(found.reasons);
}

function reasonLabel(reasons: MatchUnselectableReason[]): string {
  return reasons.map((reason) => UNSELECTABLE_REASON_LABELS[reason]).join("・");
}
