import { login, signUpAndVerify } from "./account";
import { expect, test } from "./fixtures";
import {
  decideNpcSeat,
  decidePlayerSeat,
  decideRules,
  decideSeats,
  openEditor,
  openNewRoom,
  seatEditor,
  seatItem,
  startMatch,
} from "./room-flow";

test("部屋を作り、席・対戦ルール・席の選択を決めて公開すると準備中になり、準備完了にすると対戦中になる", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-flow");
  // 席の並びを決めるまでは、公開できない（core が返す操作の可否で出し分ける）
  await expect(page.getByRole("button", { name: "公開する" })).toHaveCount(0);

  await decideSeats(page);
  await decideRules(page);
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();

  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  // 公開前に決めたものは、準備中には選び直せない（編集のダイアログを開くボタンが出ない）
  await expect(page.getByRole("button", { name: "席を編集する" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "対戦ルールを編集する" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "準備完了にする" }).click();

  // プレイヤーは自分だけなので、自分の準備完了で全員がそろい、対戦が始まる。対戦の画面へ移る
  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  // 対戦の画面: 盤面を画面いっぱいに敷き、上にラウンドの札と参加者の名札を出す。記録（イベントの欄）は出さない（game#117）
  await expect(page.getByTestId("match-screen")).toBeVisible();
  await expect(page.getByTestId("match-round")).toHaveText(
    /ラウンド\s*1\s*\/\s*30/,
  );
  await expect(page.getByTestId("match-name-tag")).toHaveCount(2);
  await expect(page.getByTestId("match-events")).toHaveCount(0);
  const matchUrl = page.url();

  // 部屋に戻ると対戦中で、対戦の画面へのリンクがある。対戦中は閉じられない
  await page.goBack();
  await expect(page.getByTestId("room-status")).toHaveText("対戦中");
  await expect(page.getByTestId("participants")).toContainText("準備完了");
  await expect(
    page.getByRole("button", { name: "準備完了にする" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "部屋を閉じる" })).toHaveCount(
    0,
  );
  await page.getByRole("link", { name: "対戦の画面へ" }).click();
  await expect(page).toHaveURL(matchUrl);
  await expect(page.getByTestId("match-screen")).toBeVisible();

  await page.getByRole("link", { name: "部屋の一覧へ" }).first().click();
  const roomRows = page.getByTestId("rooms").locator("tbody tr");
  await expect(roomRows).toHaveCount(1);
  await expect(roomRows.first().getByRole("cell")).toHaveText([
    "確認用の部屋",
    "対戦中",
    "2",
    "公開中A",
  ]);
});

