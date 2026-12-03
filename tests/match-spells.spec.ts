import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  advanceMatchUntil,
  closeDebugDialog,
  closeEditor,
  decideNpcSeat,
  decideRules,
  decideSeats,
  matchControls,
  openDebugDialog,
  openEditor,
  openNewRoom,
  seatEditor,
  seatItem,
  sendAndWait,
  skipMotion,
  stepMatch,
} from "./room-flow";

// 振る前にスペルを使い、対戦の画面で効き方を確かめる（game#153。旧デバッグの画面の文字のボタンから、対戦の画面の手札と中央の確認に
// 移した）。テスト用のマスタの水のデッキに、スペル E（1 枚引く）・F（目を 6 に固定・1 ターン）・G（クリーチャーに 20 ダメージ）が
// 1 枚ずつ入っている（どれもコスト 10。local/core-master/master.sql）
async function startWaterMatch(page: Page, board?: string) {
  await decideSeats(page);
  await decideRules(page, undefined, board);
  const seats = await openEditor(page, "席を編集する", (d) =>
    seatEditor(d, 0).getByLabel("デッキ"),
  );
  await seatEditor(seats, 0).getByLabel("デッキ").selectOption({ label: "水" });
  await seatEditor(seats, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("デッキ: 水");
  await closeEditor(seats);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await skipMotion(page);
}

test("振る前に手札のスペルを使うと、コストを払ってカードを引き、そのターンはもう使えない", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await openNewRoom(page, request, "match-spell");
  await startWaterMatch(page);
  const c = matchControls(page);
  // 振る前は、使えるスペルの手札が光る。E が手札に来るまで進める（水のデッキは 10 枚）
  const spell = c.selectableHand("E");
  await advanceMatchUntil(page, spell, 40);
  await expect(c.action("サイコロを振る")).toBeVisible();

  await spell.click();
  const confirm = page.getByRole("dialog", { name: "Eを使う" });
  await sendAndWait(page, confirm.getByRole("button", { name: "使う" }));
  // 続けて 1 枚引き、振る段階のまま。スペルは 1 ターンに 1 枚までなので、もう光らない
  await expect(c.action("サイコロを振る")).toBeVisible({ timeout: 20_000 });
  await expect(c.selectableHand()).toHaveCount(0);

  const { events } = await openDebugDialog(page);
  await expect(
    events.filter({ hasText: "スペル「E」を使った（魔力 -10）" }),
  ).toHaveCount(1);
  await expect(events.first()).toContainText("を引いた");
  await closeDebugDialog(page);
});

test("サイコロの目を固定するスペルを相手に使うと、相手の名札に続いている効果が出て、相手の次の目が決まる", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  await openNewRoom(page, request, "match-fixed-dice");
  await startWaterMatch(page);
  const c = matchControls(page);
  const spell = c.selectableHand("F");
  await advanceMatchUntil(page, spell, 40);

  // スペルを押すと、誰に使うかを中央の確認で選ぶ。やめると、スペルを選ぶところに戻る
  await spell.click();
  const confirm = page.getByRole("dialog", { name: "Fを誰に使いますか" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "やめる" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(spell).toBeVisible();
  await spell.click();
  await sendAndWait(
    page,
    confirm.getByRole("button", { name: /^炎の剣士（駒 \d）に使う$/ }),
  );

  const npc = page
    .getByTestId("match-name-tag")
    .filter({ hasText: "炎の剣士" });
  const mark = npc.getByTestId("name-tag-spell");
  await expect(mark).toHaveText("目 6 に固定・残り 1", { timeout: 20_000 });
  // 自分の番を終えると NPC の番になり、NPC の目は 6 に固定され、NPC のターンの終わりに効果が終わる
  for (let step = 0; step < 20 && (await mark.count()) > 0; step++) {
    await stepMatch(page).catch(async (error) => {
      if ((await mark.count()) === 0) return;
      throw error;
    });
  }
  await expect(mark).toHaveCount(0);

  const { events } = await openDebugDialog(page);
  await expect(
    events.filter({
      hasText:
        "炎の剣士にスペル「サイコロの目を固定する」が発動（目 6・1 ターン）",
    }),
  ).toHaveCount(1);
  await expect(
    events.filter({
      hasText: "炎の剣士: サイコロ 6（スペル「サイコロの目を固定する」の効果）",
    }),
  ).toHaveCount(1);
  await expect(
    events.filter({ hasText: "炎の剣士: 続いていたスペルの効果が終わった" }),
  ).toHaveCount(1);
  await closeDebugDialog(page);
});

test("ダメージのスペルを相手のクリーチャーに使うと、HP が減るか破壊される", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await openNewRoom(page, request, "match-damage");
  // 土地が 6 つ続く 1 本道なので、NPC がクリーチャーを配置しやすい
  await startWaterMatch(page, "公開中D");
  const c = matchControls(page);
  // 領地があるときだけ使える（自分のクリーチャーにも使える）。自分は配置しないので、領地は NPC のものだけ
  const spell = c.selectableHand("G");
  await advanceMatchUntil(page, spell, 150);
  await spell.click();
  // 対象は盤面の光っている領地を押して選ぶ（対象が 1 つなら選ばずに確認から始まる）
  const confirm = page.getByRole("dialog", { name: /にGを使う$/ });
  await expect(confirm.or(c.selectableTile).first()).toBeVisible();
  if (!(await confirm.isVisible())) {
    await c.selectableTile.first().click();
  }
  await sendAndWait(page, confirm.getByRole("button", { name: "使う" }));
  // ダメージの出来事まで当たると、振る段階に戻る
  await expect(c.action("サイコロを振る")).toBeVisible({ timeout: 20_000 });

  // テスト用のマスタのクリーチャーは HP 10〜40 なので、20 で減るか破壊される
  const { events } = await openDebugDialog(page);
  await expect(
    events.filter({ hasText: "のクリーチャーに 20 ダメージ（残りの HP" }),
  ).toHaveCount(1);
  await closeDebugDialog(page);
});
