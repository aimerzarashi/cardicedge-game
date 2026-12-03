import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cardFace, handJitter } from "./card-face.ts";

describe("cardFace", () => {
  it("creature_shows_elements_stats_abilities_and_limits", () => {
    const face = cardFace({
      __typename: "CreatureCardInfo",
      name: "霧の双子",
      rarity: "EXTRA",
      cost: 60,
      elements: ["WATER", "WIND"],
      attack: 30,
      hitPoints: 50,
      itemRestrictions: ["SCROLL"],
      placementRestrictions: ["FIRE"],
      effects: [
        { kind: "STRIKE_FIRST" },
        { kind: "ATTACK_MODIFIER", value: 10 },
      ],
    });
    assert.equal(face.kind, "creature");
    assert.equal(face.rarity, "E");
    assert.equal(face.kindLabel, "クリーチャー");
    assert.deepEqual(face.elements, ["WATER", "WIND"]);
    assert.deepEqual(face.cost, { magic: 60 });
    assert.deepEqual(face.stats, { attack: 30, hitPoints: 50 });
    // 名前と値が同じ効果（先制）は値を出さない
    assert.deepEqual(face.abilities, [
      { name: "先制", text: "" },
      { name: "AT の増減", text: "AT +10" },
    ]);
    assert.deepEqual(face.limits, ["アイテム制限 巻物", "配置制限 火"]);
    assert.equal(
      face.ariaLabel,
      "霧の双子 希少度 E。クリーチャー 属性 水・風。コスト 魔力 60。AT 30 HP 50。先制。AT の増減 AT +10。アイテム制限 巻物。配置制限 火",
    );
  });

  it("item_shows_category_and_no_stats", () => {
    const face = cardFace({
      __typename: "ItemCardInfo",
      name: "鉄の剣",
      rarity: "NORMAL",
      cost: 20,
      category: "WEAPON",
      effects: [],
    });
    assert.equal(face.kind, "item");
    assert.equal(face.art, "weapon");
    assert.equal(face.kindLabel, "アイテム・武器");
    assert.equal(face.stats, null);
    assert.deepEqual(face.abilities, []);
    assert.deepEqual(face.elements, []);
  });

  it("spell_shows_effect_as_text", () => {
    const face = cardFace({
      __typename: "SpellCardInfo",
      name: "星読みの鏡",
      rarity: "STRANGE",
      cost: 30,
      effect: { __typename: "DrawCardsSpellEffect", count: 2 },
    });
    assert.equal(face.kind, "spell");
    assert.equal(face.rarity, "S");
    assert.deepEqual(face.abilities, [{ name: "", text: "カードを 2 枚引く" }]);
  });
});

describe("handJitter", () => {
  it("same_index_gives_same_jitter", () => {
    assert.deepEqual(handJitter(3), handJitter(3));
    assert.deepEqual(handJitter(0), handJitter(8));
  });

  it("stays_within_design_limits", () => {
    for (let i = 0; i < 16; i++) {
      const { tilt, lift } = handJitter(i);
      assert.ok(Math.abs(tilt) <= 2.5);
      assert.ok(Math.abs(lift) <= 3);
    }
  });
});
