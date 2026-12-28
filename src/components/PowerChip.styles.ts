import styled, { css } from "styled-components";
import type { PowerChipView } from "../power-view.js";

export const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`;

/**
 * Chips sit inside markup that styles every button: fox-4e-styling gives buttons in a PC's item card
 * `.chat-message.burble .dnd4e.item-card.Player.Character button` (specificity 0,6,1). `:not(#id)` adds id weight, so
 * the chip's own rules win without a chain of repeated classes.
 */
const WIN = "&:not(#dip-chip)";

export const Chip = styled.button<{ $colour: PowerChipView["colour"]; $spent: boolean }>`
  ${WIN} {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 6px;
    width: auto;
    min-width: 0;
    height: auto;
    min-height: 20px;
    margin: 0;
    padding: 1px 7px;
    border: none;
    border-radius: ${({ theme }) => theme.radiusControl};
    background: ${({ $colour, theme }) => `var(--background-${$colour}, ${theme.chipFallback})`};
    color: ${({ theme }) => theme.chipText};
    font-size: ${({ theme }) => theme.fontSize};
    line-height: 1.4;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: none;
  }

  ${WIN}:hover:not(:disabled),
  ${WIN}:focus-visible {
    background: ${({ $colour, theme }) => `var(--background-${$colour}, ${theme.chipFallback})`};
    color: ${({ theme }) => theme.chipText};
    filter: brightness(1.15);
    box-shadow: 0 0 4px var(--color-shadow-primary, #ff6400);
  }

  ${WIN}:disabled {
    cursor: default;
  }

  ${({ $spent, theme }) =>
    $spent &&
    css`
      ${WIN} {
        opacity: ${theme.spentOpacity};
      }
      ${WIN} > span:first-of-type {
        text-decoration: line-through;
      }
    `}
`;

export const ChipName = styled.span`
  font-weight: bold;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 18em;
`;

export const ChipLabel = styled.span``;

export const ChipPrefix = styled.span`
  font-weight: bold;
`;

export const Pips = styled.span`
  display: inline-flex;
  gap: 2px;
`;

export const Pip = styled.span<{ $filled: boolean }>`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  border: 1px solid ${({ theme }) => theme.chipText};
  background: ${({ $filled, theme }) => ($filled ? theme.chipText : "transparent")};
`;

export const UsesCount = styled.span`
  font-variant-numeric: tabular-nums;
`;
