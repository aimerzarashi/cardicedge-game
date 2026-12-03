import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MatchFrame, PlayEvent } from "../../match-frame.ts";
import { elementChangeKey, matchStatsAt, total } from "./match-stats.ts";

function participant() {
  return {
    kind: "PLAYER",
    avatar: { name: "席" },
    position: { x: 0, y: 0 },
    magic: 1000,
    totalMagic: 1000,
    hand: [],
    drawPileCount: 10,
    discardPile: [],
    lastingSpellEffect: null,
    turnOrder: 0,
    passedCheckpoints: [],
    laps: 0,
    rewardReceived: false,
    rewardCards: [],
  };
}

// 席 1 の領地が (1, 0) にあり、(2, 0) は水属性の空き地
const ORIGIN = {
  revision: 0,
  round: 1,
  phase: null,
  dice: null,
  diceFaces: [],
  remainingSteps: 0,
  currentParticipant: 0,
  participants: [participant(), participant()],
  territories: [
    {
      position: { x: 1, y: 0 },
      owner: 1,
      chainCount: 1,
      value: 100,
      toll: 60,
      creature: {
        id: 1,
        hitPoints: 30,
        card: {
          __typename: "CreatureCardInfo",
          id: "c",
          name: "c",
          cost: 0,
          rarity: "NORMAL",
        },
      },
    },
  ],
  invasion: null,
  battle: null,
  lands: [
    { position: { x: 1, y: 0 }, level: 1, element: "FIRE" },
    { position: { x: 2, y: 0 }, level: 1, element: "WATER" },
  ],
  outcome: null,
} as unknown as MatchFrame;

function event(
  revision: number,
  typename: string,
  fields: Partial<PlayEvent> = {},
) {
  return {
    __typename: typename,
    revision,
    changes: { totalMagics: [], territoryValues: [] },
    ...fields,
  } as PlayEvent;
}

const BASE = { x: 0, y: 0 };

describe("matchStatsAt", () => {
  it("counts_invasions_for_the_attacker_and_defenses_for_the_owner_at_the_time_of_the_invasion", () => {
    const events = [
      event(1, "MatchTerritoryInvadedEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
      event(2, "MatchInvasionFailedEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
      event(3, "MatchTerritoryInvadedEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
      event(4, "MatchInvasionSucceededEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
    ];
    const [attacker, defender] = matchStatsAt(events, ORIGIN, BASE, 4);
    assert.equal(attacker.invasionsFailed, 1);
    assert.equal(attacker.invasionsSucceeded, 1);
    assert.equal(defender.defensesSucceeded, 1);
    assert.equal(defender.defensesFailed, 1);
    assert.equal(attacker.moveInvasionsSucceeded, 0);
    // 奪った・失った土地は、侵略した時点のレベルで数える（侵略に失敗したときは数えない）
    assert.deepEqual([...attacker.conqueredLevels], [["1", 1]]);
    assert.deepEqual([...defender.lostLevels], [["1", 1]]);
  });

  it("counts_level_ups_and_element_changes_with_the_state_right_before_each_event", () => {
    const events = [
      event(1, "MatchLandLeveledUpEvent", {
        participant: 1,
        position: { x: 1, y: 0 },
        level: 3,
      }),
      event(2, "MatchLandLeveledUpEvent", {
        participant: 1,
        position: { x: 1, y: 0 },
        level: 4,
      }),
      event(3, "MatchLandElementChangedEvent", {
        participant: 0,
        position: { x: 2, y: 0 },
        element: "FIRE",
      }),
      event(4, "MatchLandElementChangedEvent", {
        participant: 0,
        position: { x: 2, y: 0 },
        element: "WIND",
      }),
    ];
    const [changer, leveler] = matchStatsAt(events, ORIGIN, BASE, 4);
    assert.deepEqual(
      [...leveler.levelUps],
      [
        ["1→3", 1],
        ["3→4", 1],
      ],
    );
    assert.equal(total(leveler.levelUps), 2);
    assert.deepEqual(
      [...changer.elementChanges],
      [
        [elementChangeKey("WATER", "FIRE"), 1],
        [elementChangeKey("FIRE", "WIND"), 1],
      ],
    );
  });

  it("counts_only_up_to_the_stopped_revision", () => {
    const events = [
      event(1, "MatchLandLeveledUpEvent", {
        participant: 1,
        position: { x: 1, y: 0 },
        level: 2,
      }),
      event(2, "MatchLandLeveledUpEvent", {
        participant: 1,
        position: { x: 1, y: 0 },
        level: 3,
      }),
    ];
    assert.equal(total(matchStatsAt(events, ORIGIN, BASE, 1)[1].levelUps), 1);
  });

  it("counts_placements_tolls_for_the_payer_and_the_owner_relinquishes_and_depletions", () => {
    const events = [
      event(1, "MatchCreaturePlacedEvent", {
        participant: 0,
        position: { x: 2, y: 0 },
      }),
      event(2, "MatchTollPaidEvent", { participant: 0, owner: 1, magic: 60 }),
      event(3, "MatchTollPaidEvent", { participant: 0, owner: 1, magic: 90 }),
      event(4, "MatchTerritoryRelinquishedEvent", {
        participant: 0,
        position: { x: 2, y: 0 },
        magic: 80,
      }),
      event(5, "MatchMagicDepletedEvent", { participant: 0 }),
    ];
    const [payer, owner] = matchStatsAt(events, ORIGIN, BASE, 5);
    assert.equal(payer.placements, 1);
    assert.equal(payer.tollsPaid, 2);
    assert.equal(payer.tollPaidMagic, 150);
    assert.equal(owner.tollsReceived, 2);
    assert.equal(owner.tollReceivedMagic, 150);
    // 1 回あたりの最小と最大（払っていない・受け取っていなければ無い）
    assert.equal(payer.tollPaidMin, 60);
    assert.equal(payer.tollPaidMax, 90);
    assert.equal(owner.tollReceivedMin, 60);
    assert.equal(owner.tollReceivedMax, 90);
    assert.equal(owner.tollPaidMin, null);
    assert.equal(payer.relinquishes, 1);
    assert.equal(payer.depletions, 1);
  });

  it("counts_invasions_by_moving_a_creature_separately", () => {
    const events = [
      event(1, "MatchTerritoryInvadedByMoveEvent", {
        participant: 0,
        from: { x: 2, y: 0 },
        position: { x: 1, y: 0 },
      }),
      event(2, "MatchInvasionFailedEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
      event(3, "MatchTerritoryInvadedByMoveEvent", {
        participant: 0,
        from: { x: 2, y: 0 },
        position: { x: 1, y: 0 },
      }),
      event(4, "MatchInvasionSucceededEvent", {
        participant: 0,
        position: { x: 1, y: 0 },
      }),
    ];
    const [attacker] = matchStatsAt(events, ORIGIN, BASE, 4);
    assert.equal(attacker.invasionsSucceeded, 1);
    assert.equal(attacker.moveInvasionsSucceeded, 1);
    assert.equal(attacker.invasionsFailed, 1);
    assert.equal(attacker.moveInvasionsFailed, 1);
  });
});
