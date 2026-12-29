import { chipLabel } from "../components/PowerChip.js";
import { CSS_PREFIX } from "../constants.js";
import { formatMessage, localize } from "../i18n.js";
import { applyPower, itemPowers, linkedPowerSpent, needsRecharge, rechargePower } from "../item-powers.js";
import { powerChipView, powerShortName } from "../power-view.js";
import { asDnd4eItem, isPhysicalItem, powerUsage, type Dnd4eActor, type Dnd4eItem } from "../types/dnd4e.js";

export const SPENT_ENTRY_CLASS = `${CSS_PREFIX}-spent`;

/** A core ContextMenu entry in the v14 form (label / visible / onClick; name / condition / callback are deprecated). */
export interface ContextEntry {
  label: string;
  icon: string;
  classes?: string;
  visible?: () => boolean;
  onClick: (event: PointerEvent) => unknown;
}

interface ContextMenuLike {
  render: (target: HTMLElement, options: { event: Event }) => Promise<unknown>;
  close: (options?: { animate?: boolean }) => Promise<unknown>;
}

type ContextMenuClass = new (
  container: HTMLElement,
  selector: string,
  entries: ContextEntry[],
  options: { eventName: string; fixed: boolean; relative: "target" | "cursor"; jQuery: boolean }
) => ContextMenuLike;

/** "Golden Blade (Encounter)": the name a menu entry gives a power. */
export function powerMenuName(power: Dnd4eItem): string {
  const view = powerChipView(powerUsage(power), power.preparedMaxUses);
  return `${powerShortName(power.name)} (${localize(`DIP.Frequency.${view.frequency}`)})`;
}

function pickerLabel(power: Dnd4eItem): string {
  const view = powerChipView(powerUsage(power), power.preparedMaxUses);
  const uses = view.uses ? ` — ${view.uses.value}/${view.uses.max}` : "";
  return `${powerShortName(power.name)} — ${chipLabel(power)}${uses}`;
}

/**
 * The menu of an item with several powers, opened by a click on its image: one entry per power, spent ones dimmed.
 * It is the core ContextMenu, shown by hand at the image, so it looks like the sheet's right-click menu. Its event name
 * never fires, so it does not take over any real click.
 */
export async function openPowerPicker(
  image: HTMLElement,
  actor: Dnd4eActor,
  item: Dnd4eItem,
  powers: Dnd4eItem[],
  event: MouseEvent
): Promise<void> {
  const entries: ContextEntry[] = powers.map((power) => ({
    label: pickerLabel(power),
    icon: '<i class="fa-solid fa-bolt"></i>',
    classes: linkedPowerSpent(item, power) ? SPENT_ENTRY_CLASS : undefined,
    onClick: (clickEvent) => applyPower(actor, power, clickEvent),
  }));
  const MenuClass = CONFIG.ux.ContextMenu as unknown as ContextMenuClass;
  const menu = new MenuClass(image, ".item-image", entries, { eventName: `${CSS_PREFIX}-never`, fixed: true, relative: "target", jQuery: false });
  const current = ui.context as ContextMenuLike | undefined;
  await current?.close({ animate: false });
  (ui as { context?: ContextMenuLike }).context = menu;
  await menu.render(image, { event });
}

/**
 * Add one "Recharge: <power>" entry per power of the item to the item context menu of a dnd4e actor sheet (hook
 * DND4E.getItemContextOptions). An entry shows only while its power has a use spent; the menu is built when it opens,
 * so it reads current uses.
 */
export function addRechargeOptions(document: unknown, options: ContextEntry[]): void {
  const item = asDnd4eItem(document);
  if (!item || !isPhysicalItem(item)) return;
  for (const { power } of itemPowers(item)) {
    const name = powerMenuName(power);
    options.push({
      label: formatMessage("DIP.Recharge.One", { power: name }),
      icon: '<i class="fa-solid fa-battery-full"></i>',
      visible: () => item.isOwner && needsRecharge(power),
      onClick: () => rechargePower(power, name),
    });
  }
}
