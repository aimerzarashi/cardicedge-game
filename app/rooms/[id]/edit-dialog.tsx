"use client";

import { Button, Group, Modal, Stack } from "@mantine/core";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import type { RoomActionState } from "./actions";

// 中のフォームが保存して詳細に反映し終えたときに呼ぶ（閉じる）。席のダイアログは保存の後も開いたままにするので null
const SavedContext = createContext<(() => void) | null>(null);

// 部屋の詳細のカテゴリごとの編集。最初の表示は今の設定だけにし、「〜を編集する」でフォームをダイアログに開く（2026-11-30 オーナー。
// game#130）。閉じると中身を捨てる（Modal は閉じると中を外す）ので、やめたときの入力は残らない
export function EditDialog({
  label,
  title,
  closesOnSave = true,
  size = "md",
  children,
}: {
  label: string;
  title: string;
  // 保存して反映したら閉じるか。席のダイアログは、席の並びと席ごとの選びを続けて決められるよう閉じない（2026-11-30）
  closesOnSave?: boolean;
  // 中の欄を横に並べて、縦のスクロールを出さない幅にする（席・対戦ルールは広く。2026-11-30 オーナー）
  size?: number | string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  const close = () => setOpened(false);
  return (
    <>
      <Button size="xs" variant="default" onClick={() => setOpened(true)}>
        {label}
      </Button>
      <Modal
        opened={opened}
        onClose={close}
        title={title}
        size={size}
        // 下の「閉じる」「やめる」と名前で見分けられるようにする
        closeButtonProps={{ "aria-label": "ダイアログを閉じる" }}
        // 開いている間、背景のスクロールは止めるが、スクロールバーは消さない。消すと body に overflow: hidden とスクロールバーの幅の
        // margin を足し、背景が横にずれた（2026-11-30 オーナー。scrollbar-gutter で場所を空ける案は、足した margin と重なってずれた）
        removeScrollProps={{ removeScrollBar: false }}
      >
        <SavedContext value={closesOnSave ? close : null}>
          <Stack>
            {children}
            <Group justify="flex-end">
              <Button variant="default" onClick={close}>
                {closesOnSave ? "やめる" : "閉じる"}
              </Button>
            </Group>
          </Stack>
        </SavedContext>
      </Modal>
    </>
  );
}

// フォームの結果が保存の済んだものになったら、ダイアログを閉じる（ダイアログの外では何もしない）
export function useCloseOnSaved(state: RoomActionState) {
  const close = useContext(SavedContext);
  useEffect(() => {
    if (state.saved) close?.();
  }, [state, close]);
}
