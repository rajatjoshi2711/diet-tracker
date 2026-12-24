"use client";

import { useId, useState, useTransition } from "react";
import { saveMeal, updateMeal } from "@/app/actions";
import { QuantityStep } from "@/app/quantity-step";
import {
  appendItem, hourLabel, mealError, parseItems, quantityOf, readQuantities, toMarathiDigits, toQuantityInput, UNITS,
  visibleSuggestions, type Now, type Quantities, type QuantityInput, type Slot,
} from "@/lib/meals";

// The day starts at 4 am here, so a late dinner sits at the end of the list.
const HOURS = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, "0");

type Props = {
  slot: Slot; suggestions: string[]; defaultTime: Now | null;
  /** What this person last entered for each item. */
  lastQuantities: Quantities;
  /** Content to start from. */
  initial?: { time: string; items: string[]; quantities: Quantities };
  /** True when changing a meal that is already saved. */
  editing?: boolean;
  onSaved: () => void;
};

export function MealForm({ slot, suggestions, defaultTime, lastQuantities, initial, editing, onSaved }: Props) {
  const id = useId();
  const [hour, setHour] = useState(initial ? initial.time.slice(0, 2) : defaultTime ? pad(defaultTime.hour) : "");
  const [minute, setMinute] = useState(initial ? initial.time.slice(3) : defaultTime ? pad(Math.floor(defaultTime.minute / 5) * 5) : "00");
  // The closing comma marks the last item as complete, so clicking a tag never replaces it.
  const [text, setText] = useState(initial ? `${initial.items.join(", ")}, ` : "");
  const [step, setStep] = useState<"items" | "quantities">("items");
  const [typed, setTyped] = useState<ReadonlyMap<string, QuantityInput>>(new Map());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const tags = visibleSuggestions(suggestions, text);
  const items = parseItems(text);
  const time = hour && `${hour}:${minute}`;

  function startingQuantity(item: string): QuantityInput {
    const own = initial && quantityOf(initial.quantities, item);
    // An item saved without a quantity stays that way when the meal is edited.
    const keepEmpty = editing && initial?.items.includes(item);
    const quantity = own ?? (keepEmpty ? undefined : quantityOf(lastQuantities, item));
    return quantity ? toQuantityInput(quantity) : { amount: "", unit: quantityOf(lastQuantities, item)?.unit ?? UNITS[0] };
  }
  const valueOf = (item: string) => typed.get(item) ?? startingQuantity(item);

  function next(e: React.FormEvent) {
    e.preventDefault();
    const problem = mealError(time, items);
    setError(problem ?? "");
    if (!problem) setStep("quantities");
  }

  function save(withQuantities: boolean) {
    const quantities = withQuantities ? Object.fromEntries(items.map((i) => [i, valueOf(i)])) : {};
    const check = readQuantities(items, quantities);
    if (typeof check.error === "string") return setError(check.error);
    setError("");
    start(async () => {
      try {
        const result = await (editing ? updateMeal : saveMeal)({ ...slot, time, text, quantities });
        if (result) setError(result.error);
        else onSaved();
      } catch {
        setError("जतन झाले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.");
      }
    });
  }

  if (step === "quantities") {
    return (
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save(true); }}>
        <QuantityStep items={items} valueOf={valueOf} onChange={(item, value) => setTyped((t) => new Map(t).set(item, value))} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="save">
          <button className="primary" disabled={pending}>{pending ? "जतन होत आहे..." : "जतन करा"}</button>
          {items.some((i) => valueOf(i).amount) && (
            <button type="button" className="plain" disabled={pending} onClick={() => save(false)}>प्रमाण न टाकता जतन करा</button>
          )}
          <button type="button" className="plain" disabled={pending} onClick={() => { setError(""); setStep("items"); }}>मागे जा</button>
        </div>
      </form>
    );
  }

  return (
    <form className="stack" onSubmit={next}>
      <fieldset className="time">
        <legend>वेळ</legend>
        <select aria-label="तास" value={hour} onChange={(e) => setHour(e.target.value)}>
          <option value="" disabled>तास निवडा</option>
          {HOURS.map((h) => <option key={h} value={pad(h)}>{hourLabel(h)}</option>)}
        </select>
        <select aria-label="मिनिटे" value={minute} onChange={(e) => setMinute(e.target.value)}>
          {MINUTES.map((m) => <option key={m} value={pad(m)}>{toMarathiDigits(pad(m))} मिनिटे</option>)}
        </select>
      </fieldset>

      <div className="items">
        <label htmlFor={id}>पदार्थ</label>
        {tags.length > 0 && (
          <div className="tags" role="group" aria-label="सुचवलेले पदार्थ">
            {tags.map((t) => (
              <button key={t} type="button" onClick={() => setText((v) => appendItem(v, t))}>{t}</button>
            ))}
          </div>
        )}
        <textarea
          id={id} rows={3} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="पदार्थ लिहा, स्वल्पविराम देऊन वेगळे करा"
        />
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary">पुढे</button>
    </form>
  );
}
