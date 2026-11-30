"use client";

import { Button } from "@mantine/core";
import {
  type CSSProperties,
  memo,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import styles from "./board.module.css";
import {
  type Pair,
  type PairLabel,
  type Piece,
  type Position,
  pairLabel,
  STANDEES,
  standeeLift,
  standeeOf,
  type TerritoryMark,
  TILE_SPOTS,
  type Tile,
  type TileSpot,
  tileAt,
  tileLabel,
} from "./board-layout";
import {
  darken,
  LEGEND,
  paint,
  tileName,
  tileSide,
  tileSideBySlabs,
  tileSideColor,
  tileSymbol,
  tileText,
} from "./board-paint";
import {
  boardShortcut,
  centerOn,
  clamp,
  fitView,
  initialView,
  LINK,
  type Size,
  spanCss,
  TILE,
  tracks,
  type View,
  ZOOM_STEP,
  zoomAt,
} from "./board-view";
import { TileSample, TileSymbolMark } from "./tile-sample";

// ボードを斜め見下ろしで見せる格子。studio の app/boards/board-grid.tsx から写したもの（片方を変えたらもう片方もそろえる）。
// 写したあとの違いは、つながりを押す操作（onConnection）を持たないことと、
// マスとマスの間（つながりの印）とマスの無い所を描かないこと（game では空白にして背景を見せる。オーナーの判断。マスの無い所は game#13）、
// 相手待ち（pending）・印（marks・focus）を持たないこと（編集と公開の検査のためのもので、game では使わない）。
// 逆に game だけが持つのは pieces（対戦の参加者の駒。マスの上に席の色の台の立ち絵を出し、マスの名前には「駒 1」と添える。位置は core が返したものをそのまま描く）と、
// territories（領地。マスの側面（厚み）を持ち主の色にし、landLevels のレベルの分だけ板を積み、クリーチャーの立ち絵を立て、マスの手前に通行料の札を出し、マスの名前にも「領地 1 レベル 1 クリーチャー名 通行料 60」と添える。core#113・game#50・game#57）。
// landLevels（土地のレベル。空き地にもレベルの分の板を色を付けずに積み、名前に「レベル 2」と添える。game#70）も game だけ。
// selectable・onTile（対戦で押せるマスの実線の印）と previewed（選択肢にフォーカスが当たっている間の、見るだけの破線の印。game#76）と
// selected（選んだマスの止まった光）も game だけ。駒はプレイヤーの紙の立ち絵（丸い台）、領地はクリーチャーのアーチ形の立ち絵（ひし形の台座）と
// 手前の通行料の札で出す（デザインシステムの Piece。game#116）。
// 転送円・橋の「相手なし」と「?」は、game のボードは公開中だけで現れないが、写しをそろえるため残している。
//
// 並べ方: 幅 W・高さ H のボードを (2W−1) 列 × (2H−1) 行の CSS grid にし、偶数の位置をマス、奇数の位置を隣どうしの間の印
// （つながり）にする（奇数 × 奇数は空き）。この grid 全体を `scaleY(0.5) rotate(45deg)` で回してつぶし、マスを ◇ に見せる。
//   マス: 名前「(x, y) のマス」＋置いてあれば種類（土地は属性つき。例: 「(2, 0) のマス 拠点」「(1, 0) のマス 火属性の土地」）。種類・属性は色で見せる。
//     マスの中に文字を書くのは特殊なマスだけ（転送円・橋は対の番号「1-1」「1-2」、相手のいないものは「?」。施設は 1 文字）。名前にも番号が付く（「転送円 1-1」「橋 相手なし」）
//   横の間: 「(x, y) と (x+1, y) のつながり」、縦の間: 「(x, y) と (x, y+1) のつながり」（つながっているかは aria-pressed）
// 対: pairs で転送円・橋の番号を決める（番号の振り方は board-layout.ts の pairLabel）。
// 見方: はみ出した分はスクロールバーではなく、枠の中で表示を動かして見る（ドラッグで動かす・ホイールとボタンで拡大縮小）。
// ポインターとホイールの処理を持つため、Server Component（ボードの詳細）から使えるよう Client Component にしている

// 拡大・縮小で新しい倍率へ動く時間（ms）。続けて回したときも、動いている途中から次へ向かう
const ZOOM_DURATION = 200;
// 対戦の画面（fill）の基準の倍率。盤面の大きさによらず、この倍率から始め、カメラの寄り引きもこれに掛ける（どの盤面でもマスと
// 立ち絵が同じ大きさに映るように。2026-11-29 オーナー。マスが 48px のときのチュートリアルの盤面（5×6）と同じ映り方の値）
const FILL_SCALE = 1.4;
// 押してからこの距離（px）動いたらドラッグ
const DRAG_THRESHOLD = 4;

export function BoardGrid({
  width,
  height,
  tiles,
  pairs,
  pieces = [],
  territories,
  landLevels = [],
  selectable = [],
  previewed = [],
  selected = [],
  selectedBlinks = false,
  stopping = [],
  passing = [],
  route = [],
  onTile,
  legend = "below",
  fill = false,
  camera,
  cameraInset = { top: 0, right: 0, bottom: 0, left: 0 },
  tileEffect,
  cyclesStats = false,
  onInspect,
  onSelectableFocus,
  onSelectableHover,
}: {
  width: number;
  height: number;
  tiles: Tile[];
  pairs: Pair[];
  pieces?: Piece[];
  territories?: TerritoryMark[];
  // 土地のレベル（空き地にもレベルの分の板を積む。領地はその持ち主の色で積む。無い土地はレベル 1）
  landLevels?: (Position & { level: number })[];
  // 押せるマス（印を付ける）。ほかのマスは押せない
  selectable?: Position[];
  // 見るだけの印を付けるマス（選択肢にフォーカスが当たっている間の、その行動の対象。押せない）
  previewed?: Position[];
  // 選んだマス（止まった shadow-selected の光。選べるものの光の強弱をやめて、選んだ対象と詳しい欄を同じ光で結ぶ。game#117）
  selected?: Position[];
  // 選んだマスも、押せるマスと色を変えて点滅させる（対戦の画面のルートを選ぶ段。2026-11-24 オーナー。core#204）
  selectedBlinks?: boolean;
  // 分かれ道の予告（対戦の画面。game#127）。止まるマス（外側の太い輪が脈打つ）と、そこまでに通るマス（内側の点線の輪）。
  // 押せる・選んだの印と重ねて付け、形で見分ける
  stopping?: Position[];
  passing?: Position[];
  // 決まったコースの進む順（入る順。最初が今いるマス）。マスとマスの間に、進む向きの矢印を描く（対戦の画面。2026-11-24 オーナー。
  // core#204）。隣どうしでない間（転送円で飛ぶ）は描かない
  route?: Position[];
  onTile?: (position: Position) => void;
  // 凡例の出し方。below は盤面の下にいつも出す、toggle は操作の並びのボタンで開閉する（対戦の画面は盤面の下に戦闘を出すため。
  // game だけの違い。2026-11-14 オーナー。game#98）
  legend?: "below" | "toggle";
  // 対戦の画面（game#117）で、置いた枠いっぱいに盤面を敷く。操作のボタンは盤面の左下に重ね、凡例は出さない
  fill?: boolean;
  // カメラ（対戦の画面）。key が変わるたびに、そのマスを枠の中央へ、最初の倍率の zoom 倍で動かす（駒を追う・止まったマスに寄る。
  // 見ている人がドラッグや拡大縮小をしても、次にカメラが動くときに合わせ直す。game#119）。durationMs は動かす時間（既定は拡大縮小と同じ）
  camera?: {
    x: number;
    y: number;
    zoom: number;
    key: string;
    durationMs?: number;
  } | null;
  // カメラが対象のマスをとらえる「見えている盤面」。重ねた部品（名札・操作の欄・手札）の分だけ枠の端から除き、残りの中央へ寄せる
  cameraInset?: { top: number; right: number; bottom: number; left: number };
  // マスの出来事の動き（対戦の画面）。key が変わるたびに 1 回出す。toll は駒から領地のクリーチャーへ硬貨が飛んで受け取る、
  // land は土地が光る（レベル・属性の変更）、creature は土地が光ってクリーチャーが起き上がり直す（交換・移動）
  tileEffect?: TileEffect | null;
  // 領地の札の通行料と AT・HP を、3 秒ごとに切り替える（対戦の画面。game#125）。切り替えは CSS だけで行う（board.module.css の
  // statsCycle）。ボードの詳細は領地が無いので渡さない
  cyclesStats?: boolean;
  // 領地にカーソルを合わせた・フォーカスを当てた（外したら null）。対戦の画面が右の欄にクリーチャーのカードの裏を出す（game#129）。
  // 渡すと、押せない領地のマスも aria-disabled にしてフォーカスを当てられるようにする（disabled ではフォーカスが当たらないため）
  onInspect?: (position: Position | null) => void;
  // 押せるマスにキーボードでフォーカスを移した（対戦の画面がカメラをそのマスへ寄せる。画面の外のマスも見えるように。game#127）。
  // マウスで押したときのフォーカスでは呼ばない（押したら確認を出すので、その前にカメラを動かさない）
  onSelectableFocus?: (position: Position) => void;
  // 押せるマスにカーソルを合わせた（外したら null）。対戦の画面が、そのマスを選ぶとどうなるか（分かれ道の止まるマスと道のり）を
  // 予告する（game#127）
  onSelectableHover?: (position: Position | null) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  // 見るだけの開閉なので、ここで持つ
  const [showsLegend, setShowsLegend] = useState(false);
  const [size, setSize] = useState<Size | null>(null);
  // null の間は、最初の倍率（対戦の画面は基準の倍率、ほかは全体が収まる倍率）で中央に置く
  const [view, setView] = useState<View | null>(null);
  const [dims, setDims] = useState({ width, height });
  if (dims.width !== width || dims.height !== height) {
    setDims({ width, height });
    setView(null);
  }
  const drag = useRef<{
    startX: number;
    startY: number;
    from: View;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  // 拡大・縮小・全体を表示は、新しい倍率と位置へなめらかに動かす（カメラワーク）。最初に開いたときは収まる位置にそのまま出し、
  // ドラッグの最中は指やマウスにそのまま付いてくるよう遅らせない
  const [animated, setAnimated] = useState<number | false>(false);
  const [dragging, setDragging] = useState(false);

  // 対戦の画面（fill）は、全体が収まる倍率から 2 段階縮小した倍率で始める（重ねた名札・手札・操作に盤面の端が隠れないように。
  // 2026-11-20 オーナー）
  const baseScale = fill ? FILL_SCALE : undefined;
  const fitted = size ? initialView(size, width, height, baseScale) : null;
  const [cameraKey, setCameraKey] = useState<string | null>(null);
  // 枠の大きさを測って、傾けた形で一度描いたか（測るまでは傾けずに平らに描いている）
  const [shaped, setShaped] = useState(false);
  if (size && !shaped) {
    setShaped(true);
  }
  if (camera && size && camera.key !== cameraKey) {
    setCameraKey(camera.key);
    const start = initialView(size, width, height, baseScale);
    // 枠の大きさを測るまでは傾けずに平らに描いているので、初めて形が決まるときは動かさない（動かすと、平らな盤面から斜め
    // 見下ろしへ傾いていく途中が見えた。開いた直後にカメラが動く演出の見本で見つけた。game#152）
    setAnimated(shaped ? (camera.durationMs ?? ZOOM_DURATION) : false);
    const visible = {
      width: Math.max(size.width - cameraInset.left - cameraInset.right, 1),
      height: Math.max(size.height - cameraInset.top - cameraInset.bottom, 1),
    };
    const centered = centerOn(
      { ...start, scale: clamp(start.scale * camera.zoom) },
      visible,
      camera,
    );
    setView({
      ...centered,
      x: centered.x + cameraInset.left,
      y: centered.y + cameraInset.top,
    });
  }
  const shown = view ?? fitted;
  const transform = shown
    ? `translate(${shown.x}px, ${shown.y}px) scale(${shown.scale}) scaleY(0.5) rotate(45deg)`
    : undefined;
  const transitionMs = animated && !dragging ? animated : 0;
  // 動いている間（拡大・縮小・カメラの動き・ドラッグ）だけ will-change で格子を別の層にし、描いた絵を拡大して動かす。
  // 付けないと倍率が変わるたびに盤面全体を描き直し、マスごとの紙の目と厚みの影が重くて、マスの多い盤面ほど遅れた。
  // 付けたままにしないのは、層の絵が付けた時の倍率のままになり、拡大した後にぼやけるため（外すと止まった倍率で 1 回描き直す）
  const [moving, setMoving] = useState(false);
  const [lastTransform, setLastTransform] = useState(transform);
  if (transform !== lastTransform) {
    setLastTransform(transform);
    // 動きなしで変わった（ドラッグ）ときは、外す印の transitionend が来ないので、ここで外す（ドラッグの間は dragging が付ける）
    setMoving(transitionMs > 0);
  }

  // ホイールの既定のスクロールを止めるには passive でない listener が要り、React の onWheel では付けられないため DOM に付ける
  useEffect(() => {
    const element = viewport.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !size) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      setAnimated(ZOOM_DURATION);
      setView((current) =>
        zoomAt(
          current ?? initialView(size, width, height, baseScale),
          factor,
          event.clientX - rect.left,
          event.clientY - rect.top,
        ),
      );
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [size, width, height, baseScale]);

  useEffect(() => {
    if (!size) {
      return;
    }
    const zoomBy = (factor: number) => {
      setAnimated(ZOOM_DURATION);
      setView((current) =>
        zoomAt(
          current ?? initialView(size, width, height, baseScale),
          factor,
          size.width / 2,
          size.height / 2,
        ),
      );
    };
    const onKeyDown = (event: KeyboardEvent) => {
      switch (boardShortcut(event)) {
        case "zoomIn":
          zoomBy(ZOOM_STEP);
          break;
        case "zoomOut":
          zoomBy(1 / ZOOM_STEP);
          break;
        case "fit":
          setAnimated(ZOOM_DURATION);
          setView(size ? fitView(size, width, height) : null);
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [size, width, height, baseScale]);

  function zoom(factor: number) {
    if (!size || !shown) {
      return;
    }
    setAnimated(ZOOM_DURATION);
    setView(zoomAt(shown, factor, size.width / 2, size.height / 2));
  }

  function pointerDown(event: PointerEvent) {
    if (event.button !== 0 || !shown) {
      return;
    }
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      from: shown,
      moved: false,
    };
  }

  function pointerMove(event: PointerEvent) {
    const d = drag.current;
    if (!d) {
      return;
    }
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      d.moved = true;
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (d.moved) {
      setView({ ...d.from, x: d.from.x + dx, y: d.from.y + dy });
    }
  }

  function pointerEnd() {
    if (drag.current?.moved) {
      // ドラッグの後に続く click をマスを押した扱いにしない。click が来なかった場合に残らないよう、すぐ戻す
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    drag.current = null;
    setDragging(false);
  }

  // マスを押した等の関数は、変わらない入口を渡し、呼ばれたときに最新のものを呼ぶ（格子を作り直さないため）
  const handlers = useRef({
    onTile,
    onInspect,
    onSelectableFocus,
    onSelectableHover,
  });
  useLayoutEffect(() => {
    handlers.current = {
      onTile,
      onInspect,
      onSelectableFocus,
      onSelectableHover,
    };
  });
  const handleTile = useCallback(
    (position: Position) => handlers.current.onTile?.(position),
    [],
  );
  const handleInspect = useCallback(
    (position: Position | null) => handlers.current.onInspect?.(position),
    [],
  );
  const handleSelectableFocus = useCallback(
    (position: Position) => handlers.current.onSelectableFocus?.(position),
    [],
  );
  const handleSelectableHover = useCallback(
    (position: Position | null) =>
      handlers.current.onSelectableHover?.(position),
    [],
  );

  return (
    // fieldset の既定の min-inline-size（min-content）だと、中身の幅に合わせて広がり、枠からはみ出して隠れるため 0 にする
    <fieldset
      aria-label="ボードの格子"
      className={fill ? styles.fillFieldset : undefined}
      data-cycles-stats={cyclesStats || undefined}
      // 押せるマスが多いときは、光の強弱の幅を小さくする（盤面が光で埋まらないように）
      style={{ border: "none", margin: 0, padding: 0, minInlineSize: 0 }}
    >
      <div className={fill ? styles.fillControls : styles.controls}>
        <Button
          size="xs"
          variant="default"
          title="キー: Z"
          aria-keyshortcuts="z"
          onClick={() => zoom(ZOOM_STEP)}
        >
          拡大
        </Button>
        <Button
          size="xs"
          variant="default"
          title="キー: X"
          aria-keyshortcuts="x"
          onClick={() => zoom(1 / ZOOM_STEP)}
        >
          縮小
        </Button>
        <Button
          size="xs"
          variant="default"
          title="キー: 0"
          aria-keyshortcuts="0"
          onClick={() => {
            setAnimated(ZOOM_DURATION);
            // 全体を表示は、基準の倍率でなく盤面の全体が収まる倍率にする
            setView(size ? fitView(size, width, height) : null);
          }}
        >
          全体を表示
        </Button>
        {legend === "toggle" && (
          <Button
            size="xs"
            variant="default"
            aria-expanded={showsLegend}
            onClick={() => setShowsLegend(!showsLegend)}
          >
            {showsLegend ? "凡例を閉じる" : "凡例"}
          </Button>
        )}
      </div>
      {legend === "toggle" && showsLegend && <BoardLegend />}
      <div
        ref={viewport}
        className={`${styles.viewport} ${fill ? styles.fillViewport : ""}`}
        data-scale={shown ? shown.scale.toFixed(3) : undefined}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerEnd}
        onPointerCancel={pointerEnd}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.stopPropagation();
            event.preventDefault();
          }
        }}
        style={{
          ...BOARD_CSS_VARS,
          // 枠の大きさが分かるまでは、収め方が決まらないため出さない
          visibility: shown ? "visible" : "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            display: "grid",
            gridTemplateColumns: tracks(width, TILE),
            gridTemplateRows: tracks(height, TILE),
            width: spanCss(width),
            height: spanCss(height),
            transformOrigin: "0 0",
            transition: transitionMs
              ? `transform ${transitionMs}ms ease-in-out`
              : "none",
            transform,
            willChange: moving || dragging ? "transform" : undefined,
          }}
          // マスの中の演出の transition も泡立って届くので、格子そのものの終わりだけを見る。transitioncancel では外さない
          // （続けて回すと、前の動きの cancel が次の動きの最中に届くため）
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget) {
              setMoving(false);
            }
          }}
        >
          <BoardCells
            width={width}
            height={height}
            tiles={tiles}
            pairs={pairs}
            pieces={pieces}
            territories={territories}
            landLevels={landLevels}
            selectable={selectable}
            previewed={previewed}
            selected={selected}
            selectedBlinks={selectedBlinks}
            stopping={stopping}
            passing={passing}
            route={route}
            tileEffect={tileEffect}
            fill={fill}
            onTile={onTile ? handleTile : undefined}
            onInspect={onInspect ? handleInspect : undefined}
            onSelectableFocus={
              onSelectableFocus ? handleSelectableFocus : undefined
            }
            onSelectableHover={
              onSelectableHover ? handleSelectableHover : undefined
            }
          />
        </div>
      </div>
      {legend === "below" && !fill && <BoardLegend />}
    </fieldset>
  );
}

