"use client";

import {
  Accordion,
  Group,
  Stack,
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
} from "@mantine/core";
import Link from "next/link";
import type { ComponentProps } from "react";
import type { BoardTileElement } from "@/graphql/graphql";
import boardStyles from "../../../../boards/board.module.css";
import { ELEMENT_LABELS } from "../../../../boards/board-layout";
import { participantColor } from "../../../../boards/board-paint";
import { TileSample } from "../../../../boards/tile-sample";
import { CARD_SPEC_HEADERS, CardSpecCells } from "../../../../card-spec-cells";
import {
  CARD_TYPE_LABELS,
  lastingSpellEffectLabel,
  MATCH_END_REASON_LABELS,
  MATCH_PHASE_LABELS,
  MATCH_PHASE_NOT_WAITING,
  RARITY_LABELS,
  SEAT_KIND_LABELS,
} from "../../../../messages";
import {
  currentTurnText,
  participantRows,
  roundText,
  winnerNames,
} from "../../../match-view";
import type { FrameCard, MatchFrame } from "../../match-frame";
import styles from "../../match-screen.module.css";
import { CheckpointFlagIcon, DeckIcon, HandIcon } from "../../plate-icons";
import tableStyles from "../debug-table.module.css";

// デバッグのページ「状態」の欄（game#135）。情報ごとに折り畳み、表で並べる（2026-11-27 オーナー）。カードの表は、デッキ・所持カードの
// 一覧と同じ列にする

type CardSpec = ComponentProps<typeof CardSpecCells>["card"];

// 対戦の中のカードの写しを、一覧の性能の列の形にする（項目は種類ごとに必ず届く。型が任意なのは、再生のフレームが種類をまたいで
// 1 つの型で持つため）
function cardSpec(card: FrameCard): CardSpec {
  switch (card.__typename) {
    case "CreatureCardInfo":
      return {
        __typename: "CreatureCardInfo",
        elements: card.elements ?? [],
        attack: card.attack ?? 0,
        hitPoints: card.hitPoints ?? 0,
        itemRestrictions: card.itemRestrictions ?? [],
        placementRestrictions: card.placementRestrictions ?? [],
        effects: card.effects ?? [],
      };
    case "ItemCardInfo":
      return {
        __typename: "ItemCardInfo",
        category: card.category ?? "WEAPON",
        effects: card.effects ?? [],
      };
    default:
      return {
        __typename: "SpellCardInfo",
        effect: (card.effect ?? null) as Extract<
          CardSpec,
          { __typename: "SpellCardInfo" }
        >["effect"],
      };
  }
}

function typeLabel(card: FrameCard): string {
  return card.__typename in CARD_TYPE_LABELS
    ? CARD_TYPE_LABELS[card.__typename as keyof typeof CARD_TYPE_LABELS]
    : card.__typename;
}

function CardsTable({ cards, testId }: { cards: FrameCard[]; testId: string }) {
  if (cards.length === 0) {
    return <Text size="sm">ありません</Text>;
  }
  return (
    <TableScrollContainer minWidth={720}>
      <Table className={tableStyles.table} data-testid={testId}>
        <TableThead>
          <TableTr>
            <TableTh>カード名</TableTh>
            <TableTh>種類</TableTh>
            <TableTh>コスト</TableTh>
            <TableTh>希少度</TableTh>
            {CARD_SPEC_HEADERS.map((header) => (
              <TableTh key={header}>{header}</TableTh>
            ))}
          </TableTr>
        </TableThead>
        <TableTbody>
          {cards.map((card, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、並びの順で区別する
            <TableTr key={index}>
              <TableTd>
                <Link href={`/cards/${card.id}`}>{card.name}</Link>
              </TableTd>
              <TableTd>{typeLabel(card)}</TableTd>
              <TableTd>{card.cost}</TableTd>
              <TableTd>{RARITY_LABELS[card.rarity]}</TableTd>
              <CardSpecCells card={cardSpec(card)} />
            </TableTr>
          ))}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}

// 属性を、ボードの一覧と同じマスの札（色と線画の記号）と名前で出す（2026-11-27 オーナー）
export function ElementMark({ element }: { element: BoardTileElement }) {
  return (
    <Group gap={4} wrap="nowrap" component="span">
      <TileSample tile={{ __typename: "LandTile", x: 0, y: 0, element }} />
      {ELEMENT_LABELS[element]}
    </Group>
  );
}

export function ColorMark({ seat }: { seat: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: "0.8em",
        height: "0.8em",
        background: participantColor(seat),
        border: "1px solid var(--ink)",
      }}
    />
  );
}

