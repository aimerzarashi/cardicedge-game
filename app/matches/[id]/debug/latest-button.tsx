"use client";

import { Button } from "@mantine/core";
import type { MatchFrame } from "../match-frame";
import type { useMatchPlayback } from "../use-match-playback";

type PlaybackDebug = ReturnType<typeof useMatchPlayback>["debug"];

// デバッグのページの「最新を読み込む」（game#135）。開いた後に届いた出来事があるときだけ押せ、押すと受け取った最後の版の状態に
// 出し直して、URL の ?at= もその版にする（読み直しても同じ版で開くように。2026-11-27 オーナー）
export function LatestButton({
  frame,
  debug,
}: {
  frame: MatchFrame;
  debug: PlaybackDebug;
}) {
  const newest = debug.events.at(-1)?.revision ?? frame.revision;
  const arrived = newest > frame.revision;
  return (
    <Button
      variant="default"
      size="xs"
      w="fit-content"
      disabled={!arrived}
      data-testid="match-debug-latest"
      onClick={() => {
        debug.seek(newest);
        const url = new URL(window.location.href);
        url.searchParams.set("at", String(newest));
        window.history.replaceState(window.history.state, "", url);
      }}
    >
      {arrived
        ? `最新を読み込む（版 ${newest} まで）`
        : "新しい出来事はありません"}
    </Button>
  );
}
