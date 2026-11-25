import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PairLabel, Placement, Tile } from "./board-layout.ts";
import {
  BASE_COLOR,
  BRIDGE_COLOR,
  CHECKPOINT_COLOR,
  FACILITY_COLOR,
  LAND_COLORS,
  LEGEND,
  PAPER_GRAIN,
  paint,
  participantColor,
  TILE_SYMBOLS,
  tileName,
  tileSide,
  tileSymbol,
  tileText,
  WARP_COLOR,
} from "./board-paint.ts";

const tile = (placement: Placement, x = 0, y = 0): Tile => ({
  x,
  y,
  ...placement,
});
const land = (
  element: "FIRE" | "EARTH" | "WATER" | "WIND" | "NEUTRAL" | "MULTI",
) => tile({ __typename: "LandTile", element });
const pair = (number: number, end: 1 | 2): PairLabel => ({ number, end });
const FACILITIES = [
  "SanctuaryTile",
  "ShrineTile",
  "ProphecyShopTile",
  "CardShopTile",
] as const;

describe("paint（マスの色）", () => {
  it("土地は属性ごとのトークンの色で塗る", () => {
    assert.equal(paint(land("EARTH")).backgroundColor, "var(--land-earth)");
    assert.equal(paint(land("WIND")).backgroundColor, "var(--land-wind)");
    assert.equal(paint(land("FIRE")).backgroundColor, "var(--land-fire)");
    assert.equal(paint(land("WATER")).backgroundColor, "var(--land-water)");
    assert.equal(paint(land("NEUTRAL")).backgroundColor, "var(--land-neutral)");
  });

  it("複属性は 4 色を 4 つに分けて塗り、紙の粒を上に重ねる", () => {
    const image = String(paint(land("MULTI")).backgroundImage);
    assert.ok(image.startsWith(PAPER_GRAIN));
    assert.match(image, /conic-gradient\(.*25%.*50%.*75%/);
  });

  it("拠点・チェックポイント・転送円・橋は、それぞれのトークンの色で塗る", () => {
    assert.equal(
      paint(tile({ __typename: "BaseTile" })).backgroundColor,
      BASE_COLOR,
    );
    assert.equal(
      paint(tile({ __typename: "CheckpointTile" })).backgroundColor,
      CHECKPOINT_COLOR,
    );
    assert.equal(
      paint(tile({ __typename: "WarpTile" })).backgroundColor,
      WARP_COLOR,
    );
    assert.equal(
      paint(tile({ __typename: "BridgeTile" })).backgroundColor,
      BRIDGE_COLOR,
    );
  });

  it("施設 4 つは共通の色で塗る", () => {
    for (const kind of FACILITIES) {
      assert.equal(
        paint(tile({ __typename: kind })).backgroundColor,
        FACILITY_COLOR,
      );
    }
  });

  it("どのマスも tile-edge のインクの線で囲み、紙の粒を重ねる", () => {
    const style = paint(land("FIRE"));
    assert.equal(style.border, "var(--stroke-ink) solid var(--tile-edge)");
    assert.equal(style.backgroundImage, PAPER_GRAIN);
    // 掛け合わせでなく普通に重ねる（掛け合わせはマスごとに重い。game#148）
    assert.equal(style.backgroundBlendMode, undefined);
  });

  it("属性・種類の色はどれも違う（見分けがつく）", () => {
    const colors = [
      ...Object.values(LAND_COLORS),
      BASE_COLOR,
      CHECKPOINT_COLOR,
      WARP_COLOR,
      BRIDGE_COLOR,
      FACILITY_COLOR,
    ];

    assert.equal(new Set(colors).size, colors.length);
  });
});

describe("participantColor（参加者の色）", () => {
  it("席の順に、火・水・地・風の土地の色を割り当てる", () => {
    assert.deepEqual([0, 1, 2, 3].map(participantColor), [
      LAND_COLORS.FIRE,
      LAND_COLORS.WATER,
      LAND_COLORS.EARTH,
      LAND_COLORS.WIND,
    ]);
  });
});

describe("tileSide（マスの側面）", () => {
  const layersOf = (color?: string, level = 1) =>
    String(tileSide(color, level).boxShadow).split(/, (?=\d+px|inset)/);
  const owner = "var(--land-fire)";
  const side = `color-mix(in srgb, ${owner} 62%, var(--ink))`;

  it("上面の縁の線に続けて、持ち主の色を暗くした影を右下へ 1 つずつずらして重ね、底を tile-edge で締める", () => {
    const layers = layersOf(owner);
    assert.match(layers[0], /^inset /);
    assert.equal(layers[1], `1px 1px 0 ${side}`);
    // 縁の線 1 + 板 6 + 底の線 1
    assert.equal(layers.length, 8);
    assert.equal(layers[7], "7px 7px 0 var(--tile-edge)");
  });

  it("接地する側の影は暗くする", () => {
    assert.equal(
      layersOf(owner)[6],
      `6px 6px 0 color-mix(in srgb, ${side} 75%, var(--ink))`,
    );
  });

  it("レベルの分だけ同じ厚みの板を積み、下の板の分だけ上面を持ち上げる", () => {
    const style = tileSide(owner, 3);
    // 6px の板 3 枚（縁の線と底の線を含めて 20 個）
    assert.equal(layersOf(owner, 3).length, 20);
    assert.equal(style.transform, "translate(-12px, -12px)");
  });

  it("レベル 1 は持ち上げない", () => {
    assert.equal(tileSide(owner, 1).transform, undefined);
  });

  it("持ち主がいなければ、空き地の側面の色にする", () => {
    assert.equal(layersOf()[1], "1px 1px 0 var(--tile-side-vacant)");
  });
});

describe("tileSymbol（マスの記号）", () => {
  it("属性のある土地は、炎・山・しずく・渦", () => {
    assert.equal(tileSymbol(land("FIRE")), "fire");
    assert.equal(tileSymbol(land("EARTH")), "earth");
    assert.equal(tileSymbol(land("WATER")), "water");
    assert.equal(tileSymbol(land("WIND")), "wind");
  });

  it("無属性・複属性の土地は記号を持たない（色と名前で見分ける）", () => {
    assert.equal(tileSymbol(land("NEUTRAL")), undefined);
    assert.equal(tileSymbol(land("MULTI")), undefined);
  });

  it("拠点は城、チェックポイントは旗、施設 4 つはそれぞれの記号", () => {
    assert.equal(tileSymbol(tile({ __typename: "BaseTile" })), "base");
    assert.equal(
      tileSymbol(tile({ __typename: "CheckpointTile" })),
      "checkpoint",
    );
    const symbols = FACILITIES.map((kind) =>
      tileSymbol(tile({ __typename: kind })),
    );
    assert.deepEqual(symbols, [
      "sanctuary",
      "shrine",
      "prophecyShop",
      "cardShop",
    ]);
    for (const symbol of symbols) {
      assert.ok(symbol && TILE_SYMBOLS[symbol]);
    }
  });

  it("転送円・橋は記号の代わりに対の番号を書く", () => {
    assert.equal(tileSymbol(tile({ __typename: "WarpTile" })), undefined);
    assert.equal(tileSymbol(tile({ __typename: "BridgeTile" })), undefined);
  });
});

describe("tileText（マスの中の文字）", () => {
  it("転送円・橋は対の番号「1-1」「1-2」、相手のいないものは「?」", () => {
    const warp = tile({ __typename: "WarpTile" });
    const bridge = tile({ __typename: "BridgeTile" });

    assert.equal(tileText(warp, pair(1, 1)), "1-1");
    assert.equal(tileText(bridge, pair(2, 2)), "2-2");
    assert.equal(tileText(warp, undefined), "?");
    assert.equal(tileText(bridge, undefined), "?");
  });

  it("土地・拠点・チェックポイント・施設には文字を書かない（記号で見せる）", () => {
    assert.equal(tileText(land("FIRE"), undefined), undefined);
    assert.equal(
      tileText(tile({ __typename: "BaseTile" }), undefined),
      undefined,
    );
    assert.equal(
      tileText(tile({ __typename: "SanctuaryTile" }), undefined),
      undefined,
    );
  });
});

describe("LEGEND", () => {
  it("studio の道具と同じ 14 個", () => {
    assert.equal(LEGEND.length, 14);
  });
});

describe("tileName（マスの名前）", () => {
  const origin = { x: 2, y: 0 };

  it("座標と種類が付く", () => {
    assert.equal(
      tileName(origin, tile({ __typename: "BaseTile" }), undefined),
      "(2, 0) のマス 拠点",
    );
  });

  it("土地は属性つきの名前になる", () => {
    assert.equal(
      tileName({ x: 1, y: 0 }, land("FIRE"), undefined),
      "(1, 0) のマス 火属性の土地",
    );
  });

  it("施設は種類の名前になる", () => {
    assert.equal(
      tileName(origin, tile({ __typename: "SanctuaryTile" }), undefined),
      "(2, 0) のマス 聖堂",
    );
  });

  it("対になっている転送円・橋には番号が付く", () => {
    assert.equal(
      tileName(origin, tile({ __typename: "WarpTile" }), pair(1, 1)),
      "(2, 0) のマス 転送円 1-1",
    );
    assert.equal(
      tileName(origin, tile({ __typename: "BridgeTile" }), pair(2, 2)),
      "(2, 0) のマス 橋 2-2",
    );
  });

  it("相手のいない転送円・橋は「相手なし」", () => {
    assert.equal(
      tileName(origin, tile({ __typename: "WarpTile" }), undefined),
      "(2, 0) のマス 転送円 相手なし",
    );
    assert.equal(
      tileName(origin, tile({ __typename: "BridgeTile" }), undefined),
      "(2, 0) のマス 橋 相手なし",
    );
  });

  it("転送円・橋以外には番号が付かない", () => {
    assert.equal(
      tileName(origin, land("FIRE"), pair(1, 1)),
      "(2, 0) のマス 火属性の土地",
    );
  });
});
