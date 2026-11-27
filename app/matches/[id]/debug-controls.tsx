"use client";

import { Modal } from "@mantine/core";
import Link from "next/link";
import { useRef, useState } from "react";
import { chainChangesOf, eventLine } from "../match-events";
import type { MatchFrame, PlayEvent } from "./debug/match-frame";
import styles from "./debug-controls.module.css";
import {
  debugLogRows,
  olderDebugLogCursor,
  openingDebugLogCursor,
} from "./match-screen";
import type { useMatchPlayback } from "./use-match-playback";

type PlaybackDebug = ReturnType<typeof useMatchPlayback>["debug"];

// 対戦の画面のデバッグ（環境変数で開ける環境だけ。game#135）。ボタンで再生を止めてダイアログを開き、イベントのログから選んだ出来事の
// 直前の状態へ飛ぶ。閉じた後は帯から 1 つずつ・自動で再生し、好きなときに止める。止めた時点の状態は、照会・分析のページ（デバッグの
// 画面）で見る。ダイアログそのものには状態の情報を足さない（目的別のページを開くボタンだけを置く。2026-11-27 オーナー）
export function MatchDebugControls({
  id,
  frame,
  debug,
  buttonClassName,
}: {
  id: string;
  frame: MatchFrame;
  debug: PlaybackDebug;
  buttonClassName: string;
}) {
  const [open, setOpen] = useState(false);
  // ログに出すいちばん古い版と、いちばん新しい版（カーソル）
  const [oldest, setOldest] = useState(0);
  const [newest, setNewest] = useState(0);
  const rows = debugLogRows(debug.events, oldest, newest);
  const more = debug.events.length > 0 && debug.events[0].revision < oldest;
  // 開いた直後で、止めた行へまだ送っていない
  const scrollPending = useRef(false);
  // 見張りの関数から読む、今のカーソルで次の 50 件を読み込む処理（目印の行の ref は描き直すたびに作り直すので、最新の値を読む）
  const loadOlder = useRef(() => {});
  loadOlder.current = () =>
    setOldest(olderDebugLogCursor(debug.events, oldest));
  // 開いた後に届いた出来事の数（あるときだけ読み込むボタンを押せる）
  const arrived = debug.events.filter(
    (event) => event.revision > newest,
  ).length;
  const names = frame.participants.map(
    (participant) => participant.avatar.name,
  );
  const line = (event: PlayEvent) =>
    eventLine(event, names, chainChangesOf(event));
  return (
    <>
      <button
        type="button"
        className={buttonClassName}
        onClick={() => {
          debug.pause();
          // 開いたときは最新から 50 件。止めた出来事がそれより古ければ、そこまで読み込んで止めた行を見せる
          setOldest(openingDebugLogCursor(debug.events, frame.revision));
          setNewest(debug.events.at(-1)?.revision ?? 0);
          scrollPending.current = true;
          setOpen(true);
        }}
      >
        デバッグ
      </button>
      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        title="デバッグ"
        size="lg"
        // スクロールするのはログの中だけにする（ダイアログ自体にもスクロールバーが出て、枠の外にも出ていたため。2026-11-27 オーナー）
        classNames={{ content: styles.dialog, body: styles.dialogBody }}
      >
        <p>
          {frame.revision === 0
            ? "対戦が始まった時点で止めています。"
            : `版 ${frame.revision} まで再生して止めています。`}
          出来事を選ぶと、その直前の状態から再生し直せます。
        </p>
        <div className={styles.actions}>
          {/* 止めた時点のまま見比べられるよう、別のタブで開く */}
          <Link
            href={`/matches/${id}/debug/state?at=${frame.revision}`}
            target="_blank"
          >
            この時点の状態を開く
          </Link>
          <Link
            href={`/matches/${id}/debug/stats?at=${frame.revision}`}
            target="_blank"
          >
            この時点の成績を開く
          </Link>
          {/* 対戦が始まった時点（版 0）の状態へ飛ぶ。閉じた後は帯から 1 つずつ・自動で再生できる（2026-11-27 オーナー） */}
          <button
            type="button"
            onClick={() => {
              debug.seek(0);
              setOpen(false);
            }}
          >
            最初から再生する
          </button>
          <button
            type="button"
            onClick={() => {
              debug.resume();
              setOpen(false);
            }}
          >
            最新に戻る
          </button>
        </div>
        <button
          type="button"
          className={styles.more}
          disabled={arrived === 0}
          onClick={() => setNewest(debug.events.at(-1)?.revision ?? newest)}
        >
          {arrived === 0
            ? "新しい出来事はありません"
            : `新しい出来事を読み込む（${arrived} 件）`}
        </button>
        <ol className={styles.log} data-testid="match-debug-events">
          {/* 新しい出来事が一番上（2026-11-27 オーナー） */}
          {rows.map((event) => {
            const stopped = event.revision === frame.revision;
            return (
              <li
                key={event.revision}
                // 開いたときに 1 回だけ、止めている位置をログの真ん中に出す。ダイアログの中身は開く演出の途中で差し込まれ、
                // effect の時点ではまだ無いので、行が置かれたときに、描き終えた次のフレームで送る。ref の関数は描き直すたびに
                // 呼ばれるので、送ったら印を消す（消さないと、スクロールで読み込むたびに止めた行へ戻っていた。2026-11-27 オーナー）
                ref={
                  stopped
                    ? (element) => {
                        if (!element || !scrollPending.current) return;
                        scrollPending.current = false;
                        requestAnimationFrame(() =>
                          element.scrollIntoView({ block: "center" }),
                        );
                      }
                    : undefined
                }
                data-here={stopped || undefined}
              >
                <button
                  type="button"
                  onClick={() => {
                    debug.seek(event.revision - 1);
                    setOpen(false);
                  }}
                >
                  {line(event)}
                </button>
                {stopped && (
                  <span className={styles.marker}>← ここで止めています</span>
                )}
              </li>
            );
          })}
          {/* 一番下の目印が見えるところまでスクロールしたら、次の 50 件を自動で読み込む（2026-11-27 オーナー）。読み込んでもまだ
              見えていれば、続けて読み込む（描き直すたびに見張り直すので） */}
          {more && (
            <li
              className={styles.loading}
              data-testid="match-debug-loading"
              ref={(element) => {
                if (!element) return;
                const observer = new IntersectionObserver(
                  (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                      loadOlder.current();
                    }
                  },
                  { root: element.parentElement, rootMargin: "200px" },
                );
                observer.observe(element);
                return () => observer.disconnect();
              }}
            >
              さらに古い出来事を読み込んでいます…
            </li>
          )}
        </ol>
      </Modal>
    </>
  );
}

