import { mountChatChips } from "./chat/mount.js";
import { MODULE_ID } from "./constants.js";
import { onActorCreated, onItemCreated, onPowerUsed, type ItemCardMessage } from "./item-powers.js";
import { addRechargeOptions, type ContextEntry } from "./inventory/power-menu.js";
import { mountInventoryChips } from "./inventory/mount.js";
import { mountItemPanel } from "./item-sheet/mount.js";
import { unmountPortals } from "./portals.js";
import { onItemDeleted, patchItemDelete } from "./system-patches.js";
import { HostStyles } from "./styles/host-styles.js";

interface SheetApp {
  document?: unknown;
}

/** Hooks named after system classes are unknown to fvtt-types; register them through one typed cast point. */
const on = Hooks.on.bind(Hooks) as unknown as {
  (hook: "renderActorSheet4e" | "renderItemSheet4e", fn: (app: SheetApp, element: HTMLElement) => void): number;
  (hook: "closeApplicationV2", fn: (app: object) => void): number;
  (hook: "renderChatMessageHTML", fn: (message: ItemCardMessage, html: HTMLElement) => void): number;
  (hook: "DND4E.getItemContextOptions", fn: (item: unknown, options: ContextEntry[]) => void): number;
  (hook: "dnd4e.usePower", fn: (power: unknown) => void): number;
  (hook: "createItem" | "createActor" | "deleteItem", fn: (document: unknown, options: unknown, userId: string) => unknown): number;
};

Hooks.once("init", () => {
  if (game.system?.id !== "dnd4e") {
    console.warn(`${MODULE_ID} | Requires the dnd4e system, module disabled`);
    return;
  }

  // Render hooks fire for every class in the sheet's chain, so these also cover the NPC sheet.
  on("renderActorSheet4e", mountInventoryChips);
  on("renderItemSheet4e", mountItemPanel);
  on("closeApplicationV2", unmountPortals);
  on("renderChatMessageHTML", mountChatChips);
  on("DND4E.getItemContextOptions", addRechargeOptions);
  on("dnd4e.usePower", onPowerUsed);
  on("createItem", onItemCreated);
  on("createActor", onActorCreated);
  on("deleteItem", onItemDeleted);
});

Hooks.once("setup", () => {
  if (game.system?.id !== "dnd4e") return;
  patchItemDelete();
});

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd4e") return;
  HostStyles.mount();
});
