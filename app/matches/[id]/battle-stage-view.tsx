"use client";

import { type CSSProperties, startTransition, useEffect, useRef } from "react";
import { participantColor } from "../../boards/board-paint";
import { Card, CardSleeve } from "../../cards/card";
import { type CardFace, cardFace } from "../../cards/card-face";
import { BATTLE_SCENE_LABELS } from "../../messages";
import {
  attackMatchTerritory,
  defendMatchTerritory,
  useMatchCreatureAsItem,
} from "./actions";
import {
  hitPointsBar,
  itemPickNumbers,
  maxHitPoints,
  modifierTag,
  resultTag,
  stateTag,
} from "./battle-stage";
import styles from "./battle-stage.module.css";
import type {
  FrameBattle,
  FrameBattleSide,
  FrameCard,
} from "./debug/match-frame";
import { useMatchAction } from "./match-action";
import { frameCardInput } from "./match-screen";

export type BattleCards = {
  attacker: FrameCard;
  // 守る側は領地のクリーチャー（game#129 からフレームがカードの性能すべてを持つ）
  defender: FrameCard | null;
  attackerSeat: number;
  defenderSeat: number;
  attackerOwner: string;
  defenderOwner: string;
  // 使ったアイテム（援護のクリーチャーを含む）のカード。戦闘のフレームは名前しか持たないので、使った出来事のカードを画面が控えて渡す
  attackerItem?: FrameCard | null;
  defenderItem?: FrameCard | null;
};

// 領地のクリーチャーは名前と AT だけを持つので、希少度と属性の無い表にする（属性の色の代わりに land-neutral の地）
function faceOf(
  card: FrameCard | { id: string; name: string; attack: number },
): CardFace {
  if ("rarity" in card) return cardFace(frameCardInput(card));
  return {
    name: card.name,
    rarity: "",
    kind: "creature",
    art: "creature",
    kindLabel: "クリーチャー",
    elements: [],
    cost: { magic: 0 },
    stats: null,
    abilities: [],
    limits: [],
    ariaLabel: card.name,
  };
}

function Base({ seat }: { seat: number }) {
  const color = participantColor(seat);
  return (
    <svg className={styles.base} viewBox="0 0 160 40" aria-hidden="true">
      <path
        d="M80 8 156 22 80 36 4 22z"
        fill={`color-mix(in srgb, ${color} 62%, var(--ink))`}
        transform="translate(0 3)"
      />
      <path d="M80 6 156 20 80 34 4 20z" fill={color} />
    </svg>
  );
}