// プレイヤーの駒: 角丸の厚紙の立ち絵を、席の色の丸い台に立てる。今の番の人は台のまわりを honey の輪で囲む。
// アバターの絵の値が core に無いので、仮の人の形を描く
export function PlayerStandee({
  color,
  current,
  beckon,
  hidden = false,
  label,
}: {
  color: string;
  current: boolean;
  beckon: boolean;
  hidden?: boolean;
  // 対戦の画面の演出が、この駒の立ち位置を読むための印
  label?: string;
}) {
  return (
    <svg
      className={styles.standee}
      data-standee="piece"
      data-beckon={beckon || undefined}
      data-piece-of={label}
      style={hidden ? { visibility: "hidden" } : undefined}
      width={STANDEES.piece.width}
      height={STANDEES.piece.height}
      viewBox="0 0 28 44"
      aria-hidden="true"
    >
      {current && (
        <ellipse className={styles.turnRing} cx="14" cy="38" rx="13" ry="5.5" />
      )}
      <ellipse
        className={styles.base}
        cx="14"
        cy="39.5"
        rx="10"
        ry="4"
        fill={darken(color)}
      />
      <ellipse
        className={styles.base}
        cx="14"
        cy="38"
        rx="10"
        ry="4"
        fill={color}
      />
      <rect
        x="5.5"
        y="3"
        width="18"
        height="32"
        rx="5"
        fill="var(--paper-sunken)"
        stroke="var(--ink)"
        strokeWidth="1.2"
      />
      <rect
        className={styles.card}
        x="4"
        y="2"
        width="18"
        height="32"
        rx="5"
        fill="var(--paper-raised)"
      />
      <path
        className={styles.figure}
        d="M13 8.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM6.5 30c0-6 2.8-10 6.5-10s6.5 4 6.5 10z"
      />
    </svg>
  );
}

