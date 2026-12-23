"use client";

import { useId, useState } from "react";
import { dateLabel, dayName, istNow, MONTHS, toMarathiDigits } from "@/lib/meals";

const WEEK = ["रवि", "सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि"];
const pad = (n: number) => String(n).padStart(2, "0");

type Props = {
  label: string; value: string; min?: string; max: string;
  open: boolean; onToggle: () => void; onChange: (date: string) => void;
};

const Icon = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** The browser's own date picker follows the phone's language, so this one keeps the calendar in Marathi. */
export function DatePicker({ label, value, min, max, open, onToggle, onChange }: Props) {
  const id = useId();
  return (
    <div onKeyDown={(e) => { if (e.key === "Escape" && open) onToggle(); }}>
      <label id={`${id}-label`} htmlFor={id}>{label}</label>
      <button id={id} type="button" className="date-field" aria-labelledby={`${id}-label ${id}`} aria-expanded={open} onClick={onToggle}>
        {dateLabel(value, true)}
        <Icon d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4" />
      </button>
      {open && <Calendar value={value} min={min} max={max} onChange={onChange} />}
    </div>
  );
}

function Calendar({ value, min, max, onChange }: Pick<Props, "value" | "min" | "max" | "onChange">) {
  const [month, setMonth] = useState(value.slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = istNow().date;
  const move = (by: number) => setMonth(new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7));

  return (
    <div className="calendar" role="group" aria-label="दिनदर्शिका">
      <div className="calendar-top">
        <button type="button" aria-label="मागील महिना" disabled={min !== undefined && month <= min.slice(0, 7)} onClick={() => move(-1)}>
          <Icon d="M15 5l-7 7 7 7" />
        </button>
        <span aria-live="polite">{MONTHS[m - 1]} {toMarathiDigits(y)}</span>
        <button type="button" aria-label="पुढील महिना" disabled={month >= max.slice(0, 7)} onClick={() => move(1)}>
          <Icon d="M9 5l7 7-7 7" />
        </button>
      </div>
      <div className="days">
        {WEEK.map((d) => <span key={d} aria-hidden="true">{d}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${pad(i + 1)}`;
          return (
            <button
              key={date} type="button" style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              aria-label={`${dayName(date)}, ${dateLabel(date, true)}`} aria-pressed={date === value}
              aria-current={date === today ? "date" : undefined}
              disabled={date > max || (min !== undefined && date < min)} onClick={() => onChange(date)}
            >
              {toMarathiDigits(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
