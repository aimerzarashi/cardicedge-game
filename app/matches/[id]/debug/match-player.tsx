"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useState } from "react";
import type { BoardTileElement, MatchAction } from "@/graphql/graphql";
import { BoardGrid } from "../../../boards/board-grid";
import { ELEMENT_LABELS } from "../../../boards/board-layout";
import { participantColor } from "../../../boards/board-paint";
import {
  effectsLabel,
  effectView,
  elementsLabel,
  ITEM_CATEGORY_LABELS,
  itemRestrictionsLabel,
  lastingSpellEffectLabel,
  MATCH_END_REASON_LABELS,
  MATCH_PHASE_LABELS,
  MATCH_PHASE_NOT_WAITING,
  MATCH_REVIEW_MESSAGES,
  placementRestrictionsLabel,
  RARITY_LABELS,
  SEAT_KIND_LABELS,
  spellEffectLabel,
} from "../../../messages";
import { chainChangesOf, eventLine } from "../../match-events";
import {
  currentTurnText,
  landLevelMarks,
  participantPieces,
  participantRows,
  reviewRows,
  roundText,
  territoryMarks,
  tilesWithLands,
  winnerNames,
} from "../../match-view";
import {
  attackMatchTerritory,
  changeMatchLandElement,
  chooseMatchPath,
  chooseMatchRewardPack,
  defendMatchTerritory,
  discardMatchCard,
  drawMatchCard,
  endMatchTurn,
  exchangeMatchCreature,
  invadeMatchTerritory,
  levelUpMatchLand,
  moveMatchCreature,
  payMatchToll,
  placeMatchCreature,
  relinquishMatchTerritory,
  rollMatchDice,
  useMatchCreatureAsItem,
  useMatchSpell,
} from "../actions";
import { MatchActionAccepted } from "../match-action";
import { MatchActionButton } from "../match-action-button";
import { useMatchPlayback } from "../use-match-playback";
import { BattleView } from "./battle-view";
import { type FrameCard, landLevelAt, type MatchFrame } from "./match-frame";
import {
  choicesAt,
  previewedTiles,
  type StopSelection,
  selectableTerritories,
  selectTile,
  stopButtons,
  type TerritoryCommand,
  territoryCommandPositions,
  territoryCommandsAt,
} from "./stop-selection";

const COLUMNS_STYLE = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 36rem), 1fr))",
  gap: "1rem",
  alignItems: "start",
} as const;
const ROW_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "0.25rem 1rem",
  margin: "0 0 0.5rem",
} as const;
const LIST_STYLE = { margin: 0, padding: 0, listStyle: "none" } as const;
const STATS_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.25rem 1rem",
  margin: 0,
} as const;
const PAIR_STYLE = { display: "flex", gap: "0.25rem" } as const;
const HAND_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.25rem 0.75rem",
  listStyle: "none",
  margin: 0,
  padding: 0,
} as const;

// 盤面の枠・コマの番号と同じ色の印（色の意味は隣の文字でもわかるので、読み上げない）
function ParticipantColorMark({ seat }: { seat: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: "0.8em",
        height: "0.8em",
        marginRight: "0.3em",
        border: "1px solid #10182b",
        background: participantColor(seat),
      }}
    />
  );
}

