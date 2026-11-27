import { login, seedPlayer } from "./account";
import { expect, test } from "./fixtures";
import {
  decideNpcSeat,
  decidePlayerSeat,
  decideRules,
  decideSeats,
  matchOperations,
  openDebugScreen,
  openNewRoom,
  reloadUntilVisible,
  seatItem,
  startMatch,
} from "./room-flow";

test("デバッグの画面は、再生が追いつくまで操作を出さず、配置まで進めると領地が出て、最後のフレームが開き直した状態と同じになり、部屋からも開ける", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await openNewRoom(page, request, "match-debug");
  await decideSeats(page);
  // 土地が 6 つ続く 1 本道なので、空いている土地に止まれる
  await decideRules(page, undefined, "公開中D");
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);
  await expect(page.getByTestId("match-frame")).toBeVisible();
  // フレームが変わるたびに、版と領地の数を記録する
  await page.evaluate(() => {
    const target = document.querySelector("[data-testid='match-frame']");
    if (!(target instanceof HTMLElement)) return;
    const territories = () =>
      target.querySelectorAll("[data-testid='match-territories'] li").length;
    const recorded = [
      { revision: Number(target.dataset.revision), territories: territories() },
    ];
    Object.assign(window, { recordedFrames: recorded });
    new MutationObserver(() => {
      recorded.push({
        revision: Number(target.dataset.revision),
        territories: territories(),
      });
    }).observe(target, {
      attributes: true,
      attributeFilter: ["data-revision"],
    });
  });

  const frame = page.getByTestId("match-frame");
  const replaying = page.getByTestId("match-replaying");
  const choosePlace = page.getByRole("button", { name: "配置", exact: true });
  const place = page.getByRole("button", { name: /を配置する$/ });
  const operations = matchOperations(page);
  for (let step = 0; step < 40; step++) {
    await expect(choosePlace.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await choosePlace.isVisible()) {
      break;
    }
    const revision = await frame.getAttribute("data-revision");
    await operations.first().click();
    await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");
  }
  // 操作が出ているのは再生が追いついた後なので、段階もコマの位置もその版のものになっている
  await expect(replaying).toBeHidden();
  await expect(page.getByTestId("match-phase")).toContainText("配置");

  await choosePlace.click();
  await expect(place.first()).toBeVisible();
  const label = (await place.first().textContent()) ?? "";
  const creature = label.replace(/を配置する$/, "");
  await place.first().click();

  await expect(page.getByTestId("match-territories")).toContainText(
    new RegExp(`${creature}.*レベル 1.*価値 100.*通行料 60`),
    { timeout: 20_000 },
  );
  // マスの表示は、ボタンで通行料と AT・HP を切り替える
  await page.getByRole("button", { name: "AT・HP を表示" }).click();
  await expect(page.getByTestId("territory-stats").first()).toHaveText(
    /^⚔\d+ ♡\d+$/,
  );
  await expect(page.getByTestId("territory-toll")).toHaveCount(0);
  await page.getByRole("button", { name: "通行料を表示" }).click();
  await expect(page.getByTestId("territory-toll").first()).toBeVisible();
  await expect(page.getByTestId("territory-stats")).toHaveCount(0);
  // T のキーでも切り替わる
  await page.keyboard.press("t");
  await expect(page.getByTestId("territory-stats").first()).toBeVisible();
  await page.keyboard.press("t");
  await expect(page.getByTestId("territory-toll").first()).toBeVisible();
  await expect(
    page.getByTestId("match-events").locator("li").first(),
  ).toBeVisible();

  // NPC の番まで再生が済み、自分の操作を待っている状態で比べる（ここからは対戦が進まない）
  await expect(page.getByText("あなたの番です")).toBeVisible({
    timeout: 20_000,
  });
  await expect(replaying).toBeHidden();

  // イベントを 1 つずつ描き、領地が増えるのは配置のイベントの版だけ
  const frames = await page.evaluate(
    () =>
      (
        window as unknown as {
          recordedFrames: { revision: number; territories: number }[];
        }
      ).recordedFrames,
  );
  const lines = await page
    .getByTestId("match-events")
    .locator("li")
    .allTextContents();
  const placed = new Set(
    lines.flatMap((line) => {
      const found = line.match(/(\d+).*を .*に配置した/);
      return found ? [Number(found[1])] : [];
    }),
  );
  expect(placed.size).toBeGreaterThan(0);
  for (let i = 1; i < frames.length; i++) {
    expect(frames[i].revision).toBe(frames[i - 1].revision + 1);
    const grew = frames[i].territories > frames[i - 1].territories;
    expect(grew).toBe(placed.has(frames[i].revision));
  }

  const replayed = await frame.textContent();
  await page.reload();
  await expect(frame).toHaveText(replayed ?? "");

  // 部屋の「対戦の画面へ」からも、同じ画面へ戻れる
  const debugUrl = page.url();
  await page.getByRole("link", { name: "部屋に戻る" }).click();
  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  // 部屋の「対戦の画面へ」は、デバッグの画面ではなく対戦の画面へ移る（game#117）
  await page.getByRole("link", { name: "対戦の画面へ" }).click();
  await expect(page).toHaveURL(debugUrl.replace(/\/debug$/, ""));
});

