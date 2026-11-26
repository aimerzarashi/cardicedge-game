import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { login, signUpAndVerify } from "./account";
import { expect } from "./fixtures";

// 新しくサインアップしたプレイヤー（アバターを 1 体作る）で部屋を作り、詳細を開く。
// 部屋は作った人にしか見えないが、数が絡む一覧の確認のため、テストごとに新しいプレイヤーを使う
export async function openNewRoom(
  page: Page,
  request: APIRequestContext,
  prefix: string,
) {
  const email = `${prefix}-${Date.now()}@example.com`;
  await signUpAndVerify(page, request, email, "player-password");
  await login(page, email, "player-password");
  await expect(page.getByTestId("player-email")).toHaveText(email);
  await page.getByRole("link", { name: "アバター" }).click();
  await page.getByLabel("名前").fill("部屋用");
  await page.getByRole("button", { name: "アバターを作る" }).click();
  await expect(page.getByTestId("avatars").getByRole("listitem")).toHaveText([
    "部屋用",
  ]);
  await page.goto("/rooms");
  // 部屋を作れるのはデッキを持ってから。デッキはスターターの配布で届くので、作るフォームが出るまで読み直して待つ
  await reloadUntilVisible(page, page.getByLabel("部屋の名前"));
  await page.getByLabel("部屋の名前").fill("確認用の部屋");
  await page.getByRole("button", { name: "部屋を作る" }).click();
  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("room-name")).toHaveText("確認用の部屋");
  await expect(page.getByTestId("room-status")).toHaveText("公開前");
}

// 解放したボード・配られたデッキは、core の投影が追いつくまで選べない。選べるまで再読み込みして待つ
export async function reloadUntilVisible(page: Page, target: Locator) {
  await expect(async () => {
    await page.reload();
    await expect(target).toBeVisible({ timeout: 1000 });
  }).toPass();
}

// 準備完了で対戦が始まると、対戦の画面（/matches/[id]）に移る。操作と結果の確かめは、参加者の詳しい欄とイベントの欄がある
// デバッグの画面（/matches/[id]/debug）で行う（対戦の画面は記録を出さない。game#117）
export async function openDebugScreen(page: Page) {
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("match-screen")).toBeVisible();
  await page.goto(`${new URL(page.url()).pathname}/debug`);
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}\/debug$/);
}

// 新しいプレイヤーの部屋で、席・対戦ルール・席の選択を決めて公開し、準備完了で対戦を始めて、対戦の画面の URL を返す
// （部屋の操作そのものは tests/rooms.spec.ts の主な流れで確かめる。ここは始まった対戦を確かめるテストの下準備）
export async function startMatch(
  page: Page,
  request: APIRequestContext,
  prefix: string,
): Promise<string> {
  await openNewRoom(page, request, prefix);
  await decideSeats(page);
  await decideRules(page);
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("match-screen")).toBeVisible();
  return page.url();
}

export function seatItem(page: Page, index: number) {
  return page.getByTestId("seats").getByRole("listitem").nth(index);
}

export async function decideSeats(page: Page) {
  await page.getByLabel("席の数").selectOption("2");
  await page.getByRole("button", { name: "席を決める" }).click();
  await expect(page.getByTestId("seats").getByRole("listitem")).toHaveCount(2);
  await expect(seatItem(page, 0)).toContainText("プレイヤー");
  await expect(seatItem(page, 1)).toContainText("NPC");
}

export async function decideRules(
  page: Page,
  roundLimit?: number,
  board = "公開中A",
) {
  await reloadUntilVisible(page, page.getByLabel("ボード"));
  await page.getByLabel("ボード").selectOption({ label: board });
  // 8 つの値は、選んだボードの既定のルールから始まる
  await expect(page.getByLabel("目標の魔力")).toHaveValue("8000");
  await page.getByLabel("目標の魔力").fill("9000");
  if (roundLimit !== undefined) {
    await page.getByLabel("ラウンドの上限").fill(String(roundLimit));
  }
  await page.getByRole("button", { name: "対戦ルールを決める" }).click();
  await expect(page.getByTestId("match-rules")).toContainText(board);
  await expect(page.getByTestId("match-rules")).toContainText(
    "目標の魔力 9000",
  );
}

export async function decidePlayerSeat(page: Page) {
  await reloadUntilVisible(page, seatItem(page, 0).getByLabel("デッキ"));
  await seatItem(page, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("アバター: 部屋用");
  await expect(seatItem(page, 0)).toContainText("デッキ: 火");
}

export async function decideNpcSeat(page: Page, index = 1) {
  await reloadUntilVisible(page, seatItem(page, index).getByLabel("アバター"));
  await seatItem(page, index)
    .getByLabel("アバター")
    .selectOption({ label: "炎の剣士" });
  await seatItem(page, index)
    .getByLabel("デッキ")
    .selectOption({ label: "火の NPC デッキ" });
  await seatItem(page, index)
    .getByLabel("思考パターン")
    .selectOption({ label: "侵略型" });
  await seatItem(page, index)
    .getByRole("button", { name: `席 ${index + 1} を決める` })
    .click();
  await expect(seatItem(page, index)).toContainText("アバター: 炎の剣士");
  await expect(seatItem(page, index)).toContainText("デッキ: 火の NPC デッキ");
  await expect(seatItem(page, index)).toContainText("思考パターン: 侵略型");
}

export function matchOperations(page: Page) {
  const draw = page.getByRole("button", { name: "カードを引く" });
  const discard = page.getByRole("button", { name: /を捨てる$/ });
  const roll = page.getByRole("button", { name: "サイコロを振る" });
  const choose = page.getByRole("button", { name: /へ進む$/ });
  const end = page.getByRole("button", { name: "ターンを終える" });
  const payToll = page.getByRole("button", { name: "通行料を払う" });
  const attack = page.getByRole("button", {
    name: "アイテムを出さずに攻める",
  });
  const defend = page.getByRole("button", {
    name: "アイテムを出さずに戦闘に進む",
  });
  return draw
    .or(discard)
    .or(roll)
    .or(choose)
    .or(end)
    .or(payToll)
    .or(attack)
    .or(defend);
}

// 対戦の画面で、結果が出るまで自分の番の操作を押し続ける（順番は core が決める。NPC の番は core のポリシーが進める）
export async function playMatchToEnd(page: Page) {
  const outcome = page.getByTestId("match-outcome");
  const operations = matchOperations(page);
  // 上限 1 ラウンドなので数回で終わる
  for (let step = 0; step < 30; step++) {
    // 描画は 1 イベントずつ間を置くため、NPC の番が長いと既定の 5 秒では足りない
    await expect(operations.or(outcome).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await outcome.isVisible()) {
      return;
    }
    const revision = await page
      .getByTestId("match-frame")
      .getAttribute("data-revision");
    await operations.first().click();
    // 押したあとは再生で revision が進む。進む前に次を押すと、古い revision で送ってしまう
    await expect(page.getByTestId("match-frame")).not.toHaveAttribute(
      "data-revision",
      revision ?? "",
    );
  }
}
