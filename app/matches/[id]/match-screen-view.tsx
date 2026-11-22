"use client";

import Link from "next/link";
import {
  type ComponentProps,
  type CSSProperties,
  useEffect,
  useState,
} from "react";
import { BoardGrid } from "../../boards/board-grid";
import { participantColor } from "../../boards/board-paint";
import { Card, HandCards } from "../../cards/card";
import { cardFace } from "../../cards/card-face";
import { MATCH_END_REASON_LABELS } from "../../messages";
import {
  participantPieces,
  reviewRows,
  territoryMarks,
  winnerNames,
} from "../match-view";
import { itemPickNumbers } from "./battle-stage";
import {
  type BattleCards,
  BattleItemPicker,
  BattleStageView,
} from "./battle-stage-view";
import { CountUp } from "./count-up";
import {
  battleOnView,
  battleScene,
  type FrameCard,
  type MatchFrame,
  type PlayEvent,
} from "./debug/match-frame";
import { type MatchPlayerOperations, Operations } from "./debug/match-player";
import {
  previewedTiles,
  type StopSelection,
  selectableTerritories,
  selectTile,
} from "./debug/stop-selection";
import { DiceView } from "./dice-view";
import {
  CAMERA_CLOSE_UP_EVENTS,
  CAMERA_MOVE_MS,
  cameraReturnsAfter,
  checkpointMarks,
  closesUpBefore,
  closeUpPosition,
  DEFAULT_MOTION_SPEEDS,
  frameCardInput,
  handChoices,
  headingsFromEvents,
  holdAfterMs,
  holdFactor,
  justRolled,
  lapBonusShown,
  MOTION_SPEED_LABELS,
  type MotionSpeed,
  type MotionSpeeds,
  magicText,
  motionDurationMs,
  motionFactor,
  motionSpeedFor,
  othersHandPick,
  showsBattleResult,
  showsCenterDice,
  startFrame,
  tileEffectKind,
  turnBubble,
} from "./match-screen";
import styles from "./match-screen.module.css";
import { useMatchPlayback } from "./use-match-playback";

type Position = { x: number; y: number };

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

// 領地の通行料と AT・HP の表示を自動で切り替える間隔（ms。仮の値。game#125）
const STATS_CYCLE_MS = 3000;

