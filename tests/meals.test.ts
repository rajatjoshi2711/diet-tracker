import assert from "node:assert/strict";
import { test } from "node:test";
import * as m from "../lib/meals.ts";

const at = (iso: string) => m.istNow(Date.parse(iso));
const keys = (slots: m.Slot[]) => slots.map(m.slotKey);

test("IST conversion crosses midnight", () => {
  assert.deepEqual(at("2026-12-23T18:45:00Z"), { date: "2026-12-24", hour: 0, minute: 15 });
});

test("active meal changes exactly at 7, 12 and 18 IST", () => {
  const key = (t: string) => m.slotKey(m.activeSlot(at(`2026-12-23T${t}:00+05:30`)));
  assert.equal(key("06:59"), "2026-12-22:dinner");
  assert.equal(key("07:00"), "2026-12-23:breakfast");
  assert.equal(key("11:59"), "2026-12-23:breakfast");
  assert.equal(key("12:00"), "2026-12-23:lunch");
  assert.equal(key("17:59"), "2026-12-23:lunch");
  assert.equal(key("18:00"), "2026-12-23:dinner");
});

test("unlocked meals are latest first and stop at the join date", () => {
  assert.deepEqual(keys(m.unlockedSlots(at("2027-01-01T13:00:00+05:30"), "2026-12-31")), [
    "2027-01-01:lunch", "2027-01-01:breakfast",
    "2026-12-31:dinner", "2026-12-31:lunch", "2026-12-31:breakfast",
  ]);
  assert.deepEqual(m.unlockedSlots(at("2026-12-23T05:00:00+05:30"), "2026-12-23"), []);
});

test("locked and future meals are rejected", () => {
  const now = at("2026-12-23T12:30:00+05:30");
  assert.equal(m.isUnlocked({ date: "2026-12-23", type: "lunch" }, now), true);
  assert.equal(m.isUnlocked({ date: "2026-12-23", type: "dinner" }, now), false);
  assert.equal(m.isUnlocked({ date: "2026-12-24", type: "breakfast" }, now), false);
});

test("item text is split, tidied and de-duplicated", () => {
  assert.deepEqual(m.parseItems(" पोहे,चहा , पोहे,\nदोन   पोळ्या,, "), ["पोहे", "चहा", "दोन पोळ्या"]);
});

test("clicking a tag appends, or completes a half-typed name", () => {
  assert.equal(m.appendItem("", "पोहे"), "पोहे, ");
  assert.equal(m.appendItem("पोहे, ", "चहा"), "पोहे, चहा, ");
  assert.equal(m.appendItem("पोहे, दूध", "चहा"), "पोहे, दूध, चहा, ");
  assert.equal(m.appendItem("पोहे, च", "चहा"), "पोहे, चहा, ");
});

test("only 15 tags show and the next one replaces a chosen one", () => {
  const all = Array.from({ length: 17 }, (_, i) => `i${i}`);
  assert.deepEqual(m.visibleSuggestions(all, ""), all.slice(0, 15));
  assert.deepEqual(m.visibleSuggestions(all, "i3, "), all.filter((i) => i !== "i3").slice(0, 15));
});

test("Marathi labels", () => {
  assert.equal(m.timeLabel("08:05"), "सकाळी ८:०५");
  assert.equal(m.timeLabel("00:30"), "रात्री १२:३०");
  assert.equal(m.timeLabel("12:00"), "दुपारी १२:००");
  assert.equal(m.dateLabel("2026-12-23", true), "२३ डिसेंबर २०२६");
  assert.equal(m.dayName("2026-12-23"), "बुधवार");
  assert.equal(m.isDate("2026-02-30"), false);
});

test("going back months handles short months and year ends", () => {
  assert.equal(m.monthsBefore("2026-12-23", 1), "2026-11-23");
  assert.equal(m.monthsBefore("2027-03-31", 1), "2027-02-28");
  assert.equal(m.monthsBefore("2027-01-15", 3), "2026-10-15");
  assert.equal(m.monthsBefore("2026-08-31", 6), "2026-02-28");
});

test("shared meals group people who ate the same thing", () => {
  const row = (name: string, items: string[], quantities: m.Quantities = {}, time = "13:00") => ({ name, date: "2026-12-23", type: "lunch" as const, time, items, quantities });
  const map = m.groupSharedMeals([row("गौरी", ["पोळी", "ताक"]), row("रजत", ["ताक", "पोळी"]), row("इरावती", ["पोळी"])]);
  assert.deepEqual(map.get("2026-12-23:lunch")?.map((e) => e.names), [["गौरी", "रजत"], ["इरावती"]]);
  const two = { पोळी: { amount: 2, unit: "नग" } };
  const differing = m.groupSharedMeals([row("गौरी", ["पोळी"], two), row("रजत", ["पोळी"]), row("इरावती", ["पोळी"], two)]);
  assert.deepEqual(differing.get("2026-12-23:lunch")?.map((e) => e.names), [["गौरी", "इरावती"], ["रजत"]]);
  assert.equal(m.joinNames(["गौरी", "रजत", "इरावती"]), "गौरी, रजत आणि इरावती");
  assert.equal(m.joinNames(["गौरी"]), "गौरी");
});

test("amounts accept Marathi and Latin digits, and nothing unusable", () => {
  assert.equal(m.parseAmount("१.५"), 1.5);
  assert.equal(m.parseAmount(" 2 "), 2);
  assert.equal(m.parseAmount(".5"), 0.5);
  assert.equal(m.parseAmount("  "), null);
  for (const bad of ["0", "०.०", "-1", "1000", "1.234", "दोन", "1,5", "."]) assert.equal(m.parseAmount(bad), NaN, bad);
});

test("quantities are optional, checked, and limited to the meal's items", () => {
  const nag = (amount: string) => ({ amount, unit: "नग" });
  assert.deepEqual(m.readQuantities(["पोळी", "ताक", "constructor"], { पोळी: nag("२"), ताक: nag(""), भात: nag("1") }), {
    पोळी: { amount: 2, unit: "नग" },
  });
  assert.ok("error" in m.readQuantities(["पोळी"], { पोळी: nag("abc") }));
  assert.ok("error" in m.readQuantities(["पोळी"], { पोळी: { amount: "1", unit: "किलो" } }));
  assert.equal(m.itemsLabel(["पोळी", "ताक", "constructor"], { पोळी: { amount: 1.5, unit: "नग" } }), "पोळी (१.५\u00a0नग), ताक, constructor");
});

test("time and items are checked before the quantity step", () => {
  assert.equal(m.mealError("13:05", ["पोळी"]), null);
  assert.ok(m.mealError("", ["पोळी"]));
  assert.ok(m.mealError("13:05", []));
  assert.ok(m.mealError("13:05", ["x".repeat(61)]));
});
