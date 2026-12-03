import type {
  BoardTileElement,
  MatchAction,
  MatchScreenQuery,
  MatchUnselectableReason,
} from "@/graphql/graphql";
import { isMyTurn, isWatching } from "../match-view";
import type { MatchFrame } from "./match-frame";
import { startFrame } from "./match-screen";

// 操作は描画ではなく入力なので、再生が追いついたときの match(id) の値で出す
export type UnselectableHand = {
  handIndex: number;
  reasons: MatchUnselectableReason[];
};

export type MatchOperations = {
  mine: boolean;
  // 参加していないで見ているだけ（全員 NPC の部屋を作った人）
  watching: boolean;
  // 守る段階では番の人ではなく領地の持ち主を待つので、手札もこの人のものを出す
  awaitingParticipant: number | null;
  // 操作を待っている人が今選べる行動の種類（core の actionChoices）。どのボタンを出すかは段階でなくこれで決める
  actionChoices: MatchAction[];
  pathChoices: { x: number; y: number }[];
  // 止まれるマス（途中の分かれ道も先までたどる。止まるまでの決まりは core が持つ。core#203・core#204）
  pathStops: { x: number; y: number }[];
  // 振る前に使えるスペル（core の spellChoices）。対象のプレイヤーを選ぶスペルは選べる対象（名前つき）があり、対象ごとにボタンを出す
  spellChoices: {
    handIndex: number;
    targets: { index: number; name: string }[];
    // クリーチャーを選ぶスペルの対象（自分の領地を含む）（領地の位置とクリーチャーの名前）
    targetPositions: { x: number; y: number; name: string }[];
  }[];
  placeChoices: number[];
  invadeChoices: number[];
  itemChoices: number[];
  // アイテムの代わりに出せる手札のクリーチャー（援護。core の creatureAsItemChoices）
  creatureAsItemChoices: number[];
  // 選べない手札と理由（場面ごと。core が当たる理由をすべて返す。core#213）
  placeUnselectables: UnselectableHand[];
  invadeUnselectables: UnselectableHand[];
  spellUnselectables: UnselectableHand[];
  itemUnselectables: UnselectableHand[];
  exchangeUnselectables: (UnselectableHand & { x: number; y: number })[];
  relinquishChoices: { x: number; y: number; name: string; magic: number }[];
  levelUpChoices: {
    x: number;
    y: number;
    level: number;
    magic: number;
    name: string;
  }[];
  exchangeChoices: {
    x: number;
    y: number;
    handIndex: number;
    magic: number;
    name: string;
  }[];
  elementChangeChoices: {
    x: number;
    y: number;
    element: BoardTileElement;
    magic: number;
    name: string;
  }[];
  moveChoices: {
    x: number;
    y: number;
    to: { x: number; y: number };
    name: string;
  }[];
  rewardPacks: { key: string; name: string }[];
};

export type LoadedMatch = Extract<
  MatchScreenQuery["match"],
  { __typename: "Match" }
>;

// 開いた時点の match(id) から、再生の最初のフレームと、再生が追いついたときに出す操作の元を作る。
// 対戦の画面とデバッグのページ（状態・成績）で同じものを使う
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
  const operations: MatchOperations = {
    mine: isMyTurn(match.participants, match.awaitingParticipant, playerId),
    watching: isWatching(match.participants, playerId),
    awaitingParticipant: match.awaitingParticipant ?? null,
    actionChoices: match.actionChoices,
    invadeChoices: match.invadeChoices,
    itemChoices: match.itemChoices,
    creatureAsItemChoices: match.creatureAsItemChoices,
    placeUnselectables: match.placeUnselectables,
    invadeUnselectables: match.invadeUnselectables,
    spellUnselectables: match.spellUnselectables,
    itemUnselectables: match.itemUnselectables,
    exchangeUnselectables: match.exchangeUnselectables.map(
      ({ position, ...rest }) => ({ ...rest, ...position }),
    ),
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
