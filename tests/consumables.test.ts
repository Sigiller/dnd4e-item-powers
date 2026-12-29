import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { grantsSystemPowers, outOfStock, stockQuantity, stockUseUpdate, usesStock, type StockItem } from "../src/consumables.js";

function item(type: string, system: StockItem["system"] = {}): StockItem {
  return { type, system };
}

describe("usesStock", () => {
  it("takes from the stack for consumables other than ammunition", () => {
    assert.equal(usesStock(item("consumable", { consumableType: "potion", quantity: 1 })), true);
    assert.equal(usesStock(item("consumable", { consumableType: "alchemical", quantity: 1 })), true);
    assert.equal(usesStock(item("consumable", { quantity: 1 })), true);
    assert.equal(usesStock(item("consumable", { consumableType: "ammo", quantity: 20 })), false);
    assert.equal(usesStock(item("equipment", { quantity: 1 })), false);
  });
});

describe("stock rules", () => {
  it("lowers the quantity of a consumable without charges, never below zero", () => {
    assert.deepEqual(stockUseUpdate(item("consumable", { quantity: 3 }), null), { "system.quantity": 2 });
    assert.deepEqual(stockUseUpdate(item("consumable", { quantity: 0 }), null), { "system.quantity": 0 });
    assert.deepEqual(stockUseUpdate(item("consumable", { quantity: 2, uses: { value: 1, max: "", per: "" } }), null), { "system.quantity": 1 });
  });

  it("spends charges like Item4e#_rollConsumable", () => {
    const potion = (quantity: number, value: number, max = 1) => item("consumable", { quantity, uses: { value, max, per: "charges" } });
    assert.deepEqual(stockUseUpdate(potion(3, 1), 1), { "system.quantity": 2, "system.uses.value": 1 });
    assert.deepEqual(stockUseUpdate(potion(1, 1), 1), { "system.quantity": 0, "system.uses.value": 0 });
    assert.deepEqual(stockUseUpdate(potion(2, 3, 3), 3), { "system.uses.value": 2 });
    assert.deepEqual(stockUseUpdate(potion(2, 1, 3), null), { "system.quantity": 1, "system.uses.value": 3 });
  });

  it("reads a missing or odd quantity as zero", () => {
    assert.equal(stockQuantity(item("consumable", { quantity: null })), 0);
    assert.equal(stockQuantity(item("consumable")), 0);
    assert.equal(stockQuantity(item("consumable", { quantity: Number.NaN })), 0);
  });

  it("is out of stock only for a stock item with none left", () => {
    assert.equal(outOfStock(item("consumable", { quantity: 0 })), true);
    assert.equal(outOfStock(item("consumable", { quantity: 1 })), false);
    assert.equal(outOfStock(item("consumable", { consumableType: "ammo", quantity: 0 })), false);
    assert.equal(outOfStock(item("equipment", { quantity: 0 })), false);
  });
});

describe("grantsSystemPowers", () => {
  it("reads the Set of a document and the array of source data", () => {
    assert.equal(grantsSystemPowers(new Set(["Compendium.x.y.Item.z"])), true);
    assert.equal(grantsSystemPowers(new Set()), false);
    assert.equal(grantsSystemPowers(["Compendium.x.y.Item.z"]), true);
    assert.equal(grantsSystemPowers([]), false);
    assert.equal(grantsSystemPowers(undefined), false);
  });
});
