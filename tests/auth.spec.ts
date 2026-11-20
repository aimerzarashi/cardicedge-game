import { expect, test } from "./fixtures";

// scripts/seed.ts が作る開発・テスト用のプレイヤー
const player = {
  email: "player@example.com",
  password: "player-password",
};

test("未ログインでトップ画面を開くとログイン画面に移る", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "game ログイン" }),
  ).toBeVisible();
});

test("seed のプレイヤーでログインするとトップ画面にログイン中のプレイヤーが表示される", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill(player.password);
  await page.getByRole("button", { name: "ログインする" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("player-email")).toHaveText(player.email);
});

test("パスワードが誤っているとログインできない", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill("wrong-password");
  await page.getByRole("button", { name: "ログインする" }).click();

  // getByRole("alert") は Next.js のルート読み上げ用の要素にも一致するため、文言で探す
  await expect(
    page.getByText("メールアドレスまたはパスワードが正しくありません"),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("ログアウトするとログイン画面に戻り、トップ画面を開けなくなる", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill(player.password);
  await page.getByRole("button", { name: "ログインする" }).click();
  await expect(page.getByTestId("player-email")).toBeVisible();

  await page.getByRole("button", { name: "ログアウトする" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("ハイドレーション前に送信してもパスワードが URL に載らない", async ({
  page,
}) => {
  // JavaScript を読み込ませず、ハイドレーションされない状態（回線が遅いときの読み込み途中）を再現する
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill(player.password);

  await expect(
    page.getByRole("button", { name: "ログインする" }),
  ).toBeDisabled();
  await page.getByLabel("パスワード").press("Enter");

  await expect(page).toHaveURL(/\/login$/);
  expect(page.url()).not.toContain(player.password);
});

test("ログインの試行回数が多すぎるときは、パスワードの誤りではなく待つように表示する", async ({
  page,
}) => {
  // better-auth のレート制限は本番モードでだけ有効なため、429 の応答を作って画面の表示を確かめる
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Too many requests. Please try again later.",
      }),
    }),
  );
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill(player.password);
  await page.getByRole("button", { name: "ログインする" }).click();

  await expect(
    page.getByText(
      "ログインの試行回数が多すぎます。しばらく待ってからもう一度お試しください",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("メールアドレスまたはパスワードが正しくありません"),
  ).toHaveCount(0);
});

// studio と game を同じホスト（開発の環境の localhost）に並べても、片方のログインがもう片方のセッションを上書きしないよう、
// クッキー名をアプリごとに分けている（studio#72・game#55）。もう片方の名前のクッキーがあっても、こちらのセッションは切れない
test("ログインのクッキーはgameの名前で持ち、studioの名前のクッキーがあってもセッションは切れない", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(player.email);
  await page.getByLabel("パスワード").fill(player.password);
  await page.getByRole("button", { name: "ログインする" }).click();
  await expect(page.getByTestId("player-email")).toHaveText(player.email);

  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).toContain("game.session_token");
  expect(names.filter((name) => name.startsWith("better-auth."))).toEqual([]);

  const [own] = (await page.context().cookies()).filter(
    (cookie) => cookie.name === "game.session_token",
  );
  await page
    .context()
    .addCookies([
      { ...own, name: "studio.session_token", value: "studio-session" },
    ]);
  await page.reload();

  await expect(page.getByTestId("player-email")).toHaveText(player.email);
});
