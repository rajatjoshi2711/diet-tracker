/** The people who can use the app. `key` is stored in the database, `label` is shown on screen. */
export const FAMILY = [
  { key: "Ranganath", label: "रंगनाथ" },
  { key: "Gauri", label: "गौरी" },
  { key: "Rajat", label: "रजत" },
  { key: "Irawati", label: "इरावती" },
];

export const familyLabel = (key: string) => FAMILY.find((p) => p.key === key)?.label;
