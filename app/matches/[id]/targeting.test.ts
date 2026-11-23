import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  initialTargeting,
  pressAction,
  pressHand,
  pressTile,
  targetingView,
} from "./targeting.ts";

const none = {
  actionChoices: [],
  pathChoices: [],
  pathRoutes: [],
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

  it("a_player_targeting_spell_offers_each_player_in_the_confirm", () => {
    const choices = spell(
      [
        { index: 1, name: "ゴリガン" },
        { index: 2, name: "炎の剣士" },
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
      ["ゴリガンに使う", "炎の剣士に使う"],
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
  const fork = {
    ...none,
    actionChoices: ["CHOOSE_PATH" as const],
    pathChoices: [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ],
    pathRoutes: [
      {
        to: { x: 1, y: 0 },
        positions: [
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
        choosesAgain: false,
      },
      {
        to: { x: 0, y: 1 },
        positions: [
          { x: 0, y: 1 },
          { x: 0, y: 2 },
        ],
        choosesAgain: true,
      },
    ],
  };

  it("before_choosing_the_stops_are_pressed_and_every_route_is_previewed", () => {
    const view = targetingView(null, fork, hand, stopped, label);
    // 押すのは止まるマスで、隣の 1 マス目は押す候補にしない
    assert.deepEqual(view.tiles, [
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ]);
    assert.deepEqual(view.stopTiles, [
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ]);
    assert.deepEqual(view.passTiles, [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ]);
  });

  it("pointing_a_stop_previews_only_its_route", () => {
    const view = targetingView(null, fork, hand, stopped, label, {
      x: 0,
      y: 2,
    });
    assert.deepEqual(view.stopTiles, [{ x: 0, y: 2 }]);
    assert.deepEqual(view.passTiles, [{ x: 0, y: 1 }]);
  });

  it("pressing_a_stop_chooses_its_direction_and_confirms_where_it_stops", () => {
    const view = targetingView(
      pressTile(null, { x: 2, y: 0 }, fork),
      fork,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "マス2-0で止まる");
    assert.equal(view.confirm?.note, null);
    assert.deepEqual(view.selectedTiles, [{ x: 2, y: 0 }]);
    assert.deepEqual(view.stopTiles, [{ x: 2, y: 0 }]);
    assert.deepEqual(view.passTiles, [{ x: 1, y: 0 }]);
    assert.deepEqual(view.focus, { x: 2, y: 0 });
    // 送るのはその方向の行き先（隣のマス）
    assert.deepEqual(view.confirm?.options[0], {
      kind: "send",
      label: "進む",
      send: { action: "path", x: 1, y: 0 },
    });
    // 確認中も、ほかの止まるマスは押せる（押すと選び直す）
    assert.deepEqual(view.tiles, [{ x: 0, y: 2 }]);
  });

  it("a_route_ending_at_the_next_fork_says_the_path_is_chosen_again", () => {
    const view = targetingView(
      pressTile(null, { x: 0, y: 2 }, fork),
      fork,
      hand,
      stopped,
      label,
    );
    assert.equal(view.confirm?.title, "マス0-2で止まる");
    assert.equal(view.confirm?.note, "そこでもう一度、行き先を選ぶ");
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