function Side({
  which: role,
  side,
  card,
  itemCard,
  seat,
  owner,
  started,
  outcome,
  damage,
  striking,
}: {
  which: "attacker" | "defender";
  side: FrameBattleSide;
  card: FrameCard | { id: string; name: string; attack: number } | null;
  itemCard: FrameCard | null;
  seat: number;
  owner: string;
  // 戦闘が始まった（アイテムを表に返して効果を当てた）か
  started: boolean;
  outcome: "win" | "lose" | null;
  damage: number | null;
  // 相手へ攻撃した（相手のダメージが出た）ところ。相手へ踏み込む
  striking: boolean;
}) {
  const bar = hitPointsBar(side);
  // アイテムを選び終えた（使う・使わないのどちらでも）。使わないときも伏せ札を重ね、戦闘が始まるまで相手に見分けさせない
  // （駆け引きのため。2026-11-20 オーナー）
  const chosen = side.item !== undefined;
  return (
    <div
      className={styles.side}
      data-side={role}
      data-outcome={outcome ?? undefined}
      data-striking={striking || undefined}
      data-testid={`battle-${role}`}
    >
      <div className={styles.cardWrap}>
        {/* 選んだアイテムは、戦闘が始まるまで伏せ札の覆いでクリーチャーの後ろに重ねる（中身を相手に見せない）。使わないときも同じ */}
        {chosen && !started && (
          <div className={styles.behind}>
            <CardSleeve label="伏せたアイテム" />
          </div>
        )}
        {/* 使ったアイテム: 持ち上げてクリーチャーの前へ出し、表に返して honey の光を広げ、表のまま後ろへ戻す。
            裏は伏せ札の覆い、表はアイテムのカード（使った出来事のカード）。控えが無いとき（開いた時点で戦闘の途中）は名前の紙で見せる */}
        {/* 使わなかった: 伏せ札を前へ出して返し、「アイテムなし」を見せて落とす */}
        {side.item === null && started && (
          <div
            className={styles.usedCard}
            data-face="card"
            data-empty="true"
            aria-hidden
          >
            <div className={`${styles.usedFront} ${styles.noItem}`}>
              <span>アイテムなし</span>
            </div>
            <div className={styles.usedBack}>
              <CardSleeve label="伏せたアイテム" />
            </div>
          </div>
        )}
        {side.item && started && (
          <div
            className={styles.usedCard}
            data-face={itemCard ? "card" : undefined}
            aria-hidden
          >
            {itemCard ? (
              <>
                <div className={styles.usedFront}>
                  <Card face={faceOf(itemCard)} flippable={false} />
                </div>
                <div className={styles.usedBack}>
                  <CardSleeve label={side.item} />
                </div>
              </>
            ) : (
              <span>{side.item}</span>
            )}
          </div>
        )}
        <div className={styles.front}>
          {card ? (
            <Card face={faceOf(card)} flippable={false} />
          ) : (
            <CardSleeve label={side.name} />
          )}
        </div>
        <Base seat={seat} />
        {damage !== null && (
          <span key={damage} className={styles.damage} aria-hidden>
            −{damage}
          </span>
        )}
      </div>
      <div className={styles.panel}>
        <div className={styles.owner}>
          <span
            className={styles.dot}
            style={{ background: participantColor(seat) }}
          />
          {role === "attacker" ? "攻める側" : "守る側"}・{owner}
        </div>
        <div className={styles.at} data-testid={`battle-${role}-attack`}>
          <small>AT</small>
          {side.current.attack}
        </div>
        <div className={styles.hp} data-testid={`battle-${role}-hit-points`}>
          <small>HP</small>
          {side.current.hitPoints} /{" "}
          {Math.max(side.current.hitPoints, maxHitPoints(side))}
        </div>
        <div className={styles.bar}>
          <div
            className={styles.barFill}
            data-low={bar.low}
            style={{ width: `${bar.ratio * 100}%` }}
          />
        </div>
        <div className={styles.tags}>
          {side.modifiers.map((modifier, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 増減は当てた順に積み、同じ出どころが重なることがある
            <span key={index} className={styles.tag}>
              {modifierTag(modifier)}
            </span>
          ))}
          {side.states.map((state) => (
            <span key={state} className={`${styles.tag} ${styles.stateTag}`}>
              {stateTag(state)}
            </span>
          ))}
        </div>
        <div className={styles.item}>
          {!chosen ? (
            "アイテム: 選んでいます"
          ) : !started ? (
            "アイテム: 伏せて置いた"
          ) : side.item === null ? (
            "アイテム: なし"
          ) : (
            <span className={styles.itemUsed}>アイテム「{side.item}」</span>
          )}
        </div>
      </div>
    </div>
  );
}

// 戦闘の画面（デザインシステムの MatchScreenBattle）。盤面を暗くしてぼかし、攻める側と守る側のカードを左右に、持ち主の席の色の
// 台座の上に並べる。値（AT・HP・増減・得た状態・受けたダメージ・結果）は再生のフレームの戦闘の値のまま描き、計算しない
export function BattleStageView({
  battle,
  scene,
  cards,
  compact = false,
  revealMs,
}: {
  battle: FrameBattle;
  scene: keyof typeof BATTLE_SCENE_LABELS;
  cards: BattleCards;
  // アイテムを選ぶ手札と欄が下に出ている間は、カードを少し小さくする
  compact?: boolean;
  // アイテムを表に返す動きの長さ（match-screen.ts の BATTLE_ITEM_REVEAL_MS に速さの倍率を掛けた値。再生の待ちと合わせる）
  revealMs: number;
}) {
  const started =
    scene === "firstStrike" || scene === "secondStrike" || scene === "result";
  const highlight = battle.highlight;
  const damageOf = (role: "ATTACKER" | "DEFENDER", side: FrameBattleSide) =>
    highlight &&
    "side" in highlight &&
    highlight.side === role &&
    highlight.part === "damage"
      ? (side.damages[highlight.index] ?? null)
      : null;
  const outcomeOf = (role: "attacker" | "defender") =>
    battle.result === null
      ? null
      : (battle.result === "conquered") === (role === "attacker")
        ? "win"
        : "lose";
  return (
    <>
      <div className={styles.scrim} aria-hidden />
      <section
        className={styles.stage}
        aria-label="戦闘"
        data-testid="battle-stage"
        data-scene={scene}
        data-compact={compact}
        style={{ "--item-reveal-ms": `${revealMs}ms` } as CSSProperties}
      >
        <p
          className={styles.scene}
          aria-live="polite"
          data-testid="battle-scene"
        >
          {BATTLE_SCENE_LABELS[scene]}
        </p>
        <Side
          which="attacker"
          side={battle.attacker}
          card={cards.attacker}
          itemCard={cards.attackerItem ?? null}
          seat={cards.attackerSeat}
          owner={cards.attackerOwner}
          started={started}
          outcome={outcomeOf("attacker")}
          damage={damageOf("ATTACKER", battle.attacker)}
          striking={damageOf("DEFENDER", battle.defender) !== null}
        />
        <span className={styles.vs} aria-hidden>
          vs
        </span>
        <Side
          which="defender"
          side={battle.defender}
          card={cards.defender}
          itemCard={cards.defenderItem ?? null}
          seat={cards.defenderSeat}
          owner={cards.defenderOwner}
          started={started}
          outcome={outcomeOf("defender")}
          damage={damageOf("DEFENDER", battle.defender)}
          striking={damageOf("ATTACKER", battle.attacker) !== null}
        />
        {battle.result && (
          <p className={styles.result} data-testid="battle-result">
            {resultTag(battle.result)}
          </p>
        )}
      </section>
    </>
  );
}