// 始まった対戦の始めの状態は、参加者の詳しい値があるデバッグのページ「状態」で確かめる（部屋の流れと分けたのは、1 本では手順が
// 多く、負荷が高いときにテストの上限を超えたため。game#140）
test("準備完了で始まった対戦は、始めの状態が対戦の画面とデバッグのページ「状態」に出て、無い対戦は見つからない", async ({
  page,
  request,
}) => {
  const url = await startMatch(page, request, "room-match");
  // プレイヤーは拠点にいるので、拠点のマスに駒 1 が出る
  await expect(
    page.getByRole("button", { name: "(0, 0) のマス 拠点 駒 1" }),
  ).toBeVisible();

  await page.goto(`${new URL(url).pathname}/debug/state`);
  const summary = page.getByTestId("match-state-summary");
  await expect(summary).toContainText("ラウンド 1 / 30");
  // 順番は core が決めるため、今の番は 2 人のどちらか、参加者の一覧（順番に並ぶ）は 2 人そろい今の番の印が 1 つあることだけを確かめる
  await expect(summary).toContainText(/部屋用|炎の剣士/);
  const participants = page.getByTestId("match-participant");
  await expect(participants).toHaveCount(2);
  await expect(participants.filter({ hasText: "（今の番）" })).toHaveCount(1);
  await expect(
    participants.filter({ hasText: "プレイヤー・部屋用" }),
  ).toHaveCount(1);
  await expect(participants.filter({ hasText: "NPC・炎の剣士" })).toHaveCount(
    1,
  );
  // NPC が先の順番なら、開いた時点で NPC の番が済んでいる。始めの状態を確かめられるのは、まだ番が来ていないプレイヤーだけ。
  // 山札の残りは、デッキの枚数から配った 5 枚を引いた数（火のデッキは 10 枚）
  const player = participants.filter({ hasText: "プレイヤー" });
  const stats = player.getByTestId("participant-stats");
  await expect(stats).toContainText("魔力600");
  await expect(stats).toContainText("手札5");
  await expect(stats).toContainText("山札5");
  await expect(stats).toContainText("(0, 0)");
  // 手札は、対戦を始めたときに写した性能を出す（火のデッキは A（コスト 10・N）と B（コスト 20・S））
  await player.getByRole("button", { name: /^コマ \d・プレイヤー/ }).click();
  const hand = player.getByTestId("participant-hand").locator("tbody tr");
  await expect(hand).toHaveCount(5);
  const cells = await hand.first().getByRole("cell").allTextContents();
  expect([
    ["A", "10", "N"],
    ["B", "20", "S"],
  ]).toContainEqual([cells[0], cells[2], cells[3]]);
  // 対戦を始めたときに写したルール（部屋で決めた値と、全体のルールの値）。値の欄は正式な名前を title に持つ
  const rule = (label: string) =>
    page.getByTestId("match-rules").locator(`td[title="${label}"]`);
  await expect(rule("目標の魔力")).toHaveText("9000");
  await expect(rule("手札の上限")).toHaveText("6");
  await expect(rule("配る枚数")).toHaveText("5");
  await expect(rule("通行料の割合")).toHaveText("60%");
  await expect(rule("手放すときの割合")).toHaveText("80%");

  // 無い対戦は「見つからない」になる。形の違う ID も同じ（参加していないプレイヤーも読めることは match-debug.spec.ts。core#214）
  await page.goto("/matches/00000000-0000-4000-8000-000000000000");
  await expect(page.getByText("この対戦は見つかりません")).toBeVisible();
  await page.goto("/matches/not-a-uuid/debug/state");
  await expect(page.getByText("この対戦は見つかりません")).toBeVisible();
});

test("公開前に決めなかったものは準備中に決められ、決めるまで準備完了を押せない", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-late");
  await decideSeats(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await expect(
    page.getByRole("button", { name: "準備完了にする" }),
  ).toHaveCount(0);

  await decideRules(page);
  await decidePlayerSeat(page);
  await expect(
    page.getByRole("button", { name: "準備完了にする" }),
  ).toHaveCount(0);
  await decideNpcSeat(page);
  await expect(
    page.getByRole("button", { name: "準備完了にする" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "準備完了にする" }).click();

  await expect(page).toHaveURL(/\/matches\/[0-9a-f-]{36}$/);
  // 準備完了のあとは、決めたものを選び直せない（対戦の画面から部屋に戻って確かめる）
  await page.goBack();
  await expect(page.getByTestId("participants")).toContainText("準備完了");
  await expect(
    page.getByRole("button", { name: /^(席|対戦ルール)を編集する$/ }),
  ).toHaveCount(0);
});

test("NPC の席では、選んだアバターに割り当てた公開中の思考パターンだけを選べ、プレイヤーの席には選ぶ欄が無い", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-mindset");
  await decideSeats(page);
  const dialog = await openEditor(page, "席を編集する", (d) =>
    seatEditor(d, 1).getByLabel("アバター"),
  );
  await expect(seatEditor(dialog, 0).getByLabel("思考パターン")).toHaveCount(0);
  const mindset = seatEditor(dialog, 1).getByLabel("思考パターン");
  await seatEditor(dialog, 1)
    .getByLabel("アバター")
    .selectOption({ label: "炎の剣士" });
  // 割り当てた順。使用不可の思考パターンは出ない
  await expect(mindset.getByRole("option")).toHaveText(["侵略型", "バランス"]);
  await seatEditor(dialog, 1)
    .getByLabel("アバター")
    .selectOption({ label: "森の番人" });
  await expect(mindset.getByRole("option")).toHaveText(["バランス"]);

  await seatEditor(dialog, 1)
    .getByRole("button", { name: "席 2 を決める" })
    .click();
  await expect(seatItem(page, 1)).toContainText("アバター: 森の番人");
  await expect(seatItem(page, 1)).toContainText("思考パターン: バランス");
  await expect(seatItem(page, 0)).not.toContainText("思考パターン");
});

