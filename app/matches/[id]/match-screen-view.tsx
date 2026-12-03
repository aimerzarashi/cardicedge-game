"use client";

import Link from "next/link";
import {
  type ComponentProps,
  type CSSProperties,
  startTransition,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { BoardGrid, PlayerStandee } from "../../boards/board-grid";
import { tileLabel } from "../../boards/board-layout";
import { participantColor } from "../../boards/board-paint";
import { ActionCards, Card, CardSleeve, HandCards } from "../../cards/card";
import { cardFace } from "../../cards/card-face";
import {
  diceSpellNote,
  EFFECT_LABELS,
  lastingSpellEffectMark,
  MATCH_END_REASON_LABELS,
  MATCH_REVIEW_MESSAGES,
  spellEffectLabel,
} from "../../messages";
import {
  landLevelMarks,
  participantPieces,
  reviewRows,
  territoryMarks,
  tilesWithLands,
  winnerNames,
} from "../match-view";
import { chooseMatchRewardPack, drawMatchCard, rollMatchDice } from "./actions";
import { itemPickNumbers } from "./battle-stage";
import {
  type BattleCards,
  BattleItemPicker,
  BattleStageView,
} from "./battle-stage-view";
import {
  anchorOf,
  type CardAnchor,
  DrawnCard,
  FlyingCard,
  pieceElement,
  spotAnchor,
  spotElement,
} from "./card-motion";
import { CountUp } from "./count-up";
import { MatchDebugBar, MatchDebugControls } from "./debug-controls";
import { DiceView } from "./dice-view";
import { MatchActionAccepted, useMatchAction } from "./match-action";
import { MatchActionButton } from "./match-action-button";
import {
  battleOnView,
  battleScene,
  type FrameAftermath,
  type FrameCard,
  type MatchFrame,
  type PlayEvent,
} from "./match-frame";
import {
  AFTERMATH_FLY_MS,
  afterStages,
  BATTLE_ITEM_MERGE_MS,
  BATTLE_ITEM_REVEAL_MS,
  battleKey,
  battleStartedIn,
  beforeStages,
  CAMERA_CLOSE_UP_EVENTS,
  CAMERA_MOVE_MS,
  CARD_BURST_MS,
  CARD_FLIGHT_MS,
  CARD_RETURN_MS,
  type CardMotionPhase,
  CONQUEROR_CHEER_MS,
  CONQUEROR_DASH_MS,
  CONQUEROR_RECOIL_MS,
  CONQUEROR_WINDUP_MS,
  type CONQUEST_STAGES,
  CREATURE_LEAP_MS,
  CREATURE_SINK_MS,
  cameraReturnsAfter,
  cameraStaysFor,
  checkpointMarks,
  checkpointPassedShown,
  closesUpBefore,
  closeUpPosition,
  conquestShown,
  DAMAGE_SPARK_MS,
  DECK_STOW_MS,
  DEFAULT_MOTION_SPEEDS,
  DEFENDER_COUNTER_MS,
  DEFENDER_FALL_MS,
  DEFENDER_KNOCK_MS,
  DICE_LAND_MS,
  DICE_MERGE_MS,
  DICE_RISE_MS,
  type DiceRollStage,
  type DiceWalkStage,
  DRAW_FLIP_MS,
  DRAW_FROM_DECK_MS,
  DRAW_SHOWN_MS,
  DRAW_TO_HAND_MS,
  frameCardInput,
  type HandScene,
  headingsFromEvents,
  holdFactor,
  INSPECT_DELAY_MS,
  type InspectTarget,
  inspectedPanel,
  isDiceWalkStage,
  justRolled,
  lapBonusShown,
  MOTION_SPEED_LABELS,
  type MotionSpeed,
  type MotionSpeeds,
  magicText,
  motionFactor,
  motionParts,
  motionSpeedFor,
  othersHandPick,
  PIECE_RECALL_MS,
  type RELINQUISH_STAGES,
  repelShown,
  SIDE_DRAIN_MS,
  SLABS_REMOVE_MS,
  SPARK_MS,
  SPELL_FLIGHT_MS,
  scaledStages,
  showsBattleResult,
  showsCenterDice,
  TERRITORY_CLAIM_MS,
  tileEffectKind,
  turnBubble,
  unselectableReason,
} from "./match-screen";
import styles from "./match-screen.module.css";
import type { MatchOperations } from "./match-screen-data";
import {
  type CachedCourse,
  cachedCourse,
  courseKey,
  prefetchRequests,
  withCourse,
} from "./path-course-cache";
import { CheckpointFlagIcon, DeckIcon, HandIcon } from "./plate-icons";
import { readRoute } from "./read-route";
import { TargetConfirm } from "./target-confirm";
import {
  ACTION_CARD_LABELS,
  type ActionCardKind,
  initialTargeting,
  pressAction,
  pressHand,
  pressTile,
  stepBack,
  switchCourse,
  type Targeting,
  targetingView,
} from "./targeting";
import { useMatchPlayback } from "./use-match-playback";
import { useStageClock } from "./use-stage-clock";

type Position = { x: number; y: number };

// カメラのふだんの倍率（駒を追う・番が替わる・寄った後に引く・選ぶ対象へ寄る）。盤面の始めの倍率の何倍か。1 では寄りすぎに
// 見えたので少し引く（2026-11-24 オーナー）。寄って見せる場面（1.6 倍）は変えない
const CAMERA_BASE_ZOOM = 0.85;

// 守るクリーチャーを倒してから、侵略の後の盤面の段でマスの色が変わるまでに起きる出来事（その間は名札を倒す前の値で出す）
const CONQUEST_HELD_EVENTS = new Set([
  "MatchDefendingCreatureDestroyedEvent",
  "MatchDestructionCreatureEffectActivatedEvent",
  "MatchCardReturnedToHandEvent",
  "MatchMagicReceivedEvent",
  "MatchInvasionSucceededEvent",
]);

const SPEEDS_KEY = "diecardomain.match.motionSpeeds";

function loadSpeeds(): MotionSpeeds {
  try {
    const stored = JSON.parse(localStorage.getItem(SPEEDS_KEY) ?? "null");
    if (
      stored &&
      stored.mine in MOTION_SPEED_LABELS &&
      stored.others in MOTION_SPEED_LABELS
    ) {
      return stored;
    }
  } catch {}
  return DEFAULT_MOTION_SPEEDS;
}

const SPEED_OPTIONS = (Object.keys(MOTION_SPEED_LABELS) as MotionSpeed[]).map(
  (speed) => (
    <option key={speed} value={speed}>
      {MOTION_SPEED_LABELS[speed]}
    </option>
  ),
);

// 紙吹雪（画面に 40 枚まで。描き直すたびに散らばり方が変わらないよう、決まった並びで置く）
const CONFETTI = Array.from({ length: 40 }, (_, index) => ({
  key: index,
  left: `${(index * 37) % 100}%`,
  color: index % 5,
  duration: `${3 + ((index * 7) % 10) / 10}s`,
  delay: `${((index * 13) % 30) / 10}s`,
}));

// 魔力が減るのを見せてから、総魔力が領地の値の分だけ増えるのを見せるまで（ms。数え下げ 400ms ＋ 少し見せる）
const ASSETS_AFTER_MAGIC_MS = 600;

// 振る・引くの誤りを出しておく時間（ms）
const ACTION_ERROR_MS = 5000;

// 始まりの発表を見せる間（落ちてくる 500ms ＋ 順番が並ぶ ＋ 見せる ＋ 消える）
const INTRO_MS = 2400;

// 席の添字を、core の turnOrder の小さい順に並べる
function turnOrderOf(frame: MatchFrame): number[] {
  return frame.participants
    .map((participant, seat) => ({ seat, turn: participant.turnOrder }))
    .sort((a, b) => a.turn - b.turn)
    .map((entry) => entry.seat);
}

// 名札の増減の数（「＋60」「−60」）
function Delta({ value }: { value: number }) {
  return (
    <span className={styles.delta} data-sign={value > 0 ? "plus" : "minus"}>
      {value > 0 ? "＋" : "−"}
      {magicText(Math.abs(value))}
    </span>
  );
}

// 名札のアイコン。アバターの絵の値が core に無いので、頭と肩の仮の形を描く
function AvatarIcon({ seat }: { seat: number }) {
  return (
    <span
      className={styles.avatar}
      style={{ "--seat": participantColor(seat) } as CSSProperties}
    >
      <svg viewBox="0 0 38 38" aria-hidden="true">
        <path d="M19 9a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM7 38c0-8 5-13 12-13s12 5 12 13z" />
      </svg>
    </span>
  );
}

// 対戦の画面（デザインシステムの MatchScreen）。盤面を画面いっぱいに敷き、上にラウンドと参加者の名札と吹き出しを出し、
// 手札・詳しい欄・操作は、その場面で要るときだけ出す。記録（イベントの欄）は出さない（2026-11-20 オーナー。デバッグのダイアログにだけある）。
// 表示は再生のフレームから作る（デバッグのページと同じ。作りを 2 つにしないため）
// 合わせたときに予告するメニュー（光らせる対象のあるもの）
const PREVIEW_ACTIONS: ActionCardKind[] = [
  "place",
  "invade",
  "levelUp",
  "exchange",
  "elementChange",
  "move",
];

// 見本を開いてから再生を始めるまでの間（game#152）
const SCENARIO_SETTLE_MS = 800;

export function MatchScreenView({
  id,
  latest,
  operations,
  roundLimit,
  origin,
  base,
  board,
  myIndex,
  roomId,
  starting = false,
  debugScreen = false,
  scenario = null,
  scenarioSkip = null,
  scenarioUntil = null,
}: {
  id: string;
  latest: MatchFrame;
  operations: MatchOperations;
  roundLimit: number;
  // 対戦が始まった時点のフレーム（始まった時点から再生するときと、デバッグで前の版へ飛ぶときの起点）
  origin: MatchFrame;
  base: Position;
  board: Omit<ComponentProps<typeof BoardGrid>, "pieces" | "territories">;
  // 見ている人の席（参加していなければ -1）
  myIndex: number;
  roomId: string | null;
  // 部屋の準備完了から移ってきた（対戦を始めたところ）。始まりの発表を出す
  starting?: boolean;
  // デバッグを開ける環境か（lib/match-debug.ts。無効ならデバッグのボタンを出さない。game#135）
  debugScreen?: boolean;
  // 演出の見本（デバッグの演出の再生。use-match-playback.ts。game#152）
  scenario?: PlayEvent[] | null;
  // 見本で、見たいイベントの当てた後の段を、この名前の段まで済んだとして始める（侵略の後の盤面だけを見る。game#152）
  scenarioSkip?: string | null;
  // 見本で、見たいイベントの当てた後の段を、この名前の段で止める（侵略の成否を戦闘の結果の札まで見る。game#152）
  scenarioUntil?: string | null;
}) {
  // 演出の速さ（自分の番とほかの人の番で別々）。見ている人の好みなので、その人のブラウザに残す
  const [speeds, setSpeeds] = useState<MotionSpeeds>(DEFAULT_MOTION_SPEEDS);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    // ブラウザに残した速さは、ハイドレーションの後に読む（サーバーの描画とずれないように）
    setSpeeds(loadSpeeds());
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = () => setReducedMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  function changeSpeeds(next: MotionSpeeds) {
    setSpeeds(next);
    try {
      localStorage.setItem(SPEEDS_KEY, JSON.stringify(next));
    } catch {}
  }
  // 「演出を飛ばす」を押したら、その時点で受け取った一番新しい版まで待たずに当てる
  const [skipTo, setSkipTo] = useState(0);
  // 見本は、開いた直後の処理（盤面の大きさを測る・カメラの最初の位置・名札の数）が済むまで再生を待つ（開いた直後の処理と演出が
  // 重なると、ふだんの対戦では起きない見え方になるため。game#152）
  const [settled, setSettled] = useState(scenario === null);
  useEffect(() => {
    if (scenario === null) return;
    const timer = setTimeout(() => setSettled(true), SCENARIO_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [scenario]);
  // 対戦の始まりの発表（部屋の準備完了から移ってきたときだけ）。出している間は再生を待たせ、閉じたら続ける（2026-11-20 オーナー）。
  // 開いた時点の状態（ラウンド 1・領地なし）で決めると、NPC が先の番のときは core が NPC の番を先に進めていて出なかった
  const [introOpen, setIntroOpen] = useState(starting);
  useEffect(() => {
    // 読み直しで出し直さないよう、URL から start を外す（描き直しは要らないので history で書き換える）。開いた時点で対戦が
    // 終わっていて発表を出さないときも外す。state は null で渡す（今の history.state を渡すと、Next.js は自分の内部の書き換えと
    // みなしてルーターの URL を更新せず、router.refresh のたびに URL が ?start=1 に戻り、途中で読み直すと始まりの発表と始まりからの
    // 再生がもう一度始まった。同梱の文書 single-page-applications.md の書き方。game#153）
    const url = new URL(window.location.href);
    if (url.searchParams.has("start")) {
      url.searchParams.delete("start");
      window.history.replaceState(null, "", url);
    }
  }, []);
  useEffect(() => {
    if (!introOpen) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(() => setIntroOpen(false), reduced ? 0 : INTRO_MS);
    return () => clearTimeout(timer);
  }, [introOpen]);
  // 部屋の準備完了から移ってきたときは、始まった時点から再生する（開く前に進んだ NPC の番も見せる）
  const [startFrom] = useState(() => (starting ? origin : null));
  // 自分が「サイコロを振る」を押した版と時刻（押した瞬間から中央のサイコロを回す。game#149）
  const [rollPressed, setRollPressed] = useState<{
    revision: number;
    at: number;
  } | null>(null);
  // 押してから振った出来事を当てるまでに回した分（速さの倍率で割った値。段の表と同じ単位）。回す段からこの分を引く
  // （match-screen.ts の diceRollStages）
  const [rollSpin, setRollSpin] = useState({ revision: 0, preSpun: 0 });
  const preSpunOf = (event: PlayEvent | null) =>
    event?.__typename === "MatchDiceRolledEvent" &&
    event.revision === rollSpin.revision
      ? rollSpin.preSpun
      : 0;
  const {
    frame,
    previous,
    connected,
    shown,
    caughtUp,
    last,
    next,
    accepted,
    acceptedRevision,
    newest,
    debug,
  } = useMatchPlayback({
    startFrom,
    origin,
    paused: introOpen || !settled,
    id,
    latest,
    base,
    scenario,
    durationOf: (event, current, previous) =>
      event.revision <= skipTo
        ? { lead: 0, hold: 0 }
        : motionParts(
            event,
            current,
            motionSpeedFor(current, myIndex, speeds, reducedMotion),
            previous,
            myIndex,
            preSpunOf(previous),
          ),
  });
  const motion = motionSpeedFor(frame, myIndex, speeds, reducedMotion);
  // カメラ: 駒が歩いたら駒を追い、配置・通行料・侵略・手放すでは止まったマスに寄る（1.6 倍。デザインシステムの Motion）。
  // 寄ったら、見せる間（afterStages の show）の後にいったん引き、引き終えてから次のカメラの動き（駒を追う・別のマスに寄る）と次の出来事へ
  // 進む（再生の待ちにも引く間を入れてある。2026-11-20 オーナーのレビュー）。演出を省くときは動かさない
  const [cameraZoomed, setCameraZoomed] = useState(false);
  const factor = motionFactor(motion);
  const cameraFactor = holdFactor(motion);
  const lastRevision = last?.revision ?? 0;
  // 当てた後の段（見せる・引く・戦闘の結果の札・倒れるのを盤面で見せる・サイコロ）と、当てる前の段（手札を広げる・カードが
  // 飛ぶ・サイコロをまとめて寄せる等）。再生の待ちと同じ並び（match-screen.ts の afterStages・beforeStages）を時計で区切る（game#149）
  const afterStage = useStageClock(
    lastRevision,
    scaledStages(afterStages(last, frame, next, preSpunOf(last)), motion),
    true,
    scenario && scenarioSkip
      ? { key: scenario.at(-1)?.revision ?? 0, through: scenarioSkip }
      : null,
    scenario && scenarioUntil
      ? { key: scenario.at(-1)?.revision ?? 0, through: scenarioUntil }
      : null,
  );
  // カメラ: 寄って見せている間（hold）、引いている間（back）、済んで次へ進める（ready）
  const stage =
    afterStage === null ? "ready" : afterStage === "back" ? "back" : "hold";
  const nextRevision = next?.revision ?? 0;
  // 当てる前の段は、当てた後の段が済んでから始まる（再生の待ちは lead と hold の和のため）
  const leadStarted = afterStage === null;
  const beforeList = introOpen
    ? []
    : scaledStages(beforeStages(next, frame, myIndex), motion);
  const beforeStage = useStageClock(nextRevision, beforeList, leadStarted);
  const cardPhase =
    beforeStage === null || beforeStage === "wait"
      ? null
      : (beforeStage as CardMotionPhase);
  const cardFlying = cardPhase === "fly" || cardPhase === "burst";
  // 選んだカードが手札を離れている間（手札の元の場所を空ける）。スペルは中央で見せる間も
  const cardAway = cardFlying || cardPhase === "show";
  // 侵略で守るクリーチャーを倒したら、結果の札の後に、盤面で横に立った攻めたクリーチャーが突進して守るクリーチャーを吹き飛ばし、
  // マスの色が攻めた側に変わるのを見せる（game#140）。段は当てた後の段（afterStages）
  const conquest = motion === "none" ? null : conquestShown(last, frame);
  // 移動で侵略する: 当てる前に 2 マスを収めて寄り、クリーチャーが元の領地から跳んで守る立ち絵の横に着地してから、戦闘の画面を
  // 開く。戦闘の間も横に立たせ、失敗して元の領地に戻るときは、結果の札の後に盤面で跳んで戻る（2026-11-22 オーナー。game#140）
  const leaping =
    motion !== "none" &&
    next?.__typename === "MatchTerritoryInvadedByMoveEvent" &&
    next.from &&
    next.position &&
    (cardPhase === "zoom" || cardPhase === "leap" || cardPhase === "perch")
      ? { from: next.from, position: next.position, phase: cardPhase }
      : null;
  // 守る側のアイテムを返す段（beforeStages の reveal）に入ったら、その出来事を当てるまで返したままにする。段の時計が終わってから
  // 当てるまでの間に「まだ返していない」に戻すと、落として消した伏せ札がクリーチャーの後ろに約 0.5 秒出直した（2026-11-29 オーナー。
  // 対戦 d9fbd25f の版 818〜819 で再現）。reveal は当てる前の段の最初なので、当てる前の段が始まっていれば reveal の途中かその後
  const defenderRevealed =
    leadStarted && beforeList.some((part) => part.name === "reveal");
  // 当てる前の段 name に入ったか（その途中か、その後で出来事を当てるまで）。段が終わってから当てるまでに元の形へ戻すと、
  // 落としたカード・消した印が一瞬戻って見えた（game#152。枯渇のコマ・守る側の伏せ札と同じ形）
  const reachedBefore = (name: string) => {
    if (!leadStarted) return false;
    const target = beforeList.findIndex((part) => part.name === name);
    if (target < 0) return false;
    const current =
      beforeStage === null
        ? beforeList.length
        : beforeList.findIndex((part) => part.name === beforeStage);
    return current >= target;
  };
  // 手札を捨てる: 当てる前の段（discard）で、選んだカードが落ちて消える（自分もほかの人も。game#152）
  const discarding =
    reachedBefore("discard") &&
    next?.__typename === "MatchCardDiscardedEvent" &&
    next.participant != null &&
    next.handIndex != null
      ? { participant: next.participant, handIndex: next.handIndex }
      : null;
  // 魔力の枯渇: 名札が赤く点滅して中央に札を出してから、コマが拠点へ飛ぶ。当てるまでフレームのコマは元のマスにいるので、飛ぶ間は
  // 盤面のコマを隠す（2026-11-28 オーナー。game#152）
  const depleting =
    motion !== "none" &&
    next?.__typename === "MatchMagicDepletedEvent" &&
    next.participant != null &&
    (cardPhase === "depleted" ||
      cardPhase === "recall" ||
      // 飛び終えてから当てるまで（段の時計が終わっても、再生の待ちの時計が当てるまでは少し間がある）は、拠点に着いたままにする。
      // 戻すと、元のマスにコマが一瞬戻って見えた（2026-11-29 オーナー）
      (leadStarted && (beforeStage === null || beforeStage === "wait")))
      ? {
          participant: next.participant,
          phase: cardPhase === "depleted" ? cardPhase : ("recall" as const),
        }
      : null;
  // 飛ぶコマは、盤面のコマの立ち位置から立ち位置へ、同じ大きさで飛ばす（2026-11-29 オーナー「コマが小さくなってジャンプして
  // いる」「着地する位置が惜しい」）。拠点にほかのコマがいると横に詰めて並ぶので、飛ぶ間は着地する所に見えないコマを置いて読む。
  // 元の立ち位置は、飛び始めるとコマが拠点へ移るので、枯渇を見せている間に読んでおく
  const depletedPieceOf = (participant: number) =>
    anchorOf(pieceElement(participant));
  // 枯渇を見せる間はカメラがコマへ寄るので、描き直しのときだけでなく毎フレーム読み直す。寄るのは CSS の transition で描き直しが
  // 起きず、最初の描き直しで読んだ寄る前の大きさ・位置から飛んで、コマが小さくなって見えた（2026-11-30 オーナー。対戦 cbcd3eca の
  // 版 289 で再現）。layout effect にするのは、飛び始める描き直しの前に読み直しを止める（拠点へ移ったコマを読まない）ため
  const recallFrom = useRef<ReturnType<typeof anchorOf>>(null);
  const depletedParticipant =
    depleting?.phase === "depleted" ? depleting.participant : null;
  useLayoutEffect(() => {
    if (depletedParticipant === null) return;
    let frame = 0;
    const read = () => {
      recallFrom.current = anchorOf(pieceElement(depletedParticipant));
      frame = requestAnimationFrame(read);
    };
    read();
    return () => cancelAnimationFrame(frame);
  }, [depletedParticipant]);
  // 侵略に失敗したら、結果の札の後に、盤面で守る立ち絵が踏み込んでぶつかり、攻めた立ち絵が吹き飛ぶか、よろめいて元の領地・手札へ
  // 戻るのを見せる（game#140）
  const repel = motion === "none" ? null : repelShown(last, frame);
  const repelStage = repel ? afterStage : null;
  // 戦闘の間に届いた「破壊されたとき」の効果を、侵略の結果の後の盤面の段の終わりに、倒れたマスで見せる（game#152）
  // 盤面で破壊されたとき（ダメージのスペル）は、続く効果の出来事を当てる前の段（aftermath・aftermathFly）で、破壊されたマスで見せる
  const boardAftermath: FrameAftermath | null =
    (cardPhase === "aftermath" || cardPhase === "aftermathFly") &&
    !frame.battle &&
    next
      ? next.__typename === "MatchDestructionCreatureEffectActivatedEvent" &&
        next.activatedEffect
        ? {
            kind: "effect",
            owner: next.owner ?? 0,
            effect: next.activatedEffect.kind,
          }
        : next.__typename === "MatchCardReturnedToHandEvent" && next.card
          ? { kind: "returned", owner: next.owner ?? 0, card: next.card }
          : next.__typename === "MatchMagicReceivedEvent"
            ? { kind: "magic", owner: next.owner ?? 0, magic: next.magic ?? 0 }
            : null
      : null;
  const aftermathAt = boardAftermath
    ? (frame.boardDestroyedAt ?? null)
    : (conquest ?? repel?.position ?? null);
  const aftermathPhase = boardAftermath ? cardPhase : afterStage;
  const aftermath = boardAftermath
    ? [boardAftermath]
    : aftermathAt
      ? (frame.battle?.aftermath ?? [])
      : [];
  const aftermathEffects = aftermath.filter(
    (entry): entry is Extract<FrameAftermath, { kind: "effect" }> =>
      entry.kind === "effect",
  );
  const aftermathFlights = aftermath.filter((entry) => entry.kind !== "effect");
  const midpoint = (a: Position, b: Position) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const conquestStage = !conquest
    ? null
    : ((afterStage ?? "back") as "result" | (typeof CONQUEST_STAGES)[number]);
  const mover =
    frame.currentParticipant === null
      ? null
      : frame.participants[frame.currentParticipant];
  const cameraMs = Math.round(CAMERA_MOVE_MS * cameraFactor);
  let camera: {
    x: number;
    y: number;
    zoom: number;
    key: string;
    durationMs: number;
  } | null = null;
  const closeUpAt = (event: PlayEvent) =>
    closeUpPosition(event) ?? mover?.position;
  if (motion !== "none" && mover) {
    const lastTarget = last ? closeUpAt(last) : undefined;
    if (repel && repelStage && repelStage !== "result") {
      camera =
        repelStage === "back"
          ? {
              ...mover.position,
              zoom: CAMERA_BASE_ZOOM,
              key: `repel-back-${lastRevision}`,
              durationMs: cameraMs,
            }
          : {
              ...(repel.to
                ? midpoint(repel.position, repel.to)
                : repel.position),
              zoom: 1.6,
              key: `repel-${lastRevision}`,
              durationMs: cameraMs,
            };
    } else if (leaping && next) {
      camera = {
        ...midpoint(leaping.from, leaping.position),
        zoom: 1.6,
        key: `leap-${next.revision}`,
        durationMs: cameraMs,
      };
    } else if (conquest && conquestStage && conquestStage !== "result") {
      // 守るクリーチャーが倒れるのを、奪ったマスに寄って見せてから引く
      camera =
        conquestStage === "back"
          ? {
              ...mover.position,
              zoom: CAMERA_BASE_ZOOM,
              key: `conquest-back-${lastRevision}`,
              durationMs: cameraMs,
            }
          : {
              ...conquest,
              zoom: 1.6,
              key: `conquest-${lastRevision}`,
              durationMs: cameraMs,
            };
    } else if (depleting && next) {
      // 枯渇: 札を見せる間は枯渇した人のコマへ寄り、コマが拠点へ飛ぶ間はカメラも飛ぶのと同じ時間で拠点へ追う。当てた後は、
      // 寄って見せる出来事（CAMERA_CLOSE_UP_EVENTS）として拠点に寄ったまま、魔力が戻ってから引く（2026-11-29 オーナー）
      const from = frame.participants[depleting.participant]?.position;
      camera =
        depleting.phase === "depleted" && from
          ? {
              ...from,
              zoom: 1.6,
              key: `deplete-${next.revision}`,
              durationMs: cameraMs,
            }
          : {
              ...base,
              zoom: 1.6,
              key: `deplete-recall-${next.revision}`,
              durationMs: PIECE_RECALL_MS * factor,
            };
    } else if (
      last &&
      lastTarget &&
      CAMERA_CLOSE_UP_EVENTS.has(last.__typename) &&
      (stage === "hold" || !cameraReturnsAfter(last))
    ) {
      // 寄って見せている間。手放す・領地コマンドは当てる前から同じ key で寄っているので動かない
      camera = {
        ...lastTarget,
        zoom: 1.6,
        key: `close-${last.revision}`,
        durationMs: cameraMs,
      };
    } else if (
      stage === "ready" &&
      next &&
      (closesUpBefore(next) ||
        (next.__typename === "MatchCreaturePlacedEvent" && cardFlying) ||
        (next.__typename === "MatchTerritoryInvadedEvent" &&
          (cardFlying || cardPhase === "perch")))
    ) {
      // 配置・手札からの侵略は、選んだカードがマスへ飛ぶ間に寄る（当てた後も同じ key で寄ったまま。game#133・game#140）
      // 手放すときは、手放す領地に当てる前から寄る（当てた後はクリーチャーが消えているため。2026-11-20 オーナー）。
      // 領地コマンドも、変わるところを寄って見せるため当てる前から寄る。前に寄っていたら、引き終えてから寄る
      const target = closeUpPosition(next) ?? mover.position;
      camera = {
        ...target,
        zoom: 1.6,
        key: `close-${next.revision}`,
        durationMs: cameraMs,
      };
    } else if (
      last &&
      cameraReturnsAfter(last) &&
      !cameraStaysFor(last, next)
    ) {
      // 見せる間がたったら引く（続けて同じ所で起きる出来事の前は、寄ったまま。通行料の倍率 → 通行料 等）
      camera = {
        ...mover.position,
        zoom: CAMERA_BASE_ZOOM,
        key: `back-${last.revision}`,
        durationMs: cameraMs,
      };
    } else if (last?.__typename === "MatchTurnEndedEvent") {
      // 番が替わったら、次の人の駒へ移る（最初の 1 歩で急に飛ばないように）
      camera = {
        ...mover.position,
        zoom: CAMERA_BASE_ZOOM,
        key: `turn-${last.revision}`,
        durationMs: cameraMs,
      };
    } else if (last?.__typename === "MatchPieceMovedEvent") {
      camera = {
        ...mover.position,
        zoom: CAMERA_BASE_ZOOM,
        key: `follow-${last.revision}`,
        durationMs: Math.round(380 * factor),
      };
    } else if (last && cameraZoomed) {
      camera = {
        ...mover.position,
        zoom: CAMERA_BASE_ZOOM,
        key: `back-${last.revision}`,
        durationMs: cameraMs,
      };
    }
  }
  // 上の名札の欄（名札と、その下に重ねて出す吹き出し）の下端（画面の上からの px）。歩いている間の中央のサイコロをその下に置く
  // （画面の高さの割合で置くと、参加者が多く名札が 2 段に折り返したときや吹き出しが出ているときに名札と重なった。誰の番でも同じ。
  // 2026-11-25 オーナー。game#148）
  const screenRef = useRef<HTMLDivElement>(null);
  const topbarRef = useRef<HTMLElement>(null);
  const [topbarBottom, setTopbarBottom] = useState(0);
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const topbar = topbarRef.current;
    if (!screen || !topbar) return;
    let bottom = topbar.getBoundingClientRect().bottom;
    for (const bubble of topbar.querySelectorAll(
      '[data-testid="match-bubble"]',
    )) {
      bottom = Math.max(bottom, bubble.getBoundingClientRect().bottom);
    }
    const next = Math.round(bottom - screen.getBoundingClientRect().top);
    if (next !== topbarBottom) setTopbarBottom(next);
  });
  // 重ねた部品の分を除いた「見えている盤面」（上の名札・右の操作の欄・手前の手札とリンク）。狭い画面は操作の欄が下に出る
  const [wide, setWide] = useState(true);
  // 画面の高さ（中央の確認を出している間、対象のマスを確認の上に見せるのに使う。game#127）
  const [screenHeight, setScreenHeight] = useState(0);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 761px)");
    setWide(query.matches);
    setScreenHeight(window.innerHeight);
    const onChange = () => setWide(query.matches);
    const onResize = () => setScreenHeight(window.innerHeight);
    query.addEventListener("change", onChange);
    window.addEventListener("resize", onResize);
    return () => {
      query.removeEventListener("change", onChange);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  const cameraInset = wide
    ? { top: 124, right: 290, bottom: 200, left: 120 }
    : { top: 104, right: 0, bottom: 320, left: 0 };
  const zoomedNow = camera !== null && camera.zoom > 1;
  if (camera && zoomedNow !== cameraZoomed) {
    setCameraZoomed(zoomedNow);
  }
  // 誰かがカードを引いたら、引いたカードを 1 枚だけ大きく見せる（次の出来事か、見せ終えたら消す）。自分もほかの人（NPC を含む）も
  // 同じ導線で見せる（2026-11-22 オーナー。game#124）。カードは出来事が持つものを使う（手札の最後を見るより、何を引いたかが確か）
  const drawnBy =
    last?.__typename === "MatchCardDrawnEvent" ? last.participant : null;
  const drawnCard =
    motion !== "none" &&
    last?.__typename === "MatchCardDrawnEvent" &&
    drawnBy != null &&
    afterStage === "show"
      ? (last.card ?? undefined)
      : undefined;
  // 周回を終えたら、周回のボーナスの札を中央に出す（次の出来事か見せる間で消す。game#132）
  const lapShown =
    last !== null && afterStage === "show" ? lapBonusShown(last) : null;
  // チェックポイントを通ったら、中央に札を出す（次の出来事か見せる間で消す。game#142）
  // ボーナスの札の見出しは「周回ボーナス」「チェックポイントボーナス」だけにする（2026-11-23 オーナー。game#142）。誰が受け取ったかは
  // 名札の魔力の増減で見えるので、読み上げにだけ添える
  const receiverName = (participant: number) =>
    participant === myIndex
      ? "あなた"
      : (frame.participants[participant]?.avatar.name ?? "");
  const checkpointShown =
    last !== null && afterStage === "show"
      ? checkpointPassedShown(last, frame, board.tiles)
      : null;
  // 山札から飛んで、見せて、手札・名札へ入り終えるまで（再生が次の出来事を待つ間と同じ。game#133）
  const drawnTiming = {
    fromMs: DRAW_FROM_DECK_MS * cameraFactor,
    flipMs: DRAW_FLIP_MS * cameraFactor,
    shownMs: DRAW_SHOWN_MS * cameraFactor,
    toMs: DRAW_TO_HAND_MS * cameraFactor,
  };
  // 名札の魔力が動いたら、弾ませて増減の数を浮かせる（通行料・周回のボーナス など）。
  // 総魔力のうち魔力でない分（領地の値）も同時に動いたとき（配置・土地のレベル）は、先に魔力が減るのを見せ、少し後に
  // 総魔力が増えるのを見せる（減る → 増える。2026-11-20 オーナーのレビュー）
  // 通行料は、クリーチャーが受け取るのを見せてカメラが引き始めるまで、名札を払う前の値で出す（2026-11-20 オーナーのレビュー）
  const tollHeld =
    motion !== "none" &&
    last?.__typename === "MatchTollPaidEvent" &&
    stage === "hold" &&
    previous !== null;
  // 侵略で守るクリーチャーを倒したら、守った側の領地が消える・攻めた側が奪うことで動く総魔力を、戦闘の画面でなく盤面で
  // マスの色が変わる段（conquestStage の claim）に動かす。それまでは、守るクリーチャーを倒す直前の値で出す（戦闘の結果の札の間に
  // 名札の数が大きく動いて見えた。2026-11-26 オーナー。game#147）。間に起きる「破壊されたとき」の効果の魔力も、同じ段でまとめて動く
  const [conquestBase, setConquestBase] = useState<{
    revision: number;
    participants: MatchFrame["participants"];
  } | null>(null);
  // 倒した出来事を当てた最初の描画から控えの値で出す（控えを次の描画で使うと、当てた後の値で 1 回描いて増減の札が出た）
  // 控えは、守るクリーチャーを倒してから奪うまでの出来事（CONQUEST_HELD_EVENTS）の間だけ使い、ほかの出来事が来たら捨てる（前の
  // 戦闘の控えが残り、侵略に失敗した戦闘の「破壊されたとき」の効果の出来事で、古い値の名札に戻って -1000・+1000 と出た。
  // 2026-11-28 オーナー。game#152）
  const heldBase =
    last?.__typename === "MatchDefendingCreatureDestroyedEvent" &&
    previous !== null &&
    conquestBase?.revision !== last.revision
      ? { revision: last.revision, participants: previous.participants }
      : last !== null && CONQUEST_HELD_EVENTS.has(last.__typename)
        ? conquestBase
        : null;
  if (heldBase !== conquestBase) setConquestBase(heldBase);
  const conquestHeld =
    motion !== "none" &&
    heldBase !== null &&
    last !== null &&
    CONQUEST_HELD_EVENTS.has(last.__typename) &&
    conquestStage !== "claim" &&
    conquestStage !== "cheer" &&
    conquestStage !== "back";
  // 手放したら、光の粒が名札へ届くまで（afterStages の gain の終わりまで）、名札を手放す前の値で出す（game#140。2026-11-29 オーナー）
  const relinquishHeld =
    motion !== "none" &&
    last?.__typename === "MatchTerritoryRelinquishedEvent" &&
    (afterStage === "sink" ||
      afterStage === "unstack" ||
      afterStage === "drain" ||
      afterStage === "gain") &&
    previous !== null;
  // 手放して受け取った魔力: 光の粒がマスから持ち主の名札へ飛ぶ（スペルで魔力を得るのと同じ見せ方。2026-11-29 オーナー）
  const relinquishSpark =
    motion !== "none" &&
    last?.__typename === "MatchTerritoryRelinquishedEvent" &&
    afterStage === "gain" &&
    last.position
      ? {
          key: `relinquish-spark-${last.revision}`,
          from: last.position,
          to: last.participant ?? 0,
        }
      : null;
  const plates =
    (tollHeld || relinquishHeld) && previous
      ? previous.participants
      : conquestHeld && heldBase
        ? heldBase.participants
        : frame.participants;
  const [magicSeen, setMagicSeen] = useState(() => ({
    revision: frame.revision,
    values: frame.participants.map((participant) => ({
      magic: participant.magic,
      total: participant.totalMagic,
    })),
  }));
  const [magicDeltas, setMagicDeltas] = useState<{
    revision: number;
    deltas: number[];
    // 総魔力の増減のうち、魔力の増減でない分（領地の値）
    assets: number[];
  } | null>(null);
  const magicNow = plates.map((participant) => ({
    magic: participant.magic,
    total: participant.totalMagic,
  }));
  const seen = magicSeen.values;
  if (
    magicNow.some(
      (value, index) =>
        value.magic !== seen[index]?.magic ||
        value.total !== seen[index]?.total,
    )
  ) {
    // 出来事を 1 つずつ当てて進んだときだけ増減を出す。デバッグで別の版へ飛んだ・開いた時点の状態にそろえ直したときのように、
    // フレームが入れ替わったときの差は増減ではないので出さない（控えを残したまま入れ替わると、大きな増減が出た。game#152）
    const stepped =
      frame.revision === magicSeen.revision ||
      frame.revision === magicSeen.revision + 1;
    if (stepped) {
      const deltas = magicNow.map(
        (value, index) => value.magic - (seen[index]?.magic ?? value.magic),
      );
      setMagicDeltas({
        revision: frame.revision,
        deltas,
        assets: magicNow.map(
          (value, index) =>
            value.total -
            (seen[index]?.total ?? value.total) -
            (deltas[index] ?? 0),
        ),
      });
    }
    setMagicSeen({ revision: frame.revision, values: magicNow });
  } else if (magicSeen.revision !== frame.revision) {
    setMagicSeen({ revision: frame.revision, values: magicSeen.values });
  }
  // 領地の値の増減を見せ始めた版（それまでは総魔力も魔力の増減の分だけ動かす）
  const [assetsShownAt, setAssetsShownAt] = useState(0);
  const assetsPending =
    magicDeltas !== null &&
    assetsShownAt !== magicDeltas.revision &&
    magicDeltas.assets.some((value) => value !== 0);
  useEffect(() => {
    if (!assetsPending || !magicDeltas) return;
    const revision = magicDeltas.revision;
    // 魔力の増減が無ければすぐ、あれば数え終えて少し見せてから
    const waitMs = magicDeltas.deltas.some((value) => value !== 0)
      ? ASSETS_AFTER_MAGIC_MS * holdFactor(motion)
      : 0;
    const timer = setTimeout(() => setAssetsShownAt(revision), waitMs);
    return () => clearTimeout(timer);
  }, [assetsPending, magicDeltas, motion]);
  // 勝ち負けの発表の紙吹雪は、次の操作をするまで降らせ続ける
  const [outcomeAt] = useState(() => (frame.outcome ? latest.revision : null));
  const confettiOn =
    frame.outcome !== null &&
    (outcomeAt === null || latest.revision === outcomeAt) &&
    motion !== "none";
  // 選んでいる途中のことは、対戦が進んだら捨てる（前の版の選択肢で送らないため）
  // 参加者ごとの進んできた向き（当てたイベントの並びから出す。開く前の歩みも入るので、読み直しても自分の番の前からわかる）
  const headings = headingsFromEvents(shown, base);
  // 盤面のマス・手札を押して選んでいる途中のこと（game#127）。targetingDismissedAt は、選ばずに確認から始めた（手放す領地が
  // 1 つ）のを「やめる」で閉じた版（同じ版のうちは出し直さない）
  const [targeting, setTargeting] = useState<Targeting | null>(null);
  // 分かれ道で、止まるマスと押したマスから core が狭めたコース。組ごとに覚え、押しそうな組を先に読んでおく（core#204）
  const [pathCourses, setPathCourses] = useState<Record<string, CachedCourse>>(
    {},
  );
  // 読んでいる途中の組（同じ組を重ねて読まないため。描画には使わない）
  const loadingCourses = useRef(new Set<string>());
  // カーソルを合わせているメニューカード。選ぶ前の予告（対象を光らせるだけ）に使う（2026-11-23 オーナー。game#145）
  const [previewKind, setPreviewKind] = useState<ActionCardKind | null>(null);
  // 確認を挟まずにすぐ送る操作（行動カードの「サイコロを振る」と、中央の「カードを引く」）
  const [rollState, rollAction] = useMatchAction(rollMatchDice, accepted);
  const [drawState, drawAction, drawing] = useMatchAction(
    drawMatchCard,
    accepted,
  );
  // 振る・引くの誤り（ほかで進んで読み直した等）は、手札の上に残ると盤面と手札を隠すので、小さく出して少しで消す
  // （2026-11-23 オーナー。game#145）。同じ文言の誤りが続いても出し直すよう、結果の値が変わるたびに出す
  const actionError = rollState.error ?? drawState.error;
  const [actionErrorShown, setActionErrorShown] = useState(false);
  useEffect(() => {
    if (!(rollState.error ?? drawState.error)) {
      setActionErrorShown(false);
      return;
    }
    setActionErrorShown(true);
    const timer = setTimeout(() => setActionErrorShown(false), ACTION_ERROR_MS);
    return () => clearTimeout(timer);
  }, [rollState, drawState]);
  const sendNow = (dispatch: (form: FormData) => void) => {
    const form = new FormData();
    form.set("id", id);
    form.set("revision", String(latest.revision));
    startTransition(() => dispatch(form));
  };
  const [targetingDismissedAt, setTargetingDismissedAt] = useState<
    number | null
  >(null);
  // キーボードでフォーカスを移した押せるマス（カメラをそこへ寄せる）と、カーソルを合わせた・フォーカスを当てた押せるマス
  // （選ぶとどうなるかを予告する）。game#127
  const [focusedTile, setFocusedTile] = useState<Position | null>(null);
  const [preview, setPreview] = useState<Position[] | null>(null);
  // 詳しく見る手札（右の欄に裏を出す）。見るだけの選択で、送る操作はボタンで選ぶ
  const [chosenCard, setChosenCard] = useState<number | null>(null);
  // 手札を選ぶ場面でないときに、「手札 N 枚」のボタンで広げて見る
  const [handOpen, setHandOpen] = useState(false);
  // カーソルを合わせた（フォーカスを当てた）手札・領地。少し待ってから右の欄にカードの裏を出し、外したらすぐ戻す（game#129）
  const [inspecting, setInspecting] = useState<InspectTarget | null>(null);
  const [inspected, setInspected] = useState<InspectTarget | null>(null);
  useEffect(() => {
    if (!inspecting) {
      setInspected(null);
      return;
    }
    const timer = setTimeout(() => setInspected(inspecting), INSPECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [inspecting]);
  const scene = battleScene(frame);
  // 戦闘の画面は、結果の札を見せている間（次の出来事を待たせている間）だけ結果を出し、次の出来事を当てたら閉じる（その後の
  // コマの動きを隠さないため。戦闘の値は次の侵略まで残るが、対戦の画面では出し続けない。2026-11-20 オーナー）
  // 結果の後に次の出来事がすぐ来ないとき（自分の操作を待つ等）も、結果を見せる間がたったら閉じる
  // 守るクリーチャーを倒したときは、盤面で倒れるのを見せる段に入ったら閉じる（game#133）
  const showingResult = showsBattleResult(frame) && afterStage === "result";
  const inBattle = scene !== null && (scene !== "result" || showingResult);
  const [selectedAt, setSelectedAt] = useState(latest.revision);
  if (selectedAt !== latest.revision) {
    setSelectedAt(latest.revision);
    setTargeting(null);
    setPreviewKind(null);
    setFocusedTile(null);
    setPreview(null);
    setChosenCard(null);
  }
  // 戦う 2 枚のカードと持ち主。侵略の間だけフレームにあるので、結果を見せる間も描けるよう控えておく（鍵は battleKey）
  const [battleCards, setBattleCards] = useState<
    (BattleCards & { key: string }) | null
  >(null);
  const key = battleKey(frame);
  if (frame.invasion && key !== null) {
    const { invasion } = frame;
    if (battleCards?.key !== key) {
      const defending = frame.territories.find(
        (territory) =>
          territory.position.x === invasion.position.x &&
          territory.position.y === invasion.position.y,
      );
      const attackerSeat = frame.currentParticipant ?? 0;
      const defenderSeat = defending?.owner ?? 0;
      setBattleCards({
        key,
        attacker: invasion.card,
        defender: defending?.creature.card ?? null,
        attackerSeat,
        defenderSeat,
        attackerOwner: frame.participants[attackerSeat]?.avatar.name ?? "",
        defenderOwner: frame.participants[defenderSeat]?.avatar.name ?? "",
      });
    }
  }

  // 使ったアイテムのカード（戦闘ごと）。戦闘のフレームは名前しか持たないので、戦闘が始まった出来事のカードを控える
  const [itemCards, setItemCards] = useState<{
    key: string;
    attackerItem: FrameCard | null;
    defenderItem: FrameCard | null;
  } | null>(null);
  if (battleCards && itemCards?.key !== battleCards.key) {
    // 戦闘の途中から描き始めたときは、戦闘が始まったイベントを履歴から取る（battleStartedIn）
    const started = battleStartedIn(shown, frame.revision);
    setItemCards({
      key: battleCards.key,
      attackerItem: started?.attackerItem ?? null,
      defenderItem: started?.defenderItem ?? null,
    });
  } else if (
    battleCards &&
    itemCards &&
    last?.__typename === "MatchBattleStartedEvent" &&
    (itemCards.attackerItem?.id !== last.attackerItem?.id ||
      itemCards.defenderItem?.id !== last.defenderItem?.id)
  ) {
    // 伏せていた選びは、戦闘が始まった出来事で両方分かる（core#185）
    setItemCards({
      ...itemCards,
      attackerItem: last.attackerItem ?? null,
      defenderItem: last.defenderItem ?? null,
    });
  }

  const stopped = latest.participants[operations.awaitingParticipant ?? 0]
    ?.position ?? { x: 0, y: 0 };
  const previewed = caughtUp ? (preview ?? []) : [];

  const me = myIndex >= 0 ? frame.participants[myIndex] : undefined;
  // 引いたカードは、山札から飛んで表に返り、手札へ入り終えるまで（当てた後の段 show）手札の並びに出さない（フレームは引いた
  // 出来事を当てた時点で手札に入れるので、表を見せる前に手札に入って見えた。2026-11-27 オーナー。game#152）
  const withoutDrawing = <T,>(participant: number, cards: T[]): T[] =>
    drawnCard && drawnBy === participant ? cards.slice(0, -1) : cards;
  const hand = withoutDrawing(myIndex, me?.hand ?? []);
  // 戦闘の間は、アイテムを選ぶ人の画面で選ぶ間だけ手札を出す（選ぶ前と選び終えた後はしまう。2026-11-20 オーナー）
  const current =
    frame.currentParticipant === null
      ? null
      : {
          index: frame.currentParticipant,
          name: frame.participants[frame.currentParticipant]?.avatar.name ?? "",
        };
  const actions = operations.actionChoices;
  // 戦闘のアイテム選び（選ぶ人の画面だけ）。番号で選び、手札も欄も光らせない
  const attacking =
    actions.includes("ATTACK_WITH_ITEM") ||
    actions.includes("ATTACK_WITHOUT_ITEM");
  const defending =
    actions.includes("DEFEND_WITH_ITEM") ||
    actions.includes("DEFEND_WITHOUT_ITEM");
  const picking = caughtUp && operations.mine && (attacking || defending);
  // 盤面のマス・手札を押して対象を選び、中央の確認で決める（戦闘のアイテム選びは番号で選ぶまま。game#127）
  // 終わった後は外す。core は終わった後も最後の番の人を操作を待っている人として返すので、勝った人の画面で右下の操作の欄（戦利品の
  // パック）が隠れ、受け取れなかった（2026-11-22 オーナー）
  // サイコロの段（game#149）。押してから振った出来事を当てるまでは回し、当てたら回す・止まる・出目を見せる段（diceRollStages）を
  // 進め、最初の 1 歩の前にまとめる・寄せる段（cardMotionPhases）を進めてから歩く形にする。どの段も飛ばさない
  const rollPending =
    motion !== "none" &&
    rollPressed !== null &&
    rollPressed.revision === frame.revision &&
    !justRolled(frame);
  // 押してから目が届くまでに回すサイコロの数（複数振るスペルが効いていればその数）
  const lastingDice = frame.participants[myIndex]?.lastingSpellEffect?.effect;
  const pendingDiceCount =
    lastingDice?.__typename === "MultipleDiceSpellEffect"
      ? (lastingDice.count ?? 1)
      : 1;
  const rolledRevision =
    last?.__typename === "MatchDiceRolledEvent" && justRolled(frame)
      ? last.revision
      : null;
  // 押してから当てるまでに回した分は、当てた時点の値を読む（後で変わっても数え直さない）
  const measurePreSpun = useEffectEvent((revision: number) => {
    setRollSpin({
      revision,
      preSpun:
        rollPressed !== null && rollPressed.revision < revision
          ? (performance.now() - rollPressed.at) / Math.max(cameraFactor, 0.01)
          : 0,
    });
  });
  useEffect(() => {
    if (rolledRevision !== null) measurePreSpun(rolledRevision);
  }, [rolledRevision]);
  useEffect(() => {
    if (rollState.error) setRollPressed(null);
  }, [rollState]);
  // 振った後の最初の 1 歩の前の段（まとめる・寄せる）。段を終えてから当てるまでは寄せた形のまま
  const walkStage: DiceWalkStage | null =
    next?.__typename === "MatchPieceMovedEvent" &&
    justRolled(frame) &&
    beforeList.length > 0 &&
    leadStarted
      ? beforeStage !== null && isDiceWalkStage(beforeStage)
        ? beforeStage
        : "risen"
      : null;
  // 振った出来事を当てた後の段（回す・止まる・出目を見せる）
  const rollStage: DiceRollStage | null =
    rolledRevision !== null &&
    (afterStage === "spin" || afterStage === "land" || afterStage === "result")
      ? afterStage
      : null;
  const rollShowing = rollPending || rollStage !== null;
  const diceStage: DiceRollStage | DiceWalkStage | "walking" = rollPending
    ? "spin"
    : !justRolled(frame)
      ? "walking"
      : (walkStage ?? rollStage ?? "result");
  const diceRisen =
    diceStage === "rise" || diceStage === "risen" || diceStage === "walking";
  // 振った直後に分かれ道に着いたとき（振ったのが最後の出来事で、再生がすぐ追いつく）も、出目を見せ終えるまでは中央でサイコロを
  // 見せ、その後で吹き出しへ移す（すぐ移すと、回るところが飛ばされた。2026-11-25 オーナー。core#204）。止まれるマスと案内も、
  // 出目を見せ終えるまで出さない（目が止まる前に移動範囲が光っていた。2026-11-25 オーナー）
  // サイコロを吹き出しに置くかは、再生している画面の段階で決める（選べる操作で決めると、ルートを送った瞬間に中央へ戻り、まだ歩き
  // 始めていない画面で出し直したサイコロがもう一度振る動きをしていた。2026-11-25 オーナー）
  const pathPending =
    frame.phase === "CHOOSING_PATH" &&
    frame.currentParticipant === myIndex &&
    frame.dice !== null;
  // 目を見せ終えて、ルートを選んでいる（か、選んで送り、まだ歩き始めていない）間
  const diceSeen = pathPending && !rollShowing;
  const targetable =
    caughtUp &&
    operations.mine &&
    !picking &&
    !inBattle &&
    !latest.outcome &&
    !(pathPending && rollShowing);
  const tiles = tilesWithLands(board.tiles, frame.lands);
  const labelOf = (position: Position) => {
    const tile = tiles.find(
      (candidate) => candidate.x === position.x && candidate.y === position.y,
    );
    return tile ? tileLabel(tile) : "";
  };
  const activeTargeting = !targetable
    ? null
    : (targeting ??
      (targetingDismissedAt === latest.revision
        ? null
        : initialTargeting(operations)));
  // コースを選ぶ段では、止まるマスと押したマスの組のコースを core から読む（覚えていればそれを使う）。読み終えるまでは、1 つ前の組の
  // コースを見るだけの印で残す。今の組を読んだら、光っているマスを押した後の組を、止まるマスを選ぶ段では止まるマスごとの最初の組を
  // 先に読んでおく（押すたびに往復を待つと、もたついたため。2026-11-24 オーナー）。読んだ版が今の版と違えば使わない
  const courseRequest =
    activeTargeting?.step === "course" && actions.includes("CHOOSE_PATH")
      ? { stop: activeTargeting.stop, through: activeTargeting.through }
      : null;
  const currentCourse = courseRequest
    ? cachedCourse(pathCourses, latest.revision, courseRequest)
    : null;
  const waitingCourse =
    courseRequest && !currentCourse && courseRequest.through.length > 0
      ? cachedCourse(pathCourses, latest.revision, {
          stop: courseRequest.stop,
          through: courseRequest.through.slice(0, -1),
        })
      : null;
  const wantedCourses = [
    ...(courseRequest ? [courseRequest] : []),
    ...(targetable && actions.includes("CHOOSE_PATH")
      ? prefetchRequests(courseRequest, currentCourse, operations.pathStops)
      : []),
  ].filter(
    (request) =>
      !(
        courseKey(latest.revision, request.stop, request.through) in pathCourses
      ),
  );
  const wantedKey = JSON.stringify([latest.revision, wantedCourses]);
  useEffect(() => {
    const [revision, requests] = JSON.parse(wantedKey) as [
      number,
      { stop: Position; through: Position[] }[],
    ];
    const loading = loadingCourses.current;
    const queue = requests.filter(
      (request) =>
        !loading.has(courseKey(revision, request.stop, request.through)),
    );
    // 選び方・版が変わったら、残りは読まない（取り消さないと、進んだ後も前の版の組を読み続けて、駒の移動を描くための
    // イベントの読み込みが待たされた。2026-11-24 オーナー「コマの移動とかも全体的にもっさり」）。開発のサーバーを
    // ふさがないよう、並べて読むのは 2 つまで（最初が今の組）
    let cancelled = false;
    const next = async () => {
      const request = cancelled ? undefined : queue.shift();
      if (!request) return;
      const key = courseKey(revision, request.stop, request.through);
      loading.add(key);
      const query = new URLSearchParams([
        ["stop", `${request.stop.x},${request.stop.y}`],
        ...request.through.map((point) => ["through", `${point.x},${point.y}`]),
      ]);
      const course = await readRoute<Omit<CachedCourse, "stop" | "through">>(
        `/matches/${id}/path-course?${query}`,
      );
      loading.delete(key);
      if (course && course.revision === revision) {
        setPathCourses((cache) =>
          withCourse(cache, key, { ...course, ...request }),
        );
      }
      await next();
    };
    for (let i = 0; i < 2; i++) void next();
    return () => {
      cancelled = true;
    };
  }, [wantedKey, id]);
  // 盤面のマスに渡す関数は、描くたびに作り直さず同じものを渡す（作り直すと、駒が 1 歩進むたびに盤面の全部のマスを描き直し、大きい
  // 盤面でかくついた。2026-11-24 オーナー）
  const inspectTerritory = useCallback(
    (position: Position | null) =>
      setInspecting(
        position && { kind: "territory", x: position.x, y: position.y },
      ),
    [],
  );
  // 吹き出しに置くのは選んでいる間だけ。「進む」を押したら、core の応答も歩き始めるのも待たずに中央へ戻す（1 歩目を当てるまで
  // 待つと、駒が跳び始めてからサイコロが出て、間に合っていないように見えた。2026-11-25 オーナー）
  const [sentAt, setSentAt] = useState<number | null>(null);
  const diceInBubble = diceSeen && targetable && sentAt !== latest.revision;
  const choices = {
    ...operations,
    pathCourse: currentCourse,
    pathCourseWaiting: waitingCourse,
  };
  // メニューカードに合わせている間は、選んだときと同じ対象を光らせるだけにする（確認・案内・カメラは出さず、束ねもしない）。
  // 振る・払う・何もしないは光らせる対象が無いので予告しない
  const previewTargeting =
    activeTargeting === null &&
    previewKind !== null &&
    PREVIEW_ACTIONS.includes(previewKind)
      ? (() => {
          const pressed = pressAction(previewKind, operations);
          return "targeting" in pressed ? pressed.targeting : null;
        })()
      : null;
  // 候補・予告・選んだもの・確認は targeting.ts が段ごとに決め、ここはそれを盤面と手札に渡すだけにする
  const targetShown = targetable
    ? targetingView(
        activeTargeting ?? previewTargeting,
        choices,
        hand,
        stopped,
        labelOf,
      )
    : null;
  const target =
    targetShown && previewTargeting
      ? {
          ...targetShown,
          selectedAction: null,
          prompt: null,
          confirm: null,
          focus: null,
        }
      : targetShown;
  // 押して選んだメニュー。ほかのメニューをその裏に束ね、隣に「やめる」を置く（2026-11-23 オーナー。game#145）
  const collapsedTo =
    activeTargeting !== null
      ? (target?.selectedAction ?? undefined)
      : undefined;
  const cancelTargeting = () => {
    setTargeting(null);
    setTargetingDismissedAt(latest.revision);
  };
  const targetHand = new Set(target?.hand ?? []);
  const targetCard = target?.selectedHand ?? null;
  // 手札を広げるのは、押せる手札があるか、手札のカードを選んでいるとき
  const choosing =
    target !== null && (targetHand.size > 0 || targetCard !== null);
  // 何か選んでいる間（手札を選ぶ段は案内を出さないので、案内・確認の有無ではなく選んでいるかで決める。game#145）
  const selecting = target !== null && activeTargeting !== null;
  // Esc で、選びかけをやめる（確認の「やめる」と同じ）
  useEffect(() => {
    if (!selecting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTargeting(null);
        setTargetingDismissedAt(latest.revision);
      }
      // 左右の矢印キーで、止まるマスに止まるコースを切り替える（core#204）
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        setTargeting((current) =>
          switchCourse(current, event.key === "ArrowLeft" ? -1 : 1, {
            ...operations,
            pathCourse: currentCourse,
          }),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, latest.revision, operations, currentCourse]);
  // 選んだ対象（確認を出す前）と、キーボードでフォーカスを移した押せるマスへ、カメラを寄せる（案 B。2026-11-22 オーナー）
  const cameraTarget = target
    ? (target.focus ?? (selecting ? null : focusedTile))
    : null;
  if (cameraTarget) {
    camera = {
      ...cameraTarget,
      zoom: CAMERA_BASE_ZOOM,
      // 確認が出たら寄せ直す（分かれ道は、コースが決まって確認が出たときに、窓の上へ道を見せるため。core#204）
      key: `target-${cameraTarget.x}-${cameraTarget.y}-${latest.revision}-${target?.confirm ? "confirm" : "choose"}`,
      durationMs: cameraMs,
    };
  }
  // 中央の確認を出している間は、確認の窓の下半分を「見えない盤面」に数え、対象のマスを窓の上に見せる
  const boardInset =
    target?.confirm && screenHeight > 0
      ? { ...cameraInset, bottom: Math.round(screenHeight * 0.55) }
      : cameraInset;
  // アイテムを選ぶ間は、使えるカードが無くても手札を全部出す（使えないカードは「使えない」の札。2026-11-20 オーナー）
  // 自分の番で行動カードを並べている間は、手札も同じ並びに出す（選べないカードも見えるように）
  const actionRow = target !== null && target.actions.length > 0;
  // 振る段階で手札を並べているときは、押せないカードにいつも「選べない」を付ける（押せる手札が 1 枚も無いとき（スペルを使った後の
  // 振る段階等）に印の無いふつうの見た目になり、選べるように見えていたため。2026-11-22 オーナー）。止まった後は、メニューカードを
  // 選ぶまで手札は何にも使っていないので付けない（game#145）
  const markUnselectable =
    choosing || (actionRow && target?.actions.includes("roll") === true);
  // 選べない手札の理由を引く場面（戦闘のアイテム・振る前のスペル・配置と侵略のメニュー・交換の領地）。core が場面ごとに返す理由を
  // 札にする（「選べない」だけでは、選べるはずのカードが選べないように見えた。2026-11-22 オーナー。core#213・game#152）
  const handScene: HandScene | null = picking
    ? { kind: "item" }
    : target?.actions.includes("roll")
      ? { kind: "spell" }
      : activeTargeting?.step === "menu"
        ? { kind: activeTargeting.menu }
        : activeTargeting?.step === "territory" &&
            activeTargeting.command === "exchange"
          ? { kind: "exchange", ...activeTargeting.position }
          : null;
  const reasonOf = (index: number, fallback: string) =>
    (handScene && unselectableReason(operations, handScene, index)) ?? fallback;
  // 止まった後、メニューカードを押すまでは手札を薄くして押せなくする（手札をうっかり押してしまい、目線もメニューへ行かなかった
  // ため。2026-11-23 オーナー。game#145）。メニューに合わせただけでは光らせず、押してから使える手札を光らせる。振る段階は今までどおり。
  // 手札を捨てる段階のように、メニューを通らずに手札を選ぶ段階（合わせていないのに光る手札がある）は薄くしない
  const handWaitsMenu =
    actionRow &&
    target.actions.includes("roll") === false &&
    activeTargeting === null &&
    (previewTargeting !== null || targetHand.size === 0);
  // 番の人の手札は、番の間ずっと全員の画面に出す（手札を見られるようにするため。2026-11-23 オーナー。game#145）。戦闘の間は
  // アイテムを選ぶ人の画面で選ぶ間だけ（2026-11-20 オーナー）
  const turnShown =
    !inBattle && frame.phase !== "ENDED" && frame.currentParticipant !== null;
  const myTurn = turnShown && frame.currentParticipant === myIndex;
  const showsHand =
    me !== undefined &&
    (choosing || picking || actionRow || (!inBattle && (handOpen || myTurn)));
  // ターンの最初に引くのは、その場面でやることが 1 つしか無いので、並びに置かず中央に出す（2026-11-22 オーナー。game#127）
  const drawCall = targetable && actions.includes("DRAW_CARD");
  const withItem =
    actions.includes("ATTACK_WITH_ITEM") ||
    actions.includes("DEFEND_WITH_ITEM");
  const creatureAsItem = actions.includes("USE_CREATURE_AS_ITEM")
    ? operations.creatureAsItemChoices
    : [];
  const pickNumbers = new Map(
    itemPickNumbers(withItem ? operations.itemChoices : [], creatureAsItem).map(
      (choice) => [choice.handIndex, choice.number],
    ),
  );
  const turn = turnBubble(frame.phase, current, myIndex);
  // ほかの人の画面には、アイテムを選んでいることだけを出す（どれを選ぶかは見せない）
  const bubble =
    turn &&
    !operations.mine &&
    (frame.phase === "ATTACKING" || frame.phase === "DEFENDING")
      ? {
          ...turn,
          what:
            frame.phase === "ATTACKING"
              ? "攻める側がアイテムを選んでいます"
              : "守る側がアイテムを選んでいます",
        }
      : turn;
  const battle = battleOnView(frame);
  const chosen = chosenCard === null ? undefined : hand[chosenCard];
  const inspectedCard = inspectedPanel(inspected, frame, hand);
  // ほかの人（NPC を含む）が手札から選ぶ出来事を当てる前は、自分の番と同じく、その人の手札を同じ印で広げ、選んだカードを光らせる
  // （game#124）。自分の手札を出している間は出さない。始まりからの再生の間も、配った出来事で手札の中身が入るので出す（game#134）
  const othersPick = showsHand ? null : othersHandPick(next, frame, myIndex);
  // ほかの人（NPC を含む）が戦闘のアイテムを選んでいる間は、選ぶ人の手札を、自分が選ぶときと同じ下の中央に並べる。どれを
  // 選べたか・何を選んだかは伏せて届くので、印は付けない（2026-11-29 オーナー。game#152）
  const battleChooser =
    inBattle &&
    !picking &&
    frame.invasion &&
    (frame.phase === "ATTACKING" || frame.phase === "DEFENDING")
      ? frame.phase === "ATTACKING"
        ? frame.currentParticipant
        : (frame.territories.find(
            (territory) =>
              territory.position.x === frame.invasion?.position.x &&
              territory.position.y === frame.invasion?.position.y,
          )?.owner ?? null)
      : null;
  const othersBattle =
    othersPick === null && battleChooser !== myIndex ? battleChooser : null;
  // 選ぶ出来事の前でなくても、ほかの人の番の間はその人の手札を印なしで出す（game#145）
  const othersTurn =
    othersPick === null &&
    othersBattle === null &&
    !showsHand &&
    turnShown &&
    frame.currentParticipant !== myIndex
      ? frame.currentParticipant
      : null;
  const othersParticipant =
    othersPick?.participant ?? othersBattle ?? othersTurn;
  const othersHand =
    othersParticipant === null
      ? []
      : withoutDrawing(
          othersParticipant,
          frame.participants[othersParticipant]?.hand ?? [],
        );

  // 配置・交換で飛ぶカード（game#133）。手札の位置は、ほかの人は広げた手札、自分は出している手札か「手札 N 枚」のボタン。
  // どちらも無ければ画面の下の中央
  const handAnchorOf = (participant: number): CardAnchor => {
    const element =
      participant === myIndex
        ? document.querySelector("[data-hand-anchor]")
        : document.querySelector('[data-testid="others-hand"]');
    const at = anchorOf(element);
    // 手札のカードの幅（トークンの --card-width。値を写さずに読む）
    const width =
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--card-width",
        ),
      ) ||
      (at?.width ?? 0);
    return at
      ? { ...at, width }
      : { cx: window.innerWidth / 2, cy: window.innerHeight - 60, width };
  };
  const placing =
    next?.__typename === "MatchCreaturePlacedEvent" ||
    next?.__typename === "MatchCreatureExchangedEvent" ||
    next?.__typename === "MatchTerritoryInvadedEvent"
      ? next
      : null;
  const placingAt =
    placing?.__typename === "MatchCreatureExchangedEvent"
      ? placing.position
      : mover?.position;
  const flight =
    placing && placingAt && placing.card && cardFlying
      ? {
          key: `fly-${placing.revision}`,
          face: cardFace(frameCardInput(placing.card)),
          from: () =>
            placing.participant === myIndex
              ? handAnchorOf(myIndex)
              : anchorOf(
                  document.querySelector(
                    '[data-testid="others-hand"] [data-state="selected"]',
                  ),
                ),
          to: () => spotAnchor(placingAt, "creature", 0.45),
          durationMs:
            (placing.__typename === "MatchCreatureExchangedEvent"
              ? CARD_FLIGHT_MS
              : CAMERA_MOVE_MS) * factor,
          burstMs: CARD_BURST_MS * factor,
        }
      : null;
  const returning =
    placing?.__typename === "MatchCreatureExchangedEvent" &&
    placingAt &&
    placing.returnedCard &&
    cardPhase === "return"
      ? {
          key: `return-${placing.revision}`,
          face: cardFace(frameCardInput(placing.returnedCard)),
          from: () => anchorOf(spotElement(placingAt, "creature")),
          to: () => handAnchorOf(placing.participant ?? 0),
          durationMs: CARD_RETURN_MS * factor,
        }
      : null;
  // 侵略に失敗して手札に戻る: 守る立ち絵の横に立った立ち絵がカードになって手札へ飛ぶ（game#140）
  const repelReturning =
    repel?.ending === "return" &&
    repelStage === "return" &&
    last?.__typename === "MatchInvasionFailedEvent" &&
    last.card
      ? {
          key: `repel-return-${last.revision}`,
          face: cardFace(frameCardInput(last.card)),
          from: () => anchorOf(spotElement(repel.position, "approach")),
          to: () => handAnchorOf(last.participant ?? 0),
          durationMs: CARD_RETURN_MS * cameraFactor,
        }
      : null;
  // スペル（game#131）: 使ったカードは、当てるまで手札にあるのでフレームから引く
  const casting = next?.__typename === "MatchSpellUsedEvent" ? next : null;
  const castCard =
    casting && casting.participant != null
      ? frame.participants[casting.participant]?.hand[casting.handIndex ?? -1]
      : undefined;
  const castCenter = (): CardAnchor => ({
    cx: window.innerWidth / 2,
    cy: window.innerHeight * 0.46,
    // 中央に大きく見せるカードの幅（トークンの --card-detail-width。値を写さずに読む）
    width:
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--card-detail-width",
        ),
      ) || 0,
  });
  const castFlight =
    casting && castCard && cardPhase === "fly"
      ? {
          key: `cast-${casting.revision}`,
          face: cardFace(frameCardInput(castCard)),
          from: () =>
            casting.participant === myIndex
              ? handAnchorOf(myIndex)
              : anchorOf(
                  document.querySelector(
                    '[data-testid="others-hand"] [data-state="selected"]',
                  ),
                ),
          to: castCenter,
          durationMs: SPELL_FLIGHT_MS * factor,
        }
      : null;
  const castShown =
    casting && castCard && (cardPhase === "show" || cardPhase === "burst")
      ? {
          key: `cast-shown-${casting.revision}`,
          card: castCard,
          label:
            casting.participant === myIndex
              ? `スペル「${castCard.name}」を使った`
              : `${frame.participants[casting.participant ?? 0]?.avatar.name ?? ""}がスペル「${castCard.name}」を使った`,
          effect: spellEffectLabel(castCard.effect ?? null),
          burst: cardPhase === "burst",
        }
      : null;
  // 光の粒: 魔力を得る・サイコロのスペルは中央から対象の名札へ。ダメージは、使った人の駒から対象のマスへ、カメラが寄るのと
  // 同時に飛ぶ（中央からでは誰が撃ったかわからず、寄ってから飛ばすと使った人の駒が画面の外に出る。2026-11-22 オーナー）
  const sparkTarget:
    | { tagOf: number }
    | { tile: Position; caster: number | undefined }
    | null =
    cardPhase !== "spark" || !next
      ? null
      : next.__typename === "MatchMagicGainedEvent"
        ? { tagOf: next.participant ?? 0 }
        : next.__typename === "MatchSpellEffectStartedEvent"
          ? { tagOf: next.target ?? 0 }
          : next.__typename === "MatchSpellCreatureDamagedEvent" &&
              next.position
            ? {
                tile: next.position,
                caster: next.participant ?? undefined,
              }
            : null;
  const spark =
    next && sparkTarget
      ? {
          key: `spark-${next.revision}`,
          from: () =>
            ("tile" in sparkTarget && sparkTarget.caster !== undefined
              ? anchorOf(pieceElement(sparkTarget.caster))
              : null) ?? castCenter(),
          to: () =>
            "tile" in sparkTarget
              ? spotAnchor(sparkTarget.tile, "creature", 1)
              : anchorOf(
                  document.querySelector(
                    `[data-tag-of="${sparkTarget.tagOf}"]`,
                  ),
                ),
          durationMs:
            ("tile" in sparkTarget ? DAMAGE_SPARK_MS : SPARK_MS) * factor,
          bolt: "tile" in sparkTarget,
        }
      : null;
  // 交換で戻るクリーチャーは、カードになって飛び立ってから当てるまで、マスの立ち絵を隠す
  const lifted =
    placing?.__typename === "MatchCreatureExchangedEvent" &&
    placingAt &&
    (cardPhase === "return" || cardFlying)
      ? { ...placingAt, kind: "lift" as const, key: `lift-${placing.revision}` }
      : null;
  // 移動で侵略したクリーチャー（元の領地の持ち主の色）を、攻める領地の守る立ち絵の横に描く。跳ぶ間・戦闘の間・戻る間
  const creatureColorAt = (position: Position) => {
    const owner = frame.territories.find(
      (territory) =>
        territory.position.x === position.x &&
        territory.position.y === position.y,
    )?.owner;
    return owner === undefined ? undefined : participantColor(owner);
  };
  // 攻めたクリーチャーの色（移動で侵略したなら元の領地の持ち主、手札から侵略したなら侵略した人）
  const invaderColor = (from: Position | undefined, participant: number) =>
    (from && creatureColorAt(from)) ?? participantColor(participant);
  const invading =
    next?.__typename === "MatchTerritoryInvadedEvent" ? next : null;
  const approached =
    leaping && next && leaping.phase !== "zoom"
      ? {
          ...leaping.position,
          kind: "approach" as const,
          stage:
            leaping.phase === "leap" ? ("leap" as const) : ("perch" as const),
          from: leaping.from,
          key: `approach-${next.revision}`,
          color: creatureColorAt(leaping.from),
          leapMs: CREATURE_LEAP_MS * factor,
        }
      : invading && cardPhase === "perch" && mover
        ? {
            // 手札から侵略する: カードが光になった後、立ち絵が守る立ち絵の横に降り立つ（game#140）
            ...mover.position,
            kind: "approach" as const,
            stage: "land" as const,
            key: `approach-${invading.revision}`,
            color: participantColor(invading.participant ?? 0),
          }
        : motion !== "none" && frame.invasion && !conquest
          ? {
              // 戦闘の間も、攻めた立ち絵は守る立ち絵の横に立つ（元の領地の立ち絵は隠す）
              ...frame.invasion.position,
              kind: "approach" as const,
              stage: "perch" as const,
              from: frame.invasion.from,
              key: `approach-${frame.invasion.position.x}-${frame.invasion.position.y}`,
              color: invaderColor(
                frame.invasion.from,
                frame.currentParticipant ?? 0,
              ),
            }
          : repel &&
              repelStage &&
              repelStage !== "back" &&
              repelStage !== "return" &&
              // 破壊の効果を見せる段では、吹き飛んだ攻めた立ち絵を描き直さない
              repelStage !== "aftermath" &&
              repelStage !== "aftermathFly" &&
              last?.__typename === "MatchInvasionFailedEvent"
            ? {
                ...repel.position,
                kind: "approach" as const,
                stage:
                  repelStage === "counter" ||
                  repelStage === "impact" ||
                  repelStage === "knock" ||
                  repelStage === "recoil" ||
                  repelStage === "retreat"
                    ? (repelStage as
                        | "counter"
                        | "impact"
                        | "knock"
                        | "recoil"
                        | "retreat")
                    : ("perch" as const),
                from: repel.to,
                key: `approach-${lastRevision}`,
                color: invaderColor(repel.to, last.participant ?? 0),
                leapMs: CREATURE_LEAP_MS * cameraFactor,
                fallMs: DEFENDER_KNOCK_MS * cameraFactor,
                counterMs: DEFENDER_COUNTER_MS * cameraFactor,
                recoilMs: CONQUEROR_RECOIL_MS * cameraFactor,
              }
            : null;
  // 奪ったマス: 倒れ終えるまでは守った側の色で描き、色を移してから攻めた立ち絵を真ん中へ移す（game#137）
  const fallen =
    conquest &&
    battleCards &&
    conquestStage &&
    conquestStage !== "result" &&
    conquestStage !== "back"
      ? {
          ...conquest,
          kind: "conquest" as const,
          stage: conquestStage,
          key: `conquest-${lastRevision}`,
          color: participantColor(battleCards.defenderSeat),
          fallMs: DEFENDER_KNOCK_MS * cameraFactor,
          claimMs: TERRITORY_CLAIM_MS * cameraFactor,
          windupMs: CONQUEROR_WINDUP_MS * cameraFactor,
          dashMs: CONQUEROR_DASH_MS * cameraFactor,
          cheerMs: CONQUEROR_CHEER_MS * cameraFactor,
        }
      : null;

  return (
    <MatchActionAccepted value={accepted}>
      <div
        ref={screenRef}
        className={styles.screen}
        data-testid="match-screen"
        data-motion={motion}
        data-battle={inBattle || undefined}
        // 再生が当てた版と出来事（演出の重なりを測る道具が、当てた時刻を読む。game#149）
        data-played-revision={frame.revision}
        // 当てた後・当てる前の今の段（演出の段の切り替わりを道具が測る。game#152）
        data-after-stage={afterStage ?? undefined}
        data-before-stage={beforeStage ?? undefined}
        data-played-event={last?.__typename}
        // 再生の進み（テストと道具が、再生が進まないときにどこで止まっているかを読む。game#153）: 画面が持つ最新の版・次に
        // 当てる版・受け取った一番新しい版・通った操作で送った版・追いついたか
        data-latest-revision={latest.revision}
        data-next-revision={next?.revision}
        data-newest-revision={newest}
        data-accepted-revision={acceptedRevision}
        data-caught-up={caughtUp}
        style={{ "--topbar-bottom": `${topbarBottom}px` } as CSSProperties}
      >
        <BoardGrid
          {...board}
          fill
          cyclesStats
          camera={camera}
          tileEffect={(() => {
            if (fallen) return fallen;
            if (lifted) return lifted;
            if (approached) return approached;
            // 寄って見せている間だけ、的のマスの動きを出す
            const kind = last ? tileEffectKind(last) : null;
            // 周回回復はカメラを寄せないので、寄ったマスでなく回復したマスで見せる
            const at = !last
              ? undefined
              : kind === "heal" || kind === "multiplier"
                ? last.position
                : closeUpAt(last);
            if (
              motion === "none" ||
              !last ||
              !kind ||
              !at ||
              stage !== "hold"
            ) {
              return null;
            }
            // ダメージ: 減った HP の数を浮かべる。倒された: 当てる前のフレームの持ち主の色で倒す（当てた後は領地が消えている。game#131）
            const owner = previous?.territories.find(
              (territory) =>
                territory.position.x === at.x && territory.position.y === at.y,
            )?.owner;
            // 手放した: 当てた後は領地もレベルも無いので、当てる前のフレームのレベルで板を描き、段ごとに外す（game#140）
            const relinquished =
              last.__typename === "MatchTerritoryRelinquishedEvent";
            return {
              ...at,
              kind,
              key: `${kind}-${last.revision}`,
              amount:
                last.__typename === "MatchSpellCreatureDamagedEvent"
                  ? (last.damage ?? 0)
                  : kind === "heal"
                    ? (last.amount ?? 0)
                    : kind === "multiplier"
                      ? (last.percent ?? 100)
                      : relinquished
                        ? (last.magic ?? 0)
                        : undefined,
              color: owner === undefined ? undefined : participantColor(owner),
              fallMs: DEFENDER_FALL_MS * cameraFactor,
              ...(relinquished && {
                stage: afterStage as (typeof RELINQUISH_STAGES)[number],
                level:
                  previous?.lands.find(
                    (land) =>
                      land.position.x === at.x && land.position.y === at.y,
                  )?.level ?? 1,
                sinkMs: CREATURE_SINK_MS * cameraFactor,
                unstackMs: SLABS_REMOVE_MS * cameraFactor,
                drainMs: SIDE_DRAIN_MS * cameraFactor,
              }),
            };
          })()}
          cameraInset={boardInset}
          onInspect={inspectTerritory}
          onSelectableFocus={setFocusedTile}
          tiles={tiles}
          territories={territoryMarks(frame.territories)}
          landLevels={landLevelMarks(frame.lands)}
          pieces={participantPieces(frame.participants)
            .map((piece, index) => ({
              ...piece,
              current: index === frame.currentParticipant,
              beckon:
                index === myIndex &&
                caughtUp &&
                operations.mine &&
                !latest.outcome,
              // 進行方向の矢印は、今の番の人の駒にだけ出す（全員に出すと盤面が矢印で埋まるため）
              heading:
                index === frame.currentParticipant
                  ? (headings[index] ?? undefined)
                  : undefined,
            }))
            .map((piece, index) =>
              depleting?.phase === "recall" && depleting.participant === index
                ? { ...piece, ...base, hidden: true, heading: undefined }
                : piece,
            )}
          selectable={target?.tiles ?? []}
          previewed={[...previewed, ...(target?.waitingTiles ?? [])]}
          selected={target?.selectedTiles ?? []}
          selectedBlinks={target?.selectedBlinks ?? false}
          stopping={target?.stopTiles ?? []}
          passing={target?.passTiles ?? []}
          route={target?.route.length ? [stopped, ...target.route] : []}
          onTile={(position) =>
            setTargeting(pressTile(activeTargeting, position, choices))
          }
        />

        <section
          ref={topbarRef}
          className={styles.topbar}
          aria-label="ラウンドと参加者"
          data-battle={inBattle && battleCards !== null}
        >
          <div className={styles.round} data-testid="match-round">
            <span className={styles.roundLabel}>ラウンド</span>
            <span className={styles.roundValue}>
              {frame.round} <small>/ {roundLimit}</small>
            </span>
          </div>
          {/* 名札はターンの順に並べる（席の順だと、誰の次に誰の番かが読めなかった。2026-11-22 オーナー） */}
          {turnOrderOf(frame).map((index) => {
            const participant = frame.participants[index];
            if (!participant) return null;
            const plate = plates[index] ?? participant;
            // 増減の数（総魔力・魔力の右に出す）。総魔力は、先に魔力の増減の分、領地の値の分は少し後に出し直す（減る → 増える）
            const magicDelta = magicDeltas?.deltas[index] ?? 0;
            const assetDelta = magicDeltas?.assets[index] ?? 0;
            const assetsShown = !assetsPending && assetDelta !== 0;
            const totalDelta = assetsShown ? assetDelta : magicDelta;
            const isCurrent = index === frame.currentParticipant;
            const spellMark = lastingSpellEffectMark(
              participant.lastingSpellEffect,
            );
            return (
              <div
                key={participant.turnOrder}
                className={styles.tagWrap}
                // 戦闘の間は、戦う 2 人の名札だけを出す（攻める側を左、守る側を右へ。下のカードと左右をそろえる）
                data-battler={
                  !inBattle || !battleCards
                    ? undefined
                    : index === battleCards.attackerSeat
                      ? "attacker"
                      : index === battleCards.defenderSeat
                        ? "defender"
                        : "none"
                }
              >
                <section
                  key={`tag-${magicDeltas && (magicDeltas.deltas[index] ?? 0) !== 0 ? magicDeltas.revision : 0}`}
                  className={styles.tag}
                  data-bump={
                    magicDeltas !== null &&
                    (magicDeltas.deltas[index] ?? 0) !== 0
                  }
                  data-current={isCurrent}
                  data-depleted={depleting?.participant === index || undefined}
                  data-testid="match-name-tag"
                  // スペルの効果の光の粒が飛んでくる所（game#131）
                  data-tag-of={index}
                  aria-label={`席 ${index + 1} ${participant.avatar.name} 総魔力 ${magicText(plate.totalMagic)} 魔力 ${magicText(plate.magic)} ${participant.laps + 1}周目 手札 ${participant.hand.length} 枚 山札 ${participant.drawPileCount} 枚${spellMark ? ` スペル ${spellMark}` : ""}${isCurrent ? " 今の番" : ""}`}
                >
                  {spellMark && (
                    // 効いているスペルの印（効き方と残り。game#131）
                    <span
                      className={styles.spellMark}
                      data-testid="name-tag-spell"
                      // 効果が切れる出来事を当てる前に、薄れて消える（game#152）
                      data-fading={
                        (reachedBefore("fade") &&
                          next?.__typename === "MatchSpellEffectEndedEvent" &&
                          next.participant === index) ||
                        undefined
                      }
                      aria-hidden
                    >
                      {spellMark}
                    </span>
                  )}
                  <AvatarIcon seat={index} />
                  <span className={styles.seat} aria-hidden>
                    {index + 1}
                  </span>
                  <span className={styles.money} aria-hidden>
                    <span className={styles.name}>
                      {participant.avatar.name}
                    </span>
                    {/* 名前の段は名前だけにし（長い名前も切れない）、総魔力・魔力の段の右に、n周目と旗・手札と山札を並べる（5 段では
                        戦闘のカードと重なった。名前の段に置くと長い名前が切れた。2026-11-26 オーナー。game#147） */}
                    <span className={styles.stats}>
                      <span className={styles.total}>
                        <small>総</small>
                        <CountUp
                          value={
                            assetsPending && magicDeltas
                              ? plate.totalMagic -
                                (magicDeltas.assets[index] ?? 0)
                              : plate.totalMagic
                          }
                          animate={motion !== "none"}
                        />
                        {totalDelta !== 0 && magicDeltas && (
                          <Delta
                            key={`total-${magicDeltas.revision}-${assetsShown ? "assets" : "magic"}`}
                            value={totalDelta}
                          />
                        )}
                      </span>
                      {/* 通ったチェックポイント（盤面のチェックポイントの数だけ印を並べ、通ったものを塗る。周回で空に戻る。game#132）。
                          今何周目かは、旗の左の札に出す（旗が今の周の進み、札が今の周。周回を終えた回数（core の laps）＋ 1。
                          「n周」（終えた回数）より、旗と同じく今の周で読める。周回を終えたら、旗が空に戻るのと一緒に札を上げて
                          弾ませる。2026-11-26 オーナー。game#147） */}
                      <span
                        className={styles.laps}
                        data-just={
                          (motion !== "none" &&
                            last?.__typename === "MatchLapCompletedEvent" &&
                            last.participant === index) ||
                          undefined
                        }
                        data-testid="name-tag-laps"
                      >
                        {participant.laps + 1}周目
                      </span>
                      <span
                        className={styles.checkpoints}
                        data-testid="name-tag-checkpoints"
                      >
                        {checkpointMarks(
                          board.tiles,
                          participant.passedCheckpoints,
                          last?.__typename === "MatchCheckpointPassedEvent" &&
                            last.participant === index
                            ? (last.checkpoint ?? null)
                            : null,
                        ).map((mark) => (
                          // 旗の形（チェックポイントの印。旗の中のマークは、チェックポイントのマスにマークが付いたら足す。2026-11-22 オーナー）
                          <CheckpointFlagIcon
                            key={`${mark.x}-${mark.y}`}
                            className={styles.checkpoint}
                            poleClassName={styles.checkpointPole}
                            flagClassName={styles.checkpointFlag}
                            passed={mark.passed}
                            just={mark.just && motion !== "none"}
                          />
                        ))}
                      </span>
                      <span className={styles.magic}>
                        <small>魔力</small>
                        <CountUp
                          value={plate.magic}
                          animate={motion !== "none"}
                        />
                        {magicDelta !== 0 && magicDeltas && (
                          <Delta
                            key={`magic-${magicDeltas.revision}`}
                            value={magicDelta}
                          />
                        )}
                      </span>
                      {/* 手札: 扇に開いたカードの線画と今の枚数（山札の隣に並べ、どちらもカードの枚数として読めるようにする。絵だけでは山札と
                            見分けにくかったので、名前を添える。2026-11-26 オーナー。game#147） */}
                      <span
                        className={styles.handCount}
                        data-testid="name-tag-hand"
                      >
                        <HandIcon className={styles.pileIcon} />
                        <span className={styles.pileLabel}>手札</span>
                        {participant.hand.length}
                      </span>
                      {/* 山札: まっすぐ積んだカードの線画（手前に伏せ札の印のひし形）と残りの枚数。引くとここからカードが飛ぶ（2026-11-22 オーナー。game#133） */}
                      <span
                        className={styles.deck}
                        data-deck-of={index}
                        data-testid="name-tag-deck"
                      >
                        <DeckIcon className={styles.pileIcon} />
                        <span className={styles.pileLabel}>山札</span>
                        {participant.drawPileCount}
                      </span>
                    </span>
                  </span>
                </section>
                {isCurrent && bubble && !inBattle && (
                  // サイコロの目と残りの歩数は、吹き出しでなく中央のサイコロで見せる（2026-11-22 オーナー）。戦闘の間は、中央の見出しが
                  // 同じことを言い、名札の下に出す伏せたアイテムと重なるので出さない（2026-11-23 オーナー。game#145）
                  <div
                    className={styles.bubble}
                    data-testid="match-bubble"
                    aria-live="polite"
                  >
                    <span className={styles.bubbleWho}>{bubble.who}</span>
                    {/* 盤面で次に何を選ぶかは、盤面の上に帯で出さず番の吹き出しに入れる（帯が盤面を隠していた。2026-11-23 オーナー。
                      game#145） */}
                    {index === myIndex && diceInBubble ? (
                      // 分かれ道で選んでいる間は、中央のサイコロを出さずに吹き出しに目を出す（中央に残すと道と確認に重なった。
                      // 2026-11-24 オーナー）。続けて何をするかの短い案内を出す（残りのルートの数まで並べると長い。2026-11-25 オーナー。
                      // core#204）
                      <>
                        サイコロの目
                        <span className={styles.dice}>{frame.dice}</span>
                        {target?.prompt && (
                          <span className={styles.bubbleGuide}>
                            {target.prompt}
                          </span>
                        )}
                      </>
                    ) : index === myIndex && target?.prompt ? (
                      target.prompt
                    ) : (
                      bubble.what
                    )}
                    {index === myIndex &&
                      target?.prompt &&
                      activeTargeting !== null &&
                      target.selectedAction === null && (
                        // メニューを選んでいるときは、束ねたメニューの隣の「やめる」のカードでやめる
                        <>
                          {target.canStepBack && (
                            // コースを狭めるのに押したマスを、最後のものから外す（2026-11-24 オーナー。core#204）
                            <button
                              type="button"
                              className={styles.bubbleCancel}
                              onClick={() =>
                                setTargeting(stepBack(activeTargeting))
                              }
                            >
                              1 つ戻る
                            </button>
                          )}
                          <button
                            type="button"
                            className={styles.bubbleCancel}
                            onClick={cancelTargeting}
                          >
                            やめる
                          </button>
                        </>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <aside className={styles.side} aria-label="選んだものと操作">
          {inspectedCard ? (
            // カーソルを合わせた手札・領地のカードの裏。押して選んだ手札より前に出し、外すと選んだ手札の表示に戻る（game#129）
            <section
              className={`${styles.panel} ${styles.detail}`}
              aria-label={inspectedCard.title}
              data-testid="inspected-card"
            >
              <h2 className={styles.panelTitle}>
                {inspectedCard.title}
                {inspectedCard.kind === "hand" && (
                  <small>{inspectedCard.note}</small>
                )}
              </h2>
              {inspectedCard.kind === "territory" && (
                <p className={styles.inspectNote}>{inspectedCard.note}</p>
              )}
              <Card
                key={inspectedCard.key}
                face={cardFace(frameCardInput(inspectedCard.card))}
                initialSide="back"
              />
            </section>
          ) : (
            chosen && (
              <section
                className={`${styles.panel} ${styles.detail}`}
                data-selected="true"
                aria-label="選んだ手札"
              >
                <h2 className={styles.panelTitle}>
                  選んだ手札<small>{(chosenCard ?? 0) + 1} 枚目</small>
                </h2>
                <Card
                  key={`${chosen.id}-${chosenCard}`}
                  face={cardFace(frameCardInput(chosen))}
                  initialSide="back"
                />
              </section>
            )
          )}
          {/* デバッグの間は、操作と「再生しています」の代わりにデバッグの帯を出す（game#135） */}
          {debug.debugging ? (
            <MatchDebugBar
              frame={frame}
              last={last}
              next={next}
              debug={debug}
              className={styles.panel}
            />
          ) : picking ||
            targetable ||
            (caughtUp && latest.outcome) ? null : caughtUp ? (
            // 自分の番の操作は、盤面・手札・行動カード・中央で選ぶので、ここには出さない（game#127）。出すのは、ほかの人の番の案内だけ
            // （終わった後の戦利品のパックは、勝ち負けの発表の中で選ぶ）
            <section className={`${styles.panel} ${styles.operations}`}>
              <WaitingNotice
                id={id}
                operations={operations}
                connected={connected}
              />
            </section>
          ) : (
            <p className={styles.panel} data-testid="match-replaying">
              再生しています…
            </p>
          )}
        </aside>

        <div className={styles.bottom}>
          {/* 止まった後は、できることをメニューカードで並べ、手札はその下の別の段に出す（並べると手札が何に使えるのかが読み取れなかった
            ため。2026-11-23 オーナー。game#145） */}
          <div className={styles.choiceRow}>
            {target && actionRow && (
              <div className={`${styles.hand} ${styles.menuRow}`}>
                <ActionCards
                  cards={target.actions.map((kind) => ({
                    key: kind,
                    name: ACTION_CARD_LABELS[kind],
                    // 光る＝選べるものを示す。メニューを選んだ後は、選んだもの以外を光らせない（押せば選び直せる。
                    // 2026-11-23 オーナー。game#145）
                    state:
                      target.selectedAction === kind
                        ? "selected"
                        : target.selectedAction === null
                          ? "selectable"
                          : "none",
                  }))}
                  collapsedTo={collapsedTo}
                  onSelect={(kind) => {
                    setPreviewKind(null);
                    const pressed = pressAction(kind, operations);
                    if ("send" in pressed) {
                      setRollPressed({
                        revision: latest.revision,
                        at: performance.now(),
                      });
                      sendNow(rollAction);
                      return;
                    }
                    setTargeting(pressed.targeting);
                  }}
                  // 合わせると予告、押すと選んで束ねる（通り過ぎただけで束ねないように。2026-11-23 オーナー。game#145）
                  onPoint={setPreviewKind}
                  onPointLeave={() => setPreviewKind(null)}
                />
                {collapsedTo !== undefined && (
                  // 選びかけをやめて、メニューを広げ直す。どのメニューでも束ねたメニューの隣に置く（2026-11-23 オーナー）
                  <ActionCards
                    label="やめる"
                    cards={[{ key: "cancel" as const, name: "やめる" }]}
                    onSelect={cancelTargeting}
                    enter
                  />
                )}
              </div>
            )}
            {showsHand && (
              // アイテムを選ぶ手札は、手前の中央に出す（攻める側・守る側とも、選ぶ人の画面で。2026-11-20 オーナー）
              <div
                className={picking ? styles.pickHand : styles.hand}
                // 自分のカードが手札から飛び立つ・手札へ入る所（game#133）
                data-hand-anchor={picking ? undefined : true}
                data-dimmed={(!picking && handWaitsMenu) || undefined}
              >
                <HandCards
                  label="手札"
                  cards={hand.map((card, index) => ({
                    key: `${index}`,
                    face: cardFace(frameCardInput(card)),
                    number: picking ? pickNumbers.get(index) : undefined,
                    // 選ぶ段では「選んだもの」の印を確認中の対象だけに使い、見るために押したカードには付けない（付けると「選べない」の
                    // 札が外れて光り、候補に見えた。2026-11-22 オーナー）
                    state:
                      discarding?.participant === myIndex &&
                      discarding.handIndex === index
                        ? "leaving"
                        : picking
                          ? pickNumbers.has(index)
                            ? "none"
                            : "disabled"
                          : handWaitsMenu
                            ? "none"
                            : targetCard === index
                              ? "selected"
                              : targetHand.has(index)
                                ? // 手札を選んだ後は、ほかの候補を光らせない（押せば選び直せる。game#145）
                                  targetCard === null
                                  ? "selectable"
                                  : "none"
                                : markUnselectable
                                  ? "disabled"
                                  : chosenCard === index
                                    ? "selected"
                                    : "none",
                    reason: picking
                      ? pickNumbers.has(index)
                        ? undefined
                        : reasonOf(index, "使えない")
                      : !handWaitsMenu &&
                          markUnselectable &&
                          !targetHand.has(index) &&
                          targetCard !== index
                        ? reasonOf(index, "選べない")
                        : undefined,
                  }))}
                  onInspect={(key) =>
                    setInspecting(
                      key === null
                        ? null
                        : { kind: "hand", index: Number(key) },
                    )
                  }
                  onSelect={(key) => {
                    // 戦闘のアイテム選びでは、カードを押しても選ばれない（番号で選ぶ）。メニューカードを選ぶ前も反応させない
                    if (picking || handWaitsMenu) return;
                    const index = Number(key);
                    // 光っている手札は、押すと対象に選んで確認を出す（game#127）。ほかは詳しく見るだけ
                    if (targetHand.has(index)) {
                      setTargeting(
                        pressHand(activeTargeting, index, operations),
                      );
                      return;
                    }
                    setChosenCard(chosenCard === index ? null : index);
                  }}
                />
              </div>
            )}
          </div>
          {actionErrorShown && (
            <p className={styles.actionError} role="alert">
              {actionError}
            </p>
          )}
          {othersParticipant !== null && (
            // 自分の手札と同じ出し方・同じ印（選べる・選べない）。戦闘のアイテムを選ぶ間は、自分が選ぶときと同じ下の中央に印なしで並べる
            <div
              className={othersBattle !== null ? styles.pickHand : styles.hand}
              data-testid="others-hand"
              data-flying={cardAway || undefined}
            >
              <HandCards
                label={`${frame.participants[othersParticipant]?.avatar.name ?? ""}の手札`}
                // 番でない人の手札も、合わせると右の欄で性能を見られる（2026-11-23 オーナー。game#145）
                onInspect={(key) =>
                  setInspecting(
                    key === null
                      ? null
                      : {
                          kind: "othersHand",
                          participant: othersParticipant,
                          index: Number(key),
                        },
                  )
                }
                cards={othersHand.map((card, index) => ({
                  key: `${index}`,
                  face: cardFace(frameCardInput(card)),
                  state:
                    discarding?.participant === othersParticipant &&
                    discarding.handIndex === index
                      ? "leaving"
                      : !othersPick
                        ? "none"
                        : index === othersPick.handIndex
                          ? "selected"
                          : othersPick.selectable.has(index)
                            ? "selectable"
                            : "disabled",
                  reason: !othersPick
                    ? undefined
                    : othersPick.selectable.has(index)
                      ? undefined
                      : (othersPick.reasons.get(index) ?? "選べない"),
                }))}
              />
            </div>
          )}
          <div className={styles.links}>
            {me && !myTurn && !choosing && !actionRow && !inBattle && (
              <button
                type="button"
                className={styles.smallLink}
                aria-expanded={handOpen}
                // 自分のカードが手札から飛び立つ・手札へ入る所（game#133）
                data-hand-anchor
                onClick={() => setHandOpen(!handOpen)}
              >
                {handOpen ? "手札をしまう" : `手札 ${hand.length} 枚`}
              </button>
            )}
            {roomId && (
              <Link className={styles.smallLink} href={`/rooms/${roomId}`}>
                部屋に戻る
              </Link>
            )}
            <Link className={styles.smallLink} href="/rooms">
              部屋の一覧へ
            </Link>
            {!caughtUp && !debug.debugging && (
              <button
                type="button"
                className={styles.smallLink}
                onClick={() => setSkipTo(newest)}
              >
                演出を飛ばす
              </button>
            )}
            <span className={styles.speed}>
              <label>
                自分の番{" "}
                <select
                  value={speeds.mine}
                  onChange={(event) =>
                    changeSpeeds({
                      ...speeds,
                      mine: event.target.value as MotionSpeed,
                    })
                  }
                >
                  {SPEED_OPTIONS}
                </select>
              </label>
              <label>
                ほかの人の番{" "}
                <select
                  value={speeds.others}
                  onChange={(event) =>
                    changeSpeeds({
                      ...speeds,
                      others: event.target.value as MotionSpeed,
                    })
                  }
                >
                  {SPEED_OPTIONS}
                </select>
              </label>
            </span>
            {debugScreen && (
              <MatchDebugControls
                id={id}
                frame={frame}
                debug={debug}
                buttonClassName={styles.smallLink}
              />
            )}
          </div>
        </div>

        {((frame.dice !== null && showsCenterDice(frame) && !diceInBubble) ||
          rollPending) && (
          // 振ったサイコロは、目が止まって最初の 1 歩を歩くまで、画面の中央に大きく出す（2026-11-20 オーナー）。
          // 歩き始めたら、出目の合計を 1 個のサイコロに書いて上へ寄せて残し、1 歩ごとに残りの歩数を減らして見せ、歩き終えたら消す
          // （複数振ったときの 1 個ずつの目は、振った直後に見せた。歩く駒を隠さないよう上へ寄せる。2026-11-22 オーナー）。
          // 中央の確認を出している間は、確認の窓と重ならないよう、中央のまま歩くときと同じ上へ寄せる（脇へ寄せる形は、サイコロは中央で
          // よいとオーナーと決め直して採らなかった。2026-11-22 オーナー。game#127）
          <div
            className={styles.bigDice}
            // 確認の窓を出している間も上へ寄せる。ただし「進む」を押した後は、窓が閉じきるまでの間に寄せると、中央へ戻した出目が
            // 寄せた形で出て下がってから、寄せる段でまた上がって見えたので、段のとおりに寄せる（game#149）
            data-walking={
              diceRisen ||
              (target?.confirm != null && sentAt !== latest.revision) ||
              undefined
            }
            // 動きの長さは段の表の値に速さの倍率を掛けて渡す（CSS に別の値を書かない。game#149）
            style={
              {
                "--dice-land-ms": `${DICE_LAND_MS * cameraFactor}ms`,
                "--dice-merge-ms": `${DICE_MERGE_MS * factor}ms`,
                "--dice-rise-ms": `${DICE_RISE_MS * factor}ms`,
              } as CSSProperties
            }
            // 中央の札（チェックポイント・周回）を出している間は、上へ寄せたサイコロが札の上端に重なるので隠す（歩きはその間止まって
            // いる。札を下へずらすと、止まった駒を隠すため。game#142）
            data-yielding={
              checkpointShown !== null || lapShown !== null || undefined
            }
            data-testid="match-center-dice"
          >
            <DiceView
              // 押したときに 1 回だけ作り、目が届いても歩き始めても作り直さずに同じサイコロを回し、止め、1 個にまとめる
              // （押した前後・振った前後をつなげるため）
              key={`${frame.round}-${frame.currentParticipant}`}
              faces={
                rollPending
                  ? Array.from({ length: pendingDiceCount }, () => 0)
                  : frame.diceFaces
              }
              total={frame.dice ?? 0}
              spinning={diceStage === "spin"}
              merged={
                diceStage !== "spin" &&
                diceStage !== "land" &&
                diceStage !== "result"
              }
            />
            {diceRisen && (
              <p className={styles.bigDiceSteps}>
                あと {frame.remainingSteps} マス
              </p>
            )}
            {/* 振るときに効いたスペルの効果（振った直後だけ。game#131） */}
            {(diceStage === "land" || diceStage === "result") &&
              last?.__typename === "MatchDiceRolledEvent" &&
              diceSpellNote(last.spellEffect ?? null) && (
                <p
                  className={styles.diceSpellNote}
                  data-testid="dice-spell-note"
                >
                  {diceSpellNote(last.spellEffect ?? null)}
                </p>
              )}
          </div>
        )}
        {depleting?.phase === "depleted" && (
          // 魔力の枯渇: 周回の札と同じ形で、誰が枯渇したかを出す（game#152）
          <div
            key={`depleted-${next?.revision}`}
            className={`${styles.lap} ${styles.depleted}`}
            aria-live="polite"
            data-testid="match-depleted"
          >
            <p className={styles.lapTitle}>魔力が枯渇した</p>
            <p className={styles.lapDetail}>
              {receiverName(depleting.participant)}は拠点へ戻る
            </p>
          </div>
        )}
        {depleting?.phase === "recall" && (
          // 枯渇したコマが、いたマスから拠点へ弧を描いて飛ぶ（game#152）
          <FlyingCard
            key={`recall-${next?.revision}`}
            from={() => recallFrom.current}
            to={() => depletedPieceOf(depleting.participant)}
            durationMs={PIECE_RECALL_MS * factor}
          >
            <PlayerStandee
              color={participantColor(depleting.participant)}
              current={false}
              beckon={false}
            />
          </FlyingCard>
        )}
        {checkpointShown && (
          // チェックポイントを通った: 周回の札と同じ形・同じ大きさで、ボーナスと名札と同じ旗の並びを出す（game#142）
          <div
            key={`checkpoint-${last?.revision}`}
            className={styles.lap}
            aria-live="polite"
            data-testid="match-checkpoint"
          >
            <p className={styles.lapTitle}>
              <span className={styles.visuallyHidden}>
                {receiverName(checkpointShown.participant)}に
              </span>
              チェックポイントボーナス
            </p>
            <p className={styles.lapMagic}>
              ＋{magicText(checkpointShown.magic)}
            </p>
            <p className={styles.checkpointCount}>
              <span className={styles.checkpoints} aria-hidden>
                {checkpointShown.marks.map((mark) => (
                  <svg
                    key={`${mark.x}-${mark.y}`}
                    className={`${styles.checkpoint} ${styles.checkpointLarge}`}
                    data-passed={mark.passed || undefined}
                    data-just={mark.just || undefined}
                    viewBox="0 0 12 14"
                    aria-hidden
                  >
                    <path className={styles.checkpointPole} d="M2 1v12" />
                    <path
                      className={styles.checkpointFlag}
                      d="M2.5 1.5h8l-2 3 2 3h-8z"
                    />
                  </svg>
                ))}
              </span>{" "}
              {checkpointShown.marks.filter((mark) => mark.passed).length} /{" "}
              {checkpointShown.marks.length}
            </p>
          </div>
        )}
        {lapShown && (
          // 周回のボーナス: 合計と内訳を出す（core が返した値をそのまま並べる。game#132）
          <div
            className={styles.lap}
            aria-live="polite"
            data-testid="match-lap"
          >
            <p className={styles.lapTitle}>
              <span className={styles.visuallyHidden}>
                {receiverName(lapShown.participant)}に
              </span>
              周回ボーナス
            </p>
            <p className={styles.lapMagic}>＋{magicText(lapShown.magic)}</p>
            {/* 内訳は基本と領地で行を分け、チェックポイントの旗の行と同じ文字にする（2026-11-23 オーナー。game#142） */}
            <p className={styles.lapDetail}>
              基本 {magicText(lapShown.lapBonus)}
            </p>
            <p className={styles.lapDetail}>
              領地 {magicText(lapShown.territoryBonus)}（
              {lapShown.territoryCount} つ × {magicText(lapShown.perTerritory)}
              ）
            </p>
          </div>
        )}
        {drawnCard && drawnBy != null && (
          // 引いた人の名札の横の山札から飛んで表に返り、見せた後に、自分なら手札へ、ほかの人なら名札へ入る（game#133）
          <DrawnCard
            key={`drawn-${lastRevision}`}
            face={cardFace(frameCardInput(drawnCard))}
            label={
              drawnBy === myIndex
                ? "カードを引いた"
                : `${frame.participants[drawnBy]?.avatar.name ?? ""}がカードを引いた`
            }
            from={() => document.querySelector(`[data-deck-of="${drawnBy}"]`)}
            to={() =>
              drawnBy === myIndex
                ? document.querySelector("[data-hand-anchor]")
                : document.querySelector(`[data-deck-of="${drawnBy}"]`)
            }
            timing={drawnTiming}
          />
        )}
        {returning && (
          // 交換で戻るクリーチャー: 立ち絵がカードになって手札へ飛ぶ（game#133）
          <FlyingCard
            key={returning.key}
            face={returning.face}
            from={returning.from}
            to={returning.to}
            durationMs={returning.durationMs}
          />
        )}
        {repelReturning && (
          // 侵略に失敗して手札に戻る: 横に立った立ち絵がカードになって手札へ飛ぶ（game#140）
          <FlyingCard
            key={repelReturning.key}
            face={repelReturning.face}
            from={repelReturning.from}
            to={repelReturning.to}
            durationMs={repelReturning.durationMs}
          />
        )}
        {castFlight && (
          // スペル: 光ったカードが手札から中央へ飛ぶ（game#131）
          <FlyingCard
            key={castFlight.key}
            face={castFlight.face}
            from={castFlight.from}
            to={castFlight.to}
            durationMs={castFlight.durationMs}
          />
        )}
        {castShown && (
          // スペル: 中央で光の輪を広げ、使った人とスペルの名前・効果の名前を見せてから、光になって消える（game#131）
          <div
            key={castShown.key}
            className={styles.spellCast}
            data-burst={castShown.burst || undefined}
            data-testid="spell-cast"
            style={
              {
                "--burst-ms": `${Math.round(CARD_BURST_MS * factor)}ms`,
              } as CSSProperties
            }
            aria-live="polite"
          >
            <p className={styles.drawnLabel}>{castShown.label}</p>
            <div className={styles.spellCastCard}>
              <Card
                face={cardFace(frameCardInput(castShown.card))}
                flippable={false}
              />
            </div>
            <p className={styles.spellEffectName}>{castShown.effect}</p>
          </div>
        )}
        {relinquishSpark && (
          <FlyingCard
            key={relinquishSpark.key}
            from={() => spotAnchor(relinquishSpark.from, "creature", 1)}
            to={() =>
              anchorOf(
                document.querySelector(`[data-tag-of="${relinquishSpark.to}"]`),
              )
            }
            // 段（gain）が終わると消えるので、少し早く着いて名札で光が止まるのを見せる
            durationMs={SPARK_MS * cameraFactor * 0.8}
          />
        )}
        {aftermathAt &&
          aftermathPhase === "aftermath" &&
          aftermathEffects.map((entry) => (
            // 破壊されたときの効果: 倒れたマスが光り、効果の名前を出す（2026-11-29 オーナー。game#152）
            <FlyingCard
              key={`aftermath-${lastRevision}-${entry.owner}-${entry.effect}`}
              from={() => spotAnchor(aftermathAt, "creature", 0.45)}
              to={() => spotAnchor(aftermathAt, "creature", 0.45)}
              durationMs={1}
              scaled={false}
            >
              <span className={styles.aftermathLabel}>
                効果「{EFFECT_LABELS[entry.effect]}」
              </span>
            </FlyingCard>
          ))}
        {aftermathAt &&
          aftermathPhase === "aftermathFly" &&
          aftermathFlights.map((entry) =>
            entry.kind === "returned" ? (
              // 破壊されて手札に戻る: カードが倒れたマスから持ち主の手札（ほかの人は名札の山札の所）へ飛ぶ
              <FlyingCard
                key={`aftermath-card-${lastRevision}-${entry.owner}-${entry.card.id}`}
                face={cardFace(frameCardInput(entry.card))}
                from={() => spotAnchor(aftermathAt, "creature", 0.45)}
                to={() =>
                  entry.owner === myIndex
                    ? handAnchorOf(myIndex)
                    : anchorOf(
                        document.querySelector(
                          `[data-deck-of="${entry.owner}"]`,
                        ),
                      )
                }
                durationMs={AFTERMATH_FLY_MS * cameraFactor * 0.8}
              />
            ) : entry.kind === "magic" ? (
              // 破壊されて魔力を受け取る: 光の粒が倒れたマスから持ち主の名札へ飛ぶ（手放すときと同じ）
              <FlyingCard
                key={`aftermath-magic-${lastRevision}-${entry.owner}-${entry.magic}`}
                from={() => spotAnchor(aftermathAt, "creature", 1)}
                to={() =>
                  anchorOf(
                    document.querySelector(`[data-tag-of="${entry.owner}"]`),
                  )
                }
                durationMs={AFTERMATH_FLY_MS * cameraFactor * 0.8}
              />
            ) : null,
          )}
        {cardPhase === "refill" &&
          next?.__typename === "MatchDiscardPileShuffledEvent" && (
            // 山札を作り直す: 中央の空の山札に、伏せたカードが 1 枚ずつ収まっていく（2026-11-29 オーナー。game#152）
            <div
              key={`refill-${next.revision}`}
              className={styles.refill}
              aria-hidden
              data-testid="match-deck-refill"
            >
              <div className={styles.refillSlot} />
              {Array.from({ length: 6 }, (_, order) => (
                <div
                  // 収まる順に並べるだけの飾り（中身の無い伏せ札）
                  // biome-ignore lint/suspicious/noArrayIndexKey: 中身の無い飾りで、順が変わらない
                  key={order}
                  className={styles.refillCard}
                  style={{ "--order": order } as CSSProperties}
                >
                  <CardSleeve size="hand" label="伏せたカード" />
                </div>
              ))}
            </div>
          )}
        {cardPhase === "stow" &&
          next?.__typename === "MatchDiscardPileShuffledEvent" && (
            // 収まった山札が、その人の名札の山札へ飛ぶ（当てると名札の山札の数が増える）
            <FlyingCard
              key={`stow-${next.revision}`}
              from={castCenter}
              to={() =>
                anchorOf(
                  document.querySelector(
                    `[data-deck-of="${next.participant ?? 0}"]`,
                  ),
                )
              }
              durationMs={DECK_STOW_MS * factor}
            >
              <CardSleeve size="hand" label="伏せたカード" />
            </FlyingCard>
          )}
        {spark && (
          // スペルの効果: 光の粒が中央から名札・マスへ飛ぶ（game#131）
          <FlyingCard
            key={spark.key}
            from={spark.from}
            to={spark.to}
            durationMs={spark.durationMs}
            bolt={spark.bolt}
          />
        )}
        {flight && (
          // 配置・交換: 選んだカードが手札からマスへ飛び、光になって消える（game#133）
          <FlyingCard
            key={flight.key}
            face={flight.face}
            from={flight.from}
            to={flight.to}
            durationMs={flight.durationMs}
            burstMs={flight.burstMs}
          />
        )}
        {introOpen && (
          <div className={styles.intro} data-testid="match-intro">
            <p className={styles.introTitle}>対戦開始</p>
            <ol className={styles.introOrder} aria-label="順番">
              {turnOrderOf(latest).map((seat, order) => (
                <li
                  key={seat}
                  style={{ animationDelay: `${400 + order * 160}ms` }}
                >
                  <span
                    className={styles.introDot}
                    style={{ background: participantColor(seat) }}
                  />
                  {order + 1} 番手　{latest.participants[seat]?.avatar.name}
                </li>
              ))}
            </ol>
            <p className={styles.introRounds}>{roundLimit} ラウンド</p>
          </div>
        )}
        {frame.outcome && <div className={styles.scrim} aria-hidden />}
        {confettiOn && (
          <div className={styles.confetti} aria-hidden>
            {CONFETTI.map((piece) => (
              <span
                key={piece.key}
                style={{
                  left: piece.left,
                  background:
                    piece.color < frame.participants.length
                      ? participantColor(piece.color)
                      : "var(--honey)",
                  animationDuration: piece.duration,
                  animationDelay: piece.delay,
                }}
              />
            ))}
          </div>
        )}
        {battle && scene && inBattle && battleCards && !frame.outcome && (
          <BattleStageView
            battle={battle}
            scene={scene}
            cards={{
              ...battleCards,
              attackerItem: itemCards?.attackerItem ?? null,
              defenderItem: itemCards?.defenderItem ?? null,
            }}
            revealMs={BATTLE_ITEM_REVEAL_MS * cameraFactor}
            mergeMs={BATTLE_ITEM_MERGE_MS * factor}
            animate={motion !== "none"}
            revealingDefender={defenderRevealed}
            // 攻撃の場面で手前に出してカメラを寄せる側。次の攻撃の寄る段（close）に入るまでは直前に攻撃した側のまま（当てた後の
            // ぶつかる動きの間に切り替えない）。攻める・守るは攻撃ごとに入れ替わる。結果が出たら、どちらも元の大きさに戻す
            // （最後に攻撃した側を結果の間も手前に出したままにすると、反撃で終わった戦闘で守る側がずっと大きく見えた。2026-11-30 オーナー）
            striker={
              battle.result !== null
                ? null
                : next?.__typename === "MatchCreatureStruckEvent" &&
                    (reachedBefore("close") || battle.strikes === 0)
                  ? (next.striker ?? "ATTACKER")
                  : battle.lastStriker
            }
            prelude={
              reachedBefore("close")
                ? "close"
                : reachedBefore("merge")
                  ? "merge"
                  : null
            }
          />
        )}
        {picking && (
          <BattleItemPicker
            id={id}
            revision={latest.revision}
            attacking={attacking}
            itemChoices={operations.itemChoices}
            creatureAsItemChoices={creatureAsItem}
            withItem={withItem}
            withoutItem={
              actions.includes("ATTACK_WITHOUT_ITEM") ||
              actions.includes("DEFEND_WITHOUT_ITEM")
            }
          />
        )}
        {/* 中央の指示: その場面でやることが 1 つしか無いとき（ターンの最初に引く）に出す（game#127）。手札を捨てる知らせは中央に
          出していたが、盤面を隠すので番の吹き出し（「手札を上限まで捨てる」）と光る手札だけにした（2026-11-23 オーナー。game#145） */}
        {drawCall && (
          // ターンの最初に引く（確認を挟まずに押したら引く）
          <section
            className={`${styles.dialog} ${styles.confirm}`}
            aria-label="カードを引く"
            data-testid="draw-call"
          >
            <h2 className={styles.confirmTitle}>あなたの番</h2>
            <div className={styles.confirmActions}>
              <button
                type="button"
                disabled={drawing}
                onClick={() => sendNow(drawAction)}
              >
                カードを引く
              </button>
            </div>
          </section>
        )}
        {target && (
          <TargetConfirm
            id={id}
            revision={latest.revision}
            view={target}
            onCancel={cancelTargeting}
            onBack={() => setTargeting(stepBack(activeTargeting))}
            onCourse={(delta) =>
              setTargeting(switchCourse(activeTargeting, delta, choices))
            }
            onSent={() => setSentAt(latest.revision)}
          />
        )}
        {frame.outcome && (
          <section
            className={styles.dialog}
            aria-label="勝ち負けの発表"
            data-testid="match-outcome"
          >
            <h2 className={styles.dialogTitle} data-drop="true">
              {frame.outcome.winners.includes(myIndex) ? "勝利！" : "対戦終了"}
            </h2>
            <p data-testid="match-winners">
              勝った人: {winnerNames(frame.participants, frame.outcome.winners)}
              （{MATCH_END_REASON_LABELS[frame.outcome.reason]}）
            </p>
            {/* 同じ順位が並ぶことがあるので、一覧の番号は出さず core の順位を書く */}
            {/* 戦利品は順位の行ごとに出し、自分の行でパックを選ぶ（この場面で選べるものを中央にまとめ、誰が何を受け取ったかを
              同じ所で見せる。2026-11-22 オーナー。game#127） */}
            <ol className={styles.ranks}>
              {reviewRows(frame.participants, frame.outcome.ranks).map(
                (row) => (
                  <li
                    key={row.seat}
                    className={styles.rankRow}
                    data-testid="match-outcome-row"
                  >
                    <span>
                      {row.rank} 位 {row.name} 総魔力{" "}
                      {magicText(row.totalMagic)}
                    </span>
                    <span className={styles.rankReward}>
                      {!row.isPlayer
                        ? MATCH_REVIEW_MESSAGES.rewardNone
                        : row.rewardReceived
                          ? MATCH_REVIEW_MESSAGES.rewardCards(
                              row.rewardCards.join("、"),
                            )
                          : row.seat === myIndex &&
                              caughtUp &&
                              operations.rewardPacks.length > 0
                            ? "戦利品のパックを選んでください"
                            : MATCH_REVIEW_MESSAGES.rewardPending}
                    </span>
                    {row.seat === myIndex &&
                      !row.rewardReceived &&
                      caughtUp &&
                      operations.rewardPacks.length > 0 && (
                        // 中央の確認の窓と同じ honey のボタンにそろえる（2026-11-22 オーナー）
                        <div
                          className={styles.confirmActions}
                          data-testid="match-reward-packs"
                        >
                          <div className={styles.confirmOptions}>
                            {operations.rewardPacks.map((pack) => (
                              <MatchActionButton
                                key={pack.key}
                                action={chooseMatchRewardPack}
                                values={{ pack: pack.key }}
                                id={id}
                                revision={latest.revision}
                              >
                                {MATCH_REVIEW_MESSAGES.chooseRewardPack(
                                  pack.name,
                                )}
                              </MatchActionButton>
                            ))}
                          </div>
                        </div>
                      )}
                  </li>
                ),
              )}
            </ol>
          </section>
        )}
      </div>
    </MatchActionAccepted>
  );
}

// 自分の番でない間の案内。自分の番の操作は、盤面・手札・行動カード・中央で選ぶので出さない（game#127）。
// 進みが Subscription で見えているときは、読み直すリンクは要らない（つながっていないときの逃げ道だけ出す）
function WaitingNotice({
  id,
  operations,
  connected,
}: {
  id: string;
  operations: MatchOperations;
  connected: boolean;
}) {
  if (operations.mine) {
    return <strong>あなたの番です</strong>;
  }
  return (
    <p data-testid="match-waiting" style={{ margin: "0 0 0.5rem" }}>
      {operations.watching
        ? "NPC どうしの対戦を見ています（参加していないので操作はありません）。"
        : "他の参加者（NPC）の番です。"}
      {!connected && (
        <>
          {" "}
          {/* Link は同じ URL だと読み直さないことがあるため、普通のリンクで読み込み直す */}
          <a href={`/matches/${id}`}>読み直す</a>
        </>
      )}
    </p>
  );
}
