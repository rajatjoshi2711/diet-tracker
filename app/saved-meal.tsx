"use client";

import { useState, useTransition } from "react";
import { deleteMeal } from "@/app/actions";
import { MealForm } from "@/app/meal-form";
import type { Meal } from "@/lib/db";
import { itemsLabel, timeLabel, type Quantities } from "@/lib/meals";

/** A recorded meal with its edit and delete options. */
export function SavedMeal(
  { meal, suggestions, lastQuantities }: { meal: Meal; suggestions: string[]; lastQuantities: Quantities },
) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (mode === "edit") {
    return (
      <>
        <MealForm
          slot={{ date: meal.date, type: meal.type }} suggestions={suggestions} lastQuantities={lastQuantities}
          initial={meal} editing defaultTime={null} onSaved={() => setMode("view")}
        />
        <button type="button" className="plain wide" onClick={() => setMode("view")}>रद्द करा</button>
      </>
    );
  }

  const remove = () =>
    start(async () => {
      setError("");
      try {
        const result = await deleteMeal({ date: meal.date, type: meal.type });
        if (result) setError(result.error);
      } catch {
        setError("हटवता आले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.");
      }
    });

  return (
    <div className="done">
      <p className="done-title">नोंद झाली, {timeLabel(meal.time)}</p>
      <p>{itemsLabel(meal.items, meal.quantities)}</p>
      {mode === "delete" ? (
        <div role="group" aria-label="नोंद हटवा">
          <p className="confirm">ही नोंद कायमची हटवायची का? हे जेवण पुन्हा राहिलेल्या यादीत दिसेल.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="danger" disabled={pending} onClick={remove}>{pending ? "थांबा..." : "हो, हटवा"}</button>
            <button type="button" className="plain" autoFocus disabled={pending} onClick={() => setMode("view")}>नको</button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="plain" onClick={() => setMode("edit")}>बदल करा</button>
          <button type="button" className="plain" onClick={() => { setError(""); setMode("delete"); }}>हटवा</button>
        </div>
      )}
    </div>
  );
}
