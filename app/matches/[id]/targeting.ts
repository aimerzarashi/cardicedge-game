import type { BoardTileElement, MatchAction } from "@/graphql/graphql";
import { ELEMENT_LABELS } from "../../boards/board-layout.ts";

// 対戦の画面で、盤面のマス・手札を押して対象を選び、中央の確認で決める（2026-11-22 オーナー。game#127）。
// 選んでいる途中のことは見るための状態なのでイベントにせず、版が進んだら捨てる

type Position = { x: number; y: number };

// 領地コマンドの種類（どれを使えるかは core が領地ごとに返す）
export type TerritoryCommand =
  | "levelUp"
  | "exchange"
  | "elementChange"
  | "move";

// 選んだ領地の選択肢だけに絞る（手札・レベルを選ぶ順番で並べる）
export function choicesAt<T extends Position>(
  choices: T[],
  position: Position,
): T[] {
  return choices.filter(
    (choice) => choice.x === position.x && choice.y === position.y,
  );
}

export type Targeting =
  // 手札のカードを選んだ（配置・侵略・捨てる・対象の要らないスペル）
  | { step: "hand"; handIndex: number }
  // 対象の要るスペルを選んだ。クリーチャーの対象は盤面で選ぶ
  | { step: "spell"; handIndex: number; position: Position | null }
  // 手放す領地を選んだ
  | { step: "tile"; position: Position }
  // 分かれ道で止まるマスを選んだ。通りたいマスを押して（through。押した順）、そのマスに止まるコースを狭める。course は、マスでは
  // 狭められずに切り替えて選ぶときの何番目か（2026-11-24 オーナー。core#204）
  | { step: "course"; stop: Position; through: Position[]; course: number }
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
  | { action: "relinquish"; x: number; y: number }
  // 選ぶ行き先の並び（core が狭めた道の path。止まるマスまで 1 回で進む。core#204）
  | { action: "path"; path: Position[] }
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
  // 選んだマスも点滅させる（ルートを選ぶ段。止まるマスと押したマスを、押せるマスと色を変えて点滅させる。点滅を止めると、選んだのか
  // 押せなくなったのかが見分けにくかった。2026-11-24 オーナー。core#204）
  selectedBlinks: boolean;
  // 予告: 止まるマス（分かれ道の行き先ごと）と、そこまでに通るマス（止まるマスは除く）
  stopTiles: Position[];
  passTiles: Position[];
  // 決まったコースで入るマス（入る順。最後が止まるマス）。盤面にマスに沿った矢印で進む順を描く（2026-11-24 オーナー。core#204）
  route: Position[];
  // 「1 つ戻る」を出す（コースを狭めるのに押したマスがあるとき）
  canStepBack: boolean;
  // 読み込みを待っている間、前に光らせていたマス（見るだけの印で残す。消すと押すたびに盤面がちらついたため。core#204）
  waitingTiles: Position[];
  // 次に何を選ぶかの案内（確認を出していない間だけ）。盤面のマスを選ぶ段は画面の上の帯に出す
  prompt: string | null;
  // 中央の確認。null なら出さない
  confirm: {
    title: string;
    note: string | null;
    options: ConfirmOption[];
    // 切り替えて選ぶコース（残りの道がどれも同じマスを通り、マスでは狭められないときだけ。index は 0 始まり）
    courses: { index: number; count: number } | null;
  } | null;
  // カメラを寄せるマス（確認を出す前に寄せて、確認の窓に隠れない所に見せる）
  focus: Position | null;
};

type Card = { name: string };

// 分かれ道から止まるマスまでの道のり 1 つ（core の matchPathCourse の routes。止まるまでの決まりは core が持つ。core#203・core#204）
export type PathRoute = {
  path: Position[];
  positions: Position[];
};

// 止まるマスと押したマスで core が狭めたコース（matchPathCourse）。どの止まるマス・押したマスで読んだかを添える
export type PathCourse = {
  stop: Position;
  through: Position[];
  // 残りの道が通るマス（止まるマスは除く）
  tiles: Position[];
  count: number;
  // 残りが 1 つならその道、マスでは狭められないときは残りのすべての道。ほかは空
  routes: PathRoute[];
};

