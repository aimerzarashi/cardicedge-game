"use client";

import {
  Group,
  Stack,
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Title,
} from "@mantine/core";
import type { BoardTileElement } from "@/graphql/graphql";
import { participantRows } from "../../../match-view";
import type { MatchFrame } from "../../match-frame";
import tableStyles from "../debug-table.module.css";
import { type ParticipantStats, total } from "../state/match-stats";
import { ColorMark, ElementMark } from "../state/state-sections";

// 上げた後のレベルごとの回数（飛ばして上げたら、上げた後のレベルに数える）。列は Lv2〜Lv5（今のレベルの上限）を基本に、
// それより上に上げた記録があれば足す（デバッグのページの query は全体のルールの倍率を読まないため）
function levelColumns(stats: ParticipantStats[]): number[] {
  const seen = stats.flatMap((stat) =>
    [...stat.levelUps.keys()].map((key) => Number(key.split("→")[1])),
  );
  const top = Math.max(5, ...seen);
  return Array.from({ length: top - 1 }, (_, index) => index + 2);
}

function countTo(counts: Map<string, number>, to: string): number {
  return [...counts]
    .filter(([key]) => key.split("→")[1] === to)
    .reduce((sum, [, count]) => sum + count, 0);
}

// 変えられる属性（火・地・水・風。無・複へは変えられない）
const CHANGEABLE: BoardTileElement[] = ["FIRE", "EARTH", "WATER", "WIND"];

