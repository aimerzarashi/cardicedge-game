import type { EffectKind } from "@/graphql/graphql";
import {
  BATTLE_EVENTS,
  eventDurationMs,
  type MatchFrame,
  NO_DRAWING_EVENTS,
  type PlayEvent,
} from "./match-frame.ts";
import {
  afterStages,
  beforeStages,
  CONQUEST_STAGE_MS,
  CONQUEST_STAGES,
  cameraReturnsAfter,
  closesUpBefore,
  RESULT_HOLD_MS,
  type RepelShown,
  repelStageMs,
  repelStages,
  tileEffectKind,
} from "./match-screen.ts";

// 演出の一覧（game#152）。どのイベントに、当てる前・当てた後のどんな動きがあるかを、対戦の画面の段の表（match-screen.ts）から作る。
// 段の長さ・名前を書き写さないよう、イベントの種類だけを持つ見本を、対戦の画面が使うのと同じ関数に渡して読む。
// 値は言い換えずにコードの値（イベントの型の名前・段の名前・関数の名前）をそのまま出す（言い換えると、画面を直すたびに一覧も直す
// ことになるため。2026-11-28 オーナー）。ここで新しく決めるのは、イベントの分け方（カードの種類 × 場面）と、効果の発動のイベントと、
// 値の変化で動くもの（FRAME_MOTIONS。画面の部品が値の変化を見て動くので、読める値が無い）だけ

export type CardKind = "creature" | "item" | "spell" | "none";
export type Scene = "battle" | "board";

export const CARD_KIND_LABELS: Record<CardKind, string> = {
  creature: "クリーチャー",
  item: "アイテム",
  spell: "スペル",
  none: "カードによらない",
};
export const SCENE_LABELS: Record<Scene, string> = {
  battle: "戦闘",
  board: "ボード",
};

// イベントの分け方。効果のイベント（戦闘・破壊・通行料・スペル）は、効果の種類ごとの行（EFFECT_ROWS）にも並べる
// topic は、カードによらないボードのイベントが多いので、話題ごとの表に分けるための値（2026-11-28 オーナー）
export const EVENT_GROUPS: Record<
  string,
  { card: CardKind; scene: Scene; topic?: string }
