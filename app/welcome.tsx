"use client";

import { useActionState, useTransition } from "react";
import { chooseUser, createUser, submitPin } from "@/app/actions";
import type { User } from "@/lib/db";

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

export function NameScreen({ users }: { users: User[] }) {
  const [result, action, pending] = useActionState(createUser, null);
  const [choosing, startChoosing] = useTransition();
  return (
    <main className="welcome">
      <h1>तुम्ही कोण आहात?</h1>
      {users.length > 0 && (
        <div className="people">
          {users.map((u) => (
            <button key={u.id} type="button" disabled={choosing} onClick={() => startChoosing(() => chooseUser(u.id))}>
              {u.name}
            </button>
          ))}
        </div>
      )}
      <form action={action} className="stack">
        <label htmlFor="name">{users.length > 0 ? "नवीन नाव जोडा" : "तुमचे नाव लिहा"}</label>
        <input id="name" name="name" maxLength={40} required autoComplete="off" />
        {result && <p className="error" role="alert">{result.error}</p>}
        <button className="primary" disabled={pending}>{pending ? "थांबा..." : "नाव जोडा"}</button>
      </form>
    </main>
  );
}
