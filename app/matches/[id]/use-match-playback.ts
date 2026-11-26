"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mergeShown, splitEvents } from "../match-events";
import {
  applyEvent,
  eventDurationMs,
  type MatchFrame,
  type PlayEvent,
} from "./debug/match-frame";
import { watchProgress } from "./debug/watch-progress";
import { readRoute } from "./read-route";

const LOAD_RETRY_MS = 2000;

// 差分のイベントを読む（events/route.ts）
async function loadEvents(
  id: string,
  after: number,
): Promise<{ ok: true; events: PlayEvent[] } | { ok: false }> {
  return (
    (await readRoute<{ ok: true; events: PlayEvent[] }>(
      `/matches/${id}/events?after=${after}`,
    )) ?? { ok: false }
  );
}

// 対戦の再生。開いた時点の match(id) を最初のフレームにして、matchEvents のイベントを 1 つずつ当てる（game#58）。
// デバッグの画面と対戦の画面（game#117）で、再生の作りを 1 つにするため、画面から出した
export function useMatchPlayback({
  id,
  latest,
  base,
  durationOf = (event) => ({ lead: eventDurationMs(event), hold: 0 }),
  startFrom = null,
  paused = false,
}: {
  id: string;
  latest: MatchFrame;
  base: { x: number; y: number };
  // 1 歩の待ち。対戦の画面は戦闘の場面を長く見せるため、デバッグの画面と変える
  // 当てる前のフレームも渡す（戦闘の結果を見せている間は、次の出来事を待たせるため）。直前に当てた出来事も渡す（その動きを
  // 見せ終えて、寄ったカメラが引いてから次を当てるため）。hold（直前の出来事を見せる間）は直前を当てた時刻から、lead（当てる
  // 前の間）はその後から数える
  durationOf?: (
    event: PlayEvent,
    frame: MatchFrame,
    last: PlayEvent | null,
  ) => { lead: number; hold: number };
  // 再生を始めるフレーム（対戦の画面が、始まった時点から再生するとき）。無ければ開いた時点の版から先を再生する
  startFrom?: MatchFrame | null;
  // 再生を止めておく（対戦の画面の始まりの発表の間）。外れたら、次の出来事の待ちを測り始める
  paused?: boolean;
}) {
  const router = useRouter();
  const [frame, setFrame] = useState(startFrom ?? latest);
  // 再生を始める版。それより前は今の状態として出ているので、欄に入れるだけで再生しない
  const [opened] = useState(startFrom ? startFrom.revision : latest.revision);
  // 始まった時点から再生するとき、開いた時点の版まで当てたら、開いた時点のフレームにそろえ直す（始まりのフレームが持てない
  // 値（手札の中身など）の違いを残さないため）
  const [resync] = useState(startFrom ? latest : null);
  const [connected, setConnected] = useState(false);
  const [target, setTarget] = useState(0);
  const [fetched, setFetched] = useState(0);
  const [loading, setLoading] = useState(false);
  const [queue, setQueue] = useState<PlayEvent[]>([]);
  const [shown, setShown] = useState<PlayEvent[]>([]);
  // 直前に当てた出来事（対戦の画面のカメラが、何が起きたかで寄る・追うを決める）
  const [last, setLast] = useState<PlayEvent | null>(null);
  // last を当てる前のフレーム（対戦の画面が、通行料の名札の増減をカメラが引くまで前の値で出すため）
  const [previous, setPrevious] = useState<MatchFrame | null>(null);
  // 受け取った最後の版。state の fetched は effect の閉包の値なので、同じ fetched で読みが 2 つ走ると
  // （開発の StrictMode は effect を 2 回動かす）、両方の結果を待ち行列に入れて同じイベントを 2 回当てていた
  // （配置が 2 回当たって領地が重なった。2026-11-15）。結果を受けた時点で同期に読み書きできる ref で弾く
  const received = useRef(0);
  // 通った操作で送った版（match-action.ts）。その版より後のイベントが届くまでは、SSE の知らせを待たずに読み、追いついていない
  // とする（操作は画面を作り直さずに返すので、latest は古い版のまま。届く前に追いついたとすると、押した操作がもう一度出る）
  const [accepted, setAccepted] = useState(-1);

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
    const goal = Math.max(target, latest.revision, accepted + 1);
    if (loading || goal <= fetched) return;
    setLoading(true);
    const retry = () => setTimeout(() => setLoading(false), LOAD_RETRY_MS);
    loadEvents(id, fetched).then((result) => {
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
  }, [id, opened, target, latest.revision, accepted, fetched, loading]);

  // 次の出来事を当てる時刻（出来事ごとに 1 回だけ決める）。画面が描き直されるたびに待ちを測り直すと、演出で描き直しが続く間
  // （サイコロ・カメラ等）は待ちが延び続け、サイコロの後の最初の 1 歩が 5 秒以上遅れていた（2026-11-20）。
  // 待ちが短くなったとき（「演出を飛ばす」・速さの切り替え）だけは早める
  const due = useRef<{ revision: number; at: number } | null>(null);
  // 直前の出来事を当てた時刻。見せる間（hold）はここから数える（届いた時刻から数えると、ずっと前に済んだ出来事（引いたカードを
  // 見せる 1.75 秒等）の見せる間を、自分が振った後にもう一度待ち、押してからサイコロが出るまで遅れていた。game#149）
  const appliedAt = useRef(0);
  useEffect(() => {
    const head = queue[0];
    if (!head || paused) {
      due.current = null;
      return;
    }
    const { lead, hold } = durationOf(head, frame, last);
    const at = Math.max(performance.now(), appliedAt.current + hold) + lead;
    if (due.current?.revision !== head.revision || at < due.current.at) {
      due.current = { revision: head.revision, at };
    }
    const timer = setTimeout(
      () => {
        appliedAt.current = performance.now();
        setQueue((current) => current.slice(1));
        setPrevious(frame);
        setFrame((current) =>
          resync && head.revision === resync.revision
            ? resync
            : applyEvent(current, head, base),
        );
        setLast(head);
        setShown((current) => mergeShown(current, [head]));
        if (queue.length === 1) {
          router.refresh();
        }
      },
      Math.max(0, due.current.at - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [queue, base, router, durationOf, frame, last, resync, paused]);

  // 再生が最新の版に届くまで、操作は出さない（コマが着く前に次の操作をさせないため）
  const caughtUp =
    queue.length === 0 &&
    frame.revision === latest.revision &&
    latest.revision > accepted;
  // 次に当てる出来事（当てる前にカメラを寄せるため）
  return {
    frame,
    previous,
    connected,
    shown,
    caughtUp,
    // 受け取った中で一番新しい版（「演出を飛ばす」の行き先。操作が通っても画面を作り直さないので、latest は再生が追いつくまで古い）
    newest: Math.max(
      latest.revision,
      frame.revision,
      queue.at(-1)?.revision ?? 0,
    ),
    accepted: (revision: number) =>
      setAccepted((current) => Math.max(current, revision)),
    last,
    next: queue[0] ?? null,
  };
}
