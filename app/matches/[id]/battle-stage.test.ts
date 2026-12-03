import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  battleTags,
  gaugeScale,
  gaugeSegments,
  hitPointsBar,
  itemPickNumbers,
  maxHitPoints,
  modifierTag,
  resultTag,
} from "./battle-stage.ts";
import type { FrameBattleSide } from "./match-frame.ts";

// 札の言葉に使わない当てた後の値
const AFTER = { attack: 0, hitPoints: 0 };

const side = (over: Partial<FrameBattleSide> = {}): FrameBattleSide => ({
  name: "ウルフ",
  item: undefined,
  initial: { attack: 30, hitPoints: 40 },
  modifiers: [],
  states: [],
  damages: [],
  terrainNullified: false,
  revealed: true,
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
        after: AFTER,
        order: 0,
      }),
      "地形効果 HP ＋20",
    );
  });

  it("item_shows_only_the_deltas_without_the_item_name", () => {
    assert.equal(
      modifierTag({
        source: { kind: "item", name: "鉄の剣", effect: "ATTACK_MODIFIER" },
        attackDelta: 20,
        hitPointsDelta: -10,
        after: AFTER,
        order: 0,
      }),
      "AT ＋20 HP −10",
    );
  });

  it("item_multiplier_shows_the_effect_label", () => {
    assert.equal(
      modifierTag({
        source: {
          kind: "item",
          name: "ファイアダガー",
          effect: "ATTACK_MULTIPLIER",
        },
        attackDelta: 32,
        hitPointsDelta: 0,
        after: AFTER,
        order: 0,
      }),
      "強打 AT ＋32",
    );
  });

  it("creature_effect_uses_effect_label", () => {
    assert.equal(
      modifierTag({
        source: { kind: "creature", effect: "HIT_POINTS_MODIFIER" },
        attackDelta: 0,
        hitPointsDelta: 0,
        after: AFTER,
        order: 0,
      }),
      "効果「HP の増減」",
    );
  });
});

describe("modifierTag_override", () => {
  it("shows_the_overridden_value_instead_of_the_delta", () => {
    assert.equal(
      modifierTag({
        source: {
          kind: "item",
          name: "ストーンバレット",
          effect: "ATTACK_OVERRIDE",
        },
        attackDelta: 0,
        hitPointsDelta: 0,
        after: { attack: 30, hitPoints: 30 },
        order: 0,
      }),
      "AT を 30 に上書き",
    );
  });
});

describe("battleTags", () => {
  it("lists_modifiers_and_states_in_the_applied_order", () => {
    const tags = battleTags(
      side({
        modifiers: [
          {
            source: { kind: "item", name: "巻物", effect: "ATTACK_OVERRIDE" },
            attackDelta: 0,
            hitPointsDelta: 0,
            after: { attack: 30, hitPoints: 30 },
            order: 0,
          },
          {
            source: {
              kind: "item",
              name: "巻物",
              effect: "ATTACK_MULTIPLIER",
              percent: 150,
            },
            attackDelta: 15,
            hitPointsDelta: 0,
            after: { attack: 45, hitPoints: 30 },
            order: 2,
          },
        ],
        states: [
          {
            effect: "STRIKE_FIRST",
            source: { kind: "creature" },
            order: 1,
          },
          {
            effect: "NULLIFY_OPPONENT_TERRAIN_EFFECT",
            source: { kind: "item", name: "巻物" },
            order: 3,
          },
        ],
      }),
      "ATTACKER",
      { side: "ATTACKER", part: "state", index: 1 },
    );
    assert.deepEqual(
      tags.map((tag) => [tag.text, tag.latest, tag.stat]),
      [
        ["AT を 30 に上書き", false, "attack"],
        ["先制", false, "attack"],
        ["強打 1.5 倍 AT ＋15", false, "attack"],
        ["相手の地形効果を無効にする", true, "hitPoints"],
      ],
    );
  });

  it("marks_the_terrain_effect_nullified_by_the_opponent", () => {
    const [tag] = battleTags(
      side({
        modifiers: [
          {
            source: { kind: "terrain" },
            attackDelta: 0,
            hitPointsDelta: 10,
            after: { attack: 30, hitPoints: 50 },
            order: 0,
          },
        ],
        terrainNullified: true,
      }),
      "DEFENDER",
      null,
    );
    assert.equal(tag?.nullified, true);
    assert.equal(tag?.text, "地形効果 HP ＋10（無効）");
  });
});

