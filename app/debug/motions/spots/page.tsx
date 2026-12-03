import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { ErrorText, PageShell, TextLink } from "../../../ui";
import { SpotsView } from "./spots-view";

// マスの上の立ち位置の見本（デバッグ。game#152）。立ち位置の定義（board-layout.ts の TILE_SPOTS）を、場面ごとの小さな盤面に
// 並べて見る（2026-11-29 オーナー「シチュエーションごとに整備して反映してもらえるとレビューしやすい」）
export default function SpotsPage() {
  if (!matchDebugScreenEnabled()) {
    return (
      <PageShell
        title="マスの上の立ち位置（デバッグ）"
        links={<TextLink href="/">トップへ</TextLink>}
      >
        <ErrorText>このページは見つかりません</ErrorText>
      </PageShell>
    );
  }
  return (
    <PageShell
      title="マスの上の立ち位置（デバッグ）"
      links={<TextLink href="/debug/motions">演出の一覧へ</TextLink>}
      size="xl"
    >
      <SpotsView />
    </PageShell>
  );
}
