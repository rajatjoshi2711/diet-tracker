"use client";

import { useState, useTransition } from "react";
import { saveMeal } from "@/app/actions";
import { MealForm } from "@/app/meal-form";
import {
  itemsLabel, joinNames, mealContentKey, timeLabel, toQuantityInput, type Now, type Quantities, type SharedMeal, type Slot,
} from "@/lib/meals";

type Props = {
  slot: Slot; shared: SharedMeal[]; suggestions: string[]; lastQuantities: Quantities; defaultTime: Now | null;
  onSaved: () => void;
};

/** Entry for one meal. When family members already logged it, offers to copy theirs first. */
export function MealEntry({ slot, shared, suggestions, lastQuantities, defaultTime, onSaved }: Props) {
  const [choosing, setChoosing] = useState(shared.length > 0);
  // `id` changes with each choice, which starts the form afresh with that choice's content.
  const [form, setForm] = useState<{ id: string; initial?: SharedMeal } | null>(shared.length > 0 ? null : { id: "own" });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const showChoices = choosing && shared.length > 0;

  function open(id: string, initial?: SharedMeal) {
    setForm({ id, initial });
    setChoosing(false);
    setError("");
  }

  const copy = (meal: SharedMeal) =>
    start(async () => {
      setError("");
      try {
        const quantities = Object.fromEntries(Object.entries(meal.quantities).map(([i, q]) => [i, toQuantityInput(q)]));
        const result = await saveMeal({ ...slot, time: meal.time, text: meal.items.join(", "), quantities });
        if (result) setError(result.error);
        else onSaved();
      } catch {
        setError("जतन झाले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.");
      }
    });

  return (
    <>
      {showChoices && (
        <div className="choices">
          {shared.map((meal) => {
            const id = mealContentKey(meal);
            return (
              <div key={id} className="shared" role="group" aria-label={`${joinNames(meal.names)} यांचे जेवण`}>
                <p className="done-title">{joinNames(meal.names)} यांनी हे जेवण नोंदवले आहे</p>
                <p>{timeLabel(meal.time)}</p>
                <p>{itemsLabel(meal.items, meal.quantities)}</p>
                <button type="button" className="primary" disabled={pending} onClick={() => copy(meal)}>
                  {pending ? "जतन होत आहे..." : "माझेही हेच जेवण"}
                </button>
                <button type="button" className="plain wide" disabled={pending} onClick={() => open(id, meal)}>
                  हे घेऊन बदल करा
                </button>
              </div>
            );
          })}
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="plain wide" disabled={pending} onClick={() => open("own")}>
            माझे वेगळे जेवण नोंदवा
          </button>
        </div>
      )}
      {form && (
        <div hidden={showChoices}>
          {shared.length > 0 && (
            <button type="button" className="back" onClick={() => setChoosing(true)}>
              {joinNames([...new Set(shared.flatMap((m) => m.names))])} यांचे जेवण पाहा
            </button>
          )}
          <MealForm
            key={form.id} slot={slot} suggestions={suggestions} initial={form.initial}
            defaultTime={defaultTime} lastQuantities={lastQuantities} onSaved={onSaved}
          />
        </div>
      )}
    </>
  );
}
