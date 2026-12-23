import type { MealType } from "@/lib/meals";

/**
 * Ready-made items shown as tags for each meal.
 * Add names in quotes, separated by commas. Order matters only until
 * usage counts take over. New names are loaded on the next deploy or restart.
 */
export const STARTER_ITEMS: Record<MealType, string[]> = {
  // नाश्ता
  breakfast: [],
  // दुपारचे जेवण
  lunch: [],
  // रात्रीचे जेवण
  dinner: [],
};
