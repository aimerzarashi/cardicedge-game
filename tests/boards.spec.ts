import type { Page } from "@playwright/test";
import { login, seedPlayer } from "./account";
import { expect, test } from "./fixtures";

async function openBoards(page: Page) {
  await login(page, seedPlayer.email, seedPlayer.password);
  await expect(page.getByTestId("player-email")).toHaveText(seedPlayer.email);
  await page.getByRole("link", { name: "ボード" }).click();
  await expect(page).toHaveURL(/\/boards$/);
}

function scale(page: Page) {
  return page.locator("[data-scale]");
}

async function scaleOf(page: Page) {
  return Number(await scale(page).getAttribute("data-scale"));
}

// 一覧は 1 ボード 1 行（studio と同じ形）
function boardRows(page: Page) {
  return page.locator("tbody tr");
}

// マスの数の札（凡例と同じ並び。種類の名前は読み上げ用の見えない文字）
function tileCounts(
  base: number,
  checkpoint: number,
  lands: [number, number, number, number, number, number],
  specials: [number, number, number, number, number, number],
) {
  const landNames = ["火", "地", "水", "風", "無", "複"].map(
    (element) => `${element}属性の土地`,
  );
  const specialNames = ["転送円", "橋", "聖堂", "ほこら", "占い館", "カード屋"];
  return [
    `拠点 ${base}`,
    `チェックポイント ${checkpoint}`,
    ...landNames.map((name, i) => `${name} ${lands[i]}`),
    ...specialNames.map((name, i) => `${name} ${specials[i]}`),
  ];
}

test("一覧に公開中のボードが名前の順に出て、使用不可のボードは出ない", async ({
  page,
}) => {
  await openBoards(page);

  const rows = boardRows(page);
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("公開中A");
  await expect(rows.nth(0)).toContainText("2×1");
  await expect(rows.nth(1)).toContainText("公開中B");
  await expect(rows.nth(1)).toContainText("3×2");
  await expect(rows.nth(2)).toContainText("公開中C");
  await expect(rows.nth(2)).toContainText("6×2");
  await expect(rows.nth(3)).toContainText("公開中D");
  await expect(rows.nth(3)).toContainText("8×1");
  await expect(page.getByText("使用不可")).toHaveCount(0);
});

test("一覧に、ボードごとのマスの数と既定のルールが出る", async ({ page }) => {
  await openBoards(page);

  const rows = boardRows(page);
  const counts = (row: number) =>
    rows.nth(row).getByRole("list", { name: "マスの数" }).getByRole("listitem");
  await expect(counts(0)).toHaveText(
    tileCounts(1, 1, [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]),
  );
  await expect(counts(1)).toHaveText(
    tileCounts(1, 1, [1, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0]),
  );
  await expect(counts(2)).toHaveText(
    tileCounts(1, 1, [0, 0, 0, 0, 0, 0], [4, 2, 1, 1, 1, 1]),
  );
  // 既定のルールは 1 項目 1 列（見出しの並び: 目標・開始時・周回・領地 1 つあたり・チェックポイント・ラウンドの上限・最小・最大・土地の価値の基準）
  await expect(
    page.getByRole("columnheader", { name: "目標の魔力" }),
  ).toBeVisible();
  await expect(rows.nth(0).getByRole("cell")).toContainText([
    "8000",
    "600",
    "300",
    "100",
    "30",
    "1",
    "6",
  ]);
  await expect(rows.nth(1).getByRole("cell")).toContainText([
    "5000",
    "0",
    "200",
    "50",
    "20",
    "2",
    "12",
  ]);
});

test("詳細に、既定のルールの 8 つの値が出る", async ({ page }) => {
  await openBoards(page);

  await page.getByRole("link", { name: "公開中B" }).click();

  const rules = page.getByRole("region", { name: "既定のルール" });
  await expect(rules.getByText("対戦を始めるときに変えられる")).toBeVisible();
  await expect(rules.locator("dt")).toHaveText([
    "目標の魔力",
    "開始時の魔力",
    "周回のボーナス",
    "チェックポイントのボーナス",
    "ラウンドの上限",
    "サイコロの目（最小）",
    "サイコロの目（最大）",
    "土地の価値の基準",
    "周回のボーナス（領地 1 つあたり）",
  ]);
  await expect(rules.locator("dd")).toHaveText([
    "5000",
    "0",
    "200",
    "50",
    "20",
    "2",
    "12",
    "100",
    "20",
  ]);
});

