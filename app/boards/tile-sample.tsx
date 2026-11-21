import styles from "./board.module.css";
import type { Tile } from "./board-layout";
import {
  paint,
  TILE_SYMBOLS,
  type TileSymbol,
  tileSymbol,
} from "./board-paint";

// マスの線画の記号。紙の色の太い線を下に敷き、その上にインクの線を引く（暗いマスの上でも線が沈まないように）
export function TileSymbolMark({ symbol }: { symbol: TileSymbol }) {
  return (
    <svg className={styles.symbol} viewBox="0 0 24 24" aria-hidden="true">
      <path className={styles.symbolHalo} d={TILE_SYMBOLS[symbol]} />
      <path className={styles.symbolLine} d={TILE_SYMBOLS[symbol]} />
    </svg>
  );
}

// マスの見本（凡例・一覧のマスの数の札）。マスと同じ塗りと記号を小さな角丸の札に載せる。
// 格子の部品（Client Component）とボードの一覧（Server Component）の両方が使うため、状態も処理も持たない部品にしている
export function TileSample({ tile }: { tile: Tile }) {
  const symbol = tileSymbol(tile);
  return (
    <span
      aria-hidden
      className={styles.legendSample}
      style={{ ...paint(tile), borderRadius: "var(--radius-sm)" }}
    >
      {symbol && <TileSymbolMark symbol={symbol} />}
    </span>
  );
}
