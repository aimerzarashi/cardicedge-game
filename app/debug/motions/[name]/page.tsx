import { matchDebugScreenEnabled } from "@/lib/match-debug";
import { first } from "@/lib/search-params";
import { frameAtRevision } from "../../../matches/[id]/match-screen";
import { matchScreenData } from "../../../matches/[id]/match-screen-data";
import {
  battlePartMotion,
  boardPartMotion,
  eventMotion,
} from "../../../matches/[id]/motion-catalog";
import { ErrorText, PageShell } from "../../../ui";
import { effectScenarioFor, scenarioFor } from "../scenarios";
import { ScenarioPlayer } from "./scenario-player";

// 演出の見本を、対戦の画面の部品でそのまま再生する（デバッグ。プロトタイプ。game#152）。URL はイベントの種類。記録の中で、その
// 種類が最初に出た 1 つ前の状態で開き、落ち着かせてから見たいイベント 1 つだけをふだんの速さで見せる。
// core にも対戦の記録の DB にも頼らない
export default async function ScenarioPage({
  params,
  searchParams,
}: PageProps<"/debug/motions/[name]">) {
  const { name } = await params;
  // 効果の表から開いたときは、その効果が発動した場面にする（?effect=効果の種類&card=カードの種類）
  const query = await searchParams;
  const effect = first(query.effect);
  const card = first(query.card);
  // 盤面の段だけの行（motion-catalog.ts の BOARD_PARTS）から開いたときは、当てた後の段をその名前の段まで済ませて始める
  const skip = first(query.skip);
  const boardPart = skip ? boardPartMotion(name) : null;
  // 戦闘の行から開いたときは、当てた後の段を結果の札で止める（motion-catalog.ts の battlePartMotion）
  const battlePart = first(query.until) ? battlePartMotion(name) : null;
  const scenario = !matchDebugScreenEnabled()
    ? null
    : effect
      ? effectScenarioFor(name, effect, card ?? "")
      : scenarioFor(name);
  if (!scenario) {
    return (
      <PageShell title="演出の見本（デバッグ）">
        <ErrorText>この見本は見つかりません</ErrorText>
      </PageShell>
    );
  }
  const { match, events } = scenario.recording;
  // プレイヤーが参加した記録はプレイヤーの席から見る（自分のアイテムの選びは本人にしか中身が届かないため）。全員 NPC の記録は
  // 見ている人として描く。操作は出さない（見本の後の状態は持っていないため）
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
        event: scenario.event,
        recording: scenario.recording.name,
        from: scenario.from,
        target: scenario.target,
        // 一覧と同じ、そのイベントの段（ふつうの速さ）
        before: (boardPart ?? battlePart ?? eventMotion(scenario.event)).before,
        after: (boardPart ?? battlePart ?? eventMotion(scenario.event)).after,
        skip: boardPart?.skip ?? null,
        until: battlePart?.until ?? null,
      }}
      // 開いた版までは履歴として、その後は見たいイベントまでを届いたものとして渡す（ふだん開いたときと同じ）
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
