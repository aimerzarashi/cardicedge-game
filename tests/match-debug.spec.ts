import { login, seedPlayer } from "./account";
import { expect, test } from "./fixtures";
import { matchControls, startMatch } from "./room-flow";

// デバッグは、対戦の画面のデバッグのダイアログと、そこから開くデバッグのページ「状態」「成績」だけ（game#135。旧デバッグの画面
// /matches/[id]/debug は game#153 で廃止した）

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
  // 参加者の詳しい値と土地の欄を照会できる（操作は無い）。情報ごとに折り畳む。このテストの盤面（公開中A）には土地が無いので、土地の欄は見出しだけ
  await expect(tab.getByTestId("match-participant")).toHaveCount(2);
  await expect(tab.getByRole("button", { name: /^土地（/ })).toBeVisible();
  await expect(matchControls(tab).draw).toHaveCount(0);
  await expect(matchControls(tab).action("サイコロを振る")).toHaveCount(0);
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

test("参加していないプレイヤーも他人の対戦の画面とデバッグのページを開け、自分の番の操作は出ない", async ({
  page,
  request,
  baseURL,
  browser,
  extraHTTPHeaders,
}) => {
  test.setTimeout(90_000);
  const url = await startMatch(page, request, "match-debug-watch");
  // テストの環境はデバッグを開ける設定（MATCH_DEBUG_SCREEN_ENABLED=true）なので、対戦の画面にデバッグのボタンが出る（game#135）
  await expect(
    page.getByRole("button", { name: "デバッグ", exact: true }),
  ).toBeVisible();

  // 参加していない登録済みのプレイヤーも読める（core#214）
  const other = await browser.newContext({ baseURL, extraHTTPHeaders });
  const otherPage = await other.newPage();
  await login(otherPage, seedPlayer.email, seedPlayer.password);
  await expect(otherPage.getByTestId("player-email")).toHaveText(
    seedPlayer.email,
  );
  const path = new URL(url).pathname;
  await otherPage.goto(path);
  await expect(otherPage.getByTestId("match-name-tag")).toHaveCount(2);
  await expect(otherPage.getByTestId("match-replaying")).toHaveCount(0, {
    timeout: 30_000,
  });
  // 見ている人には、自分の番の操作を出さない
  const c = matchControls(otherPage);
  await expect(c.draw).toHaveCount(0);
  await expect(c.action("サイコロを振る")).toHaveCount(0);
  await expect(
    otherPage.getByRole("button", { name: "デバッグ", exact: true }),
  ).toBeVisible();
  await otherPage.goto(`${path}/debug/state`);
  await expect(otherPage.getByTestId("match-participant")).toHaveCount(2);
  await other.close();
});
