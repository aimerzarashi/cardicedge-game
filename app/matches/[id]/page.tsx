import { callCore } from "@/lib/core";
import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import { ErrorText, PageShell, TextLink } from "../../ui";
import { matchDebugQuery } from "./debug/operations";
import { matchScreenData } from "./match-screen-data";
import { MatchScreenView } from "./match-screen-view";

// 形の違う ID を core に渡すと GraphQL の誤りになり、想定外として扱われるため、形だけを確かめる
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Message({ children }: { children: string }) {
  return (
    <PageShell
      title="対戦"
      links={<TextLink href="/rooms">部屋の一覧へ</TextLink>}
    >
      <ErrorText>{children}</ErrorText>
    </PageShell>
  );
}

// 対戦の画面（game#117）。読むものはデバッグの画面と同じ match(id) で、表示はイベントの再生で作る（match-screen-view.tsx）
export default async function MatchPage({
  params,
  searchParams,
}: PageProps<"/matches/[id]">) {
  const { id } = await params;
  // 部屋の準備完了から移ってきたとき（対戦を始めたところ）だけ、始まりの発表を出す
  const starting = first((await searchParams).start) === "1";
  if (!UUID_PATTERN.test(id)) {
    return <Message>この対戦は見つかりません</Message>;
  }
  const player = await currentPlayer();
  const result = player.ok ? await callCore(matchDebugQuery, { id }) : player;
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
  const { latest, operations, base, board } = matchScreenData(match, playerId);

  return (
    <MatchScreenView
      id={match.id}
      latest={latest}
      operations={operations}
      roundLimit={match.rules.roundLimit}
      startingMagic={match.rules.startingMagic}
      base={base}
      board={board}
      myIndex={match.participants.findIndex(
        (participant) => participant.playerId === playerId,
      )}
      roomId={match.roomId ?? null}
      starting={starting && match.outcome === null}
      debugScreen={matchDebugScreenEnabled()}
    />
  );
}
