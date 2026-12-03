// デバッグのページ「状態」の成績（game#135）。止めた版までの出来事を、対戦が始まった時点のフレームから順に当てながら、参加者ごとに
// 数える（2026-11-27 オーナー）。侵略の出来事は攻めた人しか持たず、属性を変えた出来事は変えた後の属性しか持たないので、守った人と
// 変える前の属性・レベルは、その出来事を当てる直前のフレームから取る
import type { BoardTileElement } from "@/graphql/graphql";
import {
  applyEvent,
  landLevelAt,
  type MatchFrame,
  type PlayEvent,
} from "../../match-frame.ts";

export type ParticipantStats = {
  // クリーチャーを配置した回数
  placements: number;
  invasionsSucceeded: number;
  invasionsFailed: number;
  // そのうち、クリーチャーの移動で侵略した回数（止まって手札から出した侵略は、全体から引いた残り）
  moveInvasionsSucceeded: number;
  moveInvasionsFailed: number;
  defensesSucceeded: number;
  defensesFailed: number;
  // 侵略に成功したときの土地のレベルごとの回数（奪った人と、失った持ち主。侵略した時点のレベル。キーはレベル）
  conqueredLevels: Map<string, number>;
  lostLevels: Map<string, number>;
  // 上げる前のレベル → 上げた後のレベルごとの回数（例: "1→3"）
  levelUps: Map<string, number>;
  // 変える前の属性 → 変えた後の属性ごとの回数（例: "WATER→FIRE"）
  elementChanges: Map<string, number>;
  // 通行料を払った回数と額、受け取った回数と額（受け取るのは領地の持ち主）
  tollsPaid: number;
  tollPaidMagic: number;
  tollsReceived: number;
  tollReceivedMagic: number;
  // 1 回あたりの最小と最大（払っていない・受け取っていなければ null）
  tollPaidMin: number | null;
  tollPaidMax: number | null;
  tollReceivedMin: number | null;
  tollReceivedMax: number | null;
  // 魔力が足りずに領地を手放した回数と、魔力が枯渇して拠点に戻された回数
  relinquishes: number;
  depletions: number;
};

function emptyStats(): ParticipantStats {
  return {
    placements: 0,
    invasionsSucceeded: 0,
    invasionsFailed: 0,
    moveInvasionsSucceeded: 0,
    moveInvasionsFailed: 0,
    defensesSucceeded: 0,
    defensesFailed: 0,
    conqueredLevels: new Map(),
    lostLevels: new Map(),
    levelUps: new Map(),
    elementChanges: new Map(),
    tollsPaid: 0,
    tollPaidMagic: 0,
    tollsReceived: 0,
    tollReceivedMagic: 0,
    tollPaidMin: null,
    tollPaidMax: null,
    tollReceivedMin: null,
    tollReceivedMax: null,
    relinquishes: 0,
    depletions: 0,
  };
}

function increment(counts: Map<string, number>, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

export function elementChangeKey(
  from: BoardTileElement,
  to: BoardTileElement,
): string {
  return `${from}→${to}`;
}

// 参加者の席の順に、止めた版（revision）までの成績を返す
export function matchStatsAt(
  events: PlayEvent[],
  origin: MatchFrame,
  base: { x: number; y: number },
  revision: number,
): ParticipantStats[] {
  const stats = origin.participants.map(() => emptyStats());
  const ordered = events
    .filter((event) => event.revision > origin.revision)
    .filter((event) => event.revision <= revision)
    .sort((a, b) => a.revision - b.revision);
  // 侵略してから結果が出るまでの、攻めた人と守る人（守る人は侵略した時点の領地の持ち主）
  let invasion: {
    attacker: number;
    defender: number;
    level: number;
    byMove: boolean;
  } | null = null;
  let frame = origin;
  for (const event of ordered) {
    const seat = event.participant ?? 0;
    const at = event.position;
    switch (event.__typename) {
      case "MatchTerritoryInvadedEvent":
      case "MatchTerritoryInvadedByMoveEvent": {
        const defender = frame.territories.find(
          (territory) =>
            at !== undefined &&
            territory.position.x === at.x &&
            territory.position.y === at.y,
        )?.owner;
        invasion =
          defender === undefined || at === undefined
            ? null
            : {
                attacker: seat,
                defender,
                level: landLevelAt(frame, at),
                byMove: event.__typename === "MatchTerritoryInvadedByMoveEvent",
              };
        break;
      }
      case "MatchInvasionSucceededEvent":
        if (invasion) {
          stats[invasion.attacker].invasionsSucceeded++;
          if (invasion.byMove)
            stats[invasion.attacker].moveInvasionsSucceeded++;
          stats[invasion.defender].defensesFailed++;
          increment(
            stats[invasion.attacker].conqueredLevels,
            String(invasion.level),
          );
          increment(
            stats[invasion.defender].lostLevels,
            String(invasion.level),
          );
        }
        invasion = null;
        break;
      case "MatchInvasionFailedEvent":
        if (invasion) {
          stats[invasion.attacker].invasionsFailed++;
          if (invasion.byMove) stats[invasion.attacker].moveInvasionsFailed++;
          stats[invasion.defender].defensesSucceeded++;
        }
        invasion = null;
        break;
      case "MatchCreaturePlacedEvent":
        stats[seat].placements++;
        break;
      case "MatchTollPaidEvent": {
        const magic = event.magic ?? 0;
        const payer = stats[seat];
        payer.tollsPaid++;
        payer.tollPaidMagic += magic;
        payer.tollPaidMin = Math.min(payer.tollPaidMin ?? magic, magic);
        payer.tollPaidMax = Math.max(payer.tollPaidMax ?? magic, magic);
        const owner = stats[event.owner ?? 0];
        owner.tollsReceived++;
        owner.tollReceivedMagic += magic;
        owner.tollReceivedMin = Math.min(owner.tollReceivedMin ?? magic, magic);
        owner.tollReceivedMax = Math.max(owner.tollReceivedMax ?? magic, magic);
        break;
      }
      case "MatchTerritoryRelinquishedEvent":
        stats[seat].relinquishes++;
        break;
      case "MatchMagicDepletedEvent":
        stats[seat].depletions++;
        break;
      case "MatchLandLeveledUpEvent":
        if (at && event.level !== undefined) {
          increment(
            stats[seat].levelUps,
            `${landLevelAt(frame, at)}→${event.level}`,
          );
        }
        break;
      case "MatchLandElementChangedEvent": {
        const before = frame.lands.find(
          (land) =>
            at !== undefined &&
            land.position.x === at.x &&
            land.position.y === at.y,
        )?.element;
        if (before && event.element) {
          increment(
            stats[seat].elementChanges,
            elementChangeKey(before, event.element),
          );
        }
        break;
      }
    }
    frame = applyEvent(frame, event, base);
  }
  return stats;
}

// 内訳の回数の合計
export function total(counts: Map<string, number>): number {
  return [...counts.values()].reduce((sum, count) => sum + count, 0);
}