> = {
  MatchCreatedEvent: { card: "none", scene: "board", topic: "始まりと終わり" },
  MatchTurnOrderDecidedEvent: {
    card: "none",
    scene: "board",
    topic: "始まりと終わり",
  },
  MatchDrawPilesShuffledEvent: {
    card: "none",
    scene: "board",
    topic: "始まりと終わり",
  },
  MatchHandsDealtEvent: {
    card: "none",
    scene: "board",
    topic: "始まりと終わり",
  },
  MatchCardDrawnEvent: { card: "none", scene: "board", topic: "手札" },
  MatchDiscardPileShuffledEvent: {
    card: "none",
    scene: "board",
    topic: "手札",
  },
  MatchHandLimitExceededEvent: { card: "none", scene: "board", topic: "手札" },
  MatchCardDiscardedEvent: { card: "none", scene: "board", topic: "手札" },
  MatchDiceRolledEvent: { card: "none", scene: "board", topic: "移動と周回" },
  MatchPieceMovedEvent: { card: "none", scene: "board", topic: "移動と周回" },
  MatchCheckpointPassedEvent: {
    card: "none",
    scene: "board",
    topic: "移動と周回",
  },
  MatchLapCompletedEvent: { card: "none", scene: "board", topic: "移動と周回" },
  MatchLapCreatureHitPointsRecoveredEvent: {
    card: "none",
    scene: "board",
    topic: "移動と周回",
  },
  MatchTurnEndedEvent: { card: "none", scene: "board", topic: "移動と周回" },
  MatchCreaturePlacedEvent: { card: "creature", scene: "board" },
  MatchTollPaidEvent: { card: "none", scene: "board", topic: "通行料と領地" },
  MatchTollCreatureEffectActivatedEvent: { card: "creature", scene: "board" },
  MatchTerritoryRelinquishedEvent: {
    card: "none",
    scene: "board",
    topic: "通行料と領地",
  },
  MatchMagicDepletedEvent: {
    card: "none",
    scene: "board",
    topic: "通行料と領地",
  },
  MatchLandLeveledUpEvent: {
    card: "none",
    scene: "board",
    topic: "通行料と領地",
  },
  MatchLandElementChangedEvent: {
    card: "none",
    scene: "board",
    topic: "通行料と領地",
  },
  MatchCreatureExchangedEvent: { card: "creature", scene: "board" },
  MatchCreatureMovedEvent: { card: "creature", scene: "board" },
  MatchTerritoryInvadedEvent: { card: "creature", scene: "board" },
  MatchTerritoryInvadedByMoveEvent: { card: "creature", scene: "board" },
  MatchItemChosenEvent: { card: "item", scene: "battle" },
  MatchCreatureAsItemChosenEvent: { card: "creature", scene: "battle" },
  MatchItemChoiceConcealedEvent: { card: "item", scene: "battle" },
  MatchItemSkippedEvent: { card: "item", scene: "battle" },
  MatchBattleStartedEvent: { card: "none", scene: "battle" },
  MatchItemUsedEvent: { card: "item", scene: "battle" },
  MatchCreatureUsedAsItemEvent: { card: "creature", scene: "battle" },
  MatchBattleSupportEffectActivatedEvent: { card: "none", scene: "battle" },
  MatchBattleTerrainEffectActivatedEvent: { card: "none", scene: "battle" },
  MatchBattleCreatureEffectActivatedEvent: {
    card: "creature",
    scene: "battle",
  },
  MatchBattleItemEffectActivatedEvent: { card: "item", scene: "battle" },
  MatchCreatureStruckEvent: { card: "creature", scene: "battle" },
  MatchInvadingCreatureDestroyedEvent: { card: "creature", scene: "battle" },
  MatchDefendingCreatureDestroyedEvent: { card: "creature", scene: "battle" },
  MatchDestructionCreatureEffectActivatedEvent: {
    card: "creature",
    scene: "board",
  },
  MatchCardReturnedToHandEvent: { card: "creature", scene: "board" },
  MatchMagicReceivedEvent: { card: "creature", scene: "board" },
  MatchInvasionSucceededEvent: { card: "none", scene: "battle" },
  MatchInvasionFailedEvent: { card: "none", scene: "battle" },
  MatchSpellUsedEvent: { card: "spell", scene: "board" },
  MatchMagicGainedEvent: { card: "spell", scene: "board" },
  MatchSpellEffectStartedEvent: { card: "spell", scene: "board" },
  MatchSpellEffectEndedEvent: { card: "spell", scene: "board" },
  MatchSpellCreatureDamagedEvent: { card: "spell", scene: "board" },
  MatchBoardCreatureDestroyedEvent: { card: "spell", scene: "board" },
  MatchEndedEvent: { card: "none", scene: "board", topic: "始まりと終わり" },
  MatchRewardDrawnEvent: {
    card: "none",
    scene: "board",
    topic: "始まりと終わり",
  },
  MatchAllRewardsReceivedEvent: {
    card: "none",
    scene: "board",
    topic: "始まりと終わり",
  },
};

// フレームの値が変わったときに、画面が自分で動くもの（段の表には無い。名札の数の増減・駒が跳ぶ・番の輪が移る・発表）。
// 段の表と違って値の変化から動くので、ここに書く。書いていないイベントは、値が変わっても画面に動くものが無い（文字・数が変わるだけ）
export const FRAME_MOTIONS: Record<string, string> = {
  MatchPieceMovedEvent: "駒が 1 マス跳ぶ・カメラが駒を追う",
  MatchTurnEndedEvent: "番の輪が次の人へゆっくり移る・カメラが次の駒へ",
  MatchItemUsedEvent: "名札の魔力が減り、増減の数が出る",
  MatchCreatureUsedAsItemEvent: "名札の魔力が減り、増減の数が出る",
  MatchMagicReceivedEvent: "名札の魔力が増え、増減の数が出る",
  MatchEndedEvent: "勝ち負けの発表（札が落ちて紙吹雪）",
  MatchTurnOrderDecidedEvent:
    "始まりの発表（部屋の準備完了から移ってきたときだけ）",
  MatchHandsDealtEvent: "始まりの発表（部屋の準備完了から移ってきたときだけ）",
};