// デバッグの間に出す帯。画面の右側の列（状態の札を下から積む所）に札として出す。下の道具の並びに置くと、幅が足りないときに 2 段に
// 折り返し、画面の右上は名札と重なったため（2026-11-27 オーナー）。段の数を決めておき、文の長さで形とボタンの位置を変えない
export function MatchDebugBar({
  frame,
  last,
  next,
  debug,
  className,
}: {
  frame: MatchFrame;
  last: PlayEvent | null;
  next: PlayEvent | null;
  debug: PlaybackDebug;
  className: string;
}) {
  const names = frame.participants.map(
    (participant) => participant.avatar.name,
  );
  const line = (event: PlayEvent) =>
    eventLine(event, names, chainChangesOf(event));
  // 出す出来事。当てた後はその出来事、飛んだ直後（まだ当てていない）は次に当てる出来事と分かるように書き分ける
  const status = last
    ? `${debug.paused ? "止めています" : "再生しています"}: ${line(last)}`
    : next
      ? `次に再生: ${line(next)}`
      : "まだ出来事がありません";
  return (
    <section
      className={`${className} ${styles.bar}`}
      data-testid="match-debug-bar"
    >
      <div className={styles.buttons}>
        <button
          type="button"
          // 押してから当て終えるまでは押せなくし、進んでいる途中だと分かるようにする
          disabled={!debug.paused || next === null || debug.stepping}
          onClick={debug.step}
        >
          1 つ進める
        </button>
        {debug.paused ? (
          <button type="button" disabled={next === null} onClick={debug.play}>
            自動で再生する
          </button>
        ) : (
          <button type="button" onClick={debug.pause}>
            止める
          </button>
        )}
        <button type="button" onClick={debug.resume}>
          最新に戻る
        </button>
      </div>
      <p className={styles.now} data-testid="match-debug-now">
        {status}
      </p>
    </section>
  );
}
