import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { UNSELECTABLE_REASON_LABELS } from "../../messages.ts";
import type { MatchFrame, PlayEvent } from "./match-frame.ts";
import {
  afterStages,
  BATTLE_ITEM_REVEAL_MS,
  battleKey,
  battleStartedIn,
  beforeStages,
  CAMERA_MOVE_MS,
  CARD_BURST_MS,
  CHECKPOINT_SHOWN_MS,
  CONQUEST_STAGE_MS,
  CONQUEST_STAGES,
  CREATURE_LEAP_MS,
  CREATURE_PERCH_MS,
  cameraReturnsAfter,
  cameraStaysFor,
  cardMotionPhases,
  checkpointMarks,
  checkpointPassedShown,
  closesUpBefore,
  closeUpPosition,
  conquestShown,
  DEBUG_LOG_CHUNK,
  DICE_LAND_MS,
  DICE_MERGE_MS,
  DICE_MERGED_MS,
  DICE_RESULT_MS,
  DICE_RISE_MS,
  DICE_RISEN_MS,
  DICE_SPIN_MS,
  debugLogRows,
  diceRollStages,
  diceWalkStages,
  frameAtRevision,
  frameCardInput,
  headingsFromEvents,
  inspectedPanel,
  justRolled,
  lapBonusShown,
  MOTION_SPEED_LABELS,
  type MotionSpeed,
  magicText,
  motionParts,
  motionSpeedFor,
  olderDebugLogCursor,
  openingDebugLogCursor,
  othersHandPick,
  RELINQUISH_STAGE_MS,
  RELINQUISH_STAGES,
  scaledStages,
  showsBattleResult,
  showsCenterDice,
  stageAt,
  startFrame,
  stepHeading,
  tileEffectKind,
  turnBubble,
  unselectableReason,
} from "./match-screen.ts";

// 再生の 1 歩の待ち（当てる前の段と、直前の出来事を当てた後の段の和。motionParts）
function screenEventDurationMs(
  event: PlayEvent,
  frame?: MatchFrame,
  last: PlayEvent | null = null,
  viewer = -1,
): number {
  return motionDurationMs(event, frame as MatchFrame, "normal", last, viewer);
}

function motionDurationMs(
  event: PlayEvent,
  frame: MatchFrame,
  speed: MotionSpeed,
  last: PlayEvent | null = null,
  viewer = -1,
): number {
  const { lead, hold } = motionParts(event, frame, speed, last, viewer);
  return lead + hold;
}

// 当てた後に見せる段（show）の長さ
function shownMs(event: PlayEvent | null): number {
  return (
    afterStages(event, undefined, null).find((part) => part.name === "show")
      ?.ms ?? 0
  );
}

describe("turnBubble", () => {
  it("own_turn_says_you", () => {
    assert.deepEqual(turnBubble("ROLLING", { index: 0, name: "まじょ" }, 0), {
      who: "あなたの番",
      what: "サイコロを振る",
    });
  });

  it("center_dice_only_while_walking_or_choosing_a_path", () => {
    const frame = (
      dice: number | null,
      remainingSteps: number,
      phase: string | null = null,
    ) =>
      ({ dice, remainingSteps, phase }) as unknown as Parameters<
        typeof showsCenterDice
      >[0];
    // 歩く途中（core は段階を返さない）
    assert.equal(showsCenterDice(frame(6, 4)), true);
    // 振った直後も出す（1 個ずつの目を回して見せる）
    assert.equal(showsCenterDice(frame(6, 6)), true);
    assert.equal(showsCenterDice(frame(6, 3, "CHOOSING_PATH")), true);
    // 歩き終えた後（配置・侵略などの場面）は、目が残っていても出さない
    assert.equal(showsCenterDice(frame(6, 0)), false);
    assert.equal(showsCenterDice(frame(null, 0)), false);
  });

  it("center_dice_is_hidden_after_stopping_with_steps_left", () => {
    const frame = (phase: string) =>
      ({ dice: 6, remainingSteps: 3, phase }) as unknown as Parameters<
        typeof showsCenterDice
      >[0];
    // 目標の魔力に届いて拠点に戻って勝つと、歩数を残して終わる（game#144）
    assert.equal(showsCenterDice(frame("ENDED")), false);
    assert.equal(showsCenterDice(frame("PLACING")), false);
    assert.equal(showsCenterDice(frame("ATTACKING")), false);
  });

  it("ended_match_has_no_bubble", () => {
    assert.equal(turnBubble("ENDED", { index: 0, name: "まじょ" }, 0), null);
  });

  it("other_turn_says_name", () => {
    assert.deepEqual(
      turnBubble("CHOOSING_PATH", { index: 1, name: "ゴリガン" }, 0),
      { who: "ゴリガンの番", what: "行き先を選ぶ" },
    );
  });

  it("no_phase_hides_bubble", () => {
    assert.equal(turnBubble(null, { index: 0, name: "まじょ" }, 0), null);
  });
});

describe("frameCardInput", () => {
  it("creature_fills_missing_lists", () => {
    const input = frameCardInput({
      __typename: "CreatureCardInfo",
      id: "a",
      name: "ウルフ",
      cost: 10,
      rarity: "NORMAL",
      elements: ["FIRE"],
      attack: 20,
      hitPoints: 30,
    });
    assert.equal(input.__typename, "CreatureCardInfo");
    if (input.__typename === "CreatureCardInfo") {
      assert.deepEqual(input.effects, []);
      assert.deepEqual(input.itemRestrictions, []);
      assert.equal(input.attack, 20);
    }
  });

  it("spell_keeps_effect", () => {
    const input = frameCardInput({
      __typename: "SpellCardInfo",
      id: "e",
      name: "E",
      cost: 10,
      rarity: "NORMAL",
      effect: { __typename: "DrawCardsSpellEffect", count: 1 },
    });
    assert.equal(input.__typename, "SpellCardInfo");
  });
});

describe("magicText", () => {
  it("adds_thousands_separator", () => {
    assert.equal(magicText(1480), "1,480");
    assert.equal(magicText(600), "600");
  });
});

