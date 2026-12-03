import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  advanceMatchUntil,
  closeDebugDialog,
  closeEditor,
  decideNpcSeat,
  decidePlayerSeat,
  decideRules,
  decideSeats,
  matchControls,
  openDebugDialog,
  openEditor,
  openNewRoom,
  playMatchToEnd,
  seatItem,
  sendAndWait,
  skipMotion,
} from "./room-flow";

// 新しいプレイヤーの部屋で、席・対戦ルール・席の選択を決めて公開し、準備完了で対戦の画面に移る
async function startOwnMatch(
  page: Page,
  roundLimit?: number,
  board?: string,
  motion = false,
  npcDeck?: string,
) {
  await decideSeats(page);
  await decideRules(page, roundLimit, board);
  await decidePlayerSeat(page);
  await decideNpcSeat(page, 1, npcDeck);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("match-screen")).toBeVisible();
  if (!motion) await skipMotion(page);
}

// 部屋に戻ると、全員が戦利品を受け取ったので次を決める状態になる（投影の遅れの間は出し直して待つ）
async function backToDecidingRoom(page: Page) {
  const backToRoom = page.getByRole("link", { name: "部屋に戻る" });
  await expect(backToRoom).toHaveAttribute("href", /\/rooms\/[0-9a-f-]{36}$/);
  await backToRoom.click();
  // 移る前に読み直すと、移動が取り消されて対戦の画面を読み直し続けるため、部屋の画面に移るのを待つ
  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  const status = page.getByTestId("room-status");
  await expect(async () => {
    await page.reload();
    await expect(status).toHaveText("次を決める", { timeout: 1000 });
  }).toPass();
}

// 勝ち負けの発表で、自分の行のパックを選ぶ
async function chooseRewardPack(page: Page) {
  const outcome = matchControls(page).outcome;
  const packButton = outcome.getByRole("button", { name: /を選ぶ$/ });
  await packButton.click();
  await expect(packButton).toHaveCount(0);
  return outcome.getByTestId("match-outcome-row").filter({ hasText: "部屋用" });
}

test("ラウンドの上限 1 の対戦を対戦の画面の操作だけで終わりまで進めると、勝ち負けの発表に勝った人・理由・順位が出て、パックを選ぶと引いたカードが出て、デバッグのログに NPC の進みと戦利品が出て、部屋は次を決める状態になる", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-end");
  await startOwnMatch(page, 1);

  // 順番は core が決める。NPC が先なら NPC の番は済んでいるので、自分の番の操作が出る
  const c = matchControls(page);
  await playMatchToEnd(page);
  await expect(c.outcome).toBeVisible();
  await expect(page.getByTestId("match-winners")).toHaveText(/部屋用|炎の剣士/);
  await expect(c.outcome).toContainText("ラウンドの上限に達した");
  await expect(page.getByTestId("match-round")).toHaveText(
    /ラウンド\s*1\s*\/\s*1/,
  );
  // 終わった後は、自分の番の操作を出さない
  await expect(c.draw.or(c.action("サイコロを振る"))).toHaveCount(0);

  // 順位は core が決めたものをそのまま出す。受け取る前は自分の行でパックを選べ、選ぶと引いたカード（テスト用のマスタの公開中のカード）が出る
  const rows = c.outcome.getByTestId("match-outcome-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("1 位");
  const mine = await chooseRewardPack(page);
  await expect(mine).toContainText(
    /戦利品: (A|B|C|D|E|F|G)(、(A|B|C|D|E|F|G))*/,
  );

  // デバッグのログに、NPC（炎の剣士）の進みと戦利品が、版の番号・誰が・何をしたかで出る（新しい順）
  const { events } = await openDebugDialog(page);
  await expect(events.filter({ hasText: /戦利品を引いた（/ })).toHaveCount(1);
  await expect(
    events.filter({ hasText: /^版 \d+ 炎の剣士: サイコロ \d/ }).first(),
  ).toBeVisible();
  await expect(
    events
      .filter({ hasText: /^版 \d+ 炎の剣士: \(\d+, \d+\) へ進んだ/ })
      .first(),
  ).toBeVisible();
  await expect(events.filter({ hasText: /対戦が終わった/ })).toHaveCount(1);
  await closeDebugDialog(page);

  await backToDecidingRoom(page);
  await expect(page.getByTestId("participant-continues")).toHaveText(["まだ"]);
  await expect(
    page.getByTestId("room-matches").getByRole("listitem"),
  ).toHaveText(["1 戦目"]);
});

