"use client";

import { useId, useState, useTransition } from "react";
import { saveMeal, updateMeal } from "@/app/actions";
import { appendItem, hourLabel, toMarathiDigits, visibleSuggestions, type Now, type Slot } from "@/lib/meals";

// The day starts at 4 am here, so a late dinner sits at the end of the list.
const HOURS = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, "0");

type Props = {
  slot: Slot; suggestions: string[]; defaultTime: Now | null;
  /** Content to start from. */
  initial?: { time: string; items: string[] };
  /** True when changing a meal that is already saved. */
  editing?: boolean;
  onSaved: () => void;
};

export function MealForm({ slot, suggestions, defaultTime, initial, editing, onSaved }: Props) {
  const id = useId();
  const [hour, setHour] = useState(initial ? initial.time.slice(0, 2) : defaultTime ? pad(defaultTime.hour) : "");
  const [minute, setMinute] = useState(initial ? initial.time.slice(3) : defaultTime ? pad(Math.floor(defaultTime.minute / 5) * 5) : "00");
  // The closing comma marks the last item as complete, so clicking a tag never replaces it.
  const [text, setText] = useState(initial ? `${initial.items.join(", ")}, ` : "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const tags = visibleSuggestions(suggestions, text);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      try {
        const result = await (editing ? updateMeal : saveMeal)({ ...slot, time: hour && `${hour}:${minute}`, text });
        if (result) setError(result.error);
        else onSaved();
      } catch {
        setError("जतन झाले नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.");
      }
    });
  }

  return (
    <form className="stack" onSubmit={submit}>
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
      <button className="primary" disabled={pending}>{pending ? "जतन होत आहे..." : "जतन करा"}</button>
    </form>
  );
}
