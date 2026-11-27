import { defineConfig, devices } from "@playwright/test";

// ブラウザは game-playwright コンテナで動くため、URL はコンテナ間ネットワークの名前で指定する
const wsEndpoint = process.env.PLAYWRIGHT_WS_ENDPOINT;
const baseURL = process.env.PLAYWRIGHT_BASE_URL;
if (!wsEndpoint || !baseURL) {
  throw new Error(
    "PLAYWRIGHT_WS_ENDPOINT / PLAYWRIGHT_BASE_URL が未設定です。make test で実行してください",
  );
}

export default defineConfig({
  testDir: "./tests",
  // 並列の数は make test の WORKERS（無ければ Playwright の既定）。game#146
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : undefined,
  // HTML のレポートは、人が落ちたテストの画面・Playwright の trace・trace id（注記）を 1 か所で見るため。
  // 自動で開くとコンテナの中でサーバーを立てて止まるため、開かない
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    connectOptions: { wsEndpoint },
    // 落ちたテストだけ、あとから操作と通信を追えるよう残す（たまに落ちるテストは再現を探さず、起きたときの記録で調べる。game#22・studio#46）
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
