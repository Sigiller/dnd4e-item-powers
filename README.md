# D&D 4e Item Powers

Foundry VTT v14 module for the dnd4e system (0.9.3). It shows a magic item's powers on the item itself and uses them
from there, through the same call as a click in the Powers tab (`actor.usePower`; Shift fast-forwards as usual):

- **Inventory row** — a badge on the item's image: a bolt for one power, the number of powers for several. Clicking
  the image uses the power, or opens a menu of the item's powers (frequency, action, uses; spent ones dimmed). Shift
  fast-forwards, Alt+click sends the item to chat as before. When every power of the item is spent, the image turns
  black and white. Works on the dnd4e sheet and on fox-4e-styling's sheet.
- **Item context menu** — "Recharge: <power> (<frequency>)" for each power of the item that has a use spent: refills
  that power to its maximum uses (no roll). Rests need nothing from this module: the system's short rest refills
  powers with `uses.per` = encounter, its extended rest encounter and daily ones.
- **Item chat card** — the card dnd4e posts when an item is sent to chat gets a "Use" chip for each power (owners only).
- **Item sheet** — an "Item Powers" block: use, open, unlink; link a power of the character, drop a power from the
  Powers tab or a compendium, or find the item's powers in the DnD 4e Compendium item powers pack. The compendium
  button is hidden for an item whose `system.itemPowers` is filled: the system copies those powers itself when the
  item is equipped, and an import would give the character a second copy.
- **Powers of an item created equipped** — dnd4e copies an item's `system.itemPowers` onto the actor only when
  `system.equipped` changes, so an item created already equipped (compendium weapons and equipment, any weapon or
  armour of an NPC) gets nothing. The module copies them the same way when such an item or an actor with such items is
  created (flags `dnd4e.originItem` / `dnd4e.sourceId`, ids in `flags.dnd4e.concreteItemPowerIds`, so unequipping
  removes them through the system), and the item sheet offers "Get the item's powers" for items already in the world.
  Powers the actor already has by source or by name are skipped.
- **Delete fix for granted powers** — works around a dnd4e 0.9.3 bug: deleting an item that has its granted powers, or
  deleting one granted power by hand, deleted the powers twice and failed with `Item "<id>" does not exist!` (the item
  stayed, with its `system.itemPowers` emptied). The module flags the powers in memory before the system's delete runs
  and, for a power deleted by hand, removes its link from the item afterwards, as the system means to.
- **Consumables** — using a consumable's power (from this module, the Powers tab or anywhere else) spends the
  consumable the way using the item itself does: a charge, then one item of the stack, down to quantity 0. Ammunition
  is left alone. A consumable with none left cannot be used from the badge or the chips, and its image turns grey.
  Sending a consumable to chat already spends one item (the system does it), so the first power used from that card
  spends nothing more.

Powers stay ordinary power items on the actor; nothing is restructured. A power belongs to an item by, in order:
a link made on the item sheet (flag `dnd4e-item-powers.item`), the system's own link (`flags.dnd4e.originItem`), or its
name (`<Item> Power - Daily|Encounter|At-Will|Consumable`, ignoring "(Level N)" and "+N").

## Development

```bash
npm ci
npm run check   # lint + typecheck + tests + build
```
