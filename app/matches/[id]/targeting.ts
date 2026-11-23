import type { BoardTileElement, MatchAction } from "@/graphql/graphql";
import { ELEMENT_LABELS } from "../../boards/board-layout.ts";
import { choicesAt, type TerritoryCommand } from "./debug/stop-selection.ts";

// 対戦の画面で、盤面のマス・手札を押して対象を選び、中央の確認で決める（2026-11-22 オーナー。game#127）。
// デバッグの画面は右の欄の文字のボタンで選ぶまま（stop-selection.ts）にし、E2E の操作の道もそちらに残す。
// 選んでいる途中のことは見るための状態なのでイベントにせず、版が進んだら捨てる

type Position = { x: number; y: number };

export type Targeting =
  // 手札のカードを選んだ（配置・侵略・捨てる・対象の要らないスペル）
  | { step: "hand"; handIndex: number }
  // 対象の要るスペルを選んだ。クリーチャーの対象は盤面で選ぶ
  | { step: "spell"; handIndex: number; position: Position | null }
  // 分かれ道の行き先・手放す領地を選んだ
  | { step: "tile"; position: Position }
  // 領地コマンドの領地を選んだ。コマンド → 手札（交換）・行き先（移動）の順に選ぶ
  | {
      step: "territory";
      position: Position;
      command: TerritoryCommand;
      handIndex: number | null;
      to: Position | null;
    }
  // 領地コマンドの行動カードを選んだ。使える領地を盤面で選ぶ（スペルと同じく、カード → 対象の順）
  | { step: "command"; command: TerritoryCommand }
  // 対象の無い行動カード（通行料を払う・ターンを終える）を選んだ。取り消せないので確認で決める
  | { step: "action"; action: "payToll" | "endTurn" }
  // 配置・侵略のメニューカードを選んだ。出せる手札を光らせる（止まった後は、まずできることをメニューカードで並べ、手札は
  // メニューを選んでから光らせる。手札を直接押す形では、手札が何に使えるのかが読み取れなかったため。2026-11-23 オーナー。game#145）
  | { step: "menu"; menu: HandMenu };

export type HandMenu = "place" | "invade";

// 手前の並びに、手札と同じ大きさのカードで出す行動（2026-11-22 オーナー。game#127）。ほかに選べるものがある操作だけを並べ、
// その場面でやることが 1 つしかない操作（ターンの最初に引く）は中央に出す
export type ActionCardKind =
  | "roll"
  | HandMenu
  | "payToll"
  | TerritoryCommand
  | "endTurn";

export const ACTION_CARD_LABELS: Record<ActionCardKind, string> = {
  roll: "サイコロを振る",
  place: "クリーチャー配置",
  invade: "侵略する",
  payToll: "通行料を払う",
  levelUp: "土地レベルアップ",
  exchange: "クリーチャー交換",
  elementChange: "土地の属性変更",
  move: "クリーチャー移動",
  // 止まった後にしか出ないので、ほかのメニューと並べて「何もしない」と呼ぶ（2026-11-23 オーナー。game#145）
  endTurn: "何もしない",
};

// 決めたときに送る操作（対戦の画面が Server Action に結びつける）
export type TargetSend =
  | { action: "place" | "invade" | "discard"; handIndex: number }
  | {
      action: "spell";
      handIndex: number;
      target?: number;
      targetX?: number;
      targetY?: number;
    }
  | { action: "path" | "relinquish"; x: number; y: number }
  | { action: "levelUp"; x: number; y: number; level: number }
  | {
      action: "elementChange";
      x: number;
      y: number;
      element: BoardTileElement;
    }
  | { action: "exchange"; x: number; y: number; handIndex: number }
  | { action: "move"; fromX: number; fromY: number; toX: number; toY: number }
  | { action: "draw" | "roll" | "payToll" | "endTurn" };

export type ConfirmOption = { kind: "send"; label: string; send: TargetSend };