describe("screenEventDurationMs", () => {
  const event = (__typename: string) =>
    ({ __typename, revision: 1 }) as Parameters<
      typeof screenEventDurationMs
    >[0];

  it("item_choice_events_are_shown_longer_than_battle_steps", () => {
    for (const name of [
      "MatchItemChosenEvent",
      "MatchCreatureAsItemChosenEvent",
      "MatchItemChoiceConcealedEvent",
      "MatchItemSkippedEvent",
    ]) {
      assert.equal(screenEventDurationMs(event(name)), 1500);
    }
  });

  // 出した出来事は戦闘が始まった直後に続けて届き、伏せ札を表に返した後に名札の魔力を減らすだけなので間を置かない（core#185）
  it("items_used_right_before_the_battle_do_not_wait", () => {
    for (const name of ["MatchItemUsedEvent", "MatchCreatureUsedAsItemEvent"]) {
      assert.equal(screenEventDurationMs(event(name)), 0);
    }
  });

  it("invasion_from_hand_flies_the_card_and_lands_beside_before_the_battle", () => {
    assert.deepEqual(
      cardMotionPhases(event("MatchTerritoryInvadedEvent"), undefined, -1).map(
        (part) => part.phase,
      ),
      ["fly", "burst", "perch"],
    );
    assert.equal(
      screenEventDurationMs(event("MatchTerritoryInvadedEvent")),
      CAMERA_MOVE_MS + CARD_BURST_MS + CREATURE_PERCH_MS,
    );
  });

  it("close_up_is_held_then_camera_returns_before_next_event", () => {
    // 配置を当てた後: 起き上がるのを見せる 1200ms ＋ カメラが引く 600ms ＋ 次の出来事の前の間
    assert.equal(
      screenEventDurationMs(
        event("MatchCardDrawnEvent"),
        undefined,
        event("MatchCreaturePlacedEvent"),
      ),
      1200 + 600 + 300,
    );
    assert.equal(
      screenEventDurationMs(
        event("MatchPieceMovedEvent"),
        undefined,
        event("MatchTollPaidEvent"),
      ),
      1200 + 600 + 380,
    );
    // 続けて手放すときも、引いてから寄り直す（手放すの前の間に寄る）
    assert.equal(
      screenEventDurationMs(
        event("MatchTerritoryRelinquishedEvent"),
        undefined,
        event("MatchTollPaidEvent"),
      ),
      1200 + 600 + 1000,
    );
  });

  it("invasion_close_up_is_not_returned_before_battle", () => {
    assert.equal(
      cameraReturnsAfter(event("MatchTerritoryInvadedEvent")),
      false,
    );
    assert.equal(cameraReturnsAfter(event("MatchCreaturePlacedEvent")), true);
    assert.equal(cameraReturnsAfter(null), false);
    assert.equal(shownMs(event("MatchPieceMovedEvent")), 0);
  });

  it("drawn_card_is_held_until_it_flies_from_the_deck_and_into_the_hand", () => {
    // 山札から飛ぶ 300 ＋ 表に返る 250 ＋ 見せる 800 ＋ 手札・名札へ入る 400（game#133）
    assert.equal(shownMs(event("MatchCardDrawnEvent")), 1750);
  });

  it("placing_waits_for_the_card_to_fly_to_the_tile", () => {
    // カメラが寄る間に飛ぶ 600 ＋ 光になる 250（game#133）
    assert.equal(
      screenEventDurationMs(event("MatchCreaturePlacedEvent")),
      600 + 250,
    );
    // 寄る 600 ＋ 戻るカードが手札へ 600 ＋ 飛ぶ 500 ＋ 光になる 250
    assert.equal(
      screenEventDurationMs(event("MatchCreatureExchangedEvent")),
      600 + 600 + 500 + 250,
    );
  });

  it("other_events_keep_debug_durations", () => {
    assert.equal(screenEventDurationMs(event("MatchCardDrawnEvent")), 300);
    assert.equal(
      screenEventDurationMs(event("MatchCreatureStruckEvent")),
      1200,
    );
  });
});

describe("showsBattleResult", () => {
  const frameWith = (highlight: unknown) =>
    ({ battle: { highlight } }) as unknown as Parameters<
      typeof showsBattleResult
    >[0];

  it("result_just_shown_holds_next_event", () => {
    const frame = frameWith({ part: "result" });
    assert.equal(showsBattleResult(frame), true);
    assert.equal(
      screenEventDurationMs(
        { __typename: "MatchTurnEndedEvent", revision: 2 } as Parameters<
          typeof screenEventDurationMs
        >[0],
        frame,
      ),
      1800,
    );
  });

  it("after_next_event_result_is_closed", () => {
    assert.equal(showsBattleResult(frameWith(null)), false);
    assert.equal(showsBattleResult(undefined), false);
  });
});

describe("盤面で破壊されたときの効果", () => {
  const destroyed = {
    battle: null,
    boardDestroyedAt: { x: 2, y: 0 },
  } as unknown as MatchFrame;
  const effect = {
    __typename: "MatchDestructionCreatureEffectActivatedEvent",
    revision: 10,
  } as PlayEvent;
  const returned = {
    __typename: "MatchCardReturnedToHandEvent",
    revision: 11,
  } as PlayEvent;

  it("board_destruction_effects_are_shown_at_the_destroyed_tile_before_they_apply", () => {
    // 効果の名前の札（900）と、手札へ飛ぶカード（700）を当てる前に見せる（game#152）
    assert.deepEqual(cardMotionPhases(effect, destroyed, 0), [
      { phase: "aftermath", ms: 900 },
    ]);
    assert.deepEqual(cardMotionPhases(returned, destroyed, 0), [
      { phase: "aftermathFly", ms: 700 },
    ]);
  });

  it("battle_destruction_effects_wait_for_the_invasion_result", () => {
    const inBattle = { ...destroyed, battle: {} } as unknown as MatchFrame;
    assert.deepEqual(cardMotionPhases(effect, inBattle, 0), []);
  });
});

describe("conquestShown", () => {
  const conquered = {
    battle: { highlight: { part: "result" }, result: "conquered" },
  } as unknown as Parameters<typeof conquestShown>[1];
  const repelled = {
    battle: { highlight: { part: "result" }, result: "repelled" },
  } as unknown as Parameters<typeof conquestShown>[1];
  const succeeded = {
    __typename: "MatchInvasionSucceededEvent",
    revision: 5,
    position: { x: 2, y: 0 },
  } as Parameters<typeof conquestShown>[0];
  const next = { __typename: "MatchTurnEndedEvent", revision: 6 } as Parameters<
    typeof screenEventDurationMs
  >[0];

  it("conquered_result_is_followed_by_the_charge_on_the_board", () => {
    assert.deepEqual(conquestShown(succeeded, conquered), { x: 2, y: 0 });
    // 結果の札 1800 ＋ 寄る 600 ＋ 溜める 250 ＋ 突進 150 ＋ ぶつかる 120 ＋ 吹き飛ぶ 450 ＋ 色が移る 500 ＋ 弾む 400 ＋ 引く 600
    // （game#140）
    assert.equal(
      screenEventDurationMs(next, conquered, succeeded),
      1800 + 600 + 250 + 150 + 120 + 450 + 500 + 400 + 600,
    );
  });

  it("destruction_effects_in_battle_are_shown_on_the_board_before_the_camera_pulls_back", () => {
    // 戦闘の間に届いた「破壊されたとき」の効果は、奪う段の後・引く前に、光る札（900）と飛ぶ（700）の段で見せる（game#152）
    const withAftermath = {
      battle: {
        highlight: { part: "result" },
        result: "conquered",
        aftermath: [
          { kind: "effect", owner: 1, effect: "RETURN_TO_HAND_ON_DESTRUCTION" },
          { kind: "returned", owner: 1, card: { name: "フェニックス" } },
        ],
      },
    } as unknown as Parameters<typeof conquestShown>[1];
    assert.equal(
      screenEventDurationMs(next, withAftermath, succeeded),
      1800 + 600 + 250 + 150 + 120 + 450 + 500 + 400 + 900 + 700 + 600,
    );
  });

  it("repelled_invasion_has_no_fall", () => {
    assert.equal(conquestShown(succeeded, repelled), null);
    assert.equal(screenEventDurationMs(next, repelled, succeeded), 1800);
  });

  it("fall_is_shown_only_right_after_the_result", () => {
    assert.equal(conquestShown(null, conquered), null);
    assert.equal(
      conquestShown(succeeded, {
        battle: { highlight: null, result: "conquered" },
      } as unknown as Parameters<typeof conquestShown>[1]),
      null,
    );
  });
});

