"use client";

import type { ReactNode } from "react";
import type { MatchActionState } from "./actions";
import { useMatchAction } from "./match-action";

// 対戦の操作のボタン。対戦の ID と、画面が読んだ revision に、操作ごとの値（手札の番号・行き先の座標）を足して送る
export function MatchActionButton({
  action,
  id,
  revision,
  values,
  onSubmit,
  children,
}: {
  action: (
    previous: MatchActionState,
    form: FormData,
  ) => Promise<MatchActionState>;
  id: string;
  revision: number;
  values?: Record<string, number | string>;
  // 押したとき（送る前）に呼ぶ。core の応答を待たずに画面を進めたいとき用
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const [state, formAction, isPending] = useMatchAction(action);

  return (
    <form action={formAction} onSubmit={onSubmit}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      {Object.entries(values ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit" disabled={isPending}>
        {children}
      </button>
    </form>
  );
}