// 1 戦目の終わりまでは上の主な流れで確かめ、ここは部屋で次の対戦に進む流れを確かめる（1 本では 2 戦を通して長く、負荷が高いと
// 時間切れになったので分けた。game#146・game#153）
test("対戦を終えた部屋で続けると準備中に戻り、条件を変え直して 2 戦目を遊べ、終えると休止中で一覧に残り、開いて再開すると準備中に戻る", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-next");
  await startOwnMatch(page, 1);
  await playMatchToEnd(page);
  await chooseRewardPack(page);
  await backToDecidingRoom(page);

  // 続けると準備中に戻り、条件を変え直して準備完了にすると 2 戦目が始まる
  const status = page.getByTestId("room-status");
  await page.getByRole("button", { name: "続ける" }).click();
  await expect(status).toHaveText("準備中");
  await expect(page.getByRole("button", { name: "続ける" })).toHaveCount(0);
  const rules = await openEditor(page, "対戦ルールを編集する", (d) =>
    d.getByLabel("目標の魔力"),
  );
  await rules.getByLabel("目標の魔力").fill("9500");
  await rules.getByRole("button", { name: "対戦ルールを決める" }).click();
  await expect(page.getByTestId("match-rules")).toContainText(
    "目標の魔力 9500",
  );
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await playMatchToEnd(page);
  await chooseRewardPack(page);

  // 2 戦目のあとに終えると、部屋は閉じずに休止中になる。この部屋の対戦には 2 戦が始めた順に並ぶ
  await backToDecidingRoom(page);
  await expect(
    page.getByTestId("room-matches").getByRole("listitem"),
  ).toHaveText(["1 戦目", "2 戦目"]);
  await page.getByRole("button", { name: "終える" }).click();
  await expect(status).toHaveText("休止中");
  await expect(page.getByRole("button", { name: "続ける" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "部屋を閉じる" }),
  ).toBeVisible();

  // 休止中の部屋は一覧に残り、開いて再開すると準備中に戻る
  const roomUrl = page.url();
  await page.goto("/rooms");
  const listed = page.getByRole("link", { name: "確認用の部屋" });
  await expect(listed).toHaveAttribute("href", new URL(roomUrl).pathname);
  await listed.click();
  await expect(status).toHaveText("休止中");
  await page.getByRole("button", { name: "再開する" }).click();
  await expect(status).toHaveText("準備中");
  await expect(page.getByRole("button", { name: "再開する" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "準備完了にする" }),
  ).toBeVisible();
});

