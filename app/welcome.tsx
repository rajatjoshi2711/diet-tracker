"use client";

import { useActionState, useTransition } from "react";
import { chooseUser, submitPin } from "@/app/actions";
import { FAMILY } from "@/data/family";

export function PinScreen() {
  const [result, action, pending] = useActionState(submitPin, null);
  return (
    <main className="welcome">
      <h1>Diet Tracker</h1>
      <form action={action} className="stack">
        <label htmlFor="pin">पिन टाका</label>
        <input
          id="pin" name="pin" className="pin" type="password" inputMode="numeric"
          autoComplete="current-password" maxLength={12} required autoFocus
          aria-describedby={result ? "pin-error" : undefined}
        />
        {result && <p id="pin-error" className="error" role="alert">{result.error}</p>}
        <button className="primary" disabled={pending}>{pending ? "थांबा..." : "पुढे जा"}</button>
      </form>
    </main>
  );
}

export function NameScreen() {
  const [choosing, startChoosing] = useTransition();
  return (
    <main className="welcome">
      <h1>तुमचे नाव निवडा</h1>
      <div className="people">
        {FAMILY.map(({ key, label }) => (
          <button key={key} type="button" disabled={choosing} onClick={() => startChoosing(() => chooseUser(key))}>
            {label}
          </button>
        ))}
      </div>
    </main>
  );
}
