// 盤面ごとの対戦の画面の負荷を測る（core#207）。開発の環境（make up）で、見本のプレイヤーが全員 NPC の部屋を盤面ごとに作って対戦を見て、
// 決まった時間のあいだの長い処理（50ms を超える Long Task）とフレームの間隔を数える。使い方は README の「盤面ごとの負荷を測る」。
// ヘッドレスのブラウザは GPU が無く描画をソフトウェアで行うので、フレームの間隔は目安（長い処理の数で比べる）
import { chromium } from "@playwright/test";

// 盤面は見本のプレイヤーが解放したもの（部屋で選べるもの）。見本の周回ボードはスターターセットで解放しないので選べない
const boards = (
  process.env.BOARDS ?? "チュートリアル,近道のある輪,格子の盤"
).split(",");
const watchMs = Number(process.env.WATCH_SECONDS ?? 120) * 1000;
const mindsets = (
  process.env.MINDSETS ?? "バランス,侵略型,育成型,バランス"
).split(",");

const browser = await chromium.connect(process.env.PLAYWRIGHT_WS_ENDPOINT);
const page = await browser.newPage({
  baseURL: process.env.PLAYWRIGHT_BASE_URL,
  viewport: { width: 1280, height: 800 },
});
page.setDefaultTimeout(20_000);

await page.goto("/login");
await page.getByLabel("メールアドレス").fill("player@example.com");
await page.getByLabel("パスワード").fill("player-password");
await page.getByRole("button", { name: "ログインする" }).click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"));

const rows = [];
for (const board of boards) {
  await openRoom(board);
  rows.push({ board, ...(await watch()) });
}
await browser.close();

console.log(
  `## 対戦の画面の負荷（盤面ごとに全員 NPC の対戦を ${watchMs / 1000} 秒見る・${mindsets.length} 席）\n`,
);
console.log(
  "| 盤面 | 長い処理の数 | 長い処理の合計 | 長い処理の最大 | 50ms を超えたフレームの割合 | 最大のフレームの間隔 |",
);
console.log("|---|---|---|---|---|---|");
for (const row of rows) {
  console.log(
    `| ${row.board} | ${row.longTasks} | ${row.longTotal}ms | ${row.longMax}ms | ${row.slowFrames}% | ${row.maxFrame}ms |`,
  );
}

// 全員 NPC の部屋を作り、席と対戦ルールを決めて始め、対戦の画面に移る
async function openRoom(board) {
  await page.goto("/rooms");
  await page.getByLabel("部屋の名前").fill(`負荷-${board}`);
  await page.getByRole("button", { name: "部屋を作る" }).click();
  await page.waitForURL(/\/rooms\/[0-9a-f-]{36}$/);
  await page.getByLabel(/自分も参加する/).uncheck();
  await page.getByLabel(/席の数/).selectOption(String(mindsets.length));
  await page.getByRole("button", { name: "席を決める" }).click();
  const seats = page.getByTestId("seats").getByRole("listitem");
  await seats.nth(mindsets.length - 1).waitFor();
  await page.getByLabel("ボード").selectOption({ label: board });
  await page.getByRole("button", { name: "対戦ルールを決める" }).click();
  await page.getByTestId("match-rules").getByText(board).first().waitFor();
  for (const [index, mindset] of mindsets.entries()) {
    const seat = seats.nth(index);
    await selectFirst(seat.getByLabel("アバター"));
    await selectFirst(seat.getByLabel("デッキ"));
    await seat.getByLabel("思考パターン").selectOption({ label: mindset });
    await seat
      .getByRole("button", { name: `席 ${index + 1} を決める` })
      .click();
    await seat.getByText(mindset).first().waitFor();
  }
  await page.getByRole("button", { name: "公開する" }).click();
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await page.waitForURL(/\/matches\/[0-9a-f-]{36}/, { timeout: 30_000 });
  await page.getByTestId("match-screen").waitFor();
}

async function selectFirst(select) {
  const values = await select
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => option.value).filter((value) => value),
    );
  if (values.length > 0) await select.selectOption(values[0]);
}

// 決まった時間、長い処理とフレームの間隔を数える（測る手順そのものが重い処理にならないよう、ページの中で数えるだけにする）
async function watch() {
  await page.evaluate(() => {
    window.__longTasks = [];
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__longTasks.push(entry.duration);
      }
    }).observe({ type: "longtask" });
  });
  await page.waitForTimeout(watchMs);
  return page.evaluate(() => {
    const longs = window.__longTasks;
    const frames = window.__frames.slice(1);
    return {
      longTasks: longs.length,
      longTotal: Math.round(longs.reduce((sum, value) => sum + value, 0)),
      longMax: Math.round(Math.max(0, ...longs)),
      slowFrames: Math.round(
        (frames.filter((value) => value > 50).length /
          Math.max(1, frames.length)) *
          100,
      ),
      maxFrame: Math.round(Math.max(0, ...frames)),
    };
  });
}