describe("cardMotionPhases", () => {
  const frame = {
    participants: [{ hand: [{}] }, { hand: [{}, {}] }],
  } as unknown as Parameters<typeof cardMotionPhases>[1];
  const placed = (participant: number) =>
    ({
      __typename: "MatchCreaturePlacedEvent",
      revision: 1,
      participant,
      handIndex: 0,
      placeChoices: [0],
    }) as NonNullable<Parameters<typeof cardMotionPhases>[0]>;

  it("others_placing_spreads_the_hand_then_flies_the_card", () => {
    assert.deepEqual(
      cardMotionPhases(placed(1), frame, 0).map((part) => part.phase),
      ["hand", "fly", "burst"],
    );
  });

  it("own_placing_flies_without_spreading_the_hand_again", () => {
    assert.deepEqual(
      cardMotionPhases(placed(0), frame, 0).map((part) => part.phase),
      ["fly", "burst"],
    );
  });

  it("exchange_returns_the_creature_before_the_card_flies", () => {
    assert.deepEqual(
      cardMotionPhases(
        {
          __typename: "MatchCreatureExchangedEvent",
          revision: 1,
          participant: 0,
        } as Parameters<typeof cardMotionPhases>[0],
        frame,
        0,
      ).map((part) => part.phase),
      ["zoom", "return", "fly", "burst"],
    );
  });

  it("phases_add_up_to_the_wait_before_the_event", () => {
    const phases = cardMotionPhases(placed(1), frame, 0);
    assert.equal(
      phases.reduce((sum, part) => sum + part.ms, 0),
      screenEventDurationMs(placed(1), frame, null, 0),
    );
  });

  it("other_events_have_no_card_motion", () => {
    assert.deepEqual(
      cardMotionPhases(
        { __typename: "MatchTollPaidEvent", revision: 1 } as Parameters<
          typeof cardMotionPhases
        >[0],
        frame,
        0,
      ),
      [],
    );
    assert.deepEqual(cardMotionPhases(null, frame, 0), []);
  });
});

describe("stageAt", () => {
  const stages = [
    { name: "hand", ms: 100 },
    { name: "fly", ms: 50 },
  ];

  it("stage_is_found_by_elapsed_time", () => {
    assert.equal(stageAt(stages, 0), "hand");
    assert.equal(stageAt(stages, 99), "hand");
    assert.equal(stageAt(stages, 100), "fly");
  });

  it("after_all_stages_there_is_none", () => {
    assert.equal(stageAt(stages, 150), null);
    assert.equal(stageAt([], 0), null);
  });
});

describe("afterStages and beforeStages", () => {
  const event = (fields: Record<string, unknown>) =>
    ({ revision: 2, ...fields }) as unknown as PlayEvent;
  const frame = {
    battle: null,
    currentParticipant: 1,
  } as unknown as MatchFrame;
  const names = (stages: { name: string }[]) => stages.map((part) => part.name);

  it("placed_is_shown_then_the_camera_returns", () => {
    assert.deepEqual(
      afterStages(
        event({ __typename: "MatchCreaturePlacedEvent" }),
        frame,
        null,
      ),
      [
        { name: "show", ms: 1200, scale: "hold" },
        { name: "back", ms: CAMERA_MOVE_MS, scale: "hold" },
      ],
    );
  });

  it("relinquished_shows_sink_unstack_drain_and_gain_then_the_camera_returns", () => {
    assert.deepEqual(
      afterStages(
        event({
          __typename: "MatchTerritoryRelinquishedEvent",
          position: { x: 1, y: 0 },
        }),
        frame,
        null,
      ),
      [
        ...RELINQUISH_STAGES.map((name, index) => ({
          name,
          ms: RELINQUISH_STAGE_MS[index],
          scale: "hold",
        })),
        { name: "back", ms: CAMERA_MOVE_MS, scale: "hold" },
      ],
    );
  });

  it("failed_invasion_shows_the_defender_counter_then_knocks_away_or_sends_back_after_the_result", () => {
    const repelled = {
      battle: { highlight: { part: "result" }, result: "repelled" },
    } as unknown as MatchFrame;
    const failed = (fields: Record<string, unknown>) =>
      event({
        __typename: "MatchInvasionFailedEvent",
        position: { x: 1, y: 0 },
        returnedTo: null,
        returnedToHand: false,
        ...fields,
      });
    const after = (fields: Record<string, unknown>) =>
      names(afterStages(failed(fields), repelled, null));
    // 倒された: 守る立ち絵が踏み込んでぶつかり、攻めた立ち絵が吹き飛ぶ
    assert.deepEqual(after({}), [
      "result",
      "zoom",
      "counter",
      "impact",
      "knock",
      "back",
    ]);
    // 移動で侵略して生き残った: ぶつかった後、よろめいて元の領地へ跳んで戻る
    assert.deepEqual(after({ returnedTo: { x: 0, y: 0 } }), [
      "result",
      "zoom",
      "counter",
      "impact",
      "recoil",
      "retreat",
      "back",
    ]);
    // 手札から侵略して生き残った: ぶつかった後、よろめいてカードに戻って手札へ飛ぶ
    assert.deepEqual(after({ returnedToHand: true }), [
      "result",
      "zoom",
      "counter",
      "impact",
      "recoil",
      "return",
      "back",
    ]);
  });

  it("move_invasion_zooms_leaps_and_perches_before_the_battle", () => {
    const moved = event({
      __typename: "MatchTerritoryInvadedByMoveEvent",
      from: { x: 0, y: 0 },
      position: { x: 1, y: 0 },
    });
    assert.deepEqual(beforeStages(moved, frame, 0), [
      { name: "zoom", ms: CAMERA_MOVE_MS, scale: "lead" },
      { name: "leap", ms: CREATURE_LEAP_MS, scale: "lead" },
      { name: "perch", ms: CREATURE_PERCH_MS, scale: "lead" },
    ]);
  });

  it("battle_result_and_conquest_follow_in_order_and_replace_the_next_lead", () => {
    const conquered = {
      battle: { highlight: { part: "result" }, result: "conquered" },
    } as unknown as MatchFrame;
    const succeeded = event({
      __typename: "MatchInvasionSucceededEvent",
      position: { x: 1, y: 0 },
    });
    assert.deepEqual(names(afterStages(succeeded, conquered, null)), [
      "result",
      ...CONQUEST_STAGES,
    ]);
    assert.deepEqual(
      beforeStages(event({ __typename: "MatchTurnEndedEvent" }), conquered, 0),
      [],
    );
  });

  it("card_phases_come_before_the_rest_of_the_lead", () => {
    assert.deepEqual(
      names(
        beforeStages(
          event({ __typename: "MatchCreaturePlacedEvent" }),
          frame,
          -1,
        ),
      ),
      ["fly", "burst"],
    );
    assert.deepEqual(
      beforeStages(event({ __typename: "MatchPieceMovedEvent" }), frame, -1),
      [{ name: "wait", ms: 380, scale: "lead" }],
    );
  });

  it("fast_shrinks_lead_and_hold_by_their_own_factors_and_none_drops_all", () => {
    const stages = [
      { name: "fly", ms: 400, scale: "lead" as const },
      { name: "show", ms: 400, scale: "hold" as const },
    ];
    assert.deepEqual(
      scaledStages(stages, "fast").map((part) => part.ms),
      [200, 300],
    );
    assert.deepEqual(scaledStages(stages, "none"), []);
  });
});

