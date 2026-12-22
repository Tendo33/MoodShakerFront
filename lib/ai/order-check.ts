import { closestStrongGlass, type Order } from "@/lib/domain/order";

const LEVELS = { light: "low", medium: "medium", strong: "high" } as const;

/**
 * What the drink's codes get wrong about the order, as a line for the repair
 * turn, or null. The codes are the first thing the model writes, so the live
 * preview asks this before it shows anything.
 */
export function orderCodeIssue(order: Order, baseSpirit: string, alcoholLevel: string): string | null {
  if (order.strength === "none") {
    // A mocktail order must never come back with alcohol in it, whatever the model says.
    return alcoholLevel !== "none" || baseSpirit !== "none"
      ? "- alcoholLevel/baseSpirit: the guest asked for no alcohol; return a mocktail with alcoholLevel `none` and baseSpirit `none`"
      : null;
  }
  if (order.spirits.length > 0 && !(order.spirits as readonly string[]).includes(baseSpirit)) {
    // The guest only has these bottles; a drink built on another one is useless to them.
    return `- baseSpirit: the guest only has ${order.spirits.join(", ")}; build the drink on one of them (classic: choose a different classic that uses one)`;
  }
  if (closestStrongGlass(order) && alcoholLevel !== "medium") {
    // Sparkling wine has no spirit-forward classic. Marking that glass high would put 高度 on a wine drink.
    return "- alcoholLevel: sparkling wine has no stronger classic; this glass is the closest one, so alcoholLevel is `medium`";
  }
  const level = closestStrongGlass(order) ? "medium" : LEVELS[order.strength];
  if (alcoholLevel !== level) {
    return `- alcoholLevel: the guest asked for ${order.strength}; the drink must be \`${level}\` and its amounts must match`;
  }
  return null;
}