test("空いている土地に止まると、手札に合わせるとカードの裏が出て、光っている手札を押して中央の確認からクリーチャーを配置でき、その領地に合わせるとカードの裏が出て、出来事を 1 つずつ当て、開き直すと同じ状態になる", async ({
  page,
  request,
}) => {
  // 演出をふだんの速さのまま再生するので、ほかの対戦のテストより長くかかる
  test.setTimeout(120_000);
  await openNewRoom(page, request, "match-place");
  // 公開中D は拠点の先に土地が 6 つ続く 1 本道で、サイコロの目は 1〜2。NPC はアイテムだけのデッキにして、空き地を埋めないようにする
  // （NPC が先に土地を取ると、プレイヤーが空き地に止まれずに詰まった。土地を 3 つから 6 つに増やしても起きた。game#152）。
  // 演出はふだんの速さのまま再生する（再生が止まらずに 1 つずつ当てることを、ふだんの待ちで確かめる）
  await startOwnMatch(
    page,
    undefined,
    "公開中D",
    true,
    "アイテムの NPC デッキ",
  );
  const c = matchControls(page);
  // 当てるたびに、版と時刻を記録する（出来事を飛ばさずに 1 つずつ当てることを確かめる。game#152 で版 12 を描かずに 11 → 13 と
  // 進んだことがあった。どの出来事で盤面がどう変わるかは単体テスト（match-frame.test.ts）で確かめる。盤面の領地の印の数は、
  // 侵略の演出で攻めた立ち絵も横に立つので、配置の目安にならない）
  await c.screen.evaluate((screen) => {
    const recorded = [
      {
        revision: Number(screen.dataset.playedRevision),
        at: Math.round(performance.now()),
      },
    ];
    Object.assign(window, { recordedFrames: recorded });
    new MutationObserver(() => {
      recorded.push({
        revision: Number(screen.dataset.playedRevision),
        at: Math.round(performance.now()),
      });
    }).observe(screen, {
      attributes: true,
      attributeFilter: ["data-played-revision"],
    });
  });

  const place = c.action("クリーチャー配置");
  // 再生が止まったときに調べられるよう、当てた版と時刻を残す（2026-11-28 に、版 7 を当てた後に 20 秒以上進まなかったことがある）
  try {
    await advanceMatchUntil(page, place, 40);
  } catch (error) {
    await test.info().attach("recorded-frames", {
      body: await page.evaluate(() =>
        JSON.stringify(
          (window as unknown as { recordedFrames: unknown }).recordedFrames,
        ),
      ),
      contentType: "application/json",
    });
    throw error;
  }

  // 手札にカーソルを合わせると右の欄にカードの裏が出て、外すと消える（game#129）。配置を選ぶ間は自分の手札が広がっているので、
  // ここで確かめる（配置の後は NPC の番になり、NPC に侵略されてアイテム選びで手札が広がる等、手札の出方が NPC の動きしだいで
  // 変わるため。game#139）
  const inspected = page.getByTestId("inspected-card");
  await page
    .getByRole("list", { name: "手札" })
    .getByRole("button")
    .first()
    .hover();
  await expect(inspected).toContainText("手札1 枚目");
  await page.getByTestId("match-round").hover();
  await expect(inspected).toHaveCount(0);

  // 配置のメニューカードを選び（game#145）、光った手札を押し、中央の確認で決める（game#127）
  await place.click();
  await c.selectableHand().first().click();
  const confirm = page.getByRole("dialog", { name: /を配置する$/ });
  await expect(confirm).toBeVisible();
  // 自分の領地の位置は、止まったマス（自分の駒 1 がいるマス）の名前から読む（名前と通行料で盤面のマスを選ぶと、NPC が同じクリーチャーを
  // 置いていたときに NPC の領地を選んでいた。game#139）
  const stoppedName =
    (await page
      .getByRole("button", { name: /^\(\d+, \d+\) のマス .*駒 1/ })
      .getAttribute("aria-label")) ?? "";
  const [, x, y] = stoppedName.match(/^\((\d+), (\d+)\)/) ?? [];
  expect(x).toBeDefined();
  await sendAndWait(page, confirm.getByRole("button", { name: "配置する" }));
  await expect(confirm).toHaveCount(0);

  // 領地にフォーカスを当てると右の欄にクリーチャーのカードの裏が出て、外すと消える（game#129）。領地はフォーカスで確かめる（盤面は
  // カメラで動くので、カーソルを当てる位置が定まらない）。持ち主の言葉は決め打ちしない（NPC の番になっているので、すぐに奪われる
  // ことがある）
  const territory = page.getByRole("button", {
    name: new RegExp(`^\\(${x}, ${y}\\) のマス`),
  });
  await expect(territory.getByTestId("territory")).toHaveCount(1);
  await territory.focus();
  await expect(inspected).toContainText("領地のクリーチャー");
  await expect(inspected).toContainText(
    /の領地・レベル \d+・HP \d+ \/ \d+・通行料 \d+/,
  );
  await territory.blur();
  await expect(inspected).toHaveCount(0);

  // 次の自分の番まで進める（NPC の番を再生し終えて自分の操作を待つので、ここからは対戦が進まない）
  await advanceMatchUntil(page, c.draw, 20);

  // 出来事を飛ばさずに 1 つずつ当てた
  const frames = await page.evaluate(
    () =>
      (window as unknown as { recordedFrames: { revision: number }[] })
        .recordedFrames,
  );
  expect(frames.length).toBeGreaterThan(1);
  for (let i = 1; i < frames.length; i++) {
    expect(frames[i].revision).toBe(frames[i - 1].revision + 1);
  }

  // 開き直すと、イベントを当てた最後の状態と同じ（名札の値と盤面の領地）
  const tags = page.getByTestId("match-name-tag");
  const snapshot = async () => ({
    tags: await tags.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label")),
    ),
    territories: await page.getByTestId("territory").count(),
  });
  await expect(c.draw).toBeVisible();
  const replayed = await snapshot();
  await page.reload();
  await expect(c.draw).toBeVisible({ timeout: 20_000 });
  expect(await snapshot()).toEqual(replayed);
});

