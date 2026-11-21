import {
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
  VisuallyHidden,
} from "@mantine/core";
import { graphql } from "@/graphql";
import type { BoardsQuery } from "@/graphql/graphql";
import { type CoreResult, callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import { RULE_LABELS, type RuleField } from "../messages";
import { ErrorText, PageShell, TextLink } from "../ui";
import styles from "./board.module.css";
import { tileLabel } from "./board-layout";
import { LEGEND } from "./board-paint";
import { TileSample } from "./tile-sample";

// 一覧の既定のルールの見出しは 2 段にし、上の段にまとまり、下の段に短い名前を置く（1 段に正式な名前を並べると、
// 狭い列で縦に長く折れて読みにくいため。2026-11-21 オーナー）。項目が 1 つのまとまりは 2 段をまたぐ。
// 正式な名前（RULE_LABELS）は、マウスを乗せたとき（title）と読み上げ（aria-label。短い名前を含む）で出す
const RULE_GROUPS: {
  label: string;
  fields: { field: RuleField; short: string }[];
}[] = [
  {
    label: "魔力",
    fields: [
      { field: "targetMagic", short: "目標" },
      { field: "startingMagic", short: "開始時" },
    ],
  },
  {
    label: "ボーナス",
    fields: [
      { field: "lapBonus", short: "周回" },
      { field: "lapBonusPerTerritory", short: "領地\n1 つあたり" },
      { field: "checkpointBonus", short: "チェック\nポイント" },
    ],
  },
  {
    label: "ラウンドの\n上限",
    fields: [{ field: "roundLimit", short: "" }],
  },
  {
    label: "サイコロの目",
    fields: [
      { field: "diceMin", short: "最小" },
      { field: "diceMax", short: "最大" },
    ],
  },
  {
    label: "土地の\n基本の値",
    fields: [{ field: "baseLandValue", short: "" }],
  },
];
const RULE_FIELDS = RULE_GROUPS.flatMap((group) =>
  group.fields.map(({ field }) => field),
);

type TileCountsValue = Extract<
  BoardsQuery["boards"],
  { __typename: "BoardsConnection" }
>["edges"][number]["node"]["tileCounts"];

// 凡例の見本（道具と同じ並び）ごとの、core の tileCounts の項目名
function countOf(
  counts: TileCountsValue,
  sample: (typeof LEGEND)[number],
): number {
  switch (sample.__typename) {
    case "BaseTile":
      return counts.base;
    case "CheckpointTile":
      return counts.checkpoint;
    case "LandTile":
      return counts[
        sample.element.toLowerCase() as Lowercase<typeof sample.element>
      ];
    case "WarpTile":
      return counts.warp;
    case "BridgeTile":
      return counts.bridge;
    case "SanctuaryTile":
      return counts.sanctuary;
    case "ShrineTile":
      return counts.shrine;
    case "ProphecyShopTile":
      return counts.prophecyShop;
    case "CardShopTile":
      return counts.cardShop;
  }
}

// マスの数を、凡例と同じ札と数で道具の並びに出す。0 も出して（薄くする）、どのボードでも同じ位置に同じ種類が来るようにする。
// 種類の名前は見えない文字で持つ（読み上げとテストの手がかり）。土地の合計（tileCounts.land）は属性ごとの札で足りるので出さない
function TileCounts({ counts }: { counts: TileCountsValue }) {
  return (
    <ul aria-label="マスの数" className={styles.counts}>
      {LEGEND.map((sample) => {
        const count = countOf(counts, sample);
        return (
          <li
            key={tileLabel(sample)}
            title={`${tileLabel(sample)} ${count}`}
            className={count === 0 ? styles.countZero : undefined}
          >
            <TileSample tile={sample} />
            <VisuallyHidden>{tileLabel(sample)} </VisuallyHidden>
            {count}
          </li>
        );
      })}
    </ul>
  );
}

const boardsQuery = graphql(`
  query Boards($after: String) {
    boards(after: $after) {
      __typename
      ... on BoardsConnection {
        edges {
          node {
            id
            name
            width
            height
            tileCounts {
              land
              base
              checkpoint
              fire
              earth
              water
              wind
              neutral
              multi
              warp
              bridge
              sanctuary
              shrine
              prophecyShop
              cardShop
            }
            defaultRules {
              targetMagic
              startingMagic
              lapBonus
              checkpointBonus
              roundLimit
              diceMin
              diceMax
              baseLandValue
              lapBonusPerTerritory
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`);

// 続きは URL に持つ（再読み込み・共有で同じページに戻るため）
function pageURL(after?: string): string {
  return after === undefined
    ? "/boards"
    : `/boards?${new URLSearchParams({ after })}`;
}

export default async function BoardsPage({
  searchParams,
}: PageProps<"/boards">) {
  const params = await searchParams;
  const after = first(params.after);

  // 未登録のプレイヤーは core の boards が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(boardsQuery, { after }) : player;

  return (
    <PageShell
      title="ボードの一覧"
      links={<TextLink href="/">トップへ</TextLink>}
    >
      <BoardsResult result={result} after={after} />
    </PageShell>
  );
}

function BoardsResult({
  result,
  after,
}: {
  result: CoreResult<BoardsQuery>;
  after?: string;
}) {
  if (!result.ok) {
    return (
      <ErrorText>
        core に接続できません。時間をおいて再読み込みしてください。{" "}
        <TextLink href={pageURL(after)}>再読み込み</TextLink>
      </ErrorText>
    );
  }
  const boards = result.data.boards;
  switch (boards.__typename) {
    case "ValidationErrors":
      return (
        <ErrorText>
          条件が正しくありません。{" "}
          <TextLink href="/boards">最初のページへ</TextLink>
        </ErrorText>
      );
    case "PlayerNotRegisteredError":
      // 登録の直後に未登録のままなのは、core の不具合（想定外）
      throw new Error("player is not registered after registerPlayer");
    case "BoardsConnection":
      return (
        <>
          {boards.edges.length === 0 ? (
            <Text>ボードがありません</Text>
          ) : (
            // 1 つのボードを 1 行にする（2 行に分けると、どの段がどのボードか追いにくいため。studio と同じ形。2026-11-21 オーナー）。
            // マスの数は記号と数の札にして狭い列で折り返し、既定のルールを 1 項目 1 列で並べる
            <TableScrollContainer minWidth={960}>
              <Table horizontalSpacing={8}>
                <TableThead>
                  <TableTr>
                    <TableTh rowSpan={2}>名前</TableTh>
                    <TableTh rowSpan={2}>大きさ</TableTh>
                    <TableTh rowSpan={2}>マスの数</TableTh>
                    {RULE_GROUPS.map((group) =>
                      group.fields.length === 1 ? (
                        <TableTh
                          key={group.label}
                          rowSpan={2}
                          className={styles.ruleHead}
                          title={RULE_LABELS[group.fields[0].field]}
                          aria-label={RULE_LABELS[group.fields[0].field]}
                        >
                          {group.label}
                        </TableTh>
                      ) : (
                        <TableTh
                          key={group.label}
                          colSpan={group.fields.length}
                          scope="colgroup"
                          className={styles.ruleHead}
                        >
                          {group.label}
                        </TableTh>
                      ),
                    )}
                  </TableTr>
                  <TableTr>
                    {RULE_GROUPS.filter((group) => group.fields.length > 1)
                      .flatMap((group) => group.fields)
                      .map(({ field, short }) => (
                        <TableTh
                          key={field}
                          className={styles.ruleHead}
                          title={RULE_LABELS[field]}
                          aria-label={RULE_LABELS[field]}
                        >
                          {short}
                        </TableTh>
                      ))}
                  </TableTr>
                </TableThead>
                <TableTbody>
                  {boards.edges.map(({ node }) => (
                    <TableTr key={node.id}>
                      <TableTd className={styles.nowrap}>
                        <TextLink href={`/boards/${node.id}`}>
                          {node.name}
                        </TextLink>
                      </TableTd>
                      <TableTd className={styles.nowrap}>
                        {node.width}×{node.height}
                      </TableTd>
                      <TableTd>
                        <TileCounts counts={node.tileCounts} />
                      </TableTd>
                      {RULE_FIELDS.map((field) => (
                        <TableTd key={field} className={styles.ruleValue}>
                          {node.defaultRules[field]}
                        </TableTd>
                      ))}
                    </TableTr>
                  ))}
                </TableTbody>
              </Table>
            </TableScrollContainer>
          )}
          <Text>
            <TextLink href="/boards">最初のページへ</TextLink>
            {boards.pageInfo.hasNextPage && boards.pageInfo.endCursor && (
              <>
                {" "}
                <TextLink href={pageURL(boards.pageInfo.endCursor)}>
                  次へ
                </TextLink>
              </>
            )}
          </Text>
        </>
      );
  }
}