test("席のダイアログで自分も参加するを切り替えて席を決め直すと、席ごとの欄がその席の種類のものになる", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-toggle");
  await decideSeats(page);
  const dialog = await openEditor(page, "席を編集する", (d) =>
    seatEditor(d, 0).getByLabel("デッキ"),
  );
  const seatCount = dialog.getByLabel("席の数");
  const decide = dialog.getByRole("button", {
    name: "席を決める",
    exact: true,
  });

  // 外すと席 1 も NPC の席になり、NPC のアバター・思考パターンを選べる（同じダイアログの中で、前の種類の選びを引きずらない）
  await dialog.getByLabel("自分も参加する").uncheck();
  await seatCount.selectOption("2");
  await decide.click();
  await expect(seatItem(page, 0)).toContainText("NPC");
  await expect(
    seatEditor(dialog, 0)
      .getByLabel("アバター")
      .getByRole("option", { name: "炎の剣士" }),
  ).toHaveCount(1);
  await expect(seatEditor(dialog, 0).getByLabel("思考パターン")).toBeVisible();

  // 戻すと席 1 はプレイヤーの席になり、自分のアバターを選べる
  await dialog.getByLabel("自分も参加する").check();
  await decide.click();
  await expect(seatItem(page, 0)).toContainText("プレイヤー");
  await expect(
    seatEditor(dialog, 0).getByLabel("アバター").getByRole("option"),
  ).toHaveText(["部屋用"]);
  await expect(seatEditor(dialog, 0).getByLabel("思考パターン")).toHaveCount(0);
});

test("アバターが無いと部屋の一覧に作るフォームが出ず、先にアバターを作る案内が出て、作るとフォームが出る", async ({
  page,
  request,
}) => {
  const email = `room-requirements-${Date.now()}@example.com`;
  await signUpAndVerify(page, request, email, "player-password");
  await login(page, email, "player-password");
  await expect(page.getByTestId("player-email")).toHaveText(email);

  // デッキはスターターの配布で届くので、届いてアバターだけが足りない状態になるまで読み直して待つ（足りないものは core が返す）
  await page.goto("/rooms");
  const requirements = page.getByTestId("room-requirements");
  await expect(async () => {
    await page.reload();
    await expect(requirements.getByRole("listitem")).toHaveText(
      ["アバターを作る"],
      { timeout: 1000 },
    );
  }).toPass();
  await expect(page.getByLabel("部屋の名前")).toHaveCount(0);

  await requirements.getByRole("link", { name: "アバターを作る" }).click();
  await expect(page).toHaveURL(/\/avatars$/);
  await page.getByLabel("名前").fill("部屋用");
  await page.getByRole("button", { name: "アバターを作る" }).click();
  await expect(page.getByTestId("avatars").getByRole("listitem")).toHaveText([
    "部屋用",
  ]);
  await page.goto("/rooms");
  await expect(requirements).toHaveCount(0);
  await expect(page.getByLabel("部屋の名前")).toBeVisible();
});