// 領地のクリーチャー: 上が丸いアーチ形の厚紙の立ち絵を、持ち主の席の色のひし形の台座に据える（プレイヤーの駒と、立ち絵と台座の形の両方で分ける）。
// クリーチャーの絵の値が core に無いので、影絵を置く
function CreatureStandee({ color }: { color: string }) {
  return (
    <svg
      className={styles.standee}
      data-standee="creature"
      width={STANDEES.creature.width}
      height={STANDEES.creature.height}
      viewBox="0 0 32 46"
      aria-hidden="true"
    >
      <path
        className={styles.base}
        d="M16 34 31 39.5 16 45 1 39.5z"
        fill={darken(color)}
      />
      <path
        className={styles.base}
        d="M16 32 31 37.5 16 43 1 37.5z"
        fill={color}
      />
      <path
        d="M7.5 36V14a9.5 9.5 0 0 1 19 0v22z"
        fill="var(--paper-sunken)"
        stroke="var(--ink)"
        strokeWidth="1.2"
      />
      <path
        className={styles.card}
        d="M6 35V13a9.5 9.5 0 0 1 19 0v22z"
        fill="var(--paper-raised)"
      />
      <path
        className={styles.figure}
        d="M10 31c-2-3.5-1.4-8.4 2-10.5l-1.4-4.9 4.2 2.8a8 8 0 0 1 7 0l4.2-2.8-1.4 4.9c3.4 2.1 4 7 2 10.5z"
        transform="translate(-2.6 0) scale(0.92)"
      />
    </svg>
  );
}

