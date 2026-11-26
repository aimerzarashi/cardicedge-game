import { callCore } from "@/lib/core";
import { matchDebugEventsQuery } from "../debug/operations";

// 再生が読む差分のイベント（after より後の版）。読むだけなので Server Action にしない（read-route.ts。操作の Server Action の後ろで
// 待たされ、振ってからサイコロが出るまで遅れていた。game#149）。core はこれまでどおりサーバーから呼ぶ（core の宛先と JWT を
// ブラウザに出さない）。ログインが切れていれば callCore がログイン画面へ移す応答を返す
export async function GET(
  request: Request,
  context: RouteContext<"/matches/[id]/events">,
) {
  const { id } = await context.params;
  const after = Number(new URL(request.url).searchParams.get("after"));
  if (!Number.isInteger(after) || after < 0) {
    return Response.json({ ok: false }, { status: 400, headers: NO_STORE });
  }
  const result = await callCore(matchDebugEventsQuery, { id, after });
  if (!result.ok) {
    return Response.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
  const list = result.data.matchEvents;
  if (list.__typename !== "MatchEventList") {
    return Response.json({ ok: false }, { status: 404, headers: NO_STORE });
  }
  return Response.json(
    { ok: true, events: list.events },
    { headers: NO_STORE },
  );
}

// 見ている人の対戦のイベントなので、ブラウザ・途中の中継に残さない
const NO_STORE = { "Cache-Control": "no-store" };
