"use client";

import { Button, Stack } from "@mantine/core";
import { type ReactNode, useActionState } from "react";
import { ErrorText } from "../../ui";
import type { RoomActionState } from "./actions";

// ボタンの種類（デザインシステムの Button）。primary は場面の主役の操作（honey）、danger は取り消せない操作
const TONES = {
  primary: { variant: "filled", color: "honey", className: undefined },
  default: { variant: "default", color: undefined, className: undefined },
  danger: { variant: "filled", color: "danger", className: "ds-btn-danger" },
} as const;

// 公開・準備完了・閉じるのように、部屋の ID と revision（と、あれば 1 つ 2 つの値）を渡す操作のボタン
export function RoomActionButton({
  action,
  id,
  revision,
  values,
  disabled,
  tone = "default",
  children,
}: {
  action: (
    previous: RoomActionState,
    form: FormData,
  ) => Promise<RoomActionState>;
  id: string;
  revision: number;
  values?: Record<string, string>;
  disabled?: boolean;
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  const [state, formAction, isPending] = useActionState(action, {});

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      {Object.entries(values ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Stack gap="xs" align="flex-start">
        {state.error && <ErrorText>{state.error}</ErrorText>}
        <Button
          type="submit"
          disabled={disabled}
          loading={isPending}
          {...TONES[tone]}
        >
          {children}
        </Button>
      </Stack>
    </form>
  );
}
