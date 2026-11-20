"use client";

import { useEffect, useState } from "react";
import styles from "./dice-view.module.css";

// 回している間に見せる数の並び（描き直すたびに変わらないよう、決まった並びを順に使う）
const SPIN_FACES = [3, 6, 2, 5, 1, 4];
const SPIN_MS = 600;
const SPIN_STEP_MS = 75;

function Die({ value, spinning }: { value: number; spinning: boolean }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(!spinning);
  useEffect(() => {
    if (!spinning) return;
    const tick = setInterval(
      () => setStep((current) => current + 1),
      SPIN_STEP_MS,
    );
    const stop = setTimeout(() => {
      clearInterval(tick);
      setDone(true);
    }, SPIN_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(stop);
    };
  }, [spinning]);
  return (
    <span className={styles.die} data-done={done} aria-hidden>
      {done ? value : SPIN_FACES[step % SPIN_FACES.length]}
    </span>
  );
}

// 紙のサイコロ（デザインシステムの Motion「サイコロ」）。吹き出しの近くに出し、600ms の間めまぐるしく数を変えてから弾んで止まる。
// 面は点でなく数で書く（2026-11-20 オーナー）。複数のサイコロを振ったときは 1 個ずつ並べる。演出を省くときは回さずに出た目をすぐ出す
export function DiceView({
  faces,
  total,
  spinning,
  small = false,
}: {
  faces: number[];
  total: number;
  spinning: boolean;
  // 吹き出しの中に小さく出す
  small?: boolean;
}) {
  // 開いた時点は 1 個ずつの目が返らないので、合計を 1 個のサイコロの面に書く
  const values = faces.length > 0 ? faces : [total];
  return (
    <span
      className={styles.dice}
      data-small={small || undefined}
      role="img"
      aria-label={`サイコロの目 ${values.join(" + ")}${values.length > 1 ? ` = ${total}` : ""}`}
      data-testid="match-dice-view"
    >
      {values.map((value, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 振った順のサイコロ
        <Die key={index} value={value} spinning={spinning} />
      ))}
    </span>
  );
}
