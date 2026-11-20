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
import type { PlayerDecksQuery } from "@/graphql/graphql";
import { callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { ErrorText, PageShell, TextLink } from "../ui";

// currentPlayer の me には含めない。含めると、トップやアバターなど、デッキを見せないページまで毎回デッキを読むため。
// 種類ごとの枚数は core が数えて返す（画面でカードから数えない）
const decksQuery = graphql(`
  query PlayerDecks {
    me {
      __typename
      ... on Player {
        decks {
          id
          name
          totalCount
          typeCounts {
            creature
            item
            spell
          }
        }
      }
    }
  }
`);

export default async function DecksPage() {
  // 未登録のプレイヤーは core の me が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(decksQuery) : player;

  return (
    <PageShell title="デッキ" links={<TextLink href="/">トップへ</TextLink>}>
      {result.ok ? (
        <Decks me={result.data.me} />
      ) : (
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。{" "}
          <TextLink href="/decks">再読み込み</TextLink>
        </ErrorText>
      )}
    </PageShell>
  );
}

function Decks({ me }: { me: PlayerDecksQuery["me"] }) {
  if (me.__typename !== "Player") {
    // 登録の直後に未登録のままなのは、core の不具合（想定外）
    throw new Error("player is not registered after registerPlayer");
  }
  if (me.decks.length === 0) {
    return <Text>まだデッキがありません</Text>;
  }
  return (
    <TableScrollContainer minWidth={640}>
      <Table>
        <TableThead>
          <TableTr>
            <TableTh>名前</TableTh>
            <TableTh>合計</TableTh>
            <TableTh>内訳</TableTh>
          </TableTr>
        </TableThead>
        <TableTbody>
          {me.decks.map((deck) => (
            <TableTr key={deck.id}>
              <TableTd>
                <TextLink href={`/decks/${deck.id}`}>{deck.name}</TextLink>
              </TableTd>
              <TableTd>{deck.totalCount} 枚</TableTd>
              <TableTd>
                クリーチャー {deck.typeCounts.creature}・アイテム{" "}
                {deck.typeCounts.item}・スペル {deck.typeCounts.spell}
              </TableTd>
            </TableTr>
          ))}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}