// 効果の種類ごとに、持てるカードの種類・場面と、発動のイベント。効果の種類ごとにイベントが分かれていないので、出どころのイベントの
// 演出をそのまま使う（効果ごとの演出は無い）。効果の種類は GraphQL の EffectKind（足したら型の誤りで気づく）。侵略できない・
// 移動できないは、選べるものを絞るだけで発動のイベントが無い
export const EFFECT_ROWS: Record<
  EffectKind,
  { card: CardKind; scene: Scene; events: string[] }[]
> = {
  ATTACK_MODIFIER: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
    {
      card: "item",
      scene: "battle",
      events: ["MatchBattleItemEffectActivatedEvent"],
    },
  ],
  HIT_POINTS_MODIFIER: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
    {
      card: "item",
      scene: "battle",
      events: ["MatchBattleItemEffectActivatedEvent"],
    },
  ],
  ATTACK_OVERRIDE: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
    {
      card: "item",
      scene: "battle",
      events: ["MatchBattleItemEffectActivatedEvent"],
    },
  ],
  HIT_POINTS_OVERRIDE: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
  ],
  ATTACK_MULTIPLIER: [
    {
      card: "item",
      scene: "battle",
      events: ["MatchBattleItemEffectActivatedEvent"],
    },
  ],
  NULLIFY_OPPONENT_TERRAIN_EFFECT: [
    {
      card: "item",
      scene: "battle",
      events: ["MatchBattleItemEffectActivatedEvent"],
    },
  ],
  STRIKE_FIRST: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
  ],
  STRIKE_LAST: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
  ],
  NULLIFY_RECEIVED_DAMAGE: [
    {
      card: "creature",
      scene: "battle",
      events: ["MatchBattleCreatureEffectActivatedEvent"],
    },
  ],
  USE_CREATURE_AS_ITEM: [
    {
      card: "creature",
      scene: "battle",
      events: [
        "MatchCreatureUsedAsItemEvent",
        "MatchBattleCreatureEffectActivatedEvent",
      ],
    },
  ],
  TOLL_MULTIPLIER: [
    {
      card: "creature",
      scene: "board",
      events: ["MatchTollCreatureEffectActivatedEvent"],
    },
  ],
  RETURN_TO_HAND_ON_DESTRUCTION: [
    {
      card: "creature",
      scene: "board",
      events: [
        "MatchDestructionCreatureEffectActivatedEvent",
        "MatchCardReturnedToHandEvent",
        // 戦闘の中の破壊は、侵略の結果の後の盤面の段で見せる（守る側が破壊された見本。game#152）
        "MatchInvasionSucceededEvent",
      ],
    },
  ],
  GAIN_MAGIC_ON_DESTRUCTION: [
    {
      card: "creature",
      scene: "board",
      events: [
        "MatchDestructionCreatureEffectActivatedEvent",
        "MatchMagicReceivedEvent",
        // 攻める側が破壊された見本（侵略に失敗）
        "MatchInvasionFailedEvent",
      ],
    },
  ],
  FORBID_INVASION: [{ card: "creature", scene: "board", events: [] }],
  FORBID_MOVEMENT: [{ card: "creature", scene: "board", events: [] }],
};

// スペルの効果の種類（GraphQL の union SpellEffect の型）ごとの、発動のイベント（スキーマと一致することは単体テストで確かめる）
export const SPELL_EFFECT_ROWS: Record<string, string[]> = {
  DrawCardsSpellEffect: ["MatchSpellUsedEvent", "MatchCardDrawnEvent"],
  GainMagicSpellEffect: ["MatchSpellUsedEvent", "MatchMagicGainedEvent"],
  MultipleDiceSpellEffect: [
    "MatchSpellUsedEvent",
    "MatchSpellEffectStartedEvent",
  ],
  FixedDiceSpellEffect: ["MatchSpellUsedEvent", "MatchSpellEffectStartedEvent"],
  DamageSpellEffect: [
    "MatchSpellUsedEvent",
    "MatchSpellCreatureDamagedEvent",
    "MatchBoardCreatureDestroyedEvent",
  ],
};

export type MotionPart = { name: string; ms: number };

