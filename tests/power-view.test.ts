import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { distinctPowerName, powerChipView, powerFrequency, pipStates, powerShortName, rechargeUpdates, type PowerUsageData } from "../src/power-view.js";

function data(extra: Partial<PowerUsageData> = {}): PowerUsageData {
  return { useType: "item", actionType: "free", uses: { value: 1, max: "1", per: "day" }, ...extra };
}

describe("powerFrequency", () => {
  it("reads the uses period first", () => {
    assert.equal(powerFrequency(data()), "daily");
    assert.equal(powerFrequency(data({ uses: { value: 1, max: "1", per: "enc" } })), "encounter");
    assert.equal(powerFrequency(data({ uses: { value: 1, max: "1", per: "charges" } })), "charges");
  });

  it("falls back to the use type", () => {
    assert.equal(powerFrequency(data({ useType: "atwill", uses: { value: null, max: "", per: "" } })), "atwill");
    assert.equal(powerFrequency(data({ useType: "encounter", uses: { value: 0, max: "0", per: null } })), "encounter");
    assert.equal(powerFrequency(data({ useType: "item", uses: { value: null, max: "", per: null } })), "other");
  });
});

describe("powerChipView", () => {
  it("shows remaining uses and the spent state", () => {
    assert.deepEqual(powerChipView(data(), 1).uses, { value: 1, max: 1 });
    assert.equal(powerChipView(data(), 1).spent, false);
    assert.equal(powerChipView(data({ uses: { value: 0, max: "1", per: "day" } }), 1).spent, true);
  });

  it("has no counter without a uses period or with max 0", () => {
    assert.equal(powerChipView(data({ uses: { value: 0, max: "0", per: "" } }), null).uses, null);
    assert.equal(powerChipView(data({ uses: { value: 0, max: "0", per: "enc" } }), 0).uses, null);
    assert.equal(powerChipView(data({ uses: { value: 0, max: "0", per: "enc" } }), 0).spent, false);
  });

  it("reads a numeric max when the prepared value is unknown and clamps the value", () => {
    assert.deepEqual(powerChipView(data({ uses: { value: 5, max: "2", per: "day" } }), null).uses, { value: 2, max: 2 });
  });

  it("colours by use type like the Powers tab", () => {
    assert.equal(powerChipView(data(), 1).colour, "item");
    assert.equal(powerChipView(data({ useType: "encounter" }), 1).colour, "encounter");
    assert.equal(powerChipView(data({ useType: "weird" }), 1).colour, "other");
  });
});

describe("pipStates", () => {
  it("returns pips for short counters only", () => {
    assert.deepEqual(pipStates({ value: 1, max: 2 }), [true, false]);
    assert.equal(pipStates({ value: 3, max: 10 }), null);
    assert.equal(pipStates(null), null);
  });
});

describe("distinctPowerName", () => {
  it("hides compendium names that only repeat the item", () => {
    assert.equal(distinctPowerName("Pearl of Power Power - Daily", "Pearl of Power (Level 7)"), null);
    assert.equal(distinctPowerName("Force Shield", "Force Shield"), null);
  });

  it("shows names of powers linked by hand", () => {
    assert.equal(
      distinctPowerName("Battle Standard of the Hungry Blade Power - Encounter", "Штандарт Репейников Ретмара"),
      "Battle Standard of the Hungry Blade Power - Encounter"
    );
  });
});

describe("rechargeUpdates", () => {
  it("refills spent and partly used powers to their maximum", () => {
    const updates = rechargeUpdates([
      { id: "a", data: data({ uses: { value: 0, max: "1", per: "day" } }), preparedMax: 1 },
      { id: "b", data: data({ uses: { value: 1, max: "3", per: "charges" } }), preparedMax: 3 },
    ]);
    assert.deepEqual(updates, [
      { _id: "a", "system.uses.value": 1 },
      { _id: "b", "system.uses.value": 3 },
    ]);
  });

  it("skips full powers and powers without limited uses", () => {
    const updates = rechargeUpdates([
      { id: "full", data: data(), preparedMax: 1 },
      { id: "atwill", data: data({ useType: "atwill", uses: { value: null, max: "", per: "" } }), preparedMax: null },
    ]);
    assert.deepEqual(updates, []);
  });
});

describe("powerShortName", () => {
  it("drops the compendium power suffix", () => {
    assert.equal(powerShortName("Golden Blade Power - Daily"), "Golden Blade");
    assert.equal(powerShortName("Inferno Oil (Level 10) Power - Consumable"), "Inferno Oil (Level 10)");
    assert.equal(powerShortName("Ring of Calling Power - At-Will"), "Ring of Calling");
  });

  it("keeps names without the suffix", () => {
    assert.equal(powerShortName("Protect the Priestess!"), "Protect the Priestess!");
    assert.equal(powerShortName("Pearl of Power"), "Pearl of Power");
  });
});
