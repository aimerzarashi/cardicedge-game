import { callCore } from "@/lib/core";
import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import { RULE_GROUPS, RULE_LABELS } from "../../../../messages";
import { ErrorText, PageShell, TextLink } from "../../../../ui";
import { matchScreenData } from "../../match-screen-data";
import { matchScreenQuery } from "../../operations";
import { MatchStateView } from "./match-state-view";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Message({ children }: { children: string }) {
  return (
    <PageShell
      title="対戦の状態（デバッグ）"
      links={<TextLink href="/rooms">部屋の一覧へ</TextLink>}
    >
      <ErrorText>{children}</ErrorText>
    </PageShell>
  );
}

// デバッグのページ「状態」（game#135）。対戦の画面のデバッグのダイアログから、止めた版（?at=版）で開き、その版まで当てた状態の
// 参加者の詳しい値・領地・土地と、対戦を始めたときに写したルールを照会する。操作のボタンと盤面は置かない（照会だけのページ。2026-11-27 オーナー）。
// 開けるのはデバッグを有効にした環境だけ（lib/match-debug.ts）
export default async function MatchStatePage({
  params,
  searchParams,
}: PageProps<"/matches/[id]/debug/state">) {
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
    <PageShell title="対戦の状態（デバッグ）" size="xl">
      <MatchStateView
        id={match.id}
        latest={latest}
        base={base}
        origin={origin}
        at={Number.isInteger(at) && at >= 0 ? at : latest.revision}
        roundLimit={match.rules.roundLimit}
        rules={[
          ...RULE_GROUPS.map((group) => ({
            label: group.label,
            fields: group.fields.map(({ field, short }) => ({
              label: RULE_LABELS[field],
              short,
              value: match.rules[field],
            })),
          })),
          // 部屋では変えられない全体のルールも、対戦を始めたときに写した値を出す
          {
            label: "手札",
            fields: [
              {
                label: "手札の上限",
                short: "上限",
                value: match.rules.maxHandCards,
              },
              {
                label: "配る枚数",
                short: "配る枚数",
                value: match.rules.startingHandCards,
              },
            ],
          },
          {
            label: "割合",
            fields: [
              {
                label: "通行料の割合",
                short: "通行料",
                value: `${match.rules.tollPercentage}%`,
              },
              {
                label: "手放すときの割合",
                short: "手放す\nとき",
                value: `${match.rules.relinquishPercentage}%`,
              },
            ],
          },
        ]}
      />
    </PageShell>
  );
}
