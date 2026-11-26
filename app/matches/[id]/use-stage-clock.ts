"use client";

import { useEffect, useRef, useState } from "react";
import { stageAt } from "./match-screen";

// 段の並び（match-screen.ts の afterStages・beforeStages に速さの倍率を掛けたもの）を時計で区切り、今の段の名前を返す（game#149）。
// key が変わったら（当てた出来事・次の出来事が替わったら）、running になった時刻から数え直す。数えている途中で並びが変わっても
// （次の出来事が届いて引く段が消えた・押して先に回した分がわかった等）、始めた時刻から数え続ける。始める前と終えた後は null
export function useStageClock(
  key: number,
  stages: { name: string; ms: number }[],
  running: boolean,
): string | null {
  const started = useRef<{ key: number; at: number } | null>(null);
  const [elapsed, setElapsed] = useState({ key: -1, ms: 0 });
  let end = 0;
  const endsKey = stages
    .map((part) => {
      end += part.ms;
      return end;
    })
    .join(",");
  useEffect(() => {
    if (!running || !endsKey) return;
    if (started.current?.key !== key) {
      started.current = { key, at: performance.now() };
    }
    const at = started.current.at;
    const timers = endsKey
      .split(",")
      .map((end) =>
        setTimeout(
          () => setElapsed({ key, ms: Number(end) }),
          Math.max(0, at + Number(end) - performance.now()),
        ),
      );
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [key, endsKey, running]);
  if (!running) return null;
  return stageAt(stages, elapsed.key === key ? elapsed.ms : 0);
}
