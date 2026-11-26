// 対戦の画面が読む Route Handler（events/route.ts・path-course/route.ts）を呼ぶ。読むのは Server Action にしない（Server Action は
// ブラウザから 1 つずつ順に送られ、操作の後ろで待たされるため。game#149）。ログインが切れていれば、読む先がログイン画面へ移す
// 応答を返すので、画面ごとそこへ移る。届かない・誤りのときは null
export async function readRoute<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (response.redirected && new URL(response.url).pathname === "/login") {
      window.location.assign("/login");
      return null;
    }
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
