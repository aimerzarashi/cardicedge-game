"use client";

import { useEffect, useRef, useState } from "react";
import { stageAt } from "./match-screen";

// 段の並び（match-screen.ts の afterStages・beforeStages に速さの倍率を掛けたもの）を時計で区切り、今の段の名前を返す（game#149）。
// key が変わったら（当てた出来事・次の出来事が替わったら）、running になった時刻から数え直す。数えている途中で並びが変わっても
// （次の出来事が届いて引く段が消えた・押して先に回した分がわかった等）、始めた時刻から数え続ける。始める前と終えた後は null。
// skip は、その key の並びを、名前の段の終わりまで済んだとして始める（演出の見本で、侵略の後の盤面の段だけを見るため）。
// until は、その key の並びを、名前の段で止める（演出の見本で、侵略の成否を戦闘の結果の札まで見せ、盤面の段は見せないため。
// 2026-11-28 オーナー。game#152）
export function useStageClock(
  key: number,
  stages: { name: string; ms: number }[],
  running: boolean,
  skip: { key: number; through: string } | null = null,
  until: { key: number; through: string } | null = null,
): string | null {
  const started = useRef<{ key: number; at: number } | null>(null);
  const [elapsed, setElapsed] = useState({ key: -1, ms: 0 });
  let end = 0;
  let skipped = 0;
  if (skip?.key === key) {
    let through = 0;
    for (const part of stages) {
      through += part.ms;
      if (part.name === skip.through) skipped = through;
    }
  }
  const endsKey = stages
    .map((part) => {
      end += part.ms;
      return end;
    })
    .join(",");
  useEffect(() => {
    if (!running || !endsKey) return;
    if (started.current?.key !== key) {
      started.current = { key, at: performance.now() - skipped };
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
  }, [key, endsKey, running, skipped]);
  if (!running) return null;
  const ms = elapsed.key === key ? elapsed.ms : skipped;
  if (until?.key === key) {
    let through = 0;
    for (const part of stages) {
      through += part.ms;
      if (part.name === until.through) {
        if (ms >= through - part.ms) return until.through;
        break;
      }
    }
  }
  return stageAt(stages, ms);
}
