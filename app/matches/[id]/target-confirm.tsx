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
}: {
  id: string;
  revision: number;
  view: TargetingView;
  onCancel: () => void;
}) {
  if (view.confirm) {
    const { title, note, options } = view.confirm;
    return (
      <section
        className={`${styles.dialog} ${styles.confirm}`}
        role="dialog"
        aria-label={title}
        data-testid="target-confirm"
      >
        <h2 className={styles.confirmTitle}>{title}</h2>
        {note && <p className={styles.confirmNote}>{note}</p>}
        {/* 選択肢が 2 つ以上（レベルを選ぶ等）なら、選択肢を同じ幅で縦に並べ、やめるは下の行に分ける（横に折り返すと、やめるが
            最後の選択肢の横にはみ出して並びが崩れたため。2026-11-22 オーナー） */}
        <div
          className={styles.confirmActions}
          data-many={options.length > 1 || undefined}
        >
          <div className={styles.confirmOptions}>
            {options.map((option) => {
              const { action, ...values } = option.send;
              return (
                <MatchActionButton
                  key={option.label}
                  action={TARGET_ACTIONS[action]}
                  id={id}
                  revision={revision}
                  values={values}
                >
                  {option.label}
                </MatchActionButton>
              );
            })}
          </div>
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
  if (view.prompt) {
    return (
      <div className={styles.targetPrompt} role="status">
        <span>{view.prompt}</span>
        <button type="button" onClick={onCancel}>
          やめる
        </button>
      </div>
    );
  }
  return null;
}
