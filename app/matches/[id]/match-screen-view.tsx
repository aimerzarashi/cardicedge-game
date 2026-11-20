"use client";

import Link from "next/link";
import { type ComponentProps, type CSSProperties, useState } from "react";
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
import { BattleView } from "./debug/battle-view";
import type { MatchFrame } from "./debug/match-frame";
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
  turnBubble,
} from "./match-screen";
import styles from "./match-screen.module.css";
import { useMatchPlayback } from "./use-match-playback";

type Position = { x: number; y: number };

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
  });
  // 選んでいる途中のことは、対戦が進んだら捨てる（前の版の選択肢で送らないため。デバッグの画面と同じ）
  const [selection, setSelection] = useState<StopSelection | null>(null);
  const [preview, setPreview] = useState<Position[] | null>(null);
  // 詳しく見る手札（右の欄に裏を出す）。見るだけの選択で、送る操作はボタンで選ぶ
  const [chosenCard, setChosenCard] = useState<number | null>(null);
  // 手札を選ぶ場面でないときに、「手札 N 枚」のボタンで広げて見る
  const [handOpen, setHandOpen] = useState(false);
  const [selectedAt, setSelectedAt] = useState(latest.revision);
  if (selectedAt !== latest.revision) {
    setSelectedAt(latest.revision);
    setSelection(null);
    setPreview(null);
    setChosenCard(null);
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
  const showsHand = me !== undefined && (choosing || handOpen);
  const current =
    frame.currentParticipant === null
      ? null
      : {
          index: frame.currentParticipant,
          name: frame.participants[frame.currentParticipant]?.avatar.name ?? "",
        };
  const bubble = turnBubble(frame.phase, current, myIndex);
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
        {caughtUp ? (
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
          <div className={styles.hand}>
            <HandCards
              label="手札"
              cards={hand.map((card, index) => ({
                key: `${index}`,
                face: cardFace(frameCardInput(card)),
                state:
                  chosenCard === index
                    ? "selected"
                    : choosing && choices.selectable.has(index)
                      ? "selectable"
                      : choosing
                        ? "disabled"
                        : "none",
                reason:
                  choosing && !choices.selectable.has(index)
                    ? "選べない"
                    : undefined,
              }))}
              onSelect={(key) =>
                setChosenCard(chosenCard === Number(key) ? null : Number(key))
              }
            />
          </div>
        )}
        <div className={styles.links}>
          {me && !choosing && (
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

      {(frame.battle || frame.outcome) && (
        <div className={styles.scrim} aria-hidden />
      )}
      {frame.battle && !frame.outcome && (
        <section className={styles.dialog} aria-label="戦闘">
          <h2 className={styles.dialogTitle}>戦闘</h2>
          <BattleView frame={frame} />
        </section>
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