// 盤面・手札の印は 3 段にそろえる（2026-11-22 オーナー。game#127）。押して選べる候補（光る）→ 予告（選ぶとどうなるか。
// core が返した値だけで作る）→ 選んだもの（確認中の対象）。どの段でも、確認を出している間もその段の候補は押せて、押すと選び直す。
// 分かれ道は、行き先（隣のマス）ではなく止まるマスを押して選ぶ（選びたいのはどこで止まるかで、隣のマスを光らせるとサイコロの目と
// 合わない所が光って見えたため。2026-11-22 オーナー）。予告は、止まるマスと通るマスを別の印で見せる
export type TargetingView = {
  // 押せる候補（その段で押せるもの。選んだものは除く）
  hand: number[];
  tiles: Position[];
  // 並べる行動カード（いつも押せる。押すと選び直す）と、選んでいる行動カード
  actions: ActionCardKind[];
  selectedAction: ActionCardKind | null;
  // 選んだもの（確認中の対象）
  selectedHand: number | null;
  selectedTiles: Position[];
  // 予告: 止まるマス（分かれ道の行き先ごと）と、そこまでに通るマス（止まるマスは除く）
  stopTiles: Position[];
  passTiles: Position[];
  // 次に何を選ぶかの案内（確認を出していない間だけ）。盤面のマスを選ぶ段は画面の上の帯に出す
  prompt: string | null;
  // 中央の確認。null なら出さない
  confirm: {
    title: string;
    note: string | null;
    options: ConfirmOption[];
  } | null;
  // カメラを寄せるマス（確認を出す前に寄せて、確認の窓に隠れない所に見せる）
  focus: Position | null;
};

type Card = { name: string };

// 分かれ道で行き先を 1 つ選んだときの道のり（core の Match.pathRoutes。止まるまでの決まりは core が持つ。core#203）
export type PathRoute = {
  to: Position;
  positions: Position[];
  choosesAgain: boolean;
};

type Choices = {
  actionChoices: MatchAction[];
  pathChoices: Position[];
  pathRoutes: PathRoute[];
  spellChoices: {
    handIndex: number;
    targets: { index: number; name: string }[];
    targetPositions: (Position & { name: string })[];
  }[];
  placeChoices: number[];
  invadeChoices: number[];
  relinquishChoices: (Position & { name: string; magic: number })[];
  levelUpChoices: (Position & { level: number; magic: number; name: string })[];
  exchangeChoices: (Position & {
    handIndex: number;
    magic: number;
    name: string;
  })[];
  elementChangeChoices: (Position & {
    element: BoardTileElement;
    magic: number;
    name: string;
  })[];
  moveChoices: (Position & { to: Position; name: string })[];
};

export const TERRITORY_COMMAND_LABELS: Record<TerritoryCommand, string> = {
  levelUp: "土地レベルアップ",
  exchange: "クリーチャー交換",
  elementChange: "土地の属性変更",
  move: "クリーチャー移動",
};

function same(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y;
}

function includes(positions: Position[], position: Position): boolean {
  return positions.some((candidate) => same(candidate, position));
}

function unique(positions: Position[]): Position[] {
  return positions
    .map(({ x, y }) => ({ x, y }))
    .filter(
      (position, index, all) =>
        all.findIndex((other) => same(other, position)) === index,
    );
}

// 何も選んでいないときに押せる手札。配置・侵略はメニューカード、交換は領地を先に選ぶので、ここには入れない
export function targetableHand(choices: Choices, handCount: number): number[] {
  const indexes = new Set<number>(
    choices.spellChoices.map((choice) => choice.handIndex),
  );
  if (choices.actionChoices.includes("DISCARD_CARD")) {
    for (let index = 0; index < handCount; index++) {
      indexes.add(index);
    }
  }
  return [...indexes].sort((a, b) => a - b);
}

