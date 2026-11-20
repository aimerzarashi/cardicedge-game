"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mergeShown, splitEvents } from "../match-events";
import { loadMatchDebugEvents } from "./debug/actions";
import {
  applyEvent,
  eventDurationMs,
  type MatchFrame,
  type PlayEvent,
} from "./debug/match-frame";
import { watchProgress } from "./debug/watch-progress";

const LOAD_RETRY_MS = 2000;

// 対戦の再生。開いた時点の match(id) を最初のフレームにして、matchEvents のイベントを 1 つずつ当てる（game#58）。
// デバッグの画面と対戦の画面（game#117）で、再生の作りを 1 つにするため、画面から出した
export function useMatchPlayback({
  id,
  latest,
  base,
  durationOf = eventDurationMs,
}: {
  id: string;
  latest: MatchFrame;
  base: { x: number; y: number };
  // 1 歩の待ち。対戦の画面は戦闘の場面を長く見せるため、デバッグの画面と変える
  // 当てる前のフレームも渡す（戦闘の結果を見せている間は、次の出来事を待たせるため）
  durationOf?: (event: PlayEvent, frame: MatchFrame) => number;
}) {
  const router = useRouter();
  const [frame, setFrame] = useState(latest);
  // 開いた時点の版。それより前は今の状態として出ているので、欄に入れるだけで再生しない
  const [opened] = useState(latest.revision);
  const [connected, setConnected] = useState(false);
  const [target, setTarget] = useState(0);
  const [fetched, setFetched] = useState(0);
  const [loading, setLoading] = useState(false);
  const [queue, setQueue] = useState<PlayEvent[]>([]);
  const [shown, setShown] = useState<PlayEvent[]>([]);
  // 受け取った最後の版。state の fetched は effect の閉包の値なので、同じ fetched で読みが 2 つ走ると
  // （開発の StrictMode は effect を 2 回動かす）、両方の結果を待ち行列に入れて同じイベントを 2 回当てていた
  // （配置が 2 回当たって領地が重なった。2026-11-15）。結果を受けた時点で同期に読み書きできる ref で弾く
  const received = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    watchProgress(
      id,
      controller.signal,
      (next) => setTarget((current) => Math.max(current, next)),
      setConnected,
    );
    return () => controller.abort();
  }, [id]);

  // Subscription で届いた版を読むので、Server Component の読み込みでは間に合わず、ここだけ effect で読む
  useEffect(() => {
    const goal = Math.max(target, latest.revision);
    if (loading || goal <= fetched) return;
    setLoading(true);
    const retry = () => setTimeout(() => setLoading(false), LOAD_RETRY_MS);
    loadMatchDebugEvents(id, fetched).then((result) => {
      if (!result.ok) {
        retry();
        return;
      }
      const events = result.events.filter(
        (event) => event.revision > received.current,
      );
      received.current = Math.max(
        received.current,
        events.at(-1)?.revision ?? goal,
      );
      const { silent, play } = splitEvents(events, opened);
      setShown((current) => mergeShown(current, silent));
      setQueue((current) => [...current, ...play]);
      setFetched(received.current);
      setLoading(false);
    }, retry);
  }, [id, opened, target, latest.revision, fetched, loading]);

  useEffect(() => {
    const head = queue[0];
    if (!head) return;
    const timer = setTimeout(
      () => {
        setQueue((current) => current.slice(1));
        setFrame((current) => applyEvent(current, head, base));
        setShown((current) => mergeShown(current, [head]));
        if (queue.length === 1) {
          router.refresh();
        }
      },
      durationOf(head, frame),
    );
    return () => clearTimeout(timer);
  }, [queue, base, router, durationOf, frame]);

  // 再生が最新の版に届くまで、操作は出さない（コマが着く前に次の操作をさせないため）
  const caughtUp = queue.length === 0 && frame.revision === latest.revision;
  return { frame, connected, shown, caughtUp };
}
