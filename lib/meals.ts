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

export const UNITS = ["नग", "वाटी", "कुंडा", "फोड", "फळ", "ग्लास"];
export type Quantity = { amount: number; unit: string };
/** Quantities by item name. Items without one are left out. */
export type Quantities = Record<string, Quantity>;
/** A quantity as typed. An empty amount means none was given. */
export type QuantityInput = { amount: string; unit: string };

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

/** Item names are free text, so only the record's own keys count. */
export const quantityOf = (quantities: Quantities, item: string): Quantity | undefined =>
  Object.hasOwn(quantities, item) ? quantities[item] : undefined;

/** "१.५" or "1.5" becomes 1.5. Empty text gives null, anything unusable gives NaN. */
export function parseAmount(text: string): number | null {
  const latin = text.trim().replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)));
  if (!latin) return null;
  const amount = /^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(latin) ? Number(latin) : NaN;
  return amount > 0 ? amount : NaN;
}

/** Checks the typed quantities of these items. Used in the browser and again on the server. */
export function readQuantities(items: string[], typed: Record<string, QuantityInput>): Quantities | { error: string } {
  const found: [string, Quantity][] = [];
  for (const item of items) {
    const value = Object.hasOwn(typed, item) ? typed[item] : undefined;
    const amount = parseAmount(String(value?.amount ?? ""));
    if (amount === null) continue;
    if (Number.isNaN(amount)) return { error: `${item}: संख्या १, २ किंवा १.५ अशी लिहा.` };
    if (!UNITS.includes(value!.unit)) return { error: `${item}: कृपया एकक निवडा.` };
    found.push([item, { amount, unit: value!.unit }]);
  }
  return Object.fromEntries(found);
}

export const toQuantityInput = (q: Quantity): QuantityInput => ({ amount: toMarathiDigits(q.amount), unit: q.unit });

/** "पोळी (२ नग), ताक". The number and unit are joined so they never split across lines. */
export function itemsLabel(items: string[], quantities: Quantities): string {
  return items
    .map((item) => {
      const q = quantityOf(quantities, item);
      return q ? `${item} (${toMarathiDigits(q.amount)}\u00a0${q.unit})` : item;
    })
    .join(", ");
}

/** What is wrong with a typed time and item list, if anything. */
export function mealError(time: unknown, items: string[]): string | null {
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "कृपया वेळ निवडा.";
  if (items.length === 0) return "कृपया किमान एक पदार्थ लिहा.";
  if (items.length > MAX_ITEMS) return `जास्तीत जास्त ${toMarathiDigits(MAX_ITEMS)} पदार्थ लिहा.`;
  if (items.some((i) => i.length > MAX_ITEM_LENGTH)) {
    return "एका पदार्थाचे नाव खूप मोठे आहे. पदार्थांमध्ये स्वल्पविराम द्या.";
  }
  return null;
}

type MealContent = { time: string; items: string[]; quantities: Quantities };

/** A meal other family members logged. People with the same time, items and quantities share one entry. */
export type SharedMeal = MealContent & { names: string[] };

/** The same text for the same food, whatever order it was entered in. */
export const mealContentKey = ({ time, items, quantities }: MealContent) =>
  `${time}|${itemsLabel([...items].sort(), quantities)}`;

export function groupSharedMeals(rows: (Slot & MealContent & { name: string })[]): Map<string, SharedMeal[]> {
  const result = new Map<string, SharedMeal[]>();
  for (const { name, date, type, ...meal } of rows) {
    const key = slotKey({ date, type });
    const entries = result.get(key) ?? [];
    const same = entries.find((e) => mealContentKey(e) === mealContentKey(meal));
    if (same) same.names.push(name);
    else entries.push({ names: [name], time: meal.time, items: meal.items, quantities: meal.quantities });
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
