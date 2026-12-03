import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  choicesAt,
  initialTargeting,
  pressAction,
  pressHand,
  pressTile,
  stepBack,
  switchCourse,
  targetingView,
} from "./targeting.ts";

const none = {
  actionChoices: [],
  pathChoices: [],
  pathStops: [],
  spellChoices: [],
  placeChoices: [],
  invadeChoices: [],
  relinquishChoices: [],
  levelUpChoices: [],
  exchangeChoices: [],
  elementChangeChoices: [],
  moveChoices: [],
};
const hand = [{ name: "ウルフ" }, { name: "ゴブリン" }, { name: "炎の矢" }];
const stopped = { x: 2, y: 0 };
const label = ({ x, y }: { x: number; y: number }) => `マス${x}-${y}`;

describe("targetingView", () => {
  it("nothing_chosen_after_stopping_lines_up_the_menu_cards_without_lighting_the_hand_or_territories", () => {
    const choices = {
      ...none,
      actionChoices: [
        "PLACE_CREATURE" as const,
        "LEVEL_UP_LAND" as const,
        "END_TURN" as const,
      ],
      placeChoices: [1],
      levelUpChoices: [{ x: 4, y: 0, level: 2, magic: 80, name: "ゴブリン" }],
    };
    const view = targetingView(null, choices, hand, stopped, label);
    // 配置の手札は、配置のメニューカードを選ぶまで光らせない（game#145）
    assert.deepEqual(view.hand, []);
    // 領地コマンドを使える領地は、行動カードを選ぶまで光らせない（game#76）
    assert.deepEqual(view.tiles, []);
    assert.deepEqual(view.actions, ["place", "levelUp", "endTurn"]);
    assert.equal(view.confirm, null);
  });

  it("choosing_the_place_menu_lights_the_placeable_hand_and_marks_the_stopped_tile", () => {
    const choices = {
      ...none,
      actionChoices: ["PLACE_CREATURE" as const, "END_TURN" as const],
      placeChoices: [1],
    };
    const pressed = pressAction("place", choices);
    assert.ok("targeting" in pressed);
    const view = targetingView(
      pressed.targeting,
      choices,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(view.hand, [1]);
    assert.deepEqual(view.selectedTiles, [stopped]);
    assert.equal(view.selectedAction, "place");
    assert.equal(view.confirm, null);
    // 手札を選ぶ段は案内を出さない（光る手札と選んだメニューの印で伝える。game#145）
    assert.equal(view.prompt, null);
  });

  it("choosing_the_exchanging_territory_lights_the_hand_without_a_prompt", () => {
    const choices = {
      ...none,
      actionChoices: ["EXCHANGE_CREATURE" as const],
      exchangeChoices: [
        { x: 4, y: 0, handIndex: 0, magic: 30, name: "ゴブリン" },
      ],
    };
    const view = targetingView(
      {
        step: "territory",
        position: { x: 4, y: 0 },
        command: "exchange",
        handIndex: null,
        to: null,
      },
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.prompt, null);
    assert.deepEqual(view.hand, [0]);
  });

  it("the_place_menu_stays_chosen_and_the_hand_stays_lit_while_confirming", () => {
    const choices = {
      ...none,
      actionChoices: ["PLACE_CREATURE" as const],
      placeChoices: [0, 1],
    };
    const targeting = pressHand({ step: "menu", menu: "place" }, 1, choices);
    const view = targetingView(targeting, choices, hand, stopped, label);
    assert.equal(view.confirm?.title, "ゴブリンを配置する");
    assert.equal(view.selectedAction, "place");
    // 確認を出している間も、ほかの配置できる手札を押して選び直せる
    assert.deepEqual(view.hand, [0]);
  });

  it("choosing_the_invade_menu_lights_only_the_hand_that_can_invade", () => {
    const choices = {
      ...none,
      actionChoices: ["INVADE_TERRITORY" as const, "PAY_TOLL" as const],
      invadeChoices: [0],
    };
    const view = targetingView(
      { step: "menu", menu: "invade" },
      choices,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(view.actions, ["invade", "payToll"]);
    assert.deepEqual(view.hand, [0]);
    assert.equal(view.selectedAction, "invade");
  });

  it("ending_the_turn_is_confirmed", () => {
    const choices = { ...none, actionChoices: ["END_TURN" as const] };
    const pressed = pressAction("endTurn", choices);
    assert.ok("targeting" in pressed);
    const view = targetingView(
      pressed.targeting,
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ターンを終える");
    assert.equal(view.selectedAction, "endTurn");
  });

  it("rolling_is_sent_right_away", () => {
    const choices = { ...none, actionChoices: ["ROLL_DICE" as const] };
    assert.deepEqual(pressAction("roll", choices), {
      send: { action: "roll" },
    });
  });

  it("exchange_cards_are_not_lit_before_the_territory_is_chosen", () => {
    const choices = {
      ...none,
      actionChoices: ["EXCHANGE_CREATURE" as const],
      exchangeChoices: [
        { x: 4, y: 0, handIndex: 0, magic: 30, name: "ゴブリン" },
      ],
    };
    assert.deepEqual(
      targetingView(null, choices, hand, stopped, label).hand,
      [],
    );
  });

  it("pressing_a_placeable_card_selects_it_and_the_stopped_tile_and_confirms", () => {
    const choices = {
      ...none,
      actionChoices: ["PLACE_CREATURE" as const],
      placeChoices: [0, 1],
    };
    const view = targetingView(
      pressHand(null, 0, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(view.confirm, {
      title: "ウルフを配置する",
      note: "マス2-0",
      courses: null,
      options: [
        {
          kind: "send",
          label: "配置する",
          send: { action: "place", handIndex: 0 },
        },
      ],
    });
    assert.equal(view.selectedHand, 0);
    assert.deepEqual(view.selectedTiles, [stopped]);
    assert.deepEqual(view.focus, stopped);
    // 確認中も、ほかの候補のカードは押せる（押すと選び直す）
    assert.deepEqual(view.hand, [1]);
  });

  it("discarding_lights_every_card_and_confirms_the_pressed_one", () => {
    const choices = { ...none, actionChoices: ["DISCARD_CARD" as const] };
    assert.deepEqual(
      targetingView(null, choices, hand, stopped, label).hand,
      [0, 1, 2],
    );
    const view = targetingView(
      pressHand(null, 1, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ゴブリンを捨てる");
    assert.deepEqual(view.hand, [0, 2]);
  });
});

describe("spell_targeting", () => {
  const spell = (
    targets: { index: number; name: string }[],
    targetPositions: { x: number; y: number; name: string }[],
  ) => ({
    ...none,
    actionChoices: ["USE_SPELL" as const, "ROLL_DICE" as const],
    spellChoices: [{ handIndex: 2, targets, targetPositions }],
  });

  it("a_spell_without_targets_is_confirmed_right_away", () => {
    const choices = spell([], []);
    const view = targetingView(
      pressHand(null, 2, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "炎の矢を使う");
  });

  it("a_player_targeting_spell_offers_each_player_with_the_piece_number_in_the_confirm", () => {
    // 同じ名前の相手も、駒の番号（席の番号 + 1）で見分けられる
    const choices = spell(
      [
        { index: 1, name: "ゴリガン" },
        { index: 2, name: "ゴリガン" },
      ],
      [],
    );
    const view = targetingView(
      pressHand(null, 2, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(
      view.confirm?.options.map((option) => option.label),
      ["ゴリガン（駒 2）に使う", "ゴリガン（駒 3）に使う"],
    );
  });

  it("a_creature_targeting_spell_waits_for_a_tile_and_keeps_the_other_targets_pressable", () => {
    const choices = spell(
      [],
      [
        { x: 1, y: 0, name: "ゴブリン" },
        { x: 3, y: 0, name: "ウルフ" },
      ],
    );
    const chosen = pressHand(null, 2, choices);
    const waiting = targetingView(chosen, choices, hand, stopped, label);
    assert.equal(waiting.confirm, null);
    assert.deepEqual(waiting.tiles, [
      { x: 1, y: 0 },
      { x: 3, y: 0 },
    ]);
    const view = targetingView(
      pressTile(chosen, { x: 3, y: 0 }, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ウルフに炎の矢を使う");
    assert.deepEqual(view.selectedTiles, [{ x: 3, y: 0 }]);
    assert.deepEqual(view.tiles, [{ x: 1, y: 0 }]);
  });

  it("a_single_creature_target_is_chosen_without_pressing_the_tile", () => {
    const choices = spell([], [{ x: 1, y: 0, name: "ゴブリン" }]);
    const view = targetingView(
      pressHand(null, 2, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ゴブリンに炎の矢を使う");
  });
});

describe("path_targeting", () => {
  // (2,0) と (0,2) に止まれる。コースは core が狭めて返す（matchPathCourse）
  const fork = {
    ...none,
    actionChoices: ["CHOOSE_PATH" as const],
    pathChoices: [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ],
    pathStops: [
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ],
  };
  const toCorner = { x: 0, y: 2 };
  const viaTop = {
    path: [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
    positions: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, toCorner],
  };
  const viaLeft = {
    path: [{ x: 0, y: 1 }],
    positions: [{ x: 0, y: 1 }, { x: 1, y: 1 }, toCorner],
  };
  // core が読んだコースを添えた選択肢
  const withCourse = (
    through: { x: number; y: number }[],
    tiles: { x: number; y: number }[],
    count: number,
    routes: (typeof viaTop)[],
  ) => ({
    ...fork,
    pathCourse: { stop: toCorner, through, tiles, count, routes },
  });

  it("before_choosing_only_the_stops_are_lit", () => {
    const view = targetingView(null, fork, hand, stopped, label);
    // 押すのは止まるマスで、隣の 1 マス目は押す候補にしない。道は止まるマスを選ぶまで見せない
    assert.deepEqual(view.tiles, fork.pathStops);
    assert.deepEqual(view.stopTiles, fork.pathStops);
    assert.deepEqual(view.passTiles, []);
    assert.deepEqual(view.route, []);
    assert.equal(view.prompt, "止まるマスを選ぶ");
  });

  it("after_choosing_a_stop_the_tiles_of_the_remaining_courses_are_lit_without_the_other_stops", () => {
    const pressed = pressTile(null, toCorner, fork);
    assert.deepEqual(pressed, {
      step: "course",
      stop: toCorner,
      through: [],
      course: 0,
    });
    const tiles = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];
    const view = targetingView(
      pressed,
      withCourse([], tiles, 3, []),
      hand,
      stopped,
      label,
    );
    assert.deepEqual(view.stopTiles, [toCorner]);
    assert.deepEqual(view.tiles, tiles);
    assert.deepEqual(view.selectedTiles, [toCorner]);
    assert.equal(view.prompt, "通るマスを選ぶ");
    assert.equal(view.confirm, null);
    assert.equal(view.canStepBack, false);
  });

  it("while_waiting_for_the_course_the_previous_lit_tiles_stay_as_marks_and_the_prompt_stays", () => {
    const pressed = pressTile(
      pressTile(null, toCorner, fork),
      { x: 1, y: 0 },
      fork,
    );
    const view = targetingView(
      pressed,
      {
        ...fork,
        pathCourse: null,
        pathCourseWaiting: {
          stop: toCorner,
          through: [],
          tiles: [
            { x: 1, y: 0 },
            { x: 0, y: 1 },
          ],
          count: 3,
          routes: [],
        },
      },
      hand,
      stopped,
      label,
    );
    // 押したマスを除いて見るだけの印で残し、押せる候補にはしない
    assert.deepEqual(view.waitingTiles, [{ x: 0, y: 1 }]);
    assert.deepEqual(view.tiles, []);
    assert.equal(view.prompt, "通るマスを選ぶ");
    assert.equal(view.canStepBack, true);
  });

  it("courses_read_for_another_choice_are_not_used", () => {
    // 押したマスが変わった後、読み直すまでは前のコースで光らせない
    const pressed = pressTile(
      pressTile(null, toCorner, fork),
      { x: 1, y: 0 },
      fork,
    );
    const view = targetingView(
      pressed,
      withCourse([], [{ x: 1, y: 0 }], 3, []),
      hand,
      stopped,
      label,
    );
    assert.deepEqual(view.tiles, []);
    assert.equal(view.confirm, null);
    assert.deepEqual(view.selectedTiles, [toCorner, { x: 1, y: 0 }]);
  });

  it("pressing_lit_tiles_adds_them_in_order_and_one_left_asks_to_go_with_arrows_along_it", () => {
    const pressed = pressTile(
      pressTile(null, toCorner, fork),
      { x: 1, y: 0 },
      fork,
    );
    assert.deepEqual(pressed, {
      step: "course",
      stop: toCorner,
      through: [{ x: 1, y: 0 }],
      course: 0,
    });
    const view = targetingView(
      pressed,
      withCourse([{ x: 1, y: 0 }], viaTop.positions.slice(0, -1), 1, [viaTop]),
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "この経路で進むでよろしいですか？");
    assert.equal(view.confirm?.note, "マス0-2で止まる");
    assert.equal(view.confirm?.courses, null);
    assert.deepEqual(view.confirm?.options[0]?.send, {
      action: "path",
      path: viaTop.path,
    });
    // 決まったら、進む順を矢印で描き、ほかのマスは光らせない
    assert.deepEqual(view.route, viaTop.positions);
    assert.deepEqual(view.tiles, []);
    assert.equal(view.canStepBack, true);
  });

  it("step_back_removes_the_last_pressed_tile", () => {
    const first = pressTile(null, toCorner, fork);
    const pressed = pressTile(
      pressTile(first, { x: 1, y: 0 }, fork),
      { x: 1, y: 1 },
      fork,
    );
    assert.deepEqual(stepBack(stepBack(pressed)), first);
    // 押したマスが無ければそのまま（止まるマスの選び直しは「やめる」）
    assert.deepEqual(stepBack(first), first);
  });

  it("courses_that_tiles_cannot_narrow_switch_around_with_previous_and_next", () => {
    const pressed = pressTile(null, toCorner, fork);
    const choices = withCourse([], [], 2, [viaTop, viaLeft]);
    const first = targetingView(pressed, choices, hand, stopped, label);
    assert.deepEqual(first.confirm?.courses, { index: 0, count: 2 });
    assert.deepEqual(first.route, viaTop.positions);

    const next = switchCourse(pressed, 1, choices);
    const second = targetingView(next, choices, hand, stopped, label);
    assert.deepEqual(second.confirm?.courses, { index: 1, count: 2 });
    assert.deepEqual(second.route, viaLeft.positions);
    assert.deepEqual(second.confirm?.options[0]?.send, {
      action: "path",
      path: viaLeft.path,
    });
    // 端から先は反対の端へ回る
    assert.deepEqual(switchCourse(next, 1, choices), pressed);
    assert.deepEqual(switchCourse(pressed, -1, choices), next);
  });
});

describe("tile_targeting", () => {
  it("a_single_territory_to_relinquish_starts_at_the_confirm", () => {
    const choices = {
      ...none,
      actionChoices: ["RELINQUISH_TERRITORY" as const],
      relinquishChoices: [{ x: 4, y: 0, name: "ゴブリン", magic: 80 }],
    };
    const view = targetingView(
      initialTargeting(choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ゴブリンを手放す");
    assert.equal(view.confirm?.note, "マス4-0・魔力 +80");
  });

  it("several_territories_to_relinquish_are_chosen_on_the_board", () => {
    const choices = {
      ...none,
      actionChoices: ["RELINQUISH_TERRITORY" as const],
      relinquishChoices: [
        { x: 4, y: 0, name: "ゴブリン", magic: 80 },
        { x: 5, y: 0, name: "ウルフ", magic: 80 },
      ],
    };
    assert.equal(initialTargeting(choices), null);
  });
});

describe("territory_targeting", () => {
  const territory = {
    ...none,
    actionChoices: [
      "LEVEL_UP_LAND" as const,
      "EXCHANGE_CREATURE" as const,
      "MOVE_CREATURE" as const,
    ],
    levelUpChoices: [
      { x: 4, y: 0, level: 2, magic: 80, name: "ゴブリン" },
      { x: 4, y: 0, level: 3, magic: 200, name: "ゴブリン" },
    ],
    exchangeChoices: [
      { x: 4, y: 0, handIndex: 0, magic: 30, name: "ゴブリン" },
    ],
    moveChoices: [{ x: 6, y: 0, to: { x: 7, y: 0 }, name: "ウルフ" }],
  };

  it("a_command_card_lights_its_territories_and_the_pressed_one_is_confirmed", () => {
    const choices = {
      ...territory,
      levelUpChoices: [
        ...territory.levelUpChoices,
        { x: 5, y: 0, level: 2, magic: 80, name: "ウルフ" },
      ],
    };
    const pressed = pressAction("levelUp", choices);
    assert.ok("targeting" in pressed);
    const waiting = targetingView(
      pressed.targeting,
      choices,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(waiting.tiles, [
      { x: 4, y: 0 },
      { x: 5, y: 0 },
    ]);
    assert.equal(waiting.selectedAction, "levelUp");
    const view = targetingView(
      pressTile(pressed.targeting, { x: 5, y: 0 }, choices),
      choices,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ウルフの土地のレベルを上げる");
  });

  it("level_up_offers_each_level_with_its_cost", () => {
    const view = targetingView(
      {
        step: "territory",
        position: { x: 4, y: 0 },
        command: "levelUp",
        handIndex: null,
        to: null,
      },
      territory,
      hand,
      stopped,
      label,
    );
    assert.deepEqual(
      view.confirm?.options.map((option) => option.label),
      ["レベル 2 にする（魔力 -80）", "レベル 3 にする（魔力 -200）"],
    );
  });

  it("exchange_lights_the_exchangeable_cards_and_then_confirms", () => {
    const chosen = {
      step: "territory" as const,
      position: { x: 4, y: 0 },
      command: "exchange" as const,
      handIndex: null,
      to: null,
    };
    const waiting = targetingView(chosen, territory, hand, stopped, label);
    assert.deepEqual(waiting.hand, [0]);
    assert.deepEqual(waiting.selectedTiles, [{ x: 4, y: 0 }]);
    assert.equal(waiting.confirm, null);
    const view = targetingView(
      pressHand(chosen, 0, territory),
      territory,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ゴブリンをウルフと交換する");
    assert.equal(view.confirm?.note, "マス4-0・魔力 -30");
  });

  it("a_command_with_a_single_territory_and_a_single_destination_goes_straight_to_the_confirm", () => {
    const pressed = pressAction("move", territory);
    assert.ok("targeting" in pressed);
    const view = targetingView(
      pressed.targeting,
      territory,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "ウルフを動かす");
    assert.deepEqual(view.selectedTiles, [{ x: 7, y: 0 }]);
  });
});

describe("choicesAt", () => {
  it("選んだ領地の選択肢だけを返す", () => {
    const A = { x: 1, y: 0 };
    const B = { x: 2, y: 0 };
    const levels = [
      { ...A, level: 2 },
      { ...A, level: 3 },
      { ...B, level: 2 },
    ];
    assert.deepEqual(
      choicesAt(levels, A).map((choice) => choice.level),
      [2, 3],
    );
  });
});
