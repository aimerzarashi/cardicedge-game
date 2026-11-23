// 対戦の画面（game#117）の、フレームと選べる操作から表示を決める純粋な関数。.tsx は Node が読めず単体テストにできないため、ここに出す
import type { MatchPhase } from "@/graphql/graphql";
import type { CardInput } from "../../cards/card-face.ts";
import { MATCH_PHASE_LABELS } from "../../messages.ts";
import { itemPickNumbers } from "./battle-stage.ts";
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
export type CardMotionPhase =
  | "hand"
  | "zoom"
  | "return"
  | "fly"
  | "show"
  | "burst"
  | "spark";
export const CARD_RETURN_MS = 600;
export const CARD_FLIGHT_MS = 500;
export const CARD_BURST_MS = 250;
export const SPELL_FLIGHT_MS = 400;
export const SPELL_SHOWN_MS = 1000;
export const SPARK_MS = 700;
// ダメージの光の矢（使った人の駒から、カメラが対象のマスへ寄るのと同時に飛ばす。寄る CAMERA_MOVE_MS より少し長く、寄り終えて
// から当たる）
export const DAMAGE_SPARK_MS = 800;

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
};

// 引いたカード: 名札の横の山札から中央へ飛ぶ・表に返る・大きく見せる・手札（ほかの人は名札）へ入る（game#133）
export const DRAW_FROM_DECK_MS = 300;
export const DRAW_FLIP_MS = 250;
export const DRAW_SHOWN_MS = 800;
export const DRAW_TO_HAND_MS = 400;

// 侵略で守るクリーチャーが倒されたとき、戦闘の結果の札の後に、盤面で見せる段取り（game#133・game#137）。
// 的のマスへ寄る（守る立ち絵・守った側の色のまま）→ 攻めた立ち絵が上から飛び込んで体当たりする → 守る立ち絵が弾き飛ばされて
// 倒れる → 攻めた側の色が足元から広がってマスの色が移り変わる → 攻めた立ち絵が真ん中へ移って立つ → 引く（2026-11-22 オーナー。
// 戦闘があったので、攻めたクリーチャーが守るクリーチャーを破壊した様子を盤面でも見せる）
export const CONQUEROR_STRIKE_MS = 400;
export const DEFENDER_FALL_MS = 600;
export const TERRITORY_CLAIM_MS = 500;
export const CONQUEROR_SETTLE_MS = 400;
// 盤面で見せる段（結果の札の後）。段の長さは CONQUEST_STAGE_MS の順
export const CONQUEST_STAGES = [
  "zoom",
  "strike",
  "fall",
  "claim",
  "settle",
  "back",
] as const;
export const CONQUEST_STAGE_MS = [
  CAMERA_MOVE_MS,
  CONQUEROR_STRIKE_MS,
  DEFENDER_FALL_MS,
  TERRITORY_CLAIM_MS,
  CONQUEROR_SETTLE_MS,
  CAMERA_MOVE_MS,
];
export const CONQUEST_HOLD_MS = CONQUEST_STAGE_MS.reduce(
  (sum, ms) => sum + ms,
  0,
);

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
// 配置・交換でなければ空
export function cardMotionPhases(
  event: PlayEvent | null,
  frame: MatchFrame | undefined,
  viewer: number,
): { phase: CardMotionPhase; ms: number }[] {
  const parts = event ? CARD_MOTION_PHASES[event.__typename] : undefined;
  if (!event || !parts) return [];
  const hand =
    othersHandPick(event, frame, viewer) === null
      ? []
      : [{ phase: "hand" as const, ms: OTHERS_HAND_SHOWN_MS }];
  return [...hand, ...parts];
}

// 段取りの中で、始まりから elapsed ms たった時点の段。終えたら null
export function cardMotionPhaseAt(
  phases: { phase: CardMotionPhase; ms: number }[],
  elapsed: number,
): CardMotionPhase | null {
  let end = 0;
  for (const part of phases) {
    end += part.ms;
    if (elapsed < end) return part.phase;
  }
  return null;
}