test("一覧から開いたボードに、置いてあるマスが種類と属性つきで出て、マスの無い所は描かれず、凡例に 14 個出る", async ({
  page,
}) => {
  await openBoards(page);

  await page.getByRole("link", { name: "公開中B" }).click();

  await expect(page.getByRole("heading", { name: "公開中B" })).toBeVisible();
  const grid = page.getByRole("group", { name: "ボードの格子" });
  await expect(grid.getByLabel("(0, 0) のマス 拠点")).toBeAttached();
  await expect(grid.getByLabel("(1, 0) のマス 火属性の土地")).toBeAttached();
  await expect(
    grid.getByLabel("(2, 0) のマス チェックポイント"),
  ).toBeAttached();
  await expect(grid.getByLabel("(1, 1) のマス 複属性の土地")).toBeAttached();
  // マスの無い所は描かない
  await expect(grid.getByLabel(/^\(0, 1\) のマス/)).toHaveCount(0);
  await expect(page.getByLabel("凡例").locator("li")).toHaveText([
    "拠点",
    "チェックポイント",
    "火属性の土地",
    "地属性の土地",
    "水属性の土地",
    "風属性の土地",
    "無属性の土地",
    "複属性の土地",
    "転送円",
    "橋",
    "聖堂",
    "ほこら",
    "占い館",
    "カード屋",
  ]);
  // マスとマスの間は描かない（つながりの印は studio の編集のためのもの）
  await expect(grid.getByRole("button", { name: /のつながり$/ })).toHaveCount(
    0,
  );
});

test("拡大・縮小・全体を表示のボタンで、表示の倍率が変わる", async ({
  page,
}) => {
  await openBoards(page);
  await page.getByRole("link", { name: "公開中A" }).click();
  await expect(scale(page)).toHaveAttribute("data-scale", /.+/);
  const fitted = await scaleOf(page);

  // 小さなボードは全体を表示した時点で拡大の上限なので、縮小してから拡大する
  await page.getByRole("button", { name: "縮小" }).click();
  const reduced = await scaleOf(page);
  expect(reduced).toBeLessThan(fitted);
  await page.getByRole("button", { name: "拡大" }).click();
  expect(await scaleOf(page)).toBeGreaterThan(reduced);
  await page.getByRole("button", { name: "縮小" }).click();
  await page.getByRole("button", { name: "全体を表示" }).click();
  expect(await scaleOf(page)).toBeCloseTo(fitted, 3);
});

test("Z・X・0 のキーで、拡大・縮小・全体を表示ができる", async ({ page }) => {
  await openBoards(page);
  await page.getByRole("link", { name: "公開中A" }).click();
  await expect(scale(page)).toHaveAttribute("data-scale", /.+/);
  const fitted = await scaleOf(page);

  await page.keyboard.press("x");
  await expect.poll(() => scaleOf(page)).toBeLessThan(fitted);
  const reduced = await scaleOf(page);
  await page.keyboard.press("z");
  await expect.poll(() => scaleOf(page)).toBeGreaterThan(reduced);
  await page.keyboard.press("x");
  await page.keyboard.press("0");
  await expect.poll(() => scaleOf(page)).toBeCloseTo(fitted, 3);
});

test("使用不可のボードと、無いボードは、見つからないと表示する", async ({
  page,
}) => {
  await openBoards(page);

  await page.goto("/boards/00000000-0000-4000-8000-0000000000b3");
  await expect(page.getByText("このボードは見つかりません")).toBeVisible();

  await page.goto("/boards/00000000-0000-4000-8000-0000000000ff");
  await expect(page.getByText("このボードは見つかりません")).toBeVisible();

  await page.goto("/boards/not-a-uuid");
  await expect(page.getByText("このボードは見つかりません")).toBeVisible();
});
