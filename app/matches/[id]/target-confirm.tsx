"use client";

import type { ComponentProps } from "react";
import {
  changeMatchLandElement,
  chooseMatchPath,
  discardMatchCard,
  drawMatchCard,
  endMatchTurn,
  exchangeMatchCreature,
  invadeMatchTerritory,
  levelUpMatchLand,
  moveMatchCreature,
  payMatchToll,
  placeMatchCreature,
  relinquishMatchTerritory,
  rollMatchDice,
  useMatchSpell,
} from "./actions";
import { MatchActionButton } from "./match-action-button";
import styles from "./match-screen.module.css";
import type { TargetingView, TargetSend } from "./targeting";

export const TARGET_ACTIONS: Record<
  TargetSend["action"],
  ComponentProps<typeof MatchActionButton>["action"]
> = {
  place: placeMatchCreature,
  invade: invadeMatchTerritory,
  discard: discardMatchCard,
  spell: useMatchSpell,
  path: chooseMatchPath,
  relinquish: relinquishMatchTerritory,
  levelUp: levelUpMatchLand,
  elementChange: changeMatchLandElement,
  exchange: exchangeMatchCreature,
  move: moveMatchCreature,
  draw: drawMatchCard,
  roll: rollMatchDice,
  payToll: payMatchToll,
  endTurn: endMatchTurn,
};

// 盤面のマス・手札・行動カードを押して選んだものを、画面の中央で確かめて決める（2026-11-22 オーナー。game#127）。
// 次に何を選ぶかの案内（交換の手札・移動の行き先・スペルや領地コマンドの対象）は、確認の代わりに上に小さく出す
export function TargetConfirm({
  id,
  revision,
  view,
  onCancel,
  onBack,
  onCourse,
  onSent,
}: {
  id: string;
  revision: number;
  view: TargetingView;
  onCancel: () => void;
  // コースを狭めるのに押したマスを、最後のものから外す（view.canStepBack のときだけ出す）
  onBack: () => void;
  // コースを前（-1）・次（+1）へ切り替える
  onCourse: (delta: number) => void;
  // 決めるボタンを押したとき（送る前）
  onSent?: () => void;
}) {
  if (view.confirm) {
    const { title, note, options, courses } = view.confirm;
    return (
      <section
        className={`${styles.dialog} ${styles.confirm}`}
        role="dialog"
        aria-label={title}
        data-testid="target-confirm"
      >
        <h2 className={styles.confirmTitle}>{title}</h2>
        {note && <p className={styles.confirmNote}>{note}</p>}
        {courses && (
          // 通るマスでは狭められないコース（四角を回る向きだけが違う）を切り替える。表示しているコースは盤面に矢印で描く
          // （2026-11-24 オーナー。core#204）
          <div className={styles.courseSwitch}>
            <button type="button" onClick={() => onCourse(-1)}>
              ‹ 前
            </button>
            <span aria-live="polite">
              ルート {courses.index + 1} / {courses.count}
            </span>
            <button type="button" onClick={() => onCourse(1)}>
              次 ›
            </button>
          </div>
        )}
        {/* 選択肢が 2 つ以上（レベルを選ぶ等）なら、選択肢を同じ幅で縦に並べ、やめるは下の行に分ける（横に折り返すと、やめるが
            最後の選択肢の横にはみ出して並びが崩れたため。2026-11-22 オーナー） */}
        <div
          className={styles.confirmActions}
          data-many={options.length > 1 || undefined}
        >
          <div className={styles.confirmOptions}>
            {/* 選択肢は確認を出すたびに作り直す決まった並びなので、並びの番号で見分ける（名前は同じものが並びうる） */}
            {options.map((option, index) => {
              const { action, ...values } = option.send;
              return (
                <MatchActionButton
                  // biome-ignore lint/suspicious/noArrayIndexKey: 並べ替え・途中の追加が無い
                  key={index}
                  action={TARGET_ACTIONS[action]}
                  id={id}
                  revision={revision}
                  values={formValues(values)}
                  onSubmit={onSent}
                >
                  {option.label}
                </MatchActionButton>
              );
            })}
          </div>
          {view.canStepBack && (
            <button
              type="button"
              className={styles.confirmCancel}
              onClick={onBack}
            >
              1 つ戻る
            </button>
          )}
          <button
            type="button"
            className={styles.confirmCancel}
            onClick={onCancel}
          >
            やめる
          </button>
        </div>
      </section>
    );
  }
  return null;
}

// フォームで送る値。位置の並び（分かれ道の path）は JSON の文字列にする
function formValues(
  values: Record<string, unknown>,
): Record<string, number | string> {
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === "number" || typeof value === "string"
        ? value
        : JSON.stringify(value),
    ]),
  );
}
