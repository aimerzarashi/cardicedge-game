"use client";

import { Button, Group, Paper, Text } from "@mantine/core";
import { type ComponentProps, useState } from "react";
import type { PlayEvent } from "../../../matches/[id]/match-frame";
import { MatchScreenView } from "../../../matches/[id]/match-screen-view";
import type { MotionPart } from "../../../matches/[id]/motion-catalog";

// 見本の再生と「もう一度」。もう一度は部品を作り直して、同じ見本をもう一度届ける
export function ScenarioPlayer({
  scenario,
  events,
  screen,
}: {
  scenario: {
    event: string;
    recording: string;
    from: number;
    target: number;
    before: MotionPart[];
    after: MotionPart[];
    skip: string | null;
    until: string | null;
  };
  events: PlayEvent[];
  screen: Omit<
    ComponentProps<typeof MatchScreenView>,
    "scenario" | "scenarioSkip" | "scenarioUntil"
  >;
}) {
  const [round, setRound] = useState(0);
  return (
    <>
      <MatchScreenView
        key={round}
        {...screen}
        scenario={events}
        scenarioSkip={scenario.skip}
        scenarioUntil={scenario.until}
      />
      <Paper
        withBorder
        shadow="sm"
        p="xs"
        style={{ position: "fixed", right: 12, bottom: 64, zIndex: 1000 }}
        data-testid="scenario-panel"
      >
        <Group gap="sm">
          <Text size="sm" fw={700}>
            {scenario.event}
          </Text>
          <Text size="xs" c="dimmed">
            {scenario.recording} 版 {scenario.target}
            {scenario.skip && `（${scenario.skip} の後から）`}
            {scenario.until && `（${scenario.until} まで）`}
          </Text>
          <Text
            size="xs"
            c="dimmed"
            data-before-ms={total(scenario.before)}
            data-after-ms={total(scenario.after)}
            data-testid="scenario-stages"
          >
            当てる前 {parts(scenario.before)}・当てた後 {parts(scenario.after)}
          </Text>
          <Button size="xs" onClick={() => setRound(round + 1)}>
            もう一度
          </Button>
        </Group>
      </Paper>
    </>
  );
}

function total(parts: MotionPart[]): number {
  return parts.reduce((sum, part) => sum + part.ms, 0);
}

function parts(list: MotionPart[]): string {
  return list.length === 0
    ? "—"
    : list.map((part) => `${part.name} ${part.ms}ms`).join(" → ");
}