describe("hitPointsBar", () => {
  it("max_includes_increases_only", () => {
    const s = side({
      modifiers: [
        {
          source: { kind: "terrain" },
          attackDelta: 0,
          hitPointsDelta: 20,
          after: AFTER,
          order: 0,
        },
        {
          source: { kind: "support" },
          attackDelta: 0,
          hitPointsDelta: -5,
          after: AFTER,
          order: 1,
        },
      ],
      current: { attack: 30, hitPoints: 55 },
    });
    assert.equal(maxHitPoints(s), 60);
  });

  it("max_drops_the_terrain_effect_nullified_by_the_opponent", () => {
    const s = side({
      modifiers: [
        {
          source: { kind: "terrain" },
          attackDelta: 0,
          hitPointsDelta: 10,
          after: AFTER,
          order: 0,
        },
      ],
      terrainNullified: true,
      current: { attack: 30, hitPoints: 40 },
    });
    assert.equal(maxHitPoints(s), 40);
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

describe("gaugeSegments", () => {
  const modifier = (
    source: FrameBattleSide["modifiers"][number]["source"],
    attackDelta: number,
    hitPointsDelta: number,
    after = AFTER,
  ) => ({ source, attackDelta, hitPointsDelta, after, order: 0 });
  const lengths = (s: FrameBattleSide, stat: "attack" | "hitPoints") =>
    gaugeSegments(s, stat).map((g) => [g.kind, g.from, g.length]);

  it("adds_increases_after_the_base_by_source", () => {
    const s = side({
      initial: { attack: 30, hitPoints: 40 },
      modifiers: [
        modifier({ kind: "support" }, 20, 0),
        modifier({ kind: "terrain" }, 0, 10),
      ],
    });
    assert.deepEqual(lengths(s, "attack"), [
      ["base", 0, 30],
      ["support", 30, 20],
    ]);
    assert.deepEqual(lengths(s, "hitPoints"), [
      ["base", 0, 40],
      ["terrain", 40, 10],
    ]);
  });

  it("override_zeroes_the_earlier_segments", () => {
    const s = side({
      initial: { attack: 20, hitPoints: 40 },
      modifiers: [
        modifier(
          { kind: "item", name: "巻物", effect: "ATTACK_OVERRIDE" },
          10,
          0,
          {
            attack: 30,
            hitPoints: 40,
          },
        ),
        modifier(
          { kind: "item", name: "巻物", effect: "ATTACK_MULTIPLIER" },
          15,
          0,
        ),
      ],
    });
    assert.deepEqual(lengths(s, "attack"), [
      ["base", 0, 0],
      ["item", 0, 30],
      ["item", 30, 15],
    ]);
  });

  it("decrease_trims_from_the_end_and_nullified_terrain_shrinks_to_zero", () => {
    const s = side({
      initial: { attack: 30, hitPoints: 40 },
      modifiers: [
        modifier({ kind: "terrain" }, 0, 10),
        modifier({ kind: "support" }, -5, 0),
      ],
      terrainNullified: true,
    });
    assert.deepEqual(lengths(s, "attack"), [["base", 0, 25]]);
    assert.deepEqual(lengths(s, "hitPoints"), [
      ["base", 0, 40],
      ["terrain", 40, 0],
    ]);
  });
});

describe("gaugeScale", () => {
  it("is_the_fixed_scale_unless_a_bar_is_longer", () => {
    const battle = {
      attacker: side({
        current: { attack: 45, hitPoints: 30 },
        initial: { attack: 30, hitPoints: 30 },
      }),
      defender: side({
        current: { attack: 30, hitPoints: 52 },
        initial: { attack: 30, hitPoints: 52 },
      }),
      firstStriker: null,
      lastStriker: null,
      aftermath: [],
      strikes: 0,
      result: null,
      highlight: null,
    };
    assert.equal(gaugeScale(battle), 200);
    // 上限を超えたら、一番長い棒を 10 に切り上げた尺度
    assert.equal(gaugeScale(battle, {}, 10), 60);
  });
});