// ふだんは表示だけで押せないが、マスの名前（aria-label）で見つけられるよう button のまま写している。領地を選ぶ順番でだけ押せる
export type TileEffect = {
  x: number;
  y: number;
  key: string;
  // lift: 交換で戻るクリーチャーがカードになって手札へ飛ぶ間、立ち絵を隠す（game#133）。
  // fall: 倒されたクリーチャー（color の立ち絵）が揺れて倒れて消える（ダメージのスペル。game#131）。
  // conquest: 侵略で奪ったマス（game#140。game#137 の真上から飛び込む形から変えた）。stage ごとに、zoom・windup・dash・impact・
  //   knock は守った側（color）の色で描き、今の立ち絵（攻めたクリーチャー）を守る立ち絵の横に立たせ、windup で後ろへ溜め、dash で
  //   突進し、impact でぶつかって閃光とマスの揺れ、knock で守る立ち絵を回しながら吹き飛ばし、claim で今の持ち主の色の光の輪を
  //   足元から広げて色を移し、cheer で今の立ち絵が弾む
  // hit: ダメージのスペルが当たり、立ち絵が揺れて減った HP（amount）の数が浮かぶ（game#131）
  // multiplier: 通行料の倍率が発動し、通行料の札に倍率（amount は %）の印を押す（game#152）
  // heal: 周回回復で、立ち絵が緑に光って回復した HP（amount）の数が浮かぶ（hit と対の見せ方。2026-11-29 オーナー。game#152）
  // relinquish: 手放したマス（game#140）。当てた後のフレームには領地もレベルも無いので、手放す前の持ち主の色（color）と
  //   レベル（level）で描く。sink で立ち絵が沈んで消え、unstack で板が 1 枚ずつ外れ、drain で側面の色が抜け、gain で受け取った
  //   魔力（amount）が浮かぶ
  // approach: 侵略するクリーチャー（color の立ち絵）を、攻める領地の守る立ち絵の横に描く（game#140）。stage が leap なら
  //   元の領地（from）から跳んで着地し、land なら手札から出たところに降り立ち、perch なら横に立つ。守った側が勝ったら、counter で
  //   守る立ち絵（そのマスの領地）が踏み込み、impact でぶつかって閃光とマスの揺れ、knock で攻めた立ち絵が回りながら吹き飛び、
  //   recoil なら押し返されてよろめき、retreat なら元の領地へ跳んで戻る。移動で侵略したとき（from がある）は、元の領地の
  //   マスに away を渡し、そこの立ち絵を隠す（同じクリーチャーを 2 か所に描かない）
  kind:
    | "toll"
    | "land"
    | "creature"
    | "lift"
    | "fall"
    | "hit"
    | "heal"
    | "multiplier"
    | "conquest"
    | "relinquish"
    | "approach"
    | "away";
  stage?:
    | "zoom"
    | "fall"
    | "claim"
    | "sink"
    | "unstack"
    | "drain"
    | "gain"
    | "leap"
    | "perch"
    | "retreat"
    | "land"
    | "recoil"
    | "counter"
    | "windup"
    | "dash"
    | "impact"
    | "knock"
    | "cheer";
  from?: Position;
  leapMs?: number;
  level?: number;
  sinkMs?: number;
  unstackMs?: number;
  drainMs?: number;
  gainMs?: number;
  amount?: number;
  color?: string;
  fallMs?: number;
  claimMs?: number;
  windupMs?: number;
  counterMs?: number;
  recoilMs?: number;
  dashMs?: number;
  cheerMs?: number;
};

// 領地のクリーチャーの立ち絵を立てる場所（マスを回す前の割合）と、移動で侵略したクリーチャーが守る立ち絵の横に立つ場所（game#140）
const TERRITORY_SPOT = TILE_SPOTS.creature;
// 同じ立ち位置に並べるコマの間隔（px。コマの幅から重ねる分を引いた分。コマの倍率は CSS で掛ける）
const PIECE_PITCH = STANDEES.piece.width - STANDEES.piece.overlap;

// 立ち位置の割合（CSS）。spotStyle と同じく、演出の一覧の立ち位置のページの上書きを受ける
function spotPercent(spot: TileSpot, axis: "top" | "left"): string {
  return `var(--spot-${spot}-${axis}, ${TILE_SPOTS[spot][axis]}%)`;
}

// 盤面の大きさと立ち絵の定義を CSS へ渡す（board.module.css は px を書かずにこれを読む。倍率は --creature-k・--piece-k で、
// 演出の一覧の立ち位置のページが --creature-scale・--piece-scale で上書きできる）
const BOARD_CSS_VARS = {
  "--tile": `${TILE}px`,
  "--creature-w": `${STANDEES.creature.width}px`,
  "--creature-h": `${STANDEES.creature.height}px`,
  "--creature-scale-default": STANDEES.creature.scale,
  "--piece-w": `${STANDEES.piece.width}px`,
  "--piece-h": `${STANDEES.piece.height}px`,
  "--piece-scale-default": STANDEES.piece.scale,
} as CSSProperties;
const DEFENDER_SPOT = TILE_SPOTS.defender;
const APPROACH_SPOT = TILE_SPOTS.approach;

// 立ち位置に置く要素の位置。演出（対戦の画面）は data-spot の付いた要素の位置を読み、自分では計算しない
function spotStyle(
  spot: TileSpot,
  lift = true,
  // 立ち位置から画面の横へずらす量（px。同じ立ち位置に並べるコマ）
  across = 0,
): CSSProperties {
  const { top, left } = TILE_SPOTS[spot];
  // 演出の一覧の立ち位置のページが、案を見比べるために CSS の変数で上書きする（ふだんは定義の値）。立ち絵の大きさを変えたら、
  // 足元を合わせる量も同じ倍率にする
  const kind = standeeOf(spot);
  const scale = kind === "piece" ? "var(--piece-k)" : "var(--creature-k)";
  // マスは回してつぶしてあるので、画面の真上へ L ずらすには、マスの座標で上にも左にも L×√2 の余白を付ける。画面の横へ X ずらすには、
  // 左に X/√2・上に −X/√2
  const lifted = lift ? -standeeLift(kind) * Math.SQRT2 : 0;
  const side = across / Math.SQRT2;
  return {
    top: `var(--spot-${spot}-top, ${top}%)`,
    left: `var(--spot-${spot}-left, ${left}%)`,
    ...(lift || across !== 0
      ? {
          marginTop: `calc((${lifted}px - ${side}px) * ${scale})`,
          marginLeft: `calc((${lifted}px + ${side}px) * ${scale})`,
        }
      : {}),
  };
}