// 戦闘の結果の札を見せる間（ms）。再生が次の出来事を待たせる間（match-screen.ts の RESULT_HOLD_MS）と同じ
const RESULT_SHOWN_MS = 1800;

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
// 手札・詳しい欄・操作は、その場面で要るときだけ出す。記録（イベントの欄）は出さない（2026-11-20 オーナー。デバッグの画面にだけある）。
// 表示はデバッグの画面と同じ再生のフレームから作り、操作もデバッグの画面と同じ部品で送る（作りを 2 つにしないため）
export function MatchScreenView({
  id,
  latest,
  operations,
  roundLimit,
  startingMagic,
  base,
  board,
  myIndex,
  roomId,
  starting = false,
}: {
  id: string;
  latest: MatchFrame;
  operations: MatchPlayerOperations;
  roundLimit: number;
  // 開始時の魔力（始まった時点から再生するときの起点）
  startingMagic: number;
  base: Position;
  board: Omit<ComponentProps<typeof BoardGrid>, "pieces" | "territories">;
  // 見ている人の席（参加していなければ -1）
  myIndex: number;
  roomId: string | null;
  // 部屋の準備完了から移ってきた（対戦を始めたところ）。始まりの発表を出す
  starting?: boolean;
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
  // 「演出を飛ばす」を押したら、その時点の最新の版まで待たずに当てる
  const [skipTo, setSkipTo] = useState(0);
  // 対戦の始まりの発表（部屋の準備完了から移ってきたときだけ）。出している間は再生を待たせ、閉じたら続ける（2026-11-20 オーナー）。
  // 開いた時点の状態（ラウンド 1・領地なし）で決めると、NPC が先の番のときは core が NPC の番を先に進めていて出なかった
  const [introOpen, setIntroOpen] = useState(starting);
  useEffect(() => {
    // 読み直しで出し直さないよう、URL から start を外す（描き直しは要らないので history で書き換える）。開いた時点で対戦が
    // 終わっていて発表を出さないときも外す
    const url = new URL(window.location.href);
    if (url.searchParams.has("start")) {
      url.searchParams.delete("start");
      window.history.replaceState(window.history.state, "", url);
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
  const [startFrom] = useState(() =>
    starting ? startFrame(latest, base, startingMagic) : null,
  );
  const { frame, previous, connected, shown, caughtUp, last, next } =
    useMatchPlayback({
      startFrom,
      paused: introOpen,
      id,
      latest,
      base,
      durationOf: (event, current, previous) =>
        event.revision <= skipTo
          ? 0
          : motionDurationMs(
              event,
              current,
              motionSpeedFor(current, myIndex, speeds, reducedMotion),
              previous,
              myIndex,
            ),
    });
  const motion = motionSpeedFor(frame, myIndex, speeds, reducedMotion);
  // カメラ: 駒が歩いたら駒を追い、配置・通行料・侵略・手放すでは止まったマスに寄る（1.6 倍。デザインシステムの Motion）。
  // 寄ったら、見せる間（holdAfterMs）の後にいったん引き、引き終えてから次のカメラの動き（駒を追う・別のマスに寄る）と次の出来事へ
  // 進む（再生の待ちにも引く間を入れてある。2026-11-20 オーナーのレビュー）。演出を省くときは動かさない
  const [cameraZoomed, setCameraZoomed] = useState(false);
  const factor = motionFactor(motion);
  const cameraFactor = holdFactor(motion);
  const lastRevision = last?.revision ?? 0;
  const holdMs = holdAfterMs(last) * cameraFactor;
  const backMs = (cameraReturnsAfter(last) ? CAMERA_MOVE_MS : 0) * cameraFactor;
  const [cameraStage, setCameraStage] = useState<{
    revision: number;
    stage: "hold" | "back" | "ready";
  }>({ revision: 0, stage: "ready" });
  const stage =
    holdMs + backMs === 0
      ? "ready"
      : cameraStage.revision === lastRevision
        ? cameraStage.stage
        : "hold";
  useEffect(() => {
    if (holdMs + backMs === 0) return;
    const toBack = setTimeout(
      () => setCameraStage({ revision: lastRevision, stage: "back" }),
      holdMs,
    );
    const toReady = setTimeout(
      () => setCameraStage({ revision: lastRevision, stage: "ready" }),
      holdMs + backMs,
    );
    return () => {
      clearTimeout(toBack);
      clearTimeout(toReady);
    };
  }, [lastRevision, holdMs, backMs]);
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
    if (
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
    } else if (stage === "ready" && next && closesUpBefore(next)) {
      // 手放すときは、手放す領地に当てる前から寄る（当てた後はクリーチャーが消えているため。2026-11-20 オーナー）。
      // 領地コマンドも、変わるところを寄って見せるため当てる前から寄る。前に寄っていたら、引き終えてから寄る
      const target = closeUpPosition(next) ?? mover.position;
      camera = {
        ...target,
        zoom: 1.6,
        key: `close-${next.revision}`,
        durationMs: cameraMs,
      };
    } else if (last && cameraReturnsAfter(last)) {
      // 見せる間がたったら引く
      camera = {
        ...mover.position,
        zoom: 1,
        key: `back-${last.revision}`,
        durationMs: cameraMs,
      };
    } else if (last?.__typename === "MatchTurnEndedEvent") {
      // 番が替わったら、次の人の駒へ移る（最初の 1 歩で急に飛ばないように）
      camera = {
        ...mover.position,
        zoom: 1,
        key: `turn-${last.revision}`,
        durationMs: cameraMs,
      };
    } else if (last?.__typename === "MatchPieceMovedEvent") {
      camera = {
        ...mover.position,
        zoom: 1,
        key: `follow-${last.revision}`,
        durationMs: Math.round(380 * factor),
      };
    } else if (last && cameraZoomed) {
      camera = {
        ...mover.position,
        zoom: 1,
        key: `back-${last.revision}`,
        durationMs: cameraMs,
      };
    }
  }
  // 重ねた部品の分を除いた「見えている盤面」（上の名札・右の操作の欄・手前の手札とリンク）。狭い画面は操作の欄が下に出る
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 761px)");
    setWide(query.matches);
    const onChange = () => setWide(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  const cameraInset = wide
    ? { top: 124, right: 290, bottom: 200, left: 120 }
    : { top: 104, right: 0, bottom: 320, left: 0 };
  const zoomedNow = camera !== null && camera.zoom > 1;
  if (camera && zoomedNow !== cameraZoomed) {
    setCameraZoomed(zoomedNow);
  }
  // 誰かがカードを引いたら、引いたカードを 1 枚だけ大きく見せる（次の出来事か 1.2 秒で消す）。自分もほかの人（NPC を含む）も
  // 同じ導線で見せる（2026-11-22 オーナー。game#124）。カードは出来事が持つものを使う（手札の最後を見るより、何を引いたかが確か）
  const [drawnHidden, setDrawnHidden] = useState<number | null>(null);
  const drawnBy =
    last?.__typename === "MatchCardDrawnEvent" ? last.participant : null;
  const drawnCard =
    motion !== "none" &&
    last?.__typename === "MatchCardDrawnEvent" &&
    drawnBy != null &&
    drawnHidden !== last.revision
      ? (last.card ?? undefined)
      : undefined;
  // 周回を終えたら、周回のボーナスの札を中央に出す（次の出来事か 1.8 秒で消す。game#132）
  const [lapHidden, setLapHidden] = useState<number | null>(null);
  const lapShown =
    motion !== "none" && last !== null && lapHidden !== last.revision
      ? lapBonusShown(last)
      : null;
  useEffect(() => {
    if (!lapShown || !last) return;
    const revision = last.revision;
    const timer = setTimeout(() => setLapHidden(revision), 1800);
    return () => clearTimeout(timer);
  }, [lapShown, last]);
  useEffect(() => {
    if (!drawnCard || !last) return;
    const revision = last.revision;
    const timer = setTimeout(() => setDrawnHidden(revision), 1200);
    return () => clearTimeout(timer);
  }, [drawnCard, last]);
  // 名札の魔力が動いたら、弾ませて増減の数を浮かせる（通行料・周回のボーナス など）。
  // 総魔力のうち魔力でない分（領地の値）も同時に動いたとき（配置・土地のレベル）は、先に魔力が減るのを見せ、少し後に
  // 総魔力が増えるのを見せる（減る → 増える。2026-11-20 オーナーのレビュー）
  // 通行料は、クリーチャーが受け取るのを見せてカメラが引き始めるまで、名札を払う前の値で出す（2026-11-20 オーナーのレビュー）
  const tollHeld =
    motion !== "none" &&
    last?.__typename === "MatchTollPaidEvent" &&
    stage === "hold" &&
    previous !== null;
  const plates =
    tollHeld && previous ? previous.participants : frame.participants;
  const [magicSeen, setMagicSeen] = useState(() =>
    frame.participants.map((participant) => ({
      magic: participant.magic,
      total: participant.totalMagic,
    })),
  );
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
  if (
    magicNow.some(
      (value, index) =>
        value.magic !== magicSeen[index]?.magic ||
        value.total !== magicSeen[index]?.total,
    )
  ) {
    const deltas = magicNow.map(
      (value, index) => value.magic - (magicSeen[index]?.magic ?? value.magic),
    );
    setMagicDeltas({
      revision: frame.revision,
      deltas,
      assets: magicNow.map(
        (value, index) =>
          value.total -
          (magicSeen[index]?.total ?? value.total) -
          (deltas[index] ?? 0),
      ),
    });
    setMagicSeen(magicNow);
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
  // 選んでいる途中のことは、対戦が進んだら捨てる（前の版の選択肢で送らないため。デバッグの画面と同じ）
  // 参加者ごとの進んできた向き（当てたイベントの並びから出す。開く前の歩みも入るので、読み直しても自分の番の前からわかる）
  const headings = headingsFromEvents(shown, base);
  const [selection, setSelection] = useState<StopSelection | null>(null);
  const [preview, setPreview] = useState<Position[] | null>(null);
  // 詳しく見る手札（右の欄に裏を出す）。見るだけの選択で、送る操作はボタンで選ぶ
  const [chosenCard, setChosenCard] = useState<number | null>(null);
  // 手札を選ぶ場面でないときに、「手札 N 枚」のボタンで広げて見る
  const [handOpen, setHandOpen] = useState(false);
  const scene = battleScene(frame);
  // 戦闘の画面は、結果の札を見せている間（次の出来事を待たせている間）だけ結果を出し、次の出来事を当てたら閉じる（その後の
  // コマの動きを隠さないため。戦闘の値は次の侵略まで残るが、対戦の画面では出し続けない。2026-11-20 オーナー）
  // 結果の後に次の出来事がすぐ来ないとき（自分の操作を待つ等）も、結果を見せる間がたったら閉じる
  const [resultClosedAt, setResultClosedAt] = useState<number | null>(null);
  const showingResult =
    showsBattleResult(frame) && resultClosedAt !== frame.revision;
  useEffect(() => {
    if (!showingResult) return;
    const timer = setTimeout(
      () => setResultClosedAt(frame.revision),
      RESULT_SHOWN_MS,
    );
    return () => clearTimeout(timer);
  }, [showingResult, frame.revision]);
  const inBattle = scene !== null && (scene !== "result" || showingResult);
  const [selectedAt, setSelectedAt] = useState(latest.revision);
  if (selectedAt !== latest.revision) {
    setSelectedAt(latest.revision);
    setSelection(null);
    setPreview(null);
    setChosenCard(null);
  }
  // 戦う 2 枚のカードと持ち主。侵略の間だけフレームにあるので、結果を見せる間も描けるよう控えておく
  const [battleCards, setBattleCards] = useState<
    (BattleCards & { key: string }) | null
  >(null);
  if (frame.invasion) {
    const { invasion } = frame;
    const key = `${invasion.card.id}-${invasion.position.x}-${invasion.position.y}`;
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

  // 使ったアイテムのカード（戦闘ごと）。戦闘のフレームは名前しか持たないので、使った出来事のカードを控える
  const [itemCards, setItemCards] = useState<{
    key: string;
    attackerItem: FrameCard | null;
    defenderItem: FrameCard | null;
  } | null>(null);
  if (battleCards && itemCards?.key !== battleCards.key) {
    setItemCards({
      key: battleCards.key,
      attackerItem: null,
      defenderItem: null,
    });
  } else if (
    battleCards &&
    itemCards &&
    last &&
    (last.__typename === "MatchItemUsedEvent" ||
      last.__typename === "MatchCreatureUsedAsItemEvent") &&
    last.card
  ) {
    const role =
      last.participant === battleCards.attackerSeat
        ? "attackerItem"
        : "defenderItem";
    if (itemCards[role]?.id !== last.card.id) {
      setItemCards({ ...itemCards, [role]: last.card });
    }
  }

  const selectable = caughtUp
    ? selectableTerritories(selection, operations)
    : [];
  const stopped = latest.participants[operations.awaitingParticipant ?? 0]
    ?.position ?? { x: 0, y: 0 };
  const previewed = !caughtUp
    ? []
    : selection === null
      ? (preview ?? [])
      : previewedTiles(selection, stopped);

  const me = myIndex >= 0 ? frame.participants[myIndex] : undefined;
  const hand = me?.hand ?? [];
  const choices = handChoices({
    ...operations,
    handCount: hand.length,
  });
  const choosing = caughtUp && operations.mine && choices.spread;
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
  // アイテムを選ぶ間は、使えるカードが無くても手札を全部出す（使えないカードは「使えない」の札。2026-11-20 オーナー）
  const showsHand =
    me !== undefined && (choosing || picking || (handOpen && !inBattle));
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
  // ほかの人（NPC を含む）が手札から選ぶ出来事を当てる前は、自分の番と同じく、その人の手札を同じ印で広げ、選んだカードを光らせる
  // （game#124）。自分の手札を出している間は出さない。始まりからの再生の間も、配った出来事で手札の中身が入るので出す（game#134）
  const othersPick = showsHand ? null : othersHandPick(next, frame, myIndex);
  const othersHand =
    othersPick === null
      ? []
      : (frame.participants[othersPick.participant]?.hand ?? []);

  return (
    <div
      className={styles.screen}
      data-testid="match-screen"
      data-motion={motion}
      data-battle={inBattle || undefined}
    >
      <BoardGrid
        {...board}
        fill
        statsCycleMs={STATS_CYCLE_MS}
        camera={camera}
        tileEffect={(() => {
          // 寄って見せている間だけ、的のマスの動きを出す
          const kind = last ? tileEffectKind(last) : null;
          const at = last ? closeUpAt(last) : undefined;
          return motion !== "none" && last && kind && at && stage === "hold"
            ? { ...at, kind, key: `${kind}-${last.revision}` }
            : null;
        })()}
        cameraInset={cameraInset}
        tiles={board.tiles.map((tile) => {
          const changed = frame.landElements.find(
            (candidate) =>
              candidate.position.x === tile.x &&
              candidate.position.y === tile.y,
          );
          return changed && tile.__typename === "LandTile"
            ? { ...tile, element: changed.element }
            : tile;
        })}
        territories={territoryMarks(frame.territories)}
        landLevels={frame.landLevels.map((land) => ({
          ...land.position,
          level: land.level,
        }))}
        pieces={participantPieces(frame.participants).map((piece, index) => ({
          ...piece,
          current: index === frame.currentParticipant,
          beckon: index === myIndex && caughtUp && operations.mine,
          // 進行方向の矢印は、今の番の人の駒にだけ出す（全員に出すと盤面が矢印で埋まるため）
          heading:
            index === frame.currentParticipant
              ? (headings[index] ?? undefined)
              : undefined,
        }))}
        selectable={selectable}
        previewed={previewed}
        onTile={(position) => {
          if (selection) {
            setSelection(selectTile(selection, position));
          }
        }}
      />

      <section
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
          // 直前の出来事で、この人がチェックポイントを通った（名札を光らせて札を浮かせる。game#132）
          const justPassed =
            last?.__typename === "MatchCheckpointPassedEvent" &&
            last.participant === index;
          // 増減の数（総魔力・魔力の右に出す）。総魔力は、先に魔力の増減の分、領地の値の分は少し後に出し直す（減る → 増える）
          const magicDelta = magicDeltas?.deltas[index] ?? 0;
          const assetDelta = magicDeltas?.assets[index] ?? 0;
          const assetsShown = !assetsPending && assetDelta !== 0;
          const totalDelta = assetsShown ? assetDelta : magicDelta;
          const isCurrent = index === frame.currentParticipant;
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
                  magicDeltas !== null && (magicDeltas.deltas[index] ?? 0) !== 0
                }
                data-current={isCurrent}
                data-checkpoint={(justPassed && motion !== "none") || undefined}
                data-testid="match-name-tag"
                aria-label={`席 ${index + 1} ${participant.avatar.name} 総魔力 ${magicText(plate.totalMagic)} 魔力 ${magicText(plate.magic)}${isCurrent ? " 今の番" : ""}`}
              >
                <AvatarIcon seat={index} />
                <span className={styles.seat} aria-hidden>
                  {index + 1}
                </span>
                <span className={styles.money} aria-hidden>
                  <span className={styles.name}>{participant.avatar.name}</span>
                  <span className={styles.total}>
                    <small>総</small>
                    <CountUp
                      value={
                        assetsPending && magicDeltas
                          ? plate.totalMagic - (magicDeltas.assets[index] ?? 0)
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
                  <span className={styles.magic}>
                    <small>魔力</small>
                    <CountUp value={plate.magic} animate={motion !== "none"} />
                    {magicDelta !== 0 && magicDeltas && (
                      <Delta
                        key={`magic-${magicDeltas.revision}`}
                        value={magicDelta}
                      />
                    )}
                  </span>
                  {/* 通ったチェックポイント（盤面のチェックポイントの数だけ印を並べ、通ったものを塗る。周回で空に戻る。game#132） */}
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
                      <svg
                        key={`${mark.x}-${mark.y}`}
                        className={styles.checkpoint}
                        data-passed={mark.passed || undefined}
                        data-just={
                          (mark.just && motion !== "none") || undefined
                        }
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
                  </span>
                </span>
                {justPassed && motion !== "none" && (
                  <span
                    key={`checkpoint-${last?.revision}`}
                    className={styles.checkpointNote}
                    aria-hidden
                  >
                    チェックポイント通過
                  </span>
                )}
              </section>
              {isCurrent && bubble && (
                // サイコロの目と残りの歩数は、吹き出しでなく中央のサイコロで見せる（2026-11-22 オーナー）
                <div
                  className={styles.bubble}
                  data-testid="match-bubble"
                  aria-live="polite"
                >
                  <span className={styles.bubbleWho}>{bubble.who}</span>
                  {bubble.what}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <aside className={styles.side} aria-label="選んだものと操作">
        {chosen && (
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
        )}
        {picking ||
        (caughtUp &&
          latest.outcome &&
          operations.rewardPacks.length === 0) ? null : caughtUp ? (
          // 終わった後の操作は戦利品のパックだけなので、選べるパックが無ければ（見ているだけ・受け取り済み）欄ごと出さない
          <section className={`${styles.panel} ${styles.operations}`}>
            <Operations
              id={id}
              latest={latest}
              operations={operations}
              connected={connected}
              selection={selection}
              onSelect={setSelection}
              stopped={stopped}
              onPreview={setPreview}
            />
          </section>
        ) : (
          <p className={styles.panel} data-testid="match-replaying">
            再生しています…
          </p>
        )}
      </aside>

      <div className={styles.bottom}>
        {showsHand && (
          // アイテムを選ぶ手札は、手前の中央に出す（攻める側・守る側とも、選ぶ人の画面で。2026-11-20 オーナー）
          <div className={picking ? styles.pickHand : styles.hand}>
            <HandCards
              label="手札"
              cards={hand.map((card, index) => ({
                key: `${index}`,
                face: cardFace(frameCardInput(card)),
                number: picking ? pickNumbers.get(index) : undefined,
                state: picking
                  ? pickNumbers.has(index)
                    ? "none"
                    : "disabled"
                  : chosenCard === index
                    ? "selected"
                    : choosing && choices.selectable.has(index)
                      ? "selectable"
                      : choosing
                        ? "disabled"
                        : "none",
                reason: picking
                  ? pickNumbers.has(index)
                    ? undefined
                    : "使えない"
                  : choosing && !choices.selectable.has(index)
                    ? "選べない"
                    : undefined,
              }))}
              onSelect={(key) => {
                // 戦闘のアイテム選びでは、カードを押しても選ばれない（番号で選ぶ）
                if (!picking) {
                  setChosenCard(
                    chosenCard === Number(key) ? null : Number(key),
                  );
                }
              }}
            />
          </div>
        )}
        {othersPick && (
          // 自分の手札と同じ出し方・同じ印（アイテム選びは手前の中央に番号と「使えない」、ほかは選べる・選べない）。
          // 戦闘のアイテムは、選んだものを伏せ札にするので光らせない
          <div
            className={othersPick.item ? styles.pickHand : styles.hand}
            data-testid="others-hand"
          >
            <HandCards
              label={`${frame.participants[othersPick.participant]?.avatar.name ?? ""}の手札`}
              cards={othersHand.map((card, index) => ({
                key: `${index}`,
                face: cardFace(frameCardInput(card)),
                number: othersPick.numbers.get(index),
                state: othersPick.item
                  ? othersPick.numbers.has(index)
                    ? "none"
                    : "disabled"
                  : index === othersPick.handIndex
                    ? "selected"
                    : othersPick.selectable.has(index)
                      ? "selectable"
                      : "disabled",
                reason: othersPick.item
                  ? othersPick.numbers.has(index)
                    ? undefined
                    : "使えない"
                  : othersPick.selectable.has(index)
                    ? undefined
                    : "選べない",
              }))}
            />
          </div>
        )}
        <div className={styles.links}>
          {me && !choosing && !inBattle && (
            <button
              type="button"
              className={styles.smallLink}
              aria-expanded={handOpen}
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
          {!caughtUp && (
            <button
              type="button"
              className={styles.smallLink}
              onClick={() => setSkipTo(latest.revision)}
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
          <Link className={styles.smallLink} href={`/matches/${id}/debug`}>
            デバッグの画面へ
          </Link>
        </div>
      </div>

      {frame.dice !== null && showsCenterDice(frame) && (
        // 振ったサイコロは、目が止まって最初の 1 歩を歩くまで、画面の中央に大きく出す（2026-11-20 オーナー）。
        // 歩き始めたら、出目の合計を 1 個のサイコロに書いて上へ寄せて残し、1 歩ごとに残りの歩数を減らして見せ、歩き終えたら消す
        // （複数振ったときの 1 個ずつの目は、振った直後に見せた。歩く駒を隠さないよう上へ寄せる。2026-11-22 オーナー）
        <div
          className={styles.bigDice}
          data-walking={!justRolled(frame) || undefined}
          data-testid="match-center-dice"
        >
          <DiceView
            // 振ったときに 1 回だけ作り、歩き始めても作り直さずに同じサイコロを 1 個にまとめる（振った前後をつなげるため）
            key={`${frame.round}-${frame.currentParticipant}-${frame.dice}-${frame.diceFaces.join("+")}`}
            faces={frame.diceFaces}
            total={frame.dice}
            spinning={motion !== "none"}
            merged={!justRolled(frame)}
          />
          {!justRolled(frame) && (
            <p className={styles.bigDiceSteps}>
              あと {frame.remainingSteps} マス
            </p>
          )}
        </div>
      )}
      {lapShown && (
        // 周回のボーナス: 合計と内訳を出す（core が返した値をそのまま並べる。game#132）
        <div className={styles.lap} aria-live="polite" data-testid="match-lap">
          <p className={styles.lapTitle}>
            {lapShown.participant === myIndex
              ? "一周した！"
              : `${frame.participants[lapShown.participant]?.avatar.name ?? ""}が一周した！`}
          </p>
          <p className={styles.lapMagic}>
            周回ボーナス ＋{magicText(lapShown.magic)}
          </p>
          <p className={styles.lapDetail}>
            基本 {magicText(lapShown.lapBonus)} ＋ 領地{" "}
            {magicText(lapShown.territoryBonus)}（{lapShown.territoryCount} つ ×{" "}
            {magicText(lapShown.perTerritory)}）
          </p>
        </div>
      )}
      {drawnCard && (
        <div className={styles.drawn} aria-live="polite">
          <p className={styles.drawnLabel}>
            {drawnBy === myIndex
              ? "カードを引いた"
              : `${frame.participants[drawnBy ?? 0]?.avatar.name ?? ""}がカードを引いた`}
          </p>
          <Card face={cardFace(frameCardInput(drawnCard))} flippable={false} />
        </div>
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
          compact={picking}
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
            勝った人: {winnerNames(frame.participants, frame.outcome.winners)}（
            {MATCH_END_REASON_LABELS[frame.outcome.reason]}）
          </p>
          {/* 同じ順位が並ぶことがあるので、一覧の番号は出さず core の順位を書く */}
          <ol className={styles.ranks}>
            {reviewRows(frame.participants, frame.outcome.ranks).map((row) => (
              <li key={row.seat}>
                {row.rank} 位 {row.name} 総魔力 {magicText(row.totalMagic)}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
