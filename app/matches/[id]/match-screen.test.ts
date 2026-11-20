import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  frameCardInput,
  handChoices,
  magicText,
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