test("他人の領地に止まると通行料か侵略かを選べ、侵略すると戦闘の結果まで順に描かれる", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await openNewRoom(page, request, "match-invade");
  await decideSeats(page);
  // 土地が 6 つ続く 1 本道なので、NPC の領地に止まれる
  await decideRules(page, undefined, "公開中D");
  await decidePlayerSeat(page);
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  const frame = page.getByTestId("match-frame");
  const chooseInvade = page.getByRole("button", { name: "侵略", exact: true });
  const invade = page.getByRole("button", { name: /で侵略する$/ });
  const endTurn = page.getByRole("button", { name: "ターンを終える" });
  const operations = matchOperations(page);
  // 自分の領地を作らないので、NPC に侵略されず、止まるのは NPC の領地だけになる
  for (let step = 0; step < 150; step++) {
    await expect(chooseInvade.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await chooseInvade.isVisible()) {
      break;
    }
    const button = (await endTurn.isVisible()) ? endTurn : operations.first();
    const revision = await frame.getAttribute("data-revision");
    await button.click();
    await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");
  }
  await expect(page.getByTestId("match-phase")).toContainText("侵略");
  await expect(
    page.getByRole("button", { name: "通行料を払う" }),
  ).toBeVisible();

  await chooseInvade.click();
  await invade.first().click();
  // 選んだ時点で確定するので、次はアイテムの選びだけが出て、通行料は払えない
  const noItem = page.getByRole("button", { name: "アイテムを出さずに攻める" });
  await expect(noItem).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("match-phase")).toContainText("攻める側");
  await expect(page.getByTestId("match-invasion")).toBeVisible();
  await expect(page.getByRole("button", { name: "通行料を払う" })).toBeHidden();
  await noItem.click();

  // NPC は守る操作をすぐ行い、戦闘の結果まで描かれる
  const events = page.getByTestId("match-events");
  await expect(events).toContainText(
    /クリーチャー「.+」でクリーチャー「.+」が守る領地 \(\d+, \d+\) を侵略した/,
    { timeout: 20_000 },
  );
  await expect(events).toContainText("戦闘が始まった");
  // 攻撃の行は、攻撃の値と相手が受けた量を分けて出す
  await expect(events).toContainText(
    /攻める側の攻撃 \d+ → 守る側のダメージ \d+（残りの HP \d+）/,
  );
  await expect(events).toContainText(/を奪った|侵略に失敗した/);
  await expect(page.getByTestId("match-invasion")).toBeHidden();
});

