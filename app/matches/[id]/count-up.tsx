"use client";

import { useEffect, useState } from "react";
import { magicText } from "./match-screen";

const COUNT_MS = 400;

// 数が変わったら、前の値から新しい値へ数え上げる・数え下げる（名札の総魔力・魔力。デザインシステムの Motion「通行料」）。
// 演出を省くときは、新しい値をすぐ出す
export function CountUp({
  value,
  animate,
}: {
  value: number;
  animate: boolean;
}) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (!animate) {
      setShown(value);
      return;
    }
    let from = 0;
    let frame = 0;
    const start = performance.now();
    setShown((current) => {
      from = current;
      return current;
    });
    const step = (now: number) => {
      const t = Math.min((now - start) / COUNT_MS, 1);
      setShown(Math.round(from + (value - from) * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, animate]);
  return <>{magicText(shown)}</>;
}
