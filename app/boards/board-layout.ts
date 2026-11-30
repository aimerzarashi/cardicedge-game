import type { BoardTileElement } from "@/graphql/graphql";

// ボードの格子の形（座標は core と同じ 0 始まりの (列, 行)）。studio の app/boards/board-layout.ts から、表示に要るものだけを写した
// （編集の関数 placeTile・removeTile・toggleConnection・pressPairable・isTileKind・isTileElement と、つながりの型・関数、印（Mark）は、game では使わないため写していない。
// game の格子はマスとマスの間を描かない）。片方を変えたらもう片方もそろえる

export type Position = { x: number; y: number };
// core の出力（LandTile・BaseTile・CheckpointTile）と同じ形で、種類は __typename で見分ける。属性は土地だけが必ず持つ
export type Placement =
  | { __typename: "LandTile"; element: BoardTileElement }
  | { __typename: "BaseTile" }
  | { __typename: "CheckpointTile" }
  | { __typename: "WarpTile" }
  | { __typename: "BridgeTile" }
  | { __typename: "SanctuaryTile" }
  | { __typename: "ShrineTile" }
  | { __typename: "ProphecyShopTile" }
  | { __typename: "CardShopTile" };
export type Tile = Position & Placement;
// 転送円どうし・橋どうしの対（向きは無い）。a は core が返す向きのまま（座標が小さい側）
export type Pair = { a: Position; b: Position };
// 対戦で参加者が立っているマスに出す印（game だけ。label は席の番号等の短い文字）
// current は今の番の人の駒（台のまわりを honey の輪で囲む）
// マスの上の立ち位置（マスを回す前の正方形の上での割合。上から・左から）。盤面の描き方と演出の的は、どちらもここから決める
// （2026-11-29 オーナー。演出がマスの中心を的にしていて、コマ・クリーチャーの立つ所とずれた。game#152）。
// 立ち位置は立ち絵の足元（2026-11-29 に、立ち絵の中心から変えた）。回した後の見た目では、上 + 左 が奥行（0 が奥の角・200 が
// 手前の角）、左 − 上 が左右（−100 が左の角・100 が右の角）。クリーチャーは 1 マスに最大 2 体なので、1 体のときはマスの中央、
// 侵略の間は守る側と攻める側が左右で対峙する（2026-11-29 オーナー）。同じマスのコマは、コマの立ち位置から横に詰めて並べる
export const TILE_SPOTS = {
  // 領地のクリーチャーの立ち絵（倒れる・手放して沈むのも同じ所）
  creature: { top: 55, left: 55 },
  // 侵略の間（攻める立ち絵が横に立ってから、勝ち負けの動きまで）の、守るクリーチャーの立ち絵。クリーチャーは 1 マスに最大 2 体
  // なので、1 体のときは creature、侵略の間は defender と approach で対峙させる（2026-11-29 オーナー）
  defender: { top: 80, left: 30 },
  // 侵略するクリーチャーが、守る立ち絵の横に立つ所（game#140）
  approach: { top: 30, left: 80 },
  // 今の番の人（操作している人）のコマ。番の人のコマはいつもここに立つ（2026-11-29 オーナー）
  piece: { top: 51, left: 100 },
  // ほかの人のコマ。同じマスのほかの人は、ここから横に詰めて並べる。番が替わると、コマはこの 2 つの立ち位置の間を動いて入れ替わる
  others: { top: 100, left: 51 },
  // 通行料（または AT・HP）の札（手前の角）
  toll: { top: 100, left: 100 },
} as const;
export type TileSpot = keyof typeof TILE_SPOTS;
// 立ち絵の元の大きさ（px）と倍率。盤面（board-grid.tsx）が CSS の変数で渡し、立ち絵の大きさ・足元の合わせ・コマの並びの間隔・
// 立ち絵に付く動きの距離（board.module.css）と演出の的（card-motion.tsx）は、どれもここから決める（2026-11-29 オーナー「一か所の
// 変更ですべてに反映」。クリーチャーの倍率 1.5・コマの倍率 1.2 は同じ日にオーナーと決めた）。overlap は同じ立ち位置に並べるコマどうしの重なり
export const STANDEES = {
  creature: { width: 24, height: 34, scale: 1.5 },
  piece: { width: 22, height: 34, scale: 1.2, overlap: 8 },
} as const;
export type StandeeKind = keyof typeof STANDEES;
// 立ち位置に立てる立ち絵の種類（通行料の札は立ち絵でない）
export function standeeOf(spot: TileSpot): StandeeKind {
  return spot === "piece" || spot === "others" ? "piece" : "creature";
}
// 立ち絵の足元を立ち位置に合わせるため、立ち絵の中心を画面の真上へずらす量（px。倍率を掛ける前。立ち絵の高さの半分）
export function standeeLift(kind: StandeeKind): number {
  return STANDEES[kind].height / 2;
}

