import {
  Button,
  Checkbox,
  Fieldset,
  Group,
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
import Form from "next/form";
import { graphql } from "@/graphql";
import type {
  CardType,
  CollectionQuery,
  CollectionQueryVariables,
} from "@/graphql/graphql";
import { type CoreResult, callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import { all, first } from "@/lib/search-params";
import { CARD_SPEC_HEADERS, CardSpecCells } from "../card-spec-cells";
import {
  CARD_TYPE_FILTERS,
  CARD_TYPE_LABELS,
  isCardType,
  RARITY_LABELS,
} from "../messages";
import { ErrorText, PageShell, TextLink } from "../ui";

const collectionQuery = graphql(`
  query Collection($filter: CollectionFilter, $after: String) {
    me {
      __typename
      ... on Player {
        collection(filter: $filter, after: $after) {
          __typename
          ... on CollectionCardConnection {
            edges {
              node {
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
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      }
    }
  }
`);

// 条件は URL に持つ（再読み込み・共有で同じ一覧に戻るため）
function pageURL(types: CardType[], after?: string): string {
  const params = new URLSearchParams();
  for (const type of types) {
    params.append("type", type);
  }
  if (after !== undefined) {
    params.set("after", after);
  }
  const query = params.toString();
  return query === "" ? "/collection" : `/collection?${query}`;
}

export default async function CollectionPage({
  searchParams,
}: PageProps<"/collection">) {
  const params = await searchParams;
  // 形だけを確かめる（知らない値を core に渡すと GraphQL の誤りになり、想定外として扱われるため）
  const types = all(params.type).filter(isCardType);
  const after = first(params.after);

  const variables: CollectionQueryVariables = {
    // 1 つも選ばなければすべての種類（core は空のリストを入力の誤りにするため送らない）
    filter: types.length > 0 ? { types } : null,
    after,
  };
  // 未登録のプレイヤーは core の me が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok
    ? await callCore(collectionQuery, variables)
    : player;

  return (
    <PageShell
      title="所持カード"
      links={<TextLink href="/">トップへ</TextLink>}
    >
      <Paper p="md">
        <Form action="/collection">
          <Group align="flex-end">
            <Fieldset legend="種類" variant="unstyled">
              <Group gap="md">
                {CARD_TYPE_FILTERS.map((type) => (
                  <Checkbox
                    key={type.value}
                    name="type"
                    value={type.value}
                    label={type.label}
                    defaultChecked={types.includes(type.value)}
                  />
                ))}
              </Group>
            </Fieldset>
            <Button type="submit" variant="default">
              絞り込む
            </Button>
          </Group>
        </Form>
      </Paper>
      <CollectionResult result={result} types={types} />
    </PageShell>
  );
}

function CollectionResult({
  result,
  types,
}: {
  result: CoreResult<CollectionQuery>;
  types: CardType[];
}) {
  if (!result.ok) {
    return (
      <ErrorText>
        core に接続できません。時間をおいて再読み込みしてください。{" "}
        <TextLink href={pageURL(types)}>再読み込み</TextLink>
      </ErrorText>
    );
  }
  const me = result.data.me;
  if (me.__typename !== "Player") {
    // 登録の直後に未登録のままなのは、core の不具合（想定外）
    throw new Error("player is not registered after registerPlayer");
  }
  const collection = me.collection;
  switch (collection.__typename) {
    case "ValidationErrors":
      return (
        <ErrorText>
          条件が正しくありません。{" "}
          <TextLink href="/collection">最初のページへ</TextLink>
        </ErrorText>
      );
    case "CollectionCardConnection":
      return (
        <>
          {collection.edges.length === 0 ? (
            <Text>カードを持っていません</Text>
          ) : (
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
                  {collection.edges.map(({ node: { card, count } }) => (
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
          )}
          <Text>
            <TextLink href={pageURL(types)}>最初のページへ</TextLink>
            {collection.pageInfo.hasNextPage &&
              collection.pageInfo.endCursor && (
                <>
                  {" "}
                  <TextLink
                    href={pageURL(types, collection.pageInfo.endCursor)}
                  >
                    次へ
                  </TextLink>
                </>
              )}
          </Text>
        </>
      );
  }
}