type Choices = {
  actionChoices: MatchAction[];
  pathChoices: Position[];
  pathStops: Position[];
  // 今のコースを選ぶ段で読んだもの（画面が押すたびに core から読んで添える。読み終えるまでは無い）
  pathCourse?: PathCourse | null;
  // 読み終えるまでの間に見せる、1 つ前（最後に押したマスの前）のコース
  pathCourseWaiting?: PathCourse | null;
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
    ...(actions.includes("CHOOSE_PATH") ? choices.pathStops : []),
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

// 今のコースを選ぶ段で読んだコース（止まるマスと押したマスが今の選び方と同じときだけ。読み直している間の古いものは使わない）
function courseOf(
  targeting: Targeting | null,
  choices: Choices,
): PathCourse | undefined {
  const course = choices.pathCourse;
  if (targeting?.step !== "course" || !course) return undefined;
  const sameThrough =
    course.through.length === targeting.through.length &&
    course.through.every((tile, index) => same(tile, targeting.through[index]));
  return same(course.stop, targeting.stop) && sameThrough ? course : undefined;
}

// 決まったコース（残りが 1 つか、マスでは狭められずに切り替えて選んでいるもの）
function chosenRoute(
  targeting: Targeting | null,
  choices: Choices,
): PathRoute | undefined {
  const course = courseOf(targeting, choices);
  if (targeting?.step !== "course" || !course) return undefined;
  return course.routes[targeting.course] ?? course.routes[0];
}

// コースを前・次へ切り替える（マスでは狭められないときだけ。端から先は反対の端へ回る）
export function switchCourse(
  targeting: Targeting | null,
  delta: number,
  choices: Choices,
): Targeting | null {
  if (targeting?.step !== "course") return targeting;
  const count = courseOf(targeting, choices)?.routes.length ?? 0;
  if (count < 2) return targeting;
  return {
    ...targeting,
    course: (((targeting.course + delta) % count) + count) % count,
  };
}

// 「1 つ戻る」: 最後に押したマスを外す（押したマスが無ければそのまま。止まるマスを選び直すのは「やめる」）
export function stepBack(targeting: Targeting | null): Targeting | null {
  if (targeting?.step !== "course" || targeting.through.length === 0) {
    return targeting;
  }
  return { ...targeting, through: targeting.through.slice(0, -1), course: 0 };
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
  // コースを選ぶ段は、選ばなかった止まるマスを光らせず（どこに止まるのかを 1 つに見せるため。選び直しはやめるで 1 段目に戻る）、
  // 残りの道が通るマスを光らせる（押しても狭まらないマスも押せる）。コースが決まったら光らせない（2026-11-24 オーナー。core#204）
  if (targeting?.step === "course") {
    const course = courseOf(targeting, choices);
    return {
      hand: base.hand,
      tiles:
        course && !chosenRoute(targeting, choices)
          ? course.tiles.filter((tile) => !includes(targeting.through, tile))
          : [],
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
  // 分かれ道は止まるマスを押してコースを選ぶ段に入り、その段では光っているマスを押すたびに通るマスに足して狭める
  if (actions.includes("CHOOSE_PATH")) {
    if (targeting?.step === "course") {
      return same(targeting.stop, position) ||
        includes(targeting.through, position)
        ? targeting
        : {
            ...targeting,
            through: [...targeting.through, position],
            course: 0,
          };
    }
    if (includes(choices.pathStops, position)) {
      return { step: "course", stop: position, through: [], course: 0 };
    }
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
  | "hand"
  | "tiles"
  | "actions"
  | "selectedAction"
  | "stopTiles"
  | "passTiles"
  | "route"
  | "canStepBack"
  | "waitingTiles"
  | "selectedBlinks"
>;

const NO_DECISION: Decision = {
  selectedHand: null,
  selectedTiles: [],
  prompt: null,
  confirm: null,
  focus: null,
};

// 今押せるもの・予告・選んだもの・案内・中央の確認。stopped は止まったマス（配置・侵略の場所）、tileLabel はマスの呼び方
// （座標を読まなくてよいように、確認では「火属性の土地」等で呼ぶ）
export function targetingView(
  targeting: Targeting | null,
  choices: Choices,
  hand: Card[],
  stopped: Position,
  tileLabel: (position: Position) => string,
): TargetingView {
  const candidates = candidatesOf(targeting, choices, hand.length);
  const decision = decisionOf(targeting, choices, hand, stopped, tileLabel);
  // 分かれ道の予告: 止まるマスを選ぶ段は止まるマスだけ、コースを選ぶ段は選んだ止まるマスと、コースが決まったらその道
  // （1 段目で道まで見せると、同じマスへの道が重なって何を選ぶのかが見えにくいため。狭めている間は、残りの道が通るマスが押せる候補として
  // 光る。2026-11-24 オーナー。core#204）
  const choosingPath = choices.actionChoices.includes("CHOOSE_PATH");
  const route = choosingPath ? chosenRoute(targeting, choices) : undefined;
  const stopTiles =
    targeting === null && choosingPath
      ? choices.pathStops
      : targeting?.step === "course" && choosingPath
        ? [targeting.stop]
        : [];
  const passTiles = route
    ? unique(route.positions.slice(0, -1)).filter(
        (tile) => !includes(stopTiles, tile),
      )
    : [];
  return {
    ...decision,
    // 1 段目も何をするかを案内する（案内が無いと、何をしたらいいかわかりにくかった。2026-11-25 オーナー。core#204）
    prompt:
      targeting === null && choosingPath ? "止まるマスを選ぶ" : decision.prompt,
    actions: actionCards(choices),
    selectedAction: selectedActionOf(targeting, choices),
    stopTiles,
    passTiles,
    route: route?.positions ?? [],
    waitingTiles:
      choosingPath &&
      targeting?.step === "course" &&
      !courseOf(targeting, choices) &&
      choices.pathCourseWaiting &&
      same(choices.pathCourseWaiting.stop, targeting.stop)
        ? choices.pathCourseWaiting.tiles.filter(
            (tile) => !includes(targeting.through, tile),
          )
        : [],
    selectedBlinks: choosingPath && targeting?.step === "course",
    canStepBack:
      choosingPath &&
      targeting?.step === "course" &&
      targeting.through.length > 0,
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
          // 同じ名前の相手（NPC のアバターは同じものを何人でも選べる）を見分けるため、盤面の駒と同じ番号を添える
          options: spell.targets.map((player) =>
            send(`${player.name}（駒 ${player.index + 1}）に使う`, {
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
    return NO_DECISION;
  }
  if (targeting.step === "course") {
    // 分かれ道: 選んだ止まるマスと押したマスを選んだ印にし、カメラは止まるマスへ寄せる。コースが 1 つに決まるまでは確認を出さない
    // （2026-11-24 オーナー。core#204）
    const tiles = [targeting.stop, ...targeting.through];
    const course = courseOf(targeting, choices);
    const route = chosenRoute(targeting, choices);
    if (!course) {
      // 読み込みを待つ間も案内（と「1 つ戻る」「やめる」）を出したままにする
      return {
        ...NO_DECISION,
        selectedTiles: tiles,
        prompt: "通るマスを選ぶ",
        focus: targeting.stop,
      };
    }
    if (course.count === 0) {
      return { ...NO_DECISION, selectedTiles: tiles, focus: targeting.stop };
    }
    if (!route) {
      return {
        ...NO_DECISION,
        selectedTiles: tiles,
        prompt: "通るマスを選ぶ",
        focus: targeting.stop,
      };
    }
    const confirm = confirmOf(
      "この経路で進むでよろしいですか？",
      `${tileLabel(targeting.stop)}で止まる`,
      {
        tiles,
        options: [send("進む", { action: "path", path: route.path })],
        courses:
          course.routes.length > 1
            ? { index: targeting.course, count: course.routes.length }
            : null,
      },
    );
    // カメラは道の真ん中へ寄せる（止まるマスへ寄せると、進む順の矢印が確認の窓の外にはみ出したため）
    return {
      ...confirm,
      focus:
        route.positions[Math.floor((route.positions.length - 1) / 2)] ??
        targeting.stop,
    };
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
    courses = null,
  }: {
    hand?: number | null;
    tiles?: Position[];
    options: ConfirmOption[];
    courses?: { index: number; count: number } | null;
  },
): Decision {
  return {
    selectedHand: hand,
    selectedTiles: tiles,
    prompt: null,
    confirm: { title, note, options, courses },
    focus: tiles[0] ?? null,
  };
}
