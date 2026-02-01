/**
 * Manager for arena immediate_item_drop events.
 * Parses drop payloads and determines which in-game effects to apply (e.g. Shield / takeback).
 * State for effects (e.g. who has shield) lives in useGameStore; this module is pure parsing + constants.
 */

export type ShieldOwnerColor = "w" | "b" | null;

/** Item names that map to in-game effects */
export const IMMEDIATE_ITEM_NAMES = {
  SHIELD_MOVE: "Shield Move",
} as const;

export interface ImmediateItemDropPayload {
  type?: string;
  cost?: number;
  gameId?: string;
  item?: {
    id?: string;
    name?: string;
    category?: string;
    rarity?: string;
    price?: number;
    description?: string;
    image?: string;
    stats?: unknown[];
    effects?: unknown;
  };
  package?: { name?: string; image?: string; [key: string]: unknown };
  itemId?: string;
  itemName?: string;
  purchaserUsername?: string;
  targetPlayer?: string;
  targetPlayerName?: string;
  timestamp?: string;
  [key: string]: unknown;
}

export interface ParsedImmediateDrop {
  /** Color that receives the effect: 'w' = White, 'b' = Black */
  targetColor: ShieldOwnerColor;
  itemName: string;
  targetPlayerName: string | null;
  cost?: number;
  purchaserUsername?: string;
}

const TARGET_WHITE = ["white", "White", "WHITE"];
const TARGET_BLACK = ["black", "Black", "BLACK"];

/**
 * Maps arena targetPlayerName to chess color.
 * Returns which side (White or Black) receives the item effect.
 */
function targetPlayerNameToColor(targetPlayerName: string | undefined | null): ShieldOwnerColor {
  if (!targetPlayerName || typeof targetPlayerName !== "string") return null;
  const normalized = targetPlayerName.trim();
  if (TARGET_WHITE.includes(normalized)) return "w";
  if (TARGET_BLACK.includes(normalized)) return "b";
  return null;
}

/**
 * Parses an immediate_item_drop payload from the arena.
 * Use when onImmediateItemDrop fires; then apply targetColor to store (e.g. setShieldOwner) for Shield Move.
 */
export function parseImmediateItemDrop(data: ImmediateItemDropPayload | unknown): ParsedImmediateDrop | null {
  if (!data || typeof data !== "object") return null;

  const payload = data as Record<string, unknown>;
  const targetPlayerName =
    (payload.targetPlayerName as string) ??
    (payload.item as Record<string, unknown>)?.targetPlayer;
  const itemName =
    (payload.itemName as string) ??
    (payload.item as Record<string, unknown>)?.name ??
    (payload.package as Record<string, unknown>)?.name ??
    "Unknown Item";
  const cost = typeof payload.cost === "number" ? payload.cost : undefined;
  const purchaserUsername =
    typeof payload.purchaserUsername === "string" ? payload.purchaserUsername : undefined;

  const targetColor = targetPlayerNameToColor(
    typeof targetPlayerName === "string" ? targetPlayerName : undefined
  );

  return {
    targetColor,
    itemName: String(itemName),
    targetPlayerName: typeof targetPlayerName === "string" ? targetPlayerName : null,
    cost,
    purchaserUsername,
  };
}

/**
 * Returns whether this parsed drop is the Shield Move item (takeback effect).
 * When true, the client should set shield owner to parsed.targetColor.
 */
export function isShieldMoveItem(parsed: ParsedImmediateDrop | null): boolean {
  if (!parsed) return false;
  return parsed.itemName === IMMEDIATE_ITEM_NAMES.SHIELD_MOVE;
}
