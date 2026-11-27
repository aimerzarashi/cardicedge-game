import { expect, test } from "./fixtures";
import {
  decideNpcSeat,
  decidePlayerSeat,
  decideRules,
  decideSeats,
  matchOperations,
  openDebugScreen,
  openNewRoom,
  playMatchToEnd,
  seatItem,
  startMatch,
} from "./room-flow";

test("対戦の画面の操作だけでラウンドの上限まで進めると、操作が消えて勝った人と理由が出て、戦利品を受け取ったあと部屋で続けて 2 戦目を遊び、終えると休止中で一覧に残り、開いて再開すると準備中に戻る", async ({
  page,
  request,
}) => {
  // 2 戦を最後まで進めるため、既定の 30 秒では足りない
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-ops");
  await decideSeats(page);
  await decideRules(page, 1);
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  await expect(page.getByTestId("match-number")).toHaveText("1 戦目");
  // 順番は core が決める。NPC が先なら NPC の番は済んでいるので、自分の番の操作が出る
  const outcome = page.getByTestId("match-outcome");
  const operations = matchOperations(page);
  await playMatchToEnd(page);

  await expect(outcome).toBeVisible();
  await expect(page.getByTestId("match-phase")).toHaveText(
    "対戦は終わりました",
  );
  await expect(page.getByTestId("match-winners")).toHaveText(/部屋用|炎の剣士/);
  await expect(outcome).toContainText("ラウンドの上限に達した");
  await expect(operations).toHaveCount(0);

  // 振り返り: 順位は core が決めたものをそのまま出す。受け取る前は戦利品のパックを選べる
  const ranks = page.getByTestId("review-rank");
  await expect(ranks).toHaveCount(2);
  await expect(ranks.first()).toHaveText("1 位");
  await expect(page.getByTestId("match-rounds")).toHaveText("ラウンドの数: 1");
  await expect(page.getByRole("link", { name: "部屋に戻る" })).toBeVisible();

  // パックを選ぶと、引いたカード（テスト用のマスタの公開中のカード）が出て、選ぶボタンが消える
  const packButton = page.getByRole("button", { name: /を選ぶ$/ });
  await packButton.click();
  await expect(page.getByTestId("review-reward-cards")).toHaveText(
    /戦利品: (A|B|C|D|E|F|G)(、(A|B|C|D|E|F|G))*$/,
  );
  await expect(packButton).toHaveCount(0);
  await expect(
    page
      .getByTestId("match-events")
      .getByRole("listitem")
      .filter({ hasText: /戦利品を引いた（/ }),
    // 描画は 1 イベントずつ間を置くため、対戦の最初からのイベントを見せ終えるのを待つ
  ).toHaveCount(1, { timeout: 20_000 });

  // NPC（炎の剣士）の番が描画され、欄に版の番号・誰が・何をしたかが出る
  const events = page.getByTestId("match-events").getByRole("listitem");
  await expect(
    events.filter({ hasText: /^版 \d+ 炎の剣士: サイコロ \d/ }).first(),
  ).toBeVisible();
  await expect(
    events
      .filter({ hasText: /^版 \d+ 炎の剣士: \(\d+, \d+\) へ進んだ/ })
      .first(),
  ).toBeVisible();
  await expect(events.filter({ hasText: /対戦が終わった/ })).toHaveCount(1);

  // 部屋に戻ると、全員が戦利品を受け取ったので次を決める状態になる（投影の遅れの間は出し直して待つ）
  const backToRoom = page.getByRole("link", { name: "部屋に戻る" });
  await expect(backToRoom).toHaveAttribute("href", /\/rooms\/[0-9a-f-]{36}$/);
  await backToRoom.click();
  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  const status = page.getByTestId("room-status");
  await expect(async () => {
    await page.reload();
    await expect(status).toHaveText("次を決める", { timeout: 1000 });
  }).toPass();
  const continues = page.getByTestId("participant-continues");
  await expect(continues).toHaveText(["まだ"]);
  await expect(
    page.getByTestId("room-matches").getByRole("listitem"),
  ).toHaveText(["1 戦目"]);

  // 続けると準備中に戻り、条件を変え直して準備完了にすると 2 戦目が始まる
  await page.getByRole("button", { name: "続ける" }).click();
  await expect(status).toHaveText("準備中");
  await expect(page.getByRole("button", { name: "続ける" })).toHaveCount(0);
  await page.getByLabel("目標の魔力").fill("9500");
  await page.getByRole("button", { name: "対戦ルールを決める" }).click();
  await expect(page.getByTestId("match-rules")).toContainText(
    "目標の魔力 9500",
  );
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);
  await expect(page.getByTestId("match-number")).toHaveText("2 戦目");
  await playMatchToEnd(page);
  await page.getByRole("button", { name: /を選ぶ$/ }).click();
  await expect(page.getByTestId("review-reward-cards")).toBeVisible();

  // 2 戦目のあとに終えると、部屋は閉じずに休止中になる。この部屋の対戦には 2 戦が始めた順に並ぶ
  await expect(backToRoom).toHaveAttribute("href", /\/rooms\/[0-9a-f-]{36}$/);
  await backToRoom.click();
  // 移る前に読み直すと、移動が取り消されて対戦の画面を読み直し続けるため、部屋の画面に移るのを待つ
  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  await expect(async () => {
    await page.reload();
    await expect(status).toHaveText("次を決める", { timeout: 1000 });
  }).toPass();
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

test("空いている土地に止まると、対戦の画面で手札に合わせるとカードの裏が出て、光っている手札を押して中央の確認からクリーチャーを配置でき、領地の欄に出て、その領地に合わせるとカードの裏が出る", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-place");
  await decideSeats(page);
  // 公開中D は拠点の先に土地が 6 つ続く 1 本道で、サイコロの目は 1〜2。3 つだと、プレイヤーが空き地に止まる前に NPC がすべて取って詰まることがあった
  await decideRules(page, undefined, "公開中D");
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  const choosePlace = page.getByRole("button", { name: "配置", exact: true });
  const operations = matchOperations(page);
  for (let step = 0; step < 40; step++) {
    await expect(choosePlace.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await choosePlace.isVisible()) {
      break;
    }
    const revision = await page
      .getByTestId("match-frame")
      .getAttribute("data-revision");
    await operations.first().click();
    await expect(page.getByTestId("match-frame")).not.toHaveAttribute(
      "data-revision",
      revision ?? "",
    );
  }
  await expect(
    page.getByRole("button", { name: "ターンを終える" }),
  ).toBeVisible();

  // 対戦の画面で、手札にカーソルを合わせると右の欄にカードの裏が出て、外すと消える（game#129）。配置を選ぶ間は自分の手札が
  // 広がっているので、ここで確かめる（配置の後は NPC の番になり、NPC に侵略されてアイテム選びで手札が広がる等、手札の出方が
  // NPC の動きしだいで変わるため。game#139）
  const debugUrl = page.url();
  await page.goto(debugUrl.replace(/\/debug$/, ""));
  const inspected = page.getByTestId("inspected-card");
  await page
    .getByRole("list", { name: "手札" })
    .getByRole("button")
    .first()
    .hover();
  await expect(inspected).toContainText("手札1 枚目");
  await page.getByTestId("match-round").hover();
  await expect(inspected).toHaveCount(0);

  // 配置は対戦の画面で、配置のメニューカードを選び（game#145）、光った手札を押し、中央の確認で決める（game#127）
  await page
    .getByRole("list", { name: "行動" })
    .getByRole("button", { name: "クリーチャー配置" })
    .click();
  await page
    .getByRole("list", { name: "手札" })
    .getByRole("button", { name: /^(?!.*（選べない）)/ })
    .first()
    .click();
  const confirm = page.getByRole("dialog", { name: /を配置する$/ });
  await expect(confirm).toBeVisible();
  const creature = ((await confirm.getAttribute("aria-label")) ?? "").replace(
    /を配置する$/,
    "",
  );
  await confirm.getByRole("button", { name: "配置する" }).click();
  await expect(confirm).toHaveCount(0);
  await page.goto(debugUrl);

  await expect(page.getByTestId("match-territories")).toContainText(
    // NPC が先に配置していることがあるので、番号（対戦全体の通し番号）は決め打ちしない。自分の土地は 1 つなので連鎖しない
    new RegExp(
      `\\d+ .*コマ 1（部屋用）.*${creature}.*レベル 1.*価値 100.*通行料 60`,
    ),
  );
  // 自分の領地の位置は、領地の欄の自分（コマ 1）の行から読む（名前と通行料で盤面のマスを選ぶと、NPC が同じクリーチャーを
  // 置いていたときに NPC の領地を選んでいた。game#139）
  const own = page
    .getByTestId("match-territories")
    .getByRole("listitem")
    .filter({ hasText: "コマ 1（部屋用）" })
    .first();
  const [, x, y] =
    ((await own.textContent()) ?? "").match(/\((\d+), (\d+)\)/) ?? [];

  // 対戦の画面で、領地にフォーカスを当てると右の欄にクリーチャーのカードの裏が出て、外すと消える（game#129）。領地は
  // フォーカスで確かめる（盤面はカメラで動くので、カーソルを当てる位置が定まらない）。持ち主の言葉は決め打ちしない（NPC の番に
  // なっているので、すぐに奪われることがある）
  await page.goto(page.url().replace(/\/debug$/, ""));
  const territory = page.getByRole("button", {
    name: new RegExp(`^\\(${x}, ${y}\\) のマス`),
  });
  await territory.focus();
  await expect(inspected).toContainText("領地のクリーチャー");
  await expect(inspected).toContainText(
    /の領地・レベル \d+・HP \d+ \/ \d+・通行料 \d+/,
  );
  await territory.blur();
  await expect(inspected).toHaveCount(0);
});

