import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  matchCompendiumPowers,
  normalizeItemName,
  powerItemNames,
  resolveItemPowers,
  UNLINKED,
  unlinkedPowerIds,
  type PhysicalItemRecord,
  type PowerRecord,
} from "../src/links.js";

function item(id: string, name: string): PhysicalItemRecord {
  return { id, uuid: `Actor.a.Item.${id}`, name };
}

function power(id: string, name: string, extra: Partial<PowerRecord> = {}): PowerRecord {
  return { id, name, powerType: "item", explicitItemId: null, originItemUuid: null, ...extra };
}

describe("normalizeItemName", () => {
  it("drops level, enhancement and quote differences", () => {
    assert.equal(normalizeItemName("Pearl of Power (Level 7)"), "pearl of power");
    assert.equal(normalizeItemName("Staff of Searing Death +3"), "staff of searing death");
    assert.equal(normalizeItemName('Кулон "Репейник Ретмара"'), normalizeItemName("Кулон «Репейник Ретмара»"));
  });

  it("keeps numbers that are part of the name", () => {
    assert.equal(normalizeItemName("Dice of Auspicious Fortune 5. 5. 14"), "dice of auspicious fortune 5. 5. 14");
  });
});

describe("powerItemNames", () => {
  it("strips the compendium frequency suffix once", () => {
    assert.ok(powerItemNames("Pearl of Power Power - Daily").includes("pearl of power"));
    assert.ok(powerItemNames("Gloves of Eldritch Admixture Power - Encounter").includes("gloves of eldritch admixture"));
    assert.ok(powerItemNames("Potion of Healing Power - Consumable").includes("potion of healing"));
  });

  it("does not strip the item's own trailing Power after the suffix", () => {
    assert.ok(!powerItemNames("Pearl of Power Power - Daily").includes("pearl of"));
  });

  it("accepts a bare trailing Power and the exact item name", () => {
    assert.ok(powerItemNames("Torch of Misery Power").includes("torch of misery"));
    assert.ok(powerItemNames("Helm of Able Defense").includes("helm of able defense"));
  });
});

describe("resolveItemPowers", () => {
  const items = [
    item("pearl", "Pearl of Power (Level 7)"),
    item("ring", "Ring of Calling"),
    item("gloves1", "River of Life Gloves (Level 7)"),
    item("gloves2", "River of Life Gloves (Level 7)"),
    item("standard", "Штандарт Репейников Ретмара"),
  ];

  it("links compendium-named item powers by name", () => {
    const links = resolveItemPowers(items, [power("p1", "Pearl of Power Power - Daily"), power("p2", "Ring of Calling Power - Daily")]);
    assert.deepEqual(links.get("pearl"), [{ powerId: "p1", source: "name" }]);
    assert.deepEqual(links.get("ring"), [{ powerId: "p2", source: "name" }]);
  });

  it("shows one power on every copy of the item", () => {
    const links = resolveItemPowers(items, [power("p", "River of Life Gloves Power - Daily")]);
    assert.equal(links.get("gloves1")?.length, 1);
    assert.equal(links.get("gloves2")?.length, 1);
  });

  it("does not match non-item powers by name", () => {
    const links = resolveItemPowers(items, [power("p", "Ring of Calling", { powerType: "class" })]);
    assert.equal(links.size, 0);
  });

  it("prefers an explicit link over the name", () => {
    const links = resolveItemPowers(items, [
      power("p", "Battle Standard of the Hungry Blade Power - Encounter", { explicitItemId: "standard" }),
      power("q", "Pearl of Power Power - Daily", { explicitItemId: "ring" }),
    ]);
    assert.deepEqual(links.get("standard"), [{ powerId: "p", source: "explicit" }]);
    assert.deepEqual(links.get("ring"), [{ powerId: "q", source: "explicit" }]);
    assert.equal(links.get("pearl"), undefined);
  });

  it("drops an explicit link to an item the actor no longer has", () => {
    const links = resolveItemPowers(items, [power("p", "Pearl of Power Power - Daily", { explicitItemId: "gone" })]);
    assert.equal(links.size, 0);
  });

  it("lets UNLINKED override a name match", () => {
    const links = resolveItemPowers(items, [power("p", "Pearl of Power Power - Daily", { explicitItemId: UNLINKED })]);
    assert.equal(links.size, 0);
  });

  it("uses the system's originItem link for any power type", () => {
    const links = resolveItemPowers(items, [power("p", "Anything", { powerType: "class", originItemUuid: "Actor.a.Item.ring" })]);
    assert.deepEqual(links.get("ring"), [{ powerId: "p", source: "system" }]);
  });
});

describe("unlinkedPowerIds", () => {
  it("lists powers no item claims", () => {
    const items = [item("ring", "Ring of Calling")];
    const powers = [power("p1", "Ring of Calling Power - Daily"), power("p2", "Protect the Priestess!")];
    assert.deepEqual(unlinkedPowerIds(resolveItemPowers(items, powers), powers), ["p2"]);
  });
});

describe("matchCompendiumPowers", () => {
  it("finds the item's powers in a compendium index", () => {
    const index = [
      { name: "Pearl of Power Power - Daily" },
      { name: "Ring of Calling Power - Daily" },
      { name: "Bottled Twilight Power - Daily" },
    ];
    assert.deepEqual(matchCompendiumPowers("Pearl of Power (Level 17)", index), [{ name: "Pearl of Power Power - Daily" }]);
    assert.deepEqual(matchCompendiumPowers("Nothing Like It", index), []);
  });

  it("takes the power of the item's own level when the powers come in levels", () => {
    const index = [
      { name: "Inferno Oil (Level 5) Power - Consumable" },
      { name: "Inferno Oil (Level 10) Power - Consumable" },
      { name: "Golden Blade Power - Daily" },
      { name: "Golden Blade Power - Encounter" },
    ];
    assert.deepEqual(matchCompendiumPowers("Inferno Oil (Level 10)", index), [{ name: "Inferno Oil (Level 10) Power - Consumable" }]);
    assert.equal(matchCompendiumPowers("Inferno Oil", index).length, 2);
    assert.equal(matchCompendiumPowers("Golden Blade +3", index).length, 2);
  });
});

describe("resolveItemPowers levels", () => {
  it("keeps level variants of a power on the item of that level", () => {
    const power = (id: string, name: string): PowerRecord => ({ id, name, powerType: "item", explicitItemId: null, originItemUuid: null });
    const links = resolveItemPowers(
      [item("o10", "Inferno Oil (Level 10)"), item("o20", "Inferno Oil (Level 20)")],
      [power("p10", "Inferno Oil (Level 10) Power - Consumable"), power("p20", "Inferno Oil (Level 20) Power - Consumable")]
    );
    assert.deepEqual(links.get("o10")?.map((link) => link.powerId), ["p10"]);
    assert.deepEqual(links.get("o20")?.map((link) => link.powerId), ["p20"]);
  });
});
