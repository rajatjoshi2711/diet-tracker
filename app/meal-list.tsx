"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { MealEntry } from "@/app/meal-entry";
import { SavedMeal } from "@/app/saved-meal";
import type { Meal } from "@/lib/db";
import {
  activeSlot, istNow, mealLabel, nextUnlockText, relativeDateLabel, slotKey, toMarathiDigits,
  joinNames, type MealType, type Now, type Quantities, type SharedMeal, type Slot,
} from "@/lib/meals";

/** Builds the form on first open, then keeps it so typed text survives closing. */
function KeepOnceOpen({ open, children }: { open: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open ? <div hidden={!open}>{children}</div> : null;
}

export type Card = { slot: Slot; active: boolean; meal?: Meal; shared: SharedMeal[] };

type Props = { cards: Card[]; items: Record<MealType, string[]>; lastQuantities: Quantities; now: Now };

export function MealList({ cards, items, lastQuantities, now }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const renderedActive = slotKey(activeSlot(now));

  // Bring in the next meal when it unlocks, and fresh data when the app is reopened.
  useEffect(() => {
    const timer = setInterval(() => {
      if (slotKey(activeSlot(istNow())) !== renderedActive) router.refresh();
    }, 20_000);
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, renderedActive]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const missed = cards.filter((c) => !c.active).length;
  const hasActive = cards.some((c) => c.active);

  const heading = (
    <div key="heading" className="missed-heading">
      <h2>राहिलेली जेवणे{missed > 0 && <span className="count">{toMarathiDigits(missed)}</span>}</h2>
      {missed === 0 && <p>एकही जेवण राहिलेले नाही.</p>}
    </div>
  );

  // All cards stay siblings in one list. When a new meal unlocks, the previous
  // active card becomes a missed one without losing what was typed in it.
  return (
    <div className="meals">
      <p className="notice" role="status">{notice}</p>
      {!hasActive && (
        <section key="waiting" className="card active">
          <h1>सध्या कोणतेही जेवण नाही</h1>
          <p>{nextUnlockText(now)}</p>
        </section>
      )}
      {!hasActive && heading}
      {cards.map(({ slot, active, meal, shared }) => {
        const key = slotKey(slot);
        const label = mealLabel(slot.type);
        const day = relativeDateLabel(slot.date, now.date);
        const expanded = active || open === key;
        return (
          <Fragment key={key}>
            <section className={active ? "card active" : "card missed"} aria-label={`${label}, ${day}`}>
              <div className="card-top">
                <div>
                  {active ? <h1>{label}</h1> : <h3>{label}</h3>}
                  <p className="day">{day}</p>
                  {!active && !expanded && shared.length > 0 && (
                    <p className="logged-by">{joinNames([...new Set(shared.flatMap((m) => m.names))])} यांनी नोंदवले आहे</p>
                  )}
                </div>
                {!active && (
                  <button type="button" className="toggle" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)}>
                    {expanded ? "बंद करा" : "नोंदवा"}
                  </button>
                )}
              </div>
              {meal ? (
                <>
                  <SavedMeal meal={meal} suggestions={items[slot.type]} lastQuantities={lastQuantities} />
                  <p className="next">{nextUnlockText(now)}</p>
                </>
              ) : (
                <KeepOnceOpen open={expanded}>
                  <MealEntry
                    slot={slot}
                    shared={shared}
                    suggestions={items[slot.type]}
                    lastQuantities={lastQuantities}
                    defaultTime={active && slot.date === now.date ? now : null}
                    onSaved={() => {
                      setNotice(`${label} (${day}) नोंदवले.`);
                      setOpen(null);
                    }}
                  />
                </KeepOnceOpen>
              )}
            </section>
            {active && heading}
          </Fragment>
        );
      })}
    </div>
  );
}
