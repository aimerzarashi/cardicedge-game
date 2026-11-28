"use client";

import { Group, Stack, Text } from "@mantine/core";
import { useMemo } from "react";
import type { MatchFrame } from "../../match-frame";
import { useMatchPlayback } from "../../use-match-playback";
import { LatestButton } from "../latest-button";
import { matchStatsAt } from "../state/match-stats";
import { StatsTable } from "./stats-table";

// 指定した版までの成績を出す。出来事を受け取ってから、その版へ飛んで止める（対戦の画面のデバッグと同じ作り。game#135）
export function MatchStatsView({
  id,
  latest,
  base,
  origin,
  at,
}: {
  id: string;
  latest: MatchFrame;
  base: { x: number; y: number };
  origin: MatchFrame;
  at: number;
}) {
  const { frame, debug } = useMatchPlayback({
    id,
    latest,
    base,
    origin,
    seekTo: at,
  });
  // 止めた版まで始まりから当てながら数える（守った人・変える前の属性は直前の状態から取るため）
  const stats = useMemo(
    () => matchStatsAt(debug.events, origin, base, frame.revision),
    [debug.events, origin, base, frame.revision],
  );
  if (!debug.debugging) {
    return <Text data-testid="match-stats-loading">読み込んでいます…</Text>;
  }
  return (
    <Stack
      data-testid="match-stats-at-revision"
      data-revision={frame.revision}
      gap="md"
    >
      {/* 最新を読み込むは、見出しの横に置く（2026-11-27 オーナー） */}
      <Group gap="md" align="center">
        <Text fw={700} data-testid="match-stats-at">
          版 {frame.revision} の時点の成績
        </Text>
        <LatestButton frame={frame} debug={debug} />
      </Group>
      <StatsTable frame={frame} stats={stats} />
    </Stack>
  );
}