test("部屋の名前は、作るときも変えるときも、誤りが文言で出て、変えると詳細と一覧に反映される", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-name");

  // 誤りはダイアログの中に出て、ダイアログは開いたまま
  const dialog = await openEditor(page, "名前を編集する", (d) =>
    d.getByLabel("部屋の名前"),
  );
  await dialog.getByLabel("部屋の名前").fill("あ".repeat(21));
  await dialog.getByRole("button", { name: "名前を変える" }).click();
  await expect(dialog.locator("p[role=alert]")).toContainText(
    "名前は 20 文字以内で入力してください",
  );
  await dialog.getByLabel("部屋の名前").fill("   ");
  await dialog.getByRole("button", { name: "名前を変える" }).click();
  await expect(dialog.locator("p[role=alert]")).toContainText(
    "名前を入力してください",
  );
  await dialog.getByLabel("部屋の名前").fill("改名した部屋");
  await dialog.getByRole("button", { name: "名前を変える" }).click();
  // 保存して詳細に反映したら閉じる
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("room-name")).toHaveText("改名した部屋");

  await page.goto("/rooms");
  await expect(page.getByTestId("rooms")).toContainText("改名した部屋");
  await page.getByLabel("部屋の名前").fill("い".repeat(21));
  await page.getByRole("button", { name: "部屋を作る" }).click();
  await expect(page.locator("p[role=alert]")).toContainText(
    "名前は 20 文字以内で入力してください",
  );
  await expect(page.getByLabel("部屋の名前")).toHaveValue("い".repeat(21));
});

test("対戦ルールの値が正しくないと、core の判定が項目の文言で出る", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-invalid");
  const dialog = await openEditor(page, "対戦ルールを編集する", (d) =>
    d.getByLabel("ボード"),
  );

  await dialog.getByLabel("開始時の魔力").fill("9000");
  await dialog.getByLabel("目標の魔力").fill("100");
  await dialog.getByRole("button", { name: "対戦ルールを決める" }).click();

  // 誤りはダイアログの中に出て、打った値が残る
  await expect(dialog.locator("p[role=alert]")).toContainText(
    "目標の魔力は「開始時の魔力」より大きくしてください",
  );
  await expect(dialog.getByLabel("目標の魔力")).toHaveValue("100");
});

test("別の画面で部屋が変わっていると、読み直すよう案内が出る", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-conflict");
  // 同じ詳細を、もう 1 つの画面でも開いておく
  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(other.getByTestId("room-status")).toHaveText("公開前");
  // もう 1 つの画面は、変わる前の詳細のままダイアログを開いておく（開き直すと読み直して、変わった後の版になる）
  const stale = other.getByRole("dialog");
  await expect(async () => {
    await other.getByRole("button", { name: "席を編集する" }).click();
    await expect(stale.getByLabel("席の数")).toBeVisible({ timeout: 1000 });
  }).toPass();

  await decideSeats(page);

  await stale.getByLabel("席の数").selectOption("3");
  await stale.getByRole("button", { name: "席を決める" }).click();
  await expect(stale.locator("p[role=alert]")).toContainText(
    "ほかの操作で部屋が変わっています。再読み込みしてから、もう一度操作してください",
  );
});

test("部屋を閉じると、一覧に出なくなり、詳細は閉じた状態で操作できない", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-close");
  const url = page.url();

  await page.getByRole("button", { name: "部屋を閉じる" }).click();

  await expect(page.getByTestId("room-status")).toHaveText("閉じた");
  await expect(page.getByRole("button", { name: "部屋を閉じる" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "公開する" })).toHaveCount(0);
  await page.goto("/rooms");
  await expect(page.getByText("まだ部屋がありません")).toBeVisible();
  await page.goto(url);
  await expect(page.getByTestId("room-status")).toHaveText("閉じた");
});

test("存在しない部屋・形の違う ID の部屋は「見つからない」になる", async ({
  page,
  request,
}) => {
  await openNewRoom(page, request, "room-missing");

  await page.goto("/rooms/00000000-0000-4000-8000-000000000000");
  await expect(page.getByText("この部屋は見つかりません")).toBeVisible();
  await page.goto("/rooms/not-a-uuid");
  await expect(page.getByText("この部屋は見つかりません")).toBeVisible();
});