describe("motionDurationMs", () => {
  const event = (__typename: string) =>
    ({ __typename, revision: 1 }) as Parameters<typeof motionDurationMs>[0];
  const frame = {
    battle: null,
    currentParticipant: 0,
  } as unknown as Parameters<typeof motionDurationMs>[1];

  it("walk_and_dice_follow_motion_values", () => {
    assert.equal(
      motionDurationMs(event("MatchPieceMovedEvent"), frame, "normal"),
      380,
    );
    assert.equal(
      motionDurationMs(event("MatchDiceRolledEvent"), frame, "normal"),
      400,
    );
  });

  it("fast_halves_lead_but_keeps_three_quarters_of_hold_and_camera", () => {
    assert.equal(
      motionDurationMs(
        event("MatchTurnEndedEvent"),
        frame,
        "fast",
        event("MatchCreaturePlacedEvent"),
      ),
      600 / 2 + ((1200 + 600) * 3) / 4,
    );
  });

  it("fast_halves_and_none_skips", () => {
    assert.equal(
      motionDurationMs(event("MatchPieceMovedEvent"), frame, "fast"),
      190,
    );
    assert.equal(
      motionDurationMs(event("MatchPieceMovedEvent"), frame, "none"),
      0,
    );
  });
});

describe("motionSpeedFor", () => {
  const frame = (current: number) =>
    ({ currentParticipant: current }) as unknown as Parameters<
      typeof motionSpeedFor
    >[0];
  const speeds = { mine: "normal", others: "fast" } as const;

  it("own_turn_uses_mine_and_others_turn_uses_others", () => {
    assert.equal(motionSpeedFor(frame(0), 0, speeds, false), "normal");
    assert.equal(motionSpeedFor(frame(1), 0, speeds, false), "fast");
  });

  it("reduced_motion_skips", () => {
    assert.equal(motionSpeedFor(frame(0), 0, speeds, true), "none");
  });

  it("labels", () => {
    assert.deepEqual(Object.values(MOTION_SPEED_LABELS), [
      "通常",
      "速い",
      "演出を省く",
    ]);
  });
});

describe("justRolled", () => {
  const frame = (dice: number | null, remainingSteps: number) =>
    ({ dice, remainingSteps, battle: null }) as unknown as Parameters<
      typeof justRolled
    >[0];

  it("rolled_and_not_yet_stepped_is_just_rolled", () => {
    assert.equal(justRolled(frame(4, 4)), true);
  });

  it("after_first_step_or_before_roll_is_not_just_rolled", () => {
    assert.equal(justRolled(frame(4, 3)), false);
    assert.equal(justRolled(frame(null, 0)), false);
  });
});

describe("battleKey", () => {
  const frame = (round: number, currentParticipant: number) =>
    ({
      round,
      currentParticipant,
      invasion: { card: { id: "fighter" }, position: { x: 2, y: 0 } },
    }) as unknown as MatchFrame;

  it("invading_back_the_same_tile_with_the_same_card_is_another_battle", () => {
    assert.notEqual(battleKey(frame(3, 1)), battleKey(frame(4, 0)));
    assert.equal(battleKey(frame(3, 1)), battleKey(frame(3, 1)));
  });

  it("no_invasion_has_no_key", () => {
    assert.equal(
      battleKey({ ...frame(1, 0), invasion: null } as MatchFrame),
      null,
    );
  });
});

describe("battle item reveal", () => {
  it("next_battle_step_waits_until_the_attackers_item_is_revealed", () => {
    assert.equal(
      shownMs({
        __typename: "MatchBattleStartedEvent",
        revision: 1,
      } as unknown as PlayEvent),
      BATTLE_ITEM_REVEAL_MS,
    );
  });
});

describe("dice stages", () => {
  const frame = (faces: number[], currentParticipant = 1) =>
    ({
      dice: faces.reduce((sum, face) => sum + face, 0),
      diceFaces: faces,
      remainingSteps: faces.reduce((sum, face) => sum + face, 0),
      currentParticipant,
      battle: null,
    }) as unknown as MatchFrame;
  const event = (__typename: string, revision = 3) =>
    ({ __typename, revision }) as unknown as PlayEvent;

  it("roll_spins_lands_and_shows_the_result_in_order", () => {
    assert.deepEqual(diceRollStages(), [
      { stage: "spin", ms: DICE_SPIN_MS },
      { stage: "land", ms: DICE_LAND_MS },
      { stage: "result", ms: DICE_RESULT_MS },
    ]);
  });

  it("spin_already_started_by_pressing_is_not_spun_again", () => {
    assert.equal(diceRollStages(250)[0]?.ms, DICE_SPIN_MS - 250);
    assert.equal(diceRollStages(DICE_SPIN_MS + 300)[0]?.ms, 0);
  });

  it("only_multiple_dice_are_merged_before_rising", () => {
    assert.deepEqual(
      diceWalkStages(1).map((part) => part.stage),
      ["rise", "risen"],
    );
    assert.deepEqual(
      diceWalkStages(2).map((part) => part.stage),
      ["merge", "merged", "rise", "risen"],
    );
  });

  it("result_is_shown_before_the_first_step_waits", () => {
    assert.equal(
      afterStages(event("MatchDiceRolledEvent"), undefined, null).reduce(
        (sum, part) => sum + part.ms,
        0,
      ),
      DICE_SPIN_MS + DICE_LAND_MS + DICE_RESULT_MS,
    );
  });

  it("first_step_waits_for_merging_and_rising", () => {
    const walk = DICE_MERGE_MS + DICE_MERGED_MS + DICE_RISE_MS + DICE_RISEN_MS;
    assert.equal(
      screenEventDurationMs(
        event("MatchPieceMovedEvent"),
        frame([2, 6]),
        event("MatchDiceRolledEvent", 2),
      ),
      380 + walk + DICE_SPIN_MS + DICE_LAND_MS + DICE_RESULT_MS,
    );
    assert.deepEqual(
      cardMotionPhases(event("MatchPieceMovedEvent"), frame([5]), 0).map(
        (part) => part.phase,
      ),
      ["rise", "risen"],
    );
  });

  it("own_roll_has_no_lead_because_the_dice_spins_from_the_press", () => {
    const rolled = event("MatchDiceRolledEvent");
    assert.equal(screenEventDurationMs(rolled, frame([], 0), null, 0), 0);
    assert.equal(screenEventDurationMs(rolled, frame([], 1), null, 0), 400);
  });

  it("hold_after_own_roll_subtracts_the_spin_before_the_result_arrived", () => {
    assert.deepEqual(
      motionParts(
        event("MatchPieceMovedEvent", 4),
        frame([3], 0),
        "normal",
        event("MatchDiceRolledEvent"),
        0,
        200,
      ).hold,
      DICE_SPIN_MS - 200 + DICE_LAND_MS + DICE_RESULT_MS,
    );
  });
});

