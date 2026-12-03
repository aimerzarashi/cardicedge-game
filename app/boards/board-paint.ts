import type { CSSProperties } from "react";
import {
  isPairableKind,
  type PairLabel,
  PLACEMENTS,
  type Position,
  type Tile,
  tileLabel,
} from "./board-layout.ts";

// 格子の色・記号・文字・マスの名前。部品（board-grid.tsx）から React を抜いた純粋な関数と定数で、studio の app/boards/board-paint.ts から
// 写したもの（片方を変えたらもう片方もそろえる）。写したあとの違いは、印（Mark）・相手待ち・つながりの印の色（CONNECTED・DISCONNECTED）を持たないことと、
// マスの無い所を描かないため paint がマスの無い場合を受けないこと。
// 部品の中に置かないのは、JSX を含む .tsx は node --test で読めず、単体テストにできないため
//
// 色の値はここに書かず、デザインシステムのトークン（app/design/tokens.css の CSS 変数）を参照する（game#116）。
// 属性の色の割り当て（火は赤・地は緑・水は青・風は黄土色・無は灰色、拠点は紫、チェックポイントは桃色）はオーナーの決定どおり

const FIRE = "var(--land-fire)";
const EARTH = "var(--land-earth)";
const WATER = "var(--land-water)";
const WIND = "var(--land-wind)";
export const LAND_COLORS = {
  FIRE,
  EARTH,
  WATER,
  WIND,
  NEUTRAL: "var(--land-neutral)",
  // 4 色を 4 つに分けて塗る（色の分かれ目が複属性の印）
  MULTI: `conic-gradient(${FIRE} 0 25%, ${EARTH} 0 50%, ${WATER} 0 75%, ${WIND} 0)`,
};
export const BASE_COLOR = "var(--tile-base)";
export const CHECKPOINT_COLOR = "var(--tile-checkpoint)";
export const WARP_COLOR = "var(--tile-warp)";
export const BRIDGE_COLOR = "var(--tile-bridge)";
export const FACILITY_COLOR = "var(--tile-facility)";
// 盤面の地図の紙と、その外の木の卓
export const BOARD_BACKGROUND = "var(--board-bg)";
export const TABLE_BACKGROUND = "var(--table)";

// 紙の粒の質感（ノイズ）。色が濁らないよう薄く multiply で重ねる（デザインシステムの Tile）
export const PAPER_GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .23 0 0 0 0 .16 0 0 0 0 .12 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='96' height='96' filter='url(%23n)' opacity='.45'/%3E%3C/svg%3E\")";

// 対戦の参加者の色（席の順。game だけ）。新しい色を増やさず、土地の 4 色を使う（2026-11-08 オーナー）
export const PARTICIPANT_COLORS = [FIRE, WATER, EARTH, WIND];

export function participantColor(seat: number): string {
  return PARTICIPANT_COLORS[seat % PARTICIPANT_COLORS.length];
}

// 持ち主の色をインク寄りに暗くした、領地の側面と立ち絵の台座の側面の色
export function darken(color: string): string {
  return `color-mix(in srgb, ${color} 62%, var(--ink))`;
}

// マスの線画の記号（24 × 24 の枠。デザインシステムの「マスの色と記号」）。仮の線画で、絵の担当が決まったら同じ決まりで描き直す
export const TILE_SYMBOLS = {
  fire: "M12 2.5c.8 3.6 5.8 5.6 5.8 11.2a5.8 5.8 0 0 1-11.6 0c0-2.8 1.6-4.6 2.8-5.6.1 1.8.9 2.9 1.9 3.1C10.6 7.6 10 5.4 12 2.5zM12 13c1.6 1.4 2.4 2.6 2.4 4a2.4 2.4 0 0 1-4.8 0c0-1.2.9-2.4 2.4-4z",
  earth: "M2.5 19.5 9 7.5l3.6 6 2.6-3.6 6.3 9.6zM6.6 11.8l2.4 1.4 2-1.1",
  water:
    "M12 2.8c2.9 4.5 6.6 8.2 6.6 12a6.6 6.6 0 0 1-13.2 0c0-3.8 3.7-7.5 6.6-12zM9 15.5a3 3 0 0 0 3 3",
  wind: "M3 9h10.5a3 3 0 1 0-3-3M3 14h14.5a3 3 0 1 1-3 3M3 19h6",
  base: "M4 20.5V7h3v2.5h2.5V7h5v2.5H17V7h3v13.5h-5.5v-4a2.5 2.5 0 0 0-5 0v4z",
  // 門にせず旗だけにする（名札のチェックポイントの旗とそろえる。門と重ねると小さいマスで線が込み、旗がつぶれた。
  // 足元の台の線は、小さく描いても立っている旗に見えるように。2026-11-22 オーナー。game#132）
  checkpoint: "M8.5 19V6M6 19h5M8.5 6h9.5l-2 2.75 2 2.75H8.5",
  sanctuary: "M5 21v-9l7-5 7 5v9zM12 2v5M10 4h4M10 21v-3.5a2 2 0 0 1 4 0V21",
  shrine: "M2.5 11 12 4.5l9.5 6.5zM6.5 11h11v9.5h-11zM10 20.5v-5h4v5",
  prophecyShop:
    "M12 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM7 21.5h10l-2-4H9zM9 9.5a3.5 3.5 0 0 1 3-2.5",
  cardShop: "M3.3 7.6l7.8-1.7 2.9 13.7-7.8 1.7zM12.4 4.4l7.9 1.4-2.4 13.8",
} as const;
export type TileSymbol = keyof typeof TILE_SYMBOLS;