test("自分が参加しない全員 NPC の部屋では、NPC どうしの対戦を最後まで見られ、操作は出ず、部屋は次を決める状態になる", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-watch");
  const seats = await openEditor(page, "席を編集する", (d) =>
    d.getByLabel(/席の数/),
  );
  await seats.getByLabel(/自分も参加する/).uncheck();
  await seats.getByLabel(/席の数/).selectOption("2");
  await seats.getByRole("button", { name: "席を決める" }).click();
  await expect(seatItem(page, 0)).toContainText("NPC");
  await expect(seatItem(page, 1)).toContainText("NPC");
  await closeEditor(seats);
  await decideRules(page, 1);
  await decideNpcSeat(page, 0);
  await decideNpcSeat(page, 1);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  await skipMotion(page);

  // NPC の番はポリシーが進め、待つ人がいないので最後まで再生される。描画は 1 イベントずつ間を置くため長く待つ
  const c = matchControls(page);
  await expect(c.outcome).toBeVisible({ timeout: 60_000 });
  await expect(c.outcome).toContainText("ラウンドの上限に達した");
  // 参加していないので、パックを選ぶボタンも自分の番の操作も出ない
  await expect(c.outcome.getByRole("button", { name: /を選ぶ$/ })).toHaveCount(
    0,
  );
  await expect(c.draw.or(c.action("サイコロを振る"))).toHaveCount(0);
  await page.getByRole("link", { name: "部屋に戻る" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("次を決める");
});

test("他人の領地に止まると通行料か侵略かを選べ、侵略すると戦闘の結果まで描かれる", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await openNewRoom(page, request, "match-invade");
  // 土地が 6 つ続く 1 本道なので、NPC の領地に止まれる
  await startOwnMatch(page, undefined, "公開中D");
  const c = matchControls(page);
  // 自分は配置しない（stepMatch は何もしないを選ぶ）ので、NPC に侵略されず、止まるのは NPC の領地だけになる
  const invade = c.action("侵略する");
  await advanceMatchUntil(page, invade, 150);
  await expect(c.action("通行料を払う")).toBeVisible();

  // 侵略のメニューカードを選び、光った手札（侵略できるクリーチャー）を押し、中央の確認で決める
  await invade.click();
  await c.selectableHand().first().click();
  const confirm = page.getByRole("dialog", { name: /で侵略する$/ });
  await sendAndWait(page, confirm.getByRole("button", { name: "侵略する" }));
  // 選んだ時点で確定するので、次はアイテムの選びだけが出て、通行料は払えない
  await expect(c.picker).toBeVisible({ timeout: 20_000 });
  await expect(c.action("通行料を払う")).toHaveCount(0);
  await sendAndWait(page, c.picker.getByRole("button", { name: /使わない$/ }));

  // NPC は守る操作をすぐ行い、戦闘の結果まで描かれる。戦闘の後の自分の番（次に引く）まで進めてから、ログで確かめる
  await advanceMatchUntil(page, c.draw, 20);
  const { events } = await openDebugDialog(page);
  await expect(
    events
      .filter({
        hasText:
          /クリーチャー「.+」でクリーチャー「.+」が守る領地 \(\d+, \d+\) を侵略した/,
      })
      .first(),
  ).toBeVisible();
  await expect(
    events.filter({ hasText: "戦闘が始まった" }).first(),
  ).toBeVisible();
  // 攻撃の行は、攻撃の値と相手が受けた量を分けて出す
  await expect(
    events
      .filter({
        hasText: /攻める側の攻撃 \d+ → 守る側のダメージ \d+（残りの HP \d+）/,
      })
      .first(),
  ).toBeVisible();
  await expect(
    events.filter({ hasText: /を奪った|侵略に失敗した/ }).first(),
  ).toBeVisible();
});
