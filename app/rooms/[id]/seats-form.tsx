"use client";

import { Button, Checkbox, Group, NativeSelect } from "@mantine/core";
import { useActionState } from "react";
import { ErrorText } from "../../ui";
import { changeSeats, type RoomActionState } from "./actions";
import { useCloseOnSaved } from "./edit-dialog";
import styles from "./room-dialog.module.css";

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
  useCloseOnSaved(state);
  const counts = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    // 席ごとの選びの行と同じ列にそろえる（room-dialog.module.css）
    <form action={formAction} className={styles.seatRow}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      {state.error && (
        <div className={styles.fullRow}>
          <ErrorText>{state.error}</ErrorText>
        </div>
      )}
      <span className={styles.seatLabel}>席の並び</span>
      {/* 席の数の欄の隣に決めるボタンを置く（2026-11-30 オーナー）。欄の左端は、下の行のアバターの欄とそろえる */}
      <Group className={styles.restOfRow} align="flex-end" wrap="nowrap">
        {/* NativeSelect はブラウザの select のままなので、選ぶ操作（E2E の selectOption）と支援技術の扱いが変わらない */}
        <NativeSelect
          label="席の数"
          name="seatCount"
          defaultValue={String(current || min)}
          data={counts.map(String)}
          w={120}
        />
        <Button type="submit" variant="default" loading={isPending}>
          席を決める
        </Button>
        <Checkbox
          name="withPlayer"
          defaultChecked={withPlayer}
          label="自分も参加する"
          description="自分の席は 1 つで、残りは NPC の席。外すと全員 NPC で、自分は対戦を見るだけ"
          mb={4}
        />
      </Group>
    </form>
  );
}
