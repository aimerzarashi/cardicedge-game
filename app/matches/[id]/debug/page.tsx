import Link from "next/link";
import { callCore } from "@/lib/core";
import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import {
  MATCH_REVIEW_MESSAGES,
  matchNumberLabel,
  RULE_LABELS,
  type RuleField,
} from "../../../messages";
import { matchScreenData } from "../match-screen-data";
import { MatchPlayer } from "./match-player";
import { matchDebugQuery } from "./operations";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RULE_FIELDS = Object.keys(RULE_LABELS) as RuleField[];
const RULES_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.25rem 1rem",
  margin: 0,
} as const;
const PAIR_STYLE = { display: "flex", gap: "0.25rem" } as const;

function Message({ children }: { children: string }) {
  return (
    <main>
      <h1>対戦</h1>
      <p role="alert">{children}</p>
      <p>
        <Link href="/rooms">部屋の一覧へ</Link>
      </p>
    </main>
  );
}

// 表示はイベントの再生で作る（match-player.tsx）。ここで読む match(id) は、開いた時点のフレームと、
// 再生が追いついたときに出す操作の元
export default async function MatchDebugPage({
  params,
  searchParams,
}: PageProps<"/matches/[id]/debug">) {
  const { id } = await params;
  // 対戦の画面のデバッグで止めた版（game#135）。その版まで当てた状態で止めて見せる。形の違う値は付いていないのと同じにする
  const at = Number(first((await searchParams).at));
  const seekTo = Number.isInteger(at) && at >= 0 ? at : null;
  if (!matchDebugScreenEnabled() || !UUID_PATTERN.test(id)) {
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
  const { latest, operations, base, board, origin } = matchScreenData(
    match,
    playerId,
  );

  return (
    <main>
      <h1>
        対戦（デバッグ）
        {match.number !== null && match.number !== undefined && (
          <>
            {" "}
            <span data-testid="match-number">
              {matchNumberLabel(match.number)}
            </span>
          </>
        )}
      </h1>
      <p>
        {match.roomId && (
          <>
            <Link href={`/rooms/${match.roomId}`}>
              {MATCH_REVIEW_MESSAGES.backToRoom}
            </Link>
            {"・"}
          </>
        )}
        <Link href="/rooms">部屋の一覧へ</Link>
      </p>
      <MatchPlayer
        id={match.id}
        latest={latest}
        operations={operations}
        roundLimit={match.rules.roundLimit}
        base={base}
        board={board}
        origin={origin}
        seekTo={seekTo}
      >
        <h2>ルール</h2>
        <dl data-testid="match-rules" style={RULES_STYLE}>
          {RULE_FIELDS.map((field) => (
            <div key={field} style={PAIR_STYLE}>
              <dt>{RULE_LABELS[field]}</dt>
              <dd style={{ margin: 0 }}>{match.rules[field]}</dd>
            </div>
          ))}
          <div style={PAIR_STYLE}>
            <dt>手札の上限</dt>
            <dd style={{ margin: 0 }}>{match.rules.maxHandCards}</dd>
          </div>
          <div style={PAIR_STYLE}>
            <dt>配る枚数</dt>
            <dd style={{ margin: 0 }}>{match.rules.startingHandCards}</dd>
          </div>
          <div style={PAIR_STYLE}>
            <dt>通行料の割合</dt>
            <dd style={{ margin: 0 }}>{match.rules.tollPercentage}%</dd>
          </div>
          <div style={PAIR_STYLE}>
            <dt>手放すときの割合</dt>
            <dd style={{ margin: 0 }}>{match.rules.relinquishPercentage}%</dd>
          </div>
        </dl>
      </MatchPlayer>
    </main>
  );
}