// 何も選んでいないときに押せるマス（分かれ道の止まるマス・手放せる領地）。領地コマンドを使える領地は、行動カードを選んだときだけ
// 光らせる（止まった直後から印を付けると盤面がいつも印で埋まって見づらいため。2026-11-11 オーナー。game#76）
export function targetableTiles(choices: Choices): Position[] {
  const actions = choices.actionChoices;
  return unique([
    ...(actions.includes("CHOOSE_PATH") ? pathStops(choices) : []),
    ...(actions.includes("RELINQUISH_TERRITORY")
      ? choices.relinquishChoices
      : []),
  ]);
}

const TERRITORY_COMMAND_ACTIONS: Record<TerritoryCommand, MatchAction> = {
  levelUp: "LEVEL_UP_LAND",
  exchange: "EXCHANGE_CREATURE",
  elementChange: "CHANGE_LAND_ELEMENT",
  move: "MOVE_CREATURE",
};

// 今並べる行動カード（core の選べる行動の種類にあるものだけ。この並び）
export function actionCards(choices: Choices): ActionCardKind[] {
  const actions = choices.actionChoices;
  return [
    ...(actions.includes("ROLL_DICE") ? (["roll"] as const) : []),
    ...(actions.includes("PLACE_CREATURE") && choices.placeChoices.length > 0
      ? (["place"] as const)
      : []),
    ...(actions.includes("INVADE_TERRITORY") && choices.invadeChoices.length > 0
      ? (["invade"] as const)
      : []),
    ...(actions.includes("PAY_TOLL") ? (["payToll"] as const) : []),
    ...(["levelUp", "exchange", "elementChange", "move"] as const).filter(
      (command) =>
        actions.includes(TERRITORY_COMMAND_ACTIONS[command]) &&
        commandPositions(choices, command).length > 0,
    ),
    ...(actions.includes("END_TURN") ? (["endTurn"] as const) : []),
  ];
}

// その領地コマンドを使える領地
function commandPositions(
  choices: Choices,
  command: TerritoryCommand,
): Position[] {
  const positions = {
    levelUp: choices.levelUpChoices,
    exchange: choices.exchangeChoices,
    elementChange: choices.elementChangeChoices,
    move: choices.moveChoices,
  }[command];
  return unique(positions);
}

// 行動カードを押した。振るはすぐ送り（振る前にスペルを使うかは手札と並べて選んだ後なので、確認を挟まない）、
// 払う・終えるは確認を出し、領地コマンドは使える領地を盤面で選ぶ（使える領地が 1 つなら、その領地を選んだ形から始める）
export function pressAction(
  kind: ActionCardKind,
  choices: Choices,
): { send: TargetSend } | { targeting: Targeting } {
  if (kind === "roll") {
    return { send: { action: "roll" } };
  }
  if (kind === "payToll" || kind === "endTurn") {
    return { targeting: { step: "action", action: kind } };
  }
  if (kind === "place" || kind === "invade") {
    return { targeting: { step: "menu", menu: kind } };
  }
  const positions = commandPositions(choices, kind);
  if (positions.length === 1) {
    return {
      targeting: withSingleDestination(
        {
          step: "territory",
          position: positions[0],
          command: kind,
          handIndex: null,
          to: null,
        },
        choices,
      ),
    };
  }
  return { targeting: { step: "command", command: kind } };
}

// 配置・侵略の手札を選んでいる段のメニュー（手札を選んだ後も、メニューを選んだ印と光る手札を残す）
function handMenuOf(
  targeting: Targeting | null,
  choices: Choices,
): HandMenu | null {
  if (targeting?.step === "menu") return targeting.menu;
  if (targeting?.step !== "hand") return null;
  if (choices.placeChoices.includes(targeting.handIndex)) return "place";
  if (choices.invadeChoices.includes(targeting.handIndex)) return "invade";
  return null;
}

// 選んでいる行動カード（並びで選んだ印を付ける）
function selectedActionOf(
  targeting: Targeting | null,
  choices: Choices,
): ActionCardKind | null {
  const menu = handMenuOf(targeting, choices);
  if (menu) return menu;
  if (targeting?.step === "command") return targeting.command;
  if (targeting?.step === "action") return targeting.action;
  if (targeting?.step === "territory") return targeting.command;
  return null;
}

