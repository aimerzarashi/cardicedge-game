import { callCore } from "@/lib/core";
import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import { ErrorText, PageShell, TextLink } from "../../../../ui";
import { matchScreenData } from "../../match-screen-data";
import { matchScreenQuery } from "../../operations";
import { MatchStatsView } from "./match-stats-view";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Message({ children }: { children: string }) {
  return (
    <PageShell
      title="対戦の成績（デバッグ）"
      links={<TextLink href="/rooms">部屋の一覧へ</TextLink>}
    >
      <ErrorText>{children}</ErrorText>
    </PageShell>
  );
}

// デバッグのページ「成績」（game#135）。対戦の画面のデバッグのダイアログから、止めた版（?at=版）で開き、その版までの参加者ごとの
// 侵略・防衛の成否と、土地のレベルアップ・属性の変更の回数を照会する（2026-11-27 オーナー）。開けるのはデバッグを有効にした環境だけ
export default async function MatchStatsPage({
  params,
  searchParams,
}: PageProps<"/matches/[id]/debug/stats">) {
  const { id } = await params;
  if (!matchDebugScreenEnabled() || !UUID_PATTERN.test(id)) {
    return <Message>この対戦は見つかりません</Message>;
  }
  // 形の違う版は付いていないのと同じにし、開いた時点の版を出す
  const at = Number(first((await searchParams).at));
  const player = await currentPlayer();
  const result = player.ok ? await callCore(matchScreenQuery, { id }) : player;
  if (!result.ok) {
    return (
      <Message>
        core に接続できません。時間をおいて再読み込みしてください。
      </Message>
    );
  }
  const match = result.data.match;
  switch (match.__typename) {
    case "MatchNotFoundError":
      return <Message>この対戦は見つかりません</Message>;
    case "PlayerNotRegisteredError":
      throw new Error("player is not registered after registerPlayer");
    case "Match":
      break;
  }
  const playerId = player.ok ? player.data.id : "";
  const { latest, base, origin } = matchScreenData(match, playerId);

  return (
    <PageShell title="対戦の成績（デバッグ）" size="xl">
      <MatchStatsView
        id={match.id}
        latest={latest}
        base={base}
        origin={origin}
        at={Number.isInteger(at) && at >= 0 ? at : latest.revision}
      />
    </PageShell>
  );
}
