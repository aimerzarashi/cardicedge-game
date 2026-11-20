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
import {
  battleOnView,
  battleScene,
  type MatchFrame,
} from "./debug/match-frame";
import { type MatchPlayerOperations, Operations } from "./debug/match-player";
import {
  previewedTiles,
  type StopSelection,
  selectableTerritories,
  selectTile,
} from "./debug/stop-selection";
import {
  frameCardInput,
  handChoices,
  magicText,
  screenEventDurationMs,
  showsBattleResult,
  turnBubble,
} from "./match-screen";
import styles from "./match-screen.module.css";
import { useMatchPlayback } from "./use-match-playback";

type Position = { x: number; y: number };

// 戦闘の結果の札を見せる間（ms）。再生が次の出来事を待たせる間（match-screen.ts の RESULT_HOLD_MS）と同じ
const RESULT_SHOWN_MS = 1800;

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
  base,
  board,
  myIndex,
  roomId,
}: {
  id: string;
  latest: MatchFrame;
  operations: MatchPlayerOperations;
  roundLimit: number;
  base: Position;
  board: Omit<ComponentProps<typeof BoardGrid>, "pieces" | "territories">;
  // 見ている人の席（参加していなければ -1）
  myIndex: number;
  roomId: string | null;
}) {
  const { frame, connected, caughtUp } = useMatchPlayback({
    id,
    latest,
    base,
    durationOf: screenEventDurationMs,
  });
  // 選んでいる途中のことは、対戦が進んだら捨てる（前の版の選択肢で送らないため。デバッグの画面と同じ）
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
  const showsHand = me !== undefined && (choosing || (handOpen && !inBattle));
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

  return (
    <div className={styles.screen} data-testid="match-screen">
      <BoardGrid
        {...board}
        fill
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
        }))}
        selectable={selectable}
        previewed={previewed}
        onTile={(position) => {
          if (selection) {
            setSelection(selectTile(selection, position));
          }
        }}
      />

      <section className={styles.topbar} aria-label="ラウンドと参加者">
        <div className={styles.round} data-testid="match-round">
          <span className={styles.roundLabel}>ラウンド</span>
          <span className={styles.roundValue}>
            {frame.round} <small>/ {roundLimit}</small>
          </span>
        </div>
        {frame.participants.map((participant, index) => {
          const isCurrent = index === frame.currentParticipant;
          return (
            <div key={participant.turnOrder} className={styles.tagWrap}>
              <section
                className={styles.tag}
                data-current={isCurrent}
                data-testid="match-name-tag"
                aria-label={`席 ${index + 1} ${participant.avatar.name} 総魔力 ${magicText(participant.totalMagic)} 魔力 ${magicText(participant.magic)}${isCurrent ? " 今の番" : ""}`}
              >
                <AvatarIcon seat={index} />
                <span className={styles.seat} aria-hidden>
                  {index + 1}
                </span>
                <span className={styles.money} aria-hidden>
                  <span className={styles.name}>{participant.avatar.name}</span>
                  <span className={styles.total}>
                    <small>総</small>
                    {magicText(participant.totalMagic)}
                  </span>
                  <span className={styles.magic}>
                    <small>魔力</small>
                    {magicText(participant.magic)}
                  </span>
                </span>
              </section>
              {isCurrent && bubble && (
                <div
                  className={styles.bubble}
                  data-testid="match-bubble"
                  aria-live="polite"
                >
                  <span className={styles.bubbleWho}>{bubble.who}</span>
                  {bubble.what}
                  {frame.dice !== null && (
                    <span className={styles.dice}>
                      {frame.diceFaces.length > 1
                        ? `${frame.diceFaces.join(" + ")} = ${frame.dice}`
                        : frame.dice}
                    </span>
                  )}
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
        {picking ? null : caughtUp ? (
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
          <Link className={styles.smallLink} href={`/matches/${id}/debug`}>
            デバッグの画面へ
          </Link>
        </div>
      </div>

      {frame.outcome && <div className={styles.scrim} aria-hidden />}
      {battle && scene && inBattle && battleCards && !frame.outcome && (
        <BattleStageView battle={battle} scene={scene} cards={battleCards} />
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
          <h2 className={styles.dialogTitle}>
            {frame.outcome.winners.includes(myIndex) ? "勝利！" : "対戦終了"}
          </h2>
          <p data-testid="match-winners">
            勝った人: {winnerNames(frame.participants, frame.outcome.winners)}（
            {MATCH_END_REASON_LABELS[frame.outcome.reason]}）
          </p>
          <ol>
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