describe("closeUpPosition", () => {
  const event = (fields: Record<string, unknown>) =>
    ({ revision: 1, ...fields }) as unknown as Parameters<
      typeof closeUpPosition
    >[0];

  it("territory_commands_close_up_on_the_target_before_applied", () => {
    for (const name of [
      "MatchLandLeveledUpEvent",
      "MatchLandElementChangedEvent",
      "MatchCreatureExchangedEvent",
      "MatchTerritoryRelinquishedEvent",
    ]) {
      const target = event({ __typename: name, position: { x: 2, y: 3 } });
      assert.deepEqual(closeUpPosition(target), { x: 2, y: 3 });
      assert.equal(closesUpBefore(target), true);
    }
  });

  it("creature_move_closes_up_on_the_destination", () => {
    assert.deepEqual(
      closeUpPosition(
        event({
          __typename: "MatchCreatureMovedEvent",
          from: { x: 0, y: 0 },
          to: { x: 1, y: 0 },
        }),
      ),
      { x: 1, y: 0 },
    );
  });

  it("events_at_the_stopped_tile_use_the_piece", () => {
    const toll = event({ __typename: "MatchTollPaidEvent" });
    assert.equal(closeUpPosition(toll), null);
    assert.equal(closesUpBefore(toll), false);
    assert.equal(cameraReturnsAfter(toll), true);
  });
});

describe("tileEffectKind", () => {
  const event = (__typename: string) =>
    ({ __typename, revision: 1 }) as Parameters<typeof tileEffectKind>[0];

  it("toll_land_and_creature_effects", () => {
    assert.equal(tileEffectKind(event("MatchTollPaidEvent")), "toll");
    assert.equal(tileEffectKind(event("MatchLandLeveledUpEvent")), "land");
    assert.equal(tileEffectKind(event("MatchLandElementChangedEvent")), "land");
    assert.equal(
      tileEffectKind(event("MatchCreatureExchangedEvent")),
      "creature",
    );
    assert.equal(tileEffectKind(event("MatchCreatureMovedEvent")), "creature");
    assert.equal(tileEffectKind(event("MatchPieceMovedEvent")), null);
  });

  it("relinquished_territory_has_its_own_effect", () => {
    assert.equal(
      tileEffectKind(event("MatchTerritoryRelinquishedEvent")),
      "relinquish",
    );
  });
});

describe("stepHeading", () => {
  it("one_step_to_a_neighbor_is_the_heading", () => {
    assert.deepEqual(stepHeading({ x: 2, y: 2 }, { x: 3, y: 2 }), {
      dx: 1,
      dy: 0,
    });
    assert.deepEqual(stepHeading({ x: 2, y: 2 }, { x: 2, y: 1 }), {
      dx: 0,
      dy: -1,
    });
  });

  it("jumps_and_unknown_start_have_no_heading", () => {
    assert.equal(stepHeading({ x: 0, y: 0 }, { x: 4, y: 3 }), null);
    assert.equal(stepHeading({ x: 1, y: 1 }, { x: 2, y: 2 }), null);
    assert.equal(stepHeading(undefined, { x: 1, y: 0 }), null);
  });
});

describe("headingsFromEvents", () => {
  const moved = (revision: number, participant: number, x: number, y: number) =>
    ({
      __typename: "MatchPieceMovedEvent",
      revision,
      participant,
      to: { x, y },
    }) as unknown as Parameters<typeof headingsFromEvents>[0][number];

  it("each_participant_keeps_the_direction_of_the_last_step_from_base", () => {
    const headings = headingsFromEvents(
      [moved(3, 0, 1, 0), moved(2, 1, 0, 1), moved(4, 0, 2, 0)],
      { x: 0, y: 0 },
    );
    assert.deepEqual(headings[0], { dx: 1, dy: 0 });
    assert.deepEqual(headings[1], { dx: 0, dy: 1 });
  });

  it("jump_has_no_direction_and_unmoved_has_none", () => {
    const headings = headingsFromEvents([moved(1, 0, 3, 3)], { x: 0, y: 0 });
    assert.equal(headings[0], null);
    assert.equal(headings[1], undefined);
  });
});

describe("startFrame", () => {
  const latest = {
    revision: 12,
    round: 1,
    phase: "PLACING",
    dice: 3,
    diceFaces: [],
    remainingSteps: 0,
    currentParticipant: 1,
    participants: [
      {
        turnOrder: 2,
        position: { x: 3, y: 0 },
        magic: 540,
        totalMagic: 640,
        hand: [{ id: "a" }],
        discardPile: [{ id: "b", name: "b" }],
        lastingSpellEffect: null,
        passedCheckpoints: [{ x: 4, y: 0 }],
        rewardReceived: false,
        rewardCards: [],
      },
      {
        turnOrder: 1,
        position: { x: 2, y: 0 },
        magic: 600,
        totalMagic: 600,
        hand: [{ id: "c" }],
        discardPile: [],
        lastingSpellEffect: null,
        passedCheckpoints: [],
        laps: 0,
        rewardReceived: false,
        rewardCards: [],
      },
    ],
    territories: [{ position: { x: 3, y: 0 } }],
    invasion: null,
    battle: null,
    // 開いた時点の土地（レベルを上げ、属性も変えた後）
    lands: [{ position: { x: 3, y: 0 }, level: 2, element: "WATER" }],
    outcome: null,
  } as unknown as Parameters<typeof startFrame>[0];
  // 盤面は始めた時点の属性のまま返る（core#206）
  const tiles = [
    { __typename: "BaseTile", x: 0, y: 0 },
    { __typename: "LandTile", x: 3, y: 0, element: "FIRE" },
  ] as Parameters<typeof startFrame>[3];

  it("everyone_is_at_base_with_starting_magic_and_no_territories", () => {
    const frame = startFrame(latest, { x: 0, y: 0 }, 600, tiles);
    assert.equal(frame.revision, 0);
    assert.equal(frame.round, 1);
    assert.equal(frame.dice, null);
    assert.deepEqual(frame.territories, []);
    // 土地はレベル 1 で、属性は始めた時点の盤面のもの
    assert.deepEqual(frame.lands, [
      { position: { x: 3, y: 0 }, level: 1, element: "FIRE" },
    ]);
    for (const participant of frame.participants) {
      assert.deepEqual(participant.position, { x: 0, y: 0 });
      assert.equal(participant.magic, 600);
      assert.equal(participant.totalMagic, 600);
      assert.deepEqual(participant.discardPile, []);
      assert.deepEqual(participant.passedCheckpoints, []);
    }
  });

  it("first_in_turn_order_starts_with_empty_hands_filled_by_the_dealt_event", () => {
    const frame = startFrame(latest, { x: 0, y: 0 }, 600, tiles);
    assert.equal(frame.currentParticipant, 1);
    // 手札は配った出来事（hands）で入るので、空から始める（game#134）
    assert.deepEqual(
      frame.participants.map((participant) => participant.hand),
      [[], []],
    );
  });
});

