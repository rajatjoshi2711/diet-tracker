// Pure meal, date and text logic. Shared by server and browser. All dates are IST.

export type MealType = "breakfast" | "lunch" | "dinner";
export type Slot = { date: string; type: MealType };
export type Now = { date: string; hour: number; minute: number };

export const MEALS: { type: MealType; label: string; unlockHour: number }[] = [
  { type: "breakfast", label: "नाश्ता", unlockHour: 7 },
  { type: "lunch", label: "दुपारचे जेवण", unlockHour: 12 },
  { type: "dinner", label: "रात्रीचे जेवण", unlockHour: 18 },
];

export const MONTHS = [
  "जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून",
  "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर",
];
const DAYS = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

export const SUGGESTION_LIMIT = 15;
export const MAX_ITEM_LENGTH = 60;
export const MAX_ITEMS = 40;

export const isMealType = (v: unknown): v is MealType => MEALS.some((m) => m.type === v);
export const mealLabel = (type: MealType) => MEALS.find((m) => m.type === type)!.label;
export const slotKey = (s: Slot) => `${s.date}:${s.type}`;

export function istNow(ms: number = Date.now()): Now {
  const d = new Date(ms + 330 * 60_000);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}

export function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Same day some months earlier, or that month's last day when it is shorter. */
export function monthsBefore(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 - months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Every unlocked meal from `from` until now, latest first. */
export function unlockedSlots(now: Now, from: string): Slot[] {
  const slots: Slot[] = [];
  for (let date = now.date; date >= from; date = addDays(date, -1)) {
    for (const meal of [...MEALS].reverse()) {
      if (date < now.date || now.hour >= meal.unlockHour) slots.push({ date, type: meal.type });
    }
  }
  return slots;
}

export function isUnlocked(slot: Slot, now: Now): boolean {
  if (slot.date !== now.date) return slot.date < now.date;
  return now.hour >= MEALS.find((m) => m.type === slot.type)!.unlockHour;
}

/** The meal unlocked most recently. Before 7 am that is still last night's dinner. */
export function activeSlot(now: Now): Slot {
  return unlockedSlots(now, addDays(now.date, -1))[0];
}

export function nextUnlockText(now: Now): string {
  const next = MEALS.find((m) => m.unlockHour > now.hour);
  const meal = next ?? MEALS[0];
  return `${meal.label} ${next ? "आज" : "उद्या"} ${hourLabel(meal.unlockHour)} वाजता सुरू होईल.`;
}

export const toMarathiDigits = (v: string | number) =>
  String(v).replace(/\d/g, (d) => "०१२३४५६७८९"[Number(d)]);

export function hourLabel(hour: number): string {
  const part =
    hour < 4 || hour >= 20 ? "रात्री" : hour < 6 ? "पहाटे" : hour < 12 ? "सकाळी" : hour < 16 ? "दुपारी" : "संध्याकाळी";
  return `${part} ${toMarathiDigits(hour % 12 || 12)}`;
}

/** "08:05" becomes "सकाळी ८:०५" */
export function timeLabel(time: string): string {
  const [h, m] = time.split(":");
  return `${hourLabel(Number(h))}:${toMarathiDigits(m)}`;
}

export const dayName = (date: string) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

export function dateLabel(date: string, withYear = false): string {
  const [y, m, d] = date.split("-").map(Number);
  return toMarathiDigits(`${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`);
}

export function relativeDateLabel(date: string, today: string): string {
  const prefix = date === today ? "आज" : date === addDays(today, -1) ? "काल" : dayName(date);
  return `${prefix}, ${dateLabel(date, date.slice(0, 4) !== today.slice(0, 4))}`;
}

const clean = (v: string) => v.normalize("NFC").replace(/\s+/g, " ").trim();

/** A meal other family members logged. People with the same time and items share one entry. */
export type SharedMeal = { names: string[]; time: string; items: string[] };

export function groupSharedMeals(rows: (Slot & { name: string; time: string; items: string[] })[]): Map<string, SharedMeal[]> {
  const result = new Map<string, SharedMeal[]>();
  for (const { name, date, type, time, items } of rows) {
    const key = slotKey({ date, type });
    const entries = result.get(key) ?? [];
    const content = [...items].sort().join();
    const same = entries.find((e) => e.time === time && [...e.items].sort().join() === content);
    if (same) same.names.push(name);
    else entries.push({ names: [name], time, items });
    result.set(key, entries);
  }
  return result;
}

/** "गौरी", "गौरी आणि रजत", "गौरी, रजत आणि इरावती" */
export const joinNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} आणि ${names[names.length - 1]}`;

/** Splits comma separated text into unique, tidy item names. */
export function parseItems(text: string): string[] {
  return [...new Set(text.split(/[,\n]/).map(clean).filter(Boolean))];
}

/** Adds a tag to the text box. A half-typed start of the same name is completed instead of kept. */
export function appendItem(text: string, item: string): string {
  const parts = text.split(/[,\n]/).map(clean);
  const last = parts.pop() ?? "";
  const kept = parts.filter(Boolean);
  if (last && !item.startsWith(last)) kept.push(last);
  return [...kept, item].join(", ") + ", ";
}

/** Tags still available: already chosen names drop out and the next ones move up. */
export function visibleSuggestions(all: string[], text: string): string[] {
  const chosen = new Set(parseItems(text));
  return all.filter((i) => !chosen.has(i)).slice(0, SUGGESTION_LIMIT);
}
