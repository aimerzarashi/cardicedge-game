"use client";

import { createContext, useActionState, useContext } from "react";
import type { MatchActionState } from "./actions";

// 操作が通ったことを再生に知らせる（use-match-playback.ts の accepted）。操作の Server Action は、通ったときは画面を作り直さずに
// すぐ返すので（actions.ts の finish）、再生はこれを受けて、送った版より後のイベントを SSE の知らせを待たずに読み、届くまでは
// 追いついていないとして操作を出さない（game#149）。知らせる先が無い画面では何もしない
export const MatchActionAccepted = createContext<(revision: number) => void>(
  () => {},
);

type MatchAction = (
  previous: MatchActionState,
  form: FormData,
) => Promise<MatchActionState>;

// 対戦の操作を送る useActionState。送った版（フォームの revision）は、通ったときに再生へ知らせる。知らせる先を渡すのは、
// MatchActionAccepted を置く部品の中で送るとき（その部品の useContext には自分が置いた値が届かない）
export function useMatchAction(
  action: MatchAction,
  onAccepted?: (revision: number) => void,
) {
  const fromContext = useContext(MatchActionAccepted);
  const notify = onAccepted ?? fromContext;
  return useActionState<MatchActionState, FormData>(async (previous, form) => {
    const result = await action(previous, form);
    const revision = Number(form.get("revision"));
    if (!result.error && Number.isInteger(revision)) notify(revision);
    return result;
  }, {});
}