describe("othersHandPick", () => {
  const frame = {
    participants: [{ hand: [{}, {}] }, { hand: [{}, {}, {}] }],
  } as unknown as Parameters<typeof othersHandPick>[1];
  const event = (fields: Record<string, unknown>) =>
    ({ revision: 1, ...fields }) as NonNullable<
      Parameters<typeof othersHandPick>[0]
    >;

  it("others_hand_pick_uses_the_choices_the_event_carries", () => {
    const pick = othersHandPick(
      event({
        __typename: "MatchCreaturePlacedEvent",
        participant: 1,
        handIndex: 2,
        placeChoices: [0, 2],
      }),
      frame,
      0,
    );
    assert.equal(pick?.participant, 1);
    assert.equal(pick?.handIndex, 2);
    assert.deepEqual([...(pick?.selectable ?? [])], [0, 2]);
  });

  it("spell_and_exchange_choices_are_hand_indexes", () => {
    const spell = othersHandPick(
      event({
        __typename: "MatchSpellUsedEvent",
        participant: 1,
        handIndex: 1,
        spellChoices: [{ handIndex: 1 }],
      }),
      frame,
      0,
    );
    assert.deepEqual([...(spell?.selectable ?? [])], [1]);
    const exchange = othersHandPick(
      event({
        __typename: "MatchCreatureExchangedEvent",
        participant: 1,
        handIndex: 0,
        exchangeChoices: [{ handIndex: 0 }, { handIndex: 2 }],
      }),
      frame,
      0,
    );
    assert.deepEqual([...(exchange?.selectable ?? [])], [0, 2]);
  });

  it("unselectable_hands_get_the_reasons_the_event_carries", () => {
    const pick = othersHandPick(
      event({
        __typename: "MatchCreaturePlacedEvent",
        participant: 1,
        handIndex: 0,
        placeChoices: [0],
        placeUnselectables: [
          { handIndex: 1, reasons: ["NOT_CREATURE"] },
          {
            handIndex: 2,
            reasons: ["INSUFFICIENT_MAGIC", "PLACEMENT_RESTRICTED"],
          },
        ],
      }),
      frame,
      0,
    );
    assert.equal(pick?.reasons.get(1), UNSELECTABLE_REASON_LABELS.NOT_CREATURE);
    assert.equal(
      pick?.reasons.get(2),
      `${UNSELECTABLE_REASON_LABELS.INSUFFICIENT_MAGIC}・${UNSELECTABLE_REASON_LABELS.PLACEMENT_RESTRICTED}`,
    );
  });

  it("exchange_reasons_are_only_those_of_the_exchanged_territory", () => {
    const pick = othersHandPick(
      event({
        __typename: "MatchCreatureExchangedEvent",
        participant: 1,
        handIndex: 0,
        position: { x: 1, y: 0 },
        exchangeChoices: [{ handIndex: 0 }],
        exchangeUnselectables: [
          { position: { x: 2, y: 0 }, handIndex: 1, reasons: ["NOT_CREATURE"] },
          {
            position: { x: 1, y: 0 },
            handIndex: 1,
            reasons: ["INSUFFICIENT_MAGIC"],
          },
        ],
      }),
      frame,
      0,
    );
    assert.equal(
      pick?.reasons.get(1),
      UNSELECTABLE_REASON_LABELS.INSUFFICIENT_MAGIC,
    );
  });

  it("discard_can_pick_any_card_in_the_hand", () => {
    const pick = othersHandPick(
      event({
        __typename: "MatchCardDiscardedEvent",
        participant: 1,
        handIndex: 0,
      }),
      frame,
      0,
    );
    assert.deepEqual([...(pick?.selectable ?? [])], [0, 1, 2]);
  });

  // ほかの人の戦闘のアイテムの選びは伏せて届く（選べた手札も届かない）ので、手札を広げない（core#185）
  it("concealed_item_choices_do_not_spread_the_hand", () => {
    assert.equal(
      othersHandPick(
        event({ __typename: "MatchItemChoiceConcealedEvent", participant: 1 }),
        frame,
        0,
      ),
      null,
    );
  });

  it("own_and_non_hand_events_are_ignored", () => {
    assert.equal(
      othersHandPick(
        event({
          __typename: "MatchCreaturePlacedEvent",
          participant: 0,
          handIndex: 0,
          placeChoices: [0],
        }),
        frame,
        0,
      ),
      null,
    );
    assert.equal(
      othersHandPick(
        event({ __typename: "MatchDiceRolledEvent", participant: 1 }),
        frame,
        0,
      ),
      null,
    );
    assert.equal(othersHandPick(null, frame, 0), null);
  });

  it("others_hand_pick_waits_before_the_event", () => {
    const placed = event({
      __typename: "MatchCreaturePlacedEvent",
      participant: 1,
      handIndex: 0,
      placeChoices: [0],
    });
    assert.equal(
      screenEventDurationMs(placed, frame, null, 0) -
        screenEventDurationMs(placed),
      1200,
    );
    // 自分の出来事は待たない（自分の番は手で選んだ後なので）
    assert.equal(
      screenEventDurationMs(placed, frame, null, 1),
      screenEventDurationMs(placed),
    );
  });
});

describe("checkpointMarks", () => {
  const tiles = [
    { __typename: "BaseTile", x: 0, y: 0 },
    { __typename: "CheckpointTile", x: 2, y: 0 },
    { __typename: "LandTile", x: 1, y: 0 },
    { __typename: "CheckpointTile", x: 4, y: 4 },
  ];

  it("marks_every_checkpoint_in_board_order_and_fills_passed_ones", () => {
    assert.deepEqual(checkpointMarks(tiles, [{ x: 4, y: 4 }], { x: 4, y: 4 }), [
      { x: 2, y: 0, passed: false, just: false },
      { x: 4, y: 4, passed: true, just: true },
    ]);
  });
});

describe("checkpointPassedShown", () => {
  const tiles = [
    { __typename: "CheckpointTile", x: 2, y: 0 },
    { __typename: "CheckpointTile", x: 4, y: 4 },
  ];
  const passed = {
    __typename: "MatchCheckpointPassedEvent",
    revision: 5,
    participant: 1,
    checkpoint: { x: 4, y: 4 },
    magic: 100,
  } as unknown as Parameters<typeof checkpointPassedShown>[0];
  // 当てた後のフレーム（通ったチェックポイントに今のものが入っている）
  const frame = {
    participants: [
      { passedCheckpoints: [] },
      { passedCheckpoints: [{ x: 4, y: 4 }] },
    ],
  } as unknown as Parameters<typeof checkpointPassedShown>[1];

  it("passing_shows_the_bonus_and_the_flags_of_the_one_who_passed", () => {
    assert.deepEqual(checkpointPassedShown(passed, frame, tiles), {
      participant: 1,
      magic: 100,
      marks: [
        { x: 2, y: 0, passed: false, just: false },
        { x: 4, y: 4, passed: true, just: true },
      ],
    });
  });

  it("other_events_show_nothing", () => {
    assert.equal(checkpointPassedShown(null, frame, tiles), null);
  });

  it("walking_waits_while_the_card_is_shown", () => {
    assert.equal(shownMs(passed), CHECKPOINT_SHOWN_MS);
  });
});

