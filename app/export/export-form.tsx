"use client";

import { useState } from "react";
import { MONTHS, toMarathiDigits } from "@/lib/meals";

const pad = (n: number) => String(n).padStart(2, "0");
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

type PickerProps = { legend: string; value: string; years: number[]; onChange: (v: string) => void };

/** Native date inputs follow the phone's language, so these selects keep dates in Marathi. */
function DatePicker({ legend, value, years, onChange }: PickerProps) {
  const [y, m, d] = value.split("-").map(Number);
  const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
  const set = (year: number, month: number, day: number) =>
    onChange(`${year}-${pad(month)}-${pad(Math.min(day, daysIn(year, month)))}`);
  return (
    <fieldset className="date">
      <legend>{legend}</legend>
      <select aria-label="दिवस" value={d} onChange={(e) => set(y, m, Number(e.target.value))}>
        {range(1, daysIn(y, m)).map((n) => <option key={n} value={n}>{toMarathiDigits(n)}</option>)}
      </select>
      <select aria-label="महिना" value={m} onChange={(e) => set(y, Number(e.target.value), d)}>
        {MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
      </select>
      <select aria-label="वर्ष" value={y} onChange={(e) => set(Number(e.target.value), m, d)}>
        {years.map((n) => <option key={n} value={n}>{toMarathiDigits(n)}</option>)}
      </select>
    </fieldset>
  );
}

export function ExportForm({ from: first, today }: { from: string; today: string }) {
  const [from, setFrom] = useState(first);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);
  const years = range(Number(first.slice(0, 4)), Number(today.slice(0, 4)));

  async function download(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus({});
    try {
      const res = await fetch(`/api/export?from=${from}&to=${to}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setStatus({ error: body?.error ?? "यादी तयार झाली नाही. पुन्हा प्रयत्न करा." });
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `diet-tracker_${from}_${to}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus({ ok: "यादी डाउनलोड झाली." });
    } catch {
      setStatus({ error: "यादी डाउनलोड झाली नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card active">
      <h1>जेवणाची यादी</h1>
      <p className="day">तारखा निवडा आणि तुमच्या जेवणाची यादी एक्सेल फाइलमध्ये मिळवा.</p>
      <form className="stack" onSubmit={download}>
        <DatePicker legend="या तारखेपासून" value={from} years={years} onChange={setFrom} />
        <DatePicker legend="या तारखेपर्यंत" value={to} years={years} onChange={setTo} />
        {status.error && <p className="error" role="alert">{status.error}</p>}
        <button className="primary" disabled={busy}>{busy ? "तयार होत आहे..." : "यादी डाउनलोड करा"}</button>
        <p role="status">{status.ok}</p>
      </form>
    </section>
  );
}
