import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  BOARD_PARTS,
  battlePartMotion,
  boardPartMotion,
  EFFECT_CARRIERS,
  EFFECT_ROWS,
  EVENT_GROUPS,
  effectChildren,
  effectEntries,
  effectsWithoutEvents,
  eventMotion,
  motionCatalog,
  SPELL_EFFECT_ROWS,
} from "./motion-catalog.ts";

// game 用のスキーマにある対戦のイベントの型（MatchEvent を実装する型）
function schemaEvents(): string[] {
  const schema = readFileSync(
    new URL("../../../graphql/schema.graphql", import.meta.url),
    "utf8",
  );
  return [...schema.matchAll(/^type (Match\w+Event) implements MatchEvent/gm)]
    .map((match) => match[1] ?? "")
    .sort();
}

// game 用のスキーマにあるスペルの効果の型（union SpellEffect）
function schemaSpellEffects(): string[] {
  const schema = readFileSync(
    new URL("../../../graphql/schema.graphql", import.meta.url),
    "utf8",
  );
  const union = schema.match(/^union SpellEffect = (.+)$/m)?.[1] ?? "";
  return union
    .split("|")
    .map((type) => type.trim())
    .sort();
}

// game 用のスキーマで、効果の種類を持つ（activatedEffect・effect の項目がある）対戦のイベントの型
function schemaEffectCarriers(): string[] {
  const schema = readFileSync(
    new URL("../../../graphql/schema.graphql", import.meta.url),
    "utf8",
  );
  return [
    ...schema.matchAll(
      /^type (Match\w+Event) implements MatchEvent[^{]*\{([\s\S]*?)^\}/gm,
    ),
  ]
    .filter((match) => /^\s*(activatedEffect|effect)\s*:/m.test(match[2] ?? ""))
    .map((match) => match[1] ?? "")
    .sort();
}

describe("motionCatalog", () => {
  it("lists_every_match_event_in_the_schema", () => {
    assert.deepEqual(Object.keys(EVENT_GROUPS).sort(), schemaEvents());
  });

  it("lists_every_spell_effect_in_the_schema", () => {
    assert.deepEqual(
      Object.keys(SPELL_EFFECT_ROWS).sort(),
      schemaSpellEffects(),
    );
  });

  it("effect_rows_point_to_listed_events", () => {
    const events = [
      ...Object.values(EFFECT_ROWS).flatMap((rows) =>
        rows.flatMap((row) => row.events),
      ),
      ...Object.values(SPELL_EFFECT_ROWS).flat(),
    ];
    for (const event of events) {
      assert.ok(event in EVENT_GROUPS, event);
    }
  });

  it("reads_the_stages_from_the_match_screen", () => {
    const placed = eventMotion("MatchCreaturePlacedEvent");
    assert.deepEqual(
      placed.before.map((part) => part.name),
      ["fly", "burst"],
    );
    assert.equal(placed.kind, "moving");
    assert.deepEqual(
      eventMotion("MatchTerritoryRelinquishedEvent").after.map(
        (part) => part.name,
      ),
      ["sink", "unstack", "drain", "gain", "back"],
    );
    assert.equal(
      eventMotion("MatchInvasionSucceededEvent").after[0]?.name,
      "result",
    );
    assert.equal(eventMotion("MatchCreatedEvent").kind, "none");
  });

  it("places_each_effect_under_one_event", () => {
    assert.deepEqual([...EFFECT_CARRIERS].sort(), schemaEffectCarriers());
    const placed = Object.keys(EVENT_GROUPS).flatMap(effectChildren);
    const withEvents = effectEntries().filter((entry) => entry.chain.length);
    assert.equal(placed.length, withEvents.length);
    assert.deepEqual(
      effectChildren("MatchBattleCreatureEffectActivatedEvent")
        .map((entry) => entry.effect)
        .at(-1),
      "USE_CREATURE_AS_ITEM",
    );
    assert.deepEqual(
      effectChildren("MatchSpellUsedEvent").map((entry) => entry.effect),
      ["DrawCardsSpellEffect", "GainMagicSpellEffect", "DamageSpellEffect"],
    );
    assert.deepEqual(effectChildren("MatchCardDrawnEvent"), []);
    assert.deepEqual(
      effectsWithoutEvents("creature").map((entry) => entry.effect),
      ["FORBID_INVASION", "FORBID_MOVEMENT"],
    );
  });

  it("keeps_the_order_of_the_groups", () => {
    assert.equal(
      motionCatalog().length,
      Object.keys(EVENT_GROUPS).length + Object.keys(BOARD_PARTS).length,
    );
  });

  it("lists_the_board_stages_after_the_battle_result_separately", () => {
    const succeeded = eventMotion("MatchInvasionSucceededEvent");
    const board = boardPartMotion("MatchInvasionSucceededEvent");
    assert.equal(board?.scene, "board");
    assert.equal(board?.skip, "result");
    assert.deepEqual(
      board?.after.map((part) => part.name),
      succeeded.after.slice(1).map((part) => part.name),
    );
    assert.equal(boardPartMotion("MatchCreaturePlacedEvent"), null);
  });

  it("stops_the_battle_row_at_the_battle_result", () => {
    const battle = battlePartMotion("MatchInvasionFailedEvent");
    assert.deepEqual(
      battle.after.map((part) => part.name),
      ["result"],
    );
    assert.equal(battle.until, "result");
    assert.equal(battlePartMotion("MatchCreaturePlacedEvent").until, null);
  });

  // 段の表で動きの無い出来事は、ほかの所で見せると決めたものだけ（演出を足し忘れた出来事に気づくため。2026-11-29 オーナー。game#152）
  it("events_without_stage_motion_are_only_the_decided_ones", () => {
    const decided: Record<string, string> = {
      // 始まりの発表・順番の発表で見せる（start=1 の始まりからの再生）
      MatchCreatedEvent: "始まりの発表",
      MatchTurnOrderDecidedEvent: "順番の発表",
      MatchDrawPilesShuffledEvent: "始まりの発表",
      MatchHandsDealtEvent: "始まりの発表",
      // 当てた後の番の吹き出し（「手札が上限を超えたので、上限まで捨てる」）
      MatchHandLimitExceededEvent: "番の吹き出し",
      // 名札の honey の輪が次の人へ移る・カメラが次の人のコマへ移る
      MatchTurnEndedEvent: "名札の輪とカメラ",
      // 戦闘の画面（「アイテムを選んでいます」・伏せ札・返す動き・値の欄の札と棒・踏み込み・ダメージの数）
      MatchItemChosenEvent: "戦闘の画面",
      MatchCreatureAsItemChosenEvent: "戦闘の画面",
      MatchItemChoiceConcealedEvent: "戦闘の画面",
      MatchItemSkippedEvent: "戦闘の画面",
      MatchItemUsedEvent: "戦闘の画面",
      MatchCreatureUsedAsItemEvent: "戦闘の画面",
      MatchBattleSupportEffectActivatedEvent: "戦闘の画面",
      MatchBattleTerrainEffectActivatedEvent: "戦闘の画面",
      MatchBattleCreatureEffectActivatedEvent: "戦闘の画面",
      MatchBattleItemEffectActivatedEvent: "戦闘の画面",
      MatchCreatureStruckEvent: "戦闘の画面",
      MatchInvadingCreatureDestroyedEvent: "戦闘の画面",
      MatchDefendingCreatureDestroyedEvent: "戦闘の画面",
      // 戦闘の中の破壊は侵略の結果の後の盤面の段、盤面の破壊は破壊されたマスで、条件つきで見せる（段の表の見本には出ない）
      MatchDestructionCreatureEffectActivatedEvent: "条件つき",
      MatchCardReturnedToHandEvent: "条件つき",
      MatchMagicReceivedEvent: "条件つき",
      // 勝ち負けの発表で見せる
      MatchEndedEvent: "勝ち負けの発表",
      MatchRewardDrawnEvent: "勝ち負けの発表",
      MatchAllRewardsReceivedEvent: "勝ち負けの発表",
    };
    const withoutMotion = Object.keys(EVENT_GROUPS).filter((name) => {
      const motion = eventMotion(name);
      return [
        ...motion.before,
        ...(motion.beforeInScene ?? []),
        ...motion.after,
      ]
        .map((stage) => stage.name)
        .every((stage) => stage === "wait");
    });
    assert.deepEqual(withoutMotion.sort(), Object.keys(decided).sort());
  });
});
