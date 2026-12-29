import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { concretePowerIds, grantsSystemPowers, missingSystemPowers, systemPowerUuids, type GrantState } from "../src/system-powers.js";

const ITEM = "Actor.a.Item.orb";
const ORB_1 = "Compendium.dnd-4e-compendium.module-item-powers.Item.p1";
const ORB_2 = "Compendium.dnd-4e-compendium.module-item-powers.Item.p2";
const NAMES: Record<string, string> = { [ORB_1]: "Silver Orb Power - Daily", [ORB_2]: "Silver Orb Power - Encounter" };

function state(extra: Partial<GrantState> = {}): GrantState {
  return {
    itemUuid: ITEM,
    equipped: true,
    itemPowers: new Set([ORB_1, ORB_2]),
    concreteIds: undefined,
    actorPowers: [],
    sourceName: (uuid) => NAMES[uuid] ?? null,
    ...extra,
  };
}

describe("systemPowerUuids", () => {
  it("reads the Set of a document and the array of source data", () => {
    assert.deepEqual(systemPowerUuids(new Set([ORB_1])), [ORB_1]);
    assert.deepEqual(systemPowerUuids([ORB_1, "", 3]), [ORB_1]);
    assert.deepEqual(systemPowerUuids(undefined), []);
    assert.equal(grantsSystemPowers(new Set()), false);
    assert.equal(grantsSystemPowers([ORB_2]), true);
  });
});

describe("missingSystemPowers", () => {
  it("copies every power of an item created equipped", () => {
    assert.deepEqual(missingSystemPowers(state()), [ORB_1, ORB_2]);
  });

  it("copies nothing for an unequipped item: equipping it makes the system copy them", () => {
    assert.deepEqual(missingSystemPowers(state({ equipped: false })), []);
  });

  it("copies nothing once powers were made for the item", () => {
    assert.deepEqual(missingSystemPowers(state({ concreteIds: ["x"] })), []);
    const granted = { name: "Silver Orb Power - Daily", originItem: ITEM, sourceId: ORB_1 };
    assert.deepEqual(missingSystemPowers(state({ actorPowers: [granted] })), []);
  });

  it("skips powers the actor already has by source or by name, and links that do not resolve", () => {
    const imported = { name: "Silver Orb Power - Daily", originItem: null, sourceId: null };
    assert.deepEqual(missingSystemPowers(state({ actorPowers: [imported] })), [ORB_2]);
    const sameSource = { name: "Renamed", originItem: "Actor.a.Item.other", sourceId: ORB_2 };
    assert.deepEqual(missingSystemPowers(state({ actorPowers: [sameSource] })), [ORB_1]);
    assert.deepEqual(missingSystemPowers(state({ itemPowers: [ORB_1, "Item.gone"] })), [ORB_1]);
  });

  it("ignores an empty concreteIds list", () => {
    assert.deepEqual(missingSystemPowers(state({ concreteIds: [] })), [ORB_1, ORB_2]);
  });
});

describe("concretePowerIds", () => {
  it("keeps the string ids of the flag and nothing else", () => {
    assert.deepEqual(concretePowerIds(["a", "", 3, "b"]), ["a", "b"]);
    assert.deepEqual(concretePowerIds(undefined), []);
    assert.deepEqual(concretePowerIds("a"), []);
  });
});
