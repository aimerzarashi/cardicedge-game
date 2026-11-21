import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hitPointsBar,
  itemPickNumbers,
  maxHitPoints,
  modifierTag,
  resultTag,
} from "./battle-stage.ts";
import type { FrameBattleSide } from "./debug/match-frame.ts";

const side = (over: Partial<FrameBattleSide> = {}): FrameBattleSide => ({
  name: "ウルフ",
  item: undefined,
  initial: { attack: 30, hitPoints: 40 },
  modifiers: [],
  states: [],
  damages: [],
  terrainIgnored: false,
  current: { attack: 30, hitPoints: 40 },
  ...over,
});

describe("modifierTag", () => {
  it("terrain_shows_source_and_signed_delta", () => {
    assert.equal(
      modifierTag({
        source: { kind: "terrain" },
        attackDelta: 0,
        hitPointsDelta: 20,
      }),
      "地形効果 HP ＋20",
    );
  });

  it("item_shows_name_and_both_deltas", () => {
    assert.equal(
      modifierTag({
        source: { kind: "item", name: "鉄の剣", effect: "ATTACK_MODIFIER" },
        attackDelta: 20,
        hitPointsDelta: -10,
      }),
      "アイテム「鉄の剣」 AT ＋20 HP −10",
    );
  });

  it("item_multiplier_adds_effect_label", () => {
    assert.equal(
      modifierTag({
        source: {
          kind: "item",
          name: "ファイアダガー",
          effect: "ATTACK_MULTIPLIER",
        },
        attackDelta: 32,
        hitPointsDelta: 0,
      }),
      "アイテム「ファイアダガー」の強打 AT ＋32",
    );
  });

  it("creature_effect_uses_effect_label", () => {
    assert.equal(
      modifierTag({
        source: { kind: "creature", effect: "HIT_POINTS_MODIFIER" },
        attackDelta: 0,
        hitPointsDelta: 0,
      }),
      "効果「HP の増減」",
    );
  });
});

describe("hitPointsBar", () => {
  it("max_includes_increases_only", () => {
    const s = side({
      modifiers: [
        { source: { kind: "terrain" }, attackDelta: 0, hitPointsDelta: 20 },
        { source: { kind: "support" }, attackDelta: 0, hitPointsDelta: -5 },
      ],
      current: { attack: 30, hitPoints: 55 },
    });
    assert.equal(maxHitPoints(s), 60);
  });

  it("low_at_thirty_percent_or_less", () => {
    assert.deepEqual(
      hitPointsBar(side({ current: { attack: 30, hitPoints: 12 } })),
      { ratio: 0.3, low: true },
    );
    assert.equal(
      hitPointsBar(side({ current: { attack: 30, hitPoints: 20 } })).low,
      false,
    );
  });

  it("clamps_below_zero", () => {
    assert.equal(
      hitPointsBar(side({ current: { attack: 30, hitPoints: -10 } })).ratio,
      0,
    );
  });
});

describe("itemPickNumbers", () => {
  it("items_first_then_creatures_from_one", () => {
    assert.deepEqual(itemPickNumbers([3, 1], [4]), [
      { handIndex: 3, asCreature: false, number: 1 },
      { handIndex: 1, asCreature: false, number: 2 },
      { handIndex: 4, asCreature: true, number: 3 },
    ]);
  });
});

describe("resultTag", () => {
  it("conquered_and_repelled", () => {
    assert.equal(resultTag("conquered"), "奪った！");
    assert.equal(resultTag("repelled"), "守った！");
    assert.equal(resultTag(null), null);
  });
});