// 操作は描画ではなく入力なので、再生が追いついたときの match(id) の値で出す
export type MatchPlayerOperations = {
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

// 攻める側も守る側も同じ形で選ぶ。援護を持つクリーチャーなら、アイテムの代わりに手札のクリーチャーも出せる（別の操作。core#114）
function ItemOperations({
  action,
  actionProps,
  hand,
  itemChoices,
  creatureAsItemChoices,
  withItem,
  withoutItem,
  verb,
}: {
  action: ComponentProps<typeof MatchActionButton>["action"];
  actionProps: { id: string; revision: number };
  hand: FrameCard[];
  itemChoices: number[];
  creatureAsItemChoices: number[];
  // アイテムを出す・援護・出さないを、それぞれ core の actionChoices にあるときだけ出す
  withItem: boolean;
  withoutItem: boolean;
  verb: string;
}) {
  return (
    <>
      {(withItem ? itemChoices : []).map((itemHandIndex) => (
        <MatchActionButton
          key={itemHandIndex}
          action={action}
          values={{ itemHandIndex }}
          {...actionProps}
        >
          {hand[itemHandIndex]?.name ?? ""}を出して{verb}
        </MatchActionButton>
      ))}
      {creatureAsItemChoices.map((handIndex) => (
        <MatchActionButton
          key={`creature-${handIndex}`}
          action={useMatchCreatureAsItem}
          values={{ handIndex }}
          {...actionProps}
        >
          {hand[handIndex]?.name ?? ""}を援護に出して{verb}
        </MatchActionButton>
      ))}
      {withoutItem && (
        <MatchActionButton action={action} {...actionProps}>
          アイテムを出さずに{verb}
        </MatchActionButton>
      )}
    </>
  );
}

type Position = { x: number; y: number };

const TERRITORY_COMMAND_LABELS: Record<TerritoryCommand, string> = {
  levelUp: "土地レベルアップ",
  exchange: "クリーチャー交換",
  elementChange: "土地の属性変更",
  move: "クリーチャー移動",
};

// 選択肢にフォーカス（マウスが当たる・キーボードで移る）が当たっている間、その行動の対象のマスを盤面の印で見せる。
// 止まった直後から印を付けないのは、盤面がいつも印で埋まって見づらくなるため（game#76。2026-11-11 オーナー）
function Previewing({
  tiles,
  onPreview,
  children,
}: {
  tiles: Position[];
  onPreview: (tiles: Position[] | null) => void;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 印を見せるだけで、操作は中のボタンが受ける（フォーカスも中のボタンから伝わる）
    <span
      onMouseEnter={() => onPreview(tiles)}
      onMouseLeave={() => onPreview(null)}
      onFocus={() => onPreview(tiles)}
      onBlur={() => onPreview(null)}
    >
      {children}
    </span>
  );
}

// 止まった後の選択。1 つ目で何をするかを選び（配置・侵略・通行料を払う・領地コマンド・ターンを終える の順。2026-11-11 オーナー）、領地コマンドは盤面で領地を選んでから、その領地で使える領地コマンド → 手札・レベル・属性・行き先を
// 選ぶ（領地しだいで使えるものが違うため。game#76）。選べないものは出さない（2026-11-09 オーナー）
function StopOperations({
  actionProps,
  hand,
  operations,
  stopped,
  selection,
  onSelect,
  onPreview,
  targetsOnScreen,
}: {
  actionProps: { id: string; revision: number };
  hand: FrameCard[];
  operations: MatchPlayerOperations;
  // 止まったマス（配置・侵略・通行料の対象）
  stopped: Position;
  selection: StopSelection | null;
  onSelect: (selection: StopSelection | null) => void;
  onPreview: (tiles: Position[] | null) => void;
  // 配置・侵略・領地コマンドは画面の上（手札・盤面）で選ぶので並べない（対戦の画面。game#127）
  targetsOnScreen: boolean;
}) {
  const back = (
    <button type="button" onClick={() => onSelect(null)}>
      選び直す
    </button>
  );
  // スペルの選びかけは振る段階のもので、止まった後には残らない（版が進むと捨てる）が、型の上では来うるので何も選んでいない扱いにする
  if (selection === null || selection.command === "spell") {
    // 押したボタンは消えてマウスが離れたことが届かないので、選ぶときに印の見せ方も消す
    const choose = (next: StopSelection) => {
      onPreview(null);
      onSelect(next);
    };
    const territories = territoryCommandPositions(operations);
    const buttons = stopButtons(operations.actionChoices).filter(
      (button) =>
        !targetsOnScreen ||
        (button !== "place" && button !== "invade" && button !== "territory"),
    );
    return (
      <>
        {buttons.includes("place") && (
          <Previewing tiles={[stopped]} onPreview={onPreview}>
            <button type="button" onClick={() => choose({ command: "place" })}>
              配置
            </button>
          </Previewing>
        )}
        {buttons.includes("invade") && (
          <Previewing tiles={[stopped]} onPreview={onPreview}>
            <button type="button" onClick={() => choose({ command: "invade" })}>
              侵略
            </button>
          </Previewing>
        )}
        {buttons.includes("payToll") && (
          <Previewing tiles={[stopped]} onPreview={onPreview}>
            <MatchActionButton action={payMatchToll} {...actionProps}>
              通行料を払う
            </MatchActionButton>
          </Previewing>
        )}
        {buttons.includes("territory") && (
          <Previewing tiles={territories} onPreview={onPreview}>
            <button
              type="button"
              onClick={() =>
                choose({
                  command: "territory",
                  position: null,
                  action: null,
                  to: null,
                })
              }
            >
              領地コマンド
            </button>
          </Previewing>
        )}
        {buttons.includes("endTurn") && (
          // ターンを終えるには対象のマスが無いので、印を付けない
          <MatchActionButton action={endMatchTurn} {...actionProps}>
            ターンを終える
          </MatchActionButton>
        )}
      </>
    );
  }
  if (selection.command === "place") {
    return (
      <>
        {operations.placeChoices.map((handIndex) => (
          <MatchActionButton
            key={handIndex}
            action={placeMatchCreature}
            values={{ handIndex }}
            {...actionProps}
          >
            {hand[handIndex]?.name ?? ""}を配置する
          </MatchActionButton>
        ))}
        {back}
      </>
    );
  }
  if (selection.command === "invade") {
    return (
      <>
        {operations.invadeChoices.map((handIndex) => (
          <MatchActionButton
            key={handIndex}
            action={invadeMatchTerritory}
            values={{ handIndex }}
            {...actionProps}
          >
            {hand[handIndex]?.name ?? ""}で侵略する
          </MatchActionButton>
        ))}
        {back}
      </>
    );
  }
  const { position, action } = selection;
  if (position === null) {
    return (
      <>
        <span data-testid="territory-command-prompt">
          盤面の印の付いた領地を選んでください
        </span>
        {back}
      </>
    );
  }
  if (action === null) {
    return (
      <>
        <span>
          ({position.x}, {position.y}) の領地で
        </span>
        {territoryCommandsAt(operations, position).map((command) => (
          <button
            key={command}
            type="button"
            onClick={() => onSelect({ ...selection, action: command })}
          >
            {TERRITORY_COMMAND_LABELS[command]}
          </button>
        ))}
        {back}
      </>
    );
  }
  if (action === "move") {
    const { to } = selection;
    const choice = operations.moveChoices.find(
      (candidate) =>
        candidate.x === position.x &&
        candidate.y === position.y &&
        candidate.to.x === to?.x &&
        candidate.to.y === to?.y,
    );
    if (to === null || choice === undefined) {
      return (
        <>
          <span data-testid="territory-command-prompt">
            盤面の印の付いた行き先を選んでください
          </span>
          {back}
        </>
      );
    }
    return (
      <>
        <MatchActionButton
          action={moveMatchCreature}
          values={{
            fromX: choice.x,
            fromY: choice.y,
            toX: choice.to.x,
            toY: choice.to.y,
          }}
          {...actionProps}
        >
          {choice.name}を ({choice.to.x}, {choice.to.y}) へ動かす
        </MatchActionButton>
        {back}
      </>
    );
  }
  if (action === "elementChange") {
    return (
      <>
        {choicesAt(operations.elementChangeChoices, position).map((choice) => (
          <MatchActionButton
            key={choice.element}
            action={changeMatchLandElement}
            values={{ x: choice.x, y: choice.y, element: choice.element }}
            {...actionProps}
          >
            {choice.name}の土地を{ELEMENT_LABELS[choice.element]}
            属性にする（魔力 -{choice.magic}）
          </MatchActionButton>
        ))}
        {back}
      </>
    );
  }
  if (action === "levelUp") {
    return (
      <>
        {choicesAt(operations.levelUpChoices, position).map((choice) => (
          <MatchActionButton
            key={choice.level}
            action={levelUpMatchLand}
            values={{ x: choice.x, y: choice.y, level: choice.level }}
            {...actionProps}
          >
            {choice.name}の土地をレベル {choice.level} にする（魔力 -
            {choice.magic}）
          </MatchActionButton>
        ))}
        {back}
      </>
    );
  }
  return (
    <>
      {choicesAt(operations.exchangeChoices, position).map((choice) => (
        <MatchActionButton
          key={choice.handIndex}
          action={exchangeMatchCreature}
          values={{ x: choice.x, y: choice.y, handIndex: choice.handIndex }}
          {...actionProps}
        >
          {choice.name}を{hand[choice.handIndex]?.name ?? ""}と交換する（魔力 -
          {choice.magic}）
        </MatchActionButton>
      ))}
      {back}
    </>
  );
}

// 振る前に使えるスペル。対象の要るスペルは、スペルを選んでから対象を選ぶ 2 段にする（2026-11-10 オーナー）。
// クリーチャーが対象のものは、領地コマンドと同じく盤面で印の付いた領地を押して選ぶ（2026-11-11 オーナー）
function SpellOperations({
  choices,
  hand,
  actionProps,
  selection,
  onSelect,
}: {
  choices: MatchPlayerOperations["spellChoices"];
  hand: FrameCard[];
  actionProps: { id: string; revision: number };
  selection: StopSelection | null;
  onSelect: (selection: StopSelection | null) => void;
}) {
  const chosen = selection?.command === "spell" ? selection : null;
  const choice = choices.find(
    (candidate) => candidate.handIndex === chosen?.handIndex,
  );
  if (chosen && choice) {
    const cancel = (
      <button type="button" onClick={() => onSelect(null)}>
        やめる
      </button>
    );
    const { position } = chosen;
    if (choice.targetPositions.length > 0 && position === null) {
      return (
        <>
          <span data-testid="spell-target-prompt">
            {hand[choice.handIndex]?.name}
            を使うクリーチャーを、盤面の印の付いた領地から選んでください
          </span>
          {cancel}
        </>
      );
    }
    const target =
      position === null
        ? undefined
        : choicesAt(choice.targetPositions, position)[0];
    return (
      <>
        <span>{hand[choice.handIndex]?.name}を誰に使いますか</span>
        {choice.targets.map((player) => (
          <MatchActionButton
            key={player.index}
            action={useMatchSpell}
            values={{ handIndex: choice.handIndex, target: player.index }}
            {...actionProps}
          >
            {player.name}に使う
          </MatchActionButton>
        ))}
        {target && (
          <MatchActionButton
            action={useMatchSpell}
            values={{
              handIndex: choice.handIndex,
              targetX: target.x,
              targetY: target.y,
            }}
            {...actionProps}
          >
            ({target.x}, {target.y}) の{target.name}に使う
          </MatchActionButton>
        )}
        {cancel}
      </>
    );
  }
  return choices.map(({ handIndex, targets, targetPositions }) =>
    targets.length === 0 && targetPositions.length === 0 ? (
      <MatchActionButton
        key={handIndex}
        action={useMatchSpell}
        values={{ handIndex }}
        {...actionProps}
      >
        {hand[handIndex]?.name}を使う
      </MatchActionButton>
    ) : (
      <button
        key={handIndex}
        type="button"
        onClick={() =>
          onSelect({ command: "spell", handIndex, position: null })
        }
      >
        {hand[handIndex]?.name}を使う
      </button>
    ),
  );
}

export function Operations({
  id,
  latest,
  operations,
  connected,
  selection,
  onSelect,
  stopped,
  onPreview,
  targetsOnScreen = false,
}: {
  id: string;
  latest: MatchFrame;
  operations: MatchPlayerOperations;
  connected: boolean;
  selection: StopSelection | null;
  onSelect: (selection: StopSelection | null) => void;
  stopped: Position;
  onPreview: (tiles: Position[] | null) => void;
  // 対戦の画面は、マス・手札を対象にする操作を画面の上で押して選ぶので、その選択肢をここに並べない（game#127）。
  // デバッグの画面は文字のボタンで選ぶまま
  targetsOnScreen?: boolean;
}) {
  const actionProps = { id, revision: latest.revision };
  const actions = operations.actionChoices;
  // 援護は攻める・守るのどちらでも同じ種類なので、一覧にあるときだけ選択肢を渡す
  const creatureAsItemChoices = actions.includes("USE_CREATURE_AS_ITEM")
    ? operations.creatureAsItemChoices
    : [];
  const hand =
    latest.participants[operations.awaitingParticipant ?? 0]?.hand ?? [];
  if (latest.outcome) {
    return (
      <div style={ROW_STYLE}>
        {operations.rewardPacks.map((pack) => (
          <MatchActionButton
            key={pack.key}
            action={chooseMatchRewardPack}
            values={{ pack: pack.key }}
            {...actionProps}
          >
            {MATCH_REVIEW_MESSAGES.chooseRewardPack(pack.name)}
          </MatchActionButton>
        ))}
      </div>
    );
  }
  if (!operations.mine) {
    // 進みが Subscription で見えているときは、読み直すリンクは要らない（つながっていないときの逃げ道だけ出す）
    return (
      <p data-testid="match-waiting" style={{ margin: "0 0 0.5rem" }}>
        {operations.watching
          ? "NPC どうしの対戦を見ています（参加していないので操作はありません）。"
          : "他の参加者（NPC）の番です。"}
        {!connected && (
          <>
            {" "}
            {/* Link は同じ URL だと読み直さないことがあるため、普通のリンクで読み込み直す */}
            <a href={`/matches/${id}/debug`}>読み直す</a>
          </>
        )}
      </p>
    );
  }
  return (
    <div style={ROW_STYLE}>
      <strong>あなたの番です</strong>
      {actions.includes("DRAW_CARD") && (
        <MatchActionButton action={drawMatchCard} {...actionProps}>
          カードを引く
        </MatchActionButton>
      )}
      {actions.includes("DISCARD_CARD") &&
        !targetsOnScreen &&
        hand.map((card, handIndex) => (
          <MatchActionButton
            // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、手札の番号で区別する
            key={handIndex}
            action={discardMatchCard}
            values={{ handIndex }}
            {...actionProps}
          >
            {card.name}を捨てる
          </MatchActionButton>
        ))}
      {actions.includes("USE_SPELL") && !targetsOnScreen && (
        <SpellOperations
          choices={operations.spellChoices}
          hand={hand}
          actionProps={actionProps}
          selection={selection}
          onSelect={onSelect}
        />
      )}
      {/* スペルの対象を選んでいる間は出さない（絞り込んだ選択肢に前の段のボタンが残っていた。game#107） */}
      {actions.includes("ROLL_DICE") && selection?.command !== "spell" && (
        <MatchActionButton action={rollMatchDice} {...actionProps}>
          サイコロを振る
        </MatchActionButton>
      )}
      {actions.includes("CHOOSE_PATH") &&
        !targetsOnScreen &&
        operations.pathChoices.map((position) => (
          <MatchActionButton
            key={`${position.x},${position.y}`}
            action={chooseMatchPath}
            values={{ path: JSON.stringify([position]) }}
            {...actionProps}
          >
            ({position.x}, {position.y}) へ進む
          </MatchActionButton>
        ))}
      {stopButtons(actions).length > 0 && (
        <StopOperations
          actionProps={actionProps}
          hand={hand}
          operations={operations}
          stopped={stopped}
          selection={selection}
          onSelect={onSelect}
          onPreview={onPreview}
          targetsOnScreen={targetsOnScreen}
        />
      )}
      {(actions.includes("ATTACK_WITH_ITEM") ||
        actions.includes("ATTACK_WITHOUT_ITEM")) && (
        <ItemOperations
          action={attackMatchTerritory}
          actionProps={actionProps}
          hand={hand}
          itemChoices={operations.itemChoices}
          creatureAsItemChoices={creatureAsItemChoices}
          withItem={actions.includes("ATTACK_WITH_ITEM")}
          withoutItem={actions.includes("ATTACK_WITHOUT_ITEM")}
          verb="攻める"
        />
      )}
      {(actions.includes("DEFEND_WITH_ITEM") ||
        actions.includes("DEFEND_WITHOUT_ITEM")) && (
        <ItemOperations
          action={defendMatchTerritory}
          actionProps={actionProps}
          hand={hand}
          itemChoices={operations.itemChoices}
          creatureAsItemChoices={creatureAsItemChoices}
          withItem={actions.includes("DEFEND_WITH_ITEM")}
          withoutItem={actions.includes("DEFEND_WITHOUT_ITEM")}
          verb="戦闘に進む"
        />
      )}
      {actions.includes("RELINQUISH_TERRITORY") &&
        !targetsOnScreen &&
        operations.relinquishChoices.map((choice) => (
          <MatchActionButton
            key={`${choice.x},${choice.y}`}
            action={relinquishMatchTerritory}
            values={{ x: choice.x, y: choice.y }}
            {...actionProps}
          >
            ({choice.x}, {choice.y}) の{choice.name}を手放す（魔力 +
            {choice.magic}）
          </MatchActionButton>
        ))}
    </div>
  );
}

function FrameView({
  frame,
  roundLimit,
}: {
  frame: MatchFrame;
  roundLimit: number;
}) {
  return (
    <div data-testid="match-frame" data-revision={frame.revision}>
      <div style={ROW_STYLE}>
        <span data-testid="match-round">
          {roundText(frame.round, roundLimit)}
        </span>
        <span>
          今の番:{" "}
          <span data-testid="match-current">
            {currentTurnText(frame.participants, frame.currentParticipant)}
          </span>
        </span>
        <span>
          段階:{" "}
          <span data-testid="match-phase">
            {frame.phase
              ? MATCH_PHASE_LABELS[frame.phase]
              : MATCH_PHASE_NOT_WAITING}
          </span>
        </span>
        <span>
          サイコロの目:{" "}
          <span data-testid="match-dice">
            {frame.dice === null
              ? "まだ振っていません"
              : frame.diceFaces.length > 1
                ? `${frame.diceFaces.join(" + ")} = ${frame.dice}`
                : frame.dice}
          </span>
        </span>
        <span>
          残りの歩数:{" "}
          <span data-testid="match-remaining-steps">
            {frame.remainingSteps}
          </span>
        </span>
      </div>

      {frame.outcome && (
        <div data-testid="match-outcome">
          <div style={ROW_STYLE}>
            <strong>対戦の結果</strong>
            <span>
              勝った人:{" "}
              <span data-testid="match-winners">
                {winnerNames(frame.participants, frame.outcome.winners)}
              </span>
            </span>
            <span>理由: {MATCH_END_REASON_LABELS[frame.outcome.reason]}</span>
            <span data-testid="match-rounds">
              {MATCH_REVIEW_MESSAGES.rounds(frame.round)}
            </span>
          </div>
          <ol data-testid="match-review" style={LIST_STYLE}>
            {reviewRows(frame.participants, frame.outcome.ranks).map((row) => (
              <li
                key={row.seat}
                data-testid="match-review-row"
                style={{ marginBottom: "0.5rem" }}
              >
                <span data-testid="review-rank">
                  {MATCH_REVIEW_MESSAGES.rank(row.rank)}
                </span>{" "}
                コマ {row.seat + 1}・{row.name}・総魔力 {row.totalMagic}
                {" ・ "}
                {!row.isPlayer ? (
                  MATCH_REVIEW_MESSAGES.rewardNone
                ) : row.rewardReceived ? (
                  <span data-testid="review-reward-cards">
                    {MATCH_REVIEW_MESSAGES.rewardCards(
                      row.rewardCards.join("、"),
                    )}
                  </span>
                ) : (
                  MATCH_REVIEW_MESSAGES.rewardPending
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <h2>参加者</h2>
      <ul data-testid="match-participants" style={LIST_STYLE}>
        {participantRows(frame.participants, frame.currentParticipant).map(
          (row) => {
            const participant = frame.participants[row.seat];
            return (
              <li
                key={row.seat}
                data-testid="match-participant"
                style={{ marginBottom: "0.5rem" }}
              >
                <p style={{ margin: 0 }}>
                  <ParticipantColorMark seat={row.seat} />
                  コマ {row.piece}・{SEAT_KIND_LABELS[participant.kind]}・
                  {participant.avatar.name}
                  {row.isCurrent && (
                    <strong data-testid="match-current-mark">（今の番）</strong>
                  )}
                </p>
                <dl style={STATS_STYLE}>
                  <div style={PAIR_STYLE}>
                    <dt>魔力</dt>
                    <dd style={{ margin: 0 }} data-testid="participant-magic">
                      {participant.magic}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>総魔力</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-total-magic"
                    >
                      {participant.totalMagic}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>位置</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-position"
                    >
                      ({participant.position.x}, {participant.position.y})
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>周回</dt>
                    <dd style={{ margin: 0 }} data-testid="participant-laps">
                      {participant.laps}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>通ったチェックポイント</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-checkpoints"
                    >
                      {participant.passedCheckpoints.length}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>山札の残り</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-draw-pile"
                    >
                      {participant.drawPileCount}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt>続いているスペルの効果</dt>
                    <dd
                      style={{ margin: 0 }}
                      data-testid="participant-lasting-spell-effect"
                    >
                      {lastingSpellEffectLabel(participant.lastingSpellEffect)}
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt style={{ flexShrink: 0 }}>捨て札</dt>
                    <dd style={{ margin: 0 }}>
                      {/* 対戦が進むと長くなり、ほかの欄を押し下げるため、枚数だけを見せて折り畳む（2026-11-14 オーナー。game#98） */}
                      <details>
                        <summary>
                          <span data-testid="participant-discard-pile-count">
                            {participant.discardPile.length}
                          </span>{" "}
                          枚
                        </summary>
                        <ul
                          data-testid="participant-discard-pile"
                          style={HAND_STYLE}
                        >
                          {participant.discardPile.map((card, cardIndex) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、入った順で区別する
                            <li key={cardIndex}>
                              <Link href={`/cards/${card.id}`}>
                                {card.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </dd>
                  </div>
                  <div style={PAIR_STYLE}>
                    <dt style={{ flexShrink: 0 }}>手札</dt>
                    <dd style={{ margin: 0 }}>
                      <ul data-testid="participant-hand" style={HAND_STYLE}>
                        {participant.hand.map((card, cardIndex) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: 同じカードが複数並ぶため、引いた順で区別する
                          <li key={cardIndex}>
                            <Link href={`/cards/${card.id}`}>{card.name}</Link>
                            （コスト {card.cost}・{RARITY_LABELS[card.rarity]}
                            {card.elements &&
                              `・${elementsLabel(card.elements)}・AT ${card.attack}・HP ${card.hitPoints}`}
                            {card.itemRestrictions &&
                              card.itemRestrictions.length > 0 &&
                              `・アイテム制限 ${itemRestrictionsLabel(card.itemRestrictions)}`}
                            {card.placementRestrictions &&
                              card.placementRestrictions.length > 0 &&
                              `・配置制限 ${placementRestrictionsLabel(card.placementRestrictions)}`}
                            {card.__typename === "CreatureCardInfo" &&
                              card.effects &&
                              card.effects.length > 0 &&
                              `・${effectsLabel(card.effects.map(effectView))}`}
                            {card.category &&
                              `・${ITEM_CATEGORY_LABELS[card.category]}・${effectsLabel((card.effects ?? []).map(effectView))}`}
                            {card.__typename === "SpellCardInfo" &&
                              `・${spellEffectLabel(card.effect)}`}
                            ）
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
              </li>
            );
          },
        )}
      </ul>

      {frame.invasion && (
        <p data-testid="match-invasion">
          侵略: ({frame.invasion.position.x}, {frame.invasion.position.y}) に
          {frame.invasion.card.name}（AT {frame.invasion.card.attack}・HP{" "}
          {frame.invasion.hitPoints}）
        </p>
      )}

      <h2>領地</h2>
      {frame.territories.length === 0 ? (
        <p>まだ領地はありません</p>
      ) : (
        <ul data-testid="match-territories">
          {frame.territories.map((territory) => (
            <li key={territory.creature.id}>
              <ParticipantColorMark seat={territory.owner} />
              {territory.creature.id} ({territory.position.x},{" "}
              {territory.position.y}) コマ {territory.owner + 1}（
              {frame.participants[territory.owner]?.avatar.name}）:{" "}
              <Link href={`/cards/${territory.creature.card.id}`}>
                {territory.creature.card.name}
              </Link>
              （AT {territory.creature.card.attack}・HP{" "}
              {territory.creature.hitPoints}）レベル{" "}
              {landLevelAt(frame, territory.position)}
              ・価値 {territory.value}・通行料 {territory.toll}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 表示はフレームだけから作る。開いた時点の match(id) を最初のフレームにして、matchEvents のイベントを 1 つずつ当てる
export function MatchPlayer({
  id,
  latest,
  operations,
  roundLimit,
  base,
  board,
  origin,
  seekTo,
  children,
}: {
  id: string;
  latest: MatchFrame;
  operations: MatchPlayerOperations;
  roundLimit: number;
  base: { x: number; y: number };
  board: Omit<ComponentProps<typeof BoardGrid>, "pieces" | "territories">;
  // 対戦が始まった時点のフレーム（止めた版が開いた時点より前のとき、ここから当て直す）
  origin: MatchFrame;
  // 対戦の画面のデバッグで止めた版（game#135）。その版まで当てた状態で止めて見せる
  seekTo: number | null;
  children: ReactNode;
}) {
  // 選んでいる途中のことは、対戦が進んだら捨てる（前の版の選択肢で送らないため）
  const [selection, setSelection] = useState<StopSelection | null>(null);
  // 選択肢にフォーカスが当たっている間だけ盤面に見せる、その行動の対象のマス（押せる印とは別の、見るだけのもの）
  const [preview, setPreview] = useState<Position[] | null>(null);
  const [selectedAt, setSelectedAt] = useState(latest.revision);
  if (selectedAt !== latest.revision) {
    setSelectedAt(latest.revision);
    setSelection(null);
    setPreview(null);
  }
  const { frame, connected, shown, caughtUp, accepted, debug } =
    useMatchPlayback({
      id,
      latest,
      base,
      origin,
      seekTo,
    });
  const selectable = caughtUp
    ? selectableTerritories(selection, operations)
    : [];
  // 止まったマス（配置・侵略・通行料の対象）。守る段階は番でない人を待つので、待っている人の位置
  const stopped = latest.participants[operations.awaitingParticipant ?? 0]
    ?.position ?? { x: 0, y: 0 };
  const previewed = !caughtUp
    ? []
    : selection === null
      ? (preview ?? [])
      : previewedTiles(selection, stopped);
  const names = frame.participants.map(
    (participant) => participant.avatar.name,
  );

  return (
    <MatchActionAccepted value={accepted}>
      <div style={COLUMNS_STYLE}>
        <div>
          <BoardGrid
            {...board}
            legend="toggle"
            tiles={tilesWithLands(board.tiles, frame.lands)}
            territories={territoryMarks(frame.territories)}
            landLevels={landLevelMarks(frame.lands)}
            pieces={participantPieces(frame.participants)}
            selectable={selectable}
            previewed={previewed}
            onTile={(position) => {
              if (selection) {
                setSelection(selectTile(selection, position));
              }
            }}
          />
          <BattleView frame={frame} />
        </div>
        <div>
          {caughtUp ? (
            <Operations
              id={id}
              latest={latest}
              operations={operations}
              connected={connected}
              selection={selection}
              onSelect={setSelection}
              stopped={stopped}
              onPreview={setPreview}
            />
          ) : debug.debugging ? (
            <p data-testid="match-debug-at" style={{ margin: "0 0 0.5rem" }}>
              版 {frame.revision}{" "}
              の時点で止めています（照会用。操作はできません）。{" "}
              {/* 止めた状態を持ち越さないよう、ページごと読み直す */}
              <a href={`/matches/${id}/debug`}>最新の状態を見る</a>
            </p>
          ) : (
            <p data-testid="match-replaying" style={{ margin: "0 0 0.5rem" }}>
              再生しています…
            </p>
          )}
          <FrameView frame={frame} roundLimit={roundLimit} />
          {children}
          <h2>描画したイベント</h2>
          {shown.length === 0 ? (
            <p>まだありません</p>
          ) : (
            <ol data-testid="match-events" style={LIST_STYLE}>
              {[...shown]
                .sort((a, b) => b.revision - a.revision)
                .map((event) => (
                  <li key={event.revision}>
                    {eventLine(event, names, chainChangesOf(event))}
                  </li>
                ))}
            </ol>
          )}
        </div>
      </div>
    </MatchActionAccepted>
  );
}
