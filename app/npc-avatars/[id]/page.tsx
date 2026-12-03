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
import { callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { CARD_SPEC_HEADERS, CardSpecCells } from "../../card-spec-cells";
import { CARD_TYPE_LABELS, RARITY_LABELS } from "../../messages";
import { ErrorText, PageShell, SectionTitle, TextLink } from "../../ui";

const npcAvatarQuery = graphql(`
  query NpcAvatar($id: UUID!) {
    npcAvatar(id: $id) {
      __typename
      ... on NpcAvatar {
        id
        name
        decks {
          id
          name
          totalCount
          cards {
            count
            card {
              __typename
              id
              name
              cost
              rarity
              ... on CreatureCardInfo {
                elements
                attack
                hitPoints
                itemRestrictions
                placementRestrictions
                effects {
                  __typename
                  kind
                  ... on AttackModifierEffect {
                    value
                  }
                  ... on HitPointsModifierEffect {
                    value
                  }
                  ... on AttackOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on HitPointsOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on AttackMultiplierEffect {
                    percent
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on NullifyReceivedDamageEffect {
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on TollMultiplierEffect {
                    percent
                  }
                  ... on ReturnToHandOnDestructionEffect {
                    destructions
                  }
                  ... on GainMagicOnDestructionEffect {
                    destructions
                    amount
                  }
                  ... on UseCreatureAsItemEffect {
                    elements
                  }
                }
              }
              ... on ItemCardInfo {
                category
                effects {
                  __typename
                  kind
                  ... on AttackModifierEffect {
                    value
                  }
                  ... on HitPointsModifierEffect {
                    value
                  }
                  ... on AttackOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on HitPointsOverrideEffect {
                    minimum
                    maximum
                  }
                  ... on AttackMultiplierEffect {
                    percent
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on NullifyReceivedDamageEffect {
                    constraints {
                      kind
                      ... on OpponentCreatureElementConstraint {
                        elements
                      }
                    }
                  }
                  ... on TollMultiplierEffect {
                    percent
                  }
                  ... on ReturnToHandOnDestructionEffect {
                    destructions
                  }
                  ... on GainMagicOnDestructionEffect {
                    destructions
                    amount
                  }
                  ... on UseCreatureAsItemEffect {
                    elements
                  }
                }
              }
              ... on SpellCardInfo {
                effect {
                  __typename
                  ... on DrawCardsSpellEffect {
                    count
                  }
                  ... on GainMagicSpellEffect {
                    perLap
                  }
                  ... on MultipleDiceSpellEffect {
                    count
                    turns
                  }
                  ... on FixedDiceSpellEffect {
                    value
                    turns
                  }
                  ... on DamageSpellEffect {
                    amount
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`);

// 形の違う ID を core に渡すと GraphQL の誤りになり、想定外として扱われるため、形だけを確かめる
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function NotFound() {
  return (
    <PageShell
      title="NPC"
      links={<TextLink href="/npc-avatars">NPC の一覧へ</TextLink>}
    >
      <ErrorText>この NPC は見つかりません</ErrorText>
    </PageShell>
  );
}

export default async function NpcAvatarPage({
  params,
}: PageProps<"/npc-avatars/[id]">) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) {
    return <NotFound />;
  }

  // 未登録のプレイヤーは core の npcAvatar が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(npcAvatarQuery, { id }) : player;
  if (!result.ok) {
    return (
      <PageShell title="NPC">
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。{" "}
          <TextLink href={`/npc-avatars/${id}`}>再読み込み</TextLink>
        </ErrorText>
      </PageShell>
    );
  }
  const avatar = result.data.npcAvatar;
  switch (avatar.__typename) {
    case "PlayerNotRegisteredError":
      // 登録の直後に未登録のままなのは、core の不具合（想定外）
      throw new Error("player is not registered after registerPlayer");
    case "NpcAvatarNotFoundError":
      return <NotFound />;
    case "NpcAvatar":
      break;
  }

  return (
    <PageShell
      title={avatar.name}
      links={<TextLink href="/npc-avatars">NPC の一覧へ</TextLink>}
    >
      {avatar.decks.length === 0 && <Text>使うデッキがありません</Text>}
      {avatar.decks.map((deck) => (
        <section key={deck.id} aria-labelledby={`deck-${deck.id}`}>
          <SectionTitle id={`deck-${deck.id}`}>{deck.name}</SectionTitle>
          <Text>合計 {deck.totalCount} 枚</Text>
          <TableScrollContainer minWidth={640}>
            <Table>
              <TableThead>
                <TableTr>
                  <TableTh>カード名</TableTh>
                  <TableTh>種類</TableTh>
                  <TableTh>コスト</TableTh>
                  <TableTh>希少度</TableTh>
                  {CARD_SPEC_HEADERS.map((header) => (
                    <TableTh key={header}>{header}</TableTh>
                  ))}
                  <TableTh>枚数</TableTh>
                </TableTr>
              </TableThead>
              <TableTbody>
                {deck.cards.map(({ card, count }) => (
                  <TableTr key={card.id}>
                    <TableTd>
                      <TextLink href={`/cards/${card.id}`}>
                        {card.name}
                      </TextLink>
                    </TableTd>
                    <TableTd>{CARD_TYPE_LABELS[card.__typename]}</TableTd>
                    <TableTd>{card.cost}</TableTd>
                    <TableTd>{RARITY_LABELS[card.rarity]}</TableTd>
                    <CardSpecCells card={card} />
                    <TableTd>{count}</TableTd>
                  </TableTr>
                ))}
              </TableTbody>
            </Table>
          </TableScrollContainer>
        </section>
      ))}
    </PageShell>
  );
}
