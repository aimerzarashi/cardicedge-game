"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { CreatureElement } from "@/graphql/graphql";
import styles from "./card.module.css";
import { type CardArt, type CardFace, handJitter } from "./card-face";

const ELEMENT_COLORS: Record<CreatureElement, string> = {
  FIRE: "var(--land-fire)",
  EARTH: "var(--land-earth)",
  WATER: "var(--land-water)",
  WIND: "var(--land-wind)",
  NEUTRAL: "var(--land-neutral)",
};

// 種類の行のひし形は火・地・水・風の順に並べる（デザインシステムの Card）
const ELEMENT_ORDER: CreatureElement[] = [
  "FIRE",
  "EARTH",
  "WATER",
  "WIND",
  "NEUTRAL",
];

// 絵が入るまでの仮の影絵。クリーチャー・スペルはデザインシステムの Card の見本と同じ形。武器は、見本の細い線の剣では
// 武器に見えにくかったため、刃・つば・柄・柄頭のある剣に描き直した（2026-11-20 オーナー）。防具（盾）と巻物は足した形
const SILHOUETTES: Record<CardArt, string> = {
  creature:
    "M30 70c-6-10-4-24 6-30l-4-14 12 8c6-3 14-3 20 0l12-8-4 14c10 6 12 20 6 30z",
  weapon:
    "M50 3 56 12V47H44V12zM50 14V45M32 47H68a3 3 0 0 1 0 6H32a3 3 0 0 1 0-6zM46 53h8v14h-8zM50 67a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z",
  armor: "M50 8 76 18c0 28-10 44-26 54-16-10-26-26-26-54zM50 20v42M36 34h28",
  scroll:
    "M30 14h42a8 8 0 0 1 0 16h-4v30a8 8 0 0 1-8 8H28a8 8 0 0 1 0-16h4V22a8 8 0 0 1 8-8zM42 32h18M42 42h18M42 52h10",
  spell:
    "M50 14a26 26 0 1 1 0 52 26 26 0 0 1 0-52zM50 26l4 10 10 4-10 4-4 10-4-10-10-4 10-4z",
};

