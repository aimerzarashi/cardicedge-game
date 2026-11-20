"use client";

import { Button, Checkbox, NativeSelect, Paper, Stack } from "@mantine/core";
import { useActionState } from "react";
import { ErrorText } from "../../ui";
import { changeSeats, type RoomActionState } from "./actions";

export function SeatsForm({
  id,
  revision,
  min,
  max,
  current,
  withPlayer,
}: {
  id: string;
  revision: number;
  // ゲーム全体のルール（gameRules）の人数の範囲
  min: number;
  max: number;
  // 今の席の数（まだ決めていなければ 0）
  current: number;
  // 今の席の並びに自分のプレイヤーの席があるか（まだ決めていなければ true）
  withPlayer: boolean;
}) {
  const [state, formAction, isPending] = useActionState<
    RoomActionState,
    FormData
  >(changeSeats, {});
  const counts = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <Paper p="md">
      <form action={formAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="revision" value={revision} />
        <Stack gap="sm" align="flex-start">
          {state.error && <ErrorText>{state.error}</ErrorText>}
          <Checkbox
            name="withPlayer"
            defaultChecked={withPlayer}
            label="自分も参加する（外すと全員 NPC で、自分は対戦を見るだけ）"
          />
          {/* NativeSelect はブラウザの select のままなので、選ぶ操作（E2E の selectOption）と支援技術の扱いが変わらない */}
          <NativeSelect
            label="席の数（自分が参加するなら自分のプレイヤーの席 1 つと、残りは NPC の席）"
            name="seatCount"
            defaultValue={String(current || min)}
            data={counts.map(String)}
          />
          <Button type="submit" variant="default" loading={isPending}>
            席を決める
          </Button>
        </Stack>
      </form>
    </Paper>
  );
}
