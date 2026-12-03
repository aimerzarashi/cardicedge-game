"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { mergeShown, splitEvents } from "../match-events";
import {
  applyEvent,
  eventDurationMs,
  type MatchFrame,
  type PlayEvent,
} from "./match-frame";
import { frameAtRevision } from "./match-screen";
import { readRoute } from "./read-route";
import { watchProgress } from "./watch-progress";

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
// 対戦の画面とデバッグのページ（状態・成績）で、再生の作りを 1 つにするため、画面から出した
export function useMatchPlayback({
  id,
  latest,
  base,
  durationOf = (event) => ({ lead: eventDurationMs(event), hold: 0 }),
  startFrom = null,
  paused = false,
  origin = null,
  seekTo = null,
  scenario = null,
}: {
  id: string;
  latest: MatchFrame;
  base: { x: number; y: number };
  // 1 歩の待ち（対戦の画面が演出の段の表から渡す。渡さなければ eventDurationMs）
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
  // 対戦が始まった時点のフレーム（デバッグで開いた時点より前の版へ飛ぶときに、ここから当て直す。game#135）
  origin?: MatchFrame | null;
  // 開いたらこの版の状態へ飛んで止める（デバッグのページを、止めた時点の版で開いたとき。game#135）
  seekTo?: number | null;
  // 演出の見本（デバッグの演出の再生。game#152）。渡すと core から読まず・購読せず、開いた後にこのイベントが届いたものとして再生する
  scenario?: PlayEvent[] | null;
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
  const [queue, setQueue] = useState<PlayEvent[]>(() =>
    (scenario ?? []).filter(
      (event) => event.revision > (startFrom ?? latest).revision,
    ),
  );
  // 見本は、開いた版までのイベントも、ふだん開いたときに読む履歴と同じく欄に入れる（再生はしない）
  const [shown, setShown] = useState<PlayEvent[]>(() =>
    (scenario ?? []).filter(
      (event) => event.revision <= (startFrom ?? latest).revision,
    ),
  );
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
  // デバッグ（game#135）。デバッグの間は、止める・1 つ進める・自動で再生するを手で決め、操作のメニューを出さない（caughtUp に
  // しない）。届いたイベントは続きとして待ち行列に溜め、「最新に戻る」で普段の再生に戻る
  const [debugging, setDebugging] = useState(false);
  const [debugPaused, setDebugPaused] = useState(false);
  // 止めている間に、次の 1 つだけ当てる（演出の待ちはふだんどおりに置く）
  const [stepping, setStepping] = useState(false);

  useEffect(() => {
    if (scenario) return;
    const controller = new AbortController();
    watchProgress(
      id,
      controller.signal,
      (next) => setTarget((current) => Math.max(current, next)),
      setConnected,
    );
    return () => controller.abort();
  }, [id, scenario]);

  // Subscription で届いた版を読むので、Server Component の読み込みでは間に合わず、ここだけ effect で読む
  useEffect(() => {
    if (scenario) return;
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
  }, [
    id,
    opened,
    target,
    latest.revision,
    accepted,
    fetched,
    loading,
    scenario,
  ]);

  // 次の出来事を当てる時刻（出来事ごとに 1 回だけ決める）。画面が描き直されるたびに待ちを測り直すと、演出で描き直しが続く間
  // （サイコロ・カメラ等）は待ちが延び続け、サイコロの後の最初の 1 歩が 5 秒以上遅れていた（2026-11-20）。
  // 待ちが短くなったとき（「演出を飛ばす」・速さの切り替え）だけは早める
  const due = useRef<{ revision: number; at: number } | null>(null);
  // 直前の出来事を当てた時刻。見せる間（hold）はここから数える（届いた時刻から数えると、ずっと前に済んだ出来事（引いたカードを
  // 見せる 1.75 秒等）の見せる間を、自分が振った後にもう一度待ち、押してからサイコロが出るまで遅れていた。game#149）
  const appliedAt = useRef(0);
  // 次の出来事の待ち（当てる前の間・見せる間）は、描くたびに数で求め、タイマーは次の出来事の版・待ちの長さ・止める状態が
  // 変わったときだけ置き直す（待ちを返す関数を依存に入れると、対戦の画面が描き直すたびに作り直す関数なので、演出で描き直しが
  // 続く間はタイマーが動く前に取り消され続けることがありえた。game#152）。当てる処理は、その時点の待ち行列とフレームを読む
  const head = queue[0];
  const halted = !head || paused || (debugging && debugPaused && !stepping);
  const wait = head && !halted ? durationOf(head, frame, last) : null;
  const applyHead = useEffectEvent((revision: number) => {
    const next = queue[0];
    if (!next || next.revision !== revision) return;
    appliedAt.current = performance.now();
    // 待ち行列とフレームは、当てる出来事の版で確かめて書き換える（先頭を外すだけ・必ず当てるだと、描き直しが重なって同じ
    // 出来事のタイマーが 2 回動いたときに、2 回目が次の出来事を外して同じ出来事を当て直し、まとめて届いた最後の出来事を
    // 落として再生が止まった。2026-11-28 に 4 回。game#153）
    setQueue((current) =>
      current.filter((event) => event.revision > next.revision),
    );
    setPrevious(frame);
    setFrame((current) =>
      current.revision >= next.revision
        ? current
        : resync && next.revision === resync.revision
          ? resync
          : applyEvent(current, next, base),
    );
    setLast(next);
    setShown((current) => mergeShown(current, [next]));
    setStepping(false);
    if (queue.length === 1 && !scenario) {
      router.refresh();
    }
  });
  const headRevision = halted ? null : (head?.revision ?? null);
  const lead = wait?.lead ?? 0;
  const hold = wait?.hold ?? 0;
  useEffect(() => {
    if (headRevision === null) {
      due.current = null;
      return;
    }
    const at = Math.max(performance.now(), appliedAt.current + hold) + lead;
    if (due.current?.revision !== headRevision || at < due.current.at) {
      due.current = { revision: headRevision, at };
    }
    const timer = setTimeout(
      () => applyHead(headRevision),
      Math.max(0, due.current.at - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [headRevision, lead, hold]);

  // 受け取ったイベントのすべて（当てたものと、待ち行列のもの）を版の順に
  // （描き直すたびに並べ直すと、長い対戦（3,000 件超）で普段の再生も重くなるため、受け取ったものが変わったときだけ並べる）
  const allEvents = useMemo(
    () => [...mergeShown(shown, queue)].sort((a, b) => a.revision - b.revision),
    [shown, queue],
  );
  // 指定した版まで当てた状態にして止める。それより後は待ち行列に戻し、続きとして 1 つずつ・自動で再生できる
  const seek = (revision: number) => {
    const all = allEvents;
    setFrame(
      frameAtRevision(
        revision,
        all,
        latest,
        origin ?? startFrom ?? latest,
        base,
      ),
    );
    setShown(all.filter((event) => event.revision <= revision));
    setQueue(all.filter((event) => event.revision > revision));
    setPrevious(null);
    setLast(null);
    due.current = null;
    appliedAt.current = performance.now();
    setDebugging(true);
    setDebugPaused(true);
    setStepping(false);
  };
  // デバッグのページを止めた時点の版で開いたときは、その版まで受け取ってから飛ぶ（1 回だけ）
  const sought = useRef(false);
  useEffect(() => {
    if (seekTo === null || sought.current || fetched < seekTo) return;
    sought.current = true;
    seek(seekTo);
  });

  // 再生が最新の版に届くまで、操作は出さない（コマが着く前に次の操作をさせないため）
  const caughtUp =
    !debugging &&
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
    // 通った操作で送った版（それより後のイベントが届くまでは追いついていないとする）。画面の枠に出して、再生が進まないときに
    // どこで止まっているかを外から読めるようにする（game#153）
    acceptedRevision: accepted,
    last,
    next: queue[0] ?? null,
    debug: {
      debugging,
      paused: debugging && debugPaused,
      // 1 つ進めるを押してから、その出来事を当てるまで（演出の待ちの間）
      stepping,
      // 受け取ったイベントのすべて（デバッグのダイアログのログ）
      events: allEvents,
      // 今の位置で止める（デバッグのボタン）
      pause: () => {
        setDebugging(true);
        setDebugPaused(true);
      },
      seek,
      step: () => setStepping(true),
      play: () => setDebugPaused(false),
      // 普段の再生に戻る。受け取った最後の版まで一気に当てる
      resume: () => {
        const all = allEvents;
        const newest = all.at(-1)?.revision ?? frame.revision;
        setFrame(
          frameAtRevision(
            newest,
            all,
            latest,
            origin ?? startFrom ?? latest,
            base,
          ),
        );
        setShown(all);
        setQueue([]);
        setPrevious(null);
        setLast(null);
        setDebugging(false);
        setDebugPaused(false);
        setStepping(false);
        router.refresh();
      },
    },
  };
}