// 分かれ道の行き先ごとの止まるマス（core が返す道のりの最後）
function pathStops(choices: Choices): Position[] {
  return unique(
    choices.pathRoutes.flatMap((route) => {
      const stop = stopOf(route);
      return stop ? [stop] : [];
    }),
  );
}

// 止まるマスから、その方向の道のりを引く。2 つの方向が同じマスで止まるときは、行き先の並びの先のもの
function routeStoppingAt(
  choices: Choices,
  position: Position,
): PathRoute | undefined {
  return choices.pathRoutes.find((route) => {
    const stop = stopOf(route);
    return stop !== undefined && same(stop, position);
  });
}

// 選ばなくても対象が決まるときは、選んだ形から始める（2026-11-22 オーナー「対象が 1 つしか無いときは選ばせずに確認から」）。
// 手放すのは魔力が負のときに必ずすることなので、手放せる領地が 1 つなら確認から出す。手札から選ぶ操作は、ほかの操作（ターンを
// 終える等）を選ぶこともできるので、1 枚でも押してから確認する
export function initialTargeting(choices: Choices): Targeting | null {
  if (
    choices.actionChoices.includes("RELINQUISH_TERRITORY") &&
    choices.relinquishChoices.length === 1
  ) {
    const [only] = choices.relinquishChoices;
    return { step: "tile", position: { x: only.x, y: only.y } };
  }
  return null;
}

// 段ごとに押せる候補。確認を出している間も同じ候補を押せる（押すと選び直す。どの段でも同じ決まりにする）
function candidatesOf(
  targeting: Targeting | null,
  choices: Choices,
  handCount: number,
): { hand: number[]; tiles: Position[] } {
  const base = {
    hand: targetableHand(choices, handCount),
    tiles: targetableTiles(choices),
  };
  const menu = handMenuOf(targeting, choices);
  if (menu) {
    return {
      hand: menu === "place" ? choices.placeChoices : choices.invadeChoices,
      tiles: base.tiles,
    };
  }
  if (targeting?.step === "command") {
    return {
      hand: base.hand,
      tiles: commandPositions(choices, targeting.command),
    };
  }
  if (targeting?.step === "spell") {
    const spell = choices.spellChoices.find(
      (choice) => choice.handIndex === targeting.handIndex,
    );
    return { hand: base.hand, tiles: unique(spell?.targetPositions ?? []) };
  }
  if (targeting?.step === "territory" && targeting.command === "exchange") {
    return {
      hand: choicesAt(choices.exchangeChoices, targeting.position).map(
        (choice) => choice.handIndex,
      ),
      tiles: base.tiles,
    };
  }
  if (targeting?.step === "territory" && targeting.command === "move") {
    return {
      hand: [],
      tiles: unique(
        choicesAt(choices.moveChoices, targeting.position).map(
          (choice) => choice.to,
        ),
      ),
    };
  }
  return base;
}

// 手札を押した（その段の候補のカード）
export function pressHand(
  targeting: Targeting | null,
  handIndex: number,
  choices: Choices,
): Targeting {
  if (targeting?.step === "territory" && targeting.command === "exchange") {
    return { ...targeting, handIndex };
  }
  const spell = choices.spellChoices.find(
    (choice) => choice.handIndex === handIndex,
  );
  if (spell && (spell.targets.length > 0 || spell.targetPositions.length > 0)) {
    // クリーチャーの対象が 1 つだけ（プレイヤーは選べない）なら、その対象を選んだ形から始める
    const only =
      spell.targets.length === 0 && unique(spell.targetPositions).length === 1
        ? unique(spell.targetPositions)[0]
        : null;
    return { step: "spell", handIndex, position: only };
  }
  return { step: "hand", handIndex };
}

