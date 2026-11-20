import { Group, Stack, Text } from "@mantine/core";
import { TextLink } from "../ui";
import { Card } from "./card";
import { type CardInput, cardFace } from "./card-face";

// カードを並べる一覧（所持カード・デッキの詳細）の見せ方。URL の view に持つ（再読み込み・共有で同じ見せ方に戻るため）
export type CardListView = "table" | "cards";

export function cardListView(value: string | undefined): CardListView {
  return value === "cards" ? "cards" : "table";
}

const VIEW_LABELS: Record<CardListView, string> = {
  table: "表で見る",
  cards: "カードで見る",
};

// 表とカードの切り替え。URL を変えるリンクにする（画面に状態を持たない）。今の見せ方は文字だけにする
export function CardListViewSwitch({
  view,
  hrefs,
}: {
  view: CardListView;
  hrefs: Record<CardListView, string>;
}) {
  return (
    <Group gap="md" aria-label="見せ方">
      {(Object.keys(VIEW_LABELS) as CardListView[]).map((item) =>
        item === view ? (
          <Text key={item} fw={800} aria-current="page">
            {VIEW_LABELS[item]}
          </Text>
        ) : (
          <TextLink key={item} href={hrefs[item]}>
            {VIEW_LABELS[item]}
          </TextLink>
        ),
      )}
    </Group>
  );
}

// カードを表の面で並べる。押すと裏返り、名前のリンクから詳細へ移る
export function CardGallery({
  cards,
}: {
  cards: { id: string; card: CardInput; count: number }[];
}) {
  return (
    <Group gap="xl" align="flex-start" data-testid="card-gallery">
      {cards.map(({ id, card, count }) => (
        <Stack key={id} gap={6} align="center">
          <Card face={cardFace(card)} />
          <Group gap="xs">
            <TextLink href={`/cards/${id}`}>{card.name}</TextLink>
            <Text fw={700} style={{ fontVariantNumeric: "tabular-nums" }}>
              × {count}
            </Text>
          </Group>
        </Stack>
      ))}
    </Group>
  );
}
