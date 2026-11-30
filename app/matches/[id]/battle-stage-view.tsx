"use client";

import {
  type CSSProperties,
  startTransition,
  useEffect,
  useRef,
  useState,
} from "react";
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
  battleTags,
  GAUGE_SCALE,
  type GaugeSegment,
  gaugeScale,
  gaugeSegments,
  gaugeTrack,
  hitPointsBar,
  itemPickNumbers,
  maxHitPoints,
  resultTag,
} from "./battle-stage";
import styles from "./battle-stage.module.css";
import { CountUp } from "./count-up";
import { useMatchAction } from "./match-action";
import type {
  FrameBattle,
  FrameBattleHighlight,
  FrameBattleSide,
  FrameCard,
} from "./match-frame";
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

// AT・HP の棒。尺度の 10 ごとに目盛りを引き、戦闘の前の値と効果で足された分を出どころの色で並べる。HP は受けたダメージの分を
// 後ろから空ける（足された分から先に減る core の決まりと同じ）。長さは CSS の動きで少しずつ変え、増える・減るを見せる
// （2026-11-28 オーナー。game#152）
function Gauge({
  segments,
  current,
  track,
  scale,
  low,
  label,
}: {
  segments: GaugeSegment[];
  current: number;
  // 枠の長さ（値。battle-stage.ts の gaugeTrack）。枠の幅は尺度に対する割合で、区切りと目盛りは枠に対する割合
  track: number;
  scale: number;
  low: boolean;
  label: string;
}) {
  const percent = (value: number) =>
    `${track > 0 ? (Math.max(value, 0) / track) * 100 : 0}%`;
  return (
    <div
      className={styles.gauge}
      role="img"
      aria-label={`${label} ${current}`}
      data-empty={track <= 0 || undefined}
      style={
        {
          width: `${(Math.max(track, 0) / scale) * 100}%`,
          "--tick": percent(10),
        } as CSSProperties
      }
    >
      {segments.map((segment) => (
        <div
          key={segment.key}
          className={styles.gaugeSegment}
          data-kind={segment.kind}
          data-low={(segment.kind === "base" && low) || undefined}
          style={{
            left: percent(segment.from),
            width: percent(Math.min(segment.length, current - segment.from)),
          }}
        />
      ))}
    </div>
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
  settled,
  outcome,
  damage,
  striking,
  highlight,
  scale,
  animate,
}: {
  which: "attacker" | "defender";
  side: FrameBattleSide;
  card: FrameCard | { id: string; name: string; attack: number } | null;
  itemCard: FrameCard | null;
  seat: number;
  owner: string;
  // 戦闘が始まった（アイテムを表に返して効果を当てた）か
  started: boolean;
  // 戦闘の画面を開いた時点で、もうアイテムを返していたか（返す動きを演じ直さず、済んだ形で出す）
  settled: boolean;
  outcome: "win" | "lose" | null;
  damage: number | null;
  // 相手へ攻撃した（相手のダメージが出た）ところ。相手へ踏み込む
  striking: boolean;
  // 直前のイベントで変わった所（その札を光らせる）
  highlight: FrameBattleHighlight | null;
  // 棒の長さの尺度（battle-stage.ts の gaugeScale。4 本の棒で共通）
  scale: number;
  // 数を数え上げ・数え下げるか（演出を省くときは変えた値をすぐ出す）
  animate: boolean;
}) {
  // カードの HP（棒の枠と最大 HP。戦闘の前に減っていれば、減った分を空けて見せる）
  const cardMax = card && "hitPoints" in card ? (card.hitPoints ?? 0) : 0;
  const bar = hitPointsBar(side, cardMax);
  const tags = battleTags(
    side,
    role === "attacker" ? "ATTACKER" : "DEFENDER",
    highlight,
  );
  // アイテムを選び終えた（使う・使わないのどちらでも）。使わないときも伏せ札を重ね、戦闘が始まるまで相手に見分けさせない
  // （駆け引きのため。2026-11-20 オーナー）
  const chosen = side.item !== undefined;
  // 効果の札は、関係する値（AT・HP）の棒の下の行に横に並べる（2026-11-29 オーナー。game#152）
  const tagList = (stat: "attack" | "hitPoints") => (
    <ol className={styles.tags} data-stat={stat}>
      {tags
        .filter((tag) => tag.stat === stat)
        .map((tag) => (
          <li
            key={tag.key}
            className={`${styles.tag} ${tag.kind === "state" ? styles.stateTag : ""}`}
            data-latest={tag.latest || undefined}
            data-nullified={tag.nullified || undefined}
          >
            {tag.nullified ? (
              // 無効にされた札は 3 つのかけらに割って飛び散らせる（1 つ目だけが大きさを決め、ほかは重ねる）
              [0, 1, 2].map((shard) => (
                <span
                  key={shard}
                  className={styles.shard}
                  data-shard={shard}
                  aria-hidden={shard > 0 || undefined}
                >
                  <span className={styles.tagText}>{tag.text}</span>
                </span>
              ))
            ) : (
              <>
                <span className={styles.tagText}>{tag.text}</span>
              </>
            )}
          </li>
        ))}
    </ol>
  );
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
        {side.item === null && started && !settled && (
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
            data-settled={settled || undefined}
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
          <CountUp value={side.current.attack} animate={animate} />
        </div>
        <Gauge
          segments={gaugeSegments(side, "attack")}
          current={side.current.attack}
          track={gaugeTrack(side, "attack")}
          scale={scale}
          low={false}
          label="AT"
        />
        {tagList("attack")}
        <div className={styles.hp} data-testid={`battle-${role}-hit-points`}>
          <small>HP</small>
          <CountUp value={side.current.hitPoints} animate={animate} />
          {/* 最大 HP は棒の枠で見せる（戦闘の画面の値の欄では出さない。game#152） */}
          <span className={styles.hpMax}>
            {" "}
            /{" "}
            <CountUp
              value={Math.max(
                side.current.hitPoints,
                maxHitPoints(side, cardMax),
              )}
              animate={animate}
            />
          </span>
        </div>
        <Gauge
          segments={gaugeSegments(side, "hitPoints")}
          current={side.current.hitPoints}
          track={gaugeTrack(side, "hitPoints", cardMax)}
          scale={scale}
          low={bar.low}
          label="HP"
        />
        {tagList("hitPoints")}
        {/* 出したアイテムは効果の札と分け、番号の無い行で札の上に出す（札と同じ見た目で最後に並べると、3 つ目の効果にも、
            最初に当たったものにも見えた。2026-11-28 オーナー。game#152） */}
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
  revealMs,
  mergeMs = 600,
  animate = true,
  revealingDefender = false,
  prelude = null,
  striker = null,
  gaugeMax = GAUGE_SCALE,
}: {
  battle: FrameBattle;
  scene: keyof typeof BATTLE_SCENE_LABELS;
  cards: BattleCards;
  // アイテムを表に返す動きの長さ（match-screen.ts の BATTLE_ITEM_REVEAL_MS に速さの倍率を掛けた値。再生の待ちと合わせる）
  revealMs: number;
  // アイテムのカードをクリーチャーの裏へ重ねて片付ける動きの長さ（BATTLE_ITEM_MERGE_MS に速さの倍率を掛けた値）
  mergeMs?: number;
  // 数を数え上げ・数え下げるか（演出を省くときは false）
  animate?: boolean;
  // 守る側のアイテムを表に返している間（守る側の最初の出来事の前の段 reveal。match-screen.ts の beforeStages）
  revealingDefender?: boolean;
  // 最初の攻撃の前の段（merge: アイテムのカードをクリーチャーの裏へ重ねて片付ける、close: 攻撃の場面へ寄る）
  prelude?: "merge" | "close" | null;
  // 攻撃の場面で手前に出す側
  striker?: "ATTACKER" | "DEFENDER" | null;
  // 棒の尺度の上限（演出の一覧の場面のページが変えて見比べる）
  gaugeMax?: number;
}) {
  const cardMaxOf = (card: BattleCards["attacker"] | null) =>
    card && "hitPoints" in card ? (card.hitPoints ?? 0) : 0;
  const scale = gaugeScale(
    battle,
    {
      attacker: cardMaxOf(cards.attacker),
      defender: cardMaxOf(cards.defender),
    },
    gaugeMax,
  );
  const started =
    scene === "firstStrike" || scene === "secondStrike" || scene === "result";
  const attackerStarted = started && battle.attacker.revealed;
  const defenderStarted =
    started && (battle.defender.revealed || revealingDefender);
  // 戦闘の途中で開いたとき（演出の一覧の見本・対戦の画面を開き直したとき）は、開いた時点で済んでいること（返したアイテム・直前の
  // 出来事の光とダメージの数）を演じ直さない。演じ直すと、攻める側のアイテムを守る側と同時に返したように見えた（2026-11-29 オーナー）
  const [atMount] = useState(() => ({
    attacker: attackerStarted,
    defender: defenderStarted,
    highlight: battle.highlight,
  }));
  const highlight =
    battle.highlight === atMount.highlight ? null : battle.highlight;
  const focus =
    prelude !== null || battle.strikes > 0 || battle.result !== null || !started
      ? null
      : revealingDefender
        ? "defender"
        : highlight && "side" in highlight
          ? highlight.side === "ATTACKER"
            ? "attacker"
            : "defender"
          : battle.defender.revealed
            ? null
            : "attacker";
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
        // 見せる場面（2026-11-29 オーナー。game#152）: 選ぶ（引いた画で手札の場所をあける）→ アイテム（クリーチャーとアイテムに寄る）→
        // 攻撃（アイテムを片付けてクリーチャーをさらに大きく）
        data-mode={
          scene === "attackerItem" || scene === "defenderItem"
            ? "choose"
            : prelude === "merge"
              ? "merge"
              : battle.result === null && battle.strikes === 0 && !prelude
                ? "items"
                : "strike"
        }
        // 効果を当てている側（カードを正面に向けて注目させる。2026-11-29 オーナー）
        data-focus={focus ?? undefined}
        // 攻撃する側が決まっていない間（最後の攻撃の後の結果など）は、どちらも手前に出さない
        data-striker={
          striker === null
            ? undefined
            : striker === "DEFENDER"
              ? "defender"
              : "attacker"
        }
        style={
          {
            "--item-reveal-ms": `${revealMs}ms`,
            "--item-merge-ms": `${mergeMs}ms`,
          } as CSSProperties
        }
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
          started={attackerStarted}
          settled={atMount.attacker}
          outcome={outcomeOf("attacker")}
          damage={damageOf("ATTACKER", battle.attacker)}
          striking={damageOf("DEFENDER", battle.defender) !== null}
          highlight={highlight}
          scale={scale}
          animate={animate}
        />
        <span className={styles.vs} aria-hidden>
          vs
        </span>
        {/* 両側の値の欄の真ん中に、AT・HP の表記を 1 つだけ出す（数は外側の端、棒は真ん中から端へ。2026-11-29 オーナー） */}
        <span className={styles.statLabels} aria-hidden>
          <span>AT</span>
          <span>HP</span>
        </span>
        <Side
          which="defender"
          side={battle.defender}
          card={cards.defender}
          itemCard={cards.defenderItem ?? null}
          seat={cards.defenderSeat}
          owner={cards.defenderOwner}
          started={defenderStarted}
          settled={atMount.defender}
          outcome={outcomeOf("defender")}
          damage={damageOf("DEFENDER", battle.defender)}
          striking={damageOf("ATTACKER", battle.attacker) !== null}
          highlight={highlight}
          scale={scale}
          animate={animate}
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