describe("lapBonusShown", () => {
  it("lap_completed_shows_the_total_and_breakdown_from_core", () => {
    assert.deepEqual(
      lapBonusShown({
        __typename: "MatchLapCompletedEvent",
        revision: 3,
        participant: 1,
        magic: 380,
        lapBonus: 300,
        territoryBonus: 80,
        territoryCount: 4,
        lapBonusPerTerritory: 20,
      } as unknown as Parameters<typeof lapBonusShown>[0]),
      {
        participant: 1,
        magic: 380,
        lapBonus: 300,
        territoryBonus: 80,
        territoryCount: 4,
        perTerritory: 20,
      },
    );
  });

  it("other_events_show_nothing", () => {
    assert.equal(lapBonusShown(null), null);
  });
});

describe("inspectedPanel", () => {
  const dragon = {
    __typename: "CreatureCardInfo",
    id: "c1",
    name: "ドラゴン",
    cost: 30,
    rarity: "NORMAL",
    attack: 30,
    hitPoints: 40,
  } as NonNullable<Parameters<typeof inspectedPanel>[2][number]>;
  const frame = {
    participants: [{ avatar: { name: "ゴリガン" } }],
    territories: [
      {
        position: { x: 2, y: 0 },
        owner: 0,
        toll: 120,
        creature: { id: 3, hitPoints: 25, card: dragon },
      },
    ],
    lands: [{ position: { x: 2, y: 0 }, level: 2, element: "FIRE" }],
  } as unknown as Parameters<typeof inspectedPanel>[1];

  it("territory_shows_owner_level_current_hit_points_and_toll", () => {
    const panel = inspectedPanel({ kind: "territory", x: 2, y: 0 }, frame, []);
    assert.equal(panel?.title, "領地のクリーチャー");
    assert.equal(
      panel?.note,
      "ゴリガンの領地・レベル 2・HP 25 / 40・通行料 120",
    );
    assert.equal(panel?.card, dragon);
  });

  it("hand_shows_the_card_with_its_position", () => {
    const panel = inspectedPanel({ kind: "hand", index: 1 }, frame, [
      dragon,
      { ...dragon, id: "c2", name: "ウルフ" },
    ]);
    assert.equal(panel?.title, "手札");
    assert.equal(panel?.note, "2 枚目");
    assert.equal(panel?.card.name, "ウルフ");
  });

  it("others_hand_shows_whose_hand_and_the_card_position", () => {
    const withHand = {
      ...frame,
      participants: [
        {
          avatar: { name: "ゴリガン" },
          hand: [dragon, { ...dragon, id: "c2", name: "ウルフ" }],
        },
      ],
    } as unknown as Parameters<typeof inspectedPanel>[1];
    const panel = inspectedPanel(
      { kind: "othersHand", participant: 0, index: 1 },
      withHand,
      [],
    );
    assert.equal(panel?.title, "ゴリガンの手札");
    assert.equal(panel?.note, "2 枚目");
    assert.equal(panel?.card.name, "ウルフ");
  });

  it("gone_target_shows_nothing", () => {
    assert.equal(
      inspectedPanel({ kind: "territory", x: 9, y: 9 }, frame, []),
      null,
    );
    assert.equal(inspectedPanel({ kind: "hand", index: 0 }, frame, []), null);
    assert.equal(
      inspectedPanel(
        { kind: "othersHand", participant: 0, index: 0 },
        {
          ...frame,
          participants: [{ avatar: { name: "ゴリガン" }, hand: [] }],
        } as unknown as Parameters<typeof inspectedPanel>[1],
        [],
      ),
      null,
    );
    assert.equal(inspectedPanel(null, frame, []), null);
  });
});

describe("spell_motion", () => {
  const frame = {
    participants: [{ hand: [{}] }, { hand: [{}, {}] }],
  } as unknown as Parameters<typeof cardMotionPhases>[1];
  const event = (fields: Record<string, unknown>) =>
    ({ revision: 1, ...fields }) as NonNullable<
      Parameters<typeof cardMotionPhases>[0]
    >;

  it("spell_card_flies_to_the_center_and_is_shown_before_its_effect", () => {
    const used = event({
      __typename: "MatchSpellUsedEvent",
      participant: 1,
      handIndex: 0,
      spellChoices: [{ handIndex: 0 }],
    });
    assert.deepEqual(
      cardMotionPhases(used, frame, 0).map((part) => part.phase),
      ["hand", "fly", "show", "burst"],
    );
    // 中央へ飛ぶ 400 ＋ 見せる 1000 ＋ 光になる 250（ほかの人の番は手札を広げる 1200 を足す）
    assert.equal(screenEventDurationMs(used), 400 + 1000 + 250);
  });

  it("spell_effects_wait_for_the_spark", () => {
    for (const name of [
      "MatchMagicGainedEvent",
      "MatchSpellEffectStartedEvent",
    ]) {
      assert.deepEqual(
        cardMotionPhases(event({ __typename: name }), frame, 0).map(
          (part) => part.phase,
        ),
        ["spark"],
      );
      assert.equal(screenEventDurationMs(event({ __typename: name })), 700);
    }
    // ダメージ: 光の矢が使った人の駒から飛ぶ 800（カメラは同時に寄る）
    const damaged = event({
      __typename: "MatchSpellCreatureDamagedEvent",
      position: { x: 1, y: 0 },
    });
    assert.deepEqual(
      cardMotionPhases(damaged, frame, 0).map((part) => part.phase),
      ["spark"],
    );
    assert.equal(screenEventDurationMs(damaged), 800);
  });

  it("damaged_creature_shakes_and_destroyed_one_falls_on_the_tile", () => {
    assert.equal(
      tileEffectKind(event({ __typename: "MatchSpellCreatureDamagedEvent" })),
      "hit",
    );
    assert.equal(
      tileEffectKind(event({ __typename: "MatchBoardCreatureDestroyedEvent" })),
      "fall",
    );
    assert.equal(
      closesUpBefore(event({ __typename: "MatchSpellCreatureDamagedEvent" })),
      true,
    );
  });

  it("camera_stays_when_the_next_event_is_on_the_same_tile", () => {
    const damaged = event({
      __typename: "MatchSpellCreatureDamagedEvent",
      position: { x: 1, y: 0 },
    });
    const destroyed = event({
      __typename: "MatchBoardCreatureDestroyedEvent",
      revision: 2,
      position: { x: 1, y: 0 },
    });
    assert.equal(cameraStaysFor(damaged, destroyed), true);
    // 引かないので、倒される前の待ちは、ダメージを見せる 900 だけ（引く間 600 が入らない）
    assert.equal(
      screenEventDurationMs(destroyed, undefined, damaged),
      900 + screenEventDurationMs(destroyed),
    );
    assert.equal(
      cameraStaysFor(damaged, { ...destroyed, position: { x: 2, y: 0 } }),
      false,
    );
    assert.equal(cameraStaysFor(null, destroyed), false);
  });
});