export type Piece = Position & {
  label: string;
  color?: string;
  current?: boolean;
  // 自分の番で操作を待っている駒（ときどき跳ねて、どこにいるかを知らせる）
  beckon?: boolean;
  // 進んできた向き（最後の 1 歩の向き。dx・dy は -1・0・1）。対戦の画面で、駒の足元に向きの矢印を描く
  heading?: { dx: number; dy: number };
  // 場所だけ取って見せない駒（対戦の画面で、枯渇したコマが拠点へ飛ぶ間に、着地する所を先に空けておく。game#152）
  hidden?: boolean;
};
// 対戦の領地の印（game だけ。number は配置したクリーチャーの ID、level は土地のレベル、toll は通行料、creature はそこにいるクリーチャーの名前、attack と hitPoints はその AT と今の HP、color は持ち主の色）
export type TerritoryMark = Position & {
  number: number;
  toll: number;
  creature: string;
  attack: number;
  hitPoints: number;
  color: string;
};

export const TILE_KIND_LABELS: Record<Placement["__typename"], string> = {
  LandTile: "土地",
  BaseTile: "拠点",
  CheckpointTile: "チェックポイント",
  WarpTile: "転送円",
  BridgeTile: "橋",
  SanctuaryTile: "聖堂",
  ShrineTile: "ほこら",
  ProphecyShopTile: "占い館",
  CardShopTile: "カード屋",
};

// 並びは凡例の並び（火・地・水・風・無・複）
export const ELEMENT_LABELS: Record<BoardTileElement, string> = {
  FIRE: "火",
  EARTH: "地",
  WATER: "水",
  WIND: "風",
  NEUTRAL: "無",
  MULTI: "複",
};

// 土地は属性つきの名前（「火属性の土地」）で呼ぶ
export function tileLabel(placement: Placement): string {
  return placement.__typename === "LandTile"
    ? `${ELEMENT_LABELS[placement.element]}属性の${TILE_KIND_LABELS.LandTile}`
    : TILE_KIND_LABELS[placement.__typename];
}

// 凡例の並び（拠点・チェックポイント・土地 6 つ・転送円・橋・施設 4 つ）。studio の PLACEMENTS と同じ並び
export const PLACEMENTS: Placement[] = [
  { __typename: "BaseTile" },
  { __typename: "CheckpointTile" },
  ...(Object.keys(ELEMENT_LABELS) as BoardTileElement[]).map((element) => ({
    __typename: "LandTile" as const,
    element,
  })),
  { __typename: "WarpTile" },
  { __typename: "BridgeTile" },
  { __typename: "SanctuaryTile" },
  { __typename: "ShrineTile" },
  { __typename: "ProphecyShopTile" },
  { __typename: "CardShopTile" },
];

export function samePosition(p: Position, q: Position): boolean {
  return p.x === q.x && p.y === q.y;
}

export function tileAt(tiles: Tile[], position: Position): Tile | undefined {
  return tiles.find((tile) => samePosition(tile, position));
}

export type PairableKind = "WarpTile" | "BridgeTile";

export function isPairableKind(
  kind: Placement["__typename"],
): kind is PairableKind {
  return kind === "WarpTile" || kind === "BridgeTile";
}

function pairAt(pairs: Pair[], position: Position): Pair | undefined {
  return pairs.find(
    (pair) => samePosition(pair.a, position) || samePosition(pair.b, position),
  );
}

// 転送円・橋の見分け。番号は、同じ種類の対の中での並び（pairs の順）で 1 から振り、端は a が 1・b が 2（「1-1」「1-2」）。相手のいないものは番号を持たない
export type PairLabel = { number: number; end: 1 | 2 };

export function pairLabel(
  { tiles, pairs }: { tiles: Tile[]; pairs: Pair[] },
  tile: Tile,
): PairLabel | undefined {
  const pair = pairAt(pairs, tile);
  if (!pair) {
    return undefined;
  }
  const number =
    pairs
      .filter((other) => tileAt(tiles, other.a)?.__typename === tile.__typename)
      .indexOf(pair) + 1;
  return { number, end: samePosition(pair.a, tile) ? 1 : 2 };
}
