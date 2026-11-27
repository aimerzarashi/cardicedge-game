// 環境変数を読むため、クライアントから読み込まれたらビルドを失敗させる
import "server-only";

// 対戦のデバッグの画面（/matches/[id]/debug）を開けるか。デバッグの画面は全員の手札まで見せ、core は登録済みのプレイヤーなら
// 参加していない対戦も読ませる（core#214）ので、本番の既定は無効（未設定）にし、開発・テスト・リリース確認の環境で有効にする。
// リンクを隠すだけだと URL を知っていれば開けるので、画面そのものもこれで切り替える（2026-11-27 オーナー。game#135）。
// 綴りの誤りで黙って無効にならないよう、true・false のほかは設定の誤りにする
export function matchDebugScreenEnabled(): boolean {
  const value = process.env.MATCH_DEBUG_SCREEN_ENABLED;
  if (value === undefined || value === "" || value === "false") return false;
  if (value === "true") return true;
  throw new Error(
    `環境変数 MATCH_DEBUG_SCREEN_ENABLED は true か false にしてください: ${value}`,
  );
}
