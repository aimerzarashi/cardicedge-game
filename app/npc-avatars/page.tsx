import {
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
import type { NpcAvatarsQuery } from "@/graphql/graphql";
import { callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { ErrorText, PageShell, TextLink } from "../ui";

// currentPlayer の me には含めない。含めると、NPC を見せないページまで毎回 NPC を読むため。
// 解放した NPC だけが返る（全員の一覧は無い）。数が少ないのでページ分けはしない
const npcAvatarsQuery = graphql(`
  query NpcAvatars {
    me {
      __typename
      ... on Player {
        npcAvatars {
          id
          name
          decks {
            id
            name
          }
        }
      }
    }
  }
`);

export default async function NpcAvatarsPage() {
  // 未登録のプレイヤーは core の me が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(npcAvatarsQuery) : player;

  return (
    <PageShell
      title="NPC の一覧"
      links={<TextLink href="/">トップへ</TextLink>}
    >
      {result.ok ? (
        <NpcAvatars me={result.data.me} />
      ) : (
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。{" "}
          <TextLink href="/npc-avatars">再読み込み</TextLink>
        </ErrorText>
      )}
    </PageShell>
  );
}

function NpcAvatars({ me }: { me: NpcAvatarsQuery["me"] }) {
  if (me.__typename !== "Player") {
    // 登録の直後に未登録のままなのは、core の不具合（想定外）
    throw new Error("player is not registered after registerPlayer");
  }
  if (me.npcAvatars.length === 0) {
    return <Text>まだ解放した NPC がいません</Text>;
  }
  return (
    <TableScrollContainer minWidth={640}>
      <Table>
        <TableThead>
          <TableTr>
            <TableTh>名前</TableTh>
            <TableTh>使うデッキ</TableTh>
          </TableTr>
        </TableThead>
        <TableTbody>
          {me.npcAvatars.map((avatar) => (
            <TableTr key={avatar.id}>
              <TableTd>
                <TextLink href={`/npc-avatars/${avatar.id}`}>
                  {avatar.name}
                </TextLink>
              </TableTd>
              <TableTd>
                {avatar.decks.map((deck) => deck.name).join("、")}
              </TableTd>
            </TableTr>
          ))}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}
