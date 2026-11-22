"use client";

import { useLayoutEffect, useRef } from "react";
import { Card, CardSleeve } from "../../cards/card";
import type { CardFace } from "../../cards/card-face";
import styles from "./match-screen.module.css";

// 画面の上の点と、そこでのカードの幅（px。ビューポートの座標）
export type CardAnchor = { cx: number; cy: number; width: number };

export function anchorOf(
  element: Element | null,
  widthRatio = 1,
): CardAnchor | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return {
    cx: rect.left + rect.width / 2,
    cy: rect.top + rect.height / 2,
    width: rect.width * widthRatio,
  };
}

// 盤面のマス（aria-label の頭が「(x, y) のマス」。board-paint.ts の tileName）
export function tileElement(position: { x: number; y: number }) {
  return document.querySelector(
    `button[aria-label^="(${position.x}, ${position.y}) のマス"]`,
  );
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// カードを from から to へ、弧を描いて飛ばす（配置・交換。game#133）。to は毎フレーム読み直す（カメラが寄る間も動くマスを追う
// ため。CSS の transition では、動いている的へは飛ばせない）。burstMs があれば、着いたところで光になって消える。
// face が無ければ、カードの代わりに光の粒を飛ばす（スペルの効果が名札・マスへ届く。game#131）
export function FlyingCard({
  face,
  from,
  to,
  durationMs,
  burstMs = 0,
  bolt = false,
}: {
  face?: CardFace;
  // 光の粒を、尾を引く大きな光の矢にする（ダメージのスペル。2026-11-22 オーナー「もうちょっと派手に」。game#131）
  bolt?: boolean;
  from: () => CardAnchor | null;
  to: () => CardAnchor | null;
  durationMs: number;
  burstMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const light = face === undefined;
  // 的は描き直しのたびに新しい関数で届くので、最新のものを ref に置き、飛ぶ動きは作られたときに 1 回だけ始める
  // （関数を effect の依存にすると、描き直しのたびに飛び直した）。呼び出し側は出来事ごとの key で作り直す
  const targets = useRef({ from, to });
  useLayoutEffect(() => {
    targets.current = { from, to };
  });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // 飛び始めの位置は 1 回だけ読む（元の手札・立ち絵は、飛び始めると隠れる）
    const origin = targets.current.from();
    if (!origin) {
      element.style.display = "none";
      return;
    }
    const natural = element.offsetWidth || 1;
    const begin = performance.now();
    let frame = 0;
    const place = (at: CardAnchor) => {
      // 光の粒は CSS の大きさのまま飛ばす（幅は使わない）
      const scale = light ? 1 : at.width / natural;
      element.style.transform = `translate(${at.cx - natural / 2}px, ${at.cy - element.offsetHeight / 2}px) scale(${scale})`;
    };
    const step = (now: number) => {
      const t = Math.min(1, (now - begin) / Math.max(durationMs, 1));
      const target = targets.current.to() ?? origin;
      const e = ease(t);
      // 上へ弧を描く（距離に応じて持ち上げる）
      const lift =
        Math.sin(Math.PI * t) *
        Math.min(
          120,
          Math.hypot(target.cx - origin.cx, target.cy - origin.cy) * 0.25,
        );
      place({
        cx: origin.cx + (target.cx - origin.cx) * e,
        cy: origin.cy + (target.cy - origin.cy) * e - lift,
        width: origin.width + (target.width - origin.width) * e,
      });
      if (t < 1) {
        frame = requestAnimationFrame(step);
      } else if (burstMs > 0) {
        element.dataset.burst = "true";
        element.style.setProperty("--burst-ms", `${burstMs}ms`);
      }
    };
    place(origin);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [durationMs, burstMs, light]);
  return (
    <div ref={ref} className={styles.flyingCard} aria-hidden>
      {face ? (
        <Card face={face} size="hand" flippable={false} />
      ) : (
        <div className={bolt ? styles.bolt : styles.spark} />
      )}
    </div>
  );
}

// 引いたカード: 引いた人の名札の横の山札から中央へ飛び、表に返って大きく見せた後、自分なら手札へ、ほかの人ならその人の名札の
// 山札の所へ入る（2026-11-22 オーナー。game#133）。動きは Web Animations で、置き場所（中央）からの差で描く
export function DrawnCard({
  face,
  label,
  from,
  to,
  timing,
}: {
  face: CardFace;
  label: string;
  from: () => Element | null;
  to: () => Element | null;
  timing: { fromMs: number; flipMs: number; shownMs: number; toMs: number };
}) {
  const card = useRef<HTMLDivElement>(null);
  const sleeve = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  const targets = useRef({ from, to });
  useLayoutEffect(() => {
    targets.current = { from, to };
  });
  const { fromMs, flipMs, shownMs, toMs } = timing;
  useLayoutEffect(() => {
    const element = card.current;
    const cover = sleeve.current;
    if (!element || !cover) return;
    const here = anchorOf(element);
    const deck = anchorOf(targets.current.from());
    const animations: Animation[] = [];
    if (here && deck) {
      const offset = (at: CardAnchor) =>
        `translate(${at.cx - here.cx}px, ${at.cy - here.cy}px) scale(${at.width / here.width})`;
      animations.push(
        element.animate([{ transform: offset(deck) }, { transform: "none" }], {
          duration: fromMs,
          easing: "cubic-bezier(0.3, 0.9, 0.4, 1)",
          fill: "backwards",
        }),
      );
      const dest = anchorOf(targets.current.to());
      if (dest) {
        animations.push(
          element.animate(
            [
              { transform: "none", opacity: 1 },
              { transform: offset(dest), opacity: 0.3 },
            ],
            {
              duration: toMs,
              delay: fromMs + flipMs + shownMs,
              easing: "cubic-bezier(0.5, 0, 0.8, 0.4)",
              fill: "forwards",
            },
          ),
        );
      }
    }
    // 表に返す: 横に縮めて伏せ札の覆いを外し、広げ直す
    animations.push(
      element.animate(
        [
          { transform: "scaleX(1)" },
          { transform: "scaleX(0)", offset: 0.5 },
          { transform: "scaleX(1)" },
        ],
        { duration: flipMs, delay: fromMs, composite: "add" },
      ),
      cover.animate(
        [
          { opacity: 1 },
          { opacity: 1, offset: 0.5 },
          { opacity: 0, offset: 0.5 },
          { opacity: 0 },
        ],
        { duration: flipMs, delay: fromMs, fill: "both" },
      ),
    );
    if (note.current) {
      animations.push(
        note.current.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          delay: fromMs + flipMs,
          fill: "backwards",
        }),
      );
    }
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [fromMs, flipMs, shownMs, toMs]);
  return (
    <div className={styles.drawn} aria-live="polite">
      <p ref={note} className={styles.drawnLabel}>
        {label}
      </p>
      <div ref={card} className={styles.drawnCard}>
        <Card face={face} flippable={false} />
        <div ref={sleeve} className={styles.drawnSleeve} aria-hidden>
          <CardSleeve />
        </div>
      </div>
    </div>
  );
}
