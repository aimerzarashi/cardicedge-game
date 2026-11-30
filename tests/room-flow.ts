import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { login, signUpAndVerify } from "./account";
import { expect, test } from "./fixtures";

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

// 詳細の席の表示（今の設定）の 1 行
export function seatItem(page: Page, index: number) {
  return page.getByTestId("seats").getByRole("listitem").nth(index);
}

// 編集のダイアログの中の、席ごとの選びの 1 行
export function seatEditor(dialog: Locator, index: number) {
  return dialog.getByTestId("seat-editors").getByRole("listitem").nth(index);
}

// 部屋の詳細の「〜を編集する」でダイアログを開き、中の target が出るまで読み直して開き直す（game#130）。ボタンはハイドレーションの
// 前に押すと開かず、選べるもの（ボード・デッキ）は core の投影が追いつくまで出ないので、両方を同じ形で待つ
export async function openEditor(
  page: Page,
  button: string,
  target: (dialog: Locator) => Locator,
): Promise<Locator> {
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.reload();
    await page.getByRole("button", { name: button }).click();
    await expect(target(dialog)).toBeVisible({ timeout: 1000 });
  }).toPass();
  return dialog;
}

// 席のダイアログを閉じる（席のダイアログは、続けて決められるよう保存しても閉じない）
export async function closeEditor(dialog: Locator) {
  // 右上の × は「ダイアログを閉じる」なので、下のボタンだけを名前の全体で選ぶ
  await dialog.getByRole("button", { name: "閉じる", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export async function decideSeats(page: Page) {
  const dialog = await openEditor(page, "席を編集する", (d) =>
    d.getByLabel("席の数"),
  );
  await dialog.getByLabel("席の数").selectOption("2");
  await dialog.getByRole("button", { name: "席を決める" }).click();
  await expect(page.getByTestId("seats").getByRole("listitem")).toHaveCount(2);
  await expect(seatItem(page, 0)).toContainText("プレイヤー");
  await expect(seatItem(page, 1)).toContainText("NPC");
  await closeEditor(dialog);
}

export async function decideRules(
  page: Page,
  roundLimit?: number,
  board = "公開中A",
) {
  const dialog = await openEditor(page, "対戦ルールを編集する", (d) =>
    d.getByLabel("ボード"),
  );
  await dialog.getByLabel("ボード").selectOption({ label: board });
  // 8 つの値は、選んだボードの既定のルールから始まる
  await expect(dialog.getByLabel("目標の魔力")).toHaveValue("8000");
  await dialog.getByLabel("目標の魔力").fill("9000");
  if (roundLimit !== undefined) {
    await dialog.getByLabel("ラウンドの上限").fill(String(roundLimit));
  }
  await dialog.getByRole("button", { name: "対戦ルールを決める" }).click();
  // 保存して詳細に反映したら閉じる
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("match-rules")).toContainText(board);
  await expect(page.getByTestId("match-rules")).toContainText(
    "目標の魔力 9000",
  );
}

export async function decidePlayerSeat(page: Page) {
  const dialog = await openEditor(page, "席を編集する", (d) =>
    seatEditor(d, 0).getByLabel("デッキ"),
  );
  await seatEditor(dialog, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("アバター: 部屋用");
  await expect(seatItem(page, 0)).toContainText("デッキ: 火");
  await closeEditor(dialog);
}

// deck は NPC のデッキ（配置の場面を作るテストは、配置も侵略もできない「アイテムの NPC デッキ」を選ぶ。game#152）
export async function decideNpcSeat(
  page: Page,
  index = 1,
  deck = "火の NPC デッキ",
) {
  const dialog = await openEditor(page, "席を編集する", (d) =>
    seatEditor(d, index).getByLabel("アバター"),
  );
  const editor = seatEditor(dialog, index);
  await editor.getByLabel("アバター").selectOption({ label: "炎の剣士" });
  await editor.getByLabel("デッキ").selectOption({ label: deck });
  await editor.getByLabel("思考パターン").selectOption({ label: "侵略型" });
  await editor
    .getByRole("button", { name: `席 ${index + 1} を決める` })
    .click();
  await expect(seatItem(page, index)).toContainText("アバター: 炎の剣士");
  await expect(seatItem(page, index)).toContainText(`デッキ: ${deck}`);
  await expect(seatItem(page, index)).toContainText("思考パターン: 侵略型");
  await closeEditor(dialog);
}

// 対戦の画面の、自分の番の操作の部品（game#153。旧デバッグの画面の文字のボタンで進めていたのを、対戦の画面の操作に移した）
export function matchControls(page: Page) {
  return {
    screen: page.getByTestId("match-screen"),
    // ターンの最初に引く（中央に出す）
    draw: page
      .getByTestId("draw-call")
      .getByRole("button", { name: "カードを引く" }),
    // 振る・止まった後のメニューカード
    action: (name: string) =>
      page
        .getByRole("list", { name: "行動" })
        .getByRole("button", { name, exact: true }),
    // 戦闘のアイテム選び（番号で選ぶ）
    picker: page.getByRole("region", { name: "アイテムを選ぶ" }),
    // 中央の確認（何をするか・決める・やめる）
    confirm: page.getByTestId("target-confirm"),
    // 盤面で光っているマス（行き先・対象）
    selectableTile: page.locator("[data-selectable='true']"),
    // 光っている手札（捨てる・配置・侵略・スペル）
    selectableHand: (name?: string) =>
      page
        .getByRole("list", { name: "手札" })
        .locator("li[data-state='selectable']")
        .getByRole(
          "button",
          name ? { name: new RegExp(`^${name} コスト`) } : {},
        ),
    bubble: page.getByTestId("match-bubble"),
    outcome: page.getByTestId("match-outcome"),
  };
}

// 自分の番もほかの人の番も演出を省く（動かさずに終わりの形へすぐ移す。見ている人のブラウザに残る）。演出は E2E で確かめないので、
// 長く遊ぶテストの時間と負荷を減らす。演出の速さのまま再生を確かめるテストでは使わない
export async function skipMotion(page: Page) {
  for (const label of ["自分の番", "ほかの人の番"]) {
    await page
      .getByRole("combobox", { name: label, exact: true })
      .selectOption({ label: "演出を省く" });
  }
}

// 自分の番の操作を待ちきれなかったときに、開いている対戦（URL）と再生の進み（画面の枠の data-*。当てた版・次に当てる版・
// 受け取った一番新しい版・通った操作で送った版・追いついたか）を結果に添付する（再生が進まなかったのか、core が進めなかったのかを、
// 落ちたときの記録と DB の写しで突き合わせるため。2026-11-28 に、受け取った出来事を当てる途中で進まなくなったことがある。game#153）
async function attachPlayback(page: Page) {
  const body = JSON.stringify({
    url: page.url(),
    playback: await matchControls(page)
      .screen.evaluate((element) => ({ ...element.dataset }))
      .catch(() => null),
  });
  console.log(`match playback: ${body}`);
  await test.info().attach("match-playback", {
    body,
    contentType: "application/json",
  });
}

// 押したら core に送る操作の後は、再生でその版が当たるまで待つ（当たる前に次を押すと、古い版で送ってしまう）
export async function sendAndWait(page: Page, button: Locator) {
  const { screen } = matchControls(page);
  const before = await screen.getAttribute("data-played-revision");
  await button.click();
  await expect(screen).not.toHaveAttribute(
    "data-played-revision",
    before ?? "",
    { timeout: 20_000 },
  );
}

// 対戦を先へ進める、いちばん小さい自分の番の操作を 1 つ行う（引く・振る・行き先・何もしない・通行料を払う・手札を捨てる・
// アイテムを使わない）。配置・侵略・スペル・領地コマンドはしない（NPC の領地にだけ止まるようにし、テストの場面を作るため）
export async function stepMatch(page: Page, until?: Locator) {
  const c = matchControls(page);
  const roll = c.action("サイコロを振る");
  const pass = c.action("何もしない");
  const payToll = c.action("通行料を払う");
  const discarding = c.bubble.filter({
    hasText: "手札が上限を超えたので、上限まで捨てる",
  });
  const choosingTile = c.bubble.filter({ hasText: /マスを選ぶ/ });
  // 描画は 1 イベントずつ間を置くため、NPC の番が長いと既定の 5 秒では足りない
  const controls = c.confirm
    .or(c.draw)
    .or(c.picker)
    .or(roll)
    .or(pass)
    .or(payToll)
    .or(choosingTile)
    .or(discarding);
  await expect((until ? controls.or(until) : controls).first())
    .toBeVisible({ timeout: 20_000 })
    .catch(async (error) => {
      await attachPlayback(page);
      throw error;
    });
  // 待っている間に探しているもの（侵略する・配置等のメニュー）が出たら、ほかの操作を押さずに返す（同じ場面に「通行料を払う」等も
  // 並ぶため、先に押すと場面を逃す）
  if (until && (await until.first().isVisible())) return;
  if (await c.confirm.isVisible()) {
    // 出ている確認は、前の段で選んだもの（何もしない・通行料・行き先・捨てる）を決めるだけ
    await sendAndWait(page, c.confirm.getByRole("button").first());
  } else if (await c.draw.isVisible()) {
    await sendAndWait(page, c.draw);
  } else if (await c.picker.isVisible()) {
    await sendAndWait(
      page,
      c.picker.getByRole("button", { name: /使わない$/ }),
    );
  } else if (await roll.isVisible()) {
    await sendAndWait(page, roll);
  } else if (await pass.isVisible()) {
    await pass.click();
    await expect(c.confirm).toBeVisible();
  } else if (await payToll.isVisible()) {
    await payToll.click();
    await expect(c.confirm).toBeVisible();
  } else if (await choosingTile.isVisible()) {
    // 止まるマス → 通るマスの順に、光っているマスを押して狭めると、1 コースになったところで確認が出る
    await c.selectableTile.first().click();
    await expect(c.confirm.or(c.selectableTile.first()).first()).toBeVisible();
  } else {
    await c.selectableHand().first().click();
    await expect(c.confirm).toBeVisible();
  }
}

// target が出るまで、自分の番を進める（NPC の番は core のポリシーが進め、Subscription で描画される）
export async function advanceMatchUntil(
  page: Page,
  target: Locator,
  maxSteps = 60,
) {
  for (let step = 0; step < maxSteps; step++) {
    if (await target.first().isVisible()) return;
    await stepMatch(page, target).catch(async (error) => {
      // 次の操作を待つ間に target が出たら、それで終わる
      if (await target.first().isVisible()) return;
      throw error;
    });
  }
  await expect(target.first()).toBeVisible();
}

// 対戦の画面で、勝ち負けの発表が出るまで自分の番を進める（順番は core が決める。NPC の番は core のポリシーが進める）
export async function playMatchToEnd(page: Page) {
  // 上限 1 ラウンドなので数回で終わる
  await advanceMatchUntil(page, matchControls(page).outcome, 30);
}

// 対戦の画面のデバッグのダイアログを開く（再生が止まる。ログは新しい順に 50 件ずつ読み込む。game#135）
export async function openDebugDialog(page: Page) {
  await page.getByRole("button", { name: "デバッグ", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "デバッグ" });
  await expect(dialog).toBeVisible();
  return {
    dialog,
    events: dialog.getByTestId("match-debug-events").getByRole("button"),
  };
}

// デバッグのダイアログを閉じて、普段の再生に戻る
export async function closeDebugDialog(page: Page) {
  const dialog = page.getByRole("dialog", { name: "デバッグ" });
  await dialog.getByRole("button", { name: "最新に戻る" }).click();
  await expect(page.getByTestId("match-debug-bar")).toHaveCount(0);
}