// 盤面のマスを押した（その段の候補のマス）
export function pressTile(
  targeting: Targeting | null,
  position: Position,
  choices: Choices,
): Targeting | null {
  if (targeting?.step === "spell") {
    return { ...targeting, position };
  }
  if (targeting?.step === "command") {
    return withSingleDestination(
      {
        step: "territory",
        position,
        command: targeting.command,
        handIndex: null,
        to: null,
      },
      choices,
    );
  }
  if (targeting?.step === "territory" && targeting.command === "move") {
    return { ...targeting, to: position };
  }
  const actions = choices.actionChoices;
  // 分かれ道は止まるマスを押す。選んだのはその方向の行き先（core に送る chooseMatchPath の to）
  const route = actions.includes("CHOOSE_PATH")
    ? routeStoppingAt(choices, position)
    : undefined;
  if (route) {
    return { step: "tile", position: route.to };
  }
  if (
    actions.includes("RELINQUISH_TERRITORY") &&
    includes(choices.relinquishChoices, position)
  ) {
    return { step: "tile", position };
  }
  return targeting;
}

// 領地コマンドの領地を選んだ（移動の行き先が 1 つなら、その行き先を選んだ形にする）
export function withSingleDestination(
  targeting: Targeting,
  choices: Choices,
): Targeting {
  if (
    targeting.step !== "territory" ||
    targeting.command !== "move" ||
    targeting.to !== null
  ) {
    return targeting;
  }
  const destinations = unique(
    choicesAt(choices.moveChoices, targeting.position).map(
      (choice) => choice.to,
    ),
  );
  return destinations.length === 1
    ? { ...targeting, to: destinations[0] }
    : targeting;
}

// 選んだ段の中身（案内・確認・選んだもの・カメラ）。候補は candidatesOf、予告は targetingView が道のりから作る
type Decision = Omit<
  TargetingView,
  "hand" | "tiles" | "actions" | "selectedAction" | "stopTiles" | "passTiles"
>;

const NO_DECISION: Decision = {
  selectedHand: null,
  selectedTiles: [],
  prompt: null,
  confirm: null,
  focus: null,
};

function routeOf(choices: Choices, to: Position): PathRoute | undefined {
  return choices.pathRoutes.find((route) => same(route.to, to));
}

function stopOf(route: PathRoute): Position | undefined {
  return route.positions[route.positions.length - 1];
}

// 今押せるもの・予告・選んだもの・案内・中央の確認。stopped は止まったマス（配置・侵略の場所）、tileLabel はマスの呼び方
// （座標を読まなくてよいように、確認では「火属性の土地」等で呼ぶ）、pointed はカーソルを合わせた・フォーカスを当てた候補の
// マス（その候補を選ぶとどうなるかを予告する）
export function targetingView(
  targeting: Targeting | null,
  choices: Choices,
  hand: Card[],
  stopped: Position,
  tileLabel: (position: Position) => string,
  pointed: Position | null = null,
): TargetingView {
  const candidates = candidatesOf(targeting, choices, hand.length);
  const decision = decisionOf(targeting, choices, hand, stopped, tileLabel);
  // 分かれ道の予告に出す道のり: カーソルを合わせた止まるマスの方向 → 選んだ方向 → 選ぶ前はすべての方向
  const choosingPath = choices.actionChoices.includes("CHOOSE_PATH");
  const pointedRoute =
    pointed && choosingPath ? routeStoppingAt(choices, pointed) : undefined;
  const chosenRoute =
    targeting?.step === "tile" && choosingPath
      ? routeOf(choices, targeting.position)
      : undefined;
  const shownRoutes = pointedRoute
    ? [pointedRoute]
    : chosenRoute
      ? [chosenRoute]
      : targeting === null && choosingPath
        ? choices.pathRoutes
        : [];
  const stopTiles = unique(
    shownRoutes.flatMap((route) => {
      const stop = stopOf(route);
      return stop ? [stop] : [];
    }),
  );
  const passTiles = unique(
    shownRoutes.flatMap((route) => route.positions.slice(0, -1)),
  ).filter((tile) => !includes(stopTiles, tile));
  return {
    ...decision,
    actions: actionCards(choices),
    selectedAction: selectedActionOf(targeting, choices),
    stopTiles,
    passTiles,
    hand: candidates.hand.filter((index) => index !== decision.selectedHand),
    tiles: candidates.tiles.filter(
      (tile) => !includes(decision.selectedTiles, tile),
    ),
  };
}