// マスの中央の記号。無属性・複属性の土地は記号を持たず、色と名前で見分ける。転送円・橋は記号の代わりに対の番号を書く（tileText）
export function tileSymbol(tile: Tile): TileSymbol | undefined {
  switch (tile.__typename) {
    case "LandTile":
      switch (tile.element) {
        case "FIRE":
          return "fire";
        case "EARTH":
          return "earth";
        case "WATER":
          return "water";
        case "WIND":
          return "wind";
        default:
          return undefined;
      }
    case "BaseTile":
      return "base";
    case "CheckpointTile":
      return "checkpoint";
    case "SanctuaryTile":
      return "sanctuary";
    case "ShrineTile":
      return "shrine";
    case "ProphecyShopTile":
      return "prophecyShop";
    case "CardShopTile":
      return "cardShop";
    default:
      return undefined;
  }
}

// 板 1 枚の厚み（盤面の座標の px。tile-thickness と同じ値）。マスの間（LINK）より小さくして、隣のマスにかからないようにする。レベルの分だけ積むので、
// 10px ではレベル 5 で 50px になり盤面を覆う。1 枚目だけ厚くすると上の板が溝のように見えたため、どの板も同じ厚みで薄くした
// （2026-11-15 オーナー。game#99）。box-shadow の数を数で作るため、CSS 変数ではなく値で持つ
const TILE_THICKNESS = 6;
const TILE_SIDE_SHADE = 2;

// マスを厚みのある板に見せる側面。領地は持ち主の色を暗くした色、空きは tile-side-vacant。盤面は rotate(45deg) しているので、右下へずらした影を重ねると
// 画面の真下へ伸びる。CSS の 3D 変形にしないのは、格子全体の回転とつぶし（scaleY）の中で奥行きを合わせる手間に対して、見えるのが手前の 2 辺だけのため。
// レベルの分だけ板を積む。下へ伸ばすとマスの間を超えて隣のマスにかかるので、上面を左上（画面の真上）へ持ち上げる（2026-11-08 オーナー）。
// 上面の手前の縁（shadow-tile-inset）も、回した後の手前（回す前の右下）へ向けるため、トークンの値をそのまま使わず右下へずらす
export function tileSide(owner?: string, level = 1): CSSProperties {
  const color = tileSideColor(owner);
  const slabs = Math.max(level, 1);
  const depth = TILE_THICKNESS * slabs;
  const sides = Array.from({ length: depth }, (_, i) => {
    // 板ごとに接地する側を暗くして、積み重なって見えるようにする
    const shaded =
      (i % TILE_THICKNESS) + 1 > TILE_THICKNESS - TILE_SIDE_SHADE
        ? `color-mix(in srgb, ${color} 75%, var(--ink))`
        : color;
    return `${i + 1}px ${i + 1}px 0 ${shaded}`;
  });
  const lift = TILE_THICKNESS * (slabs - 1);
  return {
    borderRadius: "var(--radius-tile)",
    boxShadow: [
      "inset -2px -2px 0 rgb(59 42 32 / 0.18)",
      ...sides,
      // 底を tile-edge の線で締める
      `${depth + 1}px ${depth + 1}px 0 var(--tile-edge)`,
    ].join(", "),
    ...(lift > 0 && { transform: `translate(${-lift}px, ${-lift}px)` }),
  };
}

