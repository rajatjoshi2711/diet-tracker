"use client";

import { useEffect, useRef } from "react";
import { toMarathiDigits, UNITS, type QuantityInput } from "@/lib/meals";

type Props = {
  items: string[];
  valueOf: (item: string) => QuantityInput;
  onChange: (item: string, value: QuantityInput) => void;
};

/** The second step of a meal: an optional amount and unit for each item. */
export function QuantityStep({ items, valueOf, onChange }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The item form above it was taller, so bring the start of this step into view.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div>
      <h4 ref={heading} tabIndex={-1} className="step-title">प्रमाण (ऐच्छिक)</h4>
      <p>हवे असल्यास प्रमाण लिहा. रिकामे ठेवले तरी चालेल.</p>
      <table className="quantities">
        <thead>
          <tr><th scope="col">पदार्थ</th><th scope="col">संख्या</th><th scope="col">एकक</th></tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const value = valueOf(item);
            return (
              <tr key={item}>
                <th scope="row">{item}</th>
                <td>
                  <input
                    aria-label={`${item}, संख्या`} inputMode="decimal" autoComplete="off" maxLength={6} value={value.amount}
                    onChange={(e) => onChange(item, { ...value, amount: toMarathiDigits(e.target.value) })}
                  />
                </td>
                <td>
                  <select aria-label={`${item}, एकक`} value={value.unit} onChange={(e) => onChange(item, { ...value, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u}>{u}</option>)}
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