// 対戦の画面の 1 歩の待ちは「当てる前の間」と「直前に当てた出来事を見せる間」の和。当てる前の間は、その出来事が来る前に見せておく
// もの（戦闘のアイテムを選ぶ過程「アイテムを選んでいます」・手放す領地へカメラが寄る）。見せる間は、当てたときに始まる動き（立ち絵が
// 起き上がる・名札の数が動く）が終わって目で追えるまで。以前は当てる前の間だけで、配置や通行料の動きが次の出来事の短い待ち（300ms）の間に
// 打ち切られ、寄ったカメラも引かずに次へ進んでいた（2026-11-20 オーナーのレビュー）。ここに無い出来事はデバッグの画面と同じ
const LEAD_IN_MS: Record<string, number> = {
  // サイコロ: 出るまでの間（目が止まるまでは、次の最初の 1 歩を待たせる。DICE_SHOWN_MS）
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
  // 止まってから、通行料が起きるまでの一呼吸
  MatchTollPaidEvent: 400,
  // 手放す・領地コマンド: 当てる前にカメラが的のマスへ寄る間（CAMERA_MOVE_MS ＋ 少し見せる）
  MatchTerritoryRelinquishedEvent: 1000,
  MatchLandLeveledUpEvent: 1000,
  MatchLandElementChangedEvent: 1000,
  MatchCreatureMovedEvent: 1000,
  MatchTerritoryInvadedEvent: 1200,
  MatchTerritoryInvadedByMoveEvent: 1200,
  MatchItemUsedEvent: 1500,
  MatchCreatureUsedAsItemEvent: 1500,
  MatchItemSkippedEvent: 1500,
  // 番が替わる前の一呼吸
  MatchTurnEndedEvent: 600,
  // 始まりの順番・配った手札は、描くものが無い（始まりの発表で順番を見せている）
  MatchTurnOrderDecidedEvent: 0,
  MatchHandsDealtEvent: 0,
};

// チェックポイントを通ったときに、中央の札を見せる間（歩きをこの間止める。名札が光って旗が弾むのもこの間に収まる。
// 2026-11-22 オーナー。game#142）
export const CHECKPOINT_SHOWN_MS = 1100;

// 当てた後に見せる間（当てたときに始まる動きの長さ ＋ 少し見せる）
const HOLD_AFTER_MS: Record<string, number> = {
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
  // 手放す: クリーチャーが消えたのを見せる
  MatchTerritoryRelinquishedEvent: 700,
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
]);

