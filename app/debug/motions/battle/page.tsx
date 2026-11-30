import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { first } from "@/lib/search-params";
import { frameAtRevision } from "../../../matches/[id]/match-screen";
import { matchScreenData } from "../../../matches/[id]/match-screen-data";
import { ErrorText, PageShell, TextLink } from "../../../ui";
import { ScenarioPlayer } from "../[name]/scenario-player";
import { battleScenarios } from "../scenarios";

// 戦闘の流れの見本（デバッグ。game#152）。侵略した出来事から侵略の結果まで、戦闘を通して対戦の画面の部品で流す。?i= で記録の中の
// 侵略を選ぶ（既定は演出が一番そろった戦闘）。一覧は ?list で出す
export default async function BattleFlowPage({
  searchParams,
}: PageProps<"/debug/motions/battle">) {
  const query = await searchParams;
  const scenarios = matchDebugScreenEnabled() ? battleScenarios() : [];
  if (first(query.list) !== undefined) {
    return (
      <PageShell
        title="戦闘の流れの見本（デバッグ）"
        links={<TextLink href="/debug/motions">演出の一覧へ</TextLink>}
      >
        <ol>
          {scenarios.map((scenario, index) => (
            <li key={`${scenario.recording.name}-${scenario.target}`}>
              <TextLink href={`/debug/motions/battle?i=${index}`}>
                {scenario.label}
              </TextLink>
            </li>
          ))}
        </ol>
      </PageShell>
    );
  }
  const scenario = scenarios[Number(first(query.i) ?? 0)];
  if (!scenario) {
    return (
      <PageShell title="戦闘の流れの見本（デバッグ）">
        <ErrorText>この見本は見つかりません</ErrorText>
      </PageShell>
    );
  }
  const { match, events } = scenario.recording;
  const seat = match.participants.findIndex(
    (participant) => participant.kind === "PLAYER",
  );
  const playerId = match.participants[seat]?.playerId ?? "";
  const data = matchScreenData(match, playerId);
  const { latest, base, board, origin } = data;
  const operations = { ...data.operations, mine: false };
  const opened = frameAtRevision(scenario.from, events, latest, origin, base);
  return (
    <ScenarioPlayer
      scenario={{
        event: scenario.label,
        recording: scenario.recording.name,
        from: scenario.from,
        target: scenario.target,
        before: [],
        after: [],
        skip: null,
        until: null,
      }}
      events={events.filter((event) => event.revision <= scenario.target)}
      screen={{
        id: match.id,
        latest: opened,
        operations,
        roundLimit: match.rules.roundLimit,
        origin,
        base,
        board,
        myIndex: seat,
        roomId: null,
      }}
    />
  );
}