// 渡す値が変わらないマスは描き直さない（盤面のマスはループで作るので、React Compiler だけでは描き直しを飛ばせず、大きい盤面で駒が
// 1 歩進むたびに全部のマスを描き直してかくついた。2026-11-24 オーナー）
const TileButton = memo(function TileButton({
  position,
  tile,
  pair,
  pieces,
  territory,
  landLevel,
  previewed,
  selected,
  selectedBlinks,
  stopping,
  passing,
  onSelect,
  effect,
  onInspect,
  onSelectableFocus,
  onSelectableHover,
}: {
  position: Position;
  tile: Tile;
  // 転送円・橋の対の番号（対になっていなければ無い）
  pair: PairLabel | undefined;
  pieces: Piece[];
  territory: TerritoryMark | undefined;
  landLevel: number;
  previewed: boolean;
  selected: boolean;
  selectedBlinks: boolean;
  stopping: boolean;
  passing: boolean;
  onSelect: ((position: Position) => void) | undefined;
  effect?: TileEffect;
  onInspect?: (position: Position | null) => void;
  onSelectableFocus?: (position: Position) => void;
  onSelectableHover?: (position: Position | null) => void;
}) {
  const inspectable = onInspect !== undefined && territory !== undefined;
  const text = tileText(tile, pair);
  const tollTaken = effect?.kind === "toll" ? effect.key : undefined;
  const heading = pieces.find((piece) => piece.heading)?.heading;
  const risen = effect?.kind === "creature" ? effect.key : undefined;
  const hit = effect?.kind === "hit" ? effect : undefined;
  const heal = effect?.kind === "heal" ? effect : undefined;
  // 奪ったマスの段（game#140）。吹き飛ばし終えるまではマスを守った側の色で描き、攻めた立ち絵は守る立ち絵の横から突進する
  const conquest = effect?.kind === "conquest" ? effect : undefined;
  const stage = conquest?.stage;
  const defenderSide =
    stage === "zoom" ||
    stage === "windup" ||
    stage === "dash" ||
    stage === "impact" ||
    stage === "knock";
  // 攻めた立ち絵の動き（立ち絵の向きの座標）: 後ろへ溜める・前へ傾いて突進する・弾む
  const conquerorMotion =
    stage === "windup"
      ? styles.windup
      : stage === "dash"
        ? styles.dashLean
        : stage === "cheer"
          ? styles.cheer
          : undefined;
  // 攻めた立ち絵の場所（マスを回す前の座標）: 守る立ち絵の横 → 突進してぶつかる所 → 守る立ち絵がいた所
  const conquerorPlace =
    stage === "zoom" || stage === "windup"
      ? "var(--beside-x) var(--beside-y)"
      : stage === "impact"
        ? "calc(var(--beside-x) * 0.45) calc(var(--beside-y) * 0.45)"
        : undefined;
  const conquerorShift =
    stage === "dash"
      ? styles.dashIn
      : stage === "knock"
        ? styles.pushIn
        : undefined;
  // 倒れる立ち絵（ダメージのスペルで倒された・侵略で倒された）。侵略の吹き飛ばすまでは、倒れる前の守る立ち絵として描く
  const fall =
    effect?.kind === "fall" ? effect : defenderSide ? conquest : undefined;
  const falling = effect?.kind === "fall" || stage === "knock";
  const relinquish = effect?.kind === "relinquish" ? effect : undefined;
  const approach = effect?.kind === "approach" ? effect : undefined;
  // 侵略の間は、守る立ち絵を守る側の戦闘の立ち位置に立て、攻める立ち絵と対峙させる
  const defending = approach !== undefined;
  // 守った側が勝ったとき、守る立ち絵（このマスの領地）が攻めた側へ踏み込む（game#140）
  const countering =
    approach?.stage === "counter" || approach?.stage === "impact";
  const impacted = stage === "impact" || approach?.stage === "impact";
  const fallMotion =
    effect?.kind === "fall"
      ? styles.fall
      : stage === "impact"
        ? styles.struck
        : stage === "knock"
          ? styles.knockSpin
          : undefined;
  const symbol = tileSymbol(tile);
  const pieceNames = pieces.map((piece) => `駒 ${piece.label}`).join(" ");
  const territoryName = territory
    ? ` 領地 ${territory.number} レベル ${landLevel} ${territory.creature} 通行料 ${territory.toll} AT ${territory.attack} HP ${territory.hitPoints}`
    : landLevel > 1
      ? ` レベル ${landLevel}`
      : "";
  const mark =
    onSelect !== undefined
      ? styles.selectable
      : selected
        ? selectedBlinks
          ? styles.chosen
          : styles.selected
        : previewed
          ? styles.previewed
          : "";
  return (
    <button
      type="button"
      className={`${styles.tile} ${mark}${stopping ? ` ${styles.stopping}` : passing ? ` ${styles.passing}` : ""}${impacted ? ` ${styles.shake}` : ""}`}
      data-stopping={stopping || undefined}
      data-passing={(!stopping && passing) || undefined}
      aria-label={`${tileName(position, tile, pair)}${territoryName}${pieceNames && ` ${pieceNames}`}`}
      disabled={onSelect === undefined && !inspectable}
      aria-disabled={onSelect === undefined && inspectable ? true : undefined}
      data-selectable={onSelect !== undefined ? "true" : undefined}
      data-previewed={previewed ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      data-leveled={landLevel > 1 || undefined}
      onClick={() => onSelect?.(position)}
      onPointerEnter={() => {
        if (inspectable) onInspect(position);
        if (onSelect !== undefined) onSelectableHover?.(position);
      }}
      onPointerLeave={() => {
        if (inspectable) onInspect(null);
        if (onSelect !== undefined) onSelectableHover?.(null);
      }}
      onFocus={(event) => {
        if (inspectable) onInspect(position);
        if (
          onSelect !== undefined &&
          event.currentTarget.matches(":focus-visible")
        ) {
          onSelectableFocus?.(position);
        }
      }}
      onBlur={inspectable ? () => onInspect(null) : undefined}
      style={{
        ...paint(tile),
        ...(relinquish
          ? ({
              ...tileSideBySlabs(relinquish.level ?? 1),
              // 板を外し始めるまでは手放す前の板の数、色を抜き始めるまでは持ち主の色
              "--slabs":
                relinquish.stage === "sink" ? (relinquish.level ?? 1) : 1,
              "--side-color": tileSideColor(
                relinquish.stage === "sink" || relinquish.stage === "unstack"
                  ? relinquish.color
                  : undefined,
              ),
              transition: `--slabs ${relinquish.unstackMs ?? 500}ms linear, --side-color ${relinquish.drainMs ?? 400}ms ease-out`,
            } as CSSProperties)
          : tileSide(
              defenderSide ? conquest?.color : territory?.color,
              landLevel,
            )),
        // 奪ったマスの色を、守った側から今の持ち主へ移す（影の色だけを移り変わらせる。game#137）
        ...(stage === "claim" && {
          transition: `box-shadow ${conquest?.claimMs ?? 500}ms ease-out`,
        }),
        ...(conquest &&
          ({
            "--windup-ms": `${conquest.windupMs ?? 250}ms`,
            "--dash-ms": `${conquest.dashMs ?? 150}ms`,
            "--knock-ms": `${conquest.fallMs ?? 450}ms`,
            "--cheer-ms": `${conquest.cheerMs ?? 400}ms`,
          } as CSSProperties)),
      }}
    >
      {text !== undefined && (
        <span aria-hidden className={`${styles.upright} ${styles.tileLabel}`}>
          {text}
        </span>
      )}
      {/* 記号はマスの中央に 1 つ。領地は立ち絵が立つので記号を出さない */}
      {/* 手放したクリーチャーが沈む間は、まだ領地として描く（記号が立ち絵に重なるため） */}
      {symbol !== undefined && !territory && relinquish?.stage !== "sink" && (
        <span aria-hidden className={styles.upright}>
          <TileSymbolMark symbol={symbol} />
        </span>
      )}
      {/* 立ち位置の印（見えない。足元の所。まだ立っていないマスでも、配置のカード・ダメージの矢が立ち位置を的にできるように。
          演出の一覧の立ち位置のページでは点で見せる） */}
      {(Object.keys(TILE_SPOTS) as TileSpot[]).map((spot) => (
        <span
          key={spot}
          aria-hidden
          data-spot-mark={spot}
          className={styles.cornerUpright}
          style={spotStyle(spot, false)}
        />
      ))}
      {territory && (
        // 領地のクリーチャーの立ち絵は、マスの中央の少し左（回す前の左下寄り）に立てる
        <span
          aria-hidden
          data-testid="territory"
          className={`${styles.cornerUpright}${conquerorShift ? ` ${conquerorShift}` : ""}${approach?.stage === "counter" ? ` ${styles.counterIn}` : ""}`}
          data-spot={defending ? "defender" : "creature"}
          style={{
            ...spotStyle(defending ? "defender" : "creature"),
            // 奪った後の攻めた立ち絵は creature に置いて横（approach）へずらし、押し返す守る立ち絵は defender から横へ踏み込む
            ...((conquest || countering) &&
              ({
                "--beside-x": `${((APPROACH_SPOT.left - (defending ? DEFENDER_SPOT : TERRITORY_SPOT).left) / 100) * TILE}px`,
                "--beside-y": `${((APPROACH_SPOT.top - (defending ? DEFENDER_SPOT : TERRITORY_SPOT).top) / 100) * TILE}px`,
                "--counter-ms": `${approach?.counterMs ?? 150}ms`,
                translate:
                  approach?.stage === "impact"
                    ? "calc(var(--beside-x) * 0.3) calc(var(--beside-y) * 0.3)"
                    : conquerorPlace,
              } as CSSProperties)),
            visibility:
              effect?.kind === "lift" || effect?.kind === "away"
                ? "hidden"
                : undefined,
          }}
        >
          <span className={styles.rise} style={{ display: "block" }}>
            {/* 起き上がる動きと重ならないよう、受け取る動きは内側の要素に当てる。key で通行料のたびに作り直して 1 回動かす */}
            <span
              key={
                tollTaken ??
                risen ??
                hit?.key ??
                heal?.key ??
                (conquerorMotion && `${stage}-${conquest?.key}`) ??
                "still"
              }
              className={
                tollTaken
                  ? styles.take
                  : risen
                    ? styles.rise
                    : hit
                      ? styles.hit
                      : heal
                        ? styles.heal
                        : countering
                          ? styles.counterLean
                          : conquerorMotion
              }
              style={{ display: "block" }}
            >
              <CreatureStandee color={territory.color} />
            </span>
          </span>
          {heal && (
            // 周回回復: 立ち絵の頭の上に「HP +10」を出す（立ち絵から離れて浮かぶと、どのクリーチャーが回復したのか分かりにくかった。
            // 2026-11-29 オーナー）
            <span
              key={`heal-${heal.key}`}
              data-testid="tile-heal"
              className={styles.healLabel}
            >
              HP +{heal.amount ?? 0}
            </span>
          )}
        </span>
      )}
      {hit && (
        // ダメージのスペルが当たった: マスが閃光で光り、光の輪が広がる（2026-11-22 オーナー「もうちょっと派手に」。game#131）
        <span key={`impact-${hit.key}`} aria-hidden className={styles.impact} />
      )}
      {impacted && (
        // ぶつかった瞬間の閃光（ダメージのスペルより大きく。game#140）
        <span
          key={`impact-${(conquest ?? approach)?.key}`}
          aria-hidden
          className={`${styles.impact} ${styles.chargeImpact}`}
        />
      )}
      {territory && hit && (
        // ダメージのスペルが当たった: 減った HP の数が立ち絵の上に浮かんで消える（game#131）
        <span
          key={`hit-${hit.key}`}
          aria-hidden
          data-testid="tile-damage"
          className={`${styles.upright} ${styles.damage}`}
        >
          -{hit.amount ?? 0}
        </span>
      )}
      {territory && effect?.kind === "multiplier" && (
        // 通行料の倍率: 通行料の札の上に、倍率の印を押す
        <span
          key={`multiplier-${effect.key}`}
          aria-hidden
          data-testid="tile-multiplier"
          className={`${styles.cornerUpright} ${styles.multiplierStamp}`}
          style={{ ...spotStyle("toll", false), zIndex: 4 }}
        >
          ×{(effect.amount ?? 100) / 100}
        </span>
      )}
      {conquest?.stage === "claim" && (
        // 奪ったマス: 今の持ち主の色の光の輪が足元から広がる（game#137）
        <span
          key={`claim-${conquest.key}`}
          aria-hidden
          className={styles.claim}
          style={
            {
              "--claim-color": territory?.color ?? "var(--honey)",
              // 輪はクリーチャーの足元（立ち位置）から広がる（game#152）
              "--claim-x": spotPercent("creature", "left"),
              "--claim-y": spotPercent("creature", "top"),
              animationDuration: `${conquest.claimMs ?? 500}ms`,
            } as CSSProperties
          }
        />
      )}
      {fall && (
        // 倒された守るクリーチャー: 揺れて倒れ、インクの粒を散らして消える（game#133）。侵略の寄る間は止めて描く（game#137）
        <span
          key={`fall-${fall.key}`}
          aria-hidden
          data-testid="fallen-creature"
          className={`${styles.cornerUpright} ${styles.fallen}${stage === "knock" ? ` ${styles.knockAway}` : ""}`}
          style={
            {
              // 侵略で倒された守る立ち絵は、対峙していた所（defender）から倒れる。ダメージのスペルはふだんの所から
              ...spotStyle(effect?.kind === "fall" ? "creature" : "defender"),
              "--fall-ms": `${fall.fallMs ?? 600}ms`,
            } as CSSProperties
          }
        >
          <span className={fallMotion} style={{ display: "block" }}>
            <CreatureStandee color={fall.color ?? "var(--ink)"} />
          </span>
          {falling &&
            [0, 1, 2, 3, 4, 5].map((index) => (
              <span
                key={index}
                className={styles.ink}
                style={
                  { "--ink-angle": `${index * 60 + 15}deg` } as CSSProperties
                }
              />
            ))}
        </span>
      )}
      {approach && (
        // 侵略するクリーチャー: 守る立ち絵の横（回す前の右上寄り）に立つ。跳ぶ間は、元の領地の立ち絵の場所からの差を translate で
        // 動かし（マスを回す前の座標で足すので、盤面の傾きのまま隣のマスへ跳ぶ）、内側で弧を描く（game#140）
        <span
          key={`approach-${approach.key}-${approach.stage}`}
          aria-hidden
          data-testid="approach"
          data-spot="approach"
          className={`${styles.cornerUpright} ${styles.fallen} ${
            approach.stage === "leap"
              ? styles.leapIn
              : approach.stage === "retreat"
                ? styles.leapOut
                : approach.stage === "knock"
                  ? styles.knockAwayBack
                  : ""
          }`}
          style={
            {
              ...spotStyle("approach"),
              ...(approach.from && {
                "--leap-x": `${(approach.from.x - position.x) * (TILE + LINK) + ((TERRITORY_SPOT.left - APPROACH_SPOT.left) / 100) * TILE}px`,
                "--leap-y": `${(approach.from.y - position.y) * (TILE + LINK) + ((TERRITORY_SPOT.top - APPROACH_SPOT.top) / 100) * TILE}px`,
              }),
              "--leap-ms": `${approach.leapMs ?? 500}ms`,
              "--knock-ms": `${approach.fallMs ?? 450}ms`,
              "--fall-ms": `${approach.fallMs ?? 450}ms`,
              "--recoil-ms": `${approach.recoilMs ?? 400}ms`,
            } as CSSProperties
          }
        >
          <span
            className={
              approach.stage === "leap" || approach.stage === "retreat"
                ? styles.leapArc
                : approach.stage === "land"
                  ? styles.landBeside
                  : approach.stage === "recoil"
                    ? styles.recoil
                    : approach.stage === "impact"
                      ? styles.struckBack
                      : approach.stage === "knock"
                        ? styles.knockSpinBack
                        : undefined
            }
            style={{ display: "block" }}
          >
            <CreatureStandee color={approach.color ?? "var(--ink)"} />
          </span>
          {approach.stage === "knock" &&
            [0, 1, 2, 3, 4, 5].map((index) => (
              <span
                key={index}
                className={styles.ink}
                style={
                  { "--ink-angle": `${index * 60 + 15}deg` } as CSSProperties
                }
              />
            ))}
        </span>
      )}
      {relinquish?.stage === "sink" && (
        // 手放したクリーチャー: 立ち絵が台座ごと沈んで消える（起き上がる動きの逆。game#140）
        <span
          key={`sink-${relinquish.key}`}
          aria-hidden
          className={`${styles.cornerUpright} ${styles.fallen}`}
          style={spotStyle("creature")}
        >
          <span
            className={styles.sink}
            style={
              {
                display: "block",
                "--sink-ms": `${relinquish.sinkMs ?? 600}ms`,
              } as CSSProperties
            }
          >
            <CreatureStandee color={relinquish.color ?? "var(--ink)"} />
          </span>
        </span>
      )}
      {effect && (effect.kind === "land" || effect.kind === "creature") && (
        // 領地コマンドの的になったマス: 光の輪が広がる
        <span
          key={`burst-${effect.key}`}
          aria-hidden
          className={styles.burst}
        />
      )}
      {territory && tollTaken && (
        // 通行料の硬貨: 駒の頭の上から、弧を描いて領地のクリーチャーへ飛ぶ（デザインシステムの Motion「通行料」）。
        // 3 枚では目立たなかったので 5 枚にし、飛び終わる時刻が変わらないよう間を詰めた（2026-11-21 オーナー。game#125）
        // 飛ぶのは今の番の人のコマの立ち位置から領地のクリーチャーの立ち位置へ（どちらも定義から渡す。game#152）
        <span
          key={`coins-${tollTaken}`}
          aria-hidden
          className={styles.coins}
          style={
            {
              "--coin-from-top": spotPercent("piece", "top"),
              "--coin-from-left": spotPercent("piece", "left"),
              "--coin-to-top": spotPercent("creature", "top"),
              "--coin-to-left": spotPercent("creature", "left"),
            } as CSSProperties
          }
        >
          {[0, 1, 2, 3, 4].map((index) => (
            <span
              key={index}
              className={styles.coin}
              style={{ animationDelay: `${index * 70}ms` }}
            />
          ))}
        </span>
      )}
      {territory && (
        // 通行料（または AT・HP）は、立ち絵が真ん中を隠すため、マスの手前（回す前の右下の角）の紙の札で出す。立ち絵より手前に描く
        <span
          aria-hidden
          data-testid="territory-toll"
          className={`${styles.cornerUpright} ${styles.toll}`}
          style={{ ...spotStyle("toll", false), zIndex: 2 }}
        >
          {heal ? (
            // 周回回復の間は AT・HP を出し、HP を回復前の値から数え上げる（札が緑に光る。2026-11-29 オーナー）
            <span className={styles.healStats}>
              ⚔{territory.attack} ♡
              <span
                className={styles.healCount}
                style={
                  {
                    "--hp-from": territory.hitPoints - (heal.amount ?? 0),
                    "--hp-to": territory.hitPoints,
                  } as CSSProperties
                }
              />
            </span>
          ) : (
            // 通行料と AT・HP を同じ所に重ね、盤面の --stats-phase で片方だけ見せる（札の幅は長い方にそろう）
            <span className={styles.tollCycle}>
              <span className={styles.tollValue}>{territory.toll}</span>
              <span className={styles.statsValue}>
                ⚔{territory.attack} ♡{territory.hitPoints}
              </span>
            </span>
          )}
        </span>
      )}
      {heading && (
        // 進行方向の矢印: 床に描いた向きの印として、マスの縁の進む側に置く（盤面と一緒に傾くよう、立ち絵にしない）
        <span
          aria-hidden
          data-testid="piece-heading"
          className={styles.heading}
          style={{
            left: `${50 + heading.dx * 62}%`,
            top: `${50 + heading.dy * 62}%`,
            transform: `translate(-50%, -50%) rotate(${(Math.atan2(heading.dy, heading.dx) * 180) / Math.PI}deg)`,
            ...({
              "--nudge-x": heading.dx * 7,
              "--nudge-y": heading.dy * 7,
            } as CSSProperties),
          }}
        >
          <HeadingChevrons />
        </span>
      )}
      {pieces.map((piece) => {
        // 今の番の人のコマは piece、ほかの人は others の立ち位置から横に詰めて並べる（重ねる分を引いた間隔）。コマごとに要素を分け、
        // 番が替わったら立ち位置の間を動かす（2026-11-29 オーナー「一気に変わるのではなく、アニメーションで」）
        const others = pieces.filter((candidate) => !candidate.current);
        const index = others.indexOf(piece);
        const across =
          index < 0 ? 0 : (index - (others.length - 1) / 2) * PIECE_PITCH;
        return (
          <span
            key={piece.label}
            aria-hidden
            data-testid="piece"
            className={`${styles.cornerUpright} ${styles.pieceSlot}`}
            data-spot={piece.current ? "piece" : "others"}
            style={{
              ...spotStyle(piece.current ? "piece" : "others", true, across),
              zIndex: piece.current ? 2 : 1,
            }}
          >
            <PlayerStandee
              color={piece.color ?? "var(--piece-fallback)"}
              current={piece.current ?? false}
              beckon={piece.beckon ?? false}
              hidden={piece.hidden ?? false}
              label={piece.label}
            />
          </span>
        );
      })}
    </button>
  );
});

// マスの種類の凡例（studio の道具と同じ並び）。見本にマスと同じ塗りと記号を載せる
// 進む向きの二重の矢じり（駒の進行方向と、決まったコースの進路で同じ形にする。2026-11-24 オーナー）
function HeadingChevrons() {
  return (
    <svg
      viewBox="0 0 36 24"
      width="36"
      height="24"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <path d="M3 3 14 12 3 21 7 12z" />
      <path d="M17 3 28 12 17 21 21 12z" />
    </svg>
  );
}

type BoardCellsProps = {
  width: number;
  height: number;
  tiles: Tile[];
  pairs: Pair[];
  pieces: Piece[];
  territories?: TerritoryMark[];
  landLevels: (Position & { level: number })[];
  selectable: Position[];
  previewed: Position[];
  selected: Position[];
  selectedBlinks: boolean;
  stopping: Position[];
  passing: Position[];
  route: Position[];
  tileEffect?: TileEffect | null;
  fill: boolean;
  onTile?: (position: Position) => void;
  onInspect?: (position: Position | null) => void;
  onSelectableFocus?: (position: Position) => void;
  onSelectableHover?: (position: Position | null) => void;
};

// 盤面の格子（マスと、マスとマスの間）。渡す値の中身が変わらなければ作り直さない（対戦の画面は手札・カードの動き・カメラ等で
// 何度も描き直し、そのたびに格子の 225 個（8×8）を作り直して、カードの動きや駒の歩みがかくついた。2026-11-24 オーナー）。
// 並び・座標は描くたびに新しく作られても中身で比べる。関数は BoardGrid が変わらない入口を渡すので、あるか無いかだけを比べる
const BoardCells = memo(function BoardCells({
  width,
  height,
  tiles,
  pairs,
  pieces,
  territories,
  landLevels,
  selectable,
  previewed,
  selected,
  selectedBlinks,
  stopping,
  passing,
  route,
  tileEffect,
  fill,
  onTile,
  onInspect,
  onSelectableFocus,
  onSelectableHover,
}: BoardCellsProps) {
  // マスごとの駒（駒の無いマスには同じ空の並びを渡し、駒が歩いても描き直さないようにする）
  const piecesAt = new Map<string, Piece[]>();
  for (const piece of pieces) {
    const key = `${piece.x},${piece.y}`;
    piecesAt.set(key, [...(piecesAt.get(key) ?? []), piece]);
  }
  const cells = [];
  for (let row = 0; row < 2 * height - 1; row++) {
    for (let column = 0; column < 2 * width - 1; column++) {
      const key = `${column}-${row}`;
      const x = Math.floor(column / 2);
      const y = Math.floor(row / 2);
      if (column % 2 === 0 && row % 2 === 0) {
        const tile = tileAt(tiles, { x, y });
        cells.push(
          // マスの無い所は描かない（間と同じく空白にして背景を見せる。空きは studio の編集で押す場所のためのもの）
          tile ? (
            <TileButton
              // 対戦の画面では、レベルが上がったらマスを作り直して板を落とす動きを 1 回出す
              key={
                fill
                  ? `${key}-${landLevels.find((l) => l.x === x && l.y === y)?.level ?? 1}`
                  : key
              }
              position={positionAt(x, y)}
              tile={tile}
              pair={pairLabel({ tiles, pairs }, tile)}
              pieces={piecesAt.get(`${x},${y}`) ?? NO_PIECES}
              territory={territories?.find(
                (territory) => territory.x === x && territory.y === y,
              )}
              landLevel={
                landLevels.find((land) => land.x === x && land.y === y)
                  ?.level ?? 1
              }
              previewed={previewed.some(
                (position) => position.x === x && position.y === y,
              )}
              selected={selected.some(
                (position) => position.x === x && position.y === y,
              )}
              selectedBlinks={selectedBlinks}
              stopping={stopping.some(
                (position) => position.x === x && position.y === y,
              )}
              passing={passing.some(
                (position) => position.x === x && position.y === y,
              )}
              onSelect={
                selectable.some(
                  (position) => position.x === x && position.y === y,
                )
                  ? onTile
                  : undefined
              }
              effect={
                tileEffect && tileEffect.x === x && tileEffect.y === y
                  ? tileEffect
                  : tileEffect?.kind === "approach" &&
                      tileEffect.from?.x === x &&
                      tileEffect.from?.y === y
                    ? { ...tileEffect, x, y, kind: "away" as const }
                    : undefined
              }
              onInspect={onInspect}
              onSelectableFocus={onSelectableFocus}
              onSelectableHover={onSelectableHover}
            />
          ) : (
            <span key={key} />
          ),
        );
      } else if (column % 2 === row % 2) {
        cells.push(<span key={key} />);
      } else {
        // マスとマスの間は描かない（空白にして背景を見せる。将来は背景画を敷く）。つながりの印は studio の編集のためのもの。
        // 決まったコースが通る間にだけ、進む向きの矢印を置く
        const arrows = routeArrows(route, column, row);
        cells.push(
          arrows.length > 0 ? (
            <span key={key} className={styles.routeGap}>
              {arrows.map(({ direction, step }, index) => (
                <span
                  // 同じ間を行きと帰りで 2 回通ることがある（行き止まりで折り返す）
                  // biome-ignore lint/suspicious/noArrayIndexKey: 同じ間の矢印は並びが変わらない
                  key={index}
                  className={styles.routeArrow}
                  data-direction={direction}
                  style={{ "--step": step } as CSSProperties}
                  data-testid="route-arrow"
                  aria-hidden
                >
                  <HeadingChevrons />
                </span>
              ))}
            </span>
          ) : (
            <span key={key} />
          ),
        );
      }
    }
  }

  return <>{cells}</>;
}, sameCells);

function sameCells(before: BoardCellsProps, after: BoardCellsProps): boolean {
  for (const key of Object.keys({
    ...before,
    ...after,
  }) as (keyof BoardCellsProps)[]) {
    const a = before[key];
    const b = after[key];
    if (typeof a === "function" || typeof b === "function") {
      if ((a === undefined) !== (b === undefined)) return false;
      continue;
    }
    if (!sameValue(a, b)) return false;
  }
  return true;
}

// 中身で比べる（盤面に渡す値は、数・文字・並び・入れ子の小さな物だけ）
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) =>
    sameValue(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
    ),
  );
}