// カメラが寄る出来事（配置・通行料・侵略・手放す・領地コマンド）。侵略は戦闘の画面がそのまま開くので、ここでは引かない（戦闘の最初の
// 出来事で引く）。領地コマンドも的のマスに寄る（2026-11-20 オーナーのレビュー）
export const CAMERA_CLOSE_UP_EVENTS = new Set([
  "MatchCreaturePlacedEvent",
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
): "toll" | "land" | "creature" | "hit" | "fall" | null {
  switch (event.__typename) {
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

// 寄ったまま次の出来事へ進むか。次も当てる前から同じマスへ寄る出来事なら、引いて寄り直さない（ダメージ → 倒される。game#131）
export function cameraStaysFor(
  last: PlayEvent | null,
  next: PlayEvent | null,
): boolean {
  if (!last || !next || !closesUpBefore(last) || !closesUpBefore(next)) {
    return false;
  }
  const from = closeUpPosition(last);
  const to = closeUpPosition(next);
  return from !== null && to !== null && from.x === to.x && from.y === to.y;
}

// 当てた後に見せる間（カメラが引き始めるまで）
export function holdAfterMs(event: PlayEvent | null): number {
  return event === null ? 0 : (HOLD_AFTER_MS[event.__typename] ?? 0);
}

// 戦闘の結果の札を見せる間（次の出来事を待たせて、裏でコマが進まないようにする。2026-11-20 オーナー）
export const RESULT_HOLD_MS = 1800;

// サイコロの目が止まるまで（600ms めまぐるしく変える ＋ 320ms 弾む ＋ 少し見せる）。最初の 1 歩をこの間待たせ、目が止まる前に駒が
// 動き出さないようにする（2026-11-20 オーナー）
export const DICE_SHOWN_MS = 1200;

// 手札を広げて、選んだカードを光らせて見せる間（ms）
export const OTHERS_HAND_SHOWN_MS = 1200;
// 戦闘のアイテムを選ぶ前に、手札を見せる間（ms。プレイヤーが選ぶのと同じく少し待つ。2026-11-22 オーナー）
export const OTHERS_ITEM_HAND_SHOWN_MS = 2000;

// ほかの人（見ている人でない参加者）が手札から選ぶ出来事を当てる前に、自分の番と同じく、その人の手札を広げて見せるための値
// （2026-11-22 オーナー。game#124）。NPC か人かでは分けない（NPC がプレイヤーと違うのは意思決定だけ。core の CLAUDE.md の
// 「NPC とプレイヤーの扱い」）。選べた手札は、出来事に core が添えた選択肢（その時点の Match の選択肢と同じ。core#200）で、
// 自分の番と同じ印（選べる・選べない、アイテムの番号・使えない）にする。戦闘のアイテムは、選んだものを伏せ札にするので光らせない
export type OthersHandPick = {
  participant: number;
  // 選んだ手札（光らせる）。戦闘のアイテムは見せないので null
  handIndex: number | null;
  // 戦闘のアイテム選びか（手前の中央に出し、番号と「使えない」で見せる）
  item: boolean;
  // 選べた手札（アイテム選びでないとき）
  selectable: Set<number>;
  // アイテム選びで使えた手札と、その番号（自分の番と同じ itemPickNumbers の番号）
  numbers: Map<number, number>;
};

export function othersHandPick(
  event: PlayEvent | null,
  frame: MatchFrame | undefined,
  viewer: number,
): OthersHandPick | null {
  if (!event || !frame) return null;
  const participant = event.participant;
  if (participant == null || participant === viewer) return null;
  const pick = (handIndex: number | null | undefined, choices: number[]) => ({
    participant,
    handIndex: handIndex ?? null,
    item: false,
    selectable: new Set(choices),
    numbers: new Map<number, number>(),
  });
  const itemPick = (items: number[], creatures: number[]) => ({
    participant,
    handIndex: null,
    item: true,
    selectable: new Set<number>(),
    numbers: new Map(
      itemPickNumbers(items, creatures).map((choice) => [
        choice.handIndex,
        choice.number,
      ]),
    ),
  });
  switch (event.__typename) {
    case "MatchCreaturePlacedEvent":
      return pick(event.handIndex, event.placeChoices ?? []);
    case "MatchTerritoryInvadedEvent":
      return pick(event.handIndex, event.invadeChoices ?? []);
    case "MatchSpellUsedEvent":
      return pick(
        event.handIndex,
        (event.spellChoices ?? []).map((choice) => choice.handIndex),
      );
    case "MatchCreatureExchangedEvent":
      return pick(
        event.handIndex,
        (event.exchangeChoices ?? []).map((choice) => choice.handIndex),
      );
    case "MatchCardDiscardedEvent":
      // 捨てる場面は、手札のどれでも選べる（自分の番の targeting.ts の targetableHand と同じ）
      return pick(
        event.handIndex,
        (frame.participants[participant]?.hand ?? []).map((_, index) => index),
      );
    case "MatchItemUsedEvent":
    case "MatchCreatureUsedAsItemEvent":
    case "MatchItemSkippedEvent":
      return itemPick(
        event.itemChoices ?? [],
        event.creatureAsItemChoices ?? [],
      );
    default:
      return null;
  }
}

// 1 歩の待ちの内訳。lead は当てる前の間、hold は直前の出来事を見せる間とカメラが引く間
function screenEventParts(
  event: PlayEvent,
  frame: MatchFrame | undefined,
  last: PlayEvent | null,
  viewer: number,
): { lead: number; hold: number } {
  // 守る側を倒したら、結果の札の後に盤面で倒れるのを見せる間（寄る・引くを含むので、見せる間の倍率で縮める）
  if (showsBattleResult(frame)) {
    return {
      lead: RESULT_HOLD_MS,
      hold: conquestShown(last, frame) ? CONQUEST_HOLD_MS : 0,
    };
  }
  if (justRolled(frame)) return { lead: DICE_SHOWN_MS, hold: 0 };
  // 続けて同じマスで起きるとき（通行料 → 手放す など）も、いったん引いてから次へ
  const back =
    cameraReturnsAfter(last) && !cameraStaysFor(last, event)
      ? CAMERA_MOVE_MS
      : 0;
  const others = othersHandPick(event, frame, viewer);
  const othersHand =
    others === null
      ? 0
      : others.item
        ? OTHERS_ITEM_HAND_SHOWN_MS
        : OTHERS_HAND_SHOWN_MS;
  return {
    lead: (LEAD_IN_MS[event.__typename] ?? eventDurationMs(event)) + othersHand,
    hold: holdAfterMs(last) + back,
  };
}

// event は次に当てる出来事、frame は当てる前のフレーム、last は直前に当てた出来事、viewer は見ている人（参加していなければ -1）
export function screenEventDurationMs(
  event: PlayEvent,
  frame?: MatchFrame,
  last: PlayEvent | null = null,
  viewer = -1,
): number {
  const { lead, hold } = screenEventParts(event, frame, last, viewer);
  return lead + hold;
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
      rewardReceived: false,
      rewardCards: [],
    })),
    territories: [],
    invasion: null,
    battle: null,
    landLevels: [],
    landElements: [],
    outcome: null,
  };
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

export function motionDurationMs(
  event: PlayEvent,
  frame: MatchFrame,
  speed: MotionSpeed,
  last: PlayEvent | null = null,
  viewer = -1,
): number {
  const { lead, hold } = screenEventParts(event, frame, last, viewer);
  return Math.round(lead * SPEED_FACTORS[speed] + hold * HOLD_FACTORS[speed]);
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
    note: `${owner}の領地・レベル ${territory.level}・HP ${territory.creature.hitPoints}${maximum === undefined ? "" : ` / ${maximum}`}・通行料 ${territory.toll}`,
    card: territory.creature.card,
  };
}