describe("conquest_stages", () => {
  it("conqueror_charges_from_beside_then_knocks_the_defender_away_then_color_is_claimed", () => {
    assert.deepEqual(
      [...CONQUEST_STAGES],
      ["zoom", "windup", "dash", "impact", "knock", "claim", "cheer", "back"],
    );
    assert.equal(CONQUEST_STAGE_MS.length, CONQUEST_STAGES.length);
  });
});

describe("frameAtRevision", () => {
  // 駒の位置だけが変わる出来事で、どこから当てたかを見分ける
  const frameOf = (revision: number, x: number) =>
    ({
      revision,
      remainingSteps: 10,
      participants: [{ position: { x, y: 0 } }],
      territories: [],
      invasion: null,
      battle: null,
      lands: [],
    }) as unknown as MatchFrame;
  const moved = (revision: number, x: number) =>
    ({
      __typename: "MatchPieceMovedEvent",
      revision,
      participant: 0,
      to: { x, y: 0 },
      changes: { totalMagics: [], territoryValues: [] },
    }) as unknown as PlayEvent;
  const origin = frameOf(0, 0);
  const latest = frameOf(3, 30);
  // 開いた時点（版 3）の駒は 30 にいる。版 1〜3 の出来事は、始まりから当てると 1・2・3 に動かす
  const events = [
    moved(5, 5),
    moved(1, 1),
    moved(4, 4),
    moved(2, 2),
    moved(3, 3),
  ];
  const base = { x: 0, y: 0 };

  it("before_the_opened_revision_replays_from_the_start_of_the_match", () => {
    const frame = frameAtRevision(2, events, latest, origin, base);
    assert.equal(frame.revision, 2);
    assert.deepEqual(frame.participants[0].position, { x: 2, y: 0 });
  });

  it("at_or_after_the_opened_revision_applies_on_top_of_the_opened_frame_in_revision_order", () => {
    // 開いた時点のフレームは、始まりのフレームが持てない値（手札の中身等）を正しく持つので、そこから当てる
    assert.deepEqual(
      frameAtRevision(3, events, latest, origin, base).participants[0].position,
      { x: 30, y: 0 },
    );
    const frame = frameAtRevision(5, events, latest, origin, base);
    assert.equal(frame.revision, 5);
    assert.deepEqual(frame.participants[0].position, { x: 5, y: 0 });
  });

  it("zero_is_the_start_of_the_match", () => {
    assert.equal(frameAtRevision(0, events, latest, origin, base), origin);
  });
});

describe("debug log cursor", () => {
  // 版 1〜120 の出来事
  const events = Array.from({ length: 120 }, (_, i) => ({ revision: i + 1 }));

  it("opens_with_the_newest_50_in_newest_first_order", () => {
    const oldest = openingDebugLogCursor(events, 120);
    const rows = debugLogRows(events, oldest, 120);
    assert.equal(DEBUG_LOG_CHUNK, 50);
    assert.equal(oldest, 71);
    assert.equal(rows.length, 50);
    assert.equal(rows[0].revision, 120);
    assert.equal(rows[49].revision, 71);
  });

  it("loading_the_next_50_goes_older_and_stops_at_the_first_event", () => {
    assert.equal(olderDebugLogCursor(events, 71), 21);
    assert.equal(olderDebugLogCursor(events, 21), 1);
    assert.equal(olderDebugLogCursor(events, 1), 1);
  });

  it("opens_far_enough_to_show_an_older_stopped_revision", () => {
    // 版 30 で止めていれば、50 件ずつ読み込んで 30 が入るところまで出す
    assert.equal(openingDebugLogCursor(events, 30), 21);
    // 始まった時点（版 0）で止めていれば、いちばん古い出来事まで
    assert.equal(openingDebugLogCursor(events, 0), 1);
    assert.equal(openingDebugLogCursor([], 0), 0);
  });

  it("new_events_arriving_are_not_shown_until_the_newest_cursor_moves", () => {
    const more = [...events, { revision: 121 }, { revision: 122 }];
    // 開いたときの最新（版 120）のままなら、届いた出来事は出さず、見ている行も動かない
    assert.equal(debugLogRows(more, 71, 120)[0].revision, 120);
    // 新しい出来事を読み込むと、上に足される
    const rows = debugLogRows(more, 71, 122);
    assert.equal(rows[0].revision, 122);
    assert.equal(rows.at(-1)?.revision, 71);
  });
});

describe("battleStartedIn", () => {
  const event = (revision: number, typename: string, extra = {}) =>
    ({
      __typename: typename,
      revision,
      changes: { totalMagics: [], territoryValues: [] },
      ...extra,
    }) as PlayEvent;
  const events = [
    event(10, "MatchTerritoryInvadedEvent"),
    event(12, "MatchBattleStartedEvent", { attackerItem: { id: "a" } }),
    event(20, "MatchTerritoryInvadedByMoveEvent"),
    event(22, "MatchBattleStartedEvent", { attackerItem: { id: "b" } }),
  ];

  it("returns_the_battle_started_after_the_last_invasion", () => {
    assert.equal(battleStartedIn(events, 15)?.revision, 12);
    assert.equal(battleStartedIn(events, 30)?.revision, 22);
  });

  it("returns_null_before_the_battle_of_the_last_invasion_starts", () => {
    assert.equal(battleStartedIn(events, 21), null);
    assert.equal(battleStartedIn(events, 9), null);
  });
});

describe("unselectableReason", () => {
  const unselectables = {
    placeUnselectables: [
      {
        handIndex: 1,
        reasons: [
          "INSUFFICIENT_MAGIC" as const,
          "PLACEMENT_RESTRICTED" as const,
        ],
      },
    ],
    invadeUnselectables: [],
    spellUnselectables: [{ handIndex: 0, reasons: ["NOT_SPELL" as const] }],
    itemUnselectables: [],
    exchangeUnselectables: [
      { x: 2, y: 0, handIndex: 1, reasons: ["INSUFFICIENT_MAGIC" as const] },
    ],
  };

  it("joins_every_reason_of_the_scene", () => {
    assert.equal(
      unselectableReason(unselectables, { kind: "place" }, 1),
      "魔力不足・配置制限",
    );
    assert.equal(
      unselectableReason(unselectables, { kind: "spell" }, 0),
      "スペルでない",
    );
  });

  it("exchange_reasons_are_per_territory", () => {
    assert.equal(
      unselectableReason(unselectables, { kind: "exchange", x: 2, y: 0 }, 1),
      "魔力不足",
    );
    assert.equal(
      unselectableReason(unselectables, { kind: "exchange", x: 3, y: 0 }, 1),
      null,
    );
  });
});
