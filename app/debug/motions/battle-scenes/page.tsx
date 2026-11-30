import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { first } from "@/lib/search-params";
import type { BattleCards } from "../../../matches/[id]/battle-stage-view";
import {
  battleOnView,
  battleScene,
  type MatchFrame,
  type PlayEvent,
} from "../../../matches/[id]/match-frame";
import { frameAtRevision } from "../../../matches/[id]/match-screen";
import { matchScreenData } from "../../../matches/[id]/match-screen-data";
import { ErrorText, PageShell, TextLink } from "../../../ui";
import { battleScenarios } from "../scenarios";
import { type BattleScenePart, BattleScenesView } from "./battle-scenes-view";

// 戦闘の場面ごとの見本（デバッグ。game#152）。戦闘の流れの見本の既定の戦闘を、場面ごとに止めた絵で並べ、傾き・深さ・大きさ等を
// その場で変えて見比べる（2026-11-30 オーナー「戦闘の中の一つ一つのシーンに分解して調整できる画面」）。動きは /debug/motions/battle で見る。
// ?i= で戦闘の流れの見本と同じ番号の戦闘を選ぶ
export default async function BattleScenesPage({
  searchParams,
}: PageProps<"/debug/motions/battle-scenes">) {
  const index = Number(first((await searchParams).i) ?? 0);
  const scenario = matchDebugScreenEnabled()
    ? battleScenarios()[index]
    : undefined;
  if (!scenario) {
    return (
      <PageShell title="戦闘の場面（デバッグ）">
        <ErrorText>この見本は見つかりません</ErrorText>
      </PageShell>
    );
  }
  const { match, events } = scenario.recording;
  const seat = match.participants.findIndex(
    (participant) => participant.kind === "PLAYER",
  );
  const data = matchScreenData(match, match.participants[seat]?.playerId ?? "");
  const frameAt = (revision: number) =>
    frameAtRevision(revision, events, data.latest, data.origin, data.base);
  const battleEvents = events.filter(
    (event) =>
      event.revision > scenario.from && event.revision <= scenario.target,
  );
  const find = (test: (event: PlayEvent) => boolean) => battleEvents.find(test);
  const started = find(
    (event) => event.__typename === "MatchBattleStartedEvent",
  );
  const strikes = battleEvents.filter(
    (event) => event.__typename === "MatchCreatureStruckEvent",
  );
  const effectOf = (side: "ATTACKER" | "DEFENDER") =>
    find(
      (event) =>
        event.__typename.endsWith("EffectActivatedEvent") &&
        event.side === side,
    );
  const firstDefender = find(
    (event) =>
      (event.__typename.endsWith("EffectActivatedEvent") &&
        event.side === "DEFENDER") ||
      event.__typename === "MatchCreatureStruckEvent",
  );
  const cardsOf = (frame: MatchFrame): BattleCards | null => {
    const invasion = frame.invasion;
    if (!invasion) return null;
    const defending = frame.territories.find(
      (territory) =>
        territory.position.x === invasion.position.x &&
        territory.position.y === invasion.position.y,
    );
    const attackerSeat = frame.currentParticipant ?? 0;
    const defenderSeat = defending?.owner ?? 0;
    return {
      attacker: invasion.card,
      defender: defending?.creature.card ?? null,
      attackerSeat,
      defenderSeat,
      attackerOwner: frame.participants[attackerSeat]?.avatar.name ?? "",
      defenderOwner: frame.participants[defenderSeat]?.avatar.name ?? "",
      attackerItem: started?.attackerItem ?? null,
      defenderItem: started?.defenderItem ?? null,
    };
  };
  // 戦う 2 枚のカードは侵略の間だけフレームにあるので、結果の場面は最後の攻撃の時点のカードを使う
  const cards = cardsOf(frameAt((strikes.at(-1) ?? started)?.revision ?? 0));
  const part = (
    title: string,
    revision: number | undefined,
    extra: Partial<BattleScenePart> = {},
  ): BattleScenePart[] => {
    if (revision === undefined || !cards) return [];
    const frame = frameAt(revision);
    const battle = battleOnView(frame);
    const scene = battleScene(frame);
    if (!battle || !scene) return [];
    const choosing = scene === "attackerItem" || scene === "defenderItem";
    const chooser = choosing
      ? scene === "attackerItem"
        ? cards.attackerSeat
        : cards.defenderSeat
      : null;
    const plateOf = (seat: number) => ({
      seat,
      name: frame.participants[seat]?.avatar.name ?? "",
      totalMagic: frame.participants[seat]?.totalMagic ?? 0,
    });
    return [
      {
        title,
        revision,
        battle,
        scene,
        cards,
        prelude: null,
        striker: null,
        revealingDefender: false,
        mode: choosing
          ? "choose"
          : extra.prelude === "merge"
            ? "merge"
            : battle.strikes > 0 ||
                battle.result !== null ||
                extra.prelude === "close" ||
                extra.striker
              ? "strike"
              : "items",
        plates: [plateOf(cards.attackerSeat), plateOf(cards.defenderSeat)],
        hand: chooser === null ? [] : (frame.participants[chooser]?.hand ?? []),
        ...extra,
      },
    ];
  };
  const scenes: BattleScenePart[] = [
    ...part("選ぶ", started ? started.revision - 1 : undefined),
    ...part("戦闘開始（攻める側のアイテムを返す）", started?.revision),
    ...part("攻める側に効果", effectOf("ATTACKER")?.revision),
    ...part(
      "守る側のアイテムを返す",
      firstDefender ? firstDefender.revision - 1 : undefined,
      { revealingDefender: true },
    ),
    ...part("守る側に効果", effectOf("DEFENDER")?.revision),
    ...part(
      "片付け（アイテムをクリーチャーの裏へ）",
      strikes[0] ? strikes[0].revision - 1 : undefined,
      { prelude: "merge" },
    ),
    ...strikes.flatMap((strike, index) =>
      part(
        `${strike.striker === "DEFENDER" ? "守る側" : "攻める側"}の攻撃（${index + 1} 回目）`,
        strike.revision - 1,
        {
          prelude: index === 0 ? "close" : null,
          striker: strike.striker ?? null,
        },
      ),
    ),
    ...part("結果", scenario.target),
  ];
  return (
    <PageShell
      title="戦闘の場面（デバッグ）"
      links={
        <TextLink href="/debug/motions/battle">戦闘の流れの見本へ</TextLink>
      }
      size="xl"
    >
      <BattleScenesView scenario={scenario.label} scenes={scenes} />
    </PageShell>
  );
}
