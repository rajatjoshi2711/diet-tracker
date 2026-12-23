"use client";

import { useState } from "react";
import { DatePicker } from "@/app/export/date-picker";
import { addDays, monthsBefore } from "@/lib/meals";

const LIFETIME = "सुरुवातीपासून";
type Scope = "me" | "family";
const SCOPES: { id: Scope; label: string }[] = [
  { id: "me", label: "फक्त माझी" },
  { id: "family", label: "संपूर्ण कुटुंबाची" },
];

export function ExportForm({ joinedOn, familySince, today }: { joinedOn: string; familySince: string; today: string }) {
  const [scope, setScope] = useState<Scope>("me");
  const since = (s: Scope) => (s === "family" ? familySince : joinedOn);
  const presets = [
    { label: "मागील १ आठवडा", from: addDays(today, -6) },
    { label: "मागील १ महिना", from: monthsBefore(today, 1) },
    { label: "मागील ३ महिने", from: monthsBefore(today, 3) },
    { label: "मागील ६ महिने", from: monthsBefore(today, 6) },
    { label: LIFETIME, from: since(scope) },
  ];
  const [preset, setPreset] = useState<string | null>(LIFETIME);
  const [from, setFrom] = useState(joinedOn);
  const [to, setTo] = useState(today);
  const [open, setOpen] = useState<"from" | "to" | null>(null);
  const [status, setStatus] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);

  function choose(which: "from" | "to", date: string) {
    (which === "from" ? setFrom : setTo)(date);
    setPreset(null);
    setOpen(null);
    setStatus({});
  }

  async function download(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus({});
    try {
      const res = await fetch(`/api/export?from=${from}&to=${to}&scope=${scope}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setStatus({ error: body?.error ?? "यादी तयार झाली नाही. पुन्हा प्रयत्न करा." });
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `diet-tracker${scope === "family" ? "-family" : ""}_${from}_${to}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus({ ok: "PDF डाउनलोड झाली." });
    } catch {
      setStatus({ error: "यादी डाउनलोड झाली नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card active">
      <h1>जेवणाची यादी</h1>
      <p className="day">कोणाची यादी हवी आणि कोणता कालावधी ते निवडा. यादी PDF मध्ये मिळेल.</p>
      <form className="stack" onSubmit={download}>
        <fieldset className="scope">
          <legend>कोणाची यादी?</legend>
          {SCOPES.map((s) => (
            <label key={s.id}>
              <input
                type="radio" name="scope" checked={scope === s.id}
                onChange={() => {
                  setScope(s.id);
                  if (preset === LIFETIME) setFrom(since(s.id));
                  setStatus({});
                }}
              />
              {s.label}
            </label>
          ))}
        </fieldset>
        <div className="tags presets" role="group" aria-label="कालावधी">
          {presets.map((p) => (
            <button
              key={p.label} type="button" aria-pressed={preset === p.label}
              onClick={() => {
                setPreset(p.label);
                setFrom(p.from);
                setTo(today);
                setOpen(null);
                setStatus({});
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <DatePicker
          label="या तारखेपासून" value={from} max={to} open={open === "from"}
          onToggle={() => setOpen(open === "from" ? null : "from")} onChange={(d) => choose("from", d)}
        />
        <DatePicker
          label="या तारखेपर्यंत" value={to} min={from} max={today} open={open === "to"}
          onToggle={() => setOpen(open === "to" ? null : "to")} onChange={(d) => choose("to", d)}
        />
        {status.error && <p className="error" role="alert">{status.error}</p>}
        <button className="primary" disabled={busy}>{busy ? "तयार होत आहे..." : "PDF डाउनलोड करा"}</button>
        <p role="status">{status.ok}</p>
      </form>
    </section>
  );
}