test("自分が参加しない全員 NPC の部屋では、NPC どうしの対戦を最後まで見られ、操作は出ず、部屋は次を決める状態になる", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-watch");
  await page.getByLabel(/自分も参加する/).uncheck();
  await page.getByLabel(/席の数/).selectOption("2");
  await page.getByRole("button", { name: "席を決める" }).click();
  await expect(seatItem(page, 0)).toContainText("NPC");
  await expect(seatItem(page, 1)).toContainText("NPC");
  await decideRules(page, 1);
  await decideNpcSeat(page, 0);
  await decideNpcSeat(page, 1);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  // NPC の番はポリシーが進め、待つ人がいないので最後まで再生される。描画は 1 イベントずつ間を置くため長く待つ
  await expect(page.getByTestId("match-outcome")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByTestId("match-outcome")).toContainText(
    "ラウンドの上限に達した",
  );
  await expect(matchOperations(page)).toHaveCount(0);
  await page.getByRole("link", { name: "部屋に戻る" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("次を決める");
});

test("対戦の画面のデバッグで再生を止め、選んだ出来事の直前から 1 つずつ・自動で再生し直し、止めた時点の状態を開き、最初から再生し直して、最新に戻れる", async ({
  page,
  request,
  context,
}) => {
  test.setTimeout(90_000);
  await startMatch(page, request, "match-debug-dialog");
  const screen = page.getByTestId("match-screen");
  const played = () => screen.getAttribute("data-played-revision");
  // 始まりの 4 つ（作った・順番・山札・配った）までは必ず当たっている
  await expect
    .poll(async () => Number(await played()))
    .toBeGreaterThanOrEqual(4);

  // 押すと再生が止まり、ダイアログに止めた位置の印が出る
  await page.getByRole("button", { name: "デバッグ", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "デバッグ" });
  await expect(dialog).toBeVisible();
  const stoppedAt = await played();
  await expect(dialog.locator("li[data-here]")).toContainText(
    `版 ${stoppedAt} `,
  );

  // 版 2 を選ぶと、その直前（版 1）の状態に飛んでダイアログが閉じ、次に再生する出来事が帯に出る
  await dialog
    .getByTestId("match-debug-events")
    .getByRole("button", { name: /^版 2 / })
    .click();
  await expect(dialog).toBeHidden();
  await expect(screen).toHaveAttribute("data-played-revision", "1");
  const now = page.getByTestId("match-debug-now");
  await expect(now).toContainText("次に再生: 版 2 ");
  // デバッグの間は、操作のメニューと「再生しています」を出さない
  await expect(page.getByTestId("match-replaying")).toHaveCount(0);

  // 1 つ進めると、その出来事を当てて止まる
  await page.getByRole("button", { name: "1 つ進める" }).click();
  await expect(screen).toHaveAttribute("data-played-revision", "2");
  await expect(now).toContainText("止めています: 版 2 ");

  // 自動で再生すると進み、止めるとそこで止まる
  await page.getByRole("button", { name: "自動で再生する" }).click();
  await expect
    .poll(async () => Number(await played()))
    .toBeGreaterThanOrEqual(4);
  await page.getByRole("button", { name: "止める" }).click();
  const paused = await played();
  await expect(now).toContainText(`止めています: 版 ${paused} `);

  // もう一度開くと、止めた位置に印が付き、その時点の状態（デバッグのページ「状態」）を別のタブで開ける
  await page.getByRole("button", { name: "デバッグ", exact: true }).click();
  await expect(dialog.locator("li[data-here]")).toContainText(`版 ${paused} `);
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    dialog.getByRole("link", { name: "この時点の状態を開く" }).click(),
  ]);
  await expect(tab.getByTestId("match-state-at")).toHaveText(
    `版 ${paused} の時点の状態`,
  );
  await expect(tab.getByTestId("match-state")).toHaveAttribute(
    "data-revision",
    String(paused),
  );
  // 参加者の詳しい値と土地の欄を照会できる（操作のボタンは無い）。情報ごとに折り畳む。このテストの盤面（公開中A）には土地が無いので、土地の欄は見出しだけ
  await expect(tab.getByTestId("match-participant")).toHaveCount(2);
  await expect(tab.getByRole("button", { name: /^土地（/ })).toBeVisible();
  await expect(matchOperations(tab)).toHaveCount(0);
  await tab.close();
  // その時点までの成績（デバッグのページ「成績」）も別のタブで開ける。参加者ごとに 1 行
  const [statsTab] = await Promise.all([
    context.waitForEvent("page"),
    dialog.getByRole("link", { name: "この時点の成績を開く" }).click(),
  ]);
  await expect(statsTab.getByTestId("match-stats-at")).toHaveText(
    `版 ${paused} の時点の成績`,
  );
  await expect(statsTab.getByTestId("match-stats-row")).toHaveCount(2);
  await statsTab.close();

  // 最初から再生すると、対戦が始まった時点（版 0）に飛び、次に再生する出来事は版 1
  await dialog.getByRole("button", { name: "最初から再生する" }).click();
  await expect(dialog).toBeHidden();
  await expect(screen).toHaveAttribute("data-played-revision", "0");
  await expect(now).toContainText("次に再生: 版 1 ");

  // 最新に戻ると、帯が消えて普段の再生に戻る
  await page.getByRole("button", { name: "デバッグ", exact: true }).click();
  await dialog.getByRole("button", { name: "最新に戻る" }).click();
  await expect(page.getByTestId("match-debug-bar")).toHaveCount(0);
  await expect
    .poll(async () => Number(await played()))
    .toBeGreaterThanOrEqual(Number(stoppedAt));
});