function decisionOf(
  targeting: Targeting | null,
  choices: Choices,
  hand: Card[],
  stopped: Position,
  tileLabel: (position: Position) => string,
): Decision {
  const cardName = (handIndex: number) => hand[handIndex]?.name ?? "";
  if (targeting === null) {
    return NO_DECISION;
  }
  if (targeting.step === "menu") {
    // 出す先は止まったマスに決まっているので、選んだ印を付けて寄せる
    return {
      ...NO_DECISION,
      selectedTiles: [stopped],
      focus: stopped,
    };
  }
  if (targeting.step === "command") {
    return {
      ...NO_DECISION,
      prompt: `${TERRITORY_COMMAND_LABELS[targeting.command]}を使う領地を選ぶ`,
    };
  }
  if (targeting.step === "action") {
    return targeting.action === "endTurn"
      ? confirmOf("ターンを終える", null, {
          options: [send("終える", { action: "endTurn" })],
        })
      : confirmOf("通行料を払う", tileLabel(stopped), {
          tiles: [stopped],
          options: [send("払う", { action: "payToll" })],
        });
  }
  if (targeting.step === "hand") {
    const { handIndex } = targeting;
    const name = cardName(handIndex);
    if (choices.placeChoices.includes(handIndex)) {
      return confirmOf(`${name}を配置する`, tileLabel(stopped), {
        hand: handIndex,
        tiles: [stopped],
        options: [send("配置する", { action: "place", handIndex })],
      });
    }
    if (choices.invadeChoices.includes(handIndex)) {
      return confirmOf(`${name}で侵略する`, tileLabel(stopped), {
        hand: handIndex,
        tiles: [stopped],
        options: [send("侵略する", { action: "invade", handIndex })],
      });
    }
    if (choices.spellChoices.some((choice) => choice.handIndex === handIndex)) {
      return confirmOf(`${name}を使う`, null, {
        hand: handIndex,
        options: [send("使う", { action: "spell", handIndex })],
      });
    }
    if (choices.actionChoices.includes("DISCARD_CARD")) {
      return confirmOf(`${name}を捨てる`, null, {
        hand: handIndex,
        options: [send("捨てる", { action: "discard", handIndex })],
      });
    }
    return NO_DECISION;
  }
  if (targeting.step === "spell") {
    const { handIndex, position } = targeting;
    const spell = choices.spellChoices.find(
      (choice) => choice.handIndex === handIndex,
    );
    if (!spell) return NO_DECISION;
    const name = cardName(handIndex);
    const target =
      position === null
        ? undefined
        : choicesAt(spell.targetPositions, position)[0];
    if (position !== null && target) {
      return confirmOf(`${target.name}に${name}を使う`, tileLabel(position), {
        hand: handIndex,
        tiles: [position],
        options: [
          send("使う", {
            action: "spell",
            handIndex,
            targetX: target.x,
            targetY: target.y,
          }),
        ],
      });
    }
    if (spell.targets.length > 0) {
      // プレイヤーを選ぶスペル。クリーチャーも選べるなら、盤面の候補も押せる
      return confirmOf(
        `${name}を誰に使いますか`,
        spell.targetPositions.length > 0
          ? "クリーチャーに使うときは、盤面の光っている領地を押してください"
          : null,
        {
          hand: handIndex,
          options: spell.targets.map((player) =>
            send(`${player.name}に使う`, {
              action: "spell",
              handIndex,
              target: player.index,
            }),
          ),
        },
      );
    }
    return {
      ...NO_DECISION,
      selectedHand: handIndex,
      prompt: `${name}を使うクリーチャーを選ぶ`,
    };
  }
  if (targeting.step === "tile") {
    const { position } = targeting;
    if (
      choices.actionChoices.includes("RELINQUISH_TERRITORY") &&
      includes(choices.relinquishChoices, position)
    ) {
      const choice = choicesAt(choices.relinquishChoices, position)[0];
      return confirmOf(
        `${choice.name}を手放す`,
        `${tileLabel(position)}・魔力 +${choice.magic}`,
        {
          tiles: [position],
          options: [send("手放す", { action: "relinquish", ...position })],
        },
      );
    }
    // 分かれ道: 選んだ止まるマスを選んだ印にし、カメラはそこへ寄せる（道のりの予告は targetingView）
    const route = routeOf(choices, position);
    const stop = route ? stopOf(route) : undefined;
    return confirmOf(
      `${stop ? tileLabel(stop) : tileLabel(position)}で止まる`,
      route?.choosesAgain ? "そこでもう一度、行き先を選ぶ" : null,
      {
        tiles: [stop ?? position],
        options: [send("進む", { action: "path", ...position })],
      },
    );
  }
  const { position, command } = targeting;
  const label = tileLabel(position);
  if (command === "levelUp") {
    const options = choicesAt(choices.levelUpChoices, position);
    return confirmOf(`${options[0]?.name ?? ""}の土地のレベルを上げる`, label, {
      tiles: [position],
      options: options.map((choice) =>
        send(`レベル ${choice.level} にする（魔力 -${choice.magic}）`, {
          action: "levelUp",
          x: choice.x,
          y: choice.y,
          level: choice.level,
        }),
      ),
    });
  }
  if (command === "elementChange") {
    const options = choicesAt(choices.elementChangeChoices, position);
    return confirmOf(`${options[0]?.name ?? ""}の土地の属性を変える`, label, {
      tiles: [position],
      options: options.map((choice) =>
        send(
          `${ELEMENT_LABELS[choice.element]}属性にする（魔力 -${choice.magic}）`,
          {
            action: "elementChange",
            x: choice.x,
            y: choice.y,
            element: choice.element,
          },
        ),
      ),
    });
  }
  if (command === "exchange") {
    const options = choicesAt(choices.exchangeChoices, position);
    const name = options[0]?.name ?? "";
    const choice = options.find(
      (candidate) => candidate.handIndex === targeting.handIndex,
    );
    if (!choice) {
      return {
        ...NO_DECISION,
        selectedTiles: [position],

        focus: position,
      };
    }
    return confirmOf(
      `${name}を${cardName(choice.handIndex)}と交換する`,
      `${label}・魔力 -${choice.magic}`,
      {
        hand: choice.handIndex,
        tiles: [position],
        options: [
          send("交換する", {
            action: "exchange",
            x: choice.x,
            y: choice.y,
            handIndex: choice.handIndex,
          }),
        ],
      },
    );
  }
  const moves = choicesAt(choices.moveChoices, position);
  const name = moves[0]?.name ?? "";
  const to = targeting.to;
  const move = to ? moves.find((choice) => same(choice.to, to)) : undefined;
  if (!to || !move) {
    return {
      ...NO_DECISION,
      selectedTiles: [position],
      prompt: `${name}を動かす先を選ぶ`,
      focus: position,
    };
  }
  return confirmOf(`${name}を動かす`, tileLabel(to), {
    tiles: [to],
    options: [
      send("動かす", {
        action: "move",
        fromX: move.x,
        fromY: move.y,
        toX: move.to.x,
        toY: move.to.y,
      }),
    ],
  });
}

function send(label: string, target: TargetSend): ConfirmOption {
  return { kind: "send", label, send: target };
}

// 確認を出す。カメラは選んだマスの最初へ寄せる
function confirmOf(
  title: string,
  note: string | null,
  {
    hand = null,
    tiles = [],
    options,
  }: {
    hand?: number | null;
    tiles?: Position[];
    options: ConfirmOption[];
  },
): Decision {
  return {
    selectedHand: hand,
    selectedTiles: tiles,
    prompt: null,
    confirm: { title, note, options },
    focus: tiles[0] ?? null,
  };
}