// 横に並べた表（上の段に項目名、下の段に値）。縦に並べると長くなったため（2026-11-27 オーナー）
function SummaryTable({
  columns,
  testId,
}: {
  columns: [string, string | number][];
  testId?: string;
}) {
  return (
    <TableScrollContainer minWidth={480}>
      <Table
        className={tableStyles.table}
        data-testid={testId}
        withTableBorder
        withColumnBorders
      >
        <TableThead>
          <TableTr>
            {columns.map(([label]) => (
              <TableTh key={label}>{label}</TableTh>
            ))}
          </TableTr>
        </TableThead>
        <TableTbody>
          <TableTr>
            {columns.map(([label, value]) => (
              <TableTd key={label}>{value}</TableTd>
            ))}
          </TableTr>
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}

// 参加者の主な値を、対戦の画面の名札と同じ記号で 1 行に並べる（折り畳まずに見えるように。2026-11-27 オーナー）
function ParticipantStatsLine({
  participant,
}: {
  participant: MatchFrame["participants"][number];
}) {
  return (
    <Group gap="md" wrap="wrap" data-testid="participant-stats">
      <span className={styles.total}>
        <small>総</small>
        {participant.totalMagic}
      </span>
      <span className={styles.magic}>
        <small>魔力</small>
        {participant.magic}
      </span>
      <span className={styles.laps}>{participant.laps + 1}周目</span>
      <Group gap={2} wrap="nowrap" title="通ったチェックポイント">
        <CheckpointFlagIcon
          className={styles.checkpoint}
          poleClassName={styles.checkpointPole}
          flagClassName={styles.checkpointFlag}
          passed={participant.passedCheckpoints.length > 0}
        />
        {participant.passedCheckpoints.length}
      </Group>
      <Group gap={2} wrap="nowrap">
        <HandIcon className={styles.pileIcon} />
        <span className={styles.pileLabel}>手札</span>
        {participant.hand.length}
      </Group>
      <Group gap={2} wrap="nowrap">
        <DeckIcon className={styles.pileIcon} />
        <span className={styles.pileLabel}>山札</span>
        {participant.drawPileCount}
      </Group>
      <span>
        ({participant.position.x}, {participant.position.y})
      </span>
      {participant.lastingSpellEffect && (
        <span>{lastingSpellEffectLabel(participant.lastingSpellEffect)}</span>
      )}
    </Group>
  );
}

const ELEMENTS = Object.keys(ELEMENT_LABELS) as BoardTileElement[];

export function StateSections({
  frame,
  roundLimit,
}: {
  frame: MatchFrame;
  roundLimit: number;
}) {
  const rows = participantRows(frame.participants, frame.currentParticipant);
  const territoryAt = (position: { x: number; y: number }) =>
    frame.territories.find(
      (candidate) =>
        candidate.position.x === position.x &&
        candidate.position.y === position.y,
    );
  // 土地を属性の順のまとまりに分ける（まとまりの中は盤面の並び。2026-11-27 オーナー）
  const landGroups = ELEMENTS.map((element) => ({
    element,
    lands: frame.lands.filter((land) => land.element === element),
  })).filter((group) => group.lands.length > 0);
  return (
    <>
      <SummaryTable
        testId="match-state-summary"
        columns={[
          ["ラウンド", roundText(frame.round, roundLimit)],
          [
            "今の番",
            currentTurnText(frame.participants, frame.currentParticipant),
          ],
          [
            "段階",
            frame.phase
              ? MATCH_PHASE_LABELS[frame.phase]
              : MATCH_PHASE_NOT_WAITING,
          ],
          [
            "サイコロの目",
            frame.dice === null
              ? "まだ振っていません"
              : frame.diceFaces.length > 1
                ? `${frame.diceFaces.join(" + ")} = ${frame.dice}`
                : frame.dice,
          ],
          ["残りの歩数", frame.remainingSteps],
          ...(frame.outcome
            ? ([
                [
                  "勝った人",
                  winnerNames(frame.participants, frame.outcome.winners),
                ],
                ["終わった理由", MATCH_END_REASON_LABELS[frame.outcome.reason]],
              ] as [string, string][])
            : []),
        ]}
      />
      <Accordion multiple defaultValue={["participants"]} variant="separated">
        <Accordion.Item value="participants">
          <Accordion.Control>参加者（{rows.length} 人）</Accordion.Control>
          <Accordion.Panel>
            <Accordion multiple variant="contained">
              {rows.map((row) => {
                const participant = frame.participants[row.seat];
                return (
                  <Accordion.Item
                    key={row.seat}
                    value={`seat-${row.seat}`}
                    data-testid="match-participant"
                  >
                    <Accordion.Control>
                      <Stack gap={4}>
                        <Group gap="xs">
                          <ColorMark seat={row.seat} />
                          <Text fw={700}>
                            コマ {row.piece}・
                            {SEAT_KIND_LABELS[participant.kind]}・
                            {participant.avatar.name}
                            {row.isCurrent && "（今の番）"}
                          </Text>
                        </Group>
                        <ParticipantStatsLine participant={participant} />
                      </Stack>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <Accordion
                        multiple
                        defaultValue={["hand"]}
                        variant="default"
                      >
                        <Accordion.Item value="hand">
                          <Accordion.Control>
                            手札（{participant.hand.length} 枚）
                          </Accordion.Control>
                          <Accordion.Panel>
                            <CardsTable
                              cards={participant.hand}
                              testId="participant-hand"
                            />
                          </Accordion.Panel>
                        </Accordion.Item>
                        <Accordion.Item value="discard">
                          <Accordion.Control>
                            捨て札（{participant.discardPile.length} 枚）
                          </Accordion.Control>
                          <Accordion.Panel>
                            {participant.discardPile.length === 0 ? (
                              <Text size="sm">ありません</Text>
                            ) : (
                              <Table
                                className={tableStyles.table}
                                data-testid="participant-discard-pile"
                                withTableBorder
                                withColumnBorders
                                w="auto"
                              >
                                <TableTbody>
                                  {participant.discardPile.map(
                                    (card, index) => (
                                      // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、入った順で区別する
                                      <TableTr key={index}>
                                        <TableTd>{index + 1}</TableTd>
                                        <TableTd>
                                          <Link href={`/cards/${card.id}`}>
                                            {card.name}
                                          </Link>
                                        </TableTd>
                                      </TableTr>
                                    ),
                                  )}
                                </TableTbody>
                              </Table>
                            )}
                          </Accordion.Panel>
                        </Accordion.Item>
                      </Accordion>
                    </Accordion.Panel>
                  </Accordion.Item>
                );
              })}
            </Accordion>
          </Accordion.Panel>
        </Accordion.Item>

        {frame.invasion && (
          <Accordion.Item value="invasion">
            <Accordion.Control>侵略</Accordion.Control>
            <Accordion.Panel>
              <SummaryTable
                testId="match-invasion"
                columns={[
                  [
                    "位置",
                    `(${frame.invasion.position.x}, ${frame.invasion.position.y})`,
                  ],
                  ["クリーチャー", frame.invasion.card.name],
                  ["AT", frame.invasion.card.attack ?? 0],
                  ["HP", frame.invasion.hitPoints],
                ]}
              />
            </Accordion.Panel>
          </Accordion.Item>
        )}

        {/* 領地はいつも土地の上にあるので、土地の表に 1 つにまとめる（空き地は持ち主から後ろの列を空ける。2026-11-27 オーナー） */}
        <Accordion.Item value="lands">
          <Accordion.Control>
            土地（{frame.lands.length}・領地 {frame.territories.length}）
          </Accordion.Control>
          <Accordion.Panel>
            {frame.lands.length === 0 ? (
              <Text size="sm">土地はありません</Text>
            ) : (
              <Stack gap="md">
                <TableScrollContainer minWidth={760}>
                  <Table
                    className={tableStyles.table}
                    data-testid="match-lands"
                    withTableBorder
                    withColumnBorders
                  >
                    <TableThead>
                      <TableTr>
                        <TableTh>位置</TableTh>
                        <TableTh>属性</TableTh>
                        <TableTh>レベル</TableTh>
                        <TableTh>持ち主</TableTh>
                        <TableTh>クリーチャー</TableTh>
                        <TableTh>AT</TableTh>
                        <TableTh>HP</TableTh>
                        <TableTh>連鎖</TableTh>
                        <TableTh>価値</TableTh>
                        <TableTh>通行料</TableTh>
                      </TableTr>
                    </TableThead>
                    <TableTbody>
                      {landGroups.flatMap((group) => [
                        <TableTr key={`group-${group.element}`}>
                          <TableTh colSpan={10}>
                            <Group gap={4} wrap="nowrap">
                              <ElementMark element={group.element} />（
                              {group.lands.length}）
                            </Group>
                          </TableTh>
                        </TableTr>,
                        ...group.lands.map((land) => {
                          const territory = territoryAt(land.position);
                          return (
                            <TableTr
                              key={`${land.position.x},${land.position.y}`}
                              data-testid={
                                territory ? "match-territory" : undefined
                              }
                            >
                              <TableTd>
                                ({land.position.x}, {land.position.y})
                              </TableTd>
                              <TableTd>
                                <ElementMark element={land.element} />
                              </TableTd>
                              <TableTd>{land.level}</TableTd>
                              {territory ? (
                                <>
                                  <TableTd>
                                    <Group gap={4} wrap="nowrap">
                                      <ColorMark seat={territory.owner} />
                                      コマ {territory.owner + 1}（
                                      {
                                        frame.participants[territory.owner]
                                          ?.avatar.name
                                      }
                                      ）
                                    </Group>
                                  </TableTd>
                                  <TableTd>
                                    <Link
                                      href={`/cards/${territory.creature.card.id}`}
                                    >
                                      {territory.creature.card.name}
                                    </Link>
                                  </TableTd>
                                  <TableTd>
                                    {territory.creature.card.attack}
                                  </TableTd>
                                  <TableTd>
                                    {territory.creature.hitPoints}
                                  </TableTd>
                                  <TableTd>{territory.chainCount}</TableTd>
                                  <TableTd>{territory.value}</TableTd>
                                  <TableTd>{territory.toll}</TableTd>
                                </>
                              ) : (
                                <>
                                  <TableTd c="dimmed">空き地</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                  <TableTd c="dimmed">—</TableTd>
                                </>
                              )}
                            </TableTr>
                          );
                        }),
                      ])}
                    </TableTbody>
                  </Table>
                </TableScrollContainer>
              </Stack>
            )}
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </>
  );
}

// 対戦を始めたときに写したルールのまとまり（上の段）と項目（下の段。label は正式な名前、short は見出しに出す短い名前）
export type RuleGroup = {
  label: string;
  fields: { label: string; short: string; value: string | number }[];
};

// ルールの表。ボードの一覧の既定のルールと同じく、見出しを 2 段（上の段にまとまり、下の段に短い名前）にする（1 段に正式な名前を
// 並べると横に長くなり、表がはみ出して隠れたため。2026-11-28 オーナー）。項目が 1 つのまとまりは 2 段をまたぐ。正式な名前は
// マウスを乗せたとき（title）と読み上げ（aria-label）で出す
export function RulesTable({ groups }: { groups: RuleGroup[] }) {
  return (
    <TableScrollContainer minWidth={480}>
      <Table
        className={tableStyles.table}
        data-testid="match-rules"
        withTableBorder
        withColumnBorders
      >
        <TableThead>
          <TableTr>
            {groups.map((group) =>
              group.fields.length === 1 ? (
                <TableTh
                  key={group.label}
                  rowSpan={2}
                  className={boardStyles.ruleHead}
                  title={group.fields[0].label}
                  aria-label={group.fields[0].label}
                >
                  {group.label}
                </TableTh>
              ) : (
                <TableTh
                  key={group.label}
                  colSpan={group.fields.length}
                  scope="colgroup"
                  className={boardStyles.ruleHead}
                >
                  {group.label}
                </TableTh>
              ),
            )}
          </TableTr>
          <TableTr>
            {groups
              .filter((group) => group.fields.length > 1)
              .flatMap((group) => group.fields)
              .map((field) => (
                <TableTh
                  key={field.label}
                  className={boardStyles.ruleHead}
                  title={field.label}
                  aria-label={field.label}
                >
                  {field.short}
                </TableTh>
              ))}
          </TableTr>
        </TableThead>
        <TableTbody>
          <TableTr>
            {groups
              .flatMap((group) => group.fields)
              .map((field) => (
                <TableTd
                  key={field.label}
                  className={boardStyles.ruleValue}
                  title={field.label}
                >
                  {field.value}
                </TableTd>
              ))}
          </TableTr>
        </TableTbody>
      </Table>
    </TableScrollContainer>
  );
}