export type EventMotion = {
  event: string;
  card: CardKind;
  scene: Scene;
  topic: string | null;
  // 当てる前の段（ほかの人の番のときの形。自分が振るサイコロは押した瞬間から回す）
  before: MotionPart[];
  // 場面によって当てる前に足される段（ほかの人が手札から選んだ・振った直後の 1 歩 等。足されないなら null）
  beforeInScene: MotionPart[] | null;
  // 当てた後の段
  after: MotionPart[];
  // カメラ（当てる前から的のマスへ寄る closesUpBefore・止まったマスへ寄って引く cameraReturnsAfter）
  camera: "closesUpBefore" | "cameraReturnsAfter" | null;
  // 寄ったマスの動き（tileEffectKind）
  tile: string | null;
  // 戦闘の画面の値の欄で見せる（増減の札・受けたダメージ）
  battle: boolean;
  // フレームの値の変化で画面が動くもの（FRAME_MOTIONS。手書き）
  frame: string | null;
  // 動くもの: 描かない・待つだけ（動くものなし）・動く
  kind: "none" | "still" | "moving";
  // 当てた後の段のうち、この名前の段までを済んだとして見せる（BOARD_PARTS の行。無ければ null）
  skip: string | null;
  // 当てた後の段を、この名前の段で止めて見せる（BOARD_PARTS のイベントの戦闘の行。盤面の段は skip の行で見る。無ければ null）
  until: string | null;
};

// 効果の種類を持つイベント（activatedEffect・effect。スキーマと一致することは単体テストで確かめる）
export const EFFECT_CARRIERS = new Set([
  "MatchBattleCreatureEffectActivatedEvent",
  "MatchBattleItemEffectActivatedEvent",
  "MatchDestructionCreatureEffectActivatedEvent",
  "MatchSpellEffectStartedEvent",
]);

// 効果（EFFECT_ROWS の 1 行・SPELL_EFFECT_ROWS）と、それを表す発動のイベントの並び
export type EffectEntry = {
  effect: string;
  card: CardKind;
  scene: Scene;
  chain: string[];
};

export function effectEntries(): EffectEntry[] {
  return [
    ...Object.entries(EFFECT_ROWS).flatMap(([effect, rows]) =>
      rows.map((row) => ({
        effect,
        card: row.card,
        scene: row.scene,
        chain: row.events,
      })),
    ),
    ...Object.entries(SPELL_EFFECT_ROWS).map(([effect, chain]) => ({
      effect,
      card: "spell" as const,
      scene: "board" as const,
      chain,
    })),
  ];
}

// 一覧で効果を置くイベント: 並びの中で効果の種類を持つイベント、無ければ並びの最初（2026-11-28 オーナー。演出の一覧はイベントの
// 行の下に効果の子の行を置き、見本はその子の行から再生する。効果の表を別に持つと、同じイベントの見本が 2 か所になったため）
export function effectAnchor(chain: string[]): string | null {
  return chain.find((event) => EFFECT_CARRIERS.has(event)) ?? chain[0] ?? null;
}

// イベントの下に置く効果の子の行
export function effectChildren(event: string): EffectEntry[] {
  return effectEntries().filter((entry) => effectAnchor(entry.chain) === event);
}

// 発動のイベントが無い効果（演出も無い）
export function effectsWithoutEvents(card: CardKind): EffectEntry[] {
  return effectEntries().filter(
    (entry) => entry.card === card && entry.chain.length === 0,
  );
}

// 戦闘の場面のイベントのうち、当てた後に盤面の段も続くもの。盤面の段だけを、ボードの場面の行にも出して別に再生する
// （戦闘の結果の札の後の盤面の演出を見直すときに、毎回札を待たないように。2026-11-28 オーナー）
export const BOARD_PARTS: Record<string, { topic: string; skip: string }> = {
  MatchInvasionSucceededEvent: { topic: "侵略の後", skip: "result" },
  MatchInvasionFailedEvent: { topic: "侵略の後", skip: "result" },
};

function parts(stages: { name: string; ms: number }[]): MotionPart[] {
  return stages.map(({ name, ms }) => ({ name, ms }));
}

// 場面の値で足される段を読むためのフレーム（ほかの人（席 0）の番で、振った直後。手札が 1 枚ある）。段の表の関数に渡すだけの見本
const SCENE_FRAME = {
  revision: 0,
  round: 1,
  phase: null,
  dice: 3,
  diceFaces: [],
  remainingSteps: 3,
  currentParticipant: 0,
  participants: [{ hand: [{}] }],
  territories: [],
  invasion: null,
  battle: null,
  lands: [],
  outcome: null,
} as unknown as MatchFrame;