// デバッグのページ「成績」の表（game#135）。止めた版までの参加者ごとの回数を、目的ごとの 3 つの表に分ける（1 つにすると横に長く
// なりすぎて、名前が折り返し、右の列が画面の外に出たため。2026-11-27 オーナー）。土地のレベルアップは上げた後のレベルごと、
// 属性の変更は変えた後の属性ごとに列を分ける（内訳を 1 つのマスに文で詰めると読みにくかったため）。通行料は、払った・受け取った
// それぞれの回数・合計・1 回あたりの最小と最大。奪った・失った土地は、侵略した時点のレベルごと。侵略は、止まって手札から出したものと、クリーチャーの移動によるものに分ける
// （2026-11-27 オーナー）
export function StatsTable({
  frame,
  stats,
}: {
  frame: MatchFrame;
  stats: ParticipantStats[];
}) {
  const rows = participantRows(frame.participants, frame.currentParticipant);
  const levels = levelColumns(stats);
  // 奪った・失った土地のレベルの列（Lv1 から、レベルアップの列と同じ上限まで）
  const conquestLevels = [1, ...levels];
  const participantCell = (seat: number, piece: number) => (
    <TableTd style={{ whiteSpace: "nowrap" }}>
      <Group gap={4} wrap="nowrap">
        <ColorMark seat={seat} />
        コマ {piece}（{frame.participants[seat].avatar.name}）
      </Group>
    </TableTd>
  );
  return (
    <Stack gap="lg">
      <Stack gap={4}>
        <Title order={2} size="h4">
          領地の取り合い
        </Title>
        <TableScrollContainer minWidth={720}>
          <Table
            className={tableStyles.table}
            data-testid="match-stats"
            withTableBorder
            withColumnBorders
          >
            <TableThead>
              <TableTr>
                <TableTh rowSpan={2}>参加者</TableTh>
                <TableTh rowSpan={2}>配置</TableTh>
                <TableTh colSpan={2}>侵略（止まって）</TableTh>
                <TableTh colSpan={2}>侵略（移動で）</TableTh>
                <TableTh colSpan={2}>防衛</TableTh>
              </TableTr>
              <TableTr>
                <TableTh>成功</TableTh>
                <TableTh>失敗</TableTh>
                <TableTh>成功</TableTh>
                <TableTh>失敗</TableTh>
                <TableTh>成功</TableTh>
                <TableTh>失敗</TableTh>
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map((row) => {
                const stat = stats[row.seat];
                return (
                  <TableTr key={row.seat} data-testid="match-stats-row">
                    {participantCell(row.seat, row.piece)}
                    <TableTd>{stat?.placements ?? 0}</TableTd>
                    <TableTd>
                      {stat
                        ? stat.invasionsSucceeded - stat.moveInvasionsSucceeded
                        : 0}
                    </TableTd>
                    <TableTd>
                      {stat
                        ? stat.invasionsFailed - stat.moveInvasionsFailed
                        : 0}
                    </TableTd>
                    <TableTd>{stat?.moveInvasionsSucceeded ?? 0}</TableTd>
                    <TableTd>{stat?.moveInvasionsFailed ?? 0}</TableTd>
                    <TableTd>{stat?.defensesSucceeded ?? 0}</TableTd>
                    <TableTd>{stat?.defensesFailed ?? 0}</TableTd>
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      </Stack>

      <Stack gap={4}>
        <Title order={2} size="h4">
          奪った・失った土地のレベル
        </Title>
        <TableScrollContainer minWidth={900}>
          <Table
            className={tableStyles.table}
            data-testid="match-stats-conquests"
            withTableBorder
            withColumnBorders
          >
            <TableThead>
              <TableTr>
                <TableTh rowSpan={2}>参加者</TableTh>
                <TableTh colSpan={conquestLevels.length + 1}>奪った</TableTh>
                <TableTh colSpan={conquestLevels.length + 1}>失った</TableTh>
              </TableTr>
              <TableTr>
                <TableTh>回数</TableTh>
                {conquestLevels.map((level) => (
                  <TableTh key={level}>Lv{level}</TableTh>
                ))}
                <TableTh>回数</TableTh>
                {conquestLevels.map((level) => (
                  <TableTh key={level}>Lv{level}</TableTh>
                ))}
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map((row) => {
                const stat = stats[row.seat];
                return (
                  <TableTr key={row.seat}>
                    {participantCell(row.seat, row.piece)}
                    <TableTd fw={700}>
                      {stat ? total(stat.conqueredLevels) : 0}
                    </TableTd>
                    {conquestLevels.map((level) => (
                      <TableTd key={level}>
                        {stat?.conqueredLevels.get(String(level)) ?? 0}
                      </TableTd>
                    ))}
                    <TableTd fw={700}>
                      {stat ? total(stat.lostLevels) : 0}
                    </TableTd>
                    {conquestLevels.map((level) => (
                      <TableTd key={level}>
                        {stat?.lostLevels.get(String(level)) ?? 0}
                      </TableTd>
                    ))}
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      </Stack>

      <Stack gap={4}>
        <Title order={2} size="h4">
          土地
        </Title>
        <TableScrollContainer minWidth={900}>
          <Table
            className={tableStyles.table}
            data-testid="match-stats-lands"
            withTableBorder
            withColumnBorders
          >
            <TableThead>
              <TableTr>
                <TableTh rowSpan={2}>参加者</TableTh>
                <TableTh colSpan={levels.length + 1}>レベルアップ</TableTh>
                <TableTh colSpan={CHANGEABLE.length + 1}>属性の変更</TableTh>
              </TableTr>
              <TableTr>
                <TableTh>回数</TableTh>
                {levels.map((level) => (
                  <TableTh key={level}>Lv{level}</TableTh>
                ))}
                <TableTh>回数</TableTh>
                {CHANGEABLE.map((element) => (
                  <TableTh key={element}>
                    <ElementMark element={element} />
                  </TableTh>
                ))}
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map((row) => {
                const stat = stats[row.seat];
                return (
                  <TableTr key={row.seat}>
                    {participantCell(row.seat, row.piece)}
                    <TableTd fw={700}>
                      {stat ? total(stat.levelUps) : 0}
                    </TableTd>
                    {levels.map((level) => (
                      <TableTd key={level}>
                        {stat ? countTo(stat.levelUps, String(level)) : 0}
                      </TableTd>
                    ))}
                    <TableTd fw={700}>
                      {stat ? total(stat.elementChanges) : 0}
                    </TableTd>
                    {CHANGEABLE.map((element) => (
                      <TableTd key={element}>
                        {stat ? countTo(stat.elementChanges, element) : 0}
                      </TableTd>
                    ))}
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      </Stack>

      <Stack gap={4}>
        <Title order={2} size="h4">
          魔力
        </Title>
        <TableScrollContainer minWidth={960}>
          <Table
            className={tableStyles.table}
            data-testid="match-stats-magic"
            withTableBorder
            withColumnBorders
          >
            <TableThead>
              <TableTr>
                <TableTh rowSpan={2}>参加者</TableTh>
                <TableTh colSpan={4}>払った通行料</TableTh>
                <TableTh colSpan={4}>受け取った通行料</TableTh>
                <TableTh rowSpan={2}>領地を手放した</TableTh>
                <TableTh rowSpan={2}>枯渇</TableTh>
              </TableTr>
              <TableTr>
                <TableTh>回数</TableTh>
                <TableTh>合計</TableTh>
                <TableTh>最小</TableTh>
                <TableTh>最大</TableTh>
                <TableTh>回数</TableTh>
                <TableTh>合計</TableTh>
                <TableTh>最小</TableTh>
                <TableTh>最大</TableTh>
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map((row) => {
                const stat = stats[row.seat];
                return (
                  <TableTr key={row.seat}>
                    {participantCell(row.seat, row.piece)}
                    <TableTd>{stat?.tollsPaid ?? 0}</TableTd>
                    <TableTd>{stat?.tollPaidMagic ?? 0}</TableTd>
                    <TableTd>{stat?.tollPaidMin ?? "—"}</TableTd>
                    <TableTd>{stat?.tollPaidMax ?? "—"}</TableTd>
                    <TableTd>{stat?.tollsReceived ?? 0}</TableTd>
                    <TableTd>{stat?.tollReceivedMagic ?? 0}</TableTd>
                    <TableTd>{stat?.tollReceivedMin ?? "—"}</TableTd>
                    <TableTd>{stat?.tollReceivedMax ?? "—"}</TableTd>
                    <TableTd>{stat?.relinquishes ?? 0}</TableTd>
                    <TableTd>{stat?.depletions ?? 0}</TableTd>
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      </Stack>
    </Stack>
  );
}