// マスの部品に渡す位置と、駒の無いマスの駒の並びは、描くたびに作り直さず同じものを渡す（新しく作ると、変わっていないマスまで
// 描き直し、大きい盤面で駒が 1 歩進むたびに全部のマスを描き直してかくついた。8×8 で 4 秒に 1,152 回。2026-11-24 オーナー）
const NO_PIECES: Piece[] = [];
const POSITIONS = new Map<string, Position>();
function positionAt(x: number, y: number): Position {
  const key = `${x},${y}`;
  const found = POSITIONS.get(key);
  if (found) return found;
  const position = { x, y };
  POSITIONS.set(key, position);
  return position;
}

type RouteDirection = "right" | "left" | "down" | "up";

// 格子の間（column・row のどちらかが奇数）を通る、コースの進む向き。column が奇数なら横の間、row が奇数なら縦の間
function routeArrows(
  route: Position[],
  column: number,
  row: number,
): { direction: RouteDirection; step: number }[] {
  const directions: { direction: RouteDirection; step: number }[] = [];
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1];
    const to = route[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
    // (x,y) と (x+1,y) の間は column 2x+1・row 2y、(x,y) と (x,y+1) の間は column 2x・row 2y+1（どちらも 2 つのマスの和）
    if (from.x + to.x === column && from.y + to.y === row) {
      directions.push({
        direction: dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up",
        step: i - 1,
      });
    }
  }
  return directions;
}

export function BoardLegend() {
  return (
    <ul aria-label="凡例" className={styles.legend}>
      {LEGEND.map((sample) => (
        <li key={tileLabel(sample)}>
          <TileSample tile={sample} />
          {tileLabel(sample)}
        </li>
      ))}
    </ul>
  );
}