test("振る前に手札のスペルを使うと、コストを払ってカードを引き、そのターンはもう使えない", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await openNewRoom(page, request, "match-spell");
  await decideSeats(page);
  await decideRules(page);
  // 水のデッキに、カードを 1 枚引くスペル E（コスト 10）が 1 枚入っている（local/core-master/master.sql）
  await reloadUntilVisible(page, seatItem(page, 0).getByLabel("デッキ"));
  await seatItem(page, 0).getByLabel("デッキ").selectOption({ label: "水" });
  await seatItem(page, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("デッキ: 水");
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  const frame = page.getByTestId("match-frame");
  const useSpell = page.getByRole("button", { name: "Eを使う" });
  const operations = matchOperations(page);
  // デッキは 7 枚なので、2 ターン目までに E が手札に来る
  for (let step = 0; step < 40; step++) {
    await expect(useSpell.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await useSpell.isVisible()) {
      break;
    }
    const revision = await frame.getAttribute("data-revision");
    await operations.first().click();
    await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");
  }
  await expect(page.getByTestId("match-phase")).toContainText("サイコロを振る");

  const revision = await frame.getAttribute("data-revision");
  await useSpell.click();
  await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");

  const events = page.getByTestId("match-events");
  await expect(events).toContainText("スペル「E」を使った（魔力 -10）");
  // 続けて 1 枚引き、振る段階のまま。スペルは 1 ターンに 1 枚までなので、使うボタンは消える
  await expect(events.getByRole("listitem").first()).toContainText("を引いた");
  await expect(
    page.getByRole("button", { name: "サイコロを振る" }),
  ).toBeVisible();
  await expect(useSpell).toHaveCount(0);
});

test("サイコロの目を固定するスペルを相手に使うと、相手の欄に続いている効果が出て、相手の次の目が決まる", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  await openNewRoom(page, request, "match-fixed-dice");
  await decideSeats(page);
  await decideRules(page);
  // 水のデッキに、サイコロの目を 6 に固定するスペル F（コスト 10・1 ターン）が 1 枚入っている（local/core-master/master.sql）
  await reloadUntilVisible(page, seatItem(page, 0).getByLabel("デッキ"));
  await seatItem(page, 0).getByLabel("デッキ").selectOption({ label: "水" });
  await seatItem(page, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("デッキ: 水");
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  const frame = page.getByTestId("match-frame");
  // スペルを選んでから、対象の NPC（炎の剣士）を選ぶ
  const fixedDice = page.getByRole("button", { name: "Fを使う" });
  const operations = matchOperations(page);
  for (let step = 0; step < 40; step++) {
    await expect(fixedDice.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await fixedDice.isVisible()) {
      break;
    }
    const revision = await frame.getAttribute("data-revision");
    await operations.first().click();
    await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");
  }
  await fixedDice.click();
  await expect(page.getByText("Fを誰に使いますか")).toBeVisible();
  // やめると、スペルを選ぶところに戻る
  await page.getByRole("button", { name: "やめる" }).click();
  await expect(fixedDice).toBeVisible();
  await fixedDice.click();
  const revision = await frame.getAttribute("data-revision");
  await page.getByRole("button", { name: "炎の剣士に使う" }).click();
  await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");

  const events = page.getByTestId("match-events");
  await expect(events).toContainText(
    "炎の剣士にスペル「サイコロの目を固定する」が発動（目 6・1 ターン）",
  );
  const npc = page
    .getByTestId("match-participants")
    .getByRole("listitem")
    .filter({ hasText: "炎の剣士" });
  await expect(npc.getByTestId("participant-lasting-spell-effect")).toHaveText(
    "サイコロの目を固定する（目 6・残り 1 ターン）",
  );
  // 自分の番を終えると NPC の番になり、NPC の目は 6 に固定され、NPC のターンの終わりに効果が終わる
  for (let step = 0; step < 20; step++) {
    if (await events.getByText("続いていたスペルの効果が終わった").isVisible())
      break;
    await expect(operations.first()).toBeVisible({ timeout: 20_000 });
    const before = await frame.getAttribute("data-revision");
    await operations.first().click();
    await expect(frame).not.toHaveAttribute("data-revision", before ?? "");
  }
  await expect(events).toContainText(
    "炎の剣士: サイコロ 6（スペル「サイコロの目を固定する」の効果）",
  );
  await expect(events).toContainText(
    "炎の剣士: 続いていたスペルの効果が終わった",
  );
  await expect(npc.getByTestId("participant-lasting-spell-effect")).toHaveText(
    "なし",
  );
});

