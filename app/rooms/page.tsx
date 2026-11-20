import {
  Group,
  List,
  ListItem,
  Paper,
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
} from "@mantine/core";
import { graphql } from "@/graphql";
import type { MyRoomsQuery } from "@/graphql/graphql";
import { type CoreResult, callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { first } from "@/lib/search-params";
import { ROOM_REQUIREMENT_STEPS, ROOM_STATUS_LABELS } from "../messages";
import { ErrorText, PageShell, TextLink } from "../ui";
import { CreateRoomForm } from "./create-room-form";

const myRoomsQuery = graphql(`
  query MyRooms($after: String) {
    me {
      __typename
      ... on Player {
        roomRequirements
      }
    }
    myRooms(after: $after) {
      __typename
      ... on RoomsConnection {
        edges {
          node {
            id
            name
            status
            seats {
              kind
            }
            matchRules {
              board {
                name
              }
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
    ? "/rooms"
    : `/rooms?${new URLSearchParams({ after })}`;
}

export default async function RoomsPage({ searchParams }: PageProps<"/rooms">) {
  const params = await searchParams;
  const after = first(params.after);

  // 未登録のプレイヤーは core の myRooms が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(myRoomsQuery, { after }) : player;

  // 作れるかは core が答える（足りないものの一覧。画面で数えない）。読めなかったときはフォームを出し、作る操作の結果に任せる
  const requirements =
    result.ok && result.data.me.__typename === "Player"
      ? result.data.me.roomRequirements
      : [];

  return (
    <PageShell title="部屋" links={<TextLink href="/">トップへ</TextLink>}>
      {requirements.length === 0 ? (
        <CreateRoomForm />
      ) : (
        <Paper p="md" component="section" data-testid="room-requirements">
          <Text>部屋を作る前に、次を済ませてください。</Text>
          <List mt="xs">
            {requirements.map((requirement) => (
              <ListItem key={requirement}>
                <TextLink href={ROOM_REQUIREMENT_STEPS[requirement].href}>
                  {ROOM_REQUIREMENT_STEPS[requirement].label}
                </TextLink>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}
      <RoomsResult result={result} after={after} />
    </PageShell>
  );
}

function RoomsResult({
  result,
  after,
}: {
  result: CoreResult<MyRoomsQuery>;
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
  const rooms = result.data.myRooms;
  switch (rooms.__typename) {
    case "ValidationErrors":
      return (
        <ErrorText>
          条件が正しくありません。{" "}
          <TextLink href="/rooms">最初のページへ</TextLink>
        </ErrorText>
      );
    case "PlayerNotRegisteredError":
      // 登録の直後に未登録のままなのは、core の不具合（想定外）
      throw new Error("player is not registered after registerPlayer");
    case "RoomsConnection":
      return (
        <>
          {rooms.edges.length === 0 ? (
            <Text>まだ部屋がありません</Text>
          ) : (
            <TableScrollContainer minWidth={480}>
              <Table data-testid="rooms">
                <TableThead>
                  <TableTr>
                    <TableTh>名前</TableTh>
                    <TableTh>状態</TableTh>
                    <TableTh>席</TableTh>
                    <TableTh>ボード</TableTh>
                  </TableTr>
                </TableThead>
                <TableTbody>
                  {rooms.edges.map(({ node }) => (
                    <TableTr key={node.id}>
                      <TableTd>
                        <TextLink href={`/rooms/${node.id}`}>
                          {node.name}
                        </TextLink>
                      </TableTd>
                      <TableTd>{ROOM_STATUS_LABELS[node.status]}</TableTd>
                      <TableTd>{node.seats.length}</TableTd>
                      <TableTd>
                        {node.matchRules?.board.name ?? "ボード未定"}
                      </TableTd>
                    </TableTr>
                  ))}
                </TableTbody>
              </Table>
            </TableScrollContainer>
          )}
          <Group gap="md">
            <TextLink href="/rooms">最初のページへ</TextLink>
            {rooms.pageInfo.hasNextPage && rooms.pageInfo.endCursor && (
              <TextLink href={pageURL(rooms.pageInfo.endCursor)}>次へ</TextLink>
            )}
          </Group>
        </>
      );
  }
}