// 戦闘のアイテムを番号で選ぶ欄（選ぶ人の画面だけ）。手札の上の番号のキー（1〜9）を押すと、すぐそのアイテムで決め、0 のキーで
// 「使わない」にする（2026-11-20 オーナー）。マウスや指でも選べるよう、番号のボタンも置く。0 は盤面の「全体を表示」のキーでもあるので、
// 選んでいる間は先に受け取って盤面へ渡さない。
// どれを選んだかを相手に知られないよう、手札も欄も光らせない（デザインシステムの MatchScreen「戦闘のアイテム選び」）
export function BattleItemPicker({
  id,
  revision,
  attacking,
  itemChoices,
  creatureAsItemChoices,
  withItem,
  withoutItem,
}: {
  id: string;
  revision: number;
  attacking: boolean;
  itemChoices: number[];
  creatureAsItemChoices: number[];
  withItem: boolean;
  withoutItem: boolean;
}) {
  const action = attacking ? attackMatchTerritory : defendMatchTerritory;
  const [itemState, sendItem, itemPending] = useMatchAction(action);
  const [creatureState, sendCreature, creaturePending] = useMatchAction(
    useMatchCreatureAsItem,
  );
  const pending = itemPending || creaturePending;
  const numbers = itemPickNumbers(
    withItem ? itemChoices : [],
    creatureAsItemChoices,
  );

  function choose(number: number | null) {
    if (pending) return;
    const choice =
      number === null
        ? null
        : numbers.find((candidate) => candidate.number === number);
    if (number !== null && !choice) return;
    const form = new FormData();
    form.set("id", id);
    form.set("revision", String(revision));
    startTransition(() => {
      if (choice?.asCreature) {
        form.set("handIndex", String(choice.handIndex));
        sendCreature(form);
      } else {
        if (choice) form.set("itemHandIndex", String(choice.handIndex));
        sendItem(form);
      }
    });
  }

  // 番号のキーで決める。入力欄の中と修飾キーつきでは効かない（盤面のキーと同じ扱い）
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const withoutRef = useRef(withoutItem);
  withoutRef.current = withoutItem;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === "0" && withoutRef.current) {
        event.preventDefault();
        // 盤面の「全体を表示」（0 のキー）に渡さない。window の同じ段の listener より先に動くよう capture で受ける
        event.stopImmediatePropagation();
        chooseRef.current(null);
        return;
      }
      if (!/^[1-9]$/.test(event.key)) return;
      event.preventDefault();
      chooseRef.current(Number(event.key));
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  const error = itemState.error ?? creatureState.error;
  return (
    <section className={styles.picker} aria-label="アイテムを選ぶ">
      <span>使うカードの番号のキーを押す</span>
      {numbers.map((choice) => (
        <button
          key={choice.number}
          type="button"
          disabled={pending}
          aria-keyshortcuts={String(choice.number)}
          onClick={() => choose(choice.number)}
        >
          {choice.number}
        </button>
      ))}
      {withoutItem && (
        <button
          type="button"
          disabled={pending}
          aria-keyshortcuts="0"
          onClick={() => choose(null)}
        >
          0 使わない
        </button>
      )}
      {error && <span role="alert">{error}</span>}
    </section>
  );
}
