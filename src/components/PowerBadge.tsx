import styled from "styled-components";
import { itemPowers, linkedPowerSpent } from "../item-powers.js";
import { powerChipView } from "../power-view.js";
import { powerUsage, type Dnd4eItem } from "../types/dnd4e.js";
import { useActorRevision } from "./useActorRevision.js";

const Badge = styled.span<{ $colour: string }>`
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1px solid ${({ theme }) => theme.chipText};
  background: ${({ $colour, theme }) => `var(--background-${$colour}, ${theme.chipFallback})`};
  color: ${({ theme }) => theme.chipText};
  font-size: 8px;
  font-weight: bold;
  line-height: 1;
  pointer-events: none;
`;

/**
 * A badge on the item's image: a bolt for one power, the number of powers for several (the image click uses the power
 * or opens a menu of them, see inventory/mount.tsx). When every power of the item is spent, or the item is a consumable
 * with none left, `data-spent` turns the whole image cell grey (see styles/host-styles.tsx).
 */
export function PowerBadge({ item }: { item: Dnd4eItem }) {
  useActorRevision(item.actor ?? NO_ACTOR);
  const powers = itemPowers(item);
  if (!powers.length) return null;
  const views = powers.map(({ power }) => powerChipView(powerUsage(power), power.preparedMaxUses));
  const spent = powers.map(({ power }) => linkedPowerSpent(item, power));
  const allSpent = spent.every(Boolean);
  // The colour of the first power still usable; with several powers the badge shows their number instead of a bolt.
  const colour = (views.find((_, index) => !spent[index]) ?? views[0])?.colour ?? "other";
  return (
    <Badge $colour={colour} data-spent={allSpent} aria-hidden="true">
      {powers.length > 1 ? powers.length : <i className="fa-solid fa-bolt" />}
    </Badge>
  );
}

const NO_ACTOR = { uuid: "" } as never;
