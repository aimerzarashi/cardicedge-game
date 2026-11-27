import type { MatchDebugQuery } from "@/graphql/graphql";
import { isMyTurn, isWatching } from "../match-view";
import type { MatchFrame } from "./debug/match-frame";
import type { MatchPlayerOperations } from "./debug/match-player";
import { startFrame } from "./match-screen";

export type LoadedMatch = Extract<
  MatchDebugQuery["match"],
  { __typename: "Match" }
>;

// 開いた時点の match(id) から、再生の最初のフレームと、再生が追いついたときに出す操作の元を作る。
// デバッグの画面と対戦の画面（game#117）で同じものを使う
export function matchScreenData(match: LoadedMatch, playerId: string) {
  const latest: MatchFrame = {
    revision: match.revision,
    round: match.round,
    phase: match.phase,
    dice: match.dice ?? null,
    // 開いた時点の 1 個ずつの目は返らないので、合計だけを出す
    diceFaces: [],
    remainingSteps: match.remainingSteps,
    currentParticipant: match.currentParticipant ?? null,
    participants: match.participants.map((participant) => ({
      ...participant,
      lastingSpellEffect: participant.lastingSpellEffect ?? null,
    })),
    territories: match.territories,
    invasion: match.invasion ?? null,
    // 戦闘は 1 回の操作の中で終わるので、開いた時点の状態には無い
    battle: null,
    lands: match.lands,
    outcome: match.outcome ?? null,
  };
  const operations: MatchPlayerOperations = {
    mine: isMyTurn(match.participants, match.awaitingParticipant, playerId),
    watching: isWatching(match.participants, playerId),
    awaitingParticipant: match.awaitingParticipant ?? null,
    actionChoices: match.actionChoices,
    invadeChoices: match.invadeChoices,
    itemChoices: match.itemChoices,
    creatureAsItemChoices: match.creatureAsItemChoices,
    pathChoices: match.pathChoices,
    pathStops: match.pathStops,
    spellChoices: match.spellChoices.map((choice) => ({
      handIndex: choice.handIndex,
      targets: choice.targets.map((target) => ({
        index: target,
        name: match.participants[target]?.avatar.name ?? "",
      })),
      targetPositions: choice.targetPositions.map((position) => ({
        ...position,
        name:
          match.territories.find(
            (territory) =>
              territory.position.x === position.x &&
              territory.position.y === position.y,
          )?.creature.card.name ?? "",
      })),
    })),
    placeChoices: match.placeChoices,
    relinquishChoices: match.relinquishChoices.map((position) => {
      const territory = match.territories.find(
        (candidate) =>
          candidate.position.x === position.x &&
          candidate.position.y === position.y,
      );
      return {
        ...position,
        name: territory?.creature.card.name ?? "",
        magic: territory?.relinquishMagic ?? 0,
      };
    }),
    levelUpChoices: match.levelUpChoices.map((choice) => ({
      x: choice.position.x,
      y: choice.position.y,
      level: choice.level,
      magic: choice.magic,
      name:
        match.territories.find(
          (candidate) =>
            candidate.position.x === choice.position.x &&
            candidate.position.y === choice.position.y,
        )?.creature.card.name ?? "",
    })),
    exchangeChoices: match.exchangeChoices.map((choice) => ({
      x: choice.position.x,
      y: choice.position.y,
      handIndex: choice.handIndex,
      magic: choice.magic,
      name:
        match.territories.find(
          (candidate) =>
            candidate.position.x === choice.position.x &&
            candidate.position.y === choice.position.y,
        )?.creature.card.name ?? "",
    })),
    elementChangeChoices: match.elementChangeChoices.map((choice) => ({
      x: choice.position.x,
      y: choice.position.y,
      element: choice.element,
      magic: choice.magic,
      name:
        match.territories.find(
          (candidate) =>
            candidate.position.x === choice.position.x &&
            candidate.position.y === choice.position.y,
        )?.creature.card.name ?? "",
    })),
    moveChoices: match.moveChoices.map((choice) => ({
      x: choice.from.x,
      y: choice.from.y,
      to: choice.to,
      name:
        match.territories.find(
          (candidate) =>
            candidate.position.x === choice.from.x &&
            candidate.position.y === choice.from.y,
        )?.creature.card.name ?? "",
    })),
    rewardPacks: match.rewardPacks,
  };
  const base = match.board.tiles.find((tile) => tile.__typename === "BaseTile");
  const basePosition = { x: base?.x ?? 0, y: base?.y ?? 0 };

  return {
    latest,
    operations,
    base: basePosition,
    board: {
      width: match.board.width,
      height: match.board.height,
      tiles: match.board.tiles,
      pairs: match.board.pairs,
    },
    // 対戦が始まった時点のフレーム（始まりから再生するときと、デバッグで開いた時点より前の版へ飛ぶときの起点）
    origin: startFrame(
      latest,
      basePosition,
      match.rules.startingMagic,
      match.board.tiles,
    ),
  };
}