test("ダメージのスペルを相手のクリーチャーに使うと、HP が減るか破壊される", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await openNewRoom(page, request, "match-damage");
  await decideSeats(page);
  // 土地が 6 つ続く 1 本道なので、NPC がクリーチャーを配置しやすい
  await decideRules(page, undefined, "公開中D");
  // 水のデッキに、クリーチャーに 20 ダメージのスペル G（コスト 10）が 1 枚入っている（local/core-master/master.sql）
  await reloadUntilVisible(page, seatItem(page, 0).getByLabel("デッキ"));
  await seatItem(page, 0).getByLabel("デッキ").selectOption({ label: "水" });
  await seatItem(page, 0)
    .getByRole("button", { name: "席 1 を決める" })
    .click();
  await expect(seatItem(page, 0)).toContainText("デッキ: 水");
  await decideNpcSeat(page);
  await page.getByRole("button", { name: "公開する" }).click();
  await expect(page.getByTestId("room-status")).toHaveText("準備中");
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await openDebugScreen(page);

  const frame = page.getByTestId("match-frame");
  // 領地があるときだけ使える（自分のクリーチャーにも使える）。自分は配置しないので、領地は NPC のものだけ
  const damage = page.getByRole("button", { name: "Gを使う" });
  const endTurn = page.getByRole("button", { name: "ターンを終える" });
  const operations = matchOperations(page);
  for (let step = 0; step < 150; step++) {
    await expect(damage.or(operations).first()).toBeVisible({
      timeout: 20_000,
    });
    if (await damage.isVisible()) {
      break;
    }
    const button = (await endTurn.isVisible()) ? endTurn : operations.first();
    const revision = await frame.getAttribute("data-revision");
    await button.click();
    await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");
  }
  await damage.click();
  // 対象は盤面の印の付いた領地を押して選ぶ
  await expect(page.getByTestId("spell-target-prompt")).toBeVisible();
  await page.locator("[data-selectable='true']").first().click();
  const target = page
    .getByRole("button", { name: /^\(\d+, \d+\) の.+に使う$/ })
    .first();
  const revision = await frame.getAttribute("data-revision");
  await target.click();
  await expect(frame).not.toHaveAttribute("data-revision", revision ?? "");

  // テスト用のマスタのクリーチャーは HP 10〜40 なので、20 で減るか破壊される
  const events = page.getByTestId("match-events");
  await expect(events).toContainText("のクリーチャーに 20 ダメージ（残りの HP");
});

test("参加していないプレイヤーも他人の対戦のデバッグの画面を開け、操作は出ない", async ({
  page,
  request,
  baseURL,
  browser,
  extraHTTPHeaders,
}) => {
  test.setTimeout(90_000);
  const url = await startMatch(page, request, "match-debug-watch");
  // テストの環境はデバッグの画面を開ける設定（MATCH_DEBUG_SCREEN_ENABLED=true）なので、対戦の画面にデバッグのボタンが出る（game#135）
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
  await otherPage.goto(`${new URL(url).pathname}/debug`);
  await expect(otherPage.getByTestId("match-frame")).toBeVisible();
  await expect(otherPage.getByTestId("match-events")).toBeVisible();
  await expect(otherPage.getByTestId("match-replaying")).toBeHidden({
    timeout: 30_000,
  });
  // 見ている人には、参加者の操作のボタンを出さない
  await expect(matchOperations(otherPage)).toHaveCount(0);
  await other.close();
});
