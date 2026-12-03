// 盤面の拡大・縮小の重さを測る（game#148）。開発の環境（make up）で、見本のプレイヤーがボードの詳細を盤面ごとに開き、拡大・縮小を 8 回する
// あいだのブラウザのラスタ（描いた絵を画素にする処理。RasterTask）と Paint の時間を、CDP のトレースで合計する。使い方は README の
// 「盤面ごとの負荷を測る」。重いのは React の描き直しでなくラスタなので、フレームの間隔ではなくトレースで見る（フレームの間隔は格子の盤も
// チュートリアルも 17ms で差が出なかった）。ヘッドレスのブラウザは GPU が無いので、値は比べるための目安
import { chromium } from "@playwright/test";

const boards = (process.env.BOARDS ?? "格子の盤,チュートリアル").split(",");
// 比べるために足す CSS（例: マスの紙の目を外す）。名前=CSS を ;; で区切る。無ければ今のままだけ
const variants = [
  ["今のまま", ""],
  ...(process.env.VARIANTS ?? "")
    .split(";;")
    .filter((variant) => variant.includes("="))
    .map((variant) => {
      const at = variant.indexOf("=");
      return [variant.slice(0, at), variant.slice(at + 1)];
    }),
];
const grid = '[aria-label="ボードの格子"]';

const browser = await chromium.connect(process.env.PLAYWRIGHT_WS_ENDPOINT);
const page = await browser.newPage({
  baseURL: process.env.PLAYWRIGHT_BASE_URL,
  viewport: { width: 1280, height: 800 },
});
page.setDefaultTimeout(30_000);
await page.goto("/login");
await page.getByLabel("メールアドレス").fill("player@example.com");
await page.getByLabel("パスワード").fill("player-password");
await page.getByRole("button", { name: "ログインする" }).click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"));

console.log(
  "| 盤面 | 条件 | ラスタの合計 | ラスタの最大 | Paint の合計 | DrawFrame の数 |",
);
console.log("|---|---|---|---|---|---|");
for (const board of boards) {
  await page.goto("/boards");
  const href = await page
    .getByRole("link", { name: board, exact: true })
    .getAttribute("href");
  for (const [name, css] of variants) {
    await page.goto(href);
    await page
      .locator(grid)
      .getByRole("button", { name: /のマス/ })
      .first()
      .waitFor();
    if (css) await page.addStyleTag({ content: css });
    await page.waitForTimeout(1500);
    const cdp = await page.context().newCDPSession(page);
    const events = [];
    cdp.on("Tracing.dataCollected", ({ value }) => events.push(...value));
    const done = new Promise((resolve) =>
      cdp.once("Tracing.tracingComplete", resolve),
    );
    await cdp.send("Tracing.start", {
      traceConfig: {
        includedCategories: [
          "devtools.timeline",
          "disabled-by-default-devtools.timeline",
          "disabled-by-default-devtools.timeline.frame",
          "cc",
        ],
      },
      transferMode: "ReportEvents",
    });
    // ショートカットは event.code で判定するので、キーボードの押下で送る（Z 拡大・X 縮小）
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(i % 2 === 0 ? "KeyZ" : "KeyX");
      await page.waitForTimeout(600);
    }
    await cdp.send("Tracing.end");
    await done;
    await cdp.detach();
    let raster = 0;
    let rasterMax = 0;
    let paint = 0;
    let frames = 0;
    for (const event of events) {
      const ms = event.ph === "X" && event.dur ? event.dur / 1000 : 0;
      if (event.name === "RasterTask") {
        raster += ms;
        rasterMax = Math.max(rasterMax, ms);
      } else if (event.name === "Paint") {
        paint += ms;
      } else if (event.name === "DrawFrame") {
        frames++;
      }
    }
    console.log(
      `| ${board} | ${name} | ${Math.round(raster)}ms | ${Math.round(rasterMax)}ms | ${Math.round(paint)}ms | ${frames} |`,
    );
  }
}
await browser.close();
