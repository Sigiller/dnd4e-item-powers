import type { MouseEvent } from "react";
import { localize } from "../i18n.js";
import { outOfStock } from "../consumables.js";
import { applyPower, cardPaysForUse, linkedPowerSpent, type ItemCardMessage } from "../item-powers.js";
import { distinctPowerName, powerChipView, pipStates } from "../power-view.js";
import { powerUsage, type Dnd4eActor, type Dnd4eItem } from "../types/dnd4e.js";
import { Chip, ChipLabel, ChipName, ChipPrefix, Pip, Pips, UsesCount } from "./PowerChip.styles.js";

export interface PowerChipProps {
  actor: Dnd4eActor;
  power: Dnd4eItem;
  /** The item the power belongs to; the power's name is shown only when it adds something to the item's name. */
  item: Dnd4eItem;
  /** The item card the chip sits on, if any (a consumable's card pays for one use). */
  card?: ItemCardMessage;
  /** Start the chip with "Use" (chat cards, where a chip is less obviously a button). */
  usePrefix?: boolean;
}

function actionLabel(actionType: string): string {
  if (!actionType || actionType === "none") return "";
  return CONFIG.DND4E.abilityActivationTypes[actionType]?.labelShort ?? "";
}

export function chipLabel(power: Dnd4eItem): string {
  const view = powerChipView(powerUsage(power), power.preparedMaxUses);
  const frequency = localize(`DIP.Frequency.${view.frequency}`);
  const action = actionLabel(view.actionType);
  return action ? `${frequency} · ${action}` : frequency;
}

/** One power of an item: click uses it like the Powers tab (Shift fast-forwards), right-click opens its sheet. */
export function PowerChip({ actor, power, item, card, usePrefix = false }: PowerChipProps) {
  const view = powerChipView(powerUsage(power), power.preparedMaxUses);
  const paid = Boolean(card && cardPaysForUse(item, card));
  const spent = linkedPowerSpent(item, power, paid);
  const state = view.spent ? localize("DIP.Spent") : spent && outOfStock(item) ? localize("DIP.NoneLeft") : "";
  const pips = pipStates(view.uses);
  const name = distinctPowerName(power.name, item.name);
  const tooltip = [power.name, power.system.rangeText, state].filter(Boolean).join(" — ");

  const onClick = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    void applyPower(actor, power, event.nativeEvent, card);
  };
  const onContextMenu = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    power.sheet?.render({ force: true });
  };

  return (
    <Chip
      type="button"
      $colour={view.colour}
      $spent={spent}
      onClick={onClick}
      onContextMenu={onContextMenu}
      disabled={!actor.isOwner}
      data-tooltip={tooltip}
      aria-label={`${localize("DIP.Use")}: ${power.name}`}
    >
      {usePrefix ? <ChipPrefix>{localize("DIP.Use")}:</ChipPrefix> : null}
      {name ? <ChipName>{name}</ChipName> : null}
      <ChipLabel>{chipLabel(power)}</ChipLabel>
      {pips ? (
        <Pips aria-hidden="true">
          {pips.map((filled, index) => (
            <Pip key={index} $filled={filled} />
          ))}
        </Pips>
      ) : view.uses ? (
        <UsesCount>
          {view.uses.value}/{view.uses.max}
        </UsesCount>
      ) : null}
    </Chip>
  );
}
