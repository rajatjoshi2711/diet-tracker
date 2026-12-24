# Diet Tracker

A Marathi web app for a family to record three meals a day: नाश्ता, दुपारचे जेवण and रात्रीचे जेवण.

## What it does

- Meals unlock at 7 am, 12 pm and 6 pm IST. The home page shows the active meal, then every missed meal, latest first.
- Each meal has a वेळ (time) and पदार्थ (items). Up to 15 suggested items appear as tags, most used first across everyone. Newly typed items join the list for that meal.
- After the items, a second step takes an optional quantity for each: a number and a unit (नग, वाटी, कुंडा, फोड, फळ, ग्लास). It starts with what the person last entered for that item. Quantities show in the history and the PDF.
- If a family member already logged a meal, others can log the same meal, copy it and edit, or enter their own.
- Saved meals can be edited or deleted on the नोंदी page. A deleted meal returns to the missed list.
- Each person can download their own meals, or the whole family's in one file, between two dates as a PDF, using quick ranges or a calendar. Ranges under 10 days use larger text.
- Everyone enters the same PIN, then picks their name from a fixed list ([`data/family.ts`](data/family.ts)). They stay logged in on that device until they log out.

Missed meals are counted from the day a person first picks their name.

## Starter items

Edit [`data/items.ts`](data/items.ts) and deploy. Items already in the database keep their usage counts. A name removed from the file leaves the database once no meal uses it and a meal of that type is next edited or deleted.

## Run on your computer

Needs Node.js 22 or later.

```
npm install
npm run dev
```

Open http://localhost:3000. Without `DATABASE_URL`, data is stored in a local embedded database in `.data/`.

Run the tests with `npm test`.

## Deploy on Vercel

1. Import this repository in Vercel.
2. In the project's Storage tab, create a Neon Postgres database and connect it. This sets `DATABASE_URL`.
3. Optional: set `APP_PIN` to use a PIN other than 1234. Changing it logs everyone out.
4. Redeploy. Tables are created on the first visit.

## Security note

The default PIN is in this repository, and anyone with the PIN can open any person's meals. If the app has a public address, set a different `APP_PIN`.
