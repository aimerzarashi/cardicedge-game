import { Group } from "@mantine/core";
import { graphql } from "@/graphql";
import { callCore } from "@/lib/core";
import { currentPlayer } from "@/lib/player";
import {
  CARD_TYPE_LABELS,
  effectsLabel,
  effectView,
  elementsLabel,
  ITEM_CATEGORY_LABELS,
  itemRestrictionsLabel,
  placementRestrictionsLabel,
  RARITY_LABELS,
  spellEffectLabel,
} from "../../messages";
import { ErrorText, PageShell, TextLink } from "../../ui";
import { Card } from "../card";
import { cardFace } from "../card-face";

const cardQuery = graphql(`
  query Card($id: UUID!) {
    card(id: $id) {
      __typename
      ... on CardInfo {
        id
        name
        cost
        rarity
      }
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
`);

// 形の違う ID を core に渡すと GraphQL の誤りになり、想定外として扱われるため、形だけを確かめる
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 移ってきた一覧（所持カード・デッキ・NPC）はいくつもあるので、戻り先はトップと所持カードの一覧にする
function Navigation() {
  return (
    <Group gap="md">
      <TextLink href="/">トップへ</TextLink>
      <TextLink href="/collection">所持カードへ</TextLink>
    </Group>
  );
}

function NotFound() {
  return (
    <PageShell title="カード">
      <Navigation />
      <ErrorText>このカードは見つかりません</ErrorText>
    </PageShell>
  );
}

export default async function CardPage({ params }: PageProps<"/cards/[id]">) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) {
    return <NotFound />;
  }

  // 未登録のプレイヤーは core の card が PlayerNotRegisteredError を返すため、先に登録を済ませる
  const player = await currentPlayer();
  const result = player.ok ? await callCore(cardQuery, { id }) : player;
  if (!result.ok) {
    return (
      <PageShell title="カード">
        <Navigation />
        <ErrorText>
          core に接続できません。時間をおいて再読み込みしてください。{" "}
          <TextLink href={`/cards/${id}`}>再読み込み</TextLink>
        </ErrorText>
      </PageShell>
    );
  }
  const card = result.data.card;
  switch (card.__typename) {
    case "PlayerNotRegisteredError":
      // 登録の直後に未登録のままなのは、core の不具合（想定外）
      throw new Error("player is not registered after registerPlayer");
    case "CardNotFoundError":
      return <NotFound />;
  }

  return (
    <PageShell title={card.name}>
      <Navigation />
      <Group align="flex-start" gap="xl">
        <Card face={cardFace(card)} />
        <dl className="ds-dl">
          <dt>種類</dt>
          <dd>{CARD_TYPE_LABELS[card.__typename]}</dd>
          <dt>コスト</dt>
          <dd>{card.cost}</dd>
          <dt>希少度</dt>
          <dd>{RARITY_LABELS[card.rarity]}</dd>
          {card.__typename === "CreatureCardInfo" && (
            <>
              <dt>属性</dt>
              <dd>{elementsLabel(card.elements)}</dd>
              <dt>AT</dt>
              <dd>{card.attack}</dd>
              <dt>HP</dt>
              <dd>{card.hitPoints}</dd>
              <dt>アイテム制限</dt>
              <dd>{itemRestrictionsLabel(card.itemRestrictions)}</dd>
              <dt>配置制限</dt>
              <dd>{placementRestrictionsLabel(card.placementRestrictions)}</dd>
              <dt>効果</dt>
              <dd>{effectsLabel(card.effects.map(effectView))}</dd>
            </>
          )}
          {card.__typename === "ItemCardInfo" && (
            <>
              <dt>分類</dt>
              <dd>{ITEM_CATEGORY_LABELS[card.category]}</dd>
              <dt>効果</dt>
              <dd>{effectsLabel(card.effects.map(effectView))}</dd>
            </>
          )}
          {card.__typename === "SpellCardInfo" && (
            <>
              <dt>効果</dt>
              <dd>{spellEffectLabel(card.effect)}</dd>
            </>
          )}
        </dl>
      </Group>
    </PageShell>
  );
}
