import { useState, type DragEvent } from "react";
import { grantsSystemPowers } from "../system-powers.js";
import { localize } from "../i18n.js";
import { grantMissingPowers, importCompendiumPowers, itemPowers, missingItemPowers, linkDroppedPower, linkPower, unlinkedPowers, unlinkPower } from "../item-powers.js";
import { powerChipView } from "../power-view.js";
import { powerUsage, type Dnd4eItem } from "../types/dnd4e.js";
import { PowerChip } from "./PowerChip.js";
import {
  Controls,
  Empty,
  IconButton,
  Legend,
  LinkSelect,
  Panel,
  PowerMeta,
  PowerName,
  PowerRow,
  TextButton,
} from "./ItemPowersPanel.styles.js";
import { useActorRevision } from "./useActorRevision.js";

export interface ItemPowersPanelProps {
  item: Dnd4eItem;
}

function droppedUuid(event: DragEvent): string | null {
  try {
    const data = JSON.parse(event.dataTransfer.getData("text/plain")) as { type?: string; uuid?: string };
    return data.type === "Item" && typeof data.uuid === "string" ? data.uuid : null;
  } catch {
    return null;
  }
}

/** Item sheet block: the item's powers with a use button, plus linking controls for the owner. */
export function ItemPowersPanel({ item }: ItemPowersPanelProps) {
  const actor = item.actor;
  useActorRevision(actor ?? NO_ACTOR);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  if (!actor) return null;

  const powers = itemPowers(item);
  const editable = actor.isOwner;
  const candidates = editable ? unlinkedPowers(actor) : [];
  // The system copies these powers itself when the item is equipped; an import would make a second copy.
  const systemGranted = grantsSystemPowers(item.system.itemPowers);
  // Equipped, but the system never copied them (the item was created equipped): offer to copy them now.
  const missing = editable ? missingItemPowers(item) : [];
  const equipHint = systemGranted && !item.system.equipped && !powers.length;

  const run = async (task: () => Promise<unknown>): Promise<void> => {
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  const onLink = (): void => {
    const power = actor.items.get(selected);
    if (!power) return;
    setSelected("");
    void run(() => linkPower(power, item.id));
  };

  const onDrop = (event: DragEvent<HTMLFieldSetElement>): void => {
    setDragOver(false);
    const uuid = droppedUuid(event);
    if (!uuid || !editable) return;
    event.preventDefault();
    event.stopPropagation();
    void run(() => linkDroppedPower(item, uuid));
  };

  return (
    <Panel
      $dragOver={dragOver}
      onDragOver={(event) => {
        if (!editable) return;
        event.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <Legend>{localize("DIP.Panel.Title")}</Legend>
      {powers.length ? (
        powers.map(({ power, source }) => {
          const view = powerChipView(powerUsage(power), power.preparedMaxUses);
          return (
            <PowerRow key={power.id}>
              <PowerChip actor={actor} power={power} item={item} />
              <PowerName>
                <a onClick={() => power.sheet?.render({ force: true })} data-tooltip={localize("DIP.Panel.OpenPower")}>
                  {power.name}
                </a>
                <PowerMeta>
                  {[power.system.rangeText, localize(`DIP.Source.${source}`)].filter(Boolean).join(" · ")}
                  {view.uses ? ` · ${view.uses.value}/${view.uses.max}` : ""}
                </PowerMeta>
              </PowerName>
              {editable ? (
                <IconButton
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => unlinkPower(power))}
                  data-tooltip={localize("DIP.Panel.Unlink")}
                  aria-label={localize("DIP.Panel.Unlink")}
                >
                  <i className="fa-solid fa-link-slash" />
                </IconButton>
              ) : null}
            </PowerRow>
          );
        })
      ) : (
        <Empty>{localize(missing.length ? "DIP.Grant.Missing" : equipHint ? "DIP.Panel.EquipHint" : "DIP.Panel.Empty")}</Empty>
      )}
      {missing.length && powers.length ? <Empty>{localize("DIP.Grant.Missing")}</Empty> : null}
      {editable ? (
        <Controls>
          <LinkSelect value={selected} onChange={(event) => setSelected(event.target.value)} disabled={busy || !candidates.length}>
            <option value="">{localize(candidates.length ? "DIP.Panel.LinkPlaceholder" : "DIP.Panel.NoCandidates")}</option>
            {candidates.map((power) => (
              <option key={power.id} value={power.id}>
                {power.name}
              </option>
            ))}
          </LinkSelect>
          <TextButton type="button" disabled={busy || !selected} onClick={onLink}>
            <i className="fa-solid fa-link" /> {localize("DIP.Panel.Link")}
          </TextButton>
          {missing.length ? (
            <TextButton type="button" disabled={busy} onClick={() => void run(() => grantMissingPowers(item, true))}>
              <i className="fa-solid fa-bolt" /> {localize("DIP.Grant.Button")}
            </TextButton>
          ) : null}
          {systemGranted ? null : (
            <TextButton type="button" disabled={busy} onClick={() => void run(() => importCompendiumPowers(item))}>
              <i className="fa-solid fa-atlas" /> {localize("DIP.Panel.FindInCompendium")}
            </TextButton>
          )}
        </Controls>
      ) : null}
      {editable ? <Empty>{localize("DIP.Panel.DropHint")}</Empty> : null}
    </Panel>
  );
}

const NO_ACTOR = { uuid: "" } as never;
