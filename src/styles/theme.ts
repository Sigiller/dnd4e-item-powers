/**
 * Module theme. Chip colours reuse the dnd4e system's --background-<useType> variables (defined on .dnd4e and
 * .chat-log), so chips match the Powers tab rows and power chat cards, including the colour-blind palettes.
 */
export const itemPowersTheme = {
  chipText: "#ffffff",
  chipFallback: "#4a4a4a",
  radiusControl: "3px",
  spentOpacity: 0.45,
  fontSize: "var(--font-size-12, 12px)",
} as const;

export type ItemPowersTheme = typeof itemPowersTheme;