// イベント 1 つの演出。見本はイベントの種類だけを持つ（盤面・手札・値で変わる所（ほかの人の手札を広げる・複数のサイコロ）は、
// その場面の値が無い形で出る）
export function eventMotion(event: string): EventMotion {
  const group = EVENT_GROUPS[event] ?? {
    card: "none" as const,
    scene: "board" as const,
  };
  const sample = { __typename: event } as unknown as PlayEvent;
  const before = parts(beforeStages(sample, undefined, -1));
  const inScene = parts(
    beforeStages(
      { ...sample, participant: 0, handIndex: 0 } as PlayEvent,
      SCENE_FRAME,
      -1,
    ),
  );
  const beforeInScene =
    JSON.stringify(inScene) === JSON.stringify(before) ? null : inScene;
  // 侵略の成否は、戦闘の結果の札の後に盤面で見せる（フレームが戦闘の結果を持つときの形。match-screen.ts の afterStages）。
  // 退けたときは、侵略したクリーチャーが生き残って手札に戻る形で見せる
  const repel: RepelShown = { position: { x: 0, y: 0 }, ending: "return" };
  const repelMs = repelStageMs(repel);
  const after =
    event === "MatchInvasionSucceededEvent"
      ? parts([
          { name: "result", ms: RESULT_HOLD_MS },
          ...CONQUEST_STAGES.map((name, index) => ({
            name,
            ms: CONQUEST_STAGE_MS[index] ?? 0,
          })),
        ])
      : event === "MatchInvasionFailedEvent"
        ? parts([
            { name: "result", ms: RESULT_HOLD_MS },
            ...repelStages(repel).map((name, index) => ({
              name,
              ms: repelMs[index] ?? 0,
            })),
          ])
        : parts(afterStages(sample, undefined, null));
  const camera = closesUpBefore(sample)
    ? "closesUpBefore"
    : cameraReturnsAfter(sample)
      ? "cameraReturnsAfter"
      : null;
  const tile = tileEffectKind(sample);
  const battle = BATTLE_EVENTS.has(event);
  const frame = FRAME_MOTIONS[event] ?? null;
  const moving =
    before.some((part) => part.name !== "wait") ||
    after.length > 0 ||
    camera !== null ||
    tile !== null ||
    battle ||
    frame !== null;
  const kind = NO_DRAWING_EVENTS.has(event)
    ? "none"
    : moving
      ? "moving"
      : eventDurationMs(sample) > 0 || before.length > 0
        ? "still"
        : "none";
  return {
    event,
    card: group.card,
    scene: group.scene,
    topic: group.topic ?? null,
    before,
    beforeInScene,
    after,
    camera,
    tile,
    battle,
    frame,
    kind,
    skip: null,
    until: null,
  };
}

// 当てた後の段のうち、戦闘の段だけの行（BOARD_PARTS のイベントは、戦闘の行を結果の札で止め、盤面の段は別の行で見る。
// 2026-11-28 オーナー。ほかのイベントはそのまま）
export function battlePartMotion(event: string): EventMotion {
  const motion = eventMotion(event);
  const part = BOARD_PARTS[event];
  if (!part) return motion;
  const index = motion.after.findIndex((stage) => stage.name === part.skip);
  return {
    ...motion,
    after: motion.after.slice(0, index + 1),
    until: part.skip,
  };
}

// 当てた後の段のうち、盤面の段だけの行（BOARD_PARTS）
export function boardPartMotion(event: string): EventMotion | null {
  const part = BOARD_PARTS[event];
  if (!part) return null;
  const motion = eventMotion(event);
  const index = motion.after.findIndex((stage) => stage.name === part.skip);
  return {
    ...motion,
    card: "none",
    scene: "board",
    topic: part.topic,
    before: [],
    beforeInScene: null,
    after: motion.after.slice(index + 1),
    battle: false,
    skip: part.skip,
    until: null,
  };
}

// 一覧の全体（イベントの分け方の順。盤面の段だけの行は最後）
export function motionCatalog(): EventMotion[] {
  return [
    ...Object.keys(EVENT_GROUPS).map(battlePartMotion),
    ...Object.keys(BOARD_PARTS).flatMap(
      (event) => boardPartMotion(event) ?? [],
    ),
  ];
}
