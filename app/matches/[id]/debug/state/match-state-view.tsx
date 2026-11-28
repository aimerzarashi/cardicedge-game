"use client";

import { Group, Stack, Text } from "@mantine/core";
import type { MatchFrame } from "../../match-frame";
import { useMatchPlayback } from "../../use-match-playback";
import { LatestButton } from "../latest-button";
import { type RuleGroup, RulesTable, StateSections } from "./state-sections";

// 指定した版まで当てた状態を出す。出来事を受け取ってから、その版へ飛んで止める（対戦の画面のデバッグと同じ作り。game#135）
export function MatchStateView({
  id,
  latest,
  base,
  origin,
  at,
  roundLimit,
  rules,
}: {
  id: string;
  latest: MatchFrame;
  base: { x: number; y: number };
  origin: MatchFrame;
  at: number;
  roundLimit: number;
  rules: RuleGroup[];
}) {
  const { frame, debug } = useMatchPlayback({
    id,
    latest,
    base,
    origin,
    seekTo: at,
  });
  if (!debug.debugging) {
    return <Text data-testid="match-state-loading">読み込んでいます…</Text>;
  }
  return (
    <Stack data-testid="match-state" data-revision={frame.revision} gap="md">
      {/* 最新を読み込むは、見出しの横に置く（2026-11-27 オーナー） */}
      <Group gap="md" align="center">
        <Text fw={700} data-testid="match-state-at">
          版 {frame.revision} の時点の状態
        </Text>
        <LatestButton frame={frame} debug={debug} />
      </Group>
      {/* 対戦を始めたときに写したルールは版によらないので、折り畳まずに一番上に置く（2026-11-28 オーナー） */}
      <RulesTable groups={rules} />
      <StateSections frame={frame} roundLimit={roundLimit} />
    </Stack>
  );
}
