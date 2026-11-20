import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  frameCardInput,
  handChoices,
  magicText,
  screenEventDurationMs,
  showsBattleResult,
  turnBubble,
} from "./match-screen.ts";

const none = {
  actionChoices: [],
  placeChoices: [],
  invadeChoices: [],
  itemChoices: [],
  creatureAsItemChoices: [],
  spellChoices: [],
  exchangeChoices: [],
  handCount: 5,
};

describe("handChoices", () => {
  it("no_hand_choices_keeps_hand_closed", () => {
    const result = handChoices({ ...none, actionChoices: ["ROLL_DICE"] });
    assert.equal(result.spread, false);
    assert.equal(result.selectable.size, 0);
  });

  it("place_choices_spread_hand_with_those_cards", () => {
    const result = handChoices({ ...none, placeChoices: [0, 3] });
    assert.equal(result.spread, true);
    assert.deepEqual([...result.selectable].sort(), [0, 3]);
  });

  it("spell_and_item_choices_use_hand_index", () => {
    const result = handChoices({
      ...none,
      spellChoices: [{ handIndex: 2 }],
      itemChoices: [1],
      creatureAsItemChoices: [4],
    });
    assert.deepEqual([...result.selectable].sort(), [1, 2, 4]);
  });

  it("discard_selects_every_card", () => {
    const result = handChoices({
      ...none,
      actionChoices: ["DISCARD_CARD"],
      handCount: 3,
    });
    assert.deepEqual([...result.selectable].sort(), [0, 1, 2]);
  });
});

describe("turnBubble", () => {
  it("own_turn_says_you", () => {
    assert.deepEqual(turnBubble("ROLLING", { index: 0, name: "まじょ" }, 0), {
      who: "あなたの番",
      what: "サイコロを振る",
    });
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
      "MatchItemUsedEvent",
      "MatchCreatureUsedAsItemEvent",
      "MatchItemSkippedEvent",
    ]) {
      assert.equal(screenEventDurationMs(event(name)), 1500);
    }
  });

  it("invasion_starts_the_battle_scene_slowly", () => {
    assert.equal(
      screenEventDurationMs(event("MatchTerritoryInvadedEvent")),
      1200,
    );
  });

  it("other_events_keep_debug_durations", () => {
    assert.equal(screenEventDurationMs(event("MatchDiceRolledEvent")), 300);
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