// 手放したマスの側面（game#140）。板の数（--slabs）と側面の色（--side-color）を、登録した CSS の値（board.module.css の
// @property）で持ち、transition で板を 1 枚ずつ外して色を抜く。tileSide の影は板の数で並びの長さが変わり、影の並びの transition は
// 足りない分を透明な影から伸ばして補うため、板が 1 枚ずつ外れずに全部が縮んで見える。そこで、はじめの板の数（level）の分だけ影を並べ、
// 今の板の数より下の影を一番下の板の位置に重ねて隠す。板の数を 1 にしたときに tileSide(undefined, 1) と同じ見た目になる
export function tileSideBySlabs(level: number): CSSProperties {
  const depth = TILE_THICKNESS * Math.max(level, 1);
  const bottom = `var(--slabs) * ${TILE_THICKNESS}`;
  const sides = Array.from({ length: depth }, (_, i) => {
    const shaded =
      (i % TILE_THICKNESS) + 1 > TILE_THICKNESS - TILE_SIDE_SHADE
        ? "color-mix(in srgb, var(--side-color) 75%, var(--ink))"
        : "var(--side-color)";
    const offset = `calc(min(${i + 1}, ${bottom}) * 1px)`;
    return `${offset} ${offset} 0 ${shaded}`;
  });
  const edge = `calc((${bottom} + 1) * 1px)`;
  const lift = `calc((var(--slabs) - 1) * ${-TILE_THICKNESS}px)`;
  return {
    borderRadius: "var(--radius-tile)",
    boxShadow: [
      "inset -2px -2px 0 rgb(59 42 32 / 0.18)",
      ...sides,
      `${edge} ${edge} 0 var(--tile-edge)`,
    ].join(", "),
    transform: `translate(${lift}, ${lift})`,
  };
}

// 側面の色（tileSide と同じ。領地は持ち主の色を暗くした色、空きは tile-side-vacant）
export function tileSideColor(owner?: string): string {
  return owner ? darken(owner) : "var(--tile-side-vacant)";
}

// 凡例は、studio の道具と同じ並びのマスの見本（PLACEMENTS から作る）
export const LEGEND: Tile[] = PLACEMENTS.map((placement) => ({
  x: 0,
  y: 0,
  ...placement,
}));

function fill(tile: Tile): string {
  switch (tile.__typename) {
    case "BaseTile":
      return BASE_COLOR;
    case "CheckpointTile":
      return CHECKPOINT_COLOR;
    case "LandTile":
      return LAND_COLORS[tile.element];
    case "WarpTile":
      return WARP_COLOR;
    case "BridgeTile":
      return BRIDGE_COLOR;
    case "SanctuaryTile":
    case "ShrineTile":
    case "ProphecyShopTile":
    case "CardShopTile":
      return FACILITY_COLOR;
  }
}

// マスの塗り。色面に紙の粒を薄く重ね、tile-edge のインクの線で囲む
export function paint(tile: Tile): CSSProperties {
  const color = fill(tile);
  const gradient = color.startsWith("conic-gradient");
  return {
    border: "var(--stroke-ink) solid var(--tile-edge)",
    backgroundColor: gradient ? undefined : color,
    // 紙の目は掛け合わせ（multiply）でなく普通に重ねる。半透明の茶色の点なので見た目はほぼ同じで、掛け合わせはマスごとに重く、倍率が
    // 変わるたびの描き直しがマスの多い盤面ほど遅れた（game#148）
    backgroundImage: gradient ? `${PAPER_GRAIN}, ${color}` : PAPER_GRAIN,
  };
}

// マスの中に書く文字（転送円・橋の対の番号だけ。相手のいないものは「?」）。施設は記号で見せる（tileSymbol）
export function tileText(
  tile: Tile,
  pair: PairLabel | undefined,
): string | undefined {
  switch (tile.__typename) {
    case "WarpTile":
    case "BridgeTile":
      return pair ? `${pair.number}-${pair.end}` : "?";
    default:
      return undefined;
  }
}

// マスの名前（読み上げとテストの手がかり）。種類が付き、転送円・橋には対の番号（なければ「相手なし」）を添える
export function tileName(
  position: Position,
  tile: Tile,
  pair: PairLabel | undefined,
): string {
  const pairName = isPairableKind(tile.__typename)
    ? ` ${pair ? `${pair.number}-${pair.end}` : "相手なし"}`
    : "";
  return `(${position.x}, ${position.y}) のマス ${tileLabel(tile)}${pairName}`;
}
