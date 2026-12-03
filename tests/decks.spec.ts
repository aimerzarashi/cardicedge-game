import type { Page } from "@playwright/test";
import { login, signUpAndVerify } from "./account";
import { expect, test } from "./fixtures";

// マスタ（local/core-master/master.sql）のスターターデッキ: 火（A 5 枚・B 5 枚）・水（A 2 枚・B 3 枚・C 2 枚・E・F・G 1 枚ずつ）。
// A・B・C はすべてクリーチャー。登録すると両方を受け取る。受け取りもデッキの表示も遅れて届くため、再読み込みして待つ

async function openDecks(
  page: Page,
  request: Parameters<typeof signUpAndVerify>[1],
) {
  const email = `decks-${Date.now()}@example.com`;
  await signUpAndVerify(page, request, email, "player-password");
  await login(page, email, "player-password");
  await expect(page.getByTestId("player-email")).toHaveText(email);
  await expect(async () => {
    await page.reload();
    await expect(page.getByTestId("starter-grant")).toHaveText(
      "スターターを受け取りました",
      { timeout: 1000 },
    );
  }).toPass({ timeout: 30_000 });
  await page.getByRole("link", { name: "デッキ" }).click();
  await expect(page).toHaveURL(/\/decks$/);
  await expect(async () => {
    await page.reload();
    await expect(page.locator("tbody tr")).toHaveCount(2, { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
}

test("一覧に自分のスターターのデッキが、合計の枚数と種類ごとの枚数と一緒に出る", async ({
  page,
  request,
}) => {
  await openDecks(page, request);

  const rows = page.locator("tbody tr");
  await expect(rows.nth(0)).toContainText("火");
  await expect(rows.nth(0)).toContainText("10 枚");
  await expect(rows.nth(0)).toContainText(
    "クリーチャー 10・アイテム 0・スペル 0",
  );
  await expect(rows.nth(1)).toContainText("水");
  await expect(rows.nth(1)).toContainText("10 枚");
  await expect(rows.nth(1)).toContainText(
    "クリーチャー 7・アイテム 0・スペル 3",
  );
});

test("詳細に、カードと枚数が種類 → 名前の順で出る。無い・形の違う ID は「見つからない」になる", async ({
  page,
  request,
}) => {
  await openDecks(page, request);

  await page.getByRole("link", { name: "水" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("水");
  await expect(page.getByText("合計 10 枚")).toBeVisible();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(0)).toHaveText(
    /A\s*クリーチャー\s*10\s*N\s*火\s*10\s*10\s*2/,
  );
  await expect(rows.nth(1)).toHaveText(
    /B\s*クリーチャー\s*20\s*S\s*水\s*20\s*30\s*3/,
  );
  await expect(rows.nth(2)).toHaveText(
    /C\s*クリーチャー\s*30\s*R\s*火水\s*30\s*40\s*アイテム制限 防具・巻物／配置制限 風／侵略できない・移動できない・通行料の倍率 150%・後手\s*2/,
  );
  await expect(rows.nth(3)).toHaveText(
    /E\s*スペル\s*10\s*N\s*—\s*—\s*—\s*カードを 1 枚引く\s*1/,
  );
  await expect(rows.nth(4)).toHaveText(
    /F\s*スペル\s*10\s*N\s*—\s*—\s*—\s*対象のサイコロの目を 6 に固定する（1 ターン）\s*1/,
  );
  await expect(rows.nth(5)).toHaveText(
    /G\s*スペル\s*10\s*N\s*—\s*—\s*—\s*対象のクリーチャーに 20 ダメージ\s*1/,
  );

  for (const id of ["00000000-0000-4000-8000-0000000000ff", "not-a-uuid"]) {
    await page.goto(`/decks/${id}`);
    await expect(page.getByText("このデッキは見つかりません")).toBeVisible();
  }
});
