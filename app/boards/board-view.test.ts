import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  boardShortcut,
  centerOn,
  clamp,
  fitView,
  initialView,
  LINK,
  LINK_CSS,
  MAX_SCALE,
  MIN_SCALE,
  span,
  TILE,
  tracks,
  viewAt,
  zoomAt,
} from "./board-view.ts";

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

describe("span", () => {
  it("マスの一辺とつながりの幅から、個数ぶんの長さを出す", () => {
    assert.equal(span(1), TILE);
    assert.equal(span(3), 3 * TILE + 2 * LINK);
  });
});

describe("tracks", () => {
  it("マス・間・マスの順に並べる", () => {
    assert.equal(
      tracks(3, TILE),
      `${TILE}px ${LINK_CSS} ${TILE}px ${LINK_CSS} ${TILE}px`,
    );
  });

  it("幅 1 のときも repeat を使わずに 1 つだけ並べる", () => {
    assert.equal(tracks(1, TILE), `${TILE}px`);
  });
});

describe("clamp", () => {
  it("倍率を下限・上限の中に収める", () => {
    assert.equal(clamp(0), MIN_SCALE);
    assert.equal(clamp(100), MAX_SCALE);
    assert.equal(clamp(1), 1);
  });
});

describe("fitView", () => {
  const size = { width: 800, height: 448 };

  it("全体が枠に収まる倍率になる", () => {
    const view = fitView(size, 8, 8);
    const boundsW = (span(8) + span(8)) / Math.SQRT2;

    assert.ok(view.scale * boundsW <= size.width);
    assert.ok((view.scale * boundsW) / 2 <= size.height);
  });

  it("倍率は下限・上限の中に収まる", () => {
    assert.equal(fitView({ width: 1, height: 1 }, 30, 30).scale, MIN_SCALE);
    assert.equal(fitView({ width: 1e6, height: 1e6 }, 1, 1).scale, MAX_SCALE);
  });

  it("全体を枠の中央に置く（左右対称なボードは、回した形の横幅の中心が枠の中心）", () => {
    const view = fitView(size, 8, 8);
    // 回した形の横は x − gridH/√2 〜 x + gridW/√2（倍率を掛ける）。正方形なので中心は x
    near(view.x, size.width / 2);
  });
});

describe("zoomAt", () => {
  it("指した点を動かさずに倍率を変える", () => {
    const view = { scale: 1, x: 100, y: 50 };
    const zoomed = zoomAt(view, 2, 300, 200);

    assert.equal(zoomed.scale, 2);
    // 指した点に重なっていた元の座標（(300 − x) / scale）が、倍率を変えても同じ点に重なる
    near((300 - zoomed.x) / zoomed.scale, (300 - view.x) / view.scale);
    near((200 - zoomed.y) / zoomed.scale, (200 - view.y) / view.scale);
  });

  it("倍率は上限を超えない。上限のときは位置も動かない", () => {
    const view = { scale: MAX_SCALE, x: 100, y: 50 };

    assert.deepEqual(zoomAt(view, 2, 300, 200), view);
  });
});

describe("boardShortcut", () => {
  const key = (code: string, rest = {}) => ({
    code,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    target: null,
    ...rest,
  });

  it("Z・X・0 のキーの位置を操作に対応させる", () => {
    assert.equal(boardShortcut(key("KeyZ")), "zoomIn");
    assert.equal(boardShortcut(key("KeyX")), "zoomOut");
    assert.equal(boardShortcut(key("Digit0")), "fit");
    assert.equal(boardShortcut(key("Numpad0")), "fit");
  });

  it("ほかのキーは操作にしない", () => {
    assert.equal(boardShortcut(key("KeyA")), undefined);
    // 通行料と AT・HP の手での切り替え（T）は削除した（2026-11-30 オーナー）
    assert.equal(boardShortcut(key("KeyT")), undefined);
  });

  for (const modifier of [
    "shiftKey",
    "ctrlKey",
    "metaKey",
    "altKey",
    "repeat",
  ]) {
    it(`${modifier} のときは効かせない`, () => {
      assert.equal(boardShortcut(key("KeyZ", { [modifier]: true })), undefined);
    });
  }

  for (const tagName of ["INPUT", "SELECT", "TEXTAREA"]) {
    it(`${tagName} の中では効かせない`, () => {
      assert.equal(
        boardShortcut(key("KeyZ", { target: { tagName } })),
        undefined,
      );
    });
  }

  it("編集できる要素の中では効かせない", () => {
    assert.equal(
      boardShortcut(
        key("KeyZ", { target: { tagName: "DIV", isContentEditable: true } }),
      ),
      undefined,
    );
  });

  it("ボタンにフォーカスがあっても効く", () => {
    assert.equal(
      boardShortcut(key("KeyZ", { target: { tagName: "BUTTON" } })),
      "zoomIn",
    );
  });
});

describe("initialView（最初の倍率）", () => {
  const size = { width: 800, height: 600 };

  it("倍率を渡さなければ、全体が収まる倍率", () => {
    assert.deepEqual(initialView(size, 5, 4), fitView(size, 5, 4));
  });

  it("倍率を渡すと、盤面の大きさによらずその倍率で、盤面の全体の中央を枠の中央に置く", () => {
    for (const [width, height] of [
      [2, 1],
      [8, 8],
    ] as const) {
      const view = initialView(size, width, height, 1.4);
      assert.equal(view.scale, 1.4);
      assert.deepEqual(view, viewAt(size, width, height, 1.4));
    }
  });

  it("全体が収まる倍率は、その倍率で盤面の全体の中央を枠の中央に置いたもの", () => {
    const fit = fitView(size, 5, 4);
    assert.deepEqual(fit, viewAt(size, 5, 4, fit.scale));
  });
});

describe("centerOn（カメラ）", () => {
  const size = { width: 800, height: 448 };

  it("倍率は変えない", () => {
    assert.equal(
      centerOn({ scale: 0.7, x: 10, y: 20 }, size, { x: 3, y: 4 }).scale,
      0.7,
    );
  });

  it("(0, 0) のマスの中心を、枠の中央へ動かす", () => {
    const view = centerOn({ scale: 1, x: 0, y: 0 }, size, { x: 0, y: 0 });
    assert.ok(Math.abs(view.x - size.width / 2) < 1e-9);
    assert.ok(
      Math.abs(view.y - (size.height / 2 - TILE / Math.SQRT2 / 2)) < 1e-9,
    );
  });
});

describe("マスの大きさとデザインのトークン", () => {
  // TILE・LINK とトークン（tile-size・tile-gap）は同じ値を 2 か所に持つので、ずれたら気づけるようにする（game#152）
  it("TILE・LINK がトークンの tile-size・tile-gap と同じ", async () => {
    const { readFile } = await import("node:fs/promises");
    const tokens = JSON.parse(
      await readFile(new URL("../design/tokens.json", import.meta.url), "utf8"),
    ) as { spacing: { tokens: { name: string; value: string }[] } };
    const tokenValue = (name: string) =>
      tokens.spacing.tokens.find((token) => token.name === name)?.value;
    assert.equal(tokenValue("tile-size"), `${TILE}px`);
    assert.equal(tokenValue("tile-gap"), `${LINK}px`);
  });
});