function artBackground(face: CardFace): string {
  if (face.kind === "item") return "var(--card-item)";
  if (face.kind === "spell") return "var(--tile-facility)";
  const colors = face.elements.map((e) => ELEMENT_COLORS[e]);
  if (colors.length <= 1) return colors[0] ?? "var(--land-neutral)";
  // 複数の属性は斜めに分けて塗る
  const step = 100 / colors.length;
  return `linear-gradient(135deg, ${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
}

export function RarityTag({ rarity }: { rarity: string }) {
  return (
    <span className={styles.rarity} data-rarity={rarity}>
      {rarity}
    </span>
  );
}

function Diamond({ element }: { element: CreatureElement }) {
  return (
    <svg className={styles.diamond} viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M7 1.2 12.8 7 7 12.8 1.2 7z"
        style={{ fill: ELEMENT_COLORS[element] }}
      />
    </svg>
  );
}

function HandMark() {
  return (
    <svg className={styles.handMark} viewBox="0 0 11 15" aria-hidden="true">
      <rect
        className={styles.body}
        x=".8"
        y=".8"
        width="9.4"
        height="13.4"
        rx="2"
      />
      <rect
        className={styles.frame}
        x="2.6"
        y="2.6"
        width="5.8"
        height="9.8"
        rx="1"
      />
    </svg>
  );
}

function LandMark({ element }: { element: CreatureElement }) {
  const color = ELEMENT_COLORS[element];
  return (
    <svg className={styles.landMark} viewBox="0 0 17 14" aria-hidden="true">
      <path
        d="M1 5.5 8.5 9.5 16 5.5V8.5L8.5 12.5 1 8.5z"
        style={{ fill: `color-mix(in srgb, ${color} 62%, var(--ink))` }}
      />
      <path d="M8.5 1.5 16 5.5 8.5 9.5 1 5.5z" style={{ fill: color }} />
    </svg>
  );
}

// コストの帯。魔力 ＋ 手札の小さなカード ＋ 領地の厚みのある板。いまの core は魔力だけなので、手札と領地は値が来たら渡す
export function CostBand({
  magic,
  hand = 0,
  lands = [],
}: {
  magic: number;
  hand?: number;
  lands?: { element: CreatureElement; count: number }[];
}) {
  // 要らない項目は「＋」ごと出さない
  const plus = (
    <span className={styles.plus} aria-hidden="true">
      ＋
    </span>
  );
  return (
    <div className={styles.cost}>
      <span className={styles.costLabel}>コスト</span>
      <span className={styles.magic}>{magic}</span>
      {hand > 0 && (
        <>
          {plus}
          <span className={styles.marks}>
            {Array.from({ length: hand }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 同じ記号を数だけ並べる
              <HandMark key={i} />
            ))}
          </span>
        </>
      )}
      {lands.length > 0 && (
        <>
          {plus}
          <span className={styles.marks}>
            {lands.flatMap(({ element, count }) =>
              Array.from({ length: count }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 同じ記号を数だけ並べる
                <LandMark key={`${element}-${i}`} element={element} />
              )),
            )}
          </span>
        </>
      )}
    </div>
  );
}

function Front({ face }: { face: CardFace }) {
  return (
    <div className={`${styles.face} ${styles.front}`}>
      <div className={styles.art} style={{ background: artBackground(face) }} />
      <svg
        className={styles.silhouette}
        viewBox="0 0 100 80"
        aria-hidden="true"
      >
        <path d={SILHOUETTES[face.art]} />
      </svg>
      {face.rarity && <RarityTag rarity={face.rarity} />}
      <div className={styles.namebar}>{face.name}</div>
    </div>
  );
}

function Back({ face }: { face: CardFace }) {
  const elements = ELEMENT_ORDER.filter((e) => face.elements.includes(e));
  return (
    <div className={`${styles.face} ${styles.back}`}>
      <div className={styles.head}>
        <span className={styles.backName}>{face.name}</span>
        <RarityTag rarity={face.rarity} />
      </div>
      <div className={styles.kind}>
        {face.kindLabel}
        {elements.length > 0 && (
          <span className={styles.marks}>
            {elements.map((e) => (
              <Diamond key={e} element={e} />
            ))}
          </span>
        )}
      </div>
      <CostBand magic={face.cost.magic} />
      {face.stats && (
        <div className={styles.stats}>
          <span className={styles.attack}>AT {face.stats.attack}</span>
          <span className={styles.hitPoints}>HP {face.stats.hitPoints}</span>
        </div>
      )}
      <div className={styles.abilities}>
        {face.abilities.map((a, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 能力は core が並べた順で、同じ効果が重なることがある
          <div key={i}>
            {a.name && <b>{a.name}</b>}
            {a.name && a.text && "　"}
            {a.text}
          </div>
        ))}
      </div>
      {face.limits.length > 0 && (
        <div className={styles.limits}>{face.limits.join("／")}</div>
      )}
    </div>
  );
}

// 表と裏のあるカード。flippable なら押すと裏返る（Y 軸、320ms）。裏の中身は aria-label に文字で書く（記号に文字が無いため）
export function Card({
  face,
  size = "detail",
  initialSide = "front",
  flippable = true,
}: {
  face: CardFace;
  size?: "detail" | "hand";
  initialSide?: "front" | "back";
  flippable?: boolean;
}) {
  const [side, setSide] = useState(initialSide);
  const inner = (
    <div className={styles.inner}>
      <Front face={face} />
      <Back face={face} />
    </div>
  );
  if (!flippable) {
    return (
      <div
        className={styles.card}
        data-size={size}
        data-side={side}
        role="img"
        aria-label={face.ariaLabel}
      >
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={styles.card}
      data-size={size}
      data-side={side}
      aria-label={`${face.ariaLabel}。押すと${side === "front" ? "裏" : "表"}を見せる`}
      aria-pressed={side === "back"}
      onClick={() => setSide(side === "front" ? "back" : "front")}
    >
      {inner}
    </button>
  );
}

// 伏せ札の覆い（相手に中身を見せずに置くとき）。表も性能の面も見せない
export function CardSleeve({
  size = "detail",
  label = "伏せたカード",
}: {
  size?: "detail" | "hand";
  label?: string;
}) {
  return (
    <div className={styles.card} data-size={size} role="img" aria-label={label}>
      <div className={styles.inner}>
        <div className={`${styles.face} ${styles.sleeve}`} />
      </div>
    </div>
  );
}

// leaving は捨てる手札（落ちて消える。game#152）
export type HandCardState =
  | "none"
  | "selectable"
  | "selected"
  | "disabled"
  | "leaving";

// 行動カードの記号（インクの線。viewBox 0 0 100 80）
const ACTION_ICONS = {
  roll: "M32 16h36v36H32z M42 26h.1 M58 26h.1 M50 34h.1 M42 42h.1 M58 42h.1",
  place: "M36 12h28v40H36z M50 56v12 M42 62l8 8 8-8",
  invade: "M24 60l40-40 M56 20h8v8 M30 46l8 8 M22 66l8-8",
  payToll: "M50 14a20 20 0 1 0 .1 0 M50 24v20 M42 30h16",
  levelUp: "M22 58h40 M22 48h40 M22 38h40 M78 58V18 M70 26l8-8 8 8",
  exchange: "M22 30h50 M64 22l8 8-8 8 M78 50H28 M36 42l-8 8 8 8",
  elementChange: "M50 12l22 22-22 22-22-22z M40 34h20 M50 24v20",
  move: "M18 40h58 M66 30l10 10-10 10",
  endTurn:
    "M36 14h28 M36 62h28 M38 14c0 16 24 16 24 24s-24 8-24 24 M62 14c0 16-24 16-24 24s24 8 24 24",
  cancel: "M34 22l32 32 M66 22L34 54",
} as const;

export type ActionCardIcon = keyof typeof ACTION_ICONS;

// 行動カード（対戦の手前の並びで、手札と同じ大きさで選ぶ行動。2026-11-22 オーナー。game#127）。手札と同じ並び・光り方で、
// 面は絵の代わりに、紙の粒の地にインクの二重線の枠、上に honey の丸に入れた記号、下半分に大きな名前を描く（クリーチャー等の
// カードと見分けるため。名札の枠に入れると長い名前が切れて読めず、真っ白な地では見づらかった。2026-11-22 オーナー）
export function ActionCards<Key extends ActionCardIcon>({
  cards,
  label = "行動",
  onSelect,
  onPoint,
  onPointLeave,
  collapsedTo,
  enter,
}: {
  cards: { key: Key; name: string; state?: HandCardState }[];
  label?: string;
  onSelect?: (key: Key) => void;
  // カーソルを合わせた・外した（何をするかは使う側が決める）
  onPoint?: (key: Key) => void;
  onPointLeave?: () => void;
  // 選んだカード。渡すと、ほかのカードをこのカードの裏に束ねて隠す（押せない・読み上げない。2026-11-23 オーナー。game#145）
  collapsedTo?: Key;
  // 出てきたときに横から滑り込ませる（束ねたメニューの隣に出す「やめる」用）
  enter?: boolean;
}) {
  const list = useRef<HTMLUListElement>(null);
  const placed = useRef<{ collapsedTo?: Key; at: Map<string, DOMPoint> }>({
    collapsedTo,
    at: new Map(),
  });
  // 束ねる・広げるのを、元の位置から滑らせて見せる（2026-11-23 オーナー。game#145）。束ねたカードは絶対配置に変わり CSS の
  // transition では位置を補えないため、前の位置との差を translate で打ち消してから 0 へ戻す（FLIP）。位置は transform を
  // 含まない offsetLeft・offsetTop で測る（持ち上げ・傾きの途中の値を拾わないため）
  useLayoutEffect(() => {
    const ul = list.current;
    if (ul === null) return;
    const box = ul.getBoundingClientRect();
    const at = new Map<string, DOMPoint>();
    for (const li of ul.querySelectorAll<HTMLLIElement>(":scope > li")) {
      at.set(
        li.dataset.key ?? "",
        new DOMPoint(box.left + li.offsetLeft, box.top + li.offsetTop),
      );
    }
    const before = placed.current;
    placed.current = { collapsedTo, at };
    if (before.collapsedTo === collapsedTo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const li of ul.querySelectorAll<HTMLLIElement>(":scope > li")) {
      const from = before.at.get(li.dataset.key ?? "");
      const to = at.get(li.dataset.key ?? "");
      if (from === undefined || to === undefined) continue;
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      if (dx === 0 && dy === 0) continue;
      li.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], {
        duration: 240,
        easing: "ease-out",
      });
    }
  });
  let behind = 0;
  return (
    <ul
      ref={list}
      className={`${styles.hand} ${styles.actionHand}`}
      aria-label={label}
      data-collapsed={collapsedTo !== undefined || undefined}
      data-enter={enter || undefined}
    >
      {cards.map((card, index) => {
        const state = card.state ?? "none";
        // 手札と同じく、決まった並びで傾きと上下を少しずつばらつかせる（2026-11-22 オーナー）
        const { tilt, lift } = handJitter(index);
        const stacked = collapsedTo !== undefined && card.key !== collapsedTo;
        const depth = stacked ? ++behind : 0;
        return (
          <li
            key={card.key}
            className={styles.handItem}
            data-key={card.key}
            data-state={state}
            data-stacked={stacked || undefined}
            aria-hidden={stacked || undefined}
            style={
              {
                "--tilt": `${tilt}deg`,
                "--lift": `${lift}px`,
                "--depth": depth,
              } as CSSProperties
            }
          >
            <button
              type="button"
              className={styles.card}
              data-size="hand"
              data-side="front"
              aria-label={card.name}
              aria-pressed={state === "selected"}
              tabIndex={stacked ? -1 : undefined}
              onClick={() => onSelect?.(card.key)}
              onPointerEnter={(event) => {
                // タッチは押したときだけ選ぶ（触れた瞬間の enter で選ぶと、押した後の click で同じものをもう一度押すため）
                if (event.pointerType === "mouse") onPoint?.(card.key);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") onPointLeave?.();
              }}
            >
              <div className={styles.inner}>
                <div
                  className={`${styles.face} ${styles.front} ${styles.actionFace}`}
                >
                  <span className={styles.actionMedallion}>
                    <svg viewBox="0 0 100 80" aria-hidden="true">
                      <path d={ACTION_ICONS[card.key]} />
                    </svg>
                  </span>
                  <div className={styles.actionName}>{card.name}</div>
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// 手札。表を小さくしたカードを、重ねずに少しばらつかせて並べる。選べる（光がゆっくり強弱）・選んだ（shadow-selected）・
// 選べない（色を抜いて理由の札）を見せる。矢印のキーで隣のカードへ移る
export function HandCards({
  cards,
  label = "手札",
  onSelect,
  onInspect,
}: {
  cards: {
    key: string;
    face: CardFace;
    state?: HandCardState;
    reason?: string;
    // 戦闘のアイテム選びで、カードの上に出す番号
    number?: number;
  }[];
  label?: string;
  onSelect?: (key: string) => void;
  // カーソルを合わせた・フォーカスを当てた（外したら null）。対戦の画面が右の欄にカードの裏を出す（game#129）
  onInspect?: (key: string | null) => void;
}) {
  function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const buttons = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
    ];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    const next = buttons[index + (event.key === "ArrowRight" ? 1 : -1)];
    next?.focus();
    event.preventDefault();
  }
  return (
    // 中のボタンの間を矢印のキーで移るため、並びで受ける
    <ul className={styles.hand} aria-label={label} onKeyDown={moveFocus}>
      {cards.map((card, index) => {
        const { tilt, lift } = handJitter(index);
        const state = card.state ?? "none";
        return (
          <li
            key={card.key}
            className={styles.handItem}
            data-state={state}
            style={
              { "--tilt": `${tilt}deg`, "--lift": `${lift}px` } as CSSProperties
            }
          >
            <button
              type="button"
              className={styles.card}
              data-size="hand"
              data-side="front"
              aria-label={`${card.number !== undefined ? `${card.number} 番 ` : ""}${card.face.name} コスト ${card.face.cost.magic} 希少度 ${card.face.rarity}${card.reason ? `（${card.reason}）` : ""}`}
              aria-pressed={state === "selected"}
              onClick={() => onSelect?.(card.key)}
              onPointerEnter={onInspect && (() => onInspect(card.key))}
              onPointerLeave={onInspect && (() => onInspect(null))}
              onFocus={onInspect && (() => onInspect(card.key))}
              onBlur={onInspect && (() => onInspect(null))}
            >
              <div className={styles.inner}>
                <Front face={card.face} />
              </div>
            </button>
            {/* 手札は表だけを見せるので、選ぶときに要るコストを左上の角に添える（裏の CostBand を開かずに比べられるように。
                戦闘のアイテム選びで判断できなかった。2026-11-20 オーナー） */}
            <span className={styles.handCost} aria-hidden="true">
              {card.face.cost.magic}
            </span>
            {card.number !== undefined && (
              <span className={styles.number} aria-hidden="true">
                {card.number}
              </span>
            )}
            {state === "disabled" && card.reason && (
              <span className={styles.reason} aria-hidden="true">
                {card.reason}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
